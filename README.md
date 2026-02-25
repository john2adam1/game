# 🎮 Multiplayer Party Games Platform

A premium, modular web-based platform for real-time multiplayer party games. Built for high performance, professional aesthetics, and seamless scalability.

## ✨ Tech Stack
- **Backend**: Node.js, Express, TypeScript, Socket.io
- **Frontend**: React 18, TypeScript, Vite, Framer Motion, Lucide React, Tailwind CSS
- **Shared**: Type-safe communication layer via shared interfaces

## 🚀 Current Games

### 🕵️‍♂️ Mafioso (Mafia)
A game of social deduction and deception. 
- **Players**: 4 - 12
- **Features**: Professional HUD, real-time voting, private mafia chat, automated night/day cycles.

### 🃏 UNO Master (UNO)
The classic card-clearing game, reimagined.
- **Players**: 2 - 10
- **Features**: Interactive card tray, Wild Draw 4 challenges, Match Logs, and an in-game "How to Play" guide.

## 🛠️ Key Features
- **Zero Authentication**: Create or join rooms instantly using just a nickname and 6-digit code.
- **Server Authoritative**: Anti-cheat logic—all game state is validated and managed on the server.
- **Modular Arch**: Adding a new game (like Poker or Codenames) only requires adding a module without touching core engine logic.
- **Lazy Loading**: Individual game modules only load when needed, keeping the initial bundle size tiny.
- **Resilient**: Automatic reconnection tokens stored in localStorage.

## 🏁 Getting Started

### 📦 Installation

1. **Clone the repo**
2. **Setup Backend**:
   ```bash
   cd backend
   npm install
   ```
3. **Setup Frontend**:
   ```bash
   cd frontend
   npm install
   ```

### 💻 Local Development

1. **Start Backend Server** (Port 3001):
   ```bash
   cd backend
   npm run dev
   ```
2. **Start Frontend App** (Port 5173):
   ```bash
   cd frontend
   npm run dev
   ```

## 🏗️ Architecture for Developers

Adding a new game is a standard 4-step process:

1. **Types**: Define game state and events in `shared/[game].ts`.
2. **Backend**: Implement the `GameModule` interface in `backend/src/games/[game]`.
3. **Frontend**: Create a UI component in `frontend/src/components/[Game]Game.tsx`.
4. **Wiring**: Register the game in the backend constant and add a lazy route in `App.tsx`.

---
*Created with ❤️ by Antigravity*
