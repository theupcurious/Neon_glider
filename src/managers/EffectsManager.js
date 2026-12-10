/**
 * EffectsManager - Screen shake, screen flash and confetti, all stepped on
 * the fixed tick.
 */

export class EffectsManager {
    constructor() {
        this.shakeEnabled = true;
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.clear();
    }

    shake(intensity = 10, duration = 20) {
        if (!this.shakeEnabled || this.reducedMotion) return;
        this.shakeIntensity = intensity;
        this.shakeDuration = duration;
        this.shakeTime = 0;
    }

    flash(color = '255,255,255', strength = 0.35) {
        this.flashColor = color;
        this.flashAlpha = strength;
    }

    celebrate(x, y) {
        if (this.reducedMotion) return;
        const colors = ['#FFD700', '#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8'];
        for (let i = 0; i < 60; i++) {
            this.confetti.push({
                x, y,
                vx: (Math.random() - 0.5) * 15,
                vy: (Math.random() - 0.8) * 12,
                rotation: Math.random() * Math.PI * 2,
                rotationSpeed: (Math.random() - 0.5) * 0.3,
                color: colors[(Math.random() * colors.length) | 0],
                size: Math.random() * 8 + 4,
                life: 1
            });
        }
        if (this.confetti.length > 120) this.confetti.splice(0, this.confetti.length - 120);
    }

    /** One fixed tick */
    update() {
        if (this.shakeTime < this.shakeDuration) {
            this.shakeTime++;
            const damp = 1 - this.shakeTime / this.shakeDuration;
            this.shakeX = (Math.random() - 0.5) * this.shakeIntensity * damp * 2;
            this.shakeY = (Math.random() - 0.5) * this.shakeIntensity * damp * 2;
        } else {
            this.shakeX = 0;
            this.shakeY = 0;
        }

        if (this.flashAlpha > 0) this.flashAlpha = Math.max(0, this.flashAlpha - 0.025);

        for (let i = this.confetti.length - 1; i >= 0; i--) {
            const c = this.confetti[i];
            c.vy += 0.15;
            c.x += c.vx;
            c.y += c.vy;
            c.vx *= 0.99;
            c.rotation += c.rotationSpeed;
            c.life -= 0.008;
            if (c.life <= 0) this.confetti.splice(i, 1);
        }
    }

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
    }

    /** Full-window flash, drawn in screen space */
    drawFlash(ctx, w, h) {
        if (this.flashAlpha <= 0) return;
        ctx.fillStyle = `rgba(${this.flashColor}, ${this.flashAlpha})`;
        ctx.fillRect(0, 0, w, h);
    }

    clear() {
        this.shakeX = 0;
        this.shakeY = 0;
        this.shakeIntensity = 0;
        this.shakeDuration = 0;
        this.shakeTime = 0;
        this.flashAlpha = 0;
        this.flashColor = '255,255,255';
        this.confetti = [];
    }
}
