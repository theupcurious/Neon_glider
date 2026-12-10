/**
 * AudioManager - Background music plus synthesized sound effects.
 *
 * Music and effects have independent volumes, and mute silences both, so
 * muting works even if the music file fails to load.
 */

export class AudioManager {
    constructor(settings) {
        this.settings = settings;
        this.ctx = null;
        this.sfxGain = null;
        this.ducked = false;
        this.unlocked = false;

        this.bgm = new Audio('audio/bgm.ogg');
        this.bgm.loop = true;
        this.bgm.preload = 'auto';
        this.bgmFailed = false;
        this.bgm.addEventListener('error', () => { this.bgmFailed = true; });

        settings.onChange(() => this._apply());
    }

    /** Must run inside a user gesture (browsers block audio before one) */
    unlock() {
        if (!this.ctx) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return;
            this.ctx = new Ctx();
            this.sfxGain = this.ctx.createGain();
            this.sfxGain.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended') this.ctx.resume();
        this.unlocked = true;
        this._apply();
    }

    _apply() {
        const muted = this.settings.get('muted');
        const music = this.settings.get('music');
        const sfx = this.settings.get('sfx');

        if (this.sfxGain) this.sfxGain.gain.value = muted ? 0 : sfx;

        this.bgm.volume = Math.max(0, Math.min(1, music * (this.ducked ? 0.35 : 1)));
        const wantMusic = this.unlocked && !muted && music > 0 && !this.bgmFailed;
        if (wantMusic && this.bgm.paused) {
            this.bgm.play().catch(() => {});
        } else if (!wantMusic && !this.bgm.paused) {
            this.bgm.pause();
        }
    }

    /** Lower the music while paused or in menus overlaying a run */
    duck(on) {
        this.ducked = on;
        this._apply();
    }

    get _ready() {
        return this.ctx && !this.settings.get('muted');
    }

    _tone(freq, dur, { type = 'sine', vol = 0.3, at = 0, slideTo = null } = {}) {
        const t0 = this.ctx.currentTime + at;
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t0);
        if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur * 0.7);
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.linearRampToValueAtTime(vol, t0 + 0.01);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
        osc.connect(g);
        g.connect(this.sfxGain);
        osc.start(t0);
        osc.stop(t0 + dur + 0.02);
    }

    playJump() {
        if (!this._ready) return;
        this._tone(200, 0.15, { vol: 0.18, slideTo: 420 });
    }

    /** Ding that climbs in pitch while a combo is running */
    playScore(combo = 0) {
        if (!this._ready) return;
        const lift = Math.pow(2, Math.min(combo, 7) / 12);
        this._tone(880 * lift, 0.1, { vol: 0.12 });
        this._tone(1100 * lift, 0.15, { vol: 0.09, at: 0.05 });
    }

    playNearMiss(multiplier = 1) {
        if (!this._ready) return;
        this._tone(500 + multiplier * 120, 0.12, { type: 'square', vol: 0.07, slideTo: 900 + multiplier * 160 });
    }

    playCollision() {
        if (!this._ready) return;
        const len = Math.floor(this.ctx.sampleRate * 0.45);
        const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < len; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (len * 0.15));
        }
        const src = this.ctx.createBufferSource();
        src.buffer = buffer;
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1400, this.ctx.currentTime);
        filter.frequency.exponentialRampToValueAtTime(80, this.ctx.currentTime + 0.45);
        const g = this.ctx.createGain();
        g.gain.value = 0.5;
        src.connect(filter);
        filter.connect(g);
        g.connect(this.sfxGain);
        src.start();
        this._tone(140, 0.4, { type: 'sawtooth', vol: 0.12, slideTo: 40 });
    }

    playLevelUp() {
        if (!this._ready) return;
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) =>
            this._tone(f, 0.3, { type: 'triangle', vol: 0.16, at: i * 0.09 }));
    }

    playHighScore() {
        if (!this._ready) return;
        [392, 523.25, 659.25, 783.99, 1046.5, 1318.51].forEach((f, i) =>
            this._tone(f, 0.4, { vol: 0.18, at: i * 0.08 }));
    }

    playPortal() {
        if (!this._ready) return;
        this._tone(300, 0.25, { type: 'triangle', vol: 0.14, slideTo: 1400 });
        this._tone(1400, 0.2, { vol: 0.08, at: 0.12, slideTo: 700 });
    }

    playUnlock() {
        if (!this._ready) return;
        [659.25, 987.77, 1318.51].forEach((f, i) =>
            this._tone(f, 0.35, { type: 'triangle', vol: 0.16, at: i * 0.11 }));
    }
}
