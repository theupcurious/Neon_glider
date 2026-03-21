/**
 * ComboSystem - Near-miss detection and combo multiplier
 */

import { EventBus, Events } from '../core/EventBus.js';

export class ComboSystem {
    constructor() {
        this.combo = 0;
        this.maxCombo = 0;
        this.lastNearMissTime = 0;
        this.comboTimeout = 3000; // Combo resets after 3 seconds
        this.nearMissThreshold = 25; // Pixels from obstacle edge
        this.bonusPoints = 0;
    }

    /**
     * Reset combo state
     */
    reset() {
        this.combo = 0;
        this.maxCombo = 0;
        this.lastNearMissTime = 0;
        this.bonusPoints = 0;
    }

    /**
     * Check for near-miss with an obstacle
     * @param {Object} playerHitbox - Player hitbox
     * @param {Object} obstacle - Obstacle data
     * @returns {Object|null} Near-miss data if detected
     */
    checkNearMiss(playerHitbox, obstacle) {
        // Only check obstacles the player is currently passing
        if (playerHitbox.x < obstacle.x || playerHitbox.x > obstacle.x + obstacle.width) {
            return null;
        }

        const playerCenterY = playerHitbox.y + playerHitbox.height / 2;
        const gapTop = obstacle.y;
        const gapBottom = obstacle.y + obstacle.gap;

        // Distance from top pipe
        const distFromTop = playerCenterY - gapTop;
        // Distance from bottom pipe
        const distFromBottom = gapBottom - playerCenterY;

        const minDist = Math.min(distFromTop, distFromBottom);

        if (minDist > 0 && minDist <= this.nearMissThreshold) {
            return {
                distance: minDist,
                position: distFromTop < distFromBottom ? 'top' : 'bottom',
                intensity: 1 - (minDist / this.nearMissThreshold) // 0-1, higher = closer
            };
        }

        return null;
    }

    /**
     * Register a near-miss
     * @param {Object} nearMissData - From checkNearMiss
     * @returns {Object} Combo result with bonus points
     */
    registerNearMiss(nearMissData) {
        const now = Date.now();

        // Reset combo if too much time passed
        if (now - this.lastNearMissTime > this.comboTimeout) {
            this.combo = 0;
        }

        this.combo++;
        this.lastNearMissTime = now;

        if (this.combo > this.maxCombo) {
            this.maxCombo = this.combo;
        }

        // Calculate bonus points (higher combo = more points)
        const multiplier = Math.min(this.combo, 5); // Cap at 5x
        const bonus = Math.ceil(nearMissData.intensity * multiplier);
        this.bonusPoints += bonus;

        return {
            combo: this.combo,
            multiplier: multiplier,
            bonus: bonus,
            totalBonus: this.bonusPoints,
            intensity: nearMissData.intensity
        };
    }

    /**
     * Update combo state (check for timeout)
     * @param {number} timestamp - Current timestamp
     */
    update(timestamp) {
        if (this.combo > 0 && Date.now() - this.lastNearMissTime > this.comboTimeout) {
            this.combo = 0;
        }
    }

    /**
     * Get current combo state
     * @returns {Object}
     */
    getState() {
        return {
            combo: this.combo,
            maxCombo: this.maxCombo,
            multiplier: Math.min(this.combo, 5),
            bonusPoints: this.bonusPoints,
            isActive: this.combo > 0
        };
    }

    /**
     * Get total bonus points earned
     * @returns {number}
     */
    getBonusPoints() {
        return this.bonusPoints;
    }
}
