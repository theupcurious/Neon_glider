/**
 * LeaderboardManager - Top-10 leaderboard, local by default with an
 * optional Firebase Realtime Database backend.
 *
 * Setup: create a Firebase project and fill in FIREBASE_CONFIG below.
 * Note: an unauthenticated Realtime Database accepts writes from anyone;
 * add security rules (or a function that validates scores) before going live.
 */

const FIREBASE_CONFIG = {
    apiKey: '',
    projectId: ''
};

const LOCAL_STORAGE_KEY = 'neonGlideLeaderboard';
const NAME_KEY = 'neonGlidePlayerName';
const MAX_ENTRIES = 10;
const MAX_NAME = 16;

export class LeaderboardManager {
    constructor() {
        this.entries = [];
        this.playerName = '';
        this.isOnline = false;
        this.lastFetch = 0;
        this.cacheTimeout = 60000;
        this._loadLocal();
        try {
            this.playerName = localStorage.getItem(NAME_KEY) || '';
        } catch {
            this.playerName = '';
        }
    }

    _loadLocal() {
        try {
            const data = JSON.parse(localStorage.getItem(LOCAL_STORAGE_KEY) || 'null');
            if (data) {
                this.entries = (data.entries || []).filter(e => e && typeof e.score === 'number');
                this.lastFetch = data.lastFetch || 0;
            }
        } catch (e) {
            console.warn('Failed to load leaderboard cache:', e);
        }
    }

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

    setPlayerName(name) {
        this.playerName = String(name).replace(/\s+/g, ' ').trim().toUpperCase().slice(0, MAX_NAME);
        try {
            localStorage.setItem(NAME_KEY, this.playerName);
        } catch (e) {
            console.warn('Failed to save player name:', e);
        }
        return this.playerName;
    }

    getPlayerName() {
        return this.playerName;
    }

    isConfigured() {
        return !!FIREBASE_CONFIG.apiKey && !!FIREBASE_CONFIG.projectId;
    }

    async fetchLeaderboard() {
        const fresh = Date.now() - this.lastFetch < this.cacheTimeout;
        if (this.isConfigured() && !fresh) {
            try {
                const url = `https://${FIREBASE_CONFIG.projectId}-default-rtdb.firebaseio.com/leaderboard.json?orderBy="score"&limitToLast=${MAX_ENTRIES}`;
                const response = await fetch(url);
                if (!response.ok) throw new Error('Network error');
                const data = await response.json();
                if (data) {
                    this.entries = Object.values(data)
                        .filter(e => e && typeof e.score === 'number')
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
        }
        return this.getEntries();
    }

    /** Scores of 0 never qualify */
    qualifies(score) {
        if (score <= 0) return false;
        if (this.entries.length < MAX_ENTRIES) return true;
        return score > (this.entries[this.entries.length - 1]?.score || 0);
    }

    async submitScore(score, level = 1) {
        if (!this.playerName) return { success: false, error: 'No player name set' };

        const entry = { name: this.playerName, score, level, timestamp: Date.now() };
        this.entries.push(entry);
        this.entries.sort((a, b) => b.score - a.score);
        this.entries = this.entries.slice(0, MAX_ENTRIES);
        this._saveLocal();

        const position = this.entries.indexOf(entry) + 1;

        if (!this.isConfigured()) return { success: true, position, isLocal: true };

        try {
            const url = `https://${FIREBASE_CONFIG.projectId}-default-rtdb.firebaseio.com/leaderboard.json`;
            const response = await fetch(url, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(entry)
            });
            if (!response.ok) throw new Error('Submit failed');
            this.lastFetch = 0;
            await this.fetchLeaderboard();
            return { success: true, position, isOnline: true };
        } catch (e) {
            console.warn('Failed to submit score:', e);
            return { success: true, position, isLocal: true, error: 'Saved locally only' };
        }
    }

    getEntries() {
        return this.entries.map((entry, index) => ({
            rank: index + 1,
            name: String(entry.name || 'PILOT'),
            score: entry.score,
            level: entry.level || 1,
            isPlayer: !!this.playerName && entry.name === this.playerName
        }));
    }
}
