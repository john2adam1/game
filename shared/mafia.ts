export type MafiaRole = 'mafia' | 'citizen' | 'unknown';
export type MafiaPhase = 'lobby' | 'roles' | 'night' | 'day_discuss' | 'day_vote' | 'ended';

export interface MafiaElimination {
    playerId: string;
    reason: 'mafia' | 'vote';
    round: number;
}

export interface MafiaChatMessage {
    id: string;
    playerId: string;
    nickname: string;
    message: string;
    timestamp: number;
}

export interface MafiaState {
    phase: MafiaPhase;
    rolesByPlayerId: Record<string, MafiaRole>;
    alivePlayerIds: string[];
    nightVotes: Record<string, string>; // Voter ID -> Target ID
    dayVotes: Record<string, string>; // Voter ID -> Target ID or 'skip'
    eliminatedHistory: MafiaElimination[];
    roundNumber: number;
    timerEndsAt?: number;
    chat: MafiaChatMessage[];
    winner?: 'mafia' | 'citizens';
}

export type MafiaEvent =
    | { type: 'MAFIA_START_GAME' }
    | { type: 'MAFIA_CHAT_SEND'; message: string }
    | { type: 'MAFIA_NIGHT_VOTE'; targetPlayerId: string }
    | { type: 'MAFIA_DAY_VOTE'; targetPlayerId: string }
    | { type: 'MAFIA_SKIP' }
    | { type: 'MAFIA_RESET' };
