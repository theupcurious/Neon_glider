/**
 * ShipManager - Tracks unlock stats, reports newly unlocked ships and
 * handles selection.
 */

import { SHIP_DESIGNS, getShipById, isShipUnlocked } from '../config/ShipConfig.js';
import { LEVEL_CONFIG } from '../config/LevelConfig.js';

const STORAGE_KEY = 'neonGlideShipData';

export class ShipManager {
    constructor() {
        this.currentShipId = 'default';
        this.stats = { maxLevel: 1, highScore: 0, dailiesCompleted: 0 };
        this._load();
    }

    _load() {
        try {
            const data = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
            if (data) {
                this.currentShipId = data.currentShipId || 'default';
                this.stats = { ...this.stats, ...data.stats };
            }
        } catch (e) {
            console.warn('Failed to load ship data:', e);
        }
    }

    _save() {
        try {
            localStorage.setItem(STORAGE_KEY, JSON.stringify({
                currentShipId: this.currentShipId,
                stats: this.stats
            }));
        } catch (e) {
            console.warn('Failed to save ship data:', e);
        }
    }

    /**
     * Update stats and return any ships this update unlocked.
     * @param {{level?: number, score?: number, dailyCompleted?: boolean}} updates
     * @returns {Array} newly unlocked ship configs
     */
    updateStats(updates) {
        const before = { ...this.stats };
        if (updates.level !== undefined) this.stats.maxLevel = Math.max(this.stats.maxLevel, updates.level);
        if (updates.score !== undefined) this.stats.highScore = Math.max(this.stats.highScore, updates.score);
        if (updates.dailyCompleted) this.stats.dailiesCompleted++;
        this._save();

        return SHIP_DESIGNS.filter(s => !isShipUnlocked(s, before) && isShipUnlocked(s, this.stats));
    }

    /** Unlock progress for a ship, 0..1, plus a human-readable status */
    getProgress(ship) {
        const cond = ship.unlockCondition;
        if (!cond) return { value: 1, text: 'Standard issue' };
        switch (cond.type) {
            case 'level': {
                const reached = LEVEL_CONFIG[Math.max(0, this.stats.maxLevel - 1)]?.name || 'DRIFT';
                return { value: Math.min(1, this.stats.maxLevel / cond.value), text: `Best sector: ${reached}` };
            }
            case 'score':
                return {
                    value: Math.min(1, this.stats.highScore / cond.value),
                    text: `Best: ${this.stats.highScore} / ${cond.value}`
                };
            case 'daily':
                return {
                    value: Math.min(1, this.stats.dailiesCompleted / cond.value),
                    text: `Cleared: ${this.stats.dailiesCompleted} / ${cond.value}`
                };
            default:
                return { value: 0, text: '' };
        }
    }

    getAllShips() {
        return SHIP_DESIGNS.map(ship => ({
            ...ship,
            isUnlocked: isShipUnlocked(ship, this.stats),
            isSelected: ship.id === this.currentShipId,
            progress: this.getProgress(ship)
        }));
    }

    /** The locked ship closest to unlocking */
    getNextUnlock() {
        return this.getAllShips()
            .filter(s => !s.isUnlocked)
            .sort((a, b) => b.progress.value - a.progress.value)[0] || null;
    }

    getCurrentShip() {
        const ship = getShipById(this.currentShipId);
        if (!isShipUnlocked(ship, this.stats)) {
            this.currentShipId = 'default';
            this._save();
            return getShipById('default');
        }
        return ship;
    }

    selectShip(shipId) {
        const ship = getShipById(shipId);
        if (ship && isShipUnlocked(ship, this.stats)) {
            this.currentShipId = shipId;
            this._save();
            return true;
        }
        return false;
    }
}
