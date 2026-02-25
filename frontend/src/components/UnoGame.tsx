import React, { useState } from 'react';
import { useSocket } from '../context/SocketContext';
import { motion, AnimatePresence } from 'framer-motion';
import type { UnoColor } from '../shared/uno';
import {
    Users, LogOut, RefreshCw,
    Layers, RotateCcw, SkipForward,
    Zap, X, HelpCircle,
    AlertCircle, History
} from 'lucide-react';

const CARD_COLORS: Record<UnoColor, string> = {
    red: 'bg-gradient-to-br from-red-500 to-red-700',
    blue: 'bg-gradient-to-br from-blue-500 to-blue-700',
    green: 'bg-gradient-to-br from-green-500 to-green-700',
    yellow: 'bg-gradient-to-br from-yellow-400 to-yellow-600',
    wild: 'bg-gradient-to-br from-zinc-800 to-black'
};

const UnoCard: React.FC<{
    card: any,
    onClick?: () => void,
    isPlayable?: boolean,
    size?: 'sm' | 'md' | 'lg'
}> = ({ card, onClick, isPlayable, size = 'md' }) => {
    const sizeClasses = {
        sm: 'w-12 h-16 text-xs',
        md: 'w-24 h-36 text-xl',
        lg: 'w-36 h-52 text-3xl'
    };

    return (
        <motion.div
            whileHover={isPlayable ? { y: -15, scale: 1.05 } : {}}
            whileTap={isPlayable ? { scale: 0.95 } : {}}
            onClick={onClick}
            className={`relative ${sizeClasses[size]} ${CARD_COLORS[card.color as UnoColor]} rounded-2xl shadow-2xl flex items-center justify-center font-black text-white border-2 transition-all shrink-0 ${isPlayable
                ? 'border-white cursor-pointer ring-4 ring-white/10 shadow-[0_0_20px_rgba(255,255,255,0.2)]'
                : 'border-white/5 opacity-80'
                } select-none overflow-hidden`}
        >
            {/* Corner Values */}
            <div className="absolute top-2 left-2 text-[0.6em] font-black">{card.value.toUpperCase()}</div>
            <div className="absolute bottom-2 right-2 text-[0.6em] font-black rotate-180">{card.value.toUpperCase()}</div>

            {/* Center Graphic */}
            <div className="bg-white/10 w-[80%] h-[60%] rounded-[100%] absolute flex items-center justify-center -rotate-[25deg] shadow-inner">
                <span className="rotate-[25deg] italic drop-shadow-lg scale-125">
                    {card.value === 'draw_two' ? '+2' :
                        card.value === 'wild_draw_four' ? '+4' :
                            card.value === 'skip' ? <SkipForward className="w-8 h-8" /> :
                                card.value === 'reverse' ? <RotateCcw className="w-8 h-8" /> :
                                    card.value === 'wild' ? 'W' : card.value}
                </span>
            </div>
        </motion.div>
    );
};

export const UnoGame: React.FC = () => {
    const { roomState, emit, playerId } = useSocket();
    const [showColorPicker, setShowColorPicker] = useState<any | null>(null);
    const [showGuide, setShowGuide] = useState(false);

    if (!roomState || roomState.gameType !== 'uno') return null;

    const gameState = roomState.gameState;
    const isMyTurn = gameState.playersOrder[gameState.currentTurnIndex] === playerId;
    const myHand = gameState.myHand || [];
    const topDiscard = gameState.topDiscard;
    const isHost = roomState.hostPlayerId === playerId;

    const handlePlayCard = (card: any) => {
        if (!isMyTurn) return;
        if (card.color === 'wild') {
            setShowColorPicker(card);
        } else {
            emit('GAME_EVENT', { event: { type: 'UNO_PLAY_CARD', cardId: card.id } });
        }
    };

    const selectColor = (color: string) => {
        if (showColorPicker) {
            emit('GAME_EVENT', {
                event: { type: 'UNO_PLAY_CARD', cardId: showColorPicker.id, chosenColor: color as UnoColor }
            });
            setShowColorPicker(null);
        }
    };

    const isPlayable = (card: any) => {
        if (!isMyTurn) return false;
        return card.color === 'wild' ||
            card.color === gameState.currentColor ||
            card.value === topDiscard.value;
    };

    return (
        <div className="min-h-screen flex flex-col bg-[#0f172a] text-slate-100 overflow-hidden font-default">
            {/* 1. TOP HEADER (Gaming HUD Style) */}
            <header className="h-16 px-6 glass border-b border-white/5 flex items-center justify-between z-50">
                <div className="flex items-center space-x-4">
                    <div className="bg-gradient-to-r from-amber-600 to-amber-700 px-4 py-1.5 rounded-full text-[10px] font-black tracking-widest flex items-center space-x-2 shadow-lg">
                        <Layers className="w-4 h-4" />
                        <span>UNO MATCH — ROUND 1</span>
                    </div>
                </div>

                <div className="absolute left-1/2 -translate-x-1/2 flex items-center space-x-6">
                    <div className="flex flex-col items-center">
                        <span className="text-[10px] font-black text-slate-500 tracking-[0.3em] uppercase mb-1">Direction</span>
                        <motion.div
                            animate={{ rotate: gameState.direction === 1 ? 360 : -360 }}
                            transition={{ duration: 10, repeat: Infinity, ease: "linear" }}
                        >
                            <RotateCcw className="w-5 h-5 text-indigo-400" />
                        </motion.div>
                    </div>
                </div>

                <div className="flex items-center space-x-3">
                    <button onClick={() => setShowGuide(true)} className="p-2.5 rounded-xl bg-white/5 hover:bg-white/10 transition-all text-slate-400 hover:text-white" title="How to play">
                        <HelpCircle className="w-5 h-5" />
                    </button>
                    {isHost && gameState.phase === 'ended' && (
                        <button onClick={() => emit('GAME_EVENT', { event: { type: 'UNO_RESET' } })} className="btn-primary flex items-center space-x-2">
                            <RefreshCw className="w-4 h-4" />
                            <span>RESET</span>
                        </button>
                    )}
                    <button onClick={() => window.location.reload()} className="p-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 transition-all text-red-500">
                        <LogOut className="w-5 h-5" />
                    </button>
                </div>
            </header>

            {/* 2. MAIN BATTLEFIELD */}
            <main className="flex-1 flex flex-col md:flex-row p-4 gap-4 overflow-hidden">

                {/* LEFT: Players (Mafia Style) */}
                <div className="w-full md:w-72 flex flex-col gap-4 overflow-hidden">
                    <div className="flex items-center justify-between px-2">
                        <h2 className="text-xs font-black text-slate-500 uppercase tracking-widest flex items-center space-x-2">
                            <Users className="w-4 h-4" />
                            <span>Opponents</span>
                        </h2>
                    </div>
                    <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col gap-3">
                        {roomState.players.map((p: any, idx: number) => {
                            const activeTurn = gameState.playersOrder[gameState.currentTurnIndex] === p.id;
                            const isMe = p.id === playerId;
                            return (
                                <motion.div
                                    key={p.id}
                                    layout
                                    className={`glass p-4 rounded-2xl flex items-center justify-between border transition-all ${activeTurn ? 'border-indigo-500/50 bg-indigo-500/10 shadow-[0_0_20px_rgba(99,102,241,0.2)]' : 'border-white/5'
                                        } ${isMe ? 'opacity-100' : 'opacity-80'}`}
                                >
                                    <div className="flex items-center space-x-3">
                                        <div className={`w-10 h-10 rounded-xl flex items-center justify-center font-black avatar color-${idx % 12}`}>
                                            {p.nickname[0].toUpperCase()}
                                        </div>
                                        <div className="min-w-0">
                                            <div className="text-sm font-bold truncate">{p.nickname}</div>
                                            {isMe && <span className="text-[9px] font-black text-indigo-400 bg-indigo-400/10 px-1.5 py-0.5 rounded tracking-widest">YOU</span>}
                                        </div>
                                    </div>
                                    <div className="flex flex-col items-end">
                                        <div className="flex items-center space-x-2">
                                            {gameState.unoCalledByPlayerId[p.id] && (
                                                <span className="bg-red-600 text-[8px] font-black px-1.5 py-0.5 rounded text-white italic animate-bounce shadow-lg shadow-red-600/50">UNO!</span>
                                            )}
                                            <span className="text-xl font-black text-white">{gameState.handsCount[p.id]}</span>
                                        </div>
                                        <span className="text-[9px] text-slate-500 font-black uppercase">Cards</span>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>
                </div>

                {/* CENTER: Action Pile */}
                <div className="flex-1 glass-panel flex flex-col items-center justify-center relative p-12">
                    {/* Draw & Discard Row */}
                    <div className="flex items-center space-x-8 md:space-x-20">
                        {/* Draw Pile */}
                        <button
                            disabled={!isMyTurn}
                            onClick={() => emit('GAME_EVENT', { event: { type: 'UNO_DRAW_CARD' } })}
                            className={`group relative w-36 h-52 bg-slate-900 rounded-[2rem] border-2 border-white/5 flex flex-col items-center justify-center overflow-hidden transition-all ${isMyTurn ? 'hover:scale-105 hover:border-indigo-500/50 cursor-pointer' : 'opacity-40 grayscale cursor-not-allowed'
                                }`}
                        >
                            <div className="absolute inset-0 bg-gradient-to-b from-indigo-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                            <div className="w-20 h-20 rounded-full border-4 border-white/10 flex items-center justify-center font-black text-4xl text-white/10 italic">U</div>
                            <div className="text-[10px] font-black text-slate-500 tracking-[0.4em] uppercase mt-4">Draw</div>
                        </button>

                        {/* Discard Pile */}
                        <div className="relative">
                            <div className="absolute inset-0 -m-8 bg-indigo-500/5 blur-[80px] rounded-full" />
                            <UnoCard card={topDiscard} size="lg" />
                            <div className={`absolute -top-6 -right-6 w-14 h-14 rounded-full border-4 border-white shadow-[0_0_30px_rgba(0,0,0,0.5)] ${CARD_COLORS[gameState.currentColor as UnoColor]}`} title="Active Color">
                                <div className="w-full h-full rounded-full animate-ping bg-white/20" />
                            </div>
                        </div>
                    </div>

                    {/* Current Game Action Message */}
                    <div className="mt-12 text-center">
                        <AnimatePresence mode="wait">
                            {isMyTurn ? (
                                <motion.div key="myturn" initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex items-center space-x-3 text-[#e94560] px-8 py-3 rounded-2xl bg-red-500/5 border border-red-500/20">
                                    <Zap className="w-5 h-5 fill-current" />
                                    <span className="text-xl font-black uppercase tracking-tighter">It's Your Turn!</span>
                                </motion.div>
                            ) : (
                                <motion.div key="waiting" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-slate-500 flex items-center space-x-2">
                                    <div className="flex space-x-1">
                                        <div className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce [animation-delay:-0.3s]" />
                                        <div className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce [animation-delay:-0.15s]" />
                                        <div className="w-1.5 h-1.5 rounded-full bg-slate-500 animate-bounce" />
                                    </div>
                                    <span className="text-sm font-bold uppercase tracking-widest">Waiting for {roomState.players.find((p: any) => p.id === gameState.playersOrder[gameState.currentTurnIndex])?.nickname}...</span>
                                </motion.div>
                            )}
                        </AnimatePresence>
                    </div>
                </div>

                {/* RIGHT: Actions & History */}
                <div className="w-full md:w-72 flex flex-col gap-4">
                    <div className="glass p-6 rounded-[2rem] flex flex-col gap-4">
                        <h3 className="text-xs font-black text-slate-500 border-b border-white/5 pb-4 uppercase tracking-widest flex items-center">
                            <Zap className="w-4 h-4 mr-2" /> Actions
                        </h3>
                        {topDiscard.value === 'wild_draw_four' && isMyTurn && (
                            <button onClick={() => emit('GAME_EVENT', { event: { type: 'UNO_CHALLENGE_WILD_DRAW4' } })} className="btn-primary !bg-amber-600 py-4 text-xs">
                                CHALLENGE +4!
                            </button>
                        )}
                        {isMyTurn && (
                            <button onClick={() => emit('GAME_EVENT', { event: { type: 'UNO_PASS_TURN' } })} className="btn-secondary py-4 text-xs font-black">
                                PASS TURN
                            </button>
                        )}
                        {myHand.length === 1 && !gameState.unoCalledByPlayerId[playerId!] && (
                            <motion.button
                                initial={{ scale: 0.9 }} animate={{ scale: 1 }} whileHover={{ scale: 1.05 }}
                                onClick={() => emit('GAME_EVENT', { event: { type: 'UNO_CALL_UNO' } })}
                                className="btn-primary !bg-red-600 py-8 text-3xl font-black italic shadow-[0_0_40px_rgba(239,68,68,0.4)]"
                            >
                                UNO!
                            </motion.button>
                        )}
                    </div>

                    <div className="glass p-6 rounded-[2rem] flex-1 overflow-hidden flex flex-col">
                        <h3 className="text-xs font-black text-slate-500 border-b border-white/5 pb-4 uppercase tracking-widest flex items-center">
                            <History className="w-4 h-4 mr-2" /> Match Log
                        </h3>
                        <div className="flex-1 overflow-y-auto custom-scrollbar pt-4 flex flex-col gap-3">
                            {gameState.lastAction && (
                                <div className="text-[11px] font-bold text-slate-400 bg-white/5 border border-white/5 p-3 rounded-xl">
                                    <span className="text-indigo-400">{roomState.players.find((p: any) => p.id === gameState.lastAction.playerId)?.nickname}</span>
                                    {gameState.lastAction.type === 'PLAY' ? ' played ' : ' drew a card.'}
                                    {gameState.lastAction.card && (
                                        <span className={`uppercase ${gameState.lastAction.card.color === 'red' ? 'text-red-500' :
                                            gameState.lastAction.card.color === 'blue' ? 'text-blue-500' :
                                                gameState.lastAction.card.color === 'green' ? 'text-green-500' :
                                                    'text-yellow-500'
                                            }`}> {gameState.lastAction.card.color} {gameState.lastAction.card.value}</span>
                                    )}
                                </div>
                            )}
                            <div className="text-[10px] text-slate-600 text-center italic mt-auto">Game started. Good luck!</div>
                        </div>
                    </div>
                </div>
            </main>

            {/* 3. YOUR HAND (Tray Style) */}
            <div className="h-64 px-6 py-4 glass-panel m-4 border border-white/5 relative flex flex-col group overflow-hidden">
                <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] font-black text-slate-500 uppercase tracking-widest px-2">Your Identity: {roomState.players.find((p: any) => p.id === playerId)?.nickname} — {myHand.length} Cards</span>
                </div>
                <div className="flex-1 flex items-center gap-4 overflow-x-auto pb-4 px-2 custom-scrollbar snap-x no-scrollbar">
                    {myHand.map((card: any) => (
                        <div key={card.id} className="snap-start pt-4">
                            <UnoCard
                                card={card}
                                onClick={() => handlePlayCard(card)}
                                isPlayable={isPlayable(card)}
                            />
                        </div>
                    ))}
                    {myHand.length === 0 && <div className="flex-1 flex items-center justify-center text-slate-600 italic">No cards left!</div>}
                </div>
            </div>

            {/* MODALS: Color Picker & Overlays */}
            <AnimatePresence>
                {showColorPicker && (
                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 bg-slate-950/90 backdrop-blur-xl flex items-center justify-center z-[100]">
                        <div className="text-center">
                            <h2 className="text-4xl font-black text-white mb-12 tracking-tighter">SELECT NEXT COLOR</h2>
                            <div className="grid grid-cols-2 gap-6 max-w-sm mx-auto">
                                {['red', 'blue', 'green', 'yellow'].map(color => (
                                    <button
                                        key={color} onClick={() => selectColor(color)}
                                        className={`w-32 h-32 rounded-[2.5rem] ${CARD_COLORS[color as UnoColor]} border-4 border-white/20 hover:scale-110 active:scale-95 transition-all shadow-2xl flex items-center justify-center`}
                                    >
                                        <div className="w-16 h-16 rounded-full bg-white/10" />
                                    </button>
                                ))}
                            </div>
                        </div>
                    </motion.div>
                )}

                {showGuide && (
                    <div className="fixed inset-0 bg-black/60 backdrop-blur-md flex items-center justify-center z-[100] p-6">
                        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="glass max-w-2xl w-full p-8 rounded-[2.5rem] border-white/10 relative overflow-hidden">
                            <button onClick={() => setShowGuide(false)} className="absolute top-6 right-6 p-2 rounded-full hover:bg-white/5 text-slate-500 hover:text-white"><X /></button>
                            <h2 className="text-3xl font-black mb-8 title-gradient">HOW TO PLAY UNO</h2>
                            <div className="flex flex-col gap-6 h-[500px] overflow-y-auto custom-scrollbar pr-4">
                                <section className="space-y-3 p-4 rounded-3xl bg-white/5">
                                    <h3 className="flex items-center text-amber-500 font-bold uppercase tracking-widest text-sm"><AlertCircle className="w-4 h-4 mr-2" /> Core Rules</h3>
                                    <p className="text-sm text-slate-400 leading-relaxed">Match the top card on the Discard Pile by **Color**, **Number**, or **Symbol**. If you have no match, you must DRAW a card. First to play all cards wins!</p>
                                </section>
                                <section className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                    <div className="p-4 rounded-3xl border border-white/5 bg-slate-950/30">
                                        <span className="text-[10px] font-black text-red-500 uppercase tracking-widest block mb-2">Wild Card</span>
                                        <p className="text-[11px] text-slate-500">Playable on any turn. Changes the color to whatever you choose.</p>
                                    </div>
                                    <div className="p-4 rounded-3xl border border-white/5 bg-slate-950/30">
                                        <span className="text-[10px] font-black text-indigo-500 uppercase tracking-widest block mb-2">Skip / Reverse</span>
                                        <p className="text-[11px] text-slate-500">Skip jumps the next player. Reverse flips turn direction.</p>
                                    </div>
                                    <div className="p-4 rounded-3xl border border-white/5 bg-slate-950/30">
                                        <span className="text-[10px] font-black text-amber-500 uppercase tracking-widest block mb-1">Wild Draw 4</span>
                                        <p className="text-[11px] text-slate-500">Only play if you have NO other matching color cards. Can be CHALLENGED!</p>
                                    </div>
                                    <div className="p-4 rounded-3xl border border-white/5 bg-slate-950/30 group">
                                        <span className="text-[10px] font-black text-red-600 uppercase tracking-widest block mb-1">The "UNO!" Rule</span>
                                        <p className="text-[11px] text-slate-500 italic">When you have 1 card left, you MUST press the red UNO! button immediately.</p>
                                    </div>
                                </section>
                            </div>
                        </motion.div>
                    </div>
                )}
            </AnimatePresence>
        </div>
    );
};
