/**
 * DailyChallenge - Date-based seeded random level generation
 */

const STORAGE_KEY = 'neonGlideDailyChallenge';

export class DailyChallenge {
    constructor() {
        this.seed = this._getTodaySeed();
        this.rng = this._createSeededRNG(this.seed);
        this.isActive = false;
        this.todaysBest = 0;
        this.completed = false;

        this._loadData();
    }

    /**
     * Get a numeric seed based on today's date
     * @private
     * @returns {number}
     */
    _getTodaySeed() {
        const today = new Date();
        const dateString = `${today.getFullYear()}-${today.getMonth() + 1}-${today.getDate()}`;

        // Simple hash function
        let hash = 0;
        for (let i = 0; i < dateString.length; i++) {
            const char = dateString.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        return Math.abs(hash);
    }

    /**
     * Create a seeded pseudo-random number generator
     * @private
     * @param {number} seed
     * @returns {Function}
     */
    _createSeededRNG(seed) {
        // Mulberry32 PRNG
        return () => {
            let t = seed += 0x6D2B79F5;
            t = Math.imul(t ^ t >>> 15, t | 1);
            t ^= t + Math.imul(t ^ t >>> 7, t | 61);
            return ((t ^ t >>> 14) >>> 0) / 4294967296;
        };
    }

    /**
     * Load saved daily challenge data
     * @private
     */
    _loadData() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                const data = JSON.parse(stored);

                // Check if data is from today
                if (data.seed === this.seed) {
                    this.todaysBest = data.todaysBest || 0;
                    this.completed = data.completed || false;
                }
                // Otherwise, it's a new day - reset
            }
        } catch (e) {
            console.warn('Failed to load daily challenge data:', e);
        }
    }

    /**
     * Save daily challenge data
     * @private
     */
    _saveData() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                seed: this.seed,
                todaysBest: this.todaysBest,
                completed: this.completed
            }));
        } catch (e) {
            console.warn('Failed to save daily challenge data:', e);
        }
    }

    /**
     * Start a daily challenge run
     */
    start() {
        this.isActive = true;
        // Reset RNG for consistent experience
        this.rng = this._createSeededRNG(this.seed);
    }

    /**
     * End the daily challenge run
     * @param {number} score - Final score
     * @returns {Object} Result data
     */
    end(score) {
        this.isActive = false;
        const isNewBest = score > this.todaysBest;

        if (isNewBest) {
            this.todaysBest = score;
        }

        // Mark as completed if scored at least 10
        if (score >= 10 && !this.completed) {
            this.completed = true;
        }

        this._saveData();

        return {
            score,
            todaysBest: this.todaysBest,
            isNewBest,
            justCompleted: score >= 10 && this.completed
        };
    }

    /**
     * Get a seeded random number (0-1)
     * @returns {number}
     */
    random() {
        return this.rng();
    }

    /**
     * Get a seeded random integer in range
     * @param {number} min - Minimum value (inclusive)
     * @param {number} max - Maximum value (inclusive)
     * @returns {number}
     */
    randomInt(min, max) {
        return Math.floor(this.random() * (max - min + 1)) + min;
    }

    /**
     * Get today's challenge info
     * @returns {Object}
     */
    getInfo() {
        const today = new Date();
        return {
            date: today.toLocaleDateString('en-US', {
                weekday: 'short',
                month: 'short',
                day: 'numeric'
            }),
            seed: this.seed,
            todaysBest: this.todaysBest,
            completed: this.completed,
            isActive: this.isActive
        };
    }

    /**
     * Check if today's challenge has been completed
     * @returns {boolean}
     */
    isCompleted() {
        return this.completed;
    }

    /**
     * Get a seeded pipe height for obstacle spawning
     * @param {number} minHeight - Minimum height
     * @param {number} maxHeight - Maximum height
     * @returns {number}
     */
    getSeededPipeHeight(minHeight, maxHeight) {
        return this.randomInt(minHeight, maxHeight);
    }
}
