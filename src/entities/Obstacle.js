/**
 * Obstacle - Pipe obstacles with spawning, movement, collision and near-miss detection
 * Uses object pooling for performance
 */

import { EventBus, Events } from '../core/EventBus.js';
import { getLevelConfig } from '../config/LevelConfig.js';

const MAX_OBSTACLES = 10;

export class ObstacleManager {
    constructor(canvas) {
        this.canvas = canvas;
        this.pool = []; // Object pool
        this.active = []; // Active obstacles
        this.spawnTimer = 0;
        this.currentLevelIdx = 0;
        this.frames = 0;

        // Daily challenge RNG reference
        this.dailyRNG = null;

        // Initialize pool
        this._initPool();
    }

    /**
     * Initialize object pool
     * @private
     */
    _initPool() {
        for (let i = 0; i < MAX_OBSTACLES; i++) {
            this.pool.push(this._createObstacle());
        }
    }

    /**
     * Create a new obstacle object
     * @private
     */
    _createObstacle() {
        return {
            x: 0,
            y: 0,
            gap: 200,
            width: 60,
            passed: false,
            scored: false,
            nearMissChecked: false,
            moving: false,
            moveOffset: 0,
            baseY: 0,
            active: false
        };
    }

    /**
     * Get an obstacle from the pool
     * @private
     */
    _getFromPool() {
        let obstacle = this.pool.pop();
        if (!obstacle) {
            obstacle = this._createObstacle();
        }
        return obstacle;
    }

    /**
     * Return an obstacle to the pool
     * @private
     */
    _returnToPool(obstacle) {
        obstacle.active = false;
        obstacle.passed = false;
        obstacle.scored = false;
        obstacle.nearMissChecked = false;
        this.pool.push(obstacle);
    }

    /**
     * Set current level for configuration
     * @param {number} levelIdx - Current level index
     */
    setLevel(levelIdx) {
        this.currentLevelIdx = levelIdx;
    }

    /**
     * Set daily challenge RNG for seeded spawning
     * @param {Object} dailyChallenge - DailyChallenge instance
     */
    setDailyRNG(dailyChallenge) {
        this.dailyRNG = dailyChallenge;
    }

    /**
     * Clear daily RNG
     */
    clearDailyRNG() {
        this.dailyRNG = null;
    }

    /**
     * Reset all obstacles
     */
    reset() {
        // Return all active obstacles to pool
        while (this.active.length > 0) {
            const obstacle = this.active.pop();
            this._returnToPool(obstacle);
        }
        this.spawnTimer = 0;
        this.frames = 0;
    }

    /**
     * Spawn a new obstacle
     */
    spawn() {
        const config = getLevelConfig(this.currentLevelIdx);
        const minHeight = 50;
        const maxPos = this.canvas.height - minHeight - config.gap;
        const minPos = minHeight;

        // Use seeded RNG if in daily challenge mode
        let topHeight;
        if (this.dailyRNG && this.dailyRNG.isActive) {
            topHeight = this.dailyRNG.getSeededPipeHeight(minPos, maxPos);
        } else {
            topHeight = Math.floor(Math.random() * (maxPos - minPos + 1)) + minPos;
        }

        const obstacle = this._getFromPool();
        obstacle.x = this.canvas.width;
        obstacle.y = topHeight;
        obstacle.gap = config.gap;
        obstacle.width = 60;
        obstacle.passed = false;
        obstacle.scored = false;
        obstacle.nearMissChecked = false;
        obstacle.moving = config.movePipe;
        obstacle.moveOffset = Math.random() * Math.PI * 2;
        obstacle.baseY = topHeight;
        obstacle.active = true;

        this.active.push(obstacle);
    }

    /**
     * Update all obstacles
     * @param {number} dt - Delta time
     * @param {Object} playerHitbox - Player hitbox for collision
     * @param {number} playerX - Player X position for scoring
     * @returns {Object|null} Near-miss data if detected
     */
    update(dt, playerHitbox, playerX) {
        const config = getLevelConfig(this.currentLevelIdx);
        this.frames++;

        // Consistent spawning regardless of speed
        this.spawnTimer += dt;
        const distanceBetweenPipes = 350;
        const timeThreshold = distanceBetweenPipes / config.speed;

        if (this.spawnTimer > timeThreshold) {
            this.spawnTimer = 0;
            this.spawn();
        }

        let nearMissResult = null;

        // Move & Collision
        for (let i = this.active.length - 1; i >= 0; i--) {
            const p = this.active[i];
            p.x -= config.speed * dt;

            // Vertical Oscillation (Level 3+)
            if (p.moving) {
                const oscillationSpeed = this.currentLevelIdx >= 5 ? 0.08 :
                    (this.currentLevelIdx === 3 ? 0.03 : 0.05);
                const amplitude = this.currentLevelIdx >= 5 ? 120 :
                    (this.currentLevelIdx === 3 ? 60 : 100);
                p.y = p.baseY + Math.sin(this.frames * oscillationSpeed + p.moveOffset) * amplitude;

                // Safety clamp to keep gap onscreen
                const margin = 30;
                if (p.y < margin) p.y = margin;
                if (p.y > this.canvas.height - p.gap - margin) {
                    p.y = this.canvas.height - p.gap - margin;
                }
            }

            // Collision Detection with player hitbox
            if (playerHitbox) {
                // Top Pipe collision
                if (
                    playerHitbox.x < p.x + p.width &&
                    playerHitbox.x + playerHitbox.width > p.x &&
                    playerHitbox.y < p.y
                ) {
                    EventBus.emit(Events.PLAYER_COLLIDE, { type: 'obstacle', pipe: p });
                }

                // Bottom Pipe collision
                if (
                    playerHitbox.x < p.x + p.width &&
                    playerHitbox.x + playerHitbox.width > p.x &&
                    playerHitbox.y + playerHitbox.height > p.y + p.gap
                ) {
                    EventBus.emit(Events.PLAYER_COLLIDE, { type: 'obstacle', pipe: p });
                }

                // Near-miss detection (for combo system)
                if (!p.nearMissChecked && playerHitbox.x > p.x && playerHitbox.x < p.x + p.width) {
                    const nearMiss = this._checkNearMiss(playerHitbox, p);
                    if (nearMiss) {
                        nearMissResult = nearMiss;
                        EventBus.emit(Events.NEAR_MISS, nearMiss);
                    }
                    p.nearMissChecked = true;
                }
            }

            // Score Update
            if (p.x + p.width < playerX && !p.scored) {
                p.scored = true;
                EventBus.emit(Events.SCORE_UPDATE, { increment: 1 });
            }

            // Remove off-screen (return to pool)
            if (p.x < -100) {
                this.active.splice(i, 1);
                this._returnToPool(p);
            }
        }

        return nearMissResult;
    }

    /**
     * Check for near-miss with an obstacle
     * @private
     */
    _checkNearMiss(playerHitbox, obstacle) {
        const nearMissThreshold = 25;
        const playerCenterY = playerHitbox.y + playerHitbox.height / 2;
        const gapTop = obstacle.y;
        const gapBottom = obstacle.y + obstacle.gap;

        const distFromTop = playerCenterY - gapTop;
        const distFromBottom = gapBottom - playerCenterY;
        const minDist = Math.min(distFromTop, distFromBottom);

        if (minDist > 0 && minDist <= nearMissThreshold) {
            return {
                distance: minDist,
                position: distFromTop < distFromBottom ? 'top' : 'bottom',
                intensity: 1 - (minDist / nearMissThreshold),
                obstacleX: obstacle.x
            };
        }

        return null;
    }

    /**
     * Draw a rectangle with optionally-rounded corners.
     * Falls back to a plain rect on browsers without ctx.roundRect (Safari < 16.4).
     * @private
     */
    _roundedRect(ctx, x, y, w, h, radii) {
        if (typeof ctx.roundRect === 'function') {
            ctx.roundRect(x, y, w, h, radii);
        } else {
            const [tl, tr, br, bl] = Array.isArray(radii)
                ? radii
                : [radii, radii, radii, radii];
            ctx.moveTo(x + tl, y);
            ctx.lineTo(x + w - tr, y);
            ctx.arcTo(x + w, y, x + w, y + tr, tr);
            ctx.lineTo(x + w, y + h - br);
            ctx.arcTo(x + w, y + h, x + w - br, y + h, br);
            ctx.lineTo(x + bl, y + h);
            ctx.arcTo(x, y + h, x, y + h - bl, bl);
            ctx.lineTo(x, y + tl);
            ctx.arcTo(x, y, x + tl, y, tl);
            ctx.closePath();
        }
    }

    /**
     * Render all obstacles
     * @param {CanvasRenderingContext2D} ctx - Canvas context
     */
    draw(ctx) {
        const config = getLevelConfig(this.currentLevelIdx);
        ctx.lineWidth = 3;
        ctx.strokeStyle = config.color;
        ctx.shadowBlur = 15;
        ctx.shadowColor = config.color;

        for (const p of this.active) {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';

            // Top Pipe
            ctx.beginPath();
            this._roundedRect(ctx, p.x, -100, p.width, p.y + 100, [0, 0, 8, 8]);
            ctx.fill();
            ctx.stroke();

            // Bottom Pipe
            ctx.beginPath();
            this._roundedRect(ctx, p.x, p.y + p.gap, p.width, this.canvas.height + 100, [8, 8, 0, 0]);
            ctx.fill();
            ctx.stroke();

            // Tech Details inside pipes
            ctx.fillStyle = config.color;
            ctx.globalAlpha = 0.3;
            ctx.fillRect(p.x + 10, p.y - 30, 40, 6);
            ctx.fillRect(p.x + 10, p.y - 15, 40, 6);
            ctx.fillRect(p.x + 10, p.y + p.gap + 10, 40, 6);
            ctx.fillRect(p.x + 10, p.y + p.gap + 25, 40, 6);
            ctx.globalAlpha = 1.0;
        }
        ctx.shadowBlur = 0;
    }

    /**
     * Get count of active obstacles
     * @returns {number}
     */
    getActiveCount() {
        return this.active.length;
    }
}
