/**
 * AudioManager - Background music and synthesized sound effects
 * Uses Web Audio API for procedural sound generation
 */

export class AudioManager {
    constructor() {
        // Background music — local file, silently skipped if absent
        this.bgm = new Audio('audio/bgm.ogg');
        this.bgm.loop = true;
        this.bgm.volume = 0.4;
        this.bgm.addEventListener('error', () => {
            // BGM unavailable — SFX still works via Web Audio API
            this.bgmUnavailable = true;
        });

        // Web Audio API context (created on first interaction)
        this.audioContext = null;
        this.masterGain = null;
        this.sfxGain = null;
        this.musicGain = null;

        this.isMuted = false;
        this.hasInteracted = false;
        this.sfxVolume = 0.5;
        this.musicVolume = 0.4;

        // Reduced motion preference
        this.reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

        this.toggleBtn = document.getElementById('audioToggle');
        if (this.toggleBtn) {
            this.toggleBtn.classList.add('paused');
            this.toggleBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.toggle();
            });
        }
    }

    /**
     * Initialize Web Audio API context
     * @private
     */
    _initAudioContext() {
        if (this.audioContext) return;

        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();

        // Create gain nodes
        this.masterGain = this.audioContext.createGain();
        this.masterGain.connect(this.audioContext.destination);

        this.sfxGain = this.audioContext.createGain();
        this.sfxGain.gain.value = this.sfxVolume;
        this.sfxGain.connect(this.masterGain);

        this.musicGain = this.audioContext.createGain();
        this.musicGain.gain.value = this.musicVolume;
        this.musicGain.connect(this.masterGain);
    }

    /**
     * Play a synthesized tone
     * @private
     */
    _playTone(frequency, duration, type = 'sine', volume = 0.3, fadeOut = true) {
        if (!this.audioContext || this.isMuted) return;

        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.type = type;
        oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime);

        gainNode.gain.setValueAtTime(volume * this.sfxVolume, this.audioContext.currentTime);
        if (fadeOut) {
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration);
        }

        oscillator.connect(gainNode);
        gainNode.connect(this.sfxGain);

        oscillator.start();
        oscillator.stop(this.audioContext.currentTime + duration);
    }

    /**
     * Play jump/thrust sound - rising tone
     */
    playJump() {
        if (!this.audioContext || this.isMuted) return;

        const osc = this.audioContext.createOscillator();
        const gain = this.audioContext.createGain();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(200, this.audioContext.currentTime);
        osc.frequency.exponentialRampToValueAtTime(400, this.audioContext.currentTime + 0.1);

        gain.gain.setValueAtTime(0.2 * this.sfxVolume, this.audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.15);

        osc.connect(gain);
        gain.connect(this.sfxGain);

        osc.start();
        osc.stop(this.audioContext.currentTime + 0.15);
    }

    /**
     * Play score sound - pleasant ding
     */
    playScore() {
        if (!this.audioContext || this.isMuted) return;

        // Two-tone ding
        this._playTone(880, 0.1, 'sine', 0.15);
        setTimeout(() => {
            this._playTone(1100, 0.15, 'sine', 0.1);
        }, 50);
    }

    /**
     * Play collision/explosion sound
     */
    playCollision() {
        if (!this.audioContext || this.isMuted) return;

        // Noise burst for explosion
        const bufferSize = this.audioContext.sampleRate * 0.3;
        const buffer = this.audioContext.createBuffer(1, bufferSize, this.audioContext.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.1));
        }

        const noise = this.audioContext.createBufferSource();
        noise.buffer = buffer;

        const filter = this.audioContext.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(1000, this.audioContext.currentTime);
        filter.frequency.exponentialRampToValueAtTime(100, this.audioContext.currentTime + 0.3);

        const gain = this.audioContext.createGain();
        gain.gain.setValueAtTime(0.4 * this.sfxVolume, this.audioContext.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 0.3);

        noise.connect(filter);
        filter.connect(gain);
        gain.connect(this.sfxGain);

        noise.start();
    }

    /**
     * Play level up fanfare
     */
    playLevelUp() {
        if (!this.audioContext || this.isMuted) return;

        const notes = [523.25, 659.25, 783.99, 1046.50]; // C5, E5, G5, C6
        const baseTime = this.audioContext.currentTime;

        notes.forEach((freq, i) => {
            const osc = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();

            osc.type = 'triangle';
            osc.frequency.setValueAtTime(freq, baseTime + i * 0.1);

            gain.gain.setValueAtTime(0, baseTime + i * 0.1);
            gain.gain.linearRampToValueAtTime(0.2 * this.sfxVolume, baseTime + i * 0.1 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.01, baseTime + i * 0.1 + 0.3);

            osc.connect(gain);
            gain.connect(this.sfxGain);

            osc.start(baseTime + i * 0.1);
            osc.stop(baseTime + i * 0.1 + 0.3);
        });
    }

    /**
     * Play high score celebration sound
     */
    playHighScore() {
        if (!this.audioContext || this.isMuted) return;

        // Triumphant arpeggio
        const notes = [392, 523.25, 659.25, 783.99, 1046.50, 1318.51]; // G4 to E6
        const baseTime = this.audioContext.currentTime;

        notes.forEach((freq, i) => {
            const osc = this.audioContext.createOscillator();
            const gain = this.audioContext.createGain();

            osc.type = 'sine';
            osc.frequency.setValueAtTime(freq, baseTime + i * 0.08);

            gain.gain.setValueAtTime(0, baseTime + i * 0.08);
            gain.gain.linearRampToValueAtTime(0.25 * this.sfxVolume, baseTime + i * 0.08 + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.01, baseTime + i * 0.08 + 0.4);

            osc.connect(gain);
            gain.connect(this.sfxGain);

            osc.start(baseTime + i * 0.08);
            osc.stop(baseTime + i * 0.08 + 0.4);
        });
    }

    /**
     * Play near-miss/combo sound
     */
    playCombo(multiplier = 1) {
        if (!this.audioContext || this.isMuted) return;

        // Higher pitch for higher combos
        const baseFreq = 600 + (multiplier * 100);
        this._playTone(baseFreq, 0.08, 'square', 0.1);
    }

    /**
     * Toggle audio playback
     * @param {boolean} forcePlay - Force play audio
     */
    toggle(forcePlay = false) {
        if (this.bgmUnavailable) return;

        if (forcePlay && !this.isMuted) {
            this.bgm.play().catch(() => {});
            if (this.toggleBtn) {
                this.toggleBtn.classList.remove('paused');
            }
            return;
        }

        if (this.bgm.paused) {
            this.bgm.play().catch(() => {});
            if (this.toggleBtn) {
                this.toggleBtn.classList.remove('paused');
            }
            this.isMuted = false;
        } else {
            this.bgm.pause();
            if (this.toggleBtn) {
                this.toggleBtn.classList.add('paused');
            }
            this.isMuted = true;
        }
    }

    /**
     * Handle first user interaction for audio playback
     */
    handleFirstInteraction() {
        if (!this.hasInteracted) {
            this.hasInteracted = true;
            this._initAudioContext();
            this.toggle(true);
        }
    }

    /**
     * Set SFX volume
     * @param {number} volume - Volume level (0-1)
     */
    setSfxVolume(volume) {
        this.sfxVolume = Math.max(0, Math.min(1, volume));
        if (this.sfxGain) {
            this.sfxGain.gain.value = this.sfxVolume;
        }
    }

    /**
     * Set music volume
     * @param {number} volume - Volume level (0-1)
     */
    setMusicVolume(volume) {
        this.musicVolume = Math.max(0, Math.min(1, volume));
        this.bgm.volume = this.musicVolume;
        if (this.musicGain) {
            this.musicGain.gain.value = this.musicVolume;
        }
    }

    /**
     * Check if audio is playing
     * @returns {boolean}
     */
    isPlaying() {
        return !this.bgm.paused;
    }
}
