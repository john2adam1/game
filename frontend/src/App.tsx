import React, { Suspense, lazy } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { SocketProvider, useSocket } from './context/SocketContext';
import { Landing } from './components/Landing';
import { Lobby } from './components/Lobby';

// Lazy load game modules
const MafiaGame = lazy(() => import('./components/MafiaGame').then(m => ({ default: m.MafiaGame })));
const UnoGame = lazy(() => import('./components/UnoGame').then(m => ({ default: m.UnoGame })));

const LoadingScreen: React.FC<{ message?: string }> = ({ message = 'Loading game...' }) => (
  <div className="min-h-screen flex items-center justify-center bg-[#0f172a]">
    <div className="flex flex-col items-center space-y-6">
      <div className="w-16 h-16 border-4 border-[#e94560] border-t-transparent rounded-full animate-spin shadow-[0_0_20px_rgba(233,69,96,0.3)]" />
      <p className="text-slate-400 font-bold uppercase tracking-widest text-sm">{message}</p>
    </div>
  </div>
);

const AppRouter: React.FC = () => {
  const { roomState, connected } = useSocket();

  if (!connected) {
    return <LoadingScreen message="Connecting to server..." />;
  }

  // Common redirect logic: if we are in a room and it's not the lobby, we should be on the game route
  // If we are not in a room, we should be on the landing page

  return (
    <Suspense fallback={<LoadingScreen />}>
      <Routes>
        <Route path="/" element={
          !roomState ? <Landing /> :
            roomState.status === 'lobby' ? <Lobby /> :
              <Navigate to={`/${roomState.gameType}`} replace />
        } />

        <Route path="/mafia" element={
          roomState?.gameType === 'mafia' && roomState.status === 'in_game' ? <MafiaGame /> :
            <Navigate to="/" replace />
        } />

        <Route path="/uno" element={
          roomState?.gameType === 'uno' && roomState.status === 'in_game' ? <UnoGame /> :
            <Navigate to="/" replace />
        } />

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Suspense>
  );
};

function App() {
  return (
    <BrowserRouter>
      <SocketProvider>
        <AppRouter />
      </SocketProvider>
    </BrowserRouter>
  );
}

export default App;
