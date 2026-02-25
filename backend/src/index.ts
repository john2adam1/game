import express from 'express';
import { createServer } from 'http';
import { Server, Socket } from 'socket.io';
import cors from 'cors';
import { v4 as uuidv4 } from 'uuid';
import { InMemoryRoomStore } from './store';
import { MafiaGameModule } from './games/mafia/MafiaGame';
import { UnoGameModule } from './games/uno/UnoGame';
import { BaseRoom, GameType, Player, RoomStatus } from './shared/types';

const app = express();
app.use(cors());
const httpServer = createServer(app);
const io = new Server(httpServer, {
    cors: {
        origin: '*',
        methods: ['GET', 'POST']
    }
});

const store = new InMemoryRoomStore();
const games: Record<GameType, any> = {
    mafia: new MafiaGameModule(),
    uno: new UnoGameModule()
};

// Map socket.id to playerId and roomCode for easy lookup
const socketData = new Map<string, { playerId: string, roomCode: string }>();

const generateRoomCode = () => Math.random().toString(36).substring(2, 8).toUpperCase();

io.on('connection', (socket: Socket) => {
    console.log(`User connected: ${socket.id}`);

    socket.on('ROOM_CREATE', async ({ nickname, gameType }: { nickname: string, gameType: GameType }) => {
        const roomCode = generateRoomCode();
        const playerId = uuidv4();

        const initialPlayer: Player = {
            id: playerId,
            nickname,
            isHost: true,
            isConnected: true,
            joinedAt: Date.now()
        };

        const room: BaseRoom = {
            roomCode,
            gameType,
            hostPlayerId: playerId,
            players: [initialPlayer],
            status: 'lobby',
            createdAt: Date.now(),
            lastActiveAt: Date.now(),
            gameState: games[gameType].createInitialState({
                roomCode, gameType, hostPlayerId: playerId, players: [initialPlayer], status: 'lobby'
            })
        };

        await store.saveRoom(room);
        socket.join(roomCode);
        socketData.set(socket.id, { playerId, roomCode });

        socket.emit('ROOM_CREATED', { roomCode, playerId, hostPlayerId: playerId });
        broadcastRoomState(roomCode);
    });

    socket.on('ROOM_JOIN', async ({ roomCode, nickname, sessionToken }: { roomCode: string, nickname: string, sessionToken?: string }) => {
        const room = await store.getRoom(roomCode);
        if (!room) {
            socket.emit('ROOM_ERROR', { code: 'NOT_FOUND', message: 'Room not found' });
            return;
        }

        let playerId = sessionToken;
        let player = room.players.find(p => p.id === playerId);

        if (player) {
            // Reconnection
            player.isConnected = true;
        } else {
            // New join
            if (room.status !== 'lobby') {
                socket.emit('ROOM_ERROR', { code: 'IN_PROGRESS', message: 'Game already in progress' });
                return;
            }
            playerId = uuidv4();
            player = {
                id: playerId,
                nickname,
                isHost: false,
                isConnected: true,
                joinedAt: Date.now()
            };
            room.players.push(player);
        }

        room.lastActiveAt = Date.now();
        await store.saveRoom(room);

        socket.join(roomCode);
        socketData.set(socket.id, { playerId: playerId!, roomCode });

        socket.emit('ROOM_JOINED', {
            playerId,
            roomSnapshotPublic: getPublicRoomSnapshot(room, playerId!)
        });
        broadcastRoomState(roomCode);
    });

    socket.on('GAME_EVENT', async ({ event }: { event: any }) => {
        const data = socketData.get(socket.id);
        if (!data) return;

        const { roomCode, playerId } = data;
        const room = await store.getRoom(roomCode);
        if (!room) return;

        const gameModule = games[room.gameType];
        if (!gameModule) return;

        const context = {
            roomCode,
            gameType: room.gameType,
            hostPlayerId: room.hostPlayerId,
            players: room.players,
            status: room.status
        };

        const { newState, serverActions } = gameModule.handleEvent(room.gameState, context, playerId, event);
        room.gameState = newState;
        room.lastActiveAt = Date.now();

        if (serverActions) {
            for (const action of serverActions) {
                if (action.type === 'CHANGE_ROOM_STATUS') {
                    room.status = action.status;
                }
            }
        }

        // Set up automatic phase advancement if timer exists
        if (room.gameState.timerEndsAt) {
            const timeoutMs = room.gameState.timerEndsAt - Date.now();
            if (timeoutMs > 0) {
                setTimeout(async () => {
                    const updatedRoom = await store.getRoom(roomCode);
                    if (!updatedRoom || updatedRoom.gameState.timerEndsAt !== room.gameState.timerEndsAt) return;

                    const { newState: timedState } = gameModule.handleEvent(updatedRoom.gameState, context, 'SYSTEM', { type: 'MAFIA_SKIP' });
                    updatedRoom.gameState = timedState;
                    await store.saveRoom(updatedRoom);
                    broadcastRoomState(roomCode);
                }, timeoutMs + 500); // 500ms grace
            }
        }

        await store.saveRoom(room);
        broadcastRoomState(roomCode);
    });

    socket.on('disconnect', async () => {
        const data = socketData.get(socket.id);
        if (!data) return;

        const { roomCode, playerId } = data;
        const room = await store.getRoom(roomCode);
        if (!room) return;

        const player = room.players.find(p => p.id === playerId);
        if (player) {
            player.isConnected = false;

            // If host leaves, transfer host
            if (player.isHost) {
                const nextPlayer = room.players.find(p => p.isConnected && p.id !== playerId);
                if (nextPlayer) {
                    player.isHost = false;
                    nextPlayer.isHost = true;
                    room.hostPlayerId = nextPlayer.id;
                }
            }

            // If everyone is disconnected, we could delete the room or leave it for TTL
            const anyoneConnected = room.players.some(p => p.isConnected);
            if (!anyoneConnected) {
                // Option: keep for TTL
            }
        }

        room.lastActiveAt = Date.now();
        await store.saveRoom(room);
        socketData.delete(socket.id);
        broadcastRoomState(roomCode);
    });
});

async function broadcastRoomState(roomCode: string) {
    const room = await store.getRoom(roomCode);
    if (!room) return;

    // Send different state to each player based on secrets
    for (const player of room.players) {
        if (player.isConnected) {
            const publicSnapshot = getPublicRoomSnapshot(room, player.id);
            // Find sockets for this player
            const playerSockets = Array.from(socketData.entries())
                .filter(([_, data]) => data.playerId === player.id && data.roomCode === roomCode)
                .map(([id, _]) => id);

            for (const sid of playerSockets) {
                io.to(sid).emit('ROOM_STATE', publicSnapshot);
            }
        }
    }
}

function getPublicRoomSnapshot(room: BaseRoom, viewerPlayerId: string) {
    const gameModule = games[room.gameType];
    return {
        roomCode: room.roomCode,
        gameType: room.gameType,
        hostPlayerId: room.hostPlayerId,
        players: room.players.map(p => ({
            id: p.id,
            nickname: p.nickname,
            isHost: p.isHost,
            isConnected: p.isConnected
        })),
        status: room.status,
        gameState: gameModule ? gameModule.getPublicState(room.gameState, viewerPlayerId) : null
    };
}

// Cleanup inactive rooms every 10 minutes
setInterval(async () => {
    const TTL = 120 * 60 * 1000; // 120 minutes
    const expiredCodes = await store.listExpiredRooms(TTL);
    for (const code of expiredCodes) {
        console.log(`Cleaning up expired room: ${code}`);
        await store.deleteRoom(code);
    }
}, 10 * 60 * 1000);

const PORT = process.env.PORT || 3001;
httpServer.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
});
