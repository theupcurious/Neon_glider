/**
 * GameEngine - Core game loop and state management
 * Integrates all game systems and managers
 */

import { Canvas } from './Canvas.js';
import { EventBus, Events } from './EventBus.js';
import { Player } from '../entities/Player.js';
import { ObstacleManager } from '../entities/Obstacle.js';
import { ParticleSystem } from '../systems/ParticleSystem.js';
import { BackgroundSystem } from '../systems/BackgroundSystem.js';
import { ComboSystem } from '../systems/ComboSystem.js';
import { DailyChallenge } from '../systems/DailyChallenge.js';
import { GhostSystem } from '../systems/GhostSystem.js';
import { AudioManager } from '../managers/AudioManager.js';
import { InputManager } from '../managers/InputManager.js';
import { UIManager } from '../managers/UIManager.js';
import { ScoreManager } from '../managers/ScoreManager.js';
import { EffectsManager } from '../managers/EffectsManager.js';
import { ShipManager } from '../managers/ShipManager.js';
import { LeaderboardManager } from '../managers/LeaderboardManager.js';
import { getLevelForScore, getLevelConfig } from '../config/LevelConfig.js';

// Game States
export const STATE = {
    START: 0,
    PLAYING: 1,
    PAUSED: 2,
    GAMEOVER: 3
};

// Game Modes
export const MODE = {
    NORMAL: 'normal',
    DAILY: 'daily'
};

export class GameEngine {
    constructor(canvasId) {
        // Core systems
        this.canvas = new Canvas(canvasId);
        this.ctx = this.canvas.ctx;

        // Managers
        this.audioManager = new AudioManager();
        this.inputManager = new InputManager();
        this.uiManager = new UIManager();
        this.scoreManager = new ScoreManager();
        this.effectsManager = new EffectsManager();
        this.shipManager = new ShipManager();
        this.leaderboardManager = new LeaderboardManager();

        // Systems
        this.particleSystem = new ParticleSystem();
        this.backgroundSystem = new BackgroundSystem(this.canvas);
        this.comboSystem = new ComboSystem();
        this.dailyChallenge = new DailyChallenge();
        this.ghostSystem = new GhostSystem();

        // Entities
        this.player = new Player(this.canvas);
        this.obstacles = new ObstacleManager(this.canvas);

        // State
        this.currentState = STATE.START;
        this.currentMode = MODE.NORMAL;
        this.currentLevelIdx = 0;
        this.animationFrameId = null;
        this.lastTime = 0;
        this.pauseTime = 0;

        // Apply initial ship
        const currentShip = this.shipManager.getCurrentShip();
        this.player.setShip(currentShip.id);

        // Setup callbacks
        this._setupCallbacks();
        this._setupEventListeners();

        // Initial render
        this._renderStartScreen();

        // Initialize UI with ship and leaderboard data
        this.uiManager.initShipSelector(this.shipManager, (shipId) => {
            this.shipManager.selectShip(shipId);
            this.player.setShip(shipId);
        });

        this.uiManager.initDailyChallenge(this.dailyChallenge, () => {
            this.startDaily();
        });

        // Fetch leaderboard
        this.leaderboardManager.fetchLeaderboard().then(entries => {
            this.uiManager.updateLeaderboard(entries);
        });
    }

    /**
     * Setup input and UI callbacks
     * @private
     */
    _setupCallbacks() {
        // Input handling
        this.inputManager.setActionCallback((e) => {
            if (this.currentState === STATE.START) {
                this.start();
            } else if (this.currentState === STATE.PLAYING) {
                this.player.jump();
                this.audioManager.playJump();
            } else if (this.currentState === STATE.PAUSED) {
                this.resume();
            }
        });

        // Pause handling
        this.inputManager.setPauseCallback(() => {
            if (this.currentState === STATE.PLAYING) {
                this.pause();
            } else if (this.currentState === STATE.PAUSED) {
                this.resume();
            }
        });

        // Retry button
        this.uiManager.setRetryCallback(() => {
            this.start();
        });

        // Resume button
        this.uiManager.setResumeCallback(() => {
            this.resume();
        });
    }

    /**
     * Setup event bus listeners
     * @private
     */
    _setupEventListeners() {
        // Player jump particles
        EventBus.on(Events.PLAYER_JUMP, (data) => {
            this.particleSystem.createJumpBurst(data.x, data.y, data.color);
        });

        // Player collision
        EventBus.on(Events.PLAYER_COLLIDE, (data) => {
            this.gameOver();
        });

        // Score update
        EventBus.on(Events.SCORE_UPDATE, (data) => {
            this.scoreManager.addPoints(data.increment);
            this.uiManager.updateScore(this.scoreManager.getScore());
            this.audioManager.playScore();
            this._checkLevelProgression();
        });

        // Near-miss detection
        EventBus.on(Events.NEAR_MISS, (data) => {
            const result = this.comboSystem.registerNearMiss(data);
            if (result.combo > 0) {
                this.audioManager.playCombo(result.multiplier);
                this.uiManager.showCombo(result);
                // Add bonus points
                if (result.bonus > 0) {
                    this.scoreManager.addPoints(result.bonus);
                    this.uiManager.updateScore(this.scoreManager.getScore());
                }
            }
        });
    }

    /**
     * Check and handle level progression
     * @private
     */
    _checkLevelProgression() {
        const newLevel = getLevelForScore(this.scoreManager.getScore());

        if (newLevel !== this.currentLevelIdx) {
            this.currentLevelIdx = newLevel;

            // Update all systems with new level
            this.player.setLevel(newLevel);
            this.obstacles.setLevel(newLevel);
            this.backgroundSystem.setLevel(newLevel);

            // Track max level for ship unlocks
            this.shipManager.updateStats({ level: newLevel + 1 });

            // Audio and visual feedback
            this.audioManager.playLevelUp();
            this.uiManager.updateLevel(newLevel);
            this.uiManager.showLevelNotification(newLevel);
            this.effectsManager.flashScreen();
        }
    }

    /**
     * Render initial start screen
     * @private
     */
    _renderStartScreen() {
        this.backgroundSystem.draw(this.ctx);
        this.player.x = this.canvas.width * 0.15;
        this.player.y = this.canvas.height / 2;
        this.player.draw(this.ctx);
    }

    /**
     * Start or restart the game in normal mode
     */
    start() {
        this.currentMode = MODE.NORMAL;
        this._startGame();
    }

    /**
     * Start daily challenge mode
     */
    startDaily() {
        this.currentMode = MODE.DAILY;
        this.dailyChallenge.start();
        this.obstacles.setDailyRNG(this.dailyChallenge);
        this._startGame();
    }

    /**
     * Internal game start logic
     * @private
     */
    _startGame() {
        // Cancel any existing loop
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
        }

        // Handle first audio interaction
        this.audioManager.handleFirstInteraction();

        // Reset state
        this.currentState = STATE.PLAYING;
        this.currentLevelIdx = 0;

        // Reset managers
        this.scoreManager.reset();
        this.comboSystem.reset();
        this.effectsManager.clear();

        // Reset systems
        this.particleSystem.clear();

        // Reset entities
        this.player.reset();
        this.player.setLevel(0);
        this.player.setShip(this.shipManager.getCurrentShip().id);
        this.obstacles.reset();
        this.obstacles.setLevel(0);
        this.backgroundSystem.setLevel(0);

        // Start ghost recording and playback
        this.ghostSystem.startRecording();
        if (this.ghostSystem.hasGhost()) {
            this.ghostSystem.startPlayback();
        }

        // Update UI
        this.uiManager.showPlayingUI(this.currentMode);
        this.uiManager.updateScore(0);
        this.uiManager.updateLevel(0);

        // Initial jump
        this.player.jump();
        this.audioManager.playJump();

        // Start loop
        this.lastTime = performance.now();
        this.loop(this.lastTime);
    }

    /**
     * Pause the game
     */
    pause() {
        if (this.currentState !== STATE.PLAYING) return;

        this.currentState = STATE.PAUSED;
        this.pauseTime = performance.now();
        this.uiManager.showPauseScreen();
        EventBus.emit(Events.GAME_PAUSE);
    }

    /**
     * Resume from pause
     */
    resume() {
        if (this.currentState !== STATE.PAUSED) return;

        this.currentState = STATE.PLAYING;
        // Adjust lastTime to prevent physics jump
        this.lastTime = performance.now();
        this.uiManager.hidePauseScreen();
        EventBus.emit(Events.GAME_RESUME);
        this.loop(this.lastTime);
    }

    /**
     * Handle game over
     */
    gameOver() {
        if (this.currentState === STATE.GAMEOVER) return;

        this.currentState = STATE.GAMEOVER;

        // Stop ghost recording
        this.ghostSystem.stopRecording(this.scoreManager.getScore());
        this.ghostSystem.stopPlayback();

        // Clear daily RNG
        this.obstacles.clearDailyRNG();

        // Handle daily challenge completion
        if (this.currentMode === MODE.DAILY) {
            const result = this.dailyChallenge.end(this.scoreManager.getScore());
            if (result.justCompleted) {
                this.shipManager.updateStats({ dailyCompleted: true });
                EventBus.emit(Events.DAILY_COMPLETE, result);
            }
        }

        // Check high score
        const isNewHighScore = this.scoreManager.checkHighScore();
        this.shipManager.updateStats({ score: this.scoreManager.getScore() });

        // Audio and visual feedback
        this.audioManager.playCollision();
        this.effectsManager.shake(15, 25);

        // Explosion particles
        const config = getLevelConfig(this.currentLevelIdx);
        this.particleSystem.createExplosion(this.player.x, this.player.y, config.color);

        // High score celebration
        if (isNewHighScore) {
            this.audioManager.playHighScore();
            this.effectsManager.celebrate(this.canvas.width / 2, this.canvas.height / 3);
            EventBus.emit(Events.HIGH_SCORE, { score: this.scoreManager.getScore() });
        }

        // Show game over UI (after a brief delay for effects)
        setTimeout(() => {
            this.uiManager.showGameOver(
                this.scoreManager.getScore(),
                this.scoreManager.getHighScore(),
                isNewHighScore,
                this.comboSystem.getState(),
                this.currentMode
            );

            // Submit to leaderboard if qualifies
            if (this.leaderboardManager.qualifiesForLeaderboard(this.scoreManager.getScore())) {
                this.uiManager.showNameInput(this.leaderboardManager, (submitted) => {
                    if (submitted) {
                        this.leaderboardManager.fetchLeaderboard().then(entries => {
                            this.uiManager.updateLeaderboard(entries);
                        });
                    }
                });
            }
        }, 500);
    }

    /**
     * Main game loop
     * @param {number} timestamp - Current timestamp
     */
    loop(timestamp) {
        // Don't continue if paused or game over
        if (this.currentState === STATE.PAUSED) return;

        // Calculate delta time (normalized to 60fps)
        let dt = (timestamp - this.lastTime) / (1000 / 60);
        if (dt > 4) dt = 4; // Cap to prevent physics explosion
        if (dt < 0) dt = 0;

        this.lastTime = timestamp;

        // Clear canvas
        this.canvas.clear();

        // Apply screen shake
        this.ctx.save();
        this.effectsManager.applyShake(this.ctx);

        // Update effects
        this.effectsManager.update(dt);

        // Update and render background
        this.backgroundSystem.update(this.currentState === STATE.PLAYING);
        this.backgroundSystem.draw(this.ctx);

        // Update game if playing
        if (this.currentState === STATE.PLAYING) {
            this.player.update(dt);
            this.obstacles.update(dt, this.player.getHitbox(), this.player.x);
            this.comboSystem.update(timestamp);

            // Record ghost position
            const state = this.player.getState();
            this.ghostSystem.recordPosition(state.x, state.y, state.rotation);
        }

        // Render obstacles
        this.obstacles.draw(this.ctx);

        // Render ghost
        if (this.ghostSystem.isPlaying) {
            const ghostPos = this.ghostSystem.getGhostPosition();
            this.ghostSystem.draw(this.ctx, ghostPos);
        }

        // Render particles
        this.particleSystem.updateAndDraw(this.ctx);

        // Render player (unless game over)
        if (this.currentState !== STATE.GAMEOVER) {
            this.player.draw(this.ctx);
        }

        // Render confetti (on top of everything)
        this.effectsManager.drawConfetti(this.ctx);

        // Reset shake
        this.ctx.restore();

        // Continue loop if playing or effects still active
        if (this.currentState === STATE.PLAYING ||
            (this.currentState === STATE.GAMEOVER &&
                (this.particleSystem.hasActiveParticles() || this.effectsManager.hasActiveEffects()))) {
            this.animationFrameId = requestAnimationFrame((ts) => this.loop(ts));
        }
    }

    /**
     * Cleanup resources
     */
    destroy() {
        if (this.animationFrameId) {
            cancelAnimationFrame(this.animationFrameId);
        }
        this.canvas.destroy();
        this.inputManager.destroy();
        EventBus.clear();
    }
}
