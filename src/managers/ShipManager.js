/**
 * ShipManager - Track unlocked ships and handle selection
 */

import { SHIP_DESIGNS, getShipById, isShipUnlocked } from '../config/ShipConfig.js';

const STORAGE_KEY = 'neonGlideShipData';

export class ShipManager {
    constructor() {
        this.currentShipId = 'default';
        this.stats = {
            maxLevel: 0,
            highScore: 0,
            dailiesCompleted: 0
        };

        this._loadData();
    }

    /**
     * Load saved ship data from localStorage
     * @private
     */
    _loadData() {
        try {
            const stored = localStorage.getItem(STORAGE_KEY);
            if (stored) {
                const data = JSON.parse(stored);
                this.currentShipId = data.currentShipId || 'default';
                this.stats = { ...this.stats, ...data.stats };
            }
        } catch (e) {
            console.warn('Failed to load ship data:', e);
        }
    }

    /**
     * Save ship data to localStorage
     * @private
     */
    _saveData() {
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
     * Update player stats (for unlock checking)
     * @param {Object} updates - Stats to update
     */
    updateStats(updates) {
        if (updates.level !== undefined && updates.level > this.stats.maxLevel) {
            this.stats.maxLevel = updates.level;
        }
        if (updates.score !== undefined && updates.score > this.stats.highScore) {
            this.stats.highScore = updates.score;
        }
        if (updates.dailyCompleted) {
            this.stats.dailiesCompleted++;
        }
        this._saveData();
    }

    /**
     * Get all ships with unlock status
     * @returns {Array} Ships with isUnlocked property
     */
    getAllShips() {
        return SHIP_DESIGNS.map(ship => ({
            ...ship,
            isUnlocked: isShipUnlocked(ship, this.stats),
            isSelected: ship.id === this.currentShipId
        }));
    }

    /**
     * Get unlocked ships only
     * @returns {Array}
     */
    getUnlockedShips() {
        return this.getAllShips().filter(ship => ship.isUnlocked);
    }

    /**
     * Get currently selected ship
     * @returns {Object}
     */
    getCurrentShip() {
        const ship = getShipById(this.currentShipId);
        // Fallback to default if current ship is no longer valid
        if (!isShipUnlocked(ship, this.stats)) {
            this.currentShipId = 'default';
            this._saveData();
            return getShipById('default');
        }
        return ship;
    }

    /**
     * Select a ship
     * @param {string} shipId - Ship ID to select
     * @returns {boolean} True if selection successful
     */
    selectShip(shipId) {
        const ship = getShipById(shipId);
        if (ship && isShipUnlocked(ship, this.stats)) {
            this.currentShipId = shipId;
            this._saveData();
            return true;
        }
        return false;
    }

    /**
     * Check for newly unlocked ships
     * @param {Object} previousStats - Stats before update
     * @returns {Array} Newly unlocked ships
     */
    checkNewUnlocks(previousStats) {
        const newUnlocks = [];

        for (const ship of SHIP_DESIGNS) {
            const wasUnlocked = isShipUnlocked(ship, previousStats);
            const isNowUnlocked = isShipUnlocked(ship, this.stats);

            if (!wasUnlocked && isNowUnlocked) {
                newUnlocks.push(ship);
            }
        }

        return newUnlocks;
    }
}
