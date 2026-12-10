/**
 * EventBus - Pub/Sub system for decoupled communication between modules
 */

const listeners = new Map();

export const EventBus = {
    on(event, callback) {
        if (!listeners.has(event)) {
            listeners.set(event, new Set());
        }
        listeners.get(event).add(callback);
    },

    off(event, callback) {
        if (listeners.has(event)) {
            listeners.get(event).delete(callback);
        }
    },

    emit(event, data) {
        if (listeners.has(event)) {
            listeners.get(event).forEach(callback => {
                try {
                    callback(data);
                } catch (error) {
                    console.error(`EventBus error in "${event}" handler:`, error);
                }
            });
        }
    },

    clear(event) {
        if (event) {
            listeners.delete(event);
        } else {
            listeners.clear();
        }
    }
};

export const Events = {
    PLAYER_JUMP: 'player:jump',
    PLAYER_COLLIDE: 'player:collide',
    SCORE_UPDATE: 'score:update',
    NEAR_MISS: 'player:nearmiss',
    PORTAL: 'player:portal'
};
