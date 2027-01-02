// インターミッション（戦略司令部）中核シェル・タブ統括・作戦選択（IntermissionUI.js）
// ※各タブ描画は ImRosterTab / ImTechShopTab / ImUpgradeHqTab / ImTutorial へ責務分割
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.IntermissionUI = class IntermissionUI {
  constructor(campaignState, callbacks) {
    this.campaign = campaignState;
    this.callbacks = callbacks;
    this.activeTab = 'roster'; // roster | commanders | techtree | upgrade | items | hq | shop | stages
    this.selectedUpgradeWeaponId = null;
    this.selectedItemInstId = null;
    this.hqTutDismissed = false;
    this.hqTutTicketNoteDone = false;
    this.hqTutHayamiChecked = false;
    this.hqTutFinalNoteDone = false;
    this.hqTut2Dismissed = false;
    this.hqTut2IntroDone = false;
    this.hqTut2UpgradeIntroDone = false;
    this.hqTut2FinalDone = false;
    this.hqTut2PromoteSkipped = false;
    this.hqTut2UpgradeSkipped = false;
    this.toastMessage = '';

    this.elRoot = document.getElementById('intermission-screen');
    this.elModeLabel = document.getElementById('im-mode-label');
    this.elFunds = document.getElementById('im-funds');
    this.elCleared = document.getElementById('im-cleared');
    this.elBody = document.getElementById('im-body');
    this.elToast = document.getElementById('im-toast');
    this.btnCampaignClear = document.getElementById('btn-im-campaign-clear');
    this.tabButtons = document.querySelectorAll('.im-tab-btn');

    this.bindHeaderEvents();
  }

  bindHeaderEvents() {
    this.tabButtons.forEach((btn) => {
      btn.onclick = () => {
        this.activeTab = btn.dataset.tab;
        this.render();
      };
    });

    const btnPortrait = document.getElementById('btn-im-portrait-mode');
    if (btnPortrait) {
      btnPortrait.onclick = () => {
        const next = window.TacticalGame.togglePortraitMode ? window.TacticalGame.togglePortraitMode() : 'illust';
        this.showToast(next === 'svg' ? '🔷 指揮官ポートレートを『高密度ベクターSVG』へ切り替えました。' : '🖼️ 指揮官ポートレートを『イラスト表示』へ切り替えました。', false);
        this.render();
      };
    }

    const btnTitle = document.getElementById('btn-im-title');
    if (btnTitle) {
      btnTitle.onclick = () => {
        if (this.callbacks.onReturnToTitle) this.callbacks.onReturnToTitle();
      };
    }

    if (this.btnCampaignClear) {
      this.btnCampaignClear.onclick = () => {
        if (this.callbacks.onOpenCampaignClear) this.callbacks.onOpenCampaignClear();
      };
    }

    document.getElementById('btn-im-sortie').onclick = () => {
      const cap = this.campaign.getRosterCostCap();
      const total = this.campaign.getActiveArmyRosterCost();
      if (total > cap) {
        this.activeTab = 'roster';
        this.render();
        this.showToast(`編成コスト(${total})がCAP(${cap})を超過しています！編成を調整するか本部でCAPを拡張してください。`, true);
        return;
      }
      let targetIdx = this.campaign.data.currentStageIndex;
      if (!this.campaign.isStageUnlocked(targetIdx)) {
        targetIdx = this.campaign.getNextPlayableStageIndex(targetIdx);
        this.campaign.data.currentStageIndex = targetIdx;
        this.campaign.save();
      }
      if (!this.campaign.isStageUnlocked(targetIdx)) {
        this.activeTab = 'stages';
        this.render();
        this.showToast('現在出撃可能な作戦がありません。作戦選択タブから選択してください。', true);
        return;
      }
      this.callbacks.onStartStage(targetIdx);
    };
  }

  show(initialTab) {
    if (initialTab) this.activeTab = initialTab;
    this.loadTutFlags();
    this.elRoot.classList.remove('hidden');
    this.render();
  }

  loadTutFlags() {
    const f = (this.campaign.data && this.campaign.data.tutFlags) || {};
    this.hqTutDismissed = Boolean(f.hqTutDismissed);
    this.hqTutTicketNoteDone = Boolean(f.hqTutTicketNoteDone);
    this.hqTutHayamiChecked = Boolean(f.hqTutHayamiChecked);
    this.hqTutFinalNoteDone = Boolean(f.hqTutFinalNoteDone);
    this.hqTut2Dismissed = Boolean(f.hqTut2Dismissed);
    this.hqTut2IntroDone = Boolean(f.hqTut2IntroDone);
    this.hqTut2UpgradeIntroDone = Boolean(f.hqTut2UpgradeIntroDone);
    this.hqTut2FinalDone = Boolean(f.hqTut2FinalDone);
    this.hqTut2PromoteSkipped = Boolean(f.hqTut2PromoteSkipped);
    this.hqTut2UpgradeSkipped = Boolean(f.hqTut2UpgradeSkipped);
  }

  saveTutFlags() {
    if (!this.campaign.data) return;
    this.campaign.data.tutFlags = {
      hqTutDismissed: this.hqTutDismissed,
      hqTutTicketNoteDone: this.hqTutTicketNoteDone,
      hqTutHayamiChecked: this.hqTutHayamiChecked,
      hqTutFinalNoteDone: this.hqTutFinalNoteDone,
      hqTut2Dismissed: this.hqTut2Dismissed,
      hqTut2IntroDone: this.hqTut2IntroDone,
      hqTut2UpgradeIntroDone: this.hqTut2UpgradeIntroDone,
      hqTut2FinalDone: this.hqTut2FinalDone,
      hqTut2PromoteSkipped: this.hqTut2PromoteSkipped,
      hqTut2UpgradeSkipped: this.hqTut2UpgradeSkipped,
    };
    this.campaign.save();
  }

  hide() {
    const oldPopup = document.getElementById('im-tut-big-popup');
    if (oldPopup) oldPopup.remove();
    this.elRoot.classList.add('hidden');
  }

  showToast(msg, isError) {
    this.elToast.textContent = msg;
    this.elToast.className = `im-toast ${isError ? 'error' : 'ok'}`;
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.elToast.textContent = '';
      this.elToast.className = 'im-toast';
    }, 3200);
  }

  isPreferredCommander(cmd, def) {
    return cmd.preferredClasses.includes(def.id) ||
      (def.baseClass && cmd.preferredClasses.includes(def.baseClass));
  }

  render() {
    const data = this.campaign.data;
    this.elFunds.textContent = `${data.funds} CR`;
    const totalStages = data.gameMode === 'campaign'
      ? this.campaign.getCampaignTargetStageCount()
      : window.TacticalGame.STAGES.length;
    this.elCleared.textContent = `${data.clearedStageIds.length} / ${totalStages} 制圧`;

    if (this.elModeLabel) {
      if (data.gameMode === 'campaign') {
        const diff = this.campaign.getDifficultyConfig();
        const cycle = (data.ngPlusCycle || 1) > 1 ? ` NG+${data.ngPlusCycle}` : '';
        this.elModeLabel.innerHTML = `<span style="color:${diff.color}">CAMPAIGN [${diff.label}${cycle}]</span> <small style="color:#94a3b8">出撃${data.sortieCount || 0}回</small>`;
      } else {
        this.elModeLabel.innerHTML = '<span style="color:#38bdf8">FREE MODE</span>';
      }
    }

    if (this.btnCampaignClear) {
      const showClear = data.gameMode === 'campaign' && data.campaignCleared;
      this.btnCampaignClear.classList.toggle('hidden', !showClear);
    }

    const btnPortrait = document.getElementById('btn-im-portrait-mode');
    if (btnPortrait && window.TacticalGame.getPortraitMode) {
      const pm = window.TacticalGame.getPortraitMode();
      btnPortrait.textContent = pm === 'svg' ? '🔷 SVG' : '🖼️ イラスト';
    }

    // 各タブの「やること通知バッジ」を計算（初見の8タブ迷子防止）
    const isCamp = data.gameMode === 'campaign';
    const promotableCount = Object.values(data.commanders || {}).filter((c) => {
      if (!this.campaign.isCommanderUnlocked(c.id)) return false;
      if (c.rank === 'brigadier') return false;
      const order = window.TacticalGame.RANK_ORDER;
      const idx = order.indexOf(c.rank || 'second_lt');
      if (idx === -1 || idx >= order.length - 1) return false;
      const reqLv = window.TacticalGame.PROMOTE_REQ_LEVEL[c.rank] || 2;
      return c.level >= reqLv && (data.promotionSeals || 0) > 0;
    }).length;
    const ticketCount = isCamp ? (data.tier2Tickets || 0) : 0;
    const unequippedItems = (data.ownedItems || []).filter((it) => !it.assignedCommanderId).length;
    const groupOf = (tabId) => {
      if (tabId === 'roster' || tabId === 'commanders') return 'army';
      if (tabId === 'techtree' || tabId === 'shop') return 'develop';
      if (tabId === 'upgrade' || tabId === 'items') return 'enhance';
      return tabId;
    };
    const activeGroup = groupOf(this.activeTab);
    const badgeMap = {
      army: promotableCount > 0 ? `🎖${promotableCount}` : '',
      develop: ticketCount > 0 ? `🎫${ticketCount}` : '',
      enhance: unequippedItems > 0 ? `🎒${unequippedItems}` : '',
    };

    this.tabButtons.forEach((btn) => {
      const grp = btn.dataset.group || btn.dataset.tab;
      btn.classList.toggle('active', grp === activeGroup);
      let badgeEl = btn.querySelector('.im-tab-badge');
      const bText = badgeMap[grp] || '';
      if (bText) {
        if (!badgeEl) {
          badgeEl = document.createElement('span');
          badgeEl.className = 'im-tab-badge';
          badgeEl.style.cssText = 'margin-left:5px;padding:1px 5px;border-radius:999px;background:#ef4444;color:#fff;font-size:10px;font-weight:800;';
          btn.appendChild(badgeEl);
        }
        badgeEl.textContent = bText;
      } else if (badgeEl) {
        badgeEl.remove();
      }
    });

    // チュートリアル用パルス強調を毎回リセット
    this.tabButtons.forEach((b) => b.classList.remove('im-tut-pulse'));
    const sortieBtnEl = document.getElementById('btn-im-sortie');
    if (sortieBtnEl) sortieBtnEl.classList.remove('im-tut-pulse');

    if (this.activeTab === 'roster') this.renderRosterTab();
    else if (this.activeTab === 'commanders') this.renderCommandersTab();
    else if (this.activeTab === 'techtree') this.renderTechTreeTab();
    else if (this.activeTab === 'upgrade') this.renderUpgradeTab();
    else if (this.activeTab === 'items') this.renderItemsTab();
    else if (this.activeTab === 'hq') this.renderHqTab();
    else if (this.activeTab === 'shop') this.renderShopTab();
    else if (this.activeTab === 'stages') this.renderStagesTab();

    // 5タブ統合に伴うグループ内サブ切替バーを上部に挿入（編成/指揮官・開発/売却・改造/装備）
    const subGroups = {
      army: [
        { id: 'roster', label: '📋 出撃編成（搭乗・装備）' },
        { id: 'commanders', label: '🎖️ 指揮官一覧・昇進', badge: promotableCount > 0 ? `${promotableCount}` : '' },
      ],
      develop: [
        { id: 'techtree', label: '🧬 兵器開発ツリー（開発・即購入・換装）', badge: ticketCount > 0 ? `🎫${ticketCount}` : '' },
        { id: 'shop', label: '🛒 兵器一覧購入・売却' },
      ],
      enhance: [
        { id: 'upgrade', label: '🔧 兵器改造（能力・範囲強化）' },
        { id: 'items', label: '🎒 戦術装備管理', badge: unequippedItems > 0 ? `${unequippedItems}` : '' },
      ],
    };
    if (subGroups[activeGroup]) {
      const subBar = document.createElement('div');
      subBar.className = 'im-subtabs';
      subBar.innerHTML = subGroups[activeGroup].map((st) => `
        <button class="im-subtab-btn ${this.activeTab === st.id ? 'active' : ''}" data-subtab="${st.id}">
          ${st.label}${st.badge ? `<span class="im-tab-badge" style="margin-left:6px;padding:1px 6px;border-radius:999px;background:#ef4444;color:#fff;font-size:10px;font-weight:800;">${st.badge}</span>` : ''}
        </button>
      `).join('');
      this.elBody.insertBefore(subBar, this.elBody.firstChild);
      subBar.querySelectorAll('[data-subtab]').forEach((b) => {
        b.onclick = () => {
          this.activeTab = b.dataset.subtab;
          this.render();
        };
      });
    }

    // Stage 1 / Stage 2 クリア直後のインタラクティブ司令部チュートリアル
    this.renderHqInteractiveTutorial(isCamp, data, ticketCount, unequippedItems);
    // V2.0 Phase 3: 未回答の緊急決裁案件（中間管理職の板挟み）があれば上部へ表示
    if (this.renderDecisionTray) {
      this.renderDecisionTray();
    }
  }


  // ===== タブ4: 作戦選択（Chapter 1 / Chapter 2 ＆ 択一ルート分岐対応） =====
  renderStagesTab() {
    const cleared = this.campaign.data.clearedStageIds;
    const envLabels = {
      CLEAR: '晴天（制約なし）',
      NIGHT: '夜間（索敵-18 / 空軍CD+35%）',
      STORM: '暴風雨（空軍CD+60% / 速度低下）',
    };
    const rareHints = {
      stage_07: '🎁 特別報酬：全救出＋評価Sで非売品【🏆 連合軍C4ISRコア】',
      stage_08: '🎁 特別報酬：全施設破壊＋評価Sで非売品【⚡ 試作電磁レール弾(超兵器特攻)】',
      stage_09: '🎁 Ch.1完結報酬：試作超兵器撃破＋評価Sで【👑 英雄勲章「鋼鉄の星」】＆ Tier3設計書×1（Ch.2＆設計書ショップ解放）',
      stage_10: '🎁 Ch.2開幕報酬：評価Sで非売品【🔥 統合戦術オーバードライブ】',
      stage_11a: '🧬 Aルート報酬：Tier 4 専用設計書【📜 特殊作戦群】【📘 16式MCV】／ 評価Sで【🕶️ 先進アクティブ光学迷彩】',
      stage_11b: '🧬 Bルート報酬：Tier 4 専用設計書【🏆 10式戦車】【📕 MLRS】／ 評価Sで【🕶️ 先進アクティブ光学迷彩】',
      stage_12: '🎖️ 特別報酬：同盟国の老将「ヴィクトル・クラウス 准将」加入（専用レア装備付き）＆ 生存同盟軍が最終戦前半に援軍参戦！',
      stage_13a: '🧬 Aルート報酬：Tier 4 専用設計書【✈️ F-35A/F-X/AWACS】【📗 03式中SAM】＋ 最終戦敵空爆-40% ／ 評価Sで【🛰️ イージス統合防空リンク】',
      stage_13b: '🧬 Bルート報酬：Tier 4 専用設計書【📙 C4ISR司令車 / 統合兵站車】＋ 最終戦ジャマー無力化＆通信ラグ-20% ／ 評価Sで【🛰️ イージス統合防空リンク】',
      stage_14: '🔥 最終決戦・前半：Stage 12の同盟軍生存数だけ援軍参戦！ クリア後は残りHP・部隊状態のまま後半戦へ連続突入！',
      stage_15: '👑 最終決戦・後半：完全体超兵器「リヴァイアサン Mk.II」を撃破しキャンペーン完全制圧＆ランキング登録！',
      stage_ex1: '🚃 EX広域(26×16)：★Tier4装備全開放！ 中央駅防衛＆鉄道軌道による南北内線転用（クラウス准将は離脱中）',
      stage_ex2: '🎯 EX広域(26×16)：敵SPG縦深陣地＆弾薬駅2基破壊。上下の森林・山岳迂回路を活用せよ',
      stage_ex3: '❄️ EX広域(28×16)：暴走残党・自律試作要塞「ベヒーモス」封印戦（正史退役花道）',
      stage_ex4: '👑 極限裏ボス(28×18)：北ドイツ全力AI（補給車・後退修理・無人観測飛行船・クルップ列車砲・鉄道スイッチ）',
    };

    const renderStageCard = (st, idx) => {
      const isCleared = cleared.includes(st.id);
      const isUnlocked = this.campaign.isStageUnlocked(idx);
      const isBranchLocked = this.campaign.isStageLockedByBranch(st);
      const isCurrent = idx === this.campaign.data.currentStageIndex;
      const envText = envLabels[st.environment || 'CLEAR'];
      const hs = this.campaign.data.highScores && this.campaign.data.highScores[st.id];
      const hsBadge = hs
        ? `<span class="rank-badge rank-${hs.rank}">BEST: ${hs.rank} (${hs.score.toLocaleString()}pt)</span>`
        : '';
      const rareHintHtml = rareHints[st.id]
        ? `<div style="font-size:11px;color:#fde047;background:rgba(250,204,21,0.08);border:1px solid rgba(250,204,21,0.3);border-radius:5px;padding:5px 8px;">${rareHints[st.id]}</div>`
        : '';
      const branchTag = st.branchGroup
        ? `<span class="tier-badge" style="margin-left:4px;">🔀 分岐${st.branchChoice}（択一）</span>`
        : '';
      const banHint = st.bannedUnitClasses && st.bannedUnitClasses.length > 0
        ? '<div style="font-size:11px;color:#fca5a5;">⚓ 出撃制限：戦車系・重自走砲は出撃不可（軽装・IFV・空軍・FH70牽引砲のみ）</div>'
        : '';
      const statusBadge = isBranchLocked
        ? '<span class="unmanned-badge">🔒 別ルート攻略済</span>'
        : (!isUnlocked ? '<span class="normal-badge">🔒 未解放</span>' : (isCleared ? '<span class="match-badge">制圧済み</span>' : '<span class="unit-badge">未制圧</span>'));
      const noSortiePen = Boolean(this.campaign.getDifficultyConfig().noSortiePenalty);
      const btnText = isBranchLocked
        ? '🔒 今周回は別ルートを選択済み（NG+で挑戦可）'
        : (!isUnlocked
          ? '🔒 前の作戦を制圧すると解放'
          : (isCleared && this.campaign.data.gameMode === 'campaign'
            ? (noSortiePen ? '▶ 再出撃する（資金稼ぎ可・ペナルティなし）' : '▶ 再出撃する（資金稼ぎ可・出撃回数+1）')
            : '▶ この作戦へ出撃'));

      return `
        <div class="im-stage-card ${isCurrent ? 'current' : ''}" style="opacity:${isUnlocked ? 1 : 0.48}">
          <div class="im-stage-head">
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
              <h3>${st.name}</h3>
              ${branchTag}
            </div>
            <div style="display:flex;gap:5px;align-items:center;flex-shrink:0;">
              ${hsBadge}
              ${statusBadge}
            </div>
          </div>
          <p class="im-stage-desc">${st.briefing || ''}</p>
          ${banHint}
          ${rareHintHtml}
          <div class="im-stage-meta">
            <span>天候: <strong>${envText}</strong></span>
            <span>コスト上限: <strong>${st.maxCost}${st.progressiveCost ? ' (時間回復)' : ''}</strong></span>
            <span>クリア報酬: <strong>+${st.clearBonus || 300} CR</strong></span>
            <span>初期配置: <strong>${st.deployZones && st.deployZones.length > 0 ? '指定防衛ゾーン内' : (st.deployMaxCol !== null && st.deployMaxCol !== undefined ? `本陣手前(列0〜${st.deployMaxCol})のみ` : '全エリア可')}</strong></span>
          </div>
          <button class="ctrl-btn ${isUnlocked ? 'primary' : ''}" data-launch-stage="${idx}" ${!isUnlocked ? 'disabled' : ''}>
            ${btnText}
          </button>
        </div>
      `;
    };

    const ch1Cards = [];
    const ch2Cards = [];
    const exCards = [];
    window.TacticalGame.STAGES.forEach((st, idx) => {
      if ((st.chapter || 1) >= 3) exCards.push(renderStageCard(st, idx));
      else if ((st.chapter || 1) >= 2) ch2Cards.push(renderStageCard(st, idx));
      else ch1Cards.push(renderStageCard(st, idx));
    });

    this.elBody.innerHTML = `
      <div class="im-section">
        <div class="im-section-title">
          <span>CHAPTER 1：本土防衛・反攻編（Stage 1〜9 / Tier 1→3 育成フェーズ）</span>
        </div>
        <div class="im-stage-list">${ch1Cards.join('')}</div>
      </div>
      <div class="im-section">
        <div class="im-section-title">
          <span>CHAPTER 2：敵本土反攻・ルート分岐編（Stage 10〜 / Tier 4 専用設計書解禁！）</span>
          <span class="im-hint">🔀 分岐ステージは片方を制圧すると今周回ではもう片方がロックされます</span>
        </div>
        <div class="im-stage-list">${ch2Cards.join('')}</div>
      </div>
      ${exCards.length > 0 ? `
      <div class="im-section">
        <div class="im-section-title">
          <span>CHAPTER EX：極東撤収掩護 ＆ 日独合同実弾大演習（広域マップ・★装備全開放）</span>
          <span class="im-hint">👑 Stage 15 制圧後に解放 ｜ ★Tier 4 装備リミッター完全解除</span>
        </div>
        <div class="im-stage-list">${exCards.join('')}</div>
      </div>` : ''}
    `;

    this.elBody.querySelectorAll('[data-launch-stage]').forEach((btn) => {
      btn.onclick = () => {
        const cap = this.campaign.getRosterCostCap();
        const total = this.campaign.getActiveArmyRosterCost();
        if (total > cap) {
          this.activeTab = 'roster';
          this.render();
          this.showToast(`編成コスト(${total})がCAP(${cap})を超過しています！編成を調整するか本部でCAPを拡張してください。`, true);
          return;
        }
        const idx = Number(btn.dataset.launchStage);
        this.campaign.data.currentStageIndex = idx;
        this.campaign.save();
        this.callbacks.onStartStage(idx);
      };
    });
  }
};

[
  window.TacticalGame.ImTutorialMixin,
  window.TacticalGame.ImDecisionTrayMixin,
  window.TacticalGame.ImRosterTabMixin,
  window.TacticalGame.ImTechShopTabMixin,
  window.TacticalGame.ImUpgradeHqTabMixin,
].forEach((Mixin) => {
  if (!Mixin) return;
  Object.getOwnPropertyNames(Mixin.prototype).forEach((name) => {
    if (name !== 'constructor') {
      Object.defineProperty(
        window.TacticalGame.IntermissionUI.prototype,
        name,
        Object.getOwnPropertyDescriptor(Mixin.prototype, name)
      );
    }
  });
});
