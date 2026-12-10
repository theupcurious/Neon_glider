# NeonGlider

A fast-paced space arcade game with neon aesthetics and progressive difficulty. Pilot your starfighter through 7 sectors, each with its own hazard: laser gates, rotating arms, crushers, gravity flips and portals.

![JavaScript](https://img.shields.io/badge/JavaScript-ES6%2B-yellow) ![License](https://img.shields.io/badge/license-MIT-blue) ![Made by Upcurious](https://img.shields.io/badge/by-Upcurious-4ade80)

## ✨ Features

- **7 Sectors, 6 Mechanics** — Controls never change: gravity and thrust are fixed, speed eases up gradually, and each sector adds a new obstacle type
- **Hand-Built Patterns** — Courses are assembled from designed patterns with a reachability rule, so every gap can be reached from the last one
- **6 Unlockable Ships** — Earn new starfighters by reaching milestones
- **Daily Challenge** — Seeded runs with consistent obstacles so everyone plays the same course
- **Daily Ghost** — Race a replay of your best line on today's Daily course
- **Combo System** — Earn bonus points for near-miss maneuvers
- **Online Leaderboard** — Compete for top scores globally (optional Firebase)
- **Share Card** — Capture and share your score as an image
- **Fair Physics** — Fixed 60 Hz simulation in a fixed virtual playfield: same feel and same course on any screen size or refresh rate
- **Neon Aesthetics** — Dynamic color themes, particle effects, and engine trails
- **Responsive Design** — Crisp on high-DPI screens; desktop, tablet and phone with zero-latency touch
- **Accessibility** — Keyboard-navigable menus, visible focus, pinch-zoom allowed, respects `prefers-reduced-motion`
- **Settings** — Separate music/effects volume, mute and screen-shake toggles, all remembered

## 🎮 How to Play

| Input | Action |
|-------|--------|
| **Click / Tap / Space / ↑ / W** | Thrust (fires on press) |
| **Escape / P / pause button** | Pause (also automatic when the tab loses focus) |
| **Space / tap** on the results screen | Fly again |
| **Escape** on the results screen | Back to menu |

Navigate through the gaps between obstacles. Fly close to pipes for **near-miss combos** and bonus points!

### Level Progression

| Level | Sector | Unlocks At | New Mechanic |
|-------|--------|------------|--------------|
| 1 | DRIFT | Start | Pylons (gaps, gentle stairs and zigzags) |
| 2 | RUSH | 8 points | Laser gates: the beam halves alternate, then lock just before you arrive. Fly through the dark half |
| 3 | HYPER | 20 points | Rotating arms sweep from one edge of the gap. Pass on the side away from the hub |
| 4 | VOID | 40 points | Crushers: the walls breathe in and out |
| 5 | PLASMA | 60 points | Gravity-flip fields: inside, you fall up and thrust pushes you down |
| 6 | QUANTUM | 90 points | Portals: the wall is solid. Enter the orange ring to exit from the blue one |
| 7 | OMEGA | 120 points | Everything, including gauntlets that chain them |

Each sector's mechanic is introduced with a showcase pattern and a short tip in the sector banner, then mixed into the earlier ones.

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

# Serve locally (ES modules require an HTTP server, not file://)
npm start        # or: npx serve .

# Open http://localhost:3000
```

## 🏗️ Architecture

Built with a modern ES6 modular architecture — no bundler required.

```
src/
├── core/          # GameEngine, Canvas, EventBus
├── config/        # GameConfig (world constants), levels, ships
├── entities/      # Player, ObstacleManager
├── systems/       # Particles, Background, Combo, Ghost, DailyChallenge
├── managers/      # Audio, Input, UI, Score, Effects, Ships, Leaderboard, Settings
└── utils/         # Colour blending, HTML escaping
audio/
└── bgm.ogg        # Background music (bundled locally)
style.css          # All UI styles (no build step)
```

## 🛠️ Tech Stack

- **Vanilla JavaScript** — No frameworks, pure ES6 modules
- **Canvas 2D API** — Hardware-accelerated rendering
- **Web Audio API** — Synthesized sound effects (no external audio library)
- **CSS3** — Glassmorphism UI with backdrop blur
- **Firebase** — Optional online leaderboard

## 🎨 Development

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
