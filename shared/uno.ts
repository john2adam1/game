export type UnoColor = 'red' | 'blue' | 'green' | 'yellow' | 'wild';
export type UnoValue =
    | '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9'
    | 'skip' | 'reverse' | 'draw_two' | 'wild' | 'wild_draw_four';

export interface UnoCard {
    id: string;
    color: UnoColor;
    value: UnoValue;
}

export type UnoPhase = 'lobby' | 'in_game' | 'ended';

export interface UnoState {
    phase: UnoPhase;
    playersOrder: string[];
    currentTurnIndex: number;
    direction: 1 | -1;
    deck: UnoCard[]; // Server-only secret
    discardPile: UnoCard[];
    currentColor: UnoColor;
    handsByPlayerId: Record<string, UnoCard[]>; // Secret
    unoCalledByPlayerId: Record<string, boolean>;
    winner?: string;
    lastAction?: {
        playerId: string;
        type: string;
        card?: UnoCard;
        message?: string;
    };
}

export type UnoEvent =
    | { type: 'UNO_START_GAME' }
    | { type: 'UNO_PLAY_CARD'; cardId: string; chosenColor?: UnoColor }
    | { type: 'UNO_DRAW_CARD' }
    | { type: 'UNO_PASS_TURN' }
    | { type: 'UNO_CALL_UNO' }
    | { type: 'UNO_CHALLENGE_WILD_DRAW4' }
    | { type: 'UNO_RESET' };
