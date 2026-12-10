/**
 * Small colour helpers for blending level palettes.
 */

export function hexToRgb(hex) {
    let h = hex.replace('#', '');
    if (h.length === 3) h = h.split('').map(c => c + c).join('');
    const n = parseInt(h, 16);
    return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
}

export function rgbToCss({ r, g, b }, a = 1) {
    return a === 1
        ? `rgb(${r | 0}, ${g | 0}, ${b | 0})`
        : `rgba(${r | 0}, ${g | 0}, ${b | 0}, ${a})`;
}

export function lerpRgb(a, b, t) {
    return {
        r: a.r + (b.r - a.r) * t,
        g: a.g + (b.g - a.g) * t,
        b: a.b + (b.b - a.b) * t
    };
}

/**
 * Eases a set of named colours from one palette to the next over a fixed
 * number of ticks, so sector changes fade instead of snapping.
 */
export class PaletteFade {
    constructor(palette, durationTicks = 60) {
        this.duration = durationTicks;
        this.from = this._toRgb(palette);
        this.to = this.from;
        this.t = 1;
        this.current = { ...this.from };
    }

    _toRgb(palette) {
        const out = {};
        for (const [k, v] of Object.entries(palette)) out[k] = hexToRgb(v);
        return out;
    }

    set(palette, instant = false) {
        this.from = { ...this.current };
        this.to = this._toRgb(palette);
        this.t = instant ? 1 : 0;
        if (instant) this.current = { ...this.to };
    }

    tick() {
        if (this.t >= 1) return;
        this.t = Math.min(1, this.t + 1 / this.duration);
        const e = this.t * this.t * (3 - 2 * this.t); // smoothstep
        for (const k of Object.keys(this.to)) {
            this.current[k] = lerpRgb(this.from[k] || this.to[k], this.to[k], e);
        }
    }

    css(key, alpha = 1) {
        return rgbToCss(this.current[key], alpha);
    }
}

export function escapeHtml(str) {
    return String(str).replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}
