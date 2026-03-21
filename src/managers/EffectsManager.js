/**
 * EffectsManager - Screen shake, flash effects, and celebrations
 */

export class EffectsManager {
    constructor() {
        this.shakeOffset = { x: 0, y: 0 };
        this.shakeIntensity = 0;
        this.shakeDuration = 0;
        this.shakeTime = 0;
        
        this.confetti = [];
        this.maxConfetti = 100;
    }

    /**
     * Trigger screen shake effect
     * @param {number} intensity - Shake intensity (pixels)
     * @param {number} duration - Duration in frames
     */
    shake(intensity = 10, duration = 20) {
        this.shakeIntensity = intensity;
        this.shakeDuration = duration;
        this.shakeTime = 0;
    }

    /**
     * Create confetti celebration effect
     * @param {number} x - Center X position
     * @param {number} y - Center Y position
     */
    celebrate(x, y) {
        const colors = ['#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8'];
        
        for (let i = 0; i < 50; i++) {
            this.confetti.push({
                x: x,
                y: y,
                vx: (Math.random() - 0.5) * 15,
                vy: (Math.random() - 0.8) * 12,
                rotation: Math.random() * Math.PI * 2,
                rotationSpeed: (Math.random() - 0.5) * 0.3,
                color: colors[Math.floor(Math.random() * colors.length)],
                size: Math.random() * 8 + 4,
                life: 1.0,
                gravity: 0.15
            });
        }
        
        // Limit confetti count
        if (this.confetti.length > this.maxConfetti) {
            this.confetti.splice(0, this.confetti.length - this.maxConfetti);
        }
    }

    /**
     * Update effects state
     * @param {number} dt - Delta time
     */
    update(dt) {
        // Update shake
        if (this.shakeTime < this.shakeDuration) {
            this.shakeTime += dt;
            const progress = this.shakeTime / this.shakeDuration;
            const dampening = 1 - progress;
            
            this.shakeOffset.x = (Math.random() - 0.5) * this.shakeIntensity * dampening * 2;
            this.shakeOffset.y = (Math.random() - 0.5) * this.shakeIntensity * dampening * 2;
        } else {
            this.shakeOffset.x = 0;
            this.shakeOffset.y = 0;
        }

        // Update confetti
        for (let i = this.confetti.length - 1; i >= 0; i--) {
            const c = this.confetti[i];
            c.vy += c.gravity;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            c.rotation += c.rotationSpeed * dt;
            c.life -= 0.008 * dt;
            
            if (c.life <= 0) {
                this.confetti.splice(i, 1);
            }
        }
    }

    /**
     * Apply shake offset to canvas context
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     */
    applyShake(ctx) {
        if (this.shakeOffset.x !== 0 || this.shakeOffset.y !== 0) {
            ctx.translate(this.shakeOffset.x, this.shakeOffset.y);
        }
    }

    /**
     * Reset shake offset on canvas context
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     */
    resetShake(ctx) {
        if (this.shakeOffset.x !== 0 || this.shakeOffset.y !== 0) {
            ctx.translate(-this.shakeOffset.x, -this.shakeOffset.y);
        }
    }

    /**
     * Draw confetti
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     */
    drawConfetti(ctx) {
        for (const c of this.confetti) {
            ctx.save();
            ctx.translate(c.x, c.y);
            ctx.rotate(c.rotation);
            ctx.globalAlpha = c.life;
            ctx.fillStyle = c.color;
            ctx.fillRect(-c.size / 2, -c.size / 4, c.size, c.size / 2);
            ctx.restore();
        }
        ctx.globalAlpha = 1.0;
    }

    /**
     * Check if effects are still active
     * @returns {boolean}
     */
    hasActiveEffects() {
        return this.shakeTime < this.shakeDuration || this.confetti.length > 0;
    }

    /**
     * Clear all effects
     */
    clear() {
        this.shakeOffset = { x: 0, y: 0 };
        this.shakeTime = this.shakeDuration;
        this.confetti = [];
    }
}
