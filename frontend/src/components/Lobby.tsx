import React from 'react';
import { useSocket } from '../context/SocketContext';
import { motion } from 'framer-motion';
import { ShieldCheck, Play, ArrowLeft, Users, Copy, Check } from 'lucide-react';
import { useState } from 'react';

export const Lobby: React.FC = () => {
    const { roomState, emit, playerId } = useSocket();
    const [copied, setCopied] = useState(false);

    if (!roomState) return null;

    const isHost = roomState.hostPlayerId === playerId;
    const playersCount = roomState.players.length;
    const gameType = roomState.gameType;

    const minPlayers = gameType === 'uno' ? 2 : 4;

    const handleStart = () => {
        if (playersCount >= minPlayers) {
            const type = gameType === 'uno' ? 'UNO_START_GAME' : 'MAFIA_START_GAME';
            emit('GAME_EVENT', { event: { type } });
        }
    };

    const handleLeave = () => {
        localStorage.removeItem('mafia_roomCode');
        window.location.reload();
    };

    const copyCode = () => {
        navigator.clipboard.writeText(roomState.roomCode);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#0f172a]">
            {/* Background elements */}
            <div className="absolute top-0 inset-x-0 h-64 bg-gradient-to-b from-indigo-500/10 to-transparent pointer-events-none" />

            <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="w-full max-w-4xl z-10 grid grid-cols-1 md:grid-cols-[1fr_350px] gap-6"
            >
                {/* Left Side: Players List */}
                <div className="glass p-8 rounded-[2.5rem] border-white/5 flex flex-col h-[600px]">
                    <div className="flex items-center justify-between mb-8">
                        <div>
                            <h1 className="text-3xl font-black text-white uppercase tracking-tighter">The Lobby</h1>
                            <div className="flex items-center space-x-2 text-slate-500 mt-1">
                                <Users className="w-4 h-4" />
                                <span className="text-xs font-bold uppercase tracking-widest">{playersCount} / 12 PLAYERS</span>
                            </div>
                        </div>
                        <button onClick={handleLeave} className="p-3 hover:bg-white/5 rounded-2xl transition-colors text-slate-500 hover:text-red-400">
                            <ArrowLeft className="w-6 h-6" />
                        </button>
                    </div>

                    <div className="flex-1 overflow-y-auto pr-2 custom-scrollbar">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {roomState.players.map((p: any, idx: number) => (
                                <motion.div
                                    key={p.id}
                                    initial={{ opacity: 0, x: -10 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: idx * 0.05 }}
                                    className={`p-4 rounded-2xl flex items-center space-x-4 border transition-all ${p.id === playerId ? 'bg-indigo-500/10 border-indigo-500/30' : 'bg-white/5 border-white/5'
                                        }`}
                                >
                                    <div className={`w-12 h-12 rounded-xl flex items-center justify-center text-lg font-black shadow-lg bg-slate-800 text-slate-400 color-${idx % 12} avatar`}>
                                        {p.nickname[0].toUpperCase()}
                                    </div>
                                    <div className="flex-1 min-w-0">
                                        <div className="flex items-center space-x-2">
                                            <span className="font-bold text-slate-100 truncate">{p.nickname}</span>
                                            {p.id === roomState.hostPlayerId && (
                                                <div className="bg-amber-500/20 text-amber-500 p-1 rounded-md" title="Room Host">
                                                    <ShieldCheck className="w-3 h-3" />
                                                </div>
                                            )}
                                        </div>
                                        <span className="text-[10px] text-slate-500 uppercase font-black tracking-widest">
                                            {p.id === playerId ? 'YOU' : 'PLAYER'}
                                        </span>
                                    </div>
                                    <div className="w-2 h-2 rounded-full bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]" />
                                </motion.div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Right Side: Room Info & Actions */}
                <div className="flex flex-col gap-6">
                    <div className="glass p-8 rounded-[2.5rem] border-white/5 text-center">
                        <span className="text-[10px] font-black text-slate-500 uppercase tracking-[0.3em]">Room Code</span>
                        <div className="mt-4 bg-slate-900/50 p-4 rounded-2xl flex items-center justify-between border border-white/5 hover:border-white/10 transition-colors group">
                            <span className="text-4xl font-black text-white tracking-[0.2em] font-mono pl-3">{roomState.roomCode}</span>
                            <button
                                onClick={copyCode}
                                className="p-2 bg-white/5 hover:bg-white/10 rounded-xl transition-all"
                            >
                                {copied ? <Check className="w-5 h-5 text-green-500" /> : <Copy className="w-5 h-5 text-slate-500 group-hover:text-white" />}
                            </button>
                        </div>
                        <p className="mt-4 text-xs text-slate-500 leading-relaxed font-medium">
                            Share this code with your friends to bring them into the shadows.
                        </p>
                    </div>

                    <div className="glass p-8 rounded-[2.5rem] border-white/5 flex-1 flex flex-col justify-end">
                        {isHost ? (
                            <div className="space-y-4">
                                <div className="p-4 rounded-2xl bg-indigo-500/5 border border-indigo-500/10 text-center mb-4">
                                    <span className="text-[10px] font-bold text-indigo-400/80 uppercase tracking-widest block mb-1">Host Controls — {gameType.toUpperCase()}</span>
                                    {playersCount < minPlayers ? (
                                        <p className="text-slate-500 text-xs">Waiting for {minPlayers - playersCount} more players...</p>
                                    ) : (
                                        <p className="text-emerald-400 text-xs font-bold">Ready to Begin!</p>
                                    )}
                                </div>
                                <button
                                    disabled={playersCount < minPlayers}
                                    onClick={handleStart}
                                    className={`btn-primary w-full py-5 text-xl flex items-center justify-center space-x-3 ${playersCount < minPlayers ? 'opacity-30 cursor-not-allowed scale-95 shadow-none grayscale' : ''}`}
                                >
                                    <Play className="w-6 h-6 fill-current" />
                                    <span>START {gameType.toUpperCase()}</span>
                                </button>
                            </div>
                        ) : (
                            <div className="text-center p-6 space-y-4">
                                <div className="inline-block p-4 rounded-3xl bg-slate-900/50 mb-2">
                                    <div className="w-4 h-4 rounded-full bg-indigo-500 animate-ping" />
                                </div>
                                <h3 className="text-white font-bold text-lg">Waiting for Host</h3>
                                <p className="text-slate-500 text-xs px-4">The game will start as soon as the host decides to begin.</p>
                            </div>
                        )}
                    </div>
                </div>
            </motion.div>
        </div>
    );
};
