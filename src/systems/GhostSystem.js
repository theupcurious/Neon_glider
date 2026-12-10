/**
 * GhostSystem - Records your best Daily run and replays it alongside you.
 *
 * Only used on the Daily course: there the pylons are identical every
 * attempt, so the ghost shows exactly where your best line went.
 * Recorded per fixed tick, so it stays in sync on any refresh rate.
 */

import { PLAYER_X } from '../config/GameConfig.js';

const STORAGE_KEY = 'neonGlideGhostRun';
const SAMPLE_EVERY = 2;          // ticks between samples
const MAX_SAMPLES = 9000;        // ~5 minutes

export class GhostSystem {
    constructor() {
        this.dateKey = null;
        this.bestScore = 0;
        this.samples = [];       // flat [y, r, y, r, ...]
        this.recording = [];
        this.isRecording = false;
        this.isPlaying = false;
        this.tick = 0;
        this.fade = 0;
    }

    /** Load the stored ghost for a given Daily date */
    load(dateKey) {
        this.dateKey = dateKey;
        this.samples = [];
        this.bestScore = 0;
        try {
            const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
            if (data && data.dateKey === dateKey && Array.isArray(data.samples)) {
                this.samples = data.samples;
                this.bestScore = data.score || 0;
            }
        } catch (e) {
            console.warn('Failed to load ghost data:', e);
        }
    }

    hasGhost() {
        return this.samples.length > 0;
    }

    start() {
        this.recording = [];
        this.isRecording = true;
        this.tick = 0;
        this.isPlaying = this.hasGhost();
        this.fade = 1;
    }

    /** One fixed tick while the player is alive */
    record(y, rotation) {
        if (!this.isRecording) return;
        if (this.tick % SAMPLE_EVERY === 0 && this.recording.length < MAX_SAMPLES * 2) {
            this.recording.push(Math.round(y * 10) / 10, Math.round(rotation * 100) / 100);
        }
    }

    /** Advance playback one tick */
    update() {
        this.tick++;
        if (this.isPlaying && this.tick / SAMPLE_EVERY >= this.samples.length / 2 - 1) {
            // Ghost reached the point where the best run ended: fade it out
            this.fade -= 0.04;
            if (this.fade <= 0) this.isPlaying = false;
        }
    }

    /** Stop recording; keep the run if it beats the stored ghost */
    stop(score) {
        this.isRecording = false;
        this.isPlaying = false;
        if (score > this.bestScore && this.recording.length) {
            this.bestScore = score;
            this.samples = this.recording;
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify({
                    dateKey: this.dateKey,
                    score,
                    samples: this.samples
                }));
            } catch (e) {
                console.warn('Failed to save ghost data:', e);
            }
        }
        this.recording = [];
    }

    cancel() {
        this.isRecording = false;
        this.isPlaying = false;
        this.recording = [];
    }

    draw(ctx, alpha) {
        if (!this.isPlaying || this.samples.length < 4) return;

        // record() runs before update() each tick, so sample k is tick 2k
        const f = Math.max(0, this.tick - 2 + alpha) / SAMPLE_EVERY;
        const last = this.samples.length / 2 - 1;
        const i = Math.min(Math.floor(f), last);
        const j = Math.min(i + 1, last);
        const t = Math.min(1, f - i);
        const y = this.samples[i * 2] + (this.samples[j * 2] - this.samples[i * 2]) * t;
        const r = this.samples[i * 2 + 1] + (this.samples[j * 2 + 1] - this.samples[i * 2 + 1]) * t;

        ctx.save();
        ctx.globalAlpha = 0.45 * Math.max(0, this.fade);
        ctx.translate(PLAYER_X, y);
        ctx.rotate(r);
        ctx.strokeStyle = '#e2e8f0';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        ctx.moveTo(20, 0);
        ctx.lineTo(-10, 8);
        ctx.lineTo(-15, 15);
        ctx.lineTo(-15, 5);
        ctx.lineTo(-20, 0);
        ctx.lineTo(-15, -5);
        ctx.lineTo(-15, -15);
        ctx.lineTo(-10, -8);
        ctx.closePath();
        ctx.stroke();
        ctx.restore();
    }
}
