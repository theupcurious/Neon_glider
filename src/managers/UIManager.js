/**
 * UIManager - Menu, sheets (hangar, ranks, settings, pause, results), HUD,
 * toasts and the share card. Holds no game state of its own: GameEngine
 * pushes data in and receives intents through `handlers`.
 */

import { getLevelConfig, LEVEL_CONFIG, LEVEL_THRESHOLDS } from '../config/LevelConfig.js';
import { escapeHtml } from '../utils/color.js';

const $ = (id) => document.getElementById(id);
const pad2 = (n) => String(n).padStart(2, '0');

export class UIManager {
    /**
     * @param {Object} handlers - { play, daily, resume, restart, menu, selectShip,
     *                              saveName, settingChange, toggleMute }
     */
    constructor(handlers) {
        this.h = handlers;
        this.sheetStack = [];
        this.lastSummary = null;
        this._bannerTimer = null;
        this._lastCombo = 0;

        this.el = {
            menu: $('menu'), hud: $('hud'), score: $('score'),
            sectorLabel: $('sectorLabel'), sectorBar: $('sectorBar'), sectorNext: $('sectorNext'),
            combo: $('combo'), comboCount: $('comboCount'), comboBonus: $('comboBonus'), comboMeter: $('comboMeter'),
            banner: $('sectorBanner'), bannerEyebrow: $('sectorEyebrow'), bannerName: $('sectorName'),
            toasts: $('toasts'),
            pauseBtn: $('pauseBtn'), muteBtn: $('muteBtn'), settingsBtn: $('settingsBtn'),
            dailyBadge: $('dailyBadge'), ghostBadge: $('ghostBadge'), ghostText: $('ghostText'),
            menuBest: $('menuBest'), menuShip: $('menuShip'),
            dailyBtn: $('dailyBtn'), dailyInfo: $('dailyInfo'), hangarInfo: $('hangarInfo'), ranksInfo: $('ranksInfo'),
            shipGrid: $('shipGrid'), hangarCount: $('hangarCount'),
            rankList: $('rankList'), ranksMode: $('ranksMode'), pilotForm: $('pilotForm'), pilotInput: $('pilotInput'),
            musicRange: $('musicRange'), sfxRange: $('sfxRange'), muteToggle: $('muteToggle'), shakeToggle: $('shakeToggle'),
            pauseInfo: $('pauseInfo'),
            gameover: $('gameover'), goEyebrow: $('goEyebrow'), goScore: $('goScore'), goVerdict: $('goVerdict'),
            goBest: $('goBest'), goNear: $('goNear'), goCombo: $('goCombo'), goBonus: $('goBonus'),
            goUnlocks: $('goUnlocks'), goNext: $('goNext'), goNextName: $('goNextName'), goNextText: $('goNextText'), goNextBar: $('goNextBar'),
            nameForm: $('nameForm'), nameInput: $('nameInput'), goSaved: $('goSaved'),
            retryHint: $('retryHint'), shareBtn: $('shareBtn')
        };

        this._bind();
    }

    _bind() {
        const on = (id, fn) => $(id)?.addEventListener('click', (e) => { e.stopPropagation(); fn(e); });

        on('playBtn', () => this.h.play());
        on('dailyBtn', () => this.h.daily());
        on('hangarBtn', () => this.openSheet('hangar'));
        on('ranksBtn', () => this.openSheet('ranks'));
        on('settingsBtn', () => this.openSheet('settings'));
        on('pauseSettingsBtn', () => this.openSheet('settings'));
        on('pauseBtn', () => this.h.pause());
        on('muteBtn', () => this.h.toggleMute());
        on('resumeBtn', () => this.h.resume());
        on('restartBtn', () => this.h.restart());
        on('pauseMenuBtn', () => this.h.menu());
        on('retryBtn', () => this.h.restart());
        on('menuBtn', () => this.h.menu());
        on('shareBtn', () => this._share());

        document.querySelectorAll('[data-close]').forEach(btn =>
            btn.addEventListener('click', (e) => { e.stopPropagation(); this.closeSheet(); }));

        this.el.pilotForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = this.h.saveName(this.el.pilotInput.value);
            this.el.pilotInput.value = name;
            this.el.pilotInput.blur();
        });

        this.el.nameForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const value = this.el.nameInput.value.trim();
            if (!value) { this.el.nameInput.focus(); return; }
            this.el.nameInput.blur();
            const result = await this.h.submitRunName(value);
            this.el.nameForm.hidden = true;
            this.showSaved(result);
        });

        this.el.musicRange.addEventListener('input', (e) => this.h.settingChange('music', parseFloat(e.target.value)));
        this.el.sfxRange.addEventListener('input', (e) => this.h.settingChange('sfx', parseFloat(e.target.value)));
        this.el.muteToggle.addEventListener('change', (e) => this.h.settingChange('muted', e.target.checked));
        this.el.shakeToggle.addEventListener('change', (e) => this.h.settingChange('shake', e.target.checked));
    }

    // ---------- Global chrome ----------

    setAccent(hex) {
        document.documentElement.style.setProperty('--accent', hex);
    }

    setPlaying(playing) {
        document.body.classList.toggle('playing', playing);
        this.el.pauseBtn.hidden = !playing;
    }

    syncSettings(values) {
        this.el.musicRange.value = values.music;
        this.el.sfxRange.value = values.sfx;
        this.el.muteToggle.checked = values.muted;
        this.el.shakeToggle.checked = values.shake;
        this.el.muteBtn.setAttribute('aria-pressed', String(values.muted));
        this.el.muteBtn.setAttribute('aria-label', values.muted ? 'Unmute sound' : 'Mute sound');
    }

    // ---------- Sheets ----------

    openSheet(id) {
        const top = this.sheetStack[this.sheetStack.length - 1];
        if (top === id) return;
        if (top) $(top).hidden = true;
        this.sheetStack.push(id);
        $(id).hidden = false; // visible first so preview canvases have a size
        if (id === 'hangar') this.h.refreshHangar();
        if (id === 'ranks') this.h.refreshRanks();
        this._focusFirst($(id));
    }

    closeSheet() {
        const id = this.sheetStack.pop();
        if (id) $(id).hidden = true;
        const prev = this.sheetStack[this.sheetStack.length - 1];
        if (prev) {
            $(prev).hidden = false;
            this._focusFirst($(prev));
        } else {
            this.h.sheetsClosed?.();
        }
        return id;
    }

    closeAllSheets() {
        while (this.sheetStack.length) $(this.sheetStack.pop()).hidden = true;
    }

    topSheet() {
        return this.sheetStack[this.sheetStack.length - 1] || null;
    }

    _focusFirst(root) {
        // Only move focus for keyboard users; avoids popping mobile keyboards
        if (!this._keyboardUser) return;
        const target = root.querySelector('.btn-primary, button');
        target?.focus({ preventScroll: true });
    }

    markKeyboardUser(isKeyboard) {
        this._keyboardUser = isKeyboard;
    }

    // ---------- Menu ----------

    showMenu(data) {
        this.closeAllSheets();
        this.setPlaying(false);
        this.el.hud.hidden = true;
        this.el.dailyBadge.hidden = true;
        this.el.ghostBadge.hidden = true;
        this.el.menu.hidden = false;
        this.el.menu.classList.remove('leaving');
        this.updateMenu(data);
        if (this._keyboardUser) $('playBtn').focus({ preventScroll: true });
    }

    updateMenu({ best, shipName, daily, shipsUnlocked, shipsTotal, ranksLabel }) {
        this.el.menuBest.textContent = best;
        this.el.menuShip.textContent = shipName;
        this.el.dailyInfo.textContent = daily.best > 0
            ? `${daily.label} · best ${daily.best}`
            : `${daily.label} · ${daily.hoursLeft}h left`;
        this.el.dailyBtn.classList.toggle('done', daily.completed);
        this.el.dailyBtn.setAttribute('aria-label',
            `Daily run, ${daily.label}${daily.best ? `, best ${daily.best}` : ''}${daily.completed ? ', cleared' : ''}`);
        this.el.hangarInfo.textContent = `${shipsUnlocked} / ${shipsTotal} ships`;
        this.el.ranksInfo.textContent = ranksLabel;
    }

    hideMenu() {
        this.el.menu.hidden = true;
    }

    // ---------- Hangar ----------

    renderHangar(ships, drawPreview) {
        const unlocked = ships.filter(s => s.isUnlocked).length;
        this.el.hangarCount.textContent = `${unlocked} / ${ships.length}`;
        this.el.shipGrid.innerHTML = '';

        for (const ship of ships) {
            const card = document.createElement('button');
            card.type = 'button';
            card.className = `ship-card${ship.isUnlocked ? '' : ' locked'}${ship.isSelected ? ' selected' : ''}`;
            card.setAttribute('aria-pressed', String(ship.isSelected));
            if (!ship.isUnlocked) card.setAttribute('aria-disabled', 'true');

            const canvas = document.createElement('canvas');
            card.appendChild(canvas);

            const badge = ship.isSelected
                ? '<span class="badge"><svg class="icon"><use href="#i-check"/></svg>Equipped</span>'
                : ship.isUnlocked ? '' : '<span class="badge"><svg class="icon"><use href="#i-lock"/></svg>Locked</span>';

            card.insertAdjacentHTML('beforeend', `
                ${badge}
                <span class="ship-name">${escapeHtml(ship.name)}</span>
                ${ship.isUnlocked
                    ? `<span class="ship-desc">${escapeHtml(ship.description)}</span>`
                    : `<span class="lock-text">${escapeHtml(ship.unlockCondition.label)}</span>
                       <div class="bar"><div style="width:${Math.round(ship.progress.value * 100)}%"></div></div>
                       <span class="ship-desc">${escapeHtml(ship.progress.text)}</span>`}
            `);

            if (ship.isUnlocked) {
                card.addEventListener('click', (e) => {
                    e.stopPropagation();
                    this.h.selectShip(ship.id);
                });
            }

            this.el.shipGrid.appendChild(card);
            drawPreview(canvas, ship, 1.6);
        }
    }

    // ---------- Ranks ----------

    renderRanks(entries, { playerName, online }) {
        this.el.ranksMode.textContent = online ? 'Global' : 'This device';
        this.el.pilotInput.value = playerName || '';

        if (!entries.length) {
            this.el.rankList.innerHTML = '<li class="empty">No runs yet. Score a point to get on the board.</li>';
            return;
        }

        this.el.rankList.innerHTML = entries.map(e => `
            <li class="${e.isPlayer ? 'me' : ''}">
                <span class="rank">${pad2(e.rank)}</span>
                <span class="name">${escapeHtml(e.name)}</span>
                <span class="sector">${escapeHtml(getLevelConfig(Math.max(0, e.level - 1)).name)}</span>
                <span class="score">${Number(e.score) || 0}</span>
            </li>
        `).join('');
    }

    // ---------- HUD ----------

    showHUD({ daily, ghostScore }) {
        this.hideMenu();
        this.closeAllSheets();
        this.el.gameover.hidden = true;
        this.setPlaying(true);
        this.el.hud.hidden = false;
        this.el.combo.hidden = true;
        this.el.dailyBadge.hidden = !daily;
        this.el.ghostBadge.hidden = !ghostScore;
        if (ghostScore) this.el.ghostText.textContent = `Ghost ${ghostScore}`;
        this.el.score.textContent = '0';
        this._lastCombo = 0;
    }

    updateScore(score, bump = true) {
        this.el.score.textContent = score;
        if (bump) {
            this.el.score.classList.remove('bump');
            void this.el.score.offsetWidth;
            this.el.score.classList.add('bump');
        }
    }

    updateSector(levelIdx, score) {
        const cfg = getLevelConfig(levelIdx);
        this.el.sectorLabel.textContent = `${pad2(cfg.id)} · ${cfg.name}`;

        const prev = levelIdx === 0 ? 0 : LEVEL_THRESHOLDS[levelIdx - 1].minScore;
        const next = LEVEL_THRESHOLDS[levelIdx];
        if (next) {
            const pct = Math.max(0, Math.min(1, (score - prev) / (next.minScore - prev)));
            this.el.sectorBar.style.width = `${pct * 100}%`;
            this.el.sectorNext.textContent = `${LEVEL_CONFIG[next.level].name} at ${next.minScore}`;
        } else {
            this.el.sectorBar.style.width = '100%';
            this.el.sectorNext.textContent = 'Final sector';
        }
    }

    showSectorBanner(levelIdx) {
        const cfg = getLevelConfig(levelIdx);
        this.el.bannerEyebrow.textContent = `Entering sector ${pad2(cfg.id)}`;
        this.el.bannerName.textContent = cfg.name;
        $('sectorTip').innerHTML = `<b>${escapeHtml(cfg.mechanic)}</b> · ${escapeHtml(cfg.tip)}`;
        this.el.banner.classList.add('show');
        clearTimeout(this._bannerTimer);
        this._bannerTimer = setTimeout(() => this.el.banner.classList.remove('show'), 2600);
    }

    hideSectorBanner() {
        clearTimeout(this._bannerTimer);
        this.el.banner.classList.remove('show');
    }

    comboHit(result) {
        this.el.combo.hidden = false;
        this.el.comboCount.textContent = `×${result.combo}`;
        this.el.comboBonus.textContent = `+${result.bonus}`;
        this.el.combo.classList.remove('pop');
        void this.el.combo.offsetWidth;
        this.el.combo.classList.add('pop');
    }

    /** Called every rendered frame with 0..1 of the combo window left */
    updateComboMeter(windowLeft) {
        if (windowLeft <= 0) {
            if (!this.el.combo.hidden) this.el.combo.hidden = true;
            return;
        }
        this.el.comboMeter.style.transform = `scaleX(${windowLeft.toFixed(3)})`;
    }

    // ---------- Toasts ----------

    toast(html, drawShip) {
        const t = document.createElement('div');
        t.className = 'toast';
        if (drawShip) {
            const c = document.createElement('canvas');
            t.appendChild(c);
            drawShip(c);
        }
        const body = document.createElement('div');
        body.innerHTML = html;
        t.appendChild(body);
        this.el.toasts.appendChild(t);
        setTimeout(() => {
            t.classList.add('out');
            setTimeout(() => t.remove(), 320);
        }, 2600);
    }

    // ---------- Pause ----------

    showPause(info) {
        this.el.pauseInfo.textContent = info;
        this.openSheet('pause');
    }

    hidePause() {
        this.closeAllSheets();
    }

    // ---------- Results ----------

    showGameOver(s, drawPreview) {
        this.lastSummary = s;
        this.setPlaying(false);
        this.el.hud.hidden = true;
        this.el.combo.hidden = true;
        this.el.dailyBadge.hidden = true;
        this.el.ghostBadge.hidden = true;
        this.hideSectorBanner();
        this.closeAllSheets();

        const cfg = getLevelConfig(s.levelIdx);
        this.el.goEyebrow.textContent = `${s.daily ? 'Daily run' : 'Ship destroyed'} · Sector ${pad2(cfg.id)} ${cfg.name}`;
        this.el.goScore.textContent = s.score;

        const v = this.el.goVerdict;
        v.classList.remove('best');
        if (s.daily) {
            if (s.dailyResult.isNewBest && s.score > 0) {
                v.textContent = "New daily best";
                v.classList.add('best');
            } else {
                v.textContent = `Today's best ${s.dailyResult.best} · attempt ${s.dailyAttempts}`;
            }
        } else if (s.isNewBest && s.score > 0) {
            v.textContent = 'New best';
            v.classList.add('best');
        } else if (s.best - s.score <= 5 && s.score > 0) {
            v.textContent = `${s.best - s.score === 0 ? 'Tied your best' : `${s.best - s.score} short of your best`}`;
        } else {
            v.textContent = s.score === 0 ? 'Tap or press Space to thrust' : '';
        }

        this.el.goBest.textContent = s.daily ? s.dailyResult.best : s.best;
        this.el.goNear.textContent = s.combo.nearMisses;
        this.el.goCombo.textContent = s.combo.maxCombo ? `×${s.combo.maxCombo}` : '—';
        this.el.goBonus.textContent = `+${s.combo.bonusPoints}`;
        this.el.goBest.parentElement.querySelector('dt').textContent = s.daily ? 'Today' : 'Best';

        // Unlocked ships
        this.el.goUnlocks.innerHTML = '';
        for (const ship of s.unlocks) {
            const card = document.createElement('div');
            card.className = 'unlock-card';
            const c = document.createElement('canvas');
            card.appendChild(c);
            card.insertAdjacentHTML('beforeend', `
                <div><small>Ship unlocked</small><strong>${escapeHtml(ship.name)}</strong></div>
                <button type="button" class="btn btn-ghost">Equip</button>
            `);
            const btn = card.querySelector('button');
            btn.addEventListener('click', (e) => {
                e.stopPropagation();
                this.h.selectShip(ship.id);
                btn.textContent = 'Equipped';
                btn.disabled = true;
            });
            this.el.goUnlocks.appendChild(card);
            drawPreview(c, ship, 1.1);
        }

        // Next unlock
        if (s.nextUnlock) {
            this.el.goNext.hidden = false;
            this.el.goNextName.textContent = `Next: ${s.nextUnlock.name}`;
            this.el.goNextText.textContent = s.nextUnlock.unlockCondition.label;
            this.el.goNextBar.style.width = `${Math.round(s.nextUnlock.progress.value * 100)}%`;
        } else {
            this.el.goNext.hidden = true;
        }

        // Leaderboard: ask for a name once, otherwise it's saved automatically
        this.el.nameForm.hidden = !s.askName;
        this.el.goSaved.hidden = true;
        if (s.saved) this.showSaved(s.saved);

        this.el.retryHint.classList.remove('show');
        this.el.gameover.hidden = false;
        if (this._keyboardUser) $('retryBtn').focus({ preventScroll: true });
    }

    armRetryHint() {
        this.el.retryHint.classList.add('show');
    }

    hideGameOver() {
        this.el.gameover.hidden = true;
    }

    isGameOverVisible() {
        return !this.el.gameover.hidden;
    }

    isTyping() {
        const a = document.activeElement;
        return a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA');
    }

    showSaved(result) {
        if (!result || !result.success) return;
        this.el.goSaved.hidden = false;
        this.el.goSaved.textContent = `Saved to ranks · #${result.position}${result.isLocal ? ' on this device' : ''}`;
    }

    // ---------- Share card ----------

    async _share() {
        const s = this.lastSummary;
        if (!s) return;
        const btn = this.el.shareBtn;
        const label = btn.querySelector('span');
        const original = label.textContent;
        const canvas = $('shareCanvas');
        const W = 1200, H = 630;
        canvas.width = W;
        canvas.height = H;
        const ctx = canvas.getContext('2d');
        const cfg = getLevelConfig(s.levelIdx);

        await document.fonts?.ready;

        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, cfg.bgGradient[0]);
        bg.addColorStop(1, cfg.bgGradient[1]);
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        for (let y = 0; y < H; y += 30) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }

        ctx.textAlign = 'center';
        ctx.save();
        ctx.shadowColor = cfg.color;
        ctx.shadowBlur = 50;
        ctx.fillStyle = cfg.color;
        ctx.font = 'bold 96px "Space Grotesk", sans-serif';
        ctx.fillText('NEON GLIDER', W / 2, 190);
        ctx.restore();

        ctx.fillStyle = 'rgba(255,255,255,0.6)';
        ctx.font = '26px "Space Grotesk", sans-serif';
        ctx.fillText(`${s.daily ? 'DAILY RUN · ' : ''}SECTOR ${pad2(cfg.id)} · ${cfg.name}`, W / 2, 250);

        ctx.save();
        ctx.shadowColor = '#ffffff';
        ctx.shadowBlur = 30;
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 190px "Space Grotesk", sans-serif';
        ctx.fillText(String(s.score), W / 2, 450);
        ctx.restore();

        ctx.font = 'bold 24px "Space Grotesk", sans-serif';
        if (s.isNewBest && !s.daily) {
            ctx.fillStyle = '#facc15';
            ctx.fillText('NEW BEST', W / 2, 510);
        } else {
            ctx.fillStyle = 'rgba(255,255,255,0.45)';
            ctx.fillText(`${s.combo.nearMisses} NEAR MISSES · MAX COMBO ×${s.combo.maxCombo || 0}`, W / 2, 510);
        }

        ctx.fillStyle = 'rgba(255,255,255,0.3)';
        ctx.font = '18px "Space Grotesk", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText('by Upcurious', W - 40, H - 30);

        const blob = await new Promise(r => canvas.toBlob(r, 'image/png'));
        if (!blob) return;
        const file = new File([blob], `neonglider-${s.score}.png`, { type: 'image/png' });

        try {
            if (navigator.canShare?.({ files: [file] })) {
                await navigator.share({ files: [file], text: `I scored ${s.score} in NeonGlider` });
                label.textContent = 'Shared';
            } else {
                await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
                label.textContent = 'Copied';
            }
        } catch (err) {
            if (err?.name === 'AbortError') return;
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = file.name;
            a.click();
            setTimeout(() => URL.revokeObjectURL(url), 1000);
            label.textContent = 'Saved';
        }
        setTimeout(() => { label.textContent = original; }, 2200);
    }
}
