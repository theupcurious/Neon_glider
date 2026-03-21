/**
 * GhostSystem - Record and replay player ghost runs
 */

const STORAGE_KEY = 'neonGlideGhostRun';
const RECORD_INTERVAL = 3; // Record every N frames
const MAX_FRAMES = 3000; // ~50 seconds at 60fps

export class GhostSystem {
    constructor() {
        this.recording = [];
        this.playback = [];
        this.frameIndex = 0;
        this.recordFrame = 0;
        this.isRecording = false;
        this.isPlaying = false;
        this.bestScore = 0;

        this._loadGhost();
    }

    /**
     * Load saved ghost run from localStorage
     * @private
     */
    _loadGhost() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                const data = JSON.parse(stored);
                this.playback = data.frames || [];
                this.bestScore = data.score || 0;
            }
        } catch (e) {
            console.warn('Failed to load ghost data:', e);
            this.playback = [];
        }
    }

    /**
     * Save ghost run to localStorage
     * @private
     */
    _saveGhost() {
        try {
            // Compress the recording slightly by reducing precision
            const compressed = this.recording.map(frame => ({
                x: Math.round(frame.x),
                y: Math.round(frame.y),
                r: Math.round(frame.rotation * 100) / 100
            }));

            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                frames: compressed,
                score: this.bestScore,
                timestamp: Date.now()
            }));
        } catch (e) {
            console.warn('Failed to save ghost data:', e);
        }
    }

    /**
     * Start recording a new ghost run
     */
    startRecording() {
        this.recording = [];
        this.recordFrame = 0;
        this.isRecording = true;
    }

    /**
     * Record a frame of player position
     * @param {number} x - Player X position
     * @param {number} y - Player Y position
     * @param {number} rotation - Player rotation
     */
    recordPosition(x, y, rotation) {
        if (!this.isRecording) return;

        this.recordFrame++;

        // Only record every N frames to save space
        if (this.recordFrame % RECORD_INTERVAL === 0 && this.recording.length < MAX_FRAMES) {
            this.recording.push({ x, y, rotation });
        }
    }

    /**
     * Stop recording and optionally save as new best
     * @param {number} score - Final score
     */
    stopRecording(score) {
        this.isRecording = false;

        // Save if this is a new best score
        if (score > this.bestScore) {
            this.bestScore = score;
            this._saveGhost();
            this.playback = [...this.recording];
        }

        this.recording = [];
    }

    /**
     * Start playing back the ghost
     */
    startPlayback() {
        if (this.playback.length === 0) return;

        this.frameIndex = 0;
        this.isPlaying = true;
    }

    /**
     * Stop ghost playback
     */
    stopPlayback() {
        this.isPlaying = false;
        this.frameIndex = 0;
    }

    /**
     * Get current ghost position for rendering
     * @returns {Object|null} Ghost position or null if not available
     */
    getGhostPosition() {
        if (!this.isPlaying || this.playback.length === 0) {
            return null;
        }

        // Advance frame index (accounting for recording interval)
        const playbackIndex = Math.floor(this.frameIndex / RECORD_INTERVAL);
        this.frameIndex++;

        if (playbackIndex >= this.playback.length) {
            // Ghost run ended
            this.isPlaying = false;
            return null;
        }

        return this.playback[playbackIndex];
    }

    /**
     * Draw the ghost ship
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     * @param {Object} position - Ghost position from getGhostPosition
     */
    draw(ctx, position) {
        if (!position) return;

        ctx.save();
        ctx.globalAlpha = 0.3;
        ctx.translate(position.x, position.y);
        ctx.rotate(position.r || position.rotation || 0);

        // Simple ghost ship outline
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);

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

        ctx.setLineDash([]);
        ctx.restore();
    }

    /**
     * Check if there's a ghost available to play
     * @returns {boolean}
     */
    hasGhost() {
        return this.playback.length > 0;
    }

    /**
     * Get ghost info
     * @returns {Object}
     */
    getInfo() {
        return {
            hasGhost: this.hasGhost(),
            bestScore: this.bestScore,
            frameCount: this.playback.length,
            isPlaying: this.isPlaying
        };
    }

    /**
     * Clear saved ghost
     */
    clear() {
        this.playback = [];
        this.bestScore = 0;
        localStorage.removeItem(STORAGE_KEY);
    }
}
