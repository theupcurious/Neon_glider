/**
 * ComboSystem - Chains near-misses into a multiplier.
 * Timed in simulation ticks, so pausing doesn't break a combo.
 */

import { COMBO_WINDOW_TICKS } from '../config/GameConfig.js';

export class ComboSystem {
    constructor() {
        this.reset();
    }

    reset() {
        this.combo = 0;
        this.maxCombo = 0;
        this.nearMisses = 0;
        this.bonusPoints = 0;
        this.ticksLeft = 0;
    }

    registerNearMiss(nearMissData) {
        if (this.ticksLeft <= 0) this.combo = 0;

        this.combo++;
        this.nearMisses++;
        this.ticksLeft = COMBO_WINDOW_TICKS;
        this.maxCombo = Math.max(this.maxCombo, this.combo);

        const multiplier = Math.min(this.combo, 5);
        const bonus = Math.ceil(nearMissData.intensity * multiplier);
        this.bonusPoints += bonus;

        return { combo: this.combo, multiplier, bonus, intensity: nearMissData.intensity };
    }

    /** One fixed tick */
    update() {
        if (this.ticksLeft > 0) {
            this.ticksLeft--;
            if (this.ticksLeft === 0) this.combo = 0;
        }
    }

    /** 0..1 of the combo window remaining (drives the HUD meter) */
    getWindow() {
        return this.combo > 0 ? this.ticksLeft / COMBO_WINDOW_TICKS : 0;
    }

    getState() {
        return {
            combo: this.combo,
            maxCombo: this.maxCombo,
            nearMisses: this.nearMisses,
            multiplier: Math.min(this.combo, 5),
            bonusPoints: this.bonusPoints
        };
    }
}
