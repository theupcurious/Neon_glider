/**
 * ParticleSystem - Fixed-step particles drawn additively for a cheap glow.
 * Respects prefers-reduced-motion.
 */

const MAX_PARTICLES = 260;

export class ParticleSystem {
    constructor() {
        this.particles = [];
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    create(x, y, count, color, speedMulti = 1, opts = {}) {
        const actual = this.reducedMotion ? Math.ceil(count / 3) : count;
        for (let i = 0; i < actual; i++) {
            const p = this.particles.length >= MAX_PARTICLES ? this.particles.shift() : {};
            const angle = opts.angle !== undefined
                ? opts.angle + (Math.random() - 0.5) * (opts.spread ?? Math.PI * 2)
                : Math.random() * Math.PI * 2;
            const speed = Math.random() * (this.reducedMotion ? 2 : 4) * speedMulti;
            p.x = x;
            p.y = y;
            p.vx = Math.cos(angle) * speed + (opts.vx || 0);
            p.vy = Math.sin(angle) * speed;
            p.life = 1;
            p.decay = (this.reducedMotion ? 0.04 : 0.02) * (opts.decay || 1);
            p.color = color;
            p.size = Math.random() * 3 + 1;
            p.drag = opts.drag ?? 0.98;
            this.particles.push(p);
        }
    }

    createJumpBurst(x, y, color) {
        // Exhaust puff pushed backwards
        this.create(x, y, 7, '#ffffff', 1.2, { angle: Math.PI, spread: 1.4, vx: -1.5 });
        this.create(x, y, 5, color, 1.6, { angle: Math.PI, spread: 1.8, vx: -1.5 });
    }

    createNearMiss(x, y, color) {
        this.create(x, y, 14, color, 2.2, { decay: 1.4 });
        this.create(x, y, 6, '#ffffff', 1.6, { decay: 1.6 });
    }

    createExplosion(x, y, color) {
        this.create(x, y, 46, color, 4.5, { drag: 0.96 });
        this.create(x, y, 30, '#ffffff', 2.4, { drag: 0.96 });
        this.create(x, y, 22, '#ffaa00', 3.2, { drag: 0.96 });
    }

    /** One fixed tick */
    update() {
        for (let i = this.particles.length - 1; i >= 0; i--) {
            const p = this.particles[i];
            p.vx *= p.drag;
            p.vy *= p.drag;
            p.x += p.vx;
            p.y += p.vy;
            p.life -= p.decay;
            if (p.life <= 0) this.particles.splice(i, 1);
        }
    }

    draw(ctx) {
        if (!this.particles.length) return;
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const p of this.particles) {
            ctx.globalAlpha = p.life;
            ctx.fillStyle = p.color;
            const s = p.size * (0.5 + p.life * 0.5);
            ctx.fillRect(p.x - s, p.y - s, s * 2, s * 2);
        }
        ctx.restore();
    }

    hasActiveParticles() {
        return this.particles.length > 0;
    }

    clear() {
        this.particles = [];
    }
}
