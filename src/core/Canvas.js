/**
 * Canvas - Fixed virtual playfield scaled to the window, with crisp
 * rendering on high-density screens.
 *
 * The playfield is VIEW_H logical units tall and between MIN_VIEW_W and
 * MAX_VIEW_W wide, so jumps and gaps are the same size on every screen.
 * Wide screens get a wider field (up to 21:9 fills the window); on tall
 * screens the scene continues into the bands above and below the rails.
 */

import { VIEW_H, MIN_VIEW_W, MAX_VIEW_W } from '../config/GameConfig.js';

export class Canvas {
    constructor(canvasId) {
        this.element = document.getElementById(canvasId);
        if (!this.element) {
            throw new Error(`Canvas element with id "${canvasId}" not found`);
        }

        this._ctx = this.element.getContext('2d', { alpha: false });
        this.viewH = VIEW_H;

        this._resizeHandler = this.resize.bind(this);
        window.addEventListener('resize', this._resizeHandler);
        this.resize();
    }

    get ctx() {
        return this._ctx;
    }

    /** Logical playfield width */
    get width() {
        return this.viewW;
    }

    /** Logical playfield height */
    get height() {
        return this.viewH;
    }

    resize() {
        this.dpr = Math.min(window.devicePixelRatio || 1, 2);
        this.cssW = window.innerWidth;
        this.cssH = window.innerHeight;

        this.element.width = Math.round(this.cssW * this.dpr);
        this.element.height = Math.round(this.cssH * this.dpr);

        this.scale = Math.min(this.cssH / VIEW_H, this.cssW / MIN_VIEW_W);
        this.viewW = Math.min(this.cssW / this.scale, MAX_VIEW_W);
        this.offsetX = (this.cssW - this.viewW * this.scale) / 2;
        this.offsetY = (this.cssH - VIEW_H * this.scale) / 2;

        // Let the DOM know where the playfield sits (HUD aligns to it)
        const root = document.documentElement.style;
        root.setProperty('--field-top', `${Math.max(0, this.offsetY)}px`);
        root.setProperty('--field-left', `${Math.max(0, this.offsetX)}px`);
        root.setProperty('--field-w', `${this.viewW * this.scale}px`);
        root.setProperty('--field-h', `${VIEW_H * this.scale}px`);
    }

    /** Draw in CSS pixels covering the whole window */
    screenSpace() {
        this._ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    }

    /** Draw in logical playfield units */
    worldSpace(shakeX = 0, shakeY = 0) {
        const s = this.dpr * this.scale;
        this._ctx.setTransform(
            s, 0, 0, s,
            this.dpr * (this.offsetX + shakeX * this.scale),
            this.dpr * (this.offsetY + shakeY * this.scale)
        );
    }

    destroy() {
        window.removeEventListener('resize', this._resizeHandler);
    }
}
