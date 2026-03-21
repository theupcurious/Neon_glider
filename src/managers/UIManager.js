/**
 * UIManager - Screen, HUD, and modal management
 * Handles all UI states including ship selection, leaderboard, and combos
 */

import { getLevelConfig } from '../config/LevelConfig.js';

export class UIManager {
    constructor() {
        // Cache DOM elements
        this.elements = {
            startScreen: document.getElementById('startScreen'),
            gameOverScreen: document.getElementById('gameOverScreen'),
            pauseScreen: document.getElementById('pauseScreen'),
            hud: document.getElementById('hud'),
            scoreDisplay: document.getElementById('scoreDisplay'),
            levelDisplay: document.getElementById('levelDisplay'),
            levelNotif: document.getElementById('levelNotif'),
            levelTitle: document.getElementById('levelTitle'),
            finalScore: document.getElementById('finalScore'),
            bestScore: document.getElementById('bestScore'),
            retryBtn: document.getElementById('retryBtn'),
            resumeBtn: document.getElementById('resumeBtn'),
            comboDisplay: document.getElementById('comboDisplay'),
            comboText: document.getElementById('comboText'),
            shipSelector: document.getElementById('shipSelector'),
            shipGrid: document.getElementById('shipGrid'),
            dailyBtn: document.getElementById('dailyBtn'),
            dailyInfo: document.getElementById('dailyInfo'),
            leaderboardList: document.getElementById('leaderboardList'),
            nameInput: document.getElementById('nameInput'),
            nameModal: document.getElementById('nameModal'),
            newHighScore: document.getElementById('newHighScore'),
            modeIndicator: document.getElementById('modeIndicator'),
            ghostIndicator: document.getElementById('ghostIndicator')
        };

        this.onRetry = null;
        this.onResume = null;
        this.comboTimeout = null;
        this._lastScore = 0;
        this._lastHighScore = 0;

        this._bindButtons();
    }

    /**
     * Bind button event listeners
     * @private
     */
    _bindButtons() {
        // Retry button
        if (this.elements.retryBtn) {
            const handleRetry = (e) => {
                e.stopPropagation();
                if (this.onRetry) this.onRetry();
            };
            this.elements.retryBtn.addEventListener('click', handleRetry);
            this.elements.retryBtn.addEventListener('touchstart', handleRetry);
        }

        // Resume button
        if (this.elements.resumeBtn) {
            const handleResume = (e) => {
                e.stopPropagation();
                if (this.onResume) this.onResume();
            };
            this.elements.resumeBtn.addEventListener('click', handleResume);
            this.elements.resumeBtn.addEventListener('touchstart', handleResume);
        }

        // Share button
        const shareBtn = document.getElementById('shareBtn');
        if (shareBtn) {
            shareBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                this._share(shareBtn);
            });
        }

        // Show Upcurious link on start/game over screens
        const upcuriousLink = document.getElementById('upcuriousLink');
        if (upcuriousLink) {
            upcuriousLink.classList.remove('hidden');
        }
    }

    /**
     * Set retry callback
     * @param {Function} callback
     */
    setRetryCallback(callback) {
        this.onRetry = callback;
    }

    /**
     * Set resume callback
     * @param {Function} callback
     */
    setResumeCallback(callback) {
        this.onResume = callback;
    }

    /**
     * Initialize ship selector
     * @param {ShipManager} shipManager
     * @param {Function} onSelect
     */
    initShipSelector(shipManager, onSelect) {
        if (!this.elements.shipGrid) return;

        const ships = shipManager.getAllShips();
        this.elements.shipGrid.innerHTML = '';

        ships.forEach(ship => {
            const shipEl = document.createElement('div');
            shipEl.className = `ship-option ${ship.isUnlocked ? '' : 'locked'} ${ship.isSelected ? 'selected' : ''}`;
            shipEl.dataset.shipId = ship.id;

            shipEl.innerHTML = `
                <div class="ship-preview" id="preview-${ship.id}"></div>
                <div class="ship-name">${ship.name}</div>
                ${ship.isUnlocked ? '' : `<div class="ship-lock">🔒 ${ship.unlockCondition?.label || ''}</div>`}
            `;

            if (ship.isUnlocked) {
                shipEl.addEventListener('click', () => {
                    // Remove selected from all
                    this.elements.shipGrid.querySelectorAll('.ship-option').forEach(el => {
                        el.classList.remove('selected');
                    });
                    shipEl.classList.add('selected');
                    onSelect(ship.id);
                });
            }

            this.elements.shipGrid.appendChild(shipEl);

            // Draw ship preview
            this._drawShipPreview(ship, `preview-${ship.id}`);
        });
    }

    /**
     * Draw ship preview in a container
     * @private
     */
    _drawShipPreview(ship, containerId) {
        const container = document.getElementById(containerId);
        if (!container) return;

        const canvas = document.createElement('canvas');
        canvas.width = 60;
        canvas.height = 40;
        container.appendChild(canvas);

        const ctx = canvas.getContext('2d');
        ctx.translate(35, 20);
        ctx.scale(0.8, 0.8);

        if (ship.draw && typeof ship.draw === 'function') {
            ship.draw(ctx, '#4ade80');
        }
    }

    /**
     * Initialize daily challenge button
     * @param {DailyChallenge} dailyChallenge
     * @param {Function} onStart
     */
    initDailyChallenge(dailyChallenge, onStart) {
        if (!this.elements.dailyBtn) return;

        const info = dailyChallenge.getInfo();

        if (this.elements.dailyInfo) {
            this.elements.dailyInfo.innerHTML = `
                <span class="daily-date">${info.date}</span>
                ${info.todaysBest > 0 ? `<span class="daily-best">Best: ${info.todaysBest}</span>` : ''}
                ${info.completed ? '<span class="daily-complete">✓</span>' : ''}
            `;
        }

        this.elements.dailyBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            onStart();
        });
    }

    /**
     * Show start screen
     */
    showStartScreen() {
        this.elements.startScreen?.classList.remove('hidden');
        this.elements.gameOverScreen?.classList.add('hidden');
        this.elements.pauseScreen?.classList.add('hidden');
        this.elements.hud?.classList.add('hidden');
    }

    /**
     * Show game playing UI
     * @param {string} mode - Game mode ('normal' or 'daily')
     */
    showPlayingUI(mode = 'normal') {
        this.elements.startScreen?.classList.add('hidden');
        this.elements.gameOverScreen?.classList.add('hidden');
        this.elements.pauseScreen?.classList.add('hidden');
        this.elements.hud?.classList.remove('hidden');

        // Show mode indicator for daily challenge
        if (this.elements.modeIndicator) {
            if (mode === 'daily') {
                this.elements.modeIndicator.textContent = '🎯 DAILY CHALLENGE';
                this.elements.modeIndicator.classList.remove('hidden');
            } else {
                this.elements.modeIndicator.classList.add('hidden');
            }
        }
    }

    /**
     * Show pause screen
     */
    showPauseScreen() {
        this.elements.pauseScreen?.classList.remove('hidden');
    }

    /**
     * Hide pause screen
     */
    hidePauseScreen() {
        this.elements.pauseScreen?.classList.add('hidden');
    }

    /**
     * Show game over screen
     * @param {number} score - Final score
     * @param {number} highScore - High score
     * @param {boolean} isNewHighScore - Whether this is a new high score
     * @param {Object} comboState - Combo system state
     * @param {string} mode - Game mode
     */
    showGameOver(score, highScore, isNewHighScore = false, comboState = null, mode = 'normal') {
        this._lastScore = score;
        this._lastHighScore = highScore;

        this.elements.hud?.classList.add('hidden');
        this.elements.gameOverScreen?.classList.remove('hidden');

        if (this.elements.finalScore) {
            this.elements.finalScore.innerText = score;
        }
        if (this.elements.bestScore) {
            this.elements.bestScore.innerText = highScore;
        }

        // New high score indicator
        if (this.elements.newHighScore) {
            if (isNewHighScore) {
                this.elements.newHighScore.classList.remove('hidden');
                this.elements.newHighScore.classList.add('celebration');
            } else {
                this.elements.newHighScore.classList.add('hidden');
            }
        }

        // Show combo stats if available
        if (comboState && comboState.maxCombo > 0) {
            const comboStats = document.getElementById('comboStats');
            if (comboStats) {
                comboStats.innerHTML = `
                    <div class="stat">
                        <span class="stat-label">Max Combo</span>
                        <span class="stat-value">${comboState.maxCombo}x</span>
                    </div>
                    <div class="stat">
                        <span class="stat-label">Bonus Points</span>
                        <span class="stat-value">+${comboState.bonusPoints}</span>
                    </div>
                `;
                comboStats.classList.remove('hidden');
            }
        }
    }

    /**
     * Show name input modal for leaderboard
     * @param {LeaderboardManager} leaderboardManager
     * @param {Function} onSubmit
     */
    showNameInput(leaderboardManager, onSubmit) {
        if (!this.elements.nameModal) return;

        const existingName = leaderboardManager.getPlayerName();
        if (this.elements.nameInput) {
            this.elements.nameInput.value = existingName;
        }

        this.elements.nameModal.classList.remove('hidden');

        const submitBtn = document.getElementById('submitScoreBtn');
        if (submitBtn) {
            submitBtn.onclick = async () => {
                const name = this.elements.nameInput?.value.trim();
                if (name) {
                    leaderboardManager.setPlayerName(name);
                    await leaderboardManager.submitScore(
                        parseInt(this.elements.finalScore?.innerText || '0'),
                        1
                    );
                    this.elements.nameModal?.classList.add('hidden');
                    onSubmit(true);
                }
            };
        }

        const skipBtn = document.getElementById('skipScoreBtn');
        if (skipBtn) {
            skipBtn.onclick = () => {
                this.elements.nameModal?.classList.add('hidden');
                onSubmit(false);
            };
        }
    }

    /**
     * Update leaderboard display
     * @param {Array} entries
     */
    updateLeaderboard(entries) {
        if (!this.elements.leaderboardList) return;

        if (!entries || entries.length === 0) {
            this.elements.leaderboardList.innerHTML = '<div class="no-scores">No scores yet!</div>';
            return;
        }

        this.elements.leaderboardList.innerHTML = entries.map((entry, i) => `
            <div class="leaderboard-entry ${entry.isPlayer ? 'player' : ''}">
                <span class="rank">${i + 1}</span>
                <span class="name">${entry.name}</span>
                <span class="score">${entry.score}</span>
            </div>
        `).join('');
    }

    /**
     * Update score display
     * @param {number} score - Current score
     */
    updateScore(score) {
        if (this.elements.scoreDisplay) {
            this.elements.scoreDisplay.innerText = score;
            this.elements.scoreDisplay.style.transform = "scale(1.3)";
            setTimeout(() => {
                this.elements.scoreDisplay.style.transform = "scale(1)";
            }, 150);
        }
    }

    /**
     * Update level display
     * @param {number} levelIdx - Current level index
     */
    updateLevel(levelIdx) {
        const config = getLevelConfig(levelIdx);

        if (this.elements.levelDisplay) {
            this.elements.levelDisplay.innerText = `${config.id} // ${config.name}`;
            this.elements.levelDisplay.style.color = config.color;
        }
    }

    /**
     * Show level transition notification
     * @param {number} levelIdx - New level index
     */
    showLevelNotification(levelIdx) {
        const config = getLevelConfig(levelIdx);

        if (this.elements.levelTitle) {
            this.elements.levelTitle.innerText = config.name;
            this.elements.levelTitle.style.color = config.color;
            this.elements.levelTitle.style.textShadow = `0 0 25px ${config.color}`;
        }

        if (this.elements.levelNotif) {
            this.elements.levelNotif.style.opacity = '1';
            this.elements.levelNotif.style.transform = 'scale(1.1)';

            setTimeout(() => {
                this.elements.levelNotif.style.opacity = '0';
                this.elements.levelNotif.style.transform = 'scale(1)';
            }, 2000);
        }
    }

    /**
     * Show combo notification
     * @param {Object} comboData
     */
    showCombo(comboData) {
        if (!this.elements.comboDisplay) return;

        // Clear existing timeout
        if (this.comboTimeout) {
            clearTimeout(this.comboTimeout);
        }

        const multiplierText = comboData.multiplier > 1 ? `${comboData.multiplier}x` : '';

        if (this.elements.comboText) {
            this.elements.comboText.innerHTML = `
                <span class="combo-count">${comboData.combo}</span>
                <span class="combo-label">NEAR MISS!</span>
                ${multiplierText ? `<span class="combo-multi">${multiplierText}</span>` : ''}
            `;
        }

        this.elements.comboDisplay.classList.remove('hidden');
        this.elements.comboDisplay.style.opacity = '1';
        this.elements.comboDisplay.style.transform = `scale(${1 + comboData.intensity * 0.3})`;

        this.comboTimeout = setTimeout(() => {
            this.elements.comboDisplay.style.opacity = '0';
            this.elements.comboDisplay.style.transform = 'scale(1)';
            setTimeout(() => {
                this.elements.comboDisplay?.classList.add('hidden');
            }, 300);
        }, 1000);
    }

    /**
     * Generate and copy a share card to clipboard
     * @private
     */
    async _share(btn) {
        const score = this._lastScore;
        const best = this._lastHighScore;
        const canvas = document.getElementById('shareCanvas');
        if (!canvas) return;

        const W = 1200, H = 630;
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');

        // Background
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(0, 0, W, H);

        // Scanline grid
        ctx.strokeStyle = 'rgba(74,222,128,0.05)';
        ctx.lineWidth = 1;
        for (let y = 0; y < H; y += 30) {
            ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke();
        }
        for (let x = 0; x < W; x += 30) {
            ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke();
        }

        // Neon green glow title
        ctx.save();
        ctx.shadowColor = '#4ade80';
        ctx.shadowBlur = 60;
        ctx.fillStyle = '#4ade80';
        ctx.font = 'bold 110px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('NEON GLIDER', W / 2, 220);
        ctx.restore();

        // Subtitle
        ctx.fillStyle = '#06b6d4';
        ctx.font = '28px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.letterSpacing = '0.3em';
        ctx.fillText('STARFIGHTER PROTOCOL', W / 2, 275);

        // Divider
        ctx.strokeStyle = 'rgba(255,255,255,0.15)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(W / 2 - 200, 320);
        ctx.lineTo(W / 2 + 200, 320);
        ctx.stroke();

        // Score
        ctx.save();
        ctx.shadowColor = '#4ade80';
        ctx.shadowBlur = 30;
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 120px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(score, W / 2, 470);
        ctx.restore();

        ctx.fillStyle = 'rgba(255,255,255,0.4)';
        ctx.font = '22px "Space Grotesk", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('SCORE', W / 2, 510);

        // Best score (if different)
        if (score === best) {
            ctx.fillStyle = '#facc15';
            ctx.font = 'bold 20px "Space Grotesk", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText('🏆 NEW HIGH SCORE', W / 2, 555);
        } else {
            ctx.fillStyle = 'rgba(255,255,255,0.3)';
            ctx.font = '18px "Space Grotesk", sans-serif';
            ctx.textAlign = 'center';
            ctx.fillText(`BEST: ${best}`, W / 2, 555);
        }

        // Upcurious attribution
        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.font = '18px "Space Grotesk", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('by Upcurious', W - 40, H - 30);

        const originalText = btn.textContent;
        try {
            canvas.toBlob(async (blob) => {
                try {
                    await navigator.clipboard.write([
                        new ClipboardItem({ 'image/png': blob })
                    ]);
                    btn.textContent = '✓ Copied!';
                } catch {
                    // Fallback: download the image
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `neonglider-score-${score}.png`;
                    a.click();
                    URL.revokeObjectURL(url);
                    btn.textContent = '✓ Saved!';
                }
                setTimeout(() => { btn.textContent = originalText; }, 2500);
            }, 'image/png');
        } catch {
            btn.textContent = 'Failed';
            setTimeout(() => { btn.textContent = originalText; }, 2000);
        }
    }

    /**
     * Create screen flash effect
     */
    flashScreen() {
        const flash = document.createElement('div');
        Object.assign(flash.style, {
            position: 'fixed',
            top: '0',
            left: '0',
            width: '100%',
            height: '100%',
            backgroundColor: 'white',
            opacity: '0.3',
            transition: 'opacity 0.5s',
            pointerEvents: 'none',
            zIndex: '100'
        });
        document.body.appendChild(flash);

        requestAnimationFrame(() => {
            flash.style.opacity = '0';
            setTimeout(() => flash.remove(), 500);
        });
    }
}
