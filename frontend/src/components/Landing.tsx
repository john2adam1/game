import React, { useState } from 'react';
import { useSocket } from '../context/SocketContext';
import { motion } from 'framer-motion';
import { User, Play, ChevronRight, Sparkles, Shield, Target } from 'lucide-react';

export const Landing: React.FC = () => {
    const { emit, connected } = useSocket();
    const [nickname, setNickname] = useState(localStorage.getItem('mafia_nickname') || '');
    const [roomCode, setRoomCode] = useState('');
    const [selectedGame, setSelectedGame] = useState<any>('mafia');

    const handleCreate = () => {
        if (!nickname) return;
        localStorage.setItem('mafia_nickname', nickname);
        emit('ROOM_CREATE', { nickname, gameType: selectedGame });
    };

    const handleJoin = () => {
        if (!nickname || !roomCode) return;
        localStorage.setItem('mafia_nickname', nickname);
        localStorage.setItem('mafia_roomCode', roomCode.toUpperCase());
        emit('ROOM_JOIN', { roomCode: roomCode.toUpperCase(), nickname });
    };

    return (
        <div className="min-h-screen flex items-center justify-center p-6 bg-[#0f172a]">
            {/* Animated Background Overlay */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] bg-blue-500/10 blur-[120px] rounded-full" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[40%] h-[40%] bg-red-500/10 blur-[120px] rounded-full" />
            </div>

            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="w-full max-w-md z-10"
            >
                <div className="text-center mb-10">
                    <motion.div
                        initial={{ scale: 0.8 }}
                        animate={{ scale: 1 }}
                        className="inline-block p-4 rounded-3xl bg-gradient-to-br from-[#e94560] to-[#ff2e63] shadow-2xl shadow-red-500/20 mb-6"
                    >
                        <Shield className="w-12 h-12 text-white" />
                    </motion.div>
                    <h1 className="text-5xl font-black title-gradient mb-2 uppercase tracking-tighter">
                        Mafioso
                    </h1>
                    <p className="text-slate-400 font-medium tracking-wide">ULTIMATE PARTY STRATEGY</p>
                </div>

                <div className="glass p-8 rounded-[2.5rem] space-y-8 border-white/5 shadow-2xl">
                    <div className="space-y-4">
                        <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 ml-1">Your Identity</label>
                        <div className="relative group">
                            <div className="absolute left-4 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-[#e94560] transition-colors">
                                <User className="w-5 h-5" />
                            </div>
                            <input
                                type="text"
                                placeholder="Enter Nickname"
                                value={nickname}
                                onChange={(e) => setNickname(e.target.value)}
                                className="pl-12 !bg-slate-900/50 focus:!bg-slate-900 hover:border-white/20"
                            />
                        </div>
                    </div>

                    <div className="space-y-4">
                        <label className="text-[10px] font-black uppercase tracking-[0.2em] text-slate-500 ml-1">Select Game</label>
                        <div className="flex gap-4">
                            <button
                                onClick={() => setSelectedGame('mafia')}
                                className={`flex-1 p-4 rounded-2xl border transition-all flex flex-col items-center space-y-2 ${selectedGame === 'mafia' ? 'bg-[#e94560]/10 border-[#e94560] text-[#e94560]' : 'bg-slate-900/40 border-white/5 text-slate-500'}`}
                            >
                                <Target className="w-6 h-6" />
                                <span className="text-[10px] font-black uppercase">Mafia</span>
                            </button>
                            <button
                                onClick={() => setSelectedGame('uno')}
                                className={`flex-1 p-4 rounded-2xl border transition-all flex flex-col items-center space-y-2 ${selectedGame === 'uno' ? 'bg-amber-500/10 border-amber-500 text-amber-500' : 'bg-slate-900/40 border-white/5 text-slate-500'}`}
                            >
                                <Sparkles className="w-6 h-6" />
                                <span className="text-[10px] font-black uppercase">Uno</span>
                            </button>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-4">
                        <button
                            onClick={handleCreate}
                            disabled={!nickname || !connected}
                            className="btn-primary py-5 text-lg flex items-center justify-center space-x-3 group"
                        >
                            <span>Create {selectedGame === 'mafia' ? 'Mafia' : 'Uno'} Room</span>
                            <ChevronRight className="w-5 h-5 opacity-50" />
                        </button>

                        <div className="relative py-4 flex items-center">
                            <div className="flex-grow border-t border-white/5"></div>
                            <span className="flex-shrink mx-4 text-[10px] font-black text-slate-600 uppercase tracking-widest">OR JOIN EXISTING</span>
                            <div className="flex-grow border-t border-white/5"></div>
                        </div>

                        <div className="flex gap-2">
                            <input
                                type="text"
                                placeholder="6-Digit Code"
                                value={roomCode}
                                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                                maxLength={6}
                                className="text-center font-mono tracking-[0.3em] uppercase !w-[180px] !bg-slate-900/50"
                            />
                            <button
                                onClick={handleJoin}
                                disabled={!nickname || !roomCode || !connected}
                                className="btn-secondary !bg-white/10 hover:!bg-white/20 flex-1 flex items-center justify-center space-x-2"
                            >
                                <Play className="w-5 h-5 fill-current" />
                                <span>Join Game</span>
                            </button>
                        </div>
                    </div>
                </div>

                <div className="mt-8 flex items-center justify-center space-x-6 text-[10px] font-black text-slate-600 uppercase tracking-widest leading-none">
                    <div className="flex items-center space-x-2">
                        <div className={`w-2 h-2 rounded-full ${connected ? 'bg-green-500 shadow-[0_0_8px_rgba(34,197,94,0.5)]' : 'bg-red-500'}`} />
                        <span>Server: {connected ? 'Online' : 'Offline'}</span>
                    </div>
                    <span>v0.4.0-alpha</span>
                </div>
            </motion.div>
        </div>
    );
};
