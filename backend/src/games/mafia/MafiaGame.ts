import { GameModule, RoomContext, ServerAction, Player } from '../../shared/types';
import { MafiaState, MafiaEvent, MafiaRole, MafiaPhase, MafiaElimination } from '../../shared/mafia';
import { v4 as uuidv4 } from 'uuid';

export class MafiaGameModule implements GameModule<MafiaState, MafiaEvent> {
    createInitialState(context: RoomContext): MafiaState {
        return {
            phase: 'lobby',
            rolesByPlayerId: {},
            alivePlayerIds: context.players.map((p: Player) => p.id),
            nightVotes: {},
            dayVotes: {},
            eliminatedHistory: [],
            roundNumber: 0,
            chat: [],
        };
    }

    getPublicState(state: MafiaState, viewerPlayerId: string): any {
        const viewerRole = state.rolesByPlayerId[viewerPlayerId];
        const isMafia = viewerRole === 'mafia';

        return {
            phase: state.phase,
            alivePlayerIds: state.alivePlayerIds,
            // Hide roles unless it's the viewer's own role or they are mafia seeing other mafia
            rolesByPlayerId: Object.fromEntries(
                Object.entries(state.rolesByPlayerId).map(([id, role]) => {
                    if (id === viewerPlayerId) return [id, role];
                    if (isMafia && role === 'mafia' && state.phase !== 'lobby') return [id, role];
                    if (state.phase === 'ended') return [id, role];
                    return [id, 'unknown'];
                })
            ),
            dayVotes: state.dayVotes,
            nightVotes: isMafia ? state.nightVotes : {},
            eliminatedHistory: state.eliminatedHistory,
            roundNumber: state.roundNumber,
            timerEndsAt: state.timerEndsAt,
            chat: state.chat,
            winner: state.winner,
        };
    }

    handleEvent(state: MafiaState, context: RoomContext, playerId: string, event: MafiaEvent): { newState: MafiaState; serverActions?: ServerAction[] } {
        let newState = { ...state };
        const actions: ServerAction[] = [];

        switch (event.type) {
            case 'MAFIA_START_GAME':
                if (playerId !== context.hostPlayerId || state.phase !== 'lobby') break;
                if (context.players.length < 4) break;

                newState = this.assignRoles(newState, context.players.map((p: Player) => p.id));
                newState.phase = 'roles';
                newState.timerEndsAt = Date.now() + 5000;
                actions.push({ type: 'BROADCAST_PUBLIC_STATE' });
                actions.push({ type: 'CHANGE_ROOM_STATUS', status: 'in_game' });
                break;

            case 'MAFIA_CHAT_SEND':
                if (state.phase !== 'day_discuss' || !state.alivePlayerIds.includes(playerId)) break;
                const player = context.players.find((p: Player) => p.id === playerId);
                if (!player) break;

                newState.chat = [...state.chat, {
                    id: uuidv4(),
                    playerId,
                    nickname: player.nickname,
                    message: event.message,
                    timestamp: Date.now()
                }].slice(-50);
                actions.push({ type: 'BROADCAST_PUBLIC_STATE' });
                break;

            case 'MAFIA_NIGHT_VOTE':
                if (state.phase !== 'night' || state.rolesByPlayerId[playerId] !== 'mafia' || !state.alivePlayerIds.includes(playerId)) break;
                if (!state.alivePlayerIds.includes(event.targetPlayerId)) break;

                newState.nightVotes = { ...state.nightVotes, [playerId]: event.targetPlayerId };
                actions.push({ type: 'BROADCAST_PUBLIC_STATE' });
                break;

            case 'MAFIA_DAY_VOTE':
                if (state.phase !== 'day_vote' || !state.alivePlayerIds.includes(playerId)) break;
                if (!state.alivePlayerIds.includes(event.targetPlayerId) && event.targetPlayerId !== 'skip') break;

                newState.dayVotes = { ...state.dayVotes, [playerId]: event.targetPlayerId };
                actions.push({ type: 'BROADCAST_PUBLIC_STATE' });
                break;

            case 'MAFIA_SKIP':
                if (playerId !== context.hostPlayerId && playerId !== 'SYSTEM') break;
                newState = this.advancePhase(newState, context);
                actions.push({ type: 'BROADCAST_PUBLIC_STATE' });
                break;

            case 'MAFIA_RESET':
                if (playerId !== context.hostPlayerId) break;
                newState = this.createInitialState(context);
                actions.push({ type: 'BROADCAST_PUBLIC_STATE' });
                actions.push({ type: 'CHANGE_ROOM_STATUS', status: 'lobby' });
                break;
        }

        return { newState, serverActions: actions };
    }

    private assignRoles(state: MafiaState, playerIds: string[]): MafiaState {
        const shuffled = [...playerIds].sort(() => Math.random() - 0.5);
        const mafiaCount = Math.max(1, Math.floor(playerIds.length / 4));
        const roles: Record<string, MafiaRole> = {};

        shuffled.forEach((id, index) => {
            roles[id] = index < mafiaCount ? 'mafia' : 'citizen';
        });

        return {
            ...state,
            rolesByPlayerId: roles,
            alivePlayerIds: [...playerIds],
            roundNumber: 1
        };
    }

    private advancePhase(state: MafiaState, context: RoomContext): MafiaState {
        const nextPhaseMap: Record<MafiaPhase, MafiaPhase> = {
            'lobby': 'roles',
            'roles': 'night',
            'night': 'day_discuss',
            'day_discuss': 'day_vote',
            'day_vote': 'night',
            'ended': 'ended'
        };

        let newState = { ...state, phase: nextPhaseMap[state.phase] };

        if (state.phase === 'roles') {
            newState.phase = 'night';
            newState.timerEndsAt = Date.now() + 30000;
        } else if (state.phase === 'night') {
            // Process night votes
            newState = this.processNightVotes(newState);
            newState.phase = 'day_discuss';
            newState.timerEndsAt = Date.now() + 60000;
        } else if (state.phase === 'day_discuss') {
            newState.phase = 'day_vote';
            newState.timerEndsAt = Date.now() + 30000;
            newState.dayVotes = {};
        } else if (state.phase === 'day_vote') {
            newState = this.processDayVotes(newState);
            newState.phase = 'night';
            newState.timerEndsAt = Date.now() + 30000;
            newState.roundNumber++;
        }

        // Check win conditions
        const winners = this.checkWinConditions(newState);
        if (winners) {
            newState.phase = 'ended';
            newState.winner = winners;
        }

        return newState;
    }

    private processNightVotes(state: MafiaState): MafiaState {
        const votes = Object.values(state.nightVotes) as string[];
        if (votes.length === 0) return state;

        const counts: Record<string, number> = {};
        votes.forEach((v: string) => counts[v] = (counts[v] || 0) + 1);

        const maxVotes = Math.max(...Object.values(counts));
        const targets = Object.keys(counts).filter((id: string) => counts[id] === maxVotes);
        const victimId = targets[Math.floor(Math.random() * targets.length)];

        return {
            ...state,
            alivePlayerIds: state.alivePlayerIds.filter((id: string) => id !== victimId),
            eliminatedHistory: [...state.eliminatedHistory, { playerId: victimId, reason: 'mafia', round: state.roundNumber } as MafiaElimination],
            nightVotes: {}
        };
    }

    private processDayVotes(state: MafiaState): MafiaState {
        const votes = Object.values(state.dayVotes).filter(v => v !== 'skip') as string[];
        if (votes.length === 0) return state;

        const counts: Record<string, number> = {};
        votes.forEach((v: string) => counts[v] = (counts[v] || 0) + 1);

        const maxVotes = Math.max(...Object.values(counts));
        // Require majority? The instructions say "Majority wins".
        // I'll implement simple plural majority for MVP.
        const targets = Object.keys(counts).filter((id: string) => counts[id] === maxVotes);

        if (targets.length === 1) {
            const victimId = targets[0];
            return {
                ...state,
                alivePlayerIds: state.alivePlayerIds.filter((id: string) => id !== victimId),
                eliminatedHistory: [...state.eliminatedHistory, { playerId: victimId, reason: 'vote', round: state.roundNumber } as MafiaElimination],
                dayVotes: {}
            };
        }

        return { ...state, dayVotes: {} }; // Tie -> No one eliminated
    }

    private checkWinConditions(state: MafiaState): 'mafia' | 'citizens' | null {
        const aliveMafia = state.alivePlayerIds.filter((id: string) => state.rolesByPlayerId[id] === 'mafia').length;
        const aliveCitizens = state.alivePlayerIds.length - aliveMafia;

        if (aliveMafia === 0) return 'citizens';
        if (aliveMafia >= aliveCitizens) return 'mafia';
        return null;
    }
}
