// G2共通デバッグバー（?debug=1 または Ctrl+Shift+D で起動：霧透視・ステージ即ジャンプ・戦闘ログMDコピー）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.DebugBar = class DebugBar {
  constructor(hooks) {
    this.hooks = hooks || {};
    this.visible = false;
    this.godView = false;
    this.barEl = null;
    this._init();
  }

  _init() {
    this._buildDom();
    if (window.TacticalGame.Storage && window.TacticalGame.Storage.isDebugPreview()) {
      this.setVisible(true);
    }
    // キャプチャフェーズで確実に捕捉（Ctrl+Shift+D に加え、ブラウザのブックマーク競合回避用に Alt+Shift+D / F9 も対応）
    window.addEventListener('keydown', (e) => {
      const isKeyD = e.code === 'KeyD' || (typeof e.key === 'string' && e.key.toLowerCase() === 'd');
      const isDebugCombo = (isKeyD && e.shiftKey && (e.ctrlKey || e.altKey)) || e.code === 'F9';
      if (isDebugCombo) {
        e.preventDefault();
        e.stopPropagation();
        this.setVisible(!this.visible);
      }
    }, true);
  }

  _buildDom() {
    const bar = document.createElement('div');
    bar.id = 'g2-debug-bar';
    bar.className = 'g2-debug-bar hidden';
    const stages = window.TacticalGame.STAGES || [];
    const options = stages.map((st, idx) => (
      `<option value="${idx}">[${idx}] ${window.TacticalGame.Utils.escapeHtml(st.id)}: ${window.TacticalGame.Utils.escapeHtml(st.name)}</option>`
    )).join('');

    bar.innerHTML = `
      <span class="g2-debug-badge">🛠 DEBUG</span>
      <label class="g2-debug-chk" title="戦場の霧を無視して全敵ユニットを強制可視化">
        <input type="checkbox" id="dbg-god-view" />
        神の視点（霧透視）
      </label>
      <select id="dbg-stage-select" class="g2-debug-select">${options}</select>
      <button id="dbg-jump-stage" class="ctrl-btn" style="padding:2px 8px;font-size:11px;">▶ 即出撃</button>
      <button id="dbg-add-funds" class="ctrl-btn" style="padding:2px 8px;font-size:11px;">💰 +1000 CR</button>
      <button id="dbg-copy-md" class="ctrl-btn" style="padding:2px 8px;font-size:11px;">📋 戦況ログMD</button>
      <button id="dbg-dl-save" class="ctrl-btn" style="padding:2px 8px;font-size:11px;">💾 JSON保存</button>
      <span id="dbg-status" class="g2-debug-status"></span>
      <button id="dbg-close" class="ctrl-btn danger" style="margin-left:auto;padding:2px 8px;font-size:11px;" title="デバッグバーを閉じる (Ctrl+Shift+D / F9)">✕</button>
    `;
    document.body.insertBefore(bar, document.body.firstChild);
    this.barEl = bar;

    bar.querySelector('#dbg-close').onclick = () => this.setVisible(false);

    const chkGod = bar.querySelector('#dbg-god-view');
    chkGod.onchange = () => {
      this.godView = chkGod.checked;
      const eng = this.hooks.getEngine && this.hooks.getEngine();
      if (eng) eng.debugGodView = this.godView;
      this._flashStatus(this.godView ? '霧透視 ON' : '霧透視 OFF');
    };

    bar.querySelector('#dbg-jump-stage').onclick = () => {
      const sel = bar.querySelector('#dbg-stage-select');
      const idx = Number(sel.value) || 0;
      if (this.hooks.onJumpStage) {
        this.hooks.onJumpStage(idx);
        const eng = this.hooks.getEngine && this.hooks.getEngine();
        if (eng) eng.debugGodView = this.godView;
        this._flashStatus(`Stage #${idx} をロードしました`);
      }
    };

    bar.querySelector('#dbg-add-funds').onclick = () => {
      const camp = this.hooks.getCampaign && this.hooks.getCampaign();
      if (camp && camp.data) {
        camp.data.funds = (camp.data.funds || 0) + 1000;
        camp.data.promotionSeals = (camp.data.promotionSeals || 0) + 2;
        camp.data.tier3Blueprints = (camp.data.tier3Blueprints || 0) + 2;
        camp.save();
        if (this.hooks.onRefreshUI) this.hooks.onRefreshUI();
        this._flashStatus('+1000 CR / 辞令+2 / T3設計書+2');
      }
    };

    bar.querySelector('#dbg-copy-md').onclick = () => {
      const md = this._buildBattleMarkdown();
      window.TacticalGame.Utils.copyText(md).then(() => {
        this._flashStatus('戦況ログ(MD)をコピーしました');
      });
    };

    bar.querySelector('#dbg-dl-save').onclick = () => {
      const camp = this.hooks.getCampaign && this.hooks.getCampaign();
      if (!camp) return;
      const json = camp.exportAllBackup();
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `tactical-command-backup-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      this._flashStatus('バックアップJSONを保存しました');
    };
  }

  setVisible(flag) {
    this.visible = Boolean(flag);
    if (this.barEl) {
      this.barEl.classList.toggle('hidden', !this.visible);
    }
  }

  syncEngine(engine) {
    if (engine) {
      engine.debugGodView = this.godView;
    }
  }

  _flashStatus(msg) {
    if (!this.barEl) return;
    const el = this.barEl.querySelector('#dbg-status');
    if (!el) return;
    el.textContent = msg;
    clearTimeout(this._statusTimer);
    this._statusTimer = setTimeout(() => {
      el.textContent = '';
    }, 2800);
  }

  _buildBattleMarkdown() {
    const eng = this.hooks.getEngine && this.hooks.getEngine();
    const camp = this.hooks.getCampaign && this.hooks.getCampaign();
    const lines = [
      `# Tactical Command Debug Snapshot (${window.TacticalGame.Config.APP_VERSION})`,
      `- Mode/Diff: ${camp && camp.data ? `${camp.data.gameMode} / ${camp.data.difficulty} (NG+${camp.data.ngPlusCycle || 1})` : 'N/A'}`,
    ];
    if (eng) {
      lines.push(
        `- Stage: ${eng.stage.id} (${eng.stage.name})`,
        `- Wave: ${eng.currentWaveIndex + 1} / ${eng.stage.waves.length} | HQ HP: ${eng.hqHp}/${eng.hqMaxHp} | Cost: ${eng.usedCost}/${Math.floor(eng.availableCost)}`,
        `- Allies Deployed: ${eng.allies.length} | Enemies Active: ${eng.enemies.length} | Kills: ${eng.kills} | Losses: ${eng.allyLosses}`,
        `## Recent Tactical Logs`
      );
      (eng.logs || []).slice(0, 20).forEach((l) => {
        lines.push(`- [${l.time || '--'}] (${l.type}) ${l.text}`);
      });
    }
    return lines.join('\n');
  }
};
