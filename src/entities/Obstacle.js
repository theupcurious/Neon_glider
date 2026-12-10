/**
 * ObstacleManager - Simulates, collides and draws every course element.
 *
 * Element types (one new mechanic per sector):
 *   pylon    gap between two columns, optionally oscillating   (DRIFT+)
 *   laser    tall gate whose halves light up alternately        (RUSH)
 *   sweeper  column with an arm rotating from one gap edge      (HYPER)
 *   crusher  wide column whose walls breathe in and out         (VOID)
 *   flip     field that inverts gravity while you're inside     (PLASMA)
 *   portal   solid wall: enter the orange ring, exit the blue   (QUANTUM)
 *
 * The course comes from CourseGenerator in fixed logical coordinates, and
 * all motion is keyed to each element's age in ticks, so a seed always
 * plays the same on every device.
 */

import { EventBus, Events } from '../core/EventBus.js';
import { CourseGenerator } from '../course/CourseGenerator.js';
import { getLevelForScore } from '../config/LevelConfig.js';
import {
    VIEW_H, SPAWN_X, FIRST_PIPE_X, NEAR_MISS_PX, PLAYER_X
} from '../config/GameConfig.js';

const DANGER = '#ff4d6d';
const FLIP_COLOR = '#c084fc';
const PORTAL_IN = '#fb923c';
const PORTAL_OUT = '#38bdf8';
const SHIP_RADIUS = 7;
const BEAM_HALF = 3;
const BLEED = 1200; // columns run past the rails into the letterbox bands on tall screens

const SCORING = new Set(['pylon', 'laser', 'sweeper', 'crusher', 'portal']);

function segmentDistance(px, py, x1, y1, x2, y2) {
    const dx = x2 - x1, dy = y2 - y1;
    const len2 = dx * dx + dy * dy || 1;
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / len2));
    const cx = x1 + t * dx, cy = y1 + t * dy;
    return Math.hypot(px - cx, py - cy);
}

export class ObstacleManager {
    constructor() {
        this.gen = new CourseGenerator();
        this.active = [];
        this.levelIdx = 0;
        this.rng = Math.random;
        this.cursorX = FIRST_PIPE_X;
        this.score = null; // current score while playing; null in attract mode
        this.reducedMotion = typeof window !== 'undefined' && window.matchMedia
            ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
            : false;
    }

    setLevel(levelIdx) {
        this.levelIdx = levelIdx;
    }

    /** Seeded generator for the Daily, Math.random otherwise */
    setRng(rng) {
        this.rng = rng || Math.random;
    }

    reset() {
        this.active = [];
        this.gen.reset(this.rng);
        this.gen.tail = FIRST_PIPE_X - PLAYER_X; // the ship has a long run-up to the first gap
        this.cursorX = FIRST_PIPE_X;
        this._fill();
    }

    /**
     * Generate the course up to SPAWN_X. Patterns are generated well before
     * the ship reaches them, so each one uses the sector the ship will be in
     * when it gets there: the current score plus every scoring element still
     * ahead. Combo bonuses only push the real score higher, so a sector's
     * mechanic never arrives before its banner.
     */
    _fill() {
        if (this.cursorX > SPAWN_X) return;
        let pending = 0;
        for (const el of this.active) if (SCORING.has(el.type) && !el.scored) pending++;
        while (this.cursorX <= SPAWN_X) {
            const level = this.score === null
                ? this.levelIdx
                : Math.max(this.levelIdx, getLevelForScore(this.score + pending));
            const pattern = this.gen.next(level);
            for (const spec of pattern.elements) {
                this._spawn(spec, this.cursorX + spec.dx);
                if (SCORING.has(spec.type)) pending++;
            }
            this.cursorX += pattern.length;
        }
    }

    _spawn(spec, x) {
        const el = { ...spec, x, prevX: x, age: 0, scored: false, nearChecked: false, used: false, tta: Infinity };
        if (el.center !== undefined) {
            el.baseCenter = el.center;
            this._updateEdges(el);
            el.prevTop = el.top;
            el.prevBottom = el.bottom;
        }
        this.active.push(el);
    }

    _updateEdges(el) {
        switch (el.type) {
            case 'pylon':
                if (el.move) el.center = el.baseCenter + Math.sin(el.age * el.move.omega + el.move.phase) * el.move.amp;
                el.top = el.center - el.gap / 2;
                el.bottom = el.center + el.gap / 2;
                break;
            case 'crusher': {
                const t = 0.5 + 0.5 * Math.cos(el.age * el.omega + el.phase);
                const half = (el.gapMin + (el.gapMax - el.gapMin) * t) / 2;
                el.top = el.center - half;
                el.bottom = el.center + half;
                break;
            }
            case 'laser':
            case 'sweeper':
                el.top = el.center - el.gap / 2;
                el.bottom = el.center + el.gap / 2;
                break;
        }
    }

    /**
     * Which laser half is lit, from the ticks until the beam reaches the ship.
     * Halves alternate every `period` ticks on approach; inside `lock` ticks
     * the final state holds, so the last switch always leaves time to react.
     */
    laserState(el) {
        const tta = el.tta ?? Infinity;
        const other = el.finalLit === 'top' ? 'bottom' : 'top';
        if (tta <= el.lock) return { lit: el.finalLit, warning: false };
        const since = tta - el.lock;                 // counts down to the lock
        const flips = Math.floor(since / el.period) + 1;
        const untilSwitch = since % el.period;
        return {
            lit: flips % 2 === 1 ? other : el.finalLit,
            warning: untilSwitch < el.warn
        };
    }

    sweeperArm(el) {
        const px = el.x + el.w / 2;
        const py = el.pivot === 'top' ? el.top : el.bottom;
        const a = el.phase + el.omega * el.age;
        return { px, py, ex: px + Math.cos(a) * el.len, ey: py + Math.sin(a) * el.len };
    }

    /** -1 inside a gravity-flip field, otherwise 1 */
    gravityAt(x) {
        for (const el of this.active) {
            if (el.type === 'flip' && x >= el.x && x <= el.x + el.w) return -1;
        }
        return 1;
    }

    /** Next height to aim for (used by the menu's autopilot) */
    nextTarget(x) {
        let best = null;
        for (const el of this.active) {
            if (el.type === 'flip' || el.x + el.w <= x - 12) continue;
            if (!best || el.x < best.x) best = el;
        }
        if (!best) return null;
        return { x: best.x, y: best.type === 'portal' ? best.y1 : best.center ?? best.anchor };
    }

    /**
     * Advance one fixed tick.
     * @param {Player|null} player - null while the ship is destroyed
     * @param {number} speed - world scroll this tick
     */
    update(player, speed) {
        this.cursorX -= speed;
        this._fill();

        const hb = player ? player.getHitbox() : null;

        for (let i = this.active.length - 1; i >= 0; i--) {
            const el = this.active[i];
            el.prevX = el.x;
            el.x -= speed;
            el.age++;
            if (el.type === 'laser') el.tta = (el.x + el.w / 2 - PLAYER_X) / Math.max(0.5, speed);
            if (el.center !== undefined) {
                el.prevTop = el.top;
                el.prevBottom = el.bottom;
                this._updateEdges(el);
            }

            if (player && hb) this._collide(el, player, hb);

            if (player && SCORING.has(el.type) && !el.scored && el.x + el.w < PLAYER_X - 8) {
                el.scored = true;
                EventBus.emit(Events.SCORE_UPDATE, { increment: 1 });
            }

            if (el.x + el.w < -140) this.active.splice(i, 1);
        }
    }

    _collide(el, player, hb) {
        const overlapX = hb.x < el.x + el.w && hb.x + hb.width > el.x;
        const hit = () => EventBus.emit(Events.PLAYER_COLLIDE, { type: el.type });

        switch (el.type) {
            case 'pylon':
            case 'crusher':
            case 'sweeper':
            case 'laser': {
                if (overlapX && (hb.y < el.top || hb.y + hb.height > el.bottom)) hit();

                if (el.type === 'sweeper') {
                    const arm = this.sweeperArm(el);
                    if (segmentDistance(player.x, player.y, arm.px, arm.py, arm.ex, arm.ey) < SHIP_RADIUS + 4) hit();
                }

                if (el.type === 'laser') {
                    const bx = el.x + el.w / 2;
                    if (hb.x < bx + BEAM_HALF && hb.x + hb.width > bx - BEAM_HALF) {
                        const { lit } = this.laserState(el);
                        const y0 = lit === 'top' ? el.top : el.center;
                        const y1 = lit === 'top' ? el.center : el.bottom;
                        if (hb.y < y1 && hb.y + hb.height > y0) hit();
                    }
                }

                if (!el.nearChecked && el.type !== 'laser' && hb.x > el.x && hb.x < el.x + el.w) {
                    el.nearChecked = true;
                    this._nearMiss(el, hb);
                }
                break;
            }

            case 'portal': {
                if (!overlapX) break;
                if (!el.used) {
                    if (Math.abs(player.y - el.y1) <= el.half) {
                        const dy = el.y2 - el.y1;
                        player.y += dy;
                        player.prevY += dy;
                        player.trail.length = 0;
                        el.used = true;
                        EventBus.emit(Events.PORTAL, { x: el.x + el.w / 2, y1: el.y1, y2: el.y2 });
                    } else {
                        hit();
                    }
                } else if (Math.abs(player.y - el.y2) > el.half + 30) {
                    hit();
                }
                break;
            }
        }
    }

    _nearMiss(el, hb) {
        const cy = hb.y + hb.height / 2;
        const distTop = cy - el.top;
        const distBottom = el.bottom - cy;
        const d = Math.min(distTop, distBottom);
        if (d > 0 && d <= NEAR_MISS_PX) {
            EventBus.emit(Events.NEAR_MISS, {
                distance: d,
                intensity: 1 - d / NEAR_MISS_PX,
                x: el.x + el.w / 2,
                y: distTop < distBottom ? el.top : el.bottom
            });
        }
    }

    // ------------------------------------------------------------------
    // Drawing
    // ------------------------------------------------------------------

    /**
     * Glowing column segment from y0 to y1 in local (translated) coords.
     * Glow is layered strokes, not shadowBlur, to stay cheap on phones.
     */
    _segment(ctx, w, y0, y1, palette, capY = null, pulse = 0) {
        if (y1 <= y0) return;
        const body = ctx.createLinearGradient(0, 0, w, 0);
        body.addColorStop(0, palette.css('accent', 0.16));
        body.addColorStop(0.5, 'rgba(6, 8, 18, 0.92)');
        body.addColorStop(1, palette.css('accent', 0.16));
        ctx.fillStyle = body;
        ctx.fillRect(0, y0, w, y1 - y0);

        ctx.fillStyle = palette.css('accent', 0.22 + pulse * 0.2);
        ctx.fillRect(w / 2 - 1.5, y0, 3, y1 - y0);

        ctx.strokeStyle = palette.css('accent', 0.16);
        ctx.lineWidth = 10;
        ctx.strokeRect(0, y0, w, y1 - y0);
        ctx.strokeStyle = palette.css('accent');
        ctx.lineWidth = 2;
        ctx.strokeRect(0, y0, w, y1 - y0);

        if (capY !== null) {
            const down = capY === y1; // cap on the bottom face points down
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = palette.css('accent', 0.35);
            ctx.fillRect(-6, down ? capY - 12 : capY, w + 12, 12);
            ctx.fillStyle = 'rgba(255,255,255,0.85)';
            ctx.fillRect(-4, down ? capY - 3 : capY, w + 8, 3);
            ctx.globalCompositeOperation = 'source-over';
        }
    }

    draw(ctx, alpha, palette, pulse = 0) {
        // Fields first so everything else draws over them
        for (const el of this.active) {
            if (el.type !== 'flip') continue;
            const x = el.prevX + (el.x - el.prevX) * alpha;
            this._drawFlip(ctx, el, x);
        }

        for (const el of this.active) {
            if (el.type === 'flip') continue;
            const x = el.prevX + (el.x - el.prevX) * alpha;
            ctx.save();
            ctx.translate(x, 0);
            switch (el.type) {
                case 'pylon':
                case 'crusher':
                case 'sweeper':
                case 'laser': {
                    const top = el.prevTop + (el.top - el.prevTop) * alpha;
                    const bottom = el.prevBottom + (el.bottom - el.prevBottom) * alpha;
                    this._segment(ctx, el.w, -BLEED, top, palette, top, pulse);
                    this._segment(ctx, el.w, bottom, VIEW_H + BLEED, palette, bottom, pulse);
                    if (el.type === 'crusher') this._drawCrusherFaces(ctx, el, top, bottom);
                    if (el.type === 'laser') this._drawLaser(ctx, el);
                    if (el.type === 'sweeper') this._drawArm(ctx, el, x);
                    break;
                }
                case 'portal':
                    this._segment(ctx, el.w, -BLEED, VIEW_H + BLEED, palette, null, pulse);
                    this._drawPortal(ctx, el);
                    break;
            }
            ctx.restore();
        }
    }

    _drawLaser(ctx, el) {
        const bx = el.w / 2;
        const { lit, warning } = this.laserState(el);
        const halves = [
            { name: 'top', y0: el.top, y1: el.center },
            { name: 'bottom', y0: el.center, y1: el.bottom }
        ];

        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        for (const h of halves) {
            if (h.name === lit) {
                ctx.strokeStyle = 'rgba(255, 77, 109, 0.28)';
                ctx.lineWidth = 14;
                ctx.beginPath(); ctx.moveTo(bx, h.y0); ctx.lineTo(bx, h.y1); ctx.stroke();
                ctx.strokeStyle = DANGER;
                ctx.lineWidth = 4;
                ctx.stroke();
                ctx.strokeStyle = '#fff';
                ctx.lineWidth = 1.5;
                ctx.stroke();
            } else {
                // Dark half; flickers when it's about to light up
                // (steady instead of flashing under prefers-reduced-motion)
                const flicker = warning && (this.reducedMotion || el.age % 8 < 4);
                ctx.strokeStyle = flicker ? 'rgba(255, 77, 109, 0.75)' : 'rgba(255, 77, 109, 0.16)';
                ctx.lineWidth = flicker ? 3 : 1.5;
                ctx.setLineDash([6, 8]);
                ctx.beginPath(); ctx.moveTo(bx, h.y0); ctx.lineTo(bx, h.y1); ctx.stroke();
                ctx.setLineDash([]);
            }
        }
        // Emitter nodes
        ctx.fillStyle = DANGER;
        for (const y of [el.top, el.center, el.bottom]) {
            ctx.fillRect(bx - 6, y - 3, 12, 6);
        }
        ctx.restore();
    }

    _drawArm(ctx, el, x) {
        const arm = this.sweeperArm(el);
        const px = arm.px - el.x, ex = arm.ex - el.x; // local coords
        ctx.save();
        ctx.lineCap = 'round';
        ctx.globalCompositeOperation = 'lighter';
        ctx.strokeStyle = 'rgba(255, 77, 109, 0.25)';
        ctx.lineWidth = 18;
        ctx.beginPath(); ctx.moveTo(px, arm.py); ctx.lineTo(ex, arm.ey); ctx.stroke();
        ctx.globalCompositeOperation = 'source-over';
        ctx.strokeStyle = DANGER;
        ctx.lineWidth = 7;
        ctx.stroke();
        ctx.strokeStyle = 'rgba(255,255,255,0.8)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.fillStyle = '#0b0d18';
        ctx.strokeStyle = DANGER;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(px, arm.py, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.restore();
    }

    _drawCrusherFaces(ctx, el, top, bottom) {
        // Hazard stripes on the moving faces
        ctx.save();
        for (const [y, dir] of [[top, -1], [bottom, 1]]) {
            const y0 = dir < 0 ? y - 26 : y;
            ctx.beginPath();
            ctx.rect(2, y0, el.w - 4, 26);
            ctx.clip();
            ctx.fillStyle = 'rgba(255, 200, 0, 0.18)';
            ctx.fillRect(2, y0, el.w - 4, 26);
            ctx.strokeStyle = 'rgba(255, 200, 0, 0.55)';
            ctx.lineWidth = 5;
            ctx.beginPath();
            for (let s = -30; s < el.w + 30; s += 16) {
                ctx.moveTo(s, y0);
                ctx.lineTo(s + 26, y0 + 26);
            }
            ctx.stroke();
            ctx.restore();
            ctx.save();
        }
        ctx.restore();
    }

    _drawFlip(ctx, el, x) {
        ctx.save();
        ctx.fillStyle = 'rgba(192, 132, 252, 0.08)';
        ctx.fillRect(x, -BLEED, el.w, VIEW_H + BLEED * 2);

        ctx.strokeStyle = 'rgba(192, 132, 252, 0.6)';
        ctx.lineWidth = 2;
        ctx.setLineDash([10, 8]);
        ctx.beginPath();
        ctx.moveTo(x, -BLEED); ctx.lineTo(x, VIEW_H + BLEED);
        ctx.moveTo(x + el.w, -BLEED); ctx.lineTo(x + el.w, VIEW_H + BLEED);
        ctx.stroke();
        ctx.setLineDash([]);

        // Upward chevrons drifting up: "gravity points this way"
        ctx.strokeStyle = 'rgba(192, 132, 252, 0.28)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        const drift = this.reducedMotion ? 45 : (el.age * 1.2) % 90;
        for (let cx = x + 50; cx < x + el.w - 20; cx += 110) {
            for (let cy = VIEW_H + 45 - drift; cy > -20; cy -= 90) {
                ctx.moveTo(cx - 12, cy + 8);
                ctx.lineTo(cx, cy - 4);
                ctx.lineTo(cx + 12, cy + 8);
            }
        }
        ctx.stroke();

        ctx.fillStyle = FLIP_COLOR;
        ctx.font = '700 13px "Space Grotesk", sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('GRAVITY FLIP', x + 10, 22);
        ctx.restore();
    }

    _drawPortal(ctx, el) {
        const ring = (cx, cy, color, glow) => {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 14, el.half, 0, 0, Math.PI * 2);
            ctx.fill();
            ctx.globalCompositeOperation = 'source-over';
            ctx.strokeStyle = color;
            ctx.lineWidth = 4;
            ctx.stroke();
            ctx.strokeStyle = 'rgba(255,255,255,0.7)';
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.ellipse(cx, cy, 8, el.half - 8, 0, 0, Math.PI * 2);
            ctx.stroke();
            ctx.restore();
        };

        // Link through the wall
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.18)';
        ctx.setLineDash([4, 6]);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, el.y1);
        ctx.lineTo(el.w, el.y2);
        ctx.stroke();
        ctx.restore();

        const shimmer = 0.25 + 0.15 * Math.sin(el.age * 0.2);
        ring(0, el.y1, PORTAL_IN, `rgba(251, 146, 60, ${shimmer})`);
        ring(el.w, el.y2, PORTAL_OUT, `rgba(56, 189, 248, ${el.used ? 0.6 : shimmer})`);
    }
}
