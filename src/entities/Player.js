/**
 * Player - Spaceship entity with fixed-step physics, an engine trail that
 * scrolls with the world, and interpolated rendering.
 */

import { Entity } from './Entity.js';
import { EventBus, Events } from '../core/EventBus.js';
import { getShipById } from '../config/ShipConfig.js';
import { PLAYER_X, VIEW_H, GRAVITY, THRUST } from '../config/GameConfig.js';

const TRAIL_LENGTH = 22;

export class Player extends Entity {
    constructor() {
        super(PLAYER_X, VIEW_H / 2);
        this.width = 30;
        this.height = 20;
        this.velocity = 0;
        this.rotation = 0;
        this.prevY = this.y;
        this.prevRotation = 0;
        this.trail = [];
        this.ticks = 0;
        this.gravitySign = 1;   // -1 inside a gravity-flip field
        this.flip = 1;          // rendered vertical flip, eases towards gravitySign
        this.prevFlip = 1;
        this.currentShip = getShipById('default');
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    }

    reset() {
        this.x = PLAYER_X;
        this.y = VIEW_H / 2;
        this.prevY = this.y;
        this.velocity = 0;
        this.rotation = 0;
        this.prevRotation = 0;
        this.trail = [];
        this.ticks = 0;
        this.gravitySign = 1;
        this.flip = 1;
        this.prevFlip = 1;
    }

    setShip(shipId) {
        this.currentShip = getShipById(shipId);
    }

    /**
     * Advance one fixed tick.
     * Physics is identical in every sector; only the gravity direction can
     * change (inside a flip field).
     * @param {number} worldSpeed - How far the world scrolled this tick (for the trail)
     * @param {number} gravitySign - 1 normally, -1 inside a gravity-flip field
     */
    update(worldSpeed, gravitySign = 1) {
        this.ticks++;
        this.prevY = this.y;
        this.prevRotation = this.rotation;
        this.prevFlip = this.flip;
        this.gravitySign = gravitySign;
        this.flip += (gravitySign - this.flip) * 0.25;

        this.velocity += GRAVITY * gravitySign;
        this.y += this.velocity;

        const targetRotation = Math.min(Math.PI / 4, Math.max(-Math.PI / 3, this.velocity * 0.08));
        this.rotation += (targetRotation - this.rotation) * 0.15;

        if (this.y + this.height / 2 >= VIEW_H || this.y - this.height / 2 <= 0) {
            EventBus.emit(Events.PLAYER_COLLIDE, { type: 'boundary' });
        }

        // Trail points drift left with the world so the exhaust streams behind
        for (const p of this.trail) p.x -= worldSpeed;
        if (!this.reducedMotion && this.ticks % 2 === 0) {
            this.trail.push({
                x: this.x - Math.cos(this.rotation) * 18,
                y: this.y - Math.sin(this.rotation) * 18
            });
            if (this.trail.length > TRAIL_LENGTH) this.trail.shift();
        }
    }

    jump() {
        this.velocity = THRUST * this.gravitySign;

        EventBus.emit(Events.PLAYER_JUMP, { x: this.x - 20, y: this.y });
        return true;
    }

    /** Smaller than the visual for forgiveness */
    getHitbox() {
        return { x: this.x - 8, y: this.y - 6, width: 16, height: 12 };
    }

    getState() {
        return { x: this.x, y: this.y, rotation: this.rotation };
    }

    /**
     * @param {CanvasRenderingContext2D} ctx
     * @param {number} alpha - Interpolation between the last two ticks
     * @param {string} accent - Current (blended) sector colour
     */
    draw(ctx, alpha, accent) {
        const y = this.prevY + (this.y - this.prevY) * alpha;
        const rotation = this.prevRotation + (this.rotation - this.prevRotation) * alpha;
        const flip = this.prevFlip + (this.flip - this.prevFlip) * alpha;

        if (!this.reducedMotion && this.trail.length > 1) {
            ctx.save();
            ctx.lineCap = 'round';
            ctx.globalCompositeOperation = 'lighter';
            const n = this.trail.length;
            for (let i = 0; i < n; i++) {
                const p1 = this.trail[i];
                const p2 = i + 1 < n ? this.trail[i + 1] : { x: this.x - 18, y };
                const t = i / n;
                ctx.strokeStyle = accent;
                ctx.globalAlpha = t * 0.35;
                ctx.lineWidth = 2 + t * 7;
                ctx.beginPath();
                ctx.moveTo(p1.x, p1.y);
                ctx.lineTo(p2.x, p2.y);
                ctx.stroke();
            }
            ctx.restore();
        }

        ctx.save();
        ctx.translate(this.x, y);
        ctx.rotate(rotation);
        ctx.scale(1, Math.abs(flip) < 0.08 ? 0.08 * Math.sign(flip || 1) : flip);

        ctx.shadowBlur = 18;
        ctx.shadowColor = this.currentShip.colors?.accent || accent;
        this.currentShip.draw(ctx, accent);

        // Engine flames in the sector colour
        ctx.shadowBlur = 0;
        ctx.fillStyle = accent;
        const flicker = this.reducedMotion ? 2 : Math.random() * 5;
        ctx.beginPath();
        ctx.moveTo(-15, 5);
        ctx.lineTo(-23 - flicker, 6.5);
        ctx.lineTo(-15, 8);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(-15, -5);
        ctx.lineTo(-23 - flicker, -6.5);
        ctx.lineTo(-15, -8);
        ctx.fill();

        ctx.restore();
    }
}
