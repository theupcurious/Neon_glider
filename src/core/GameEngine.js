/**
 * GameEngine - State machine, fixed-step simulation loop and rendering.
 *
 * States:
 *   MENU     attract mode: an autopilot flies behind the menu
 *   PLAYING  a run is live
 *   PAUSED   simulation frozen
 *   DYING    slow-motion crash before the results appear
 *   GAMEOVER results on screen; tap/Space flies again
 *
 * The simulation always advances in fixed 60 Hz ticks; rendering
 * interpolates between the last two ticks, so it is smooth on any refresh
 * rate and deterministic for the Daily course.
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
import { SettingsManager } from '../managers/SettingsManager.js';
import { getLevelForScore, getLevelConfig, LEVEL_CONFIG } from '../config/LevelConfig.js';
import {
    VIEW_H, TICK_MS, MAX_FRAME_MS, DEATH_SLOWMO_MS, DEATH_TIME_SCALE, RETRY_ARM_MS, SPEED_BLEND
} from '../config/GameConfig.js';
import { PaletteFade, hexToRgb, escapeHtml } from '../utils/color.js';

export const STATE = {
    MENU: 'menu',
    PLAYING: 'playing',
    PAUSED: 'paused',
    DYING: 'dying',
    GAMEOVER: 'gameover'
};

export const MODE = {
    NORMAL: 'normal',
    DAILY: 'daily'
};

function paletteFor(levelIdx) {
    const c = getLevelConfig(levelIdx);
    return { accent: c.color, bgTop: c.bgGradient[0], bgBottom: c.bgGradient[1] };
}

export class GameEngine {
    constructor(canvasId) {
        this.canvas = new Canvas(canvasId);
        this.ctx = this.canvas.ctx;

        this.settings = new SettingsManager();
        this.audio = new AudioManager(this.settings);
        this.input = new InputManager();
        this.scoreManager = new ScoreManager();
        this.effects = new EffectsManager();
        this.ships = new ShipManager();
        this.leaderboard = new LeaderboardManager();

        this.particles = new ParticleSystem();
        this.background = new BackgroundSystem(this.canvas);
        this.combo = new ComboSystem();
        this.daily = new DailyChallenge();
        this.ghost = new GhostSystem();

        this.player = new Player();
        this.obstacles = new ObstacleManager();

        this.palette = new PaletteFade(paletteFor(0), 50);

        this.state = STATE.MENU;
        this.mode = MODE.NORMAL;
        this.levelIdx = 0;
        this.speed = LEVEL_CONFIG[0].speed;
        this.acc = 0;
        this.last = performance.now();
        this.ticks = 0;
        this.deathAt = 0;
        this.retryArmedAt = 0;
        this.runUnlocks = [];
        this.summary = null;
        this.pendingSave = null;
        this.attractCrashed = false;

        this.ui = new UIManager(this._handlers());
        this.effects.shakeEnabled = this.settings.get('shake');
        this.settings.onChange((key, value, all) => {
            if (key === 'shake') this.effects.shakeEnabled = value;
            this.ui.syncSettings(all);
        });
        this.ui.syncSettings(this.settings.values);

        this.player.setShip(this.ships.getCurrentShip().id);

        this._setupInput();
        this._setupEvents();

        this._resetWorld(Math.random);
        this.ui.showMenu(this._menuData());

        this.leaderboard.fetchLeaderboard().then(() => this.ui.updateMenu(this._menuData()));

        this._frame = this._frame.bind(this);
        requestAnimationFrame(this._frame);
    }

    // ------------------------------------------------------------------
    // Wiring
    // ------------------------------------------------------------------

    _handlers() {
        return {
            play: () => this.start(MODE.NORMAL),
            daily: () => this.start(MODE.DAILY),
            pause: () => this.pause(),
            resume: () => this.resume(),
            restart: () => this.start(this.mode),
            menu: () => this.goToMenu(),
            selectShip: (id) => this._selectShip(id),
            toggleMute: () => {
                this.audio.unlock();
                this.settings.set('muted', !this.settings.get('muted'));
            },
            settingChange: (key, value) => {
                this.audio.unlock();
                this.settings.set(key, value);
            },
            saveName: (name) => {
                const saved = this.leaderboard.setPlayerName(name);
                this._refreshRanks();
                return saved;
            },
            submitRunName: async (name) => {
                this.leaderboard.setPlayerName(name);
                const s = this.summary;
                const result = await this.leaderboard.submitScore(s.score, s.levelIdx + 1);
                this.ui.updateMenu(this._menuData());
                return result;
            },
            refreshHangar: () => this._refreshHangar(),
            refreshRanks: () => this._refreshRanks()
        };
    }

    _setupInput() {
        this.input.setActionCallback((source) => {
            this.ui.markKeyboardUser(source === 'key');
            this.audio.unlock();

            switch (this.state) {
                case STATE.MENU:
                    if (!this.ui.topSheet()) this.start(MODE.NORMAL);
                    break;
                case STATE.PLAYING:
                    this._thrust();
                    break;
                case STATE.PAUSED:
                    if (this.ui.topSheet() === 'pause') this.resume();
                    break;
                case STATE.GAMEOVER:
                    if (performance.now() >= this.retryArmedAt && !this.ui.isTyping()) {
                        this.start(this.mode);
                    }
                    break;
            }
        });

        this.input.setEscapeCallback(() => {
            if (this.ui.isTyping()) {
                document.activeElement.blur();
                return;
            }
            const top = this.ui.topSheet();
            if (this.state === STATE.PLAYING) {
                this.pause();
            } else if (this.state === STATE.PAUSED) {
                if (top && top !== 'pause') this.ui.closeSheet();
                else this.resume();
            } else if (top) {
                this.ui.closeSheet();
            } else if (this.state === STATE.GAMEOVER) {
                this.goToMenu();
            }
        });

        this.input.setFocusLostCallback(() => {
            if (this.state === STATE.PLAYING) this.pause();
        });

        // A touch pointerdown doesn't count as a user activation for audio
        // (iOS Safari especially); pointerup/touchend do. Unlock on those too.
        const unlockAudio = () => {
            this.audio.unlock();
            if (this.audio.unlocked) {
                window.removeEventListener('pointerup', unlockAudio, true);
                window.removeEventListener('touchend', unlockAudio, true);
            }
        };
        window.addEventListener('pointerup', unlockAudio, true);
        window.addEventListener('touchend', unlockAudio, true);
    }

    _setupEvents() {
        EventBus.on(Events.PLAYER_JUMP, ({ x, y }) => {
            this.particles.createJumpBurst(x, y, this.palette.css('accent'));
        });

        EventBus.on(Events.PLAYER_COLLIDE, () => {
            if (this.state === STATE.PLAYING) this._crash();
            else if (this.state === STATE.MENU) this.attractCrashed = true;
        });

        EventBus.on(Events.SCORE_UPDATE, ({ increment }) => {
            if (this.state !== STATE.PLAYING) return;
            this.scoreManager.addPoints(increment);
            this.ui.updateScore(this.scoreManager.getScore());
            this.audio.playScore(this.combo.combo);
            this._checkLevelProgression();
        });

        EventBus.on(Events.PORTAL, ({ x, y1, y2 }) => {
            this.particles.create(x, y1, 18, '#fb923c', 2.5, { decay: 1.3 });
            this.particles.create(x, y2, 22, '#38bdf8', 3, { decay: 1.2 });
            this.effects.flash('56,189,248', 0.12);
            if (this.state === STATE.PLAYING) this.audio.playPortal();
        });

        EventBus.on(Events.NEAR_MISS, (data) => {
            if (this.state !== STATE.PLAYING) return;
            const result = this.combo.registerNearMiss(data);
            this.scoreManager.addPoints(result.bonus);
            this.ui.updateScore(this.scoreManager.getScore());
            this.ui.comboHit(result);
            this.audio.playNearMiss(result.multiplier);
            this.particles.createNearMiss(data.x, data.y, this.palette.css('accent'));
            this._checkLevelProgression();
        });
    }

    // ------------------------------------------------------------------
    // State transitions
    // ------------------------------------------------------------------

    start(mode = MODE.NORMAL) {
        this.audio.unlock();
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();

        this.mode = mode;
        let rng = Math.random;
        if (mode === MODE.DAILY) {
            rng = this.daily.start();
            this.ghost.load(this.daily.dateKey);
            this.ghost.start();
        } else {
            this.ghost.cancel();
        }

        this._resetWorld(rng);
        this.scoreManager.reset();
        this.combo.reset();
        this.effects.clear();
        this.particles.clear();
        this.runUnlocks = [];
        this.summary = null;
        this.pendingSave = null;

        this.state = STATE.PLAYING;
        this.input.captureKeys = true;
        this.audio.duck(false);

        this.ui.showHUD({
            daily: mode === MODE.DAILY,
            ghostScore: mode === MODE.DAILY && this.ghost.hasGhost() ? this.ghost.bestScore : 0
        });
        this.ui.updateScore(0, false);
        this.ui.updateSector(0, 0);
        this.ui.hideSectorBanner();

        this.acc = 0;
        this.last = performance.now();
        this._thrust();
    }

    pause() {
        if (this.state !== STATE.PLAYING) return;
        this.state = STATE.PAUSED;
        this.input.captureKeys = false;
        this.audio.duck(true);
        const cfg = getLevelConfig(this.levelIdx);
        this.ui.showPause(`${this.mode === MODE.DAILY ? 'Daily run' : 'Run'} · score ${this.scoreManager.getScore()} · ${cfg.name}`);
    }

    resume() {
        if (this.state !== STATE.PAUSED) return;
        this.ui.hidePause();
        if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
        this.state = STATE.PLAYING;
        this.input.captureKeys = true;
        this.audio.duck(false);
        this.acc = 0;
        this.last = performance.now();
    }

    goToMenu() {
        this.state = STATE.MENU;
        this.input.captureKeys = false;
        this.audio.duck(false);
        this.ghost.cancel();
        this.effects.clear();
        this.particles.clear();
        this.ui.hideGameOver();
        this._resetWorld(Math.random);
        this.ui.showMenu(this._menuData());
    }

    _resetWorld(rng) {
        this.levelIdx = 0;
        this.speed = LEVEL_CONFIG[0].speed;
        this.obstacles.setLevel(0);
        this.background.setLevel(0);
        this.palette.set(paletteFor(0));
        this.ui.setAccent(LEVEL_CONFIG[0].color);

        this.player.setShip(this.ships.getCurrentShip().id);
        this.player.reset();
        this.obstacles.setRng(rng);
        this.obstacles.reset();
    }

    _thrust() {
        this.player.jump();
        this.audio.playJump();
        if (navigator.vibrate && this.input.lastPointerType === 'touch') navigator.vibrate(8);
    }

    _checkLevelProgression() {
        const score = this.scoreManager.getScore();
        const newLevel = getLevelForScore(score);

        if (newLevel > this.levelIdx) {
            this.levelIdx = newLevel;
            const cfg = getLevelConfig(newLevel);
            this.obstacles.setLevel(newLevel);
            this.background.setLevel(newLevel);
            this.palette.set(paletteFor(newLevel));
            this.ui.setAccent(cfg.color);

            this.audio.playLevelUp();
            this.ui.showSectorBanner(newLevel);
            const { r, g, b } = hexToRgb(cfg.color);
            this.effects.flash(`${r},${g},${b}`, 0.22);

            this._announceUnlocks(this.ships.updateStats({ level: newLevel + 1 }));
        }

        this.ui.updateSector(this.levelIdx, score);
    }

    _announceUnlocks(ships) {
        for (const ship of ships) {
            this.runUnlocks.push(ship);
            this.audio.playUnlock();
            this.ui.toast(
                `<b>Ship unlocked</b>${escapeHtml(ship.name)}`,
                (c) => this._drawShipPreview(c, ship, 0.9)
            );
        }
    }

    _crash() {
        this.state = STATE.DYING;
        this.deathAt = performance.now();

        const score = this.scoreManager.getScore();
        const accent = this.palette.css('accent');

        this.audio.playCollision();
        this.effects.shake(16, 28);
        this.effects.flash('255,70,90', 0.32);
        this.particles.createExplosion(this.player.x, this.player.y, accent);

        let dailyResult = null;
        if (this.mode === MODE.DAILY) {
            dailyResult = this.daily.end(score);
            this.ghost.stop(score);
            if (dailyResult.justCompleted) {
                this.runUnlocks.push(...this.ships.updateStats({ dailyCompleted: true }));
            }
        }

        const prevBest = this.scoreManager.getHighScore();
        const isNewBest = this.scoreManager.checkHighScore();
        this.runUnlocks.push(...this.ships.updateStats({ score, level: this.levelIdx + 1 }));

        if (isNewBest && score > 0) {
            setTimeout(() => this.audio.playHighScore(), 350);
            this.effects.celebrate(this.canvas.width / 2, VIEW_H / 3);
        }

        // Leaderboard: auto-save once a pilot name exists, otherwise ask once
        let askName = false;
        if (this.leaderboard.qualifies(score)) {
            if (this.leaderboard.getPlayerName()) {
                this.pendingSave = this.leaderboard.submitScore(score, this.levelIdx + 1);
            } else {
                askName = true;
            }
        }

        this.summary = {
            score,
            best: this.scoreManager.getHighScore(),
            prevBest,
            isNewBest,
            levelIdx: this.levelIdx,
            daily: this.mode === MODE.DAILY,
            dailyResult,
            dailyAttempts: this.daily.attempts,
            combo: this.combo.getState(),
            unlocks: [...new Map(this.runUnlocks.map(s => [s.id, s])).values()],
            nextUnlock: this.ships.getNextUnlock(),
            askName
        };
    }

    _showResults(now) {
        this.state = STATE.GAMEOVER;
        this.input.captureKeys = false;
        this.retryArmedAt = now + RETRY_ARM_MS;
        this.ui.showGameOver(this.summary, (c, ship, zoom) => this._drawShipPreview(c, ship, zoom));
        setTimeout(() => {
            if (this.state === STATE.GAMEOVER) this.ui.armRetryHint();
        }, RETRY_ARM_MS);
        this.pendingSave?.then(result => {
            if (this.state === STATE.GAMEOVER) this.ui.showSaved(result);
            this.ui.updateMenu(this._menuData());
        });
    }

    // ------------------------------------------------------------------
    // Menu data, hangar, ranks
    // ------------------------------------------------------------------

    _menuData() {
        const ships = this.ships.getAllShips();
        const top = this.leaderboard.getEntries()[0];
        return {
            best: this.scoreManager.getHighScore(),
            shipName: this.ships.getCurrentShip().name,
            daily: this.daily.getInfo(),
            shipsUnlocked: ships.filter(s => s.isUnlocked).length,
            shipsTotal: ships.length,
            ranksLabel: top ? `#1 · ${top.score}` : 'Top 10'
        };
    }

    _selectShip(id) {
        if (!this.ships.selectShip(id)) return;
        this.player.setShip(id);
        if (this.ui.topSheet() === 'hangar') this._refreshHangar();
        this.ui.updateMenu(this._menuData());
    }

    _refreshHangar() {
        this.ui.renderHangar(this.ships.getAllShips(), (c, ship, zoom) => this._drawShipPreview(c, ship, zoom));
    }

    _refreshRanks() {
        this.ui.renderRanks(this.leaderboard.getEntries(), {
            playerName: this.leaderboard.getPlayerName(),
            online: this.leaderboard.isOnline
        });
    }

    /** Draw a ship into a DOM canvas at device resolution */
    _drawShipPreview(canvas, ship, zoom = 1) {
        const dpr = Math.min(window.devicePixelRatio || 1, 2);
        const w = canvas.clientWidth || 72;
        const h = canvas.clientHeight || 48;
        canvas.width = Math.round(w * dpr);
        canvas.height = Math.round(h * dpr);
        const ctx = canvas.getContext('2d');
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.translate(w / 2 + 2 * zoom, h / 2);
        ctx.scale(zoom, zoom);
        ctx.shadowBlur = 16;
        ctx.shadowColor = ship.colors?.accent || '#4ade80';
        ship.draw(ctx, '#4ade80');
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 1;
    }

    // ------------------------------------------------------------------
    // Loop
    // ------------------------------------------------------------------

    _frame(now) {
        requestAnimationFrame(this._frame);

        let elapsed = now - this.last;
        this.last = now;
        if (elapsed > MAX_FRAME_MS || elapsed < 0) elapsed = TICK_MS;

        if (this.state === STATE.DYING && now - this.deathAt >= DEATH_SLOWMO_MS) {
            this._showResults(now);
        }

        if (this.state !== STATE.PAUSED) {
            this.acc += elapsed * (this.state === STATE.DYING ? DEATH_TIME_SCALE : 1);
            let steps = 0;
            while (this.acc >= TICK_MS) {
                this._step();
                this.acc -= TICK_MS;
                if (++steps >= 8) { this.acc = 0; break; }
            }
        }

        this._render(this.state === STATE.PAUSED ? 1 : this.acc / TICK_MS);

        if (this.state === STATE.PLAYING) {
            this.ui.updateComboMeter(this.combo.getWindow());
        }
    }

    _step() {
        this.ticks++;
        this.palette.tick();

        const alive = this.state === STATE.PLAYING || this.state === STATE.MENU;
        const worldMoving = alive || this.state === STATE.DYING;
        // Sector speed-ups ease in over a few seconds instead of snapping
        if (worldMoving) {
            this.speed += (getLevelConfig(this.levelIdx).speed - this.speed) * SPEED_BLEND;
        }
        const speed = this.speed;

        if (this.state === STATE.MENU) this._autopilot();

        if (alive) this.player.update(speed, this.obstacles.gravityAt(this.player.x));
        this.obstacles.score = this.state === STATE.PLAYING ? this.scoreManager.getScore() : null;
        if (worldMoving) this.obstacles.update(alive ? this.player : null, speed);

        if (this.state === STATE.PLAYING) {
            this.combo.update();
            if (this.mode === MODE.DAILY) {
                this.ghost.record(this.player.y, this.player.rotation);
                this.ghost.update();
            }
        }

        this.background.update(worldMoving ? speed : 0);
        this.particles.update();
        this.effects.update();

        if (this.attractCrashed) {
            this.attractCrashed = false;
            this.particles.createExplosion(this.player.x, this.player.y, this.palette.css('accent'));
            this.player.reset();
            this.obstacles.reset();
        }
    }

    /** Simple autopilot for the menu's attract mode */
    _autopilot() {
        const next = this.obstacles.nextTarget(this.player.x);
        const target = next && next.x < this.player.x + 420 ? next.y + 18 : VIEW_H * 0.55;
        if (this.player.y > target && this.player.velocity > -2) {
            this.player.jump();
        }
    }

    _render(alpha) {
        const ctx = this.ctx;
        const c = this.canvas;
        const worldAlpha = this.state === STATE.GAMEOVER ? 1 : alpha;

        c.screenSpace();
        this.background.drawScreen(ctx, this.palette);

        c.worldSpace(this.effects.shakeX, this.effects.shakeY);
        // Clip to the window, not the playfield: on tall screens the columns
        // continue past the rails into the bands, so nothing looks cropped
        ctx.save();
        ctx.beginPath();
        ctx.rect(-c.offsetX / c.scale, -c.offsetY / c.scale, c.cssW / c.scale, c.cssH / c.scale);
        ctx.clip();

        this.background.drawField(ctx, this.palette);
        const pulse = 0.5 + Math.sin(this.ticks * 0.12) * 0.5;
        this.obstacles.draw(ctx, worldAlpha, this.palette, pulse);
        if (this.mode === MODE.DAILY && this.state === STATE.PLAYING) this.ghost.draw(ctx, alpha);
        this.particles.draw(ctx);
        if (this.state !== STATE.DYING && this.state !== STATE.GAMEOVER) {
            this.player.draw(ctx, worldAlpha, this.palette.css('accent'));
        }
        ctx.restore();

        this.background.drawRails(ctx, this.palette);
        this.effects.drawConfetti(ctx);

        c.screenSpace();
        this.effects.drawFlash(ctx, c.cssW, c.cssH);
    }

    destroy() {
        this.canvas.destroy();
        this.input.destroy();
        EventBus.clear();
    }
}
