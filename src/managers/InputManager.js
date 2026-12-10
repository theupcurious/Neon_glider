/**
 * InputManager - Keyboard, mouse and touch through Pointer Events.
 *
 * Thrust fires on press (pointerdown), not on release, so taps have no
 * added latency. Pause lives on Esc/P, the on-screen button, and
 * automatically when the tab or window loses focus.
 */

const JUMP_KEYS = new Set(['Space', 'Enter', 'ArrowUp', 'KeyW']);
const UI_SELECTOR = 'button, a, input, label, select, textarea, summary, [data-ui]';

export class InputManager {
    constructor() {
        this.onAction = null;
        this.onEscape = null;
        this.onFocusLost = null;
        /** While true (in a run) jump keys are always captured */
        this.captureKeys = false;

        this._key = this._handleKey.bind(this);
        this._pointer = this._handlePointer.bind(this);
        this._visibility = () => { if (document.hidden) this.onFocusLost?.(); };
        this._blur = () => this.onFocusLost?.();

        window.addEventListener('keydown', this._key);
        window.addEventListener('pointerdown', this._pointer);
        document.addEventListener('visibilitychange', this._visibility);
        window.addEventListener('blur', this._blur);
    }

    setActionCallback(fn) { this.onAction = fn; }
    setEscapeCallback(fn) { this.onEscape = fn; }
    setFocusLostCallback(fn) { this.onFocusLost = fn; }

    _isTextEntry(el) {
        return el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable);
    }

    _handleKey(e) {
        if (e.code === 'Escape' || (e.code === 'KeyP' && !this._isTextEntry(e.target))) {
            e.preventDefault();
            this.onEscape?.();
            return;
        }

        if (!JUMP_KEYS.has(e.code)) return;

        if (!this.captureKeys) {
            // Let focused buttons, links and text fields behave natively
            if (e.target instanceof Element && e.target.closest(UI_SELECTOR)) return;
        }

        e.preventDefault();
        if (e.repeat) return; // holding a key shouldn't machine-gun thrust
        this.onAction?.('key');
    }

    _handlePointer(e) {
        if (e.button > 0) return;
        this.lastPointerType = e.pointerType;
        if (e.target instanceof Element && e.target.closest(UI_SELECTOR)) return;
        this.onAction?.('pointer');
    }

    destroy() {
        window.removeEventListener('keydown', this._key);
        window.removeEventListener('pointerdown', this._pointer);
        document.removeEventListener('visibilitychange', this._visibility);
        window.removeEventListener('blur', this._blur);
    }
}
