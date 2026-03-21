/**
 * ShipConfig - Ship designs and unlock conditions
 */

export const SHIP_DESIGNS = [
    {
        id: 'default',
        name: 'Starfighter',
        description: 'Standard issue combat vessel',
        unlockCondition: null, // Always available
        colors: {
            body: '#ffffff',
            cockpit: '#111111',
            accent: null // Uses level color
        },
        draw: (ctx, color) => {
            // Default ship design
            ctx.fillStyle = '#ffffff';
            ctx.beginPath();
            ctx.moveTo(20, 0);    // Nose
            ctx.lineTo(-10, 8);   // Right body
            ctx.lineTo(-15, 15);  // Right Wing tip
            ctx.lineTo(-15, 5);   // Right Engine inlet
            ctx.lineTo(-20, 0);   // Rear Center
            ctx.lineTo(-15, -5);  // Left Engine inlet
            ctx.lineTo(-15, -15); // Left Wing tip
            ctx.lineTo(-10, -8);  // Left body
            ctx.closePath();
            ctx.fill();

            // Cockpit
            ctx.fillStyle = '#111';
            ctx.beginPath();
            ctx.ellipse(0, 0, 8, 3, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    },
    {
        id: 'phantom',
        name: 'Phantom',
        description: 'Sleek stealth interceptor',
        unlockCondition: { type: 'level', value: 3, label: 'Reach HYPER sector' },
        colors: {
            body: '#1a1a2e',
            cockpit: '#4a0080',
            accent: '#8b5cf6'
        },
        draw: (ctx, color) => {
            // Sleeker, angular design
            ctx.fillStyle = '#1a1a2e';
            ctx.beginPath();
            ctx.moveTo(25, 0);    // Longer nose
            ctx.lineTo(-5, 6);
            ctx.lineTo(-20, 12);  // Swept wings
            ctx.lineTo(-15, 0);
            ctx.lineTo(-20, -12);
            ctx.lineTo(-5, -6);
            ctx.closePath();
            ctx.fill();

            // Accent lines
            ctx.strokeStyle = '#8b5cf6';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.moveTo(20, 0);
            ctx.lineTo(-15, 0);
            ctx.stroke();

            // Glowing cockpit
            ctx.fillStyle = '#4a0080';
            ctx.shadowBlur = 10;
            ctx.shadowColor = '#8b5cf6';
            ctx.beginPath();
            ctx.ellipse(5, 0, 6, 2.5, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        }
    },
    {
        id: 'inferno',
        name: 'Inferno',
        description: 'Flame-class assault fighter',
        unlockCondition: { type: 'level', value: 5, label: 'Reach PLASMA sector' },
        colors: {
            body: '#8b0000',
            cockpit: '#ff4500',
            accent: '#ff6347'
        },
        draw: (ctx, color) => {
            // Aggressive, angular design
            ctx.fillStyle = '#8b0000';
            ctx.beginPath();
            ctx.moveTo(22, 0);
            ctx.lineTo(-8, 10);
            ctx.lineTo(-18, 18);  // Wing spikes
            ctx.lineTo(-12, 8);
            ctx.lineTo(-20, 5);
            ctx.lineTo(-20, -5);
            ctx.lineTo(-12, -8);
            ctx.lineTo(-18, -18);
            ctx.lineTo(-8, -10);
            ctx.closePath();
            ctx.fill();

            // Flame accents
            ctx.fillStyle = '#ff4500';
            ctx.beginPath();
            ctx.moveTo(18, 0);
            ctx.lineTo(5, 3);
            ctx.lineTo(5, -3);
            ctx.closePath();
            ctx.fill();

            // Cockpit
            ctx.fillStyle = '#ff6347';
            ctx.beginPath();
            ctx.ellipse(2, 0, 5, 2.5, 0, 0, Math.PI * 2);
            ctx.fill();
        }
    },
    {
        id: 'voidrunner',
        name: 'Void Runner',
        description: 'Experimental dark matter vessel',
        unlockCondition: { type: 'level', value: 7, label: 'Reach OMEGA sector' },
        colors: {
            body: '#0a0a0a',
            cockpit: '#00ffff',
            accent: '#ffffff'
        },
        draw: (ctx, color) => {
            // Mysterious, otherworldly design
            ctx.fillStyle = '#0a0a0a';
            ctx.strokeStyle = '#00ffff';
            ctx.lineWidth = 1;

            // Main body - diamond shape
            ctx.beginPath();
            ctx.moveTo(20, 0);
            ctx.lineTo(0, 8);
            ctx.lineTo(-20, 0);
            ctx.lineTo(0, -8);
            ctx.closePath();
            ctx.fill();
            ctx.stroke();

            // Inner glow ring
            ctx.strokeStyle = 'rgba(0, 255, 255, 0.5)';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2);
            ctx.stroke();

            // Core
            ctx.fillStyle = '#00ffff';
            ctx.shadowBlur = 15;
            ctx.shadowColor = '#00ffff';
            ctx.beginPath();
            ctx.arc(0, 0, 3, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;
        }
    },
    {
        id: 'golden',
        name: 'Golden Eagle',
        description: 'Legendary champion vessel',
        unlockCondition: { type: 'score', value: 150, label: 'Score 150+ points' },
        colors: {
            body: '#ffd700',
            cockpit: '#8b4513',
            accent: '#daa520'
        },
        draw: (ctx, color) => {
            // Majestic eagle-inspired design
            const gradient = ctx.createLinearGradient(-20, 0, 20, 0);
            gradient.addColorStop(0, '#b8860b');
            gradient.addColorStop(0.5, '#ffd700');
            gradient.addColorStop(1, '#b8860b');

            ctx.fillStyle = gradient;
            ctx.beginPath();
            ctx.moveTo(22, 0);    // Beak
            ctx.lineTo(5, 4);
            ctx.lineTo(-10, 20);  // Wing
            ctx.lineTo(-8, 6);
            ctx.lineTo(-18, 4);   // Tail feather
            ctx.lineTo(-18, -4);
            ctx.lineTo(-8, -6);
            ctx.lineTo(-10, -20); // Wing
            ctx.lineTo(5, -4);
            ctx.closePath();
            ctx.fill();

            // Eye
            ctx.fillStyle = '#8b4513';
            ctx.beginPath();
            ctx.arc(8, 0, 3, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = '#000';
            ctx.beginPath();
            ctx.arc(9, 0, 1.5, 0, Math.PI * 2);
            ctx.fill();
        }
    },
    {
        id: 'neonghost',
        name: 'Neon Ghost',
        description: 'Spectral daily challenge reward',
        unlockCondition: { type: 'daily', value: 1, label: 'Complete a Daily Challenge' },
        colors: {
            body: 'rgba(255, 255, 255, 0.3)',
            cockpit: '#00ff88',
            accent: '#00ff88'
        },
        draw: (ctx, color) => {
            // Semi-transparent ghostly design
            ctx.globalAlpha = 0.6;

            // Glowing outline
            ctx.strokeStyle = '#00ff88';
            ctx.lineWidth = 2;
            ctx.shadowBlur = 20;
            ctx.shadowColor = '#00ff88';

            ctx.beginPath();
            ctx.moveTo(20, 0);
            ctx.lineTo(-10, 10);
            ctx.lineTo(-15, 15);
            ctx.lineTo(-15, 5);
            ctx.lineTo(-20, 0);
            ctx.lineTo(-15, -5);
            ctx.lineTo(-15, -15);
            ctx.lineTo(-10, -10);
            ctx.closePath();
            ctx.stroke();

            // Inner fill
            ctx.fillStyle = 'rgba(0, 255, 136, 0.2)';
            ctx.fill();

            // Core glow
            ctx.globalAlpha = 1;
            ctx.fillStyle = '#00ff88';
            ctx.beginPath();
            ctx.arc(0, 0, 4, 0, Math.PI * 2);
            ctx.fill();

            ctx.shadowBlur = 0;
        }
    }
];

/**
 * Get ship by ID
 * @param {string} id - Ship ID
 * @returns {Object} Ship configuration
 */
export function getShipById(id) {
    return SHIP_DESIGNS.find(ship => ship.id === id) || SHIP_DESIGNS[0];
}

/**
 * Check if a ship is unlocked based on game stats
 * @param {Object} ship - Ship configuration
 * @param {Object} stats - Player stats { maxLevel, highScore, dailiesCompleted }
 * @returns {boolean}
 */
export function isShipUnlocked(ship, stats) {
    if (!ship.unlockCondition) return true;

    const { type, value } = ship.unlockCondition;

    switch (type) {
        case 'level':
            return stats.maxLevel >= value;
        case 'score':
            return stats.highScore >= value;
        case 'daily':
            return stats.dailiesCompleted >= value;
        default:
            return false;
    }
}
