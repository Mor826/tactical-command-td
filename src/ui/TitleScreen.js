// タイトル画面・モード選択・セーブスロットロード・強くてニューゲーム・アーケード風ランキング＆総合リザルトUI
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.TitleScreen = class TitleScreen {
  constructor(campaignState, callbacks) {
    this.campaign = campaignState;
    this.callbacks = callbacks;
    this.view = 'MAIN'; // MAIN | NEW_GAME | LOAD | RANKING | NG_PLUS
    this.ngPlusSourceSlot = null;
    this.highlightRankId = null;
    this.rankingTab = 'ONLINE'; // ONLINE | LOCAL
    this.onlineRankingCache = null;

    this.elRoot = document.getElementById('title-screen');
    this.elPanel = document.getElementById('title-panel-body');

    // キャンペーン全制圧・総合スコア＆ネームエントリーモーダル
    this.elClearModal = document.getElementById('campaign-clear-modal');
    this.elClearBody = document.getElementById('campaign-clear-body');
  }

  show(initialView, highlightRankId) {
    this.view = initialView || 'MAIN';
    this.highlightRankId = highlightRankId || null;
    this.elRoot.classList.remove('hidden');
    this.render();
  }

  hide() {
    this.elRoot.classList.add('hidden');
  }

  isVisible() {
    return !this.elRoot.classList.contains('hidden');
  }

  // HTML特殊文字のエスケープ（オンライン番付・ローカル記録のXSS対策）
  escapeHtml(str) {
    return String(str === undefined || str === null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  formatDate(iso) {
    if (!iso) return '—';
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const mi = String(d.getMinutes()).padStart(2, '0');
    return `${d.getFullYear()}/${mm}/${dd} ${hh}:${mi}`;
  }

  getSlotLabel(slotId) {
    if (slotId === 'free') return 'FREE MODE（フリー作戦枠）';
    const num = slotId.replace('camp_', '');
    return `CAMPAIGN SLOT ${num}`;
  }

  render() {
    if (this.view === 'MAIN') this.renderMain();
    else if (this.view === 'NEW_GAME') this.renderNewGame();
    else if (this.view === 'LOAD') this.renderLoad();
    else if (this.view === 'NG_PLUS') this.renderNgPlus();
    else if (this.view === 'RANKING') this.renderRanking();
  }

  // ===== タイトルメインメニュー =====
  renderMain() {
    const hasSave = this.campaign.hasAnySave();
    const topRank = this.campaign.getRankings()[0];
    const isDebug = (() => { try { const sp = new URLSearchParams(window.location.search); return sp.get('debug') === '1' || sp.get('multiverse') === 'all'; } catch (e) { return false; } })();
    const archiveState = this.campaign.getArchiveUnlockState();
    const archiveUnlocked = archiveState.normalCleared || isDebug;
    const archiveHard = archiveState.hardCleared || isDebug;
    const hasCh1Cleared = isDebug || archiveUnlocked || window.TacticalGame.SAVE_SLOTS.some((slotId) => {
      const d = this.campaign.peekSlot(slotId);
      return Boolean(d && ((d.clearedStageIds || []).includes('stage_09') || d.campaignCleared));
    });
    const mvBadgeHtml = (window.TacticalGame.CampaignState && window.TacticalGame.CampaignState.renderMultiverseBadgeHtml)
      ? window.TacticalGame.CampaignState.renderMultiverseBadgeHtml()
      : '';
    this.elPanel.innerHTML = `
      <div class="title-hero">
        <div class="title-eyebrow" title="C4ISR：指揮・統制・通信・情報・監視・偵察を統合した現代戦術システム">WORLDLINE-B [JPN] // C4ISR REAL-TIME TACTICAL DEFENSE</div>
        <h1 class="title-logo">TACTICAL COMMAND</h1>
        <p class="title-tagline">偵察・通信ラグ・兵站・指揮官育成が交錯する現代戦術タワーディフェンス <span style="opacity:0.75;font-size:11px;">（単体完結でプレイ可能）</span></p>
        ${topRank ? `<div class="title-hi-score">HI-SCORE &nbsp; <span>${Number(topRank.score || 0).toLocaleString()}</span> &nbsp; <small>BY ${this.escapeHtml(topRank.callsign)} [${this.escapeHtml(topRank.difficulty)}]</small></div>` : ''}
      </div>

      <div class="title-menu-buttons">
        <button class="title-menu-btn accent" id="btn-title-quick">
          <span class="tm-icon">⚡</span>
          <span class="tm-text"><strong>${hasSave ? 'CONTINUE（続きから即再開）' : 'QUICK START（かんたん開始）'}</strong><small>${hasSave ? '直近のセーブデータからすぐに作戦司令部へ戻る' : '難易度（NORMAL / 入門CASUAL）＆OP有無を選んで即スタート！'}</small></span>
        </button>
        <button class="title-menu-btn primary" id="btn-title-new">
          <span class="tm-icon">▶</span>
          <span class="tm-text"><strong>NEW GAME</strong><small>オープニング付き新規キャンペーン / フリーモード選択</small></span>
        </button>
        <button class="title-menu-btn ${hasSave ? '' : 'disabled'}" id="btn-title-load" ${hasSave ? '' : 'disabled'}>
          <span class="tm-icon">📂</span>
          <span class="tm-text"><strong>LOAD GAME</strong><small>${hasSave ? 'セーブデータの再開・クリアデータから強くてニューゲーム' : 'セーブデータがありません'}</small></span>
        </button>
        <button class="title-menu-btn gold" id="btn-title-ranking">
          <span class="tm-icon">🏆</span>
          <span class="tm-text"><strong>RANKING</strong><small>歴代司令官 総合スコアランキング（アーケードボード）</small></span>
        </button>
        <button class="title-menu-btn ${archiveUnlocked ? (archiveHard ? 'gold' : '') : 'disabled'}" id="btn-title-archive" ${archiveUnlocked ? '' : 'disabled'}>
          <span class="tm-icon">${archiveUnlocked ? '📜' : '🔒'}</span>
          <span class="tm-text">
            <strong>DEFENSE ARCHIVE（クリア特典・戦史白書）</strong>
            <small>${archiveHard ? '🔓 TOP SECRET全解禁 — 日本立憲連邦［JPN］白書＆クラウス准将暗号電文（PDF保存可）' : (archiveUnlocked ? '🔓 通常版解放済 — 日本立憲連邦［JPN］防衛白書（HARD以上制圧で機密電文解禁）' : 'キャンペーン完全制圧で解放 ／ HARD以上制圧で機密暗号電文を全解禁')}</small>
          </span>
        </button>
        <button class="title-menu-btn" id="btn-title-manual">
          <span class="tm-icon">📖</span>
          <span class="tm-text"><strong>FIELD MANUAL</strong><small>簡易操作ガイド・詳細パラメータ計算式リファレンス</small></span>
        </button>
      </div>

      ${mvBadgeHtml}
      <div class="title-footer-meta">
        <span><strong>TACTICAL COMMAND</strong> v${(window.TacticalGame.Config && window.TacticalGame.Config.APP_VERSION) || '2.0.1'} <small style="color:#38bdf8;">[JPN]</small></span>
        <button class="ctrl-btn" id="btn-title-portrait-mode" style="padding:2px 10px;font-size:11px;" title="指揮官ポートレートを『美麗イラスト』と『高密度ベクターSVG』で切り替えます">${window.TacticalGame.getPortraitMode && window.TacticalGame.getPortraitMode() === 'svg' ? '🔷 顔グラ: ベクターSVG' : '🖼️ 顔グラ: イラスト'}</button>
        <button class="ctrl-btn" id="btn-title-opening" style="padding:2px 10px;font-size:11px;">🎬 OPENING</button>
        ${hasCh1Cleared ? '<button class="ctrl-btn" id="btn-title-ch1-interlude" style="padding:2px 10px;font-size:11px;">🎬 CH.1幕間</button>' : ''}
        <a class="ctrl-btn" id="link-sister-taisei-title" href="https://mor826.github.io/taisei_ringi/" target="_blank" rel="noopener noreferrer" style="padding:2px 10px;font-size:11px;text-decoration:none;border-color:#991b1b;color:#fca5a5;" title="150年前（1840年）の分岐点を描く姉妹作『大政稟議』へ">📜 1840年分岐前：大政稟議</a>
        <a class="ctrl-btn" id="link-sister-lab-title" href="https://mor826.github.io/lab-scale/" target="_blank" rel="noopener noreferrer" style="padding:2px 10px;font-size:11px;text-decoration:none;border-color:#15803d;color:#86efac;" title="同じJPN世界線の産業・技術開発レイヤーを描く姉妹作『ラボスケール』へ">⚗️ 同世界線 [JPN] 産業編：ラボスケール</a>
        <a class="ctrl-btn" id="link-sister-cic-title" href="https://mor826.github.io/tactical-command-cic/" target="_blank" rel="noopener noreferrer" style="padding:2px 10px;font-size:11px;text-decoration:none;border-color:#0ea5e9;color:#7dd3fc;" title="別世界線（分岐C・独立市民連邦）を描く姉妹作『TACTICAL COMMAND: CIC』へ">📡 別世界線 [CIC]：CIC司令室</a>
        <button class="ctrl-btn" id="btn-title-sister-portal" style="padding:2px 10px;font-size:11px;border-color:#64748b;color:#e2e8f0;" title="全7作の姉妹作ポータル一覧を開きます">🌐 姉妹作一覧（全7作）</button>
        <span>推奨環境：iPad横（1024×768）〜PCブラウザ（1280×720以上・音が出ます）</span>
        <span>セーブはブラウザ内ローカル保存（LOAD画面でJSONバックアップ可）</span>
      </div>
    `;

    const btnPortraitMode = document.getElementById('btn-title-portrait-mode');
    if (btnPortraitMode) {
      btnPortraitMode.onclick = () => {
        if (window.TacticalGame.togglePortraitMode) window.TacticalGame.togglePortraitMode();
        this.renderMain();
      };
    }

    const linkTaisei = document.getElementById('link-sister-taisei-title');
    if (linkTaisei) linkTaisei.onclick = () => window.TacticalGame.Online && window.TacticalGame.Online.trackEvent('worldline_link_click', { target: 'taisei_ringi', source: 'title' });
    const linkLab = document.getElementById('link-sister-lab-title');
    if (linkLab) linkLab.onclick = () => window.TacticalGame.Online && window.TacticalGame.Online.trackEvent('worldline_link_click', { target: 'lab_scale', source: 'title' });
    const linkCic = document.getElementById('link-sister-cic-title');
    if (linkCic) linkCic.onclick = () => window.TacticalGame.Online && window.TacticalGame.Online.trackEvent('worldline_link_click', { target: 'cic', source: 'title' });
    const btnSisterPortal = document.getElementById('btn-title-sister-portal');
    if (btnSisterPortal) btnSisterPortal.onclick = () => this.showSisterPortal();

    const btnQuick = document.getElementById('btn-title-quick');
    if (btnQuick) {
      btnQuick.onclick = () => {
        if (hasSave) {
          // 最も新しく保存されたスロットを自動選択して即再開
          let latestSlot = null;
          let latestTime = -1;
          window.TacticalGame.SAVE_SLOTS.forEach((slotId) => {
            const d = this.campaign.peekSlot(slotId);
            if (!d) return;
            const t = d.lastSavedAt ? new Date(d.lastSavedAt).getTime() : 0;
            if (t >= latestTime) {
              latestTime = t;
              latestSlot = slotId;
            }
          });
          if (latestSlot) {
            this.campaign.loadOrInit(latestSlot);
            this.hide();
            this.callbacks.onEnterGame('hq');
            return;
          }
        }
        // 初回：難易度（NORMAL / 入門CASUAL）＆OP有無を選べるミニ確認オーバーレイを表示
        const existingPop = document.getElementById('quick-start-mini-modal');
        if (existingPop) existingPop.remove();
        const pop = document.createElement('div');
        pop.id = 'quick-start-mini-modal';
        pop.style.cssText = 'position:fixed;inset:0;z-index:1500;background:rgba(2,6,23,0.78);display:flex;align-items:center;justify-content:center;padding:16px;';
        pop.innerHTML = `
          <div style="width:min(460px,94vw);background:#0f172a;border:2px solid #38bdf8;border-radius:12px;padding:18px 20px;box-shadow:0 16px 40px rgba(0,0,0,0.75);color:#f8fafc;">
            <div style="font-size:15px;font-weight:800;color:#38bdf8;margin-bottom:8px;">⚡ QUICK START — 開始設定</div>
            <div style="font-size:12px;color:#cbd5e1;margin-bottom:10px;">遊び方に合わせて難易度を選んでください（スロット1に自動保存されます）。</div>
            <div style="display:flex;gap:8px;margin-bottom:12px;">
              <label style="flex:1;display:flex;align-items:center;gap:6px;background:rgba(56,189,248,0.12);border:1px solid #38bdf8;border-radius:6px;padding:8px;cursor:pointer;font-size:12px;">
                <input type="radio" name="qs-diff" value="NORMAL" checked />
                <span><strong style="color:#38bdf8;">NORMAL</strong><br><small style="color:#cbd5e1;">標準の戦術バランス</small></span>
              </label>
              <label style="flex:1;display:flex;align-items:center;gap:6px;background:rgba(74,222,128,0.12);border:1px solid #4ade80;border-radius:6px;padding:8px;cursor:pointer;font-size:12px;">
                <input type="radio" name="qs-diff" value="CASUAL" />
                <span><strong style="color:#4ade80;">CASUAL</strong><br><small style="color:#cbd5e1;">入門・敵弱め＆稼ぎ自由</small></span>
              </label>
            </div>
            <label style="display:flex;align-items:center;gap:8px;font-size:12px;color:#e2e8f0;margin-bottom:14px;cursor:pointer;">
              <input type="checkbox" id="qs-play-op" checked />
              <span>🎬 オープニング導入（全4枚・約20秒）を再生してから出撃する</span>
            </label>
            <div style="display:flex;gap:8px;justify-content:flex-end;">
              <button class="ctrl-btn" id="btn-qs-cancel">キャンセル</button>
              <button class="ctrl-btn accent large" id="btn-qs-go">▶ 作戦開始！</button>
            </div>
          </div>
        `;
        document.body.appendChild(pop);
        const closeQuickPop = () => {
          document.removeEventListener('keydown', onQsKey);
          pop.remove();
        };
        const onQsKey = (ev) => {
          if (ev.key === 'Escape') closeQuickPop();
        };
        document.addEventListener('keydown', onQsKey);
        pop.onclick = (ev) => {
          if (ev.target === pop) closeQuickPop();
        };
        document.getElementById('btn-qs-cancel').onclick = closeQuickPop;
        document.getElementById('btn-qs-go').onclick = () => {
          const diffRadio = pop.querySelector('input[name="qs-diff"]:checked');
          const chosenDiff = diffRadio ? diffRadio.value : 'NORMAL';
          const playOp = Boolean(document.getElementById('qs-play-op') && document.getElementById('qs-play-op').checked);
          closeQuickPop();
          this.campaign.startNewCampaign('camp_1', chosenDiff);
          this.hide();
          this.callbacks.onEnterGame(playOp ? 'opening' : 'stage');
        };
      };
    }

    const btnOp = document.getElementById('btn-title-opening');
    if (btnOp && this.callbacks.onPlayOpening) {
      btnOp.onclick = () => this.callbacks.onPlayOpening();
    }
    const btnCh1 = document.getElementById('btn-title-ch1-interlude');
    if (btnCh1 && this.callbacks.onPlayChapter1Interlude) {
      btnCh1.onclick = () => this.callbacks.onPlayChapter1Interlude();
    }

    document.getElementById('btn-title-new').onclick = () => {
      this.view = 'NEW_GAME';
      this.render();
    };
    const btnLoad = document.getElementById('btn-title-load');
    if (btnLoad && hasSave) {
      btnLoad.onclick = () => {
        this.view = 'LOAD';
        this.render();
      };
    }
    document.getElementById('btn-title-ranking').onclick = () => {
      this.view = 'RANKING';
      this.highlightRankId = null;
      this.render();
    };
    const btnArchive = document.getElementById('btn-title-archive');
    if (btnArchive && archiveUnlocked && this.callbacks.onOpenArchive) {
      btnArchive.onclick = () => {
        this.callbacks.onOpenArchive();
      };
    }
    document.getElementById('btn-title-manual').onclick = () => {
      this.callbacks.onOpenManual();
    };
  }

  // ===== NEW GAME（キャンペーン / フリー選択） =====
  renderNewGame() {
    const campSlots = ['camp_1', 'camp_2', 'camp_3'];
    const campTotalStages = this.campaign.getCampaignTargetStageCount();
    const freeTotalStages = window.TacticalGame.STAGES.length;

    const campSlotCards = campSlots.map((slotId) => {
      const data = this.campaign.peekSlot(slotId);
      const statusHtml = data
        ? `<div class="slot-meta">保存済: ${data.clearedStageIds.length}/${campTotalStages}制圧 | 出撃${data.sortieCount || 0}回 | ${data.difficulty || 'NORMAL'}${data.ngPlusCycle > 1 ? ` (NG+${data.ngPlusCycle})` : ''}</div>`
        : '<div class="slot-meta empty">空きスロット（新規作成）</div>';
      return `
        <button class="slot-pick-btn" data-new-camp="${slotId}">
          <strong>${this.getSlotLabel(slotId)}</strong>
          ${statusHtml}
        </button>
      `;
    }).join('');

    const freeData = this.campaign.peekSlot('free');
    const freeStatus = freeData
      ? `現在の記録: ${freeData.clearedStageIds.length}/${freeTotalStages}制圧 / 資金 ${freeData.funds} CR（新規開始で初期化）`
      : '新規作成';

    this.elPanel.innerHTML = `
      <div class="title-sub-header">
        <h2>▶ NEW GAME — モード選択</h2>
        <button class="ctrl-btn" id="btn-title-back">← タイトルへ戻る</button>
      </div>

      <div class="mode-select-grid">
        <div class="mode-card campaign-card">
          <div class="mode-badge">RECOMMENDED</div>
          <h3>🎖️ キャンペーンモード</h3>
          <p class="mode-desc">
            全指揮官<strong>「少尉・Lv.1」</strong>＆初期部隊からスタートし、ステージ1から1マップずつ順次解放していく本格攻略モード。<br>
            クリア済みマップで資金稼ぎも可能ですが<strong>総出撃回数</strong>が加算され、全${campTotalStages}ステージ制圧時の総合得点に影響します。
          </p>
          <ul class="mode-bullets">
            <li>全ステージ制圧で<strong>総合スコア算出＆アーケードランキング登録</strong></li>
            <li>クリアデータから<strong>強くてニューゲーム（HARD / VERY HARD）</strong>解放</li>
          </ul>
          <div class="slot-pick-label" style="margin-bottom:6px;">初期難易度を選択：</div>
          <div style="display:flex;gap:8px;margin-bottom:10px;">
            <label style="flex:1;display:flex;align-items:center;gap:6px;background:rgba(56,189,248,0.12);border:1px solid #38bdf8;border-radius:6px;padding:6px 8px;cursor:pointer;font-size:12px;">
              <input type="radio" name="new-camp-diff" value="NORMAL" checked />
              <span><strong style="color:#38bdf8;">NORMAL</strong><br><small style="color:#cbd5e1;">標準（×1.0）</small></span>
            </label>
            <label style="flex:1;display:flex;align-items:center;gap:6px;background:rgba(74,222,128,0.10);border:1px solid #4ade80;border-radius:6px;padding:6px 8px;cursor:pointer;font-size:12px;">
              <input type="radio" name="new-camp-diff" value="CASUAL" />
              <span><strong style="color:#4ade80;">CASUAL</strong><br><small style="color:#cbd5e1;">入門・稼ぎ自由（×0.8）</small></span>
            </label>
          </div>
          <div class="slot-pick-label">保存先スロットを選んで開始（上書き注意）：</div>
          <div class="slot-pick-list">${campSlotCards}</div>
        </div>

        <div class="mode-card free-card">
          <div class="mode-badge free">SANDBOX</div>
          <h3>🗺️ フリーモード</h3>
          <p class="mode-desc">
            最初から全${freeTotalStages}マップ（分岐含む）・全指揮官・全兵科が解放されており、好きなマップ・好きな編成を自由に試せるサンドボックスモードです。
          </p>
          <ul class="mode-bullets">
            <li>出撃回数制限なし・ランキング対象外</li>
            <li>戦術研究や高難度マップの練習、編成テストに最適</li>
          </ul>
          <div class="slot-meta" style="margin-top:auto;">${freeStatus}</div>
          <button class="ctrl-btn primary large" id="btn-start-free-new" style="width:100%;margin-top:8px;">
            🗺️ フリーモードを新規開始
          </button>
        </div>
      </div>
    `;

    document.getElementById('btn-title-back').onclick = () => {
      this.view = 'MAIN';
      this.render();
    };

    this.elPanel.querySelectorAll('[data-new-camp]').forEach((btn) => {
      btn.onclick = () => {
        const slotId = btn.dataset.newCamp;
        const existing = this.campaign.peekSlot(slotId);
        if (existing) {
          if (!confirm(`${this.getSlotLabel(slotId)} には既存データがあります。上書きして新しいキャンペーンを開始しますか？`)) {
            return;
          }
        }
        const diffRadio = this.elPanel.querySelector('input[name="new-camp-diff"]:checked');
        const chosenDiff = diffRadio ? diffRadio.value : 'NORMAL';
        this.campaign.startNewCampaign(slotId, chosenDiff);
        this.hide();
        this.callbacks.onEnterGame('opening');
      };
    });

    document.getElementById('btn-start-free-new').onclick = () => {
      if (freeData) {
        if (!confirm('現在のフリーモードデータを初期化して新しく開始しますか？（再開したい場合はLOAD GAMEをご利用ください）')) {
          return;
        }
      }
      this.campaign.startNewFreeMode();
      this.hide();
      this.callbacks.onEnterGame('hq');
    };
  }

  // ===== LOAD GAME（セーブスロット一覧＆NG+選択） =====
  renderLoad() {
    const campTotalStages = this.campaign.getCampaignTargetStageCount();
    const freeTotalStages = window.TacticalGame.STAGES.length;
    const cardsHtml = window.TacticalGame.SAVE_SLOTS.map((slotId) => {
      const data = this.campaign.peekSlot(slotId);
      if (!data) {
        return `
          <div class="save-slot-card empty">
            <div class="save-slot-head">
              <strong>${this.getSlotLabel(slotId)}</strong>
              <span class="normal-badge">NO DATA</span>
            </div>
            <div class="save-slot-empty-text">セーブデータはありません</div>
          </div>
        `;
      }
      const isCamp = data.gameMode === 'campaign';
      const diffCfg = window.TacticalGame.DIFFICULTIES[data.difficulty || 'NORMAL'] || window.TacticalGame.DIFFICULTIES.NORMAL;
      const clearedCnt = (data.clearedStageIds || []).length;
      const cycleTag = (data.ngPlusCycle || 1) > 1 ? `NG+${data.ngPlusCycle}` : '1ST';
      const targetStages = isCamp ? campTotalStages : freeTotalStages;
      const clearedBadge = data.campaignCleared
        ? '<span class="rank-badge rank-S">★ CAMPAIGN CLEAR</span>'
        : `<span class="unit-badge">${clearedCnt} / ${targetStages} 制圧</span>`;

      return `
        <div class="save-slot-card ${isCamp ? 'is-campaign' : 'is-free'} ${data.campaignCleared ? 'is-cleared' : ''}">
          <div class="save-slot-head">
            <div>
              <strong>${this.getSlotLabel(slotId)}</strong>
              <span class="diff-pill" style="border-color:${diffCfg.color};color:${diffCfg.color};">${diffCfg.label}</span>
              ${isCamp ? `<span class="cycle-pill">${cycleTag}</span>` : ''}
            </div>
            ${clearedBadge}
          </div>
          <div class="save-slot-stats">
            <span>💰 資金: <strong>${(data.funds || 0).toLocaleString()} CR</strong></span>
            ${isCamp ? `<span>🚀 総出撃回数: <strong>${data.sortieCount || 0} 回</strong></span>` : '<span>🗺️ 全ステージ解放済</span>'}
            <span>🕒 更新: ${this.formatDate(data.lastSavedAt)}</span>
          </div>
          <div class="save-slot-actions">
            <button class="ctrl-btn accent" data-load-slot="${slotId}">▶ このデータで再開</button>
            ${isCamp && data.campaignCleared ? `<button class="ctrl-btn primary" data-ngplus-slot="${slotId}">🔥 強くてニューゲーム (HARD / VERY HARD)</button>` : ''}
            <button class="ctrl-btn danger" data-delete-slot="${slotId}">🗑 削除</button>
          </div>
        </div>
      `;
    }).join('');

    this.elPanel.innerHTML = `
      <div class="title-sub-header">
        <h2>📂 LOAD GAME — セーブデータ選択</h2>
        <button class="ctrl-btn" id="btn-title-back">← タイトルへ戻る</button>
      </div>
      <div class="save-slot-grid">${cardsHtml}</div>
      <div class="backup-panel">
        <div class="backup-head">
          <strong>💾 セーブデータ バックアップ（エクスポート / インポート）</strong>
          <small>端末移行やブラウザデータ消去対策として、全スロット＆ランキングを文字列で保存・復元できます</small>
        </div>
        <div class="backup-actions">
          <button class="ctrl-btn primary" id="btn-backup-export">📋 バックアップ文字列をコピー</button>
          <button class="ctrl-btn" id="btn-backup-import">📥 文字列から復元する</button>
          <span id="backup-msg" style="font-size:12px;color:#4ade80;"></span>
        </div>
      </div>
    `;

    document.getElementById('btn-title-back').onclick = () => {
      this.view = 'MAIN';
      this.render();
    };

    const btnExp = document.getElementById('btn-backup-export');
    const btnImp = document.getElementById('btn-backup-import');
    const msgEl = document.getElementById('backup-msg');
    if (btnExp) {
      btnExp.onclick = () => {
        const text = this.campaign.exportAllBackup();
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(text).then(() => {
            if (msgEl) { msgEl.style.color = '#4ade80'; msgEl.textContent = '✓ クリップボードへコピーしました！メモ帳等へ保存してください。'; }
          }).catch(() => {
            prompt('以下のバックアップ文字列を全選択してコピーしてください:', text);
          });
        } else {
          prompt('以下のバックアップ文字列を全選択してコピーしてください:', text);
        }
      };
    }
    if (btnImp) {
      btnImp.onclick = () => {
        const raw = prompt('保存しておいたバックアップ文字列（JSON）を貼り付けてください:');
        if (!raw) return;
        const res = this.campaign.importAllBackup(raw);
        if (!res.ok) {
          if (msgEl) { msgEl.style.color = '#f87171'; msgEl.textContent = `⚠ ${res.reason}`; }
        } else {
          alert(`セーブデータ ${res.count} スロットとランキングを復元しました！`);
          this.render();
        }
      };
    }

    this.elPanel.querySelectorAll('[data-load-slot]').forEach((btn) => {
      btn.onclick = () => {
        const slotId = btn.dataset.loadSlot;
        this.campaign.loadOrInit(slotId);
        this.hide();
        this.callbacks.onEnterGame('hq');
      };
    });

    this.elPanel.querySelectorAll('[data-ngplus-slot]').forEach((btn) => {
      btn.onclick = () => {
        this.ngPlusSourceSlot = btn.dataset.ngplusSlot;
        this.view = 'NG_PLUS';
        this.render();
      };
    });

    this.elPanel.querySelectorAll('[data-delete-slot]').forEach((btn) => {
      btn.onclick = () => {
        const slotId = btn.dataset.deleteSlot;
        if (confirm(`${this.getSlotLabel(slotId)} のセーブデータを完全に削除しますか？`)) {
          this.campaign.deleteSlot(slotId);
          this.render();
        }
      };
    });
  }

  // ===== 強くてニューゲーム（難易度＆保存先選択） =====
  renderNgPlus() {
    const src = this.campaign.peekSlot(this.ngPlusSourceSlot);
    if (!src) {
      this.view = 'LOAD';
      this.render();
      return;
    }
    const nextCycle = (src.ngPlusCycle || 1) + 1;
    const diffs = [
      window.TacticalGame.DIFFICULTIES.HARD,
      window.TacticalGame.DIFFICULTIES.VERY_HARD,
      window.TacticalGame.DIFFICULTIES.NORMAL,
    ];

    const diffButtons = diffs.map((d) => `
      <button class="ngp-diff-card" data-ngp-diff="${d.id}" style="border-color:${d.color}">
        <div class="ngp-diff-title" style="color:${d.color}">${d.label} <span class="ngp-mult">SCORE ×${d.scoreMult.toFixed(2)}</span></div>
        <div class="ngp-diff-desc">${d.desc}</div>
      </button>
    `).join('');

    this.elPanel.innerHTML = `
      <div class="title-sub-header">
        <h2>🔥 強くてニューゲーム（NG+${nextCycle}）— 難易度選択</h2>
        <button class="ctrl-btn" id="btn-ngp-back">← ロード画面へ戻る</button>
      </div>
      <div class="ngp-info-box">
        <div><strong>引き継ぎ元：</strong>${this.getSlotLabel(this.ngPlusSourceSlot)}（資金 ${(src.funds || 0).toLocaleString()} CR / 育成済み指揮官・兵器改造・レア装備・本部強化を引き継ぎ）</div>
        <div style="color:#94a3b8;font-size:12px;margin-top:4px;">※ステージ進行度・総出撃回数・各ステージスコアはリセットされ、Stage 1から新たな周回（NG+${nextCycle}）を開始します。元のスロットへ上書き保存されます。</div>
      </div>
      <div class="ngp-diff-grid">${diffButtons}</div>
    `;

    document.getElementById('btn-ngp-back').onclick = () => {
      this.view = 'LOAD';
      this.render();
    };

    this.elPanel.querySelectorAll('[data-ngp-diff]').forEach((btn) => {
      btn.onclick = () => {
        const diffId = btn.dataset.ngpDiff;
        const ok = this.campaign.startNewGamePlus(this.ngPlusSourceSlot, this.ngPlusSourceSlot, diffId);
        if (ok) {
          this.hide();
          this.callbacks.onEnterGame('hq');
        }
      };
    });
  }

  // ===== アーケード筐体風ランキング画面（オンライン番付 / ローカル記録切替対応） =====
  renderRanking(forceRefresh) {
    const online = window.TacticalGame.Online;
    const onlineEnabled = Boolean(online && online.isRankingEnabled());
    if (!onlineEnabled && this.rankingTab === 'ONLINE') {
      this.rankingTab = 'LOCAL';
    }
    const isOnlineTab = this.rankingTab === 'ONLINE' && onlineEnabled;

    const buildRowsHtml = (list, isOnline) => {
      if (!list || list.length === 0) {
        return '<tr><td colspan="7" style="text-align:center;color:#94a3b8;padding:18px;">まだ記録がありません。キャンペーン全15面制圧で最初の司令官になりましょう！</td></tr>';
      }
      return list.slice(0, 20).map((r, idx) => {
        const rankNum = idx + 1;
        const medalClass = rankNum === 1 ? 'rank-gold' : (rankNum === 2 ? 'rank-silver' : (rankNum === 3 ? 'rank-bronze' : ''));
        const isHighlight = (!isOnline && this.highlightRankId && r.id === this.highlightRankId) || (isOnline && r.isSelf);
        const diffCfg = window.TacticalGame.DIFFICULTIES[r.difficulty] || window.TacticalGame.DIFFICULTIES.NORMAL;
        const cycleNum = Number(r.ngPlusCycle) || 1;
        const cycleStr = cycleNum > 1 ? `NG+${cycleNum}` : '1ST';
        const rankText = rankNum === 1 ? '1ST' : (rankNum === 2 ? '2ND' : (rankNum === 3 ? '3RD' : `${rankNum}TH`));
        const selfTag = isOnline && r.isSelf ? ' <span class="arc-new">YOU</span>' : (!isOnline && isHighlight ? ' <span class="arc-new">NEW!</span>' : '');
        return `
          <tr class="${medalClass} ${isHighlight ? 'arcade-highlight' : ''}">
            <td class="arc-rank">${rankText}</td>
            <td class="arc-name">${this.escapeHtml(r.callsign || 'COMMANDER')}${selfTag}</td>
            <td class="arc-score">${Number(r.score || 0).toLocaleString()}</td>
            <td class="arc-diff" style="color:${diffCfg.color}">${this.escapeHtml(diffCfg.label)}</td>
            <td class="arc-sorties">${Number(r.sorties) || 0}/${Number(r.totalStages) || 15}</td>
            <td class="arc-cycle">${cycleStr}</td>
            <td class="arc-date">${this.escapeHtml(r.date || '—')}</td>
          </tr>
        `;
      }).join('');
    };

    const localList = this.campaign.getRankings();
    const bodyHtml = isOnlineTab
      ? (this.onlineRankingCache && !forceRefresh
          ? buildRowsHtml(this.onlineRankingCache.items, true)
          : '<tr><td colspan="7" style="text-align:center;color:#38bdf8;padding:18px;">🌐 オンライン番付を読み込み中…</td></tr>')
      : buildRowsHtml(localList, false);

    const statusNote = isOnlineTab
      ? (this.onlineRankingCache && this.onlineRankingCache.stats
          ? `🌐 オンライン司令官番付（総登録数: ${Number(this.onlineRankingCache.stats.totalPlays) || 0}件）`
          : '🌐 オンライン司令官番付')
      : (onlineEnabled ? '💻 このブラウザ内のローカル記録' : '💻 ローカル記録（※GAS URL設定でオンライン番付に対応）');

    this.elPanel.innerHTML = `
      <div class="title-sub-header">
        <h2>🏆 HIGH SCORE RANKING — 歴代司令官ボード <small style="font-size:11px;color:#94a3b8;font-weight:400;">(${statusNote})</small></h2>
        <div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;">
          ${onlineEnabled ? `<button class="ctrl-btn ${isOnlineTab ? 'primary' : ''}" id="btn-rank-tab-online">🌐 オンライン番付</button>` : ''}
          <button class="ctrl-btn ${!isOnlineTab ? 'primary' : ''}" id="btn-rank-tab-local">💻 ローカル記録</button>
          ${isOnlineTab ? '<button class="ctrl-btn" id="btn-rank-refresh" title="最新のオンライン番付を再取得">🔄 更新</button>' : ''}
          <button class="ctrl-btn" id="btn-title-back">← タイトルへ戻る</button>
        </div>
      </div>
      <div class="arcade-board">
        <div class="arcade-header-glow">★ TACTICAL COMMAND [JPN] — HALL OF FAME ★</div>
        <table class="arcade-table">
          <thead>
            <tr>
              <th>RANK</th>
              <th>CALLSIGN</th>
              <th>TOTAL SCORE</th>
              <th>DIFFICULTY</th>
              <th>SORTIES</th>
              <th>CYCLE</th>
              <th>DATE</th>
            </tr>
          </thead>
          <tbody id="arcade-ranking-tbody">${bodyHtml}</tbody>
        </table>
        <div class="arcade-footer-note">
          総合得点 ＝ (各ステージ最高スコア合計 ＋ 部隊育成 ＋ 本部強化) × (総ステージ数 ÷ 総出撃回数) × 難易度倍率
        </div>
      </div>
    `;

    const btnTabOnline = document.getElementById('btn-rank-tab-online');
    if (btnTabOnline) {
      btnTabOnline.onclick = () => {
        this.rankingTab = 'ONLINE';
        this.renderRanking(false);
      };
    }
    const btnTabLocal = document.getElementById('btn-rank-tab-local');
    if (btnTabLocal) {
      btnTabLocal.onclick = () => {
        this.rankingTab = 'LOCAL';
        this.renderRanking(false);
      };
    }
    const btnRefresh = document.getElementById('btn-rank-refresh');
    if (btnRefresh) {
      btnRefresh.onclick = () => {
        this.onlineRankingCache = null;
        this.renderRanking(true);
      };
    }
    document.getElementById('btn-title-back').onclick = () => {
      this.view = 'MAIN';
      this.highlightRankId = null;
      this.render();
    };

    if (isOnlineTab && (!this.onlineRankingCache || forceRefresh)) {
      online.fetchRanking(20).then((res) => {
        if (this.view !== 'RANKING' || this.rankingTab !== 'ONLINE') return;
        const tbody = document.getElementById('arcade-ranking-tbody');
        if (!tbody) return;
        if (!res.ok) {
          tbody.innerHTML = '<tr><td colspan="7" style="text-align:center;color:#f87171;padding:18px;">⚠ オンライン番付の取得に失敗しました。通信状態を確認するか「💻 ローカル記録」をご覧ください。</td></tr>';
          return;
        }
        this.onlineRankingCache = res;
        this.renderRanking(false);
      });
    }
  }

  // ===== キャンペーン全10ステージ制圧・総合評価＆ネームエントリーモーダル =====
  showCampaignClearModal() {
    if (!this.campaign.data || this.campaign.data.gameMode !== 'campaign' || !this.campaign.data.campaignCleared) {
      return;
    }
    const sum = this.campaign.calculateCampaignFinalScore();
    const aarInfo = this.campaign.getCommanderTitlesAndAar ? this.campaign.getCommanderTitlesAndAar() : null;
    const diffCfg = window.TacticalGame.DIFFICULTIES[sum.difficulty] || window.TacticalGame.DIFFICULTIES.NORMAL;
    const alreadyReg = Boolean(this.campaign.data.campaignResultRegistered);

    const epilogueLines = [
      { cmdId: 'cmd_kurosawa', name: '黒沢 蓮', text: '完全体リヴァイアサン Mk.II の沈黙を確認！ 敵の切り札は完全に打ち砕いたぞ！' },
      { cmdId: 'cmd_kraus', name: 'ヴィクトル・クラウス 准将', text: '見事な指揮であった。同盟国を代表して礼を言う。この勝利は歴史に刻まれるだろう！' },
      { cmdId: 'cmd_minase', name: '水瀬 栞', text: '全戦線で敵軍の投降信号を受信！ 作戦完了です…皆さん、本当にお疲れ様でした！' },
    ];
    const epilogueHtml = `
      <div class="briefing-dialogue" style="text-align:left;margin-bottom:14px;">
        ${epilogueLines.map((l) => `
          <div class="dialogue-row">
            ${window.TacticalGame.getCommanderPortraitSvg(l.cmdId, 34)}
            <div><div class="dialogue-name">${l.name}</div><div class="dialogue-text">「${l.text}」</div></div>
          </div>
        `).join('')}
      </div>
    `;

    this.elClearBody.innerHTML = `
      <div class="clear-badge">ALL ${sum.totalStages} OPERATIONS COMPLETED!</div>
      <h2 class="clear-title">キャンペーン完全制圧！</h2>
      <p class="clear-sub">全戦線の防衛・攻略任務を達成しました。総合成績を算出します。</p>
      ${epilogueHtml}

      <div class="clear-breakdown">
        <div class="cb-row"><span>各ステージ最高スコア合計</span><strong>${sum.stageScoreSum.toLocaleString()} pt</strong></div>
        <div class="cb-row"><span>部隊育成評価（Lv・昇進・改造・レア装備）</span><strong>+${sum.unitGrowthScore.toLocaleString()} pt</strong></div>
        <div class="cb-row"><span>本部機能強化評価</span><strong>+${sum.hqGrowthScore.toLocaleString()} pt</strong></div>
        <div class="cb-divider"></div>
        <div class="cb-row"><span>基礎スコア小計</span><strong>${sum.baseScore.toLocaleString()} pt</strong></div>
        <div class="cb-row"><span>出撃効率倍率（${sum.totalStages}面 ÷ ${sum.sorties}回出撃）</span><strong style="color:#38bdf8">× ${sum.efficiencyMult.toFixed(2)}</strong></div>
        <div class="cb-row"><span>難易度倍率（<span style="color:${diffCfg.color}">${diffCfg.label}</span> / ${sum.ngPlusCycle > 1 ? `NG+${sum.ngPlusCycle}` : '1ST'}）</span><strong style="color:${diffCfg.color}">× ${sum.diffMult.toFixed(2)}</strong></div>
      </div>

      <div class="clear-final-score">
        <span>FINAL TOTAL SCORE</span>
        <strong>${sum.finalScore.toLocaleString()}</strong>
      </div>
      ${aarInfo ? `
        <div style="display:flex;gap:8px;justify-content:center;flex-wrap:wrap;margin:8px 0 10px;">
          <span class="rank-badge" style="background:rgba(56,189,248,0.18);border:1px solid #38bdf8;color:#bae6fd;padding:4px 10px;border-radius:999px;font-size:11.5px;font-weight:700;">🎖️ ${aarInfo.officialMedal}</span>
          <span class="rank-badge" style="background:rgba(245,158,11,0.18);border:1px solid #f59e0b;color:#fde68a;padding:4px 10px;border-radius:999px;font-size:11.5px;font-weight:700;">💊 ${aarInfo.backTitle}</span>
          <button id="btn-clear-open-aar" class="ctrl-btn accent" style="font-size:11.5px;padding:4px 10px;">📄 表裏AARを開く（Xシェア可）</button>
        </div>
      ` : ''}

      <div style="margin:12px 0;padding:10px 12px;background:rgba(15,23,42,0.88);border:1px solid #334155;border-left:3px solid #f59e0b;border-radius:6px;text-align:left;">
        <div style="color:#fde68a;font-weight:bold;font-size:12px;margin-bottom:4px;">📜 クリア特典解放 — 日本立憲連邦［JPN］近代防衛白書 ＆ 戦役検証録</div>
        <div style="font-size:11.5px;color:#cbd5e1;line-height:1.6;margin-bottom:8px;">
          ${(sum.difficulty === 'HARD' || sum.difficulty === 'VERY_HARD')
            ? '🔓 <strong style="color:#fde047;">TOP SECRET 全解禁！</strong> 防衛大学校・戦史研究部の公式白書に加え、クラウス准将の同盟国本国宛て暗号電文と水瀬栞の削除済み追記がすべて閲覧可能になりました（PDF保存対応）。'
            : '🔓 <strong>通常版白書が解放されました！</strong> 本気の戊辰戦争から現代までを辿る防衛白書（PDF保存対応）を閲覧できます。さらに <strong>HARD以上</strong> で制圧するとクラウス准将の機密暗号電文が解禁されます。'}
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;">
          <button id="btn-clear-open-archive" class="ctrl-btn gold" style="font-size:12px;">📜 クリア特典：戦史白書を読む（PDF保存可）</button>
          <a id="link-sister-taisei-clear" href="https://mor826.github.io/taisei_ringi/" target="_blank" rel="noopener noreferrer" class="ctrl-btn" style="text-decoration:none;border-color:#dc2626;color:#fecaca;background:rgba(153,27,27,0.28);font-size:11.5px;">🏛 1840年・分岐前『大政稟議』へ →</a>
          <a id="link-sister-cic-clear" href="https://mor826.github.io/tactical-command-cic/" target="_blank" rel="noopener noreferrer" class="ctrl-btn" style="text-decoration:none;border-color:#0ea5e9;color:#bae6fd;background:rgba(14,165,233,0.18);font-size:11.5px;">📡 別世界線『CIC』へ →</a>
        </div>
      </div>

      ${alreadyReg ? `
        <div class="clear-reg-done">✓ この周回のスコアはランキングへ登録済みです。タイトルの LOAD GAME から「強くてニューゲーム（HARD / VERY HARD）」に挑戦できます！</div>
        <div class="clear-actions">
          <button class="ctrl-btn gold large" id="btn-clear-view-rank">🏆 ランキングボードを見る</button>
          <button class="ctrl-btn accent" id="btn-clear-share">📋 戦果をコピー</button>
          <button class="ctrl-btn" id="btn-clear-replay-ed">🎬 エンディングを見る</button>
          <button class="ctrl-btn primary large" id="btn-clear-close">閉じる</button>
        </div>
      ` : `
        <div class="arcade-entry-box">
          <div style="font-size:11.5px;color:#fde68a;background:rgba(180,83,9,0.28);border:1px dashed #f59e0b;border-radius:5px;padding:6px 9px;margin-bottom:8px;text-align:left;line-height:1.55;">
            🎁 <strong>ランキング登録特典：</strong>1回登録で防衛白書の特別付録<strong>『ボルト1本戦争 ＆ 防衛省人事秘録（同盟兵站・海外視察報告）』</strong>＋HARD限定<strong>『クラウス准将 暗号電文 #00』</strong>が即時解禁！（空欄・仮名OK／そのままワンクリック登録可）
          </div>
          <label for="input-callsign">🕹️ RANKING NAME ENTRY（英数字 3〜10文字・空欄なら自動割当）</label>
          <div class="arcade-entry-row">
            <input id="input-callsign" class="arcade-input" type="text" maxlength="10" placeholder="ACE-01" value="COMMANDER" />
            <button class="ctrl-btn accent large" id="btn-clear-register">🏆 ワンクリック登録</button>
          </div>
        </div>
        <div class="clear-actions">
          <button class="ctrl-btn accent" id="btn-clear-share">📋 戦果をコピー</button>
          <button class="ctrl-btn" id="btn-clear-close">あとで登録する</button>
        </div>
      `}
      <div id="clear-share-msg" style="margin-top:8px;font-size:12px;color:#4ade80;min-height:16px;"></div>
    `;

    this.elClearModal.classList.remove('hidden');

    const btnClearArchive = document.getElementById('btn-clear-open-archive');
    if (btnClearArchive && this.callbacks.onOpenArchive) {
      btnClearArchive.onclick = () => {
        this.callbacks.onOpenArchive();
      };
    }

    const btnOpenAar = document.getElementById('btn-clear-open-aar');
    if (btnOpenAar) {
      btnOpenAar.onclick = () => {
        window.TacticalGame.Utils.loadScriptOnce('src/ui/AarModal.js')
          .then(() => {
            if (window.TacticalGame.AarModal) {
              new window.TacticalGame.AarModal().show(this.campaign);
            }
          })
          .catch(() => {
            alert('AARモーダルの読み込みに失敗しました。');
          });
      };
    }

    const linkTaiseiClear = document.getElementById('link-sister-taisei-clear');
    if (linkTaiseiClear) {
      linkTaiseiClear.onclick = () => window.TacticalGame.Online && window.TacticalGame.Online.trackEvent('worldline_link_click', { target: 'taisei_ringi', source: 'clear_modal' });
    }
    const linkCicClear = document.getElementById('link-sister-cic-clear');
    if (linkCicClear) {
      linkCicClear.onclick = () => window.TacticalGame.Online && window.TacticalGame.Online.trackEvent('worldline_link_click', { target: 'cic', source: 'clear_modal' });
    }

    const btnShare = document.getElementById('btn-clear-share');
    if (btnShare) {
      btnShare.onclick = () => {
        const shareText = `【TACTICAL COMMAND キャンペーン完全制圧！】\n難易度: ${diffCfg.label} (${sum.ngPlusCycle > 1 ? `NG+${sum.ngPlusCycle}` : '1ST'})\n総合スコア: ${sum.finalScore.toLocaleString()} pt（総出撃 ${sum.sorties}回 / 全${sum.totalStages}面）\nhttps://mor826.github.io/tactical-command-td/ #TacticalCommand #フリーゲーム`;
        const msgEl = document.getElementById('clear-share-msg');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(shareText).then(() => {
            if (msgEl) msgEl.textContent = '✓ 戦果テキストをクリップボードへコピーしました！SNSやレビュー欄に貼り付けできます。';
          }).catch(() => prompt('以下の戦果テキストをコピーしてください:', shareText));
        } else {
          prompt('以下の戦果テキストをコピーしてください:', shareText);
        }
      };
    }

    const btnClose = document.getElementById('btn-clear-close');
    if (btnClose) {
      btnClose.onclick = () => this.elClearModal.classList.add('hidden');
    }
    const btnReplayEd = document.getElementById('btn-clear-replay-ed');
    if (btnReplayEd && this.callbacks.onPlayEnding) {
      btnReplayEd.onclick = () => {
        this.elClearModal.classList.add('hidden');
        this.callbacks.onPlayEnding();
      };
    }

    const btnViewRank = document.getElementById('btn-clear-view-rank');
    if (btnViewRank) {
      btnViewRank.onclick = () => {
        this.elClearModal.classList.add('hidden');
        this.callbacks.onReturnToTitle('RANKING');
      };
    }

    const btnReg = document.getElementById('btn-clear-register');
    if (btnReg) {
      btnReg.onclick = async () => {
        const input = document.getElementById('input-callsign');
        const autoTag = `ACE-${String(Math.floor(10 + Math.random() * 89))}`;
        const name = (input && input.value.trim()) ? input.value.trim() : autoTag;
        if (input && !input.value.trim()) input.value = name;
        btnReg.disabled = true;
        btnReg.textContent = '送信中...';
        const { entry } = this.campaign.addRankingEntry(name, sum);
        const online = window.TacticalGame.Online;
        let sentOnline = false;
        let rankPos = null;
        if (online && online.isRankingEnabled()) {
          const runId = `${entry.date}_${entry.score}_${entry.sorties}`;
          const res = await online.submitScore(entry, runId);
          if (res.ok) {
            sentOnline = true;
            rankPos = res.rankPosition || null;
            this.onlineRankingCache = null;
            this.rankingTab = 'ONLINE';
          }
        }
        if (window.TacticalGame.CampaignState && window.TacticalGame.CampaignState.markTdRanked) {
          window.TacticalGame.CampaignState.markTdRanked();
        } else if (window.TacticalGame.ArchiveModal && window.TacticalGame.ArchiveModal.markTdRanked) {
          window.TacticalGame.ArchiveModal.markTdRanked();
        }
        if (online) {
          online.trackEvent('ranking_submit', { online: sentOnline, score: entry.score, difficulty: entry.difficulty });
        }
        const msgEl = document.getElementById('clear-share-msg');
        if (msgEl) {
          const posStr = rankPos ? `全国 第${rankPos}位` : '歴代司令官ボード';
          msgEl.innerHTML = `📡 水瀬 栞：「司令官、${posStr}に記録されました！ 🎁 登録特典として白書の<strong>特別付録『ボルト1本戦争＆防衛省人事秘録』</strong>と<strong>クラウス准将 暗号電文 #00</strong>を解禁しましたよ！」`;
        }
        btnReg.textContent = '✅ 登録完了！';
        setTimeout(() => {
          this.elClearModal.classList.add('hidden');
          this.callbacks.onReturnToTitle('RANKING', entry.id);
        }, 2000);
      };
    }
  }

  // 全7作の姉妹作ポータル一覧（タイトルカード内サブビュー）
  showSisterPortal() {
    const games = (window.TacticalGame.Config && window.TacticalGame.Config.SISTER_GAMES) || [];
    const mv = (window.TacticalGame.Storage && window.TacticalGame.Storage.getMultiverseState)
      ? window.TacticalGame.Storage.getMultiverseState()
      : {};
    const cardsHtml = games.map((g) => {
      const st = mv[g.mvKey] || {};
      const clearedBadge = st.cleared
        ? '<span style="padding:1px 7px;border-radius:999px;background:rgba(34,197,94,0.2);border:1px solid #22c55e;color:#86efac;font-size:10px;font-weight:700;">✓ 踏破済</span>'
        : '<span style="padding:1px 7px;border-radius:999px;background:rgba(51,65,85,0.5);border:1px solid #475569;color:#94a3b8;font-size:10px;">未踏破</span>';
      const actionHtml = g.isCurrent
        ? '<span style="font-size:11px;font-weight:700;color:#38bdf8;">▶ プレイ中</span>'
        : `<a class="ctrl-btn" data-sister-id="${g.id}" href="${g.url}" target="_blank" rel="noopener noreferrer" style="padding:4px 10px;font-size:11px;text-decoration:none;border-color:${g.color};color:${g.textColor};">開く →</a>`;
      return `
        <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 12px;border-radius:10px;border:1px solid ${g.color}55;background:rgba(15,23,42,0.78);">
          <div style="display:flex;align-items:center;gap:10px;min-width:0;">
            <span style="font-size:20px;flex-shrink:0;">${g.icon}</span>
            <div style="min-width:0;">
              <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
                <strong style="color:${g.textColor};font-size:13px;">${g.name}</strong>
                ${clearedBadge}
              </div>
              <div style="font-size:11px;color:#94a3b8;margin-top:2px;">${g.desc}</div>
            </div>
          </div>
          <div style="flex-shrink:0;">${actionHtml}</div>
        </div>
      `;
    }).join('');

    this.elPanel.innerHTML = `
      <div class="title-sub-header">
        <div>
          <h2 style="margin:0;font-size:18px;">🌐 シリーズ姉妹作ポータル（全7作）</h2>
          <div style="font-size:11px;color:#94a3b8;">歴史・産業・軍事・兵站が交錯するマルチバース＆統治OSコレクション</div>
        </div>
        <button class="ctrl-btn" id="btn-sister-back">← タイトルへ戻る</button>
      </div>
      <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(290px,1fr));gap:10px;margin-top:12px;">
        ${cardsHtml}
      </div>
    `;

    const btnBack = document.getElementById('btn-sister-back');
    if (btnBack) btnBack.onclick = () => this.renderMain();
    this.elPanel.querySelectorAll('[data-sister-id]').forEach((a) => {
      a.onclick = () => {
        if (window.TacticalGame.Online) {
          window.TacticalGame.Online.trackEvent('worldline_link_click', { target: a.dataset.sisterId, source: 'sister_portal' });
        }
      };
    });
  }
};
