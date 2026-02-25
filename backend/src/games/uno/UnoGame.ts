import { GameModule, RoomContext, ServerAction, Player } from '../../shared/types';
import { UnoState, UnoEvent, UnoCard, UnoColor, UnoValue } from '../../shared/uno';
import { v4 as uuidv4 } from 'uuid';

export class UnoGameModule implements GameModule<UnoState, UnoEvent> {
    createInitialState(context: RoomContext): UnoState {
        return {
            phase: 'lobby',
            playersOrder: [],
            currentTurnIndex: 0,
            direction: 1,
            deck: [],
            discardPile: [],
            currentColor: 'red',
            handsByPlayerId: {},
            unoCalledByPlayerId: {},
        };
    }

    getPublicState(state: UnoState, viewerPlayerId: string): any {
        const handsCount: Record<string, number> = {};
        Object.keys(state.handsByPlayerId).forEach(id => {
            handsCount[id] = state.handsByPlayerId[id].length;
        });

        return {
            phase: state.phase,
            playersOrder: state.playersOrder,
            currentTurnIndex: state.currentTurnIndex,
            direction: state.direction,
            topDiscard: state.discardPile[state.discardPile.length - 1],
            currentColor: state.currentColor,
            handsCount,
            unoCalledByPlayerId: state.unoCalledByPlayerId,
            winner: state.winner,
            lastAction: state.lastAction,
            myHand: state.handsByPlayerId[viewerPlayerId] || [], // Private state included in public view for simplicity in this bridge, or can be separate
        };
    }

    handleEvent(state: UnoState, context: RoomContext, playerId: string, event: UnoEvent): { newState: UnoState; serverActions?: ServerAction[] } {
        let newState = { ...state };
        const actions: ServerAction[] = [];

        switch (event.type) {
            case 'UNO_START_GAME':
                if (playerId !== context.hostPlayerId || state.phase !== 'lobby') break;
                if (context.players.length < 2) break;
                newState = this.startGame(newState, context.players.map(p => p.id));
                actions.push({ type: 'BROADCAST_PUBLIC_STATE' });
                actions.push({ type: 'CHANGE_ROOM_STATUS', status: 'in_game' });
                break;

            case 'UNO_PLAY_CARD':
                if (state.phase !== 'in_game' || !this.isPlayersTurn(state, playerId)) break;
                newState = this.playCard(newState, playerId, event.cardId, event.chosenColor);
                actions.push({ type: 'BROADCAST_PUBLIC_STATE' });
                break;

            case 'UNO_DRAW_CARD':
                if (state.phase !== 'in_game' || !this.isPlayersTurn(state, playerId)) break;
                newState = this.drawCard(newState, playerId);
                actions.push({ type: 'BROADCAST_PUBLIC_STATE' });
                break;

            case 'UNO_PASS_TURN':
                if (state.phase !== 'in_game' || !this.isPlayersTurn(state, playerId)) break;
                // Only allow pass if they just drew a card that was not playable or choose not to play
                // For MVP: allow pass after draw.
                newState = this.advanceTurn(newState);
                actions.push({ type: 'BROADCAST_PUBLIC_STATE' });
                break;

            case 'UNO_CALL_UNO':
                if (state.handsByPlayerId[playerId].length === 1) {
                    newState.unoCalledByPlayerId[playerId] = true;
                } else {
                    // Penalty for calling UNO without 1 card? Usually not a rule, but we can ignore.
                }
                actions.push({ type: 'BROADCAST_PUBLIC_STATE' });
                break;

            case 'UNO_CHALLENGE_WILD_DRAW4':
                if (state.phase !== 'in_game' || !this.isPlayersTurn(state, playerId)) break;
                // Logic for challenging the previous player's +4
                const prevTargetIndex = (state.currentTurnIndex - state.direction + state.playersOrder.length) % state.playersOrder.length;
                const prevPlayerId = state.playersOrder[prevTargetIndex];

                const colorBeforePlus4 = state.discardPile[state.discardPile.length - 2]?.color;
                const hadColor = state.handsByPlayerId[prevPlayerId].some(c => c.color === colorBeforePlus4);

                if (hadColor) {
                    // ILLEGAL: Prev player draws 4
                    for (let i = 0; i < 4; i++) newState = this.drawCard(newState, prevPlayerId);
                } else {
                    // LEGAL: Challenger draws 6
                    for (let i = 0; i < 6; i++) newState = this.drawCard(newState, playerId);
                    newState = this.advanceTurn(newState);
                }
                actions.push({ type: 'BROADCAST_PUBLIC_STATE' });
                break;

            case 'UNO_RESET':
                if (playerId !== context.hostPlayerId) break;
                newState = this.createInitialState(context);
                actions.push({ type: 'BROADCAST_PUBLIC_STATE' });
                actions.push({ type: 'CHANGE_ROOM_STATUS', status: 'lobby' });
                break;
        }

        return { newState, serverActions: actions };
    }

    private isPlayersTurn(state: UnoState, playerId: string): boolean {
        return state.playersOrder[state.currentTurnIndex] === playerId;
    }

    private startGame(state: UnoState, playerIds: string[]): UnoState {
        const deck = this.createDeck();
        const shuffled = [...deck].sort(() => Math.random() - 0.5);

        const hands: Record<string, UnoCard[]> = {};
        playerIds.forEach(id => {
            hands[id] = shuffled.splice(0, 7);
        });

        let firstDiscard = shuffled.splice(0, 1)[0];
        // If first discard is Wild Draw Four, put it back and pull another? 
        // Standard rules: If Wild Draw Four is first, return to deck and shuffle.
        // For MVP: Just pull until it's not wild draw four.
        while (firstDiscard.value === 'wild_draw_four') {
            shuffled.push(firstDiscard);
            shuffled.sort(() => Math.random() - 0.5);
            firstDiscard = shuffled.splice(0, 1)[0];
        }

        const newState: UnoState = {
            ...state,
            phase: 'in_game',
            playersOrder: [...playerIds].sort(() => Math.random() - 0.5),
            currentTurnIndex: 0,
            direction: 1,
            deck: shuffled,
            discardPile: [firstDiscard],
            currentColor: firstDiscard.color === 'wild' ? 'red' : firstDiscard.color,
            handsByPlayerId: hands,
            unoCalledByPlayerId: {},
        };

        // Apply first card effect if it's an action card (excluding wild draw four handled above)
        return this.applyActionEffect(newState, firstDiscard, true);
    }

    private createDeck(): UnoCard[] {
        const colors: UnoColor[] = ['red', 'blue', 'green', 'yellow'];
        const deck: UnoCard[] = [];

        colors.forEach(color => {
            // One '0'
            deck.push({ id: uuidv4(), color, value: '0' });
            // Two of each 1-9, skip, reverse, draw_two
            ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'skip', 'reverse', 'draw_two'].forEach(val => {
                deck.push({ id: uuidv4(), color, value: val as UnoValue });
                deck.push({ id: uuidv4(), color, value: val as UnoValue });
            });
        });

        // 4 Wild and 4 Wild Draw Four
        for (let i = 0; i < 4; i++) {
            deck.push({ id: uuidv4(), color: 'wild', value: 'wild' });
            deck.push({ id: uuidv4(), color: 'wild', value: 'wild_draw_four' });
        }

        return deck;
    }

    private playCard(state: UnoState, playerId: string, cardId: string, chosenColor?: UnoColor): UnoState {
        const hand = state.handsByPlayerId[playerId];
        const cardIndex = hand.findIndex(c => c.id === cardId);
        if (cardIndex === -1) return state;

        const card = hand[cardIndex];
        const topCard = state.discardPile[state.discardPile.length - 1];

        // Validate playability
        const isPlayable = card.color === 'wild' ||
            card.color === state.currentColor ||
            card.value === topCard.value;

        if (!isPlayable) return state;

        // Remove from hand
        const newHand = [...hand];
        newHand.splice(cardIndex, 1);

        const newState: UnoState = {
            ...state,
            discardPile: [...state.discardPile, card],
            currentColor: card.color === 'wild' ? (chosenColor || 'red') : card.color,
            handsByPlayerId: { ...state.handsByPlayerId, [playerId]: newHand },
            lastAction: { playerId, type: 'PLAY', card }
        };

        // Check win condition
        if (newHand.length === 0) {
            newState.phase = 'ended';
            newState.winner = playerId;
            return newState;
        }

        // Apply action effects
        return this.applyActionEffect(newState, card);
    }

    private drawCard(state: UnoState, playerId: string): UnoState {
        let deck = [...state.deck];
        if (deck.length === 0) {
            // Re-shuffle discard pile into deck
            const topDiscard = state.discardPile.pop()!;
            deck = [...state.discardPile].sort(() => Math.random() - 0.5);
            state.discardPile = [topDiscard];
        }

        const card = deck.pop()!;
        const newHand = [...state.handsByPlayerId[playerId], card];

        return {
            ...state,
            deck,
            handsByPlayerId: { ...state.handsByPlayerId, [playerId]: newHand },
            lastAction: { playerId, type: 'DRAW' }
        };
    }

    private applyActionEffect(state: UnoState, card: UnoCard, isFirstCard: boolean = false): UnoState {
        let newState = { ...state };

        switch (card.value) {
            case 'skip':
                newState = this.advanceTurn(newState);
                break;
            case 'reverse':
                if (newState.playersOrder.length === 2) {
                    // In 2 player game, reverse acts as skip
                    newState = this.advanceTurn(newState);
                } else {
                    newState.direction *= -1;
                }
                break;
            case 'draw_two':
                newState = this.performDraw(newState, 2);
                newState = this.advanceTurn(newState); // Skip next player
                break;
            case 'wild_draw_four':
                newState = this.performDraw(newState, 4);
                newState = this.advanceTurn(newState); // Skip next player
                break;
        }

        if (!isFirstCard) {
            newState = this.advanceTurn(newState);
        }

        return newState;
    }

    private performDraw(state: UnoState, count: number): UnoState {
        let newState = { ...state };
        const nextPlayerIndex = this.getNextPlayerIndex(state);
        const nextPlayerId = state.playersOrder[nextPlayerIndex];

        for (let i = 0; i < count; i++) {
            newState = this.drawCard(newState, nextPlayerId);
        }
        return newState;
    }

    private advanceTurn(state: UnoState): UnoState {
        const nextIndex = this.getNextPlayerIndex(state);
        return { ...state, currentTurnIndex: nextIndex };
    }

    private getNextPlayerIndex(state: UnoState): number {
        let nextIndex = state.currentTurnIndex + state.direction;
        if (nextIndex >= state.playersOrder.length) nextIndex = 0;
        if (nextIndex < 0) nextIndex = state.playersOrder.length - 1;
        return nextIndex;
    }
}
