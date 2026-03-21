# NeonGlider

A fast-paced space game with stunning neon aesthetics and progressive difficulty. Pilot your starfighter through 7 increasingly challenging sectors while dodging oscillating obstacles.

![JavaScript](https://img.shields.io/badge/JavaScript-ES6%2B-yellow) ![License](https://img.shields.io/badge/license-MIT-blue)

## ✨ Features

- **7 Progressive Levels** — From DRIFT to OMEGA, each sector increases speed, gravity, and introduces moving obstacles
- **6 Unlockable Ships** — Earn new starfighters by reaching milestones
- **Daily Challenge** — Compete on seeded runs with consistent obstacles for all players
- **Ghost Mode** — Race against your previous best run
- **Combo System** — Earn bonus points for near-miss maneuvers
- **Online Leaderboard** — Compete for top scores globally
- **Smooth Physics** — Delta-time normalized gameplay for consistent feel across devices
- **Neon Aesthetics** — Dynamic color themes, particle effects, and engine trails
- **Responsive Design** — Works on desktop and mobile with touch support
- **Accessibility** — Respects `prefers-reduced-motion` for users sensitive to animations

## 🎮 How to Play

| Input | Action |
|-------|--------|
| **Click / Tap / Spacebar** | Activate thrusters |
| **Escape / P / Long-press** | Pause game |

Navigate through the gaps between obstacles. Fly close to obstacles for **near-miss combos** and bonus points!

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
git clone https://github.com/gradientmind/Neon_glider.git
cd Neon_glider

# Serve locally (ES6 modules require HTTP)
npx serve .

# Open http://localhost:3000
```

## 🏗️ Architecture

Built with a modern ES6 modular architecture:

```
src/
├── main.js              # Entry point
├── core/                # GameEngine, Canvas, EventBus
├── config/              # Level definitions, Ship designs
├── entities/            # Player, Obstacles
├── systems/             # Particles, Background, Combo, Ghost, DailyChallenge
└── managers/            # Audio, Input, UI, Score, Effects, Ships, Leaderboard
```

## 🛠️ Tech Stack

- **Vanilla JavaScript** — No frameworks, pure ES6 modules
- **Canvas 2D API** — Hardware-accelerated rendering
- **Web Audio API** — Synthesized sound effects
- **CSS3** — Glassmorphism UI with backdrop blur
- **TailwindCSS** — Utility styling via CDN
- **Firebase** — Optional online leaderboard

## 🎨 Customization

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

MIT License — feel free to use, modify, and distribute.

---

**Controls:** Click • Tap • Spacebar | **Pause:** Escape • P • Long-press
