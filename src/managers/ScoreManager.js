/**
 * ScoreManager - Score tracking and persistence
 */

const STORAGE_KEY = 'neonGlideHighScore';

export class ScoreManager {
    constructor() {
        this.score = 0;
        this.highScore = 0;
        try {
            this.highScore = parseInt(localStorage.getItem(STORAGE_KEY) || '0', 10) || 0;
        } catch {
            this.highScore = 0;
        }
    }

    reset() {
        this.score = 0;
    }

    addPoints(points = 1) {
        this.score += points;
        return this.score;
    }

    getScore() {
        return this.score;
    }

    getHighScore() {
        return this.highScore;
    }

    /** Update the stored best; returns true if this run beat it */
    checkHighScore() {
        if (this.score > this.highScore) {
            this.highScore = this.score;
            try {
                localStorage.setItem(STORAGE_KEY, String(this.highScore));
            } catch (e) {
                console.warn('Failed to save high score:', e);
            }
            return true;
        }
        return false;
    }
}
