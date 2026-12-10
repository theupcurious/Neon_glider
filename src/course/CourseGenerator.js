/**
 * CourseGenerator - Builds the course from hand-made patterns.
 *
 * Every element has an "anchor": the height the ship should be at when it
 * passes (a gap's centre, an arm's safe side, a portal's exit). Each new
 * anchor is clamped to what's reachable from the previous one in the time
 * between them, so random choices can never produce an impossible course.
 *
 * Pure and seeded: the same rng gives the same course (Daily Challenge),
 * and it has no DOM dependencies, so it can be tested in Node.
 */

import { getLevelConfig } from '../config/LevelConfig.js';
import {
    VIEW_H, PIPE_WIDTH, RISE_PER_TICK, PLAN_SPEED_MARGIN
} from '../config/GameConfig.js';

const MARGIN = 55;          // keep anchors this far (plus half a gap) from the rails
const MIN_GAP = 120;        // nothing ever narrows below this

/** How far the ship can be expected to climb or dive in `ticks` */
export function reachFor(ticks) {
    return RISE_PER_TICK * Math.max(0, ticks) + 10;
}

/** Which patterns appear in each sector, and how often */
const POOLS = [
    /* DRIFT   */ { single: 5, stairs: 3, zigzag: 1 },
    /* RUSH    */ { single: 2, stairs: 2, zigzag: 2, laser: 5 },
    /* HYPER   */ { single: 1, zigzag: 2, mover: 2, laser: 2, sweeper: 5 },
    /* VOID    */ { mover: 2, laser: 2, sweeper: 2, crusher: 5, tunnel: 3 },
    /* PLASMA  */ { mover: 2, laser: 2, sweeper: 2, crusher: 2, tunnel: 1, flip: 5 },
    /* QUANTUM */ { mover: 1, laser: 2, sweeper: 2, crusher: 2, flip: 2, portal: 5 },
    /* OMEGA   */ { mover: 1, laser: 3, sweeper: 3, crusher: 3, tunnel: 2, flip: 3, portal: 3, gauntlet: 3 }
];

/** The pattern that introduces each sector's mechanic, right after a breather */
const SHOWCASE = [null, 'laser', 'sweeper', 'crusher', 'flip', 'portal', 'gauntlet'];

export class CourseGenerator {
    constructor(rng = Math.random) {
        this.reset(rng);
    }

    reset(rng = Math.random) {
        this.rng = rng;
        this.y = VIEW_H / 2;     // current anchor
        this.tail = 0;           // free distance carried over from the last element
        this.levelIdx = 0;
        this.lastPattern = null;
    }

    // ---------- helpers ----------

    rand(a, b) { return a + this.rng() * (b - a); }
    sign() { return this.rng() < 0.5 ? -1 : 1; }

    _pick(weights) {
        const entries = Object.entries(weights);
        let total = 0;
        for (const [, w] of entries) total += w;
        let roll = this.rng() * total;
        for (const [name, w] of entries) {
            roll -= w;
            if (roll <= 0) return name;
        }
        return entries[entries.length - 1][0];
    }

    /** Free distance from the previous solid element to `this.cursor` */
    _free() {
        return this.cursor - this.prevRight;
    }

    /**
     * Clamp a desired anchor to what's reachable and inside the playfield.
     * @param {number} desired
     * @param {number} halfSpan - half the height the anchor needs clear (e.g. gap/2)
     * @param {number} slack - extra movement the element itself demands (oscillation)
     * @param {number} reachSlack - extra distance the ship may need beyond the anchor
     */
    _place(desired, halfSpan, slack = 0, reachSlack = slack) {
        const ticks = this._free() / this.planSpeed;
        const reach = Math.max(0, reachFor(ticks) - reachSlack);
        let y = Math.max(this.y - reach, Math.min(this.y + reach, desired));
        const lo = MARGIN + halfSpan + slack;
        const hi = VIEW_H - MARGIN - halfSpan - slack;
        return Math.max(lo, Math.min(hi, y));
    }

    _emit(el, width, anchor) {
        el.dx = this.cursor;
        el.w = width;
        el.anchor = anchor;
        this.els.push(el);
        if (el.type !== 'flip') {
            this.prevRight = this.cursor + width;
            this.y = anchor;
        }
    }

    // ---------- main entry ----------

    /**
     * Generate the next pattern.
     * @returns {{name: string, elements: Array, length: number}}
     *   element dx values are relative to the pattern start; `length` is where
     *   the next pattern starts.
     */
    next(levelIdx) {
        const lvl = getLevelConfig(levelIdx);
        this.lvl = lvl;
        this.gap = lvl.gap;
        this.planSpeed = lvl.speed * PLAN_SPEED_MARGIN;
        this.spacing = 300 + lvl.speed * 20;
        this.els = [];
        this.cursor = 0;
        this.prevRight = -this.tail;

        let name = null;
        if (levelIdx > this.levelIdx) {
            this.levelIdx = levelIdx;
            name = SHOWCASE[levelIdx];
            this.cursor += 180; // breather before a new mechanic
        }
        if (!name) {
            name = this._pick(POOLS[levelIdx]);
            if (name === this.lastPattern) name = this._pick(POOLS[levelIdx]);
        }
        this.lastPattern = name;

        PATTERNS[name].call(this);

        this.tail = this.cursor - this.prevRight;
        return { name, elements: this.els, length: this.cursor };
    }

    // ---------- element builders ----------

    pylon(desired, { gap = this.gap, width = PIPE_WIDTH, step = this.spacing } = {}) {
        const center = this._place(desired, gap / 2);
        this._emit({ type: 'pylon', center, gap }, width, center);
        this.cursor += step;
    }

    mover() {
        const gap = this.gap + 10;
        const desired = this.y + this.rand(-80, 80);
        const omega = this.rand(0.03, 0.05);
        const phase = this.rand(0, Math.PI * 2);
        const reach = reachFor(this._free() / this.planSpeed);
        // Near a rail the bounds clamp can push the gap out of reach; when it
        // does, shrink the oscillation (down to a static pylon) instead.
        let amp = this.rand(40, 75);
        let center = this._place(desired, gap / 2, amp);
        while (amp > 0 && Math.abs(center - this.y) + amp > reach) {
            amp = amp < 15 ? 0 : amp * 0.6;
            center = this._place(desired, gap / 2, amp);
        }
        this._emit({
            type: 'pylon', center, gap,
            move: amp > 0 ? { amp, omega, phase } : undefined
        }, PIPE_WIDTH, center);
        this.cursor += this.spacing;
    }

    laser() {
        // Each half is nearly a full sector gap: the dark half is the real
        // opening, so it must be as forgiving as a pylon gap
        const gap = this.gap * 2 - 20;
        // Either half may be the open one on arrival: both must be reachable
        const center = this._place(this.y + this.rand(-60, 60), gap / 2, 0, gap / 4);
        // The halves alternate on approach, then lock `lock` ticks before the
        // ship arrives with `finalLit` lit, so the last switch always leaves
        // time to cross over. The dark final half is the anchor.
        // Near a rail the bounds clamp can push the far half out of reach; the
        // final dark half is then the near one
        const reach = reachFor(this._free() / this.planSpeed);
        const darkY = (lit) => (lit === 'top' ? center + gap / 4 : center - gap / 4);
        let finalLit = this.rng() < 0.5 ? 'top' : 'bottom';
        const other = finalLit === 'top' ? 'bottom' : 'top';
        if (Math.abs(darkY(finalLit) - this.y) > reach &&
            Math.abs(darkY(other) - this.y) < Math.abs(darkY(finalLit) - this.y)) finalLit = other;
        this._emit({
            type: 'laser', center, gap, finalLit,
            period: 70,                    // ticks between switches while approaching
            warn: 22,                      // flicker before a switch
            lock: 55                       // ticks before arrival when the state freezes
        }, 40, darkY(finalLit));
        this.cursor += this.spacing + 20;
    }

    sweeper() {
        // Wide gate: the arm sweeps 45% of it, leaving a safe band a bit taller
        // than a normal gap on the side away from the hub
        const gap = this.gap + 140;
        const desiredSafe = this.y + this.rand(-50, 50);
        const reach = reachFor(this._free() / this.planSpeed);
        const safe = Math.max(this.y - reach, Math.min(this.y + reach, desiredSafe));
        const build = (pivot) => {
            const safeOffset = gap * 0.225 * (pivot === 'top' ? 1 : -1);
            const center = Math.max(MARGIN + gap / 2, Math.min(VIEW_H - MARGIN - gap / 2, safe - safeOffset));
            return { pivot, safeOffset, center, miss: Math.abs(center + safeOffset - this.y) - reach };
        };
        // Near a rail the bounds clamp can push the safe band out of reach;
        // putting the hub on the other edge moves the band back towards it
        let { pivot, safeOffset, center } = (() => {
            const a = build(this.rng() < 0.5 ? 'top' : 'bottom');
            if (a.miss <= 0) return a;
            const b = build(a.pivot === 'top' ? 'bottom' : 'top');
            return b.miss < a.miss ? b : a;
        })();
        this._emit({
            type: 'sweeper', center, gap, pivot,
            len: gap * 0.45,
            omega: this.rand(0.035, 0.05) * this.sign(),
            phase: this.rand(0, Math.PI * 2)
        }, PIPE_WIDTH, center + safeOffset);
        this.cursor += this.spacing + 30;
    }

    crusher() {
        // At its narrowest the crusher is only a little tighter than a pylon
        // gap; it's thin enough to cross before the walls close much further
        const gapMax = this.gap + 80;
        const gapMin = Math.max(MIN_GAP, this.gap - 20);
        const center = this._place(this.y + this.rand(-60, 60), gapMax / 2);
        this._emit({
            type: 'crusher', center, gapMax, gapMin,
            omega: (Math.PI * 2) / this.rand(140, 180),
            phase: this.rand(0, Math.PI * 2)
        }, 80, center);
        this.cursor += this.spacing + 40;
    }

    flipZone(pylons = 2) {
        const zoneStart = this.cursor;
        const width = pylons * this.spacing + 120;
        this._emit({ type: 'flip' }, width, this.y);
        this.cursor += 130; // let the ship feel the flip before the first pylon
        for (let i = 0; i < pylons; i++) {
            this.pylon(this.y + this.rand(-110, 110), { gap: this.gap + 15 });
        }
        // Next element starts clear of the field
        this.cursor = Math.max(this.cursor, zoneStart + width + 140);
    }

    portal() {
        const half = 70;
        const y1 = this._place(this.y + this.rand(-70, 70), half + 10);
        const lo = MARGIN + half, hi = VIEW_H - MARGIN - half;
        const y2 = y1 < VIEW_H / 2
            ? this.rand(Math.min(hi, y1 + 220), hi)
            : this.rand(lo, Math.max(lo, y1 - 220));
        this.y = y1; // entry must be reachable; exit becomes the new anchor
        this._emit({ type: 'portal', y1, y2, half }, 36, y2);
        this.cursor += this.spacing + 60;
    }
}

/** Hand-made patterns. `this` is the generator. */
const PATTERNS = {
    single() {
        this.pylon(this.y + this.rand(-150, 150));
    },

    stairs() {
        const dir = this.sign();
        const step = this.rand(55, 95);
        for (let i = 0; i < 3; i++) this.pylon(this.y + dir * step);
    },

    zigzag() {
        let dir = this.sign();
        const amp = this.rand(90, 140);
        for (let i = 0; i < 4; i++) {
            this.pylon(this.y + dir * amp, { step: this.spacing * 0.9 });
            dir = -dir;
        }
    },

    mover() {
        this.mover();
        if (this.rng() < 0.5) this.mover();
    },

    laser() {
        this.laser();
        if (this.rng() < 0.4) this.laser();
    },

    sweeper() {
        this.sweeper();
        if (this.rng() < 0.4) this.sweeper();
    },

    crusher() {
        this.crusher();
        if (this.rng() < 0.5) this.crusher();
    },

    tunnel() {
        // A tight corridor that snakes; per-column drift stays within reach
        const n = 5;
        const amp = this.rand(40, 80);
        const phase = this.rand(0, Math.PI * 2);
        const base = this.y;
        for (let i = 0; i < n; i++) {
            this.pylon(base + Math.sin(phase + i * 0.9) * amp, {
                gap: this.gap + 25, width: 56, step: i === n - 1 ? this.spacing : 112
            });
        }
    },

    flip() {
        this.flipZone(2);
    },

    portal() {
        this.portal();
        this.pylon(this.y + this.rand(-60, 60));
    },

    gauntlet() {
        this.laser();
        this.sweeper();
        this.crusher();
    }
};

export const PATTERN_NAMES = Object.keys(PATTERNS);
