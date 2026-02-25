import { BaseRoom } from './shared/types';

export interface RoomStore {
    getRoom(roomCode: string): Promise<BaseRoom | null>;
    saveRoom(room: BaseRoom): Promise<void>;
    deleteRoom(roomCode: string): Promise<void>;
    listExpiredRooms(ttlMs: number): Promise<string[]>;
}

export class InMemoryRoomStore implements RoomStore {
    private rooms: Map<string, BaseRoom> = new Map();

    async getRoom(roomCode: string): Promise<BaseRoom | null> {
        return this.rooms.get(roomCode) || null;
    }

    async saveRoom(room: BaseRoom): Promise<void> {
        this.rooms.set(room.roomCode, room);
    }

    async deleteRoom(roomCode: string): Promise<void> {
        this.rooms.delete(roomCode);
    }

    async listExpiredRooms(ttlMs: number): Promise<string[]> {
        const now = Date.now();
        const expired: string[] = [];
        for (const room of this.rooms.values()) {
            if (now - room.lastActiveAt > ttlMs) {
                expired.push(room.roomCode);
            }
        }
        return expired;
    }
}
