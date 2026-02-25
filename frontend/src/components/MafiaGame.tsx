import React, { useState, useEffect, useMemo } from 'react';
import { useSocket } from '../context/SocketContext';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Send, Skull, Vote, MessageSquare, Timer,
    SkipForward, User, Users, Shield, Target,
    ChevronDown, ChevronUp, LogOut, RefreshCw
} from 'lucide-react';

export const MafiaGame: React.FC = () => {
    const { roomState, emit, playerId } = useSocket();
    const [chatMessage, setChatMessage] = useState('');
    const [timeLeft, setTimeLeft] = useState(0);
    const [isDeadExpanded, setIsDeadExpanded] = useState(false);

    const gameState = roomState.gameState;
    const myRole = gameState.rolesByPlayerId[playerId!];
    const isAlive = gameState.alivePlayerIds.includes(playerId!);
    const isMafia = myRole === 'mafia';
    const isHost = roomState.hostPlayerId === playerId;

    // Split players into alive and dead
    const alivePlayers = useMemo(() =>
        roomState.players.filter((p: any) => gameState.alivePlayerIds.includes(p.id)),
        [roomState.players, gameState.alivePlayerIds]
    );

    const deadPlayers = useMemo(() =>
        roomState.players.filter((p: any) => !gameState.alivePlayerIds.includes(p.id)),
        [roomState.players, gameState.alivePlayerIds]
    );

    useEffect(() => {
        if (!gameState.timerEndsAt) return;
        const interval = setInterval(() => {
            const diff = Math.max(0, Math.floor((gameState.timerEndsAt - Date.now()) / 1000));
            setTimeLeft(diff);
            if (diff === 0) clearInterval(interval);
        }, 1000);
        return () => clearInterval(interval);
    }, [gameState.timerEndsAt]);

    const handleSendMessage = (e: React.FormEvent) => {
        e.preventDefault();
        if (!chatMessage.trim()) return;
        emit('GAME_EVENT', { event: { type: 'MAFIA_CHAT_SEND', message: chatMessage } });
        setChatMessage('');
    };

    const currentVote = gameState.phase === 'night'
        ? (gameState.nightVotes?.[playerId!] || null)
        : (gameState.dayVotes?.[playerId!] || null);

    const getPhaseDisplay = (phase: string) => {
        switch (phase) {
            case 'roles': return { label: 'ROLE ASSIGNMENT', color: 'bg-indigo-500' };
            case 'night': return { label: 'NIGHT PHASE', color: 'bg-indigo-900' };
            case 'day_discuss': return { label: 'DAY DISCUSSION', color: 'bg-amber-600' };
            case 'day_vote': return { label: 'VOTING TIME', color: 'bg-red-600' };
            case 'ended': return { label: 'GAME OVER', color: 'bg-emerald-600' };
            default: return { label: phase.toUpperCase(), color: 'bg-gray-600' };
        }
    };

    const phaseUI = getPhaseDisplay(gameState.phase);

    return (
        <div className="min-h-screen flex flex-col bg-[#0f172a] text-slate-100 overflow-hidden font-default">
            {/* 1. TOP HEADER BAR */}
            <header className="h-16 px-6 glass border-b border-white/5 flex items-center justify-between z-50">
                <div className="flex items-center space-x-3">
                    <div className={`${phaseUI.color} px-4 py-1.5 rounded-full text-xs font-black tracking-widest shadow-lg shadow-black/20 flex items-center space-x-2`}>
                        <div className={`w-2 h-2 rounded-full bg-white animate-pulse`} />
                        <span>{phaseUI.label}</span>
                    </div>
                </div>

                <div className="absolute left-1/2 -translate-x-1/2">
                    <div className="relative w-12 h-12 flex items-center justify-center">
                        <svg className="absolute w-full h-full -rotate-90">
                            <circle cx="24" cy="24" r="20" fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="3" />
                            <circle
                                cx="24" cy="24" r="20" fill="none"
                                stroke={timeLeft < 10 ? '#ef4444' : '#e94560'}
                                strokeWidth="3"
                                strokeDasharray="125.6"
                                strokeDashoffset={125.6 - (125.6 * timeLeft) / 60}
                                className="transition-all duration-1000"
                            />
                        </svg>
                        <span className="font-mono text-lg font-bold">{timeLeft}</span>
                    </div>
                </div>

                <div className="flex items-center space-x-4">
                    <div className={`px-4 py-1.5 rounded-lg flex items-center space-x-2 border ${!isAlive ? 'border-slate-500 bg-slate-500/10 text-slate-400' :
                            isMafia ? 'border-red-500 bg-red-500/10 text-red-500' :
                                'border-blue-500 bg-blue-500/10 text-blue-500'
                        }`}>
                        {!isAlive ? <Skull className="w-4 h-4" /> : isMafia ? <Target className="w-4 h-4" /> : <Shield className="w-4 h-4" />}
                        <span className="text-xs font-black tracking-widest uppercase">
                            {!isAlive ? 'Eliminated' : myRole}
                        </span>
                    </div>
                    {isHost && (
                        <button onClick={() => emit('GAME_EVENT', { event: { type: 'MAFIA_SKIP' } })} className="p-2 hover:bg-white/10 rounded-lg transition-colors text-slate-400 hover:text-white" title="Advance Phase">
                            <SkipForward className="w-5 h-5" />
                        </button>
                    )}
                </div>
            </header>

            {/* 2. MAIN LAYOUT */}
            <main className="flex-1 flex flex-col md:flex-row p-4 gap-4 overflow-hidden">

                {/* LEFT PANEL – Players */}
                <div className="w-full md:w-80 flex flex-col gap-4 overflow-hidden">
                    <div className="flex items-center justify-between px-2">
                        <h2 className="text-sm font-black text-slate-400 uppercase tracking-widest flex items-center space-x-2">
                            <Users className="w-4 h-4" />
                            <span>Players</span>
                        </h2>
                    </div>

                    <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-6">
                        {/* Alive Section */}
                        <div className="space-y-3">
                            <div className="flex items-center space-x-2 px-2">
                                <div className="w-1.5 h-1.5 rounded-full bg-green-500" />
                                <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">Alive — {alivePlayers.length}</span>
                            </div>
                            <div className="flex flex-col gap-2">
                                {alivePlayers.map((p: any) => {
                                    const isMe = p.id === playerId;
                                    const canVote = (gameState.phase === 'night' && isMafia && isAlive && p.id !== playerId && gameState.rolesByPlayerId[p.id] !== 'mafia') ||
                                        (gameState.phase === 'day_vote' && isAlive && p.id !== playerId);
                                    const idx = roomState.players.findIndex((pl: any) => pl.id === p.id);

                                    return (
                                        <motion.div
                                            key={p.id}
                                            layout
                                            className={`player-card glass color-${idx % 12} p-3 rounded-xl flex items-center space-x-3 group ${isMe ? 'is-me pulse-primary' : ''} ${canVote ? 'cursor-pointer hover:border-white/20' : ''}`}
                                            onClick={() => canVote && emit('GAME_EVENT', { event: { type: gameState.phase === 'night' ? 'MAFIA_NIGHT_VOTE' : 'MAFIA_DAY_VOTE', targetPlayerId: p.id } })}
                                        >
                                            <div className="avatar w-10 h-10 rounded-xl flex items-center justify-center text-sm shadow-xl">
                                                {p.nickname[0].toUpperCase()}
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <div className="text-sm font-bold truncate flex items-center space-x-2">
                                                    <span>{p.nickname}</span>
                                                    {isMe && <span className="text-[9px] bg-white/10 px-1.5 py-0.5 rounded text-white/60">YOU</span>}
                                                </div>
                                                <div className="flex items-center space-x-2">
                                                    {!p.isConnected && <span className="text-[9px] text-red-400 font-bold uppercase animate-pulse">Offline</span>}
                                                    {gameState.phase === 'ended' && (
                                                        <span className={`text-[9px] font-bold uppercase ${gameState.rolesByPlayerId[p.id] === 'mafia' ? 'text-red-500' : 'text-blue-400'}`}>
                                                            {gameState.rolesByPlayerId[p.id]}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                            {currentVote === p.id && (
                                                <div className="w-6 h-6 rounded-full bg-[#e94560] flex items-center justify-center shadow-lg shadow-red-500/40">
                                                    <Vote className="w-3.5 h-3.5 text-white" />
                                                </div>
                                            )}
                                        </motion.div>
                                    );
                                })}
                            </div>
                        </div>

                        {/* Dead Section */}
                        <div className="space-y-3">
                            <button
                                onClick={() => setIsDeadExpanded(!isDeadExpanded)}
                                className="flex items-center justify-between w-full px-2 group"
                            >
                                <div className="flex items-center space-x-2">
                                    <Skull className="w-3.5 h-3.5 text-slate-500" />
                                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-tighter">Eliminated — {deadPlayers.length}</span>
                                </div>
                                {isDeadExpanded ? <ChevronUp className="w-3 h-3 text-slate-500" /> : <ChevronDown className="w-3 h-3 text-slate-500" />}
                            </button>

                            {isDeadExpanded && (
                                <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="flex flex-col gap-2">
                                    {deadPlayers.map((p: any) => (
                                        <div
                                            key={p.id}
                                            className="glass bg-slate-900/40 p-3 rounded-xl flex items-center space-x-3 opacity-50 grayscale border-dashed border-white/5"
                                        >
                                            <div className="avatar w-10 h-10 rounded-xl flex items-center justify-center text-sm bg-slate-800 text-slate-500">
                                                {p.nickname[0].toUpperCase()}
                                            </div>
                                            <span className="text-sm font-medium text-slate-400 line-through">{p.nickname}</span>
                                        </div>
                                    ))}
                                    {deadPlayers.length === 0 && <div className="text-[10px] text-center text-slate-600 italic py-2">No casualties yet</div>}
                                </motion.div>
                            )}
                        </div>
                    </div>
                </div>

                {/* RIGHT PANEL – Game Interaction */}
                <div className="flex-1 glass-panel flex flex-col relative overflow-hidden border border-white/5 shadow-2xl">
                    <AnimatePresence mode="wait">
                        {/* NIGHT UI */}
                        {gameState.phase === 'night' && (
                            <motion.div
                                key="night" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }}
                                className="flex-1 flex flex-col items-center justify-center p-8 text-center"
                            >
                                {isMafia ? (
                                    <div className="space-y-6 max-w-sm">
                                        <div className="w-20 h-20 bg-red-500/10 rounded-full flex items-center justify-center mx-auto border border-red-500/20">
                                            <Target className="w-10 h-10 text-red-500" />
                                        </div>
                                        <h2 className="text-3xl font-black text-white">Choose a target</h2>
                                        <p className="text-slate-400">Select a citizen to eliminate tonight. Majority vote wins.</p>
                                    </div>
                                ) : (
                                    <div className="space-y-6 max-w-sm">
                                        <div className="w-20 h-20 bg-slate-500/10 rounded-full flex items-center justify-center mx-auto border border-slate-500/20">
                                            <Shield className="w-10 h-10 text-slate-400 animate-pulse" />
                                        </div>
                                        <h2 className="text-3xl font-black text-white">Night Falls...</h2>
                                        <p className="text-slate-400">Wait for the sun to rise. The Mafia is currently on the move.</p>
                                    </div>
                                )}
                            </motion.div>
                        )}

                        {/* DISCUSSION UI */}
                        {gameState.phase === 'day_discuss' && (
                            <motion.div
                                key="chat" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                                className="flex-1 flex flex-col overflow-hidden"
                            >
                                <div className="p-4 border-b border-white/5 flex items-center justify-between">
                                    <div className="flex items-center space-x-2">
                                        <MessageSquare className="w-4 h-4 text-amber-500" />
                                        <span className="text-xs font-black uppercase tracking-widest text-amber-500">Live Chat</span>
                                    </div>
                                    <span className="text-[10px] text-slate-500 italic">Visible to all living players</span>
                                </div>

                                <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3 custom-scrollbar">
                                    {gameState.chat.length === 0 && (
                                        <div className="flex-1 flex items-center justify-center text-slate-600 text-sm italic">
                                            Start the discussion...
                                        </div>
                                    )}
                                    {gameState.chat.map((m: any) => {
                                        const isMe = m.playerId === playerId;
                                        return (
                                            <div key={m.id} className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}>
                                                {!isMe && <span className="text-[10px] text-slate-500 ml-2 mb-1 font-bold">{m.nickname}</span>}
                                                <div className={`px-4 py-2 rounded-2xl text-sm max-w-[80%] shadow-lg ${isMe ? 'bg-indigo-600 text-white rounded-br-none' : 'bg-slate-800 text-slate-200 rounded-bl-none'
                                                    }`}>
                                                    {m.message}
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>

                                <div className="p-4 bg-black/20 border-t border-white/5">
                                    {isAlive ? (
                                        <form onSubmit={handleSendMessage} className="relative flex items-center gap-2">
                                            <input
                                                type="text"
                                                value={chatMessage}
                                                onChange={(e) => setChatMessage(e.target.value)}
                                                placeholder="Type your defense or accusation..."
                                            />
                                            <button type="submit" className="btn-primary !p-3.5">
                                                <Send className="w-5 h-5" />
                                            </button>
                                        </form>
                                    ) : (
                                        <div className="text-center text-slate-500 text-xs italic py-2">
                                            The dead remain silent...
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        )}

                        {/* ENDED UI */}
                        {gameState.phase === 'ended' && (
                            <motion.div
                                key="ended" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }}
                                className="flex-1 flex flex-col items-center justify-center p-8 text-center"
                            >
                                <div className={`mb-8 p-12 rounded-[2rem] glass border-2 ${gameState.winner === 'mafia' ? 'border-red-500/30' : 'border-emerald-500/30'}`}>
                                    <h1 className="text-6xl font-black mb-2 tracking-tighter">
                                        {gameState.winner === 'mafia' ? (
                                            <span className="text-red-500">MAFIA WINS</span>
                                        ) : (
                                            <span className="text-emerald-500">CITIZENS WIN</span>
                                        )}
                                    </h1>
                                    <p className="text-slate-400 text-lg">The conflict has come to an end.</p>

                                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-12">
                                        {isHost && (
                                            <button
                                                onClick={() => emit('GAME_EVENT', { event: { type: 'MAFIA_RESET' } })}
                                                className="btn-primary w-full sm:w-auto flex items-center justify-center space-x-2"
                                            >
                                                <RefreshCw className="w-5 h-5" />
                                                <span>New Round</span>
                                            </button>
                                        )}
                                        <button
                                            onClick={() => { localStorage.removeItem('mafia_roomCode'); window.location.reload(); }}
                                            className="btn-secondary w-full sm:w-auto flex items-center justify-center space-x-2"
                                        >
                                            <LogOut className="w-5 h-5" />
                                            <span>Main Menu</span>
                                        </button>
                                    </div>
                                </div>
                            </motion.div>
                        )}
                    </AnimatePresence>
                </div>
            </main>

            {/* 3. LOG FOOTER (Optional/Subtle) */}
            <footer className="h-10 px-6 glass border-t border-white/5 flex items-center justify-center">
                <div className="flex items-center space-x-2 text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                    {gameState.eliminatedHistory.length > 0 ? (
                        <div className="flex items-center space-x-2">
                            <Skull className="w-3 h-3" />
                            <span>Latest: {roomState.players.find((p: any) => p.id === gameState.eliminatedHistory[gameState.eliminatedHistory.length - 1].playerId)?.nickname} was eliminated.</span>
                        </div>
                    ) : (
                        <span>Round {gameState.roundNumber} — All quiet in the city...</span>
                    )}
                </div>
            </footer>
        </div>
    );
};
