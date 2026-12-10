/**
 * LevelConfig - Sector definitions and progression thresholds.
 *
 * Physics (gravity, thrust) is the same in every sector; see GameConfig.
 * Sectors get harder through speed (eased in gradually), tighter gaps and,
 * above all, a new obstacle mechanic each.
 */

export const LEVEL_CONFIG = [
    {
        id: 1, name: 'DRIFT', color: '#4ade80',
        bgGradient: ['#0f172a', '#022c22'],
        speed: 4.0, gap: 210,
        mechanic: 'Pylons', tip: 'Tap to thrust through the gaps'
    },
    {
        id: 2, name: 'RUSH', color: '#818cf8',
        bgGradient: ['#1e1b4b', '#312e81'],
        speed: 4.6, gap: 200,
        mechanic: 'Laser gates', tip: 'Beams alternate. Fly through the dark half'
    },
    {
        id: 3, name: 'HYPER', color: '#f472b6',
        bgGradient: ['#3f0c28', '#831843'],
        speed: 5.2, gap: 190,
        mechanic: 'Rotating arms', tip: 'Pass on the side away from the hub'
    },
    {
        id: 4, name: 'VOID', color: '#ef4444',
        bgGradient: ['#000000', '#450a0a'],
        speed: 5.8, gap: 180,
        mechanic: 'Crushers', tip: 'The walls breathe. Hold the centre line'
    },
    {
        id: 5, name: 'PLASMA', color: '#f59e0b',
        bgGradient: ['#451a03', '#78350f'],
        speed: 6.4, gap: 175,
        mechanic: 'Gravity flip', tip: 'Inside the field, thrust pushes you down'
    },
    {
        id: 6, name: 'QUANTUM', color: '#06b6d4',
        bgGradient: ['#083344', '#155e75'],
        speed: 7.0, gap: 170,
        mechanic: 'Portals', tip: 'Enter the orange ring to warp out of the blue'
    },
    {
        id: 7, name: 'OMEGA', color: '#ffffff',
        bgGradient: ['#171717', '#404040'],
        speed: 7.6, gap: 165,
        mechanic: 'Everything', tip: 'All systems hostile'
    }
];

// Score thresholds for level progression
export const LEVEL_THRESHOLDS = [
    { level: 1, minScore: 8 },   // RUSH
    { level: 2, minScore: 20 },  // HYPER
    { level: 3, minScore: 40 },  // VOID
    { level: 4, minScore: 60 },  // PLASMA
    { level: 5, minScore: 90 },  // QUANTUM
    { level: 6, minScore: 120 }  // OMEGA
];

export function getLevelForScore(score) {
    let levelIdx = 0;
    for (const threshold of LEVEL_THRESHOLDS) {
        if (score >= threshold.minScore) levelIdx = threshold.level;
    }
    return levelIdx;
}

export function getLevelConfig(index) {
    return LEVEL_CONFIG[Math.max(0, Math.min(index, LEVEL_CONFIG.length - 1))];
}
