export type GameType = 'mafia' | 'uno';

export interface Player {
  id: string;
  nickname: string;
  isHost: boolean;
  isConnected: boolean;
  joinedAt: number;
}

export type RoomStatus = 'lobby' | 'in_game' | 'ended';

export interface RoomContext {
  roomCode: string;
  gameType: GameType;
  hostPlayerId: string;
  players: Player[];
  status: RoomStatus;
}

export interface GameModule<S, E> {
  createInitialState(context: RoomContext): S;
  getPublicState(state: S, viewerPlayerId: string): any;
  handleEvent(state: S, context: RoomContext, playerId: string, event: E): { newState: S; serverActions?: ServerAction[] };
}

export type ServerAction = 
  | { type: 'BROADCAST_PUBLIC_STATE' }
  | { type: 'SEND_PRIVATE_STATE'; playerId: string }
  | { type: 'CHANGE_ROOM_STATUS'; status: RoomStatus }
  | { type: 'NOTIFICATION'; message: string; playerId?: string };

export interface BaseRoom {
  roomCode: string;
  gameType: GameType;
  hostPlayerId: string;
  players: Player[];
  status: RoomStatus;
  createdAt: number;
  lastActiveAt: number;
  gameState: any;
}
