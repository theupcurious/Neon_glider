/**
 * LeaderboardManager - Online leaderboard using Firebase Realtime Database
 * 
 * Setup: Create a Firebase project and add your config below
 * https://console.firebase.google.com/
 */

// Firebase configuration - Replace with your own!
const FIREBASE_CONFIG = {
    // TODO: Add your Firebase config here
    // databaseURL: 'https://your-project.firebaseio.com',
    apiKey: '',
    projectId: ''
};

const LOCAL_STORAGE_KEY = 'neonGlideLeaderboard';
const MAX_ENTRIES = 10;

export class LeaderboardManager {
    constructor() {
        this.entries = [];
        this.playerName = '';
        this.isOnline = false;
        this.isLoading = false;
        this.lastFetch = 0;
        this.cacheTimeout = 60000; // 1 minute cache

        this._loadLocal();
        this._loadPlayerName();
    }

    /**
     * Load local leaderboard cache
     * @private
     */
    _loadLocal() {
        try {
            const stored = localStorage.getItem(LOCAL_STORAGE_KEY);
            if (stored) {
                const data = JSON.parse(stored);
                this.entries = data.entries || [];
                this.lastFetch = data.lastFetch || 0;
            }
        } catch (e) {
            console.warn('Failed to load leaderboard cache:', e);
        }
    }

    /**
     * Save leaderboard cache locally
     * @private
     */
    _saveLocal() {
        try {
            localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify({
                entries: this.entries,
                lastFetch: this.lastFetch
            }));
        } catch (e) {
            console.warn('Failed to save leaderboard cache:', e);
        }
    }

    /**
     * Load saved player name
     * @private
     */
    _loadPlayerName() {
        try {
            this.playerName = localStorage.getItem('neonGlidePlayerName') || '';
        } catch (e) {
            this.playerName = '';
        }
    }

    /**
     * Save player name
     * @param {string} name
     */
    setPlayerName(name) {
        this.playerName = name.trim().substring(0, 20); // Max 20 chars
        try {
            localStorage.setItem('neonGlidePlayerName', this.playerName);
        } catch (e) {
            console.warn('Failed to save player name:', e);
        }
    }

    /**
     * Get player name
     * @returns {string}
     */
    getPlayerName() {
        return this.playerName;
    }

    /**
     * Check if Firebase is configured
     * @returns {boolean}
     */
    isConfigured() {
        return !!FIREBASE_CONFIG.apiKey && !!FIREBASE_CONFIG.projectId;
    }

    /**
     * Fetch leaderboard from server
     * @returns {Promise<Array>}
     */
    async fetchLeaderboard() {
        // Check cache first
        if (Date.now() - this.lastFetch < this.cacheTimeout && this.entries.length > 0) {
            return this.entries;
        }

        if (!this.isConfigured()) {
            // Return local-only leaderboard
            return this.entries;
        }

        this.isLoading = true;

        try {
            const url = `https://${FIREBASE_CONFIG.projectId}-default-rtdb.firebaseio.com/leaderboard.json?orderBy="score"&limitToLast=${MAX_ENTRIES}`;

            const response = await fetch(url);
            if (!response.ok) throw new Error('Network error');

            const data = await response.json();

            if (data) {
                // Convert Firebase object to array and sort
                this.entries = Object.values(data)
                    .sort((a, b) => b.score - a.score)
                    .slice(0, MAX_ENTRIES);

                this.lastFetch = Date.now();
                this.isOnline = true;
                this._saveLocal();
            }
        } catch (e) {
            console.warn('Failed to fetch leaderboard:', e);
            this.isOnline = false;
        }

        this.isLoading = false;
        return this.entries;
    }

    /**
     * Submit a score to the leaderboard
     * @param {number} score
     * @param {number} level - Level reached
     * @returns {Promise<Object>}
     */
    async submitScore(score, level = 1) {
        if (!this.playerName) {
            return { success: false, error: 'No player name set' };
        }

        const entry = {
            name: this.playerName,
            score: score,
            level: level,
            timestamp: Date.now()
        };

        // Add to local entries
        this.entries.push(entry);
        this.entries.sort((a, b) => b.score - a.score);
        this.entries = this.entries.slice(0, MAX_ENTRIES);
        this._saveLocal();

        if (!this.isConfigured()) {
            return { success: true, position: this._getPosition(score), isLocal: true };
        }

        try {
            const url = `https://${FIREBASE_CONFIG.projectId}-default-rtdb.firebaseio.com/leaderboard.json`;

            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(entry)
            });

            if (!response.ok) throw new Error('Submit failed');

            // Refresh leaderboard
            await this.fetchLeaderboard();

            return {
                success: true,
                position: this._getPosition(score),
                isOnline: true
            };
        } catch (e) {
            console.warn('Failed to submit score:', e);
            return {
                success: true,
                position: this._getPosition(score),
                isLocal: true,
                error: 'Saved locally only'
            };
        }
    }

    /**
     * Get position of a score in the leaderboard
     * @private
     */
    _getPosition(score) {
        const position = this.entries.findIndex(e => e.score <= score);
        return position === -1 ? this.entries.length + 1 : position + 1;
    }

    /**
     * Check if score qualifies for leaderboard
     * @param {number} score
     * @returns {boolean}
     */
    qualifiesForLeaderboard(score) {
        if (this.entries.length < MAX_ENTRIES) return true;
        const lowestScore = this.entries[this.entries.length - 1]?.score || 0;
        return score > lowestScore;
    }

    /**
     * Get formatted leaderboard entries
     * @returns {Array}
     */
    getEntries() {
        return this.entries.map((entry, index) => ({
            rank: index + 1,
            name: entry.name,
            score: entry.score,
            level: entry.level || 1,
            isPlayer: entry.name === this.playerName
        }));
    }

    /**
     * Get leaderboard status
     * @returns {Object}
     */
    getStatus() {
        return {
            isOnline: this.isOnline,
            isLoading: this.isLoading,
            isConfigured: this.isConfigured(),
            entryCount: this.entries.length,
            hasPlayerName: !!this.playerName
        };
    }
}
