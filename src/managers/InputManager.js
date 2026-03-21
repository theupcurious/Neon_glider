/**
 * InputManager - Unified keyboard, mouse, and touch input handling
 * Includes pause support and long-press detection
 */

import { EventBus } from '../core/EventBus.js';

export class InputManager {
    constructor() {
        this.enabled = true;
        this.onAction = null;
        this.onPause = null;

        // Long press detection for mobile pause
        this.longPressTimer = null;
        this.longPressDuration = 500; // ms
        this.isLongPress = false;

        this._keyHandler = this._handleKeyInput.bind(this);
        this._touchStartHandler = this._handleTouchStart.bind(this);
        this._touchEndHandler = this._handleTouchEnd.bind(this);
        this._mouseHandler = this._handleMouseInput.bind(this);

        window.addEventListener('keydown', this._keyHandler);
        window.addEventListener('touchstart', this._touchStartHandler, { passive: false });
        window.addEventListener('touchend', this._touchEndHandler, { passive: true });
        window.addEventListener('mousedown', this._mouseHandler);
    }

    /**
     * Set the action callback (jump/start)
     * @param {Function} callback
     */
    setActionCallback(callback) {
        this.onAction = callback;
    }

    /**
     * Set the pause callback
     * @param {Function} callback
     */
    setPauseCallback(callback) {
        this.onPause = callback;
    }

    /**
     * Enable or disable input handling
     * @param {boolean} enabled
     */
    setEnabled(enabled) {
        this.enabled = enabled;
    }

    /**
     * Handle keyboard input
     * @private
     */
    _handleKeyInput(e) {
        if (!this.enabled) return;

        // Escape for pause
        if (e.code === 'Escape' || e.code === 'KeyP') {
            e.preventDefault();
            if (this.onPause) this.onPause();
            return;
        }

        // Spacebar or Enter for jump
        if (e.code === 'Space' || e.code === 'Enter') {
            e.preventDefault();
            if (this.onAction) this.onAction(e);
        }
    }

    /**
     * Handle mouse input
     * @private
     */
    _handleMouseInput(e) {
        if (!this.enabled) return;

        // Ignore clicks on buttons and inputs only (not the panel itself)
        if (e.target.closest('button, input, summary, .ship-option')) return;

        if (this.onAction) {
            this.onAction(e);
        }
    }

    /**
     * Handle touch start
     * @private
     */
    _handleTouchStart(e) {
        if (!this.enabled) return;

        // Ignore touches on buttons and inputs only
        if (e.target.closest('button, input, summary, .ship-option')) return;

        // Prevent zoom/scroll
        e.preventDefault();

        // Start long press timer for pause
        this.isLongPress = false;
        this.longPressTimer = setTimeout(() => {
            this.isLongPress = true;
            if (this.onPause) {
                // Haptic feedback for pause
                if (navigator.vibrate) {
                    navigator.vibrate([50, 50, 50]);
                }
                this.onPause();
            }
        }, this.longPressDuration);
    }

    /**
     * Handle touch end
     * @private
     */
    _handleTouchEnd(e) {
        if (!this.enabled) return;

        // Clear long press timer
        if (this.longPressTimer) {
            clearTimeout(this.longPressTimer);
            this.longPressTimer = null;
        }

        // If it wasn't a long press, trigger action
        if (!this.isLongPress) {
            // Ignore if touch ended on interactive element
            if (e.target.closest('button, .interactive, input')) return;

            if (this.onAction) {
                this.onAction(e);
            }
        }

        this.isLongPress = false;
    }

    /**
     * Cleanup event listeners
     */
    destroy() {
        window.removeEventListener('keydown', this._keyHandler);
        window.removeEventListener('touchstart', this._touchStartHandler);
        window.removeEventListener('touchend', this._touchEndHandler);
        window.removeEventListener('mousedown', this._mouseHandler);

        if (this.longPressTimer) {
            clearTimeout(this.longPressTimer);
        }
    }
}
