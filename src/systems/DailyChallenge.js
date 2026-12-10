/**
 * DailyChallenge - One seeded course per UTC day, identical for everyone.
 *
 * Determinism comes from three things together: the UTC date seed, the
 * fixed 60 Hz simulation, and pylons spawning in fixed logical coordinates.
 */

const STORAGE_KEY = 'neonGlideDailyChallenge';
export const DAILY_COMPLETE_SCORE = 10;

function utcDateKey(d = new Date()) {
    return d.toISOString().slice(0, 10); // YYYY-MM-DD in UTC
}

function hashString(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

function mulberry32(seed) {
    return () => {
        let t = (seed += 0x6D2B79F5);
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
}

export class DailyChallenge {
    constructor() {
        this._roll();
    }

    /** Recompute today's key (handles a tab left open past midnight UTC) */
    _roll() {
        const key = utcDateKey();
        if (key === this.dateKey) return;
        this.dateKey = key;
        this.seed = hashString(`neonglider:${key}`);
        this.best = 0;
        this.attempts = 0;
        this.completed = false;
        this._load();
    }

    _load() {
        try {
            const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
            if (data && data.dateKey === this.dateKey) {
                this.best = data.best || 0;
                this.attempts = data.attempts || 0;
                this.completed = !!data.completed;
            }
        } catch (e) {
            console.warn('Failed to load daily challenge data:', e);
        }
    }

    _save() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                dateKey: this.dateKey,
                best: this.best,
                attempts: this.attempts,
                completed: this.completed
            }));
        } catch (e) {
            console.warn('Failed to save daily challenge data:', e);
        }
    }

    /** Fresh seeded generator for a new attempt */
    start() {
        this._roll();
        this.attempts++;
        this._save();
        return mulberry32(this.seed);
    }

    end(score) {
        const isNewBest = score > this.best;
        if (isNewBest) this.best = score;

        const wasCompleted = this.completed;
        if (score >= DAILY_COMPLETE_SCORE) this.completed = true;
        this._save();

        return {
            score,
            best: this.best,
            isNewBest,
            justCompleted: !wasCompleted && this.completed
        };
    }

    getInfo() {
        this._roll();
        const now = new Date();
        const nextMidnight = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1);
        const hoursLeft = Math.max(1, Math.ceil((nextMidnight - now.getTime()) / 3600000));
        const label = new Date(`${this.dateKey}T12:00:00Z`).toLocaleDateString('en-US', {
            weekday: 'short', month: 'short', day: 'numeric', timeZone: 'UTC'
        });
        return {
            dateKey: this.dateKey,
            label,
            best: this.best,
            attempts: this.attempts,
            completed: this.completed,
            hoursLeft
        };
    }
}
