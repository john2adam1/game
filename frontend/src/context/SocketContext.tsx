import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';

interface SocketContextType {
    socket: Socket | null;
    connected: boolean;
    roomState: any;
    emit: (event: string, data: any) => void;
    playerId: string | null;
    setPlayerId: (id: string) => void;
}

const SocketContext = createContext<SocketContextType | null>(null);

export const useSocket = () => {
    const context = useContext(SocketContext);
    if (!context) throw new Error('useSocket must be used within a SocketProvider');
    return context;
};

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const [socket, setSocket] = useState<Socket | null>(null);
    const [connected, setConnected] = useState(false);
    const [roomState, setRoomState] = useState<any>(null);
    const [playerId, setPlayerId] = useState<string | null>(localStorage.getItem('mafia_playerId'));

    useEffect(() => {
        const s = io('http://localhost:3001');
        setSocket(s);

        s.on('connect', () => {
            setConnected(true);
            console.log('Connected to server');

            // Auto-rejoin if we have roomCode and playerId
            const savedRoom = localStorage.getItem('mafia_roomCode');
            const savedNickname = localStorage.getItem('mafia_nickname');
            if (savedRoom && savedNickname && playerId) {
                s.emit('ROOM_JOIN', { roomCode: savedRoom, nickname: savedNickname, sessionToken: playerId });
            }
        });

        s.on('disconnect', () => setConnected(false));

        s.on('ROOM_CREATED', ({ roomCode, playerId: newPlayerId }: { roomCode: string, playerId: string }) => {
            localStorage.setItem('mafia_roomCode', roomCode);
            localStorage.setItem('mafia_playerId', newPlayerId);
            setPlayerId(newPlayerId);
        });

        s.on('ROOM_JOINED', ({ playerId: newPlayerId }: { playerId: string }) => {
            localStorage.setItem('mafia_playerId', newPlayerId);
            setPlayerId(newPlayerId);
        });

        s.on('ROOM_STATE', (state: any) => {
            setRoomState(state);
        });

        return () => {
            s.disconnect();
        };
    }, []);

    const emit = useCallback((event: string, data: any) => {
        socket?.emit(event, data);
    }, [socket]);

    return (
        <SocketContext.Provider value={{ socket, connected, roomState, emit, playerId, setPlayerId }}>
            {children}
        </SocketContext.Provider>
    );
};
