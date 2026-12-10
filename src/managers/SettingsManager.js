/**
 * SettingsManager - Persistent player preferences.
 */

const STORAGE_KEY = 'neonGlideSettings';

const DEFAULTS = {
    music: 0.4,
    sfx: 0.6,
    muted: false,
    shake: true
};

export class SettingsManager {
    constructor() {
        this.values = { ...DEFAULTS };
        this.listeners = new Set();
        try {
            const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
            if (stored) this.values = { ...DEFAULTS, ...stored };
        } catch (e) {
            console.warn('Failed to load settings:', e);
        }
    }

    get(key) {
        return this.values[key];
    }

    set(key, value) {
        this.values[key] = value;
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify(this.values));
        } catch (e) {
            console.warn('Failed to save settings:', e);
        }
        this.listeners.forEach(fn => fn(key, value, this.values));
    }

    onChange(fn) {
        this.listeners.add(fn);
    }
}
