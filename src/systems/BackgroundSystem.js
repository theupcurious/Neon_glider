/**
 * BackgroundSystem - Blended sector gradient, parallax star layers, a
 * perspective grid, glowing boundary rails and speed lines.
 * Respects prefers-reduced-motion.
 */

import { VIEW_H } from '../config/GameConfig.js';

const STAR_LAYERS = [
    { count: 60, speed: 0.04, size: [0.4, 1.1], alpha: 0.35 },
    { count: 35, speed: 0.12, size: [0.8, 1.6], alpha: 0.55 },
    { count: 14, speed: 0.30, size: [1.2, 2.2], alpha: 0.8 }
];

export class BackgroundSystem {
    constructor(canvas) {
        this.canvas = canvas;
        this.ticks = 0;
        this.scroll = 0;
        this.speed = 0;
        this.levelIdx = 0;
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        this.speedLines = [];

        this.stars = [];
        for (const layer of STAR_LAYERS) {
            const count = this.reducedMotion ? Math.ceil(layer.count / 2) : layer.count;
            for (let i = 0; i < count; i++) {
                this.stars.push({
                    x: Math.random(),
                    y: Math.random(),
                    size: layer.size[0] + Math.random() * (layer.size[1] - layer.size[0]),
                    layer,
                    twinkle: Math.random() * Math.PI * 2
                });
            }
        }
    }

    setLevel(levelIdx) {
        this.levelIdx = levelIdx;
    }

    /** One fixed tick. worldSpeed is 0 when the world is frozen. */
    update(worldSpeed) {
        this.ticks++;
        this.speed = worldSpeed;
        if (this.reducedMotion) return;

        this.scroll += worldSpeed;
        const pxPerUnit = this.canvas.scale / Math.max(1, this.canvas.cssW);
        for (const s of this.stars) {
            s.x -= worldSpeed * s.layer.speed * pxPerUnit;
            if (s.x < 0) {
                s.x += 1;
                s.y = Math.random();
            }
        }

        // Speed lines from HYPER upward
        if (worldSpeed > 0 && this.levelIdx >= 2 && Math.random() < 0.08 + this.levelIdx * 0.04) {
            this.speedLines.push({
                x: this.canvas.width + 40,
                y: 40 + Math.random() * (VIEW_H - 80),
                len: 60 + Math.random() * 140,
                v: worldSpeed * (1.8 + Math.random())
            });
        }
        for (let i = this.speedLines.length - 1; i >= 0; i--) {
            const l = this.speedLines[i];
            l.x -= l.v;
            if (l.x + l.len < 0) this.speedLines.splice(i, 1);
        }
    }

    /** Full-window layer: gradient, stars and letterbox shading (screen space) */
    drawScreen(ctx, palette) {
        const { cssW, cssH } = this.canvas;
        const g = ctx.createLinearGradient(0, 0, 0, cssH);
        g.addColorStop(0, palette.css('bgTop'));
        g.addColorStop(1, palette.css('bgBottom'));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, cssW, cssH);

        // Soft sector-coloured haze near the horizon
        const haze = ctx.createRadialGradient(cssW / 2, cssH * 0.65, 0, cssW / 2, cssH * 0.65, Math.max(cssW, cssH) * 0.7);
        haze.addColorStop(0, palette.css('accent', 0.10));
        haze.addColorStop(1, palette.css('accent', 0));
        ctx.fillStyle = haze;
        ctx.fillRect(0, 0, cssW, cssH);

        for (const s of this.stars) {
            const a = this.reducedMotion
                ? s.layer.alpha * 0.7
                : s.layer.alpha * (0.65 + Math.sin(this.ticks * 0.03 + s.twinkle) * 0.35);
            ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
            ctx.fillRect(s.x * cssW, s.y * cssH, s.size, s.size);
        }

        // Outside the playfield (bands on tall or ultra-wide screens) the
        // scene carries on and fades gently towards the window edge, so the
        // game still reads as full screen; the rails mark the deadly bounds
        const { offsetX, offsetY, scale } = this.canvas;
        const fw = this.canvas.width * scale;
        const fh = VIEW_H * scale;
        const fade = (x0, y0, x1, y1) => {
            const g = ctx.createLinearGradient(x0, y0, x1, y1);
            g.addColorStop(0, 'rgba(0, 0, 0, 0)');
            g.addColorStop(1, 'rgba(0, 0, 0, 0.4)');
            return g;
        };
        if (offsetY > 0) {
            ctx.fillStyle = fade(0, offsetY, 0, 0);
            ctx.fillRect(0, 0, cssW, offsetY);
            ctx.fillStyle = fade(0, offsetY + fh, 0, cssH);
            ctx.fillRect(0, offsetY + fh, cssW, cssH - offsetY - fh);
        }
        if (offsetX > 0) {
            ctx.fillStyle = fade(offsetX, 0, 0, 0);
            ctx.fillRect(0, 0, offsetX, cssH);
            ctx.fillStyle = fade(offsetX + fw, 0, cssW, 0);
            ctx.fillRect(offsetX + fw, 0, cssW - offsetX - fw, cssH);
        }
    }

    /** Playfield layer: perspective grid and speed lines (world space, clipped) */
    drawField(ctx, palette) {
        const w = this.canvas.width;

        if (!this.reducedMotion) {
            this._drawGrid(ctx, palette, VIEW_H, 1);
            this._drawGrid(ctx, palette, 0, -1);
        }

        if (this.speedLines.length) {
            ctx.strokeStyle = 'rgba(255,255,255,0.10)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            for (const l of this.speedLines) {
                ctx.moveTo(l.x, l.y);
                ctx.lineTo(l.x + l.len, l.y);
            }
            ctx.stroke();
        }
    }

    _drawGrid(ctx, palette, edgeY, dir) {
        const w = this.canvas.width;
        const depth = 130;
        const horizon = edgeY - dir * depth;

        ctx.save();
        ctx.strokeStyle = palette.css('accent', 0.07);
        ctx.lineWidth = 1;
        ctx.beginPath();

        // Horizontal rows, denser towards the horizon
        for (let i = 1; i <= 7; i++) {
            const t = (i / 7) ** 2;
            const y = horizon + dir * depth * t;
            ctx.moveTo(0, y);
            ctx.lineTo(w, y);
        }

        // Converging verticals scrolling with the world
        const spacing = 90;
        const vx = w / 2;
        const offset = this.scroll % spacing;
        for (let x = -spacing * 6 - offset; x < w + spacing * 6; x += spacing) {
            const farX = vx + (x - vx) * 0.25;
            ctx.moveTo(farX, horizon);
            ctx.lineTo(x, edgeY);
        }
        ctx.stroke();
        ctx.restore();
    }

    /** Deadly ceiling and floor, drawn as glowing rails */
    drawRails(ctx, palette) {
        const w = this.canvas.width;
        ctx.save();
        ctx.strokeStyle = palette.css('accent', 0.18);
        ctx.lineWidth = 10;
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(w, 0);
        ctx.moveTo(0, VIEW_H); ctx.lineTo(w, VIEW_H);
        ctx.stroke();
        ctx.strokeStyle = palette.css('accent', 0.75);
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
    }
}
