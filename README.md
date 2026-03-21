# NeonGlider

A fast-paced space arcade game with neon aesthetics and progressive difficulty. Pilot your starfighter through 7 increasingly challenging sectors while dodging oscillating obstacles.

![JavaScript](https://img.shields.io/badge/JavaScript-ES6%2B-yellow) ![License](https://img.shields.io/badge/license-MIT-blue) ![Made by Upcurious](https://img.shields.io/badge/by-Upcurious-4ade80)

## ✨ Features

- **7 Progressive Levels** — From DRIFT to OMEGA, each sector increases speed, gravity, and introduces moving obstacles
- **6 Unlockable Ships** — Earn new starfighters by reaching milestones
- **Daily Challenge** — Seeded runs with consistent obstacles so everyone plays the same course
- **Ghost Mode** — Race against your previous best run
- **Combo System** — Earn bonus points for near-miss maneuvers
- **Online Leaderboard** — Compete for top scores globally (optional Firebase)
- **Share Card** — Capture and share your score as an image
- **Smooth Physics** — Delta-time normalized gameplay for consistent feel across devices
- **Neon Aesthetics** — Dynamic color themes, particle effects, and engine trails
- **Responsive Design** — Works on desktop and mobile with touch support
- **Accessibility** — Respects `prefers-reduced-motion`

## 🎮 How to Play

| Input | Action |
|-------|--------|
| **Click / Tap / Spacebar** | Activate thrusters |
| **Escape / P / Long-press** | Pause game |

Navigate through the gaps between obstacles. Fly close to pipes for **near-miss combos** and bonus points!

### Level Progression

| Level | Sector | Unlocks At |
|-------|--------|------------|
| 1 | DRIFT | Start |
| 2 | RUSH | 8 points |
| 3 | HYPER | 20 points |
| 4 | VOID | 40 points |
| 5 | PLASMA | 60 points |
| 6 | QUANTUM | 90 points |
| 7 | OMEGA | 120 points |

### Unlockable Ships

| Ship | Unlock Condition |
|------|------------------|
| Starfighter | Default |
| Phantom | Reach HYPER sector |
| Inferno | Reach PLASMA sector |
| Void Runner | Reach OMEGA sector |
| Golden Eagle | Score 150+ points |
| Neon Ghost | Complete a Daily Challenge |

## 🚀 Quick Start

```bash
# Clone the repo
git clone <repo-url>
cd neonglider

# Serve locally (ES6 modules require an HTTP server, not file://)
npx serve .

# Open http://localhost:3000
```

## 🏗️ Architecture

Built with a modern ES6 modular architecture — no bundler required.

```
src/
├── core/          # GameEngine, Canvas, EventBus
├── config/        # Level definitions, Ship designs
├── entities/      # Player, ObstacleManager
├── systems/       # Particles, Background, Combo, Ghost, DailyChallenge
└── managers/      # Audio, Input, UI, Score, Effects, Ships, Leaderboard
audio/
└── bgm.ogg        # Background music (bundled locally)
dist/
└── output.css     # Compiled Tailwind CSS
```

## 🛠️ Tech Stack

- **Vanilla JavaScript** — No frameworks, pure ES6 modules
- **Canvas 2D API** — Hardware-accelerated rendering
- **Web Audio API** — Synthesized sound effects (no external audio library)
- **CSS3** — Glassmorphism UI with backdrop blur
- **Tailwind CSS** — Built locally via CLI (`npm run build:css`)
- **Firebase** — Optional online leaderboard

## 🎨 Development

### Rebuild CSS

Tailwind is compiled from `src/input.css` — run this after changing utility classes in `index.html`:

```bash
npm install        # first time only
npm run build:css  # build once
npm run watch:css  # watch for changes
```

### Enable Online Leaderboard

1. Create a [Firebase project](https://console.firebase.google.com/)
2. Enable Realtime Database
3. Update `src/managers/LeaderboardManager.js` with your config:

```javascript
const FIREBASE_CONFIG = {
    apiKey: 'your-api-key',
    projectId: 'your-project-id'
};
```

## 📄 License

MIT — feel free to use, modify, and distribute.

---

Made with ♥ by [Upcurious](https://theupcurious.com)
