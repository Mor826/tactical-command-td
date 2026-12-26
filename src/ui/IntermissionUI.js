// インターミッション画面UI（編成・指揮官乗り換え・兵器改造・購入/売却・ステージ選択）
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
  }

  // Stage 1 クリア直後向け：水瀬 栞の会話調 8ステップ司令部チュートリアル
  // 1:黒沢→普通科(チケット1) / 2:水瀬→レーダー車(チケット2) / 3:橘(未換装警備班)へ底上げ教導ギア
  // 4:指揮官一覧で速水の得意兵科(砲兵系)確認＋大ポップアップ / 5:FH70開発 / 6:FH70購入 / 7:速水搭乗＆出撃切替 / 8:Stage 2出撃
  renderHqInteractiveTutorial(isCamp, data, ticketCount) {
    // 既存の会話ポップアップがあれば除去
    const oldPopup = document.getElementById('im-tut-big-popup');
    if (oldPopup) oldPopup.remove();

    if (!isCamp || (data.ngPlusCycle || 1) > 1) return;
    const clearedLen = (data.clearedStageIds || []).length;

    // Stage 2クリア後：新規着任＆Tier 1警告＋昇進・兵器改造（補給車/レーダー範囲拡大）の実演ガイド
    if (clearedLen === 2) {
      this.renderStage2HqTutorial(data);
      return;
    }

    if (clearedLen !== 1 || this.hqTutDismissed) return;

    const weapons = data.weapons || [];
    const ownedItems = data.ownedItems || [];

    // ステップ達成状態の判定
    const hasInfantry = weapons.some((w) => w.unitId === 'infantry' || w.unitId === 'ranger_airborne' || w.unitId === 'special_forces');
    const step1Done = hasInfantry || ticketCount <= 1;
    const hasRadar = weapons.some((w) => w.unitId === 'radar' || w.unitId === 'jtps_p18' || w.unitId === 'c4isr_hq_veh');
    const step2Done = hasRadar || ticketCount <= 0;

    const boosterInst = ownedItems.find((it) => it.itemId === 'training_booster');
    const step3Done = Boolean(boosterInst && boosterInst.assignedCommanderId) || ownedItems.some((it) => Boolean(it.assignedCommanderId));

    const hasArtilleryDeveloped = this.campaign.isUnitDeveloped('fh70_howitzer') || this.campaign.isUnitDeveloped('artillery');
    const artilleryWeapon = weapons.find((w) => w.unitId === 'fh70_howitzer' || w.unitId === 'artillery' || w.unitId === 'mlrs');
    const hayamiWeapon = weapons.find((w) => w.assignedCommanderId === 'cmd_hayami');
    const step4Done = this.hqTutHayamiChecked || hasArtilleryDeveloped || Boolean(hayamiWeapon);
    const step5Done = hasArtilleryDeveloped || Boolean(artilleryWeapon) || Boolean(hayamiWeapon);
    const step6Done = Boolean(artilleryWeapon) || Boolean(hayamiWeapon);
    const step7Done = Boolean(hayamiWeapon && hayamiWeapon.active);

    // 未換装の警備班（2部隊目の橘を最優先で特定）
    const unupgradedGuards = weapons.filter((w) => w.unitId === 'recruit_guard' && w.assignedCommanderId);
    const tachibanaGuard = unupgradedGuards.find((w) => w.assignedCommanderId === 'cmd_tachibana') || unupgradedGuards[0] || null;
    const targetCmdId = tachibanaGuard ? tachibanaGuard.assignedCommanderId : 'cmd_tachibana';
    const targetCmd = data.commanders[targetCmdId];
    const targetCmdName = targetCmd ? targetCmd.name.split(' ')[0] : '橘';

    let step = 1;
    if (!step1Done) step = 1;
    else if (!step2Done) step = 2;
    else if (!step3Done) step = 3;
    else if (!step4Done) step = 4;
    else if (!step5Done) step = 5;
    else if (!step6Done) step = 6;
    else if (!step7Done) step = 7;
    else step = 8;

    const pulseTab = (tabId) => {
      const grp = (tabId === 'roster' || tabId === 'commanders') ? 'army'
        : ((tabId === 'techtree' || tabId === 'shop') ? 'develop'
          : ((tabId === 'upgrade' || tabId === 'items') ? 'enhance' : tabId));
      this.tabButtons.forEach((b) => {
        if ((b.dataset.group || b.dataset.tab) === grp) b.classList.add('im-tut-pulse');
      });
      const subBtn = this.elBody.querySelector(`[data-subtab="${tabId}"]`);
      if (subBtn) subBtn.classList.add('im-tut-pulse');
    };

    const minaseSvg = window.TacticalGame.getCommanderPortraitSvg('cmd_minase', 46);
    let badge = `📡 水瀬 栞の司令部ガイド STEP ${step} / 8`;
    let title = '';
    let desc = '';
    let actionHtml = '';

    if (step === 1) {
      title = '「まずはチケット1枚目で、黒沢さんの警備班を『普通科』へ換装しましょう！」';
      desc = '「Stage 1クリア報酬で <strong>🎫 Tier 2 特別換装チケットが2枚</strong> 届いています！『🧬 兵器開発ツリー』で <strong>普通科（歩兵）</strong> の <code>🎫 チケット特例換装</code> を押して、前線を強化しましょう！」';
      if (this.activeTab !== 'techtree') {
        pulseTab('techtree');
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" data-hqtut-go="techtree" style="padding:4px 10px;font-size:12px;">🧬 兵器開発ツリーを開く</button>';
      } else {
        const infBtn = this.elBody.querySelector('[data-t2ticket-target="infantry"]') || this.elBody.querySelector('[data-t2ticket-wpn]');
        if (infBtn) {
          infBtn.classList.add('im-tut-pulse');
          infBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    } else if (step === 2) {
      title = '「続いてチケット2枚目で、私（水瀬）の支援班を『82式レーダー車』へ更新してください！」';
      desc = '「次の Stage 2 からはステルス敵やジャマーが出てきます！ 残り1枚のチケットで <strong>82式指揮通信車（レーダー）</strong> へ換装しておけば、広域索敵も通信ラグ短縮もバッチリですよ！」';
      if (this.activeTab !== 'techtree') {
        pulseTab('techtree');
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" data-hqtut-go="techtree" style="padding:4px 10px;font-size:12px;">🧬 兵器開発ツリーを開く</button>';
      } else {
        const radarBtn = this.elBody.querySelector('[data-t2ticket-target="radar"]') || this.elBody.querySelector('[data-t2ticket-wpn]');
        if (radarBtn) {
          radarBtn.classList.add('im-tut-pulse');
          radarBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    } else if (step === 3) {
      title = `「未換装の警備班（2部隊目の${targetCmdName}さん）に『🔰 新兵教導ギア』を装備しましょう！」`;
      desc = `「<strong>🔰 新兵教導ギア（底上げ装備）</strong>は、火力・HP・装甲をDランク相当まで一気に引き上げる初期救済装備です！ まだTier 1のまま残っている <strong>${targetCmdName}さんの警備班</strong> に持たせれば即戦力になりますよ！」`;
      if (this.activeTab === 'roster') {
        const sel = this.elBody.querySelector(`select[data-equip-cmd="${targetCmdId}"]`) || this.elBody.querySelector('.im-item-select');
        if (sel) {
          sel.classList.add('im-tut-pulse');
          sel.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } else if (this.activeTab === 'items') {
        if (boosterInst && this.selectedItemInstId !== boosterInst.itemInstId) {
          const itemCard = this.elBody.querySelector(`[data-select-item="${boosterInst.itemInstId}"]`);
          if (itemCard) itemCard.classList.add('im-tut-pulse');
        } else {
          const eqSel = document.getElementById('sel-item-assign-cmd');
          if (eqSel) eqSel.classList.add('im-tut-pulse');
        }
      } else {
        pulseTab('roster');
        pulseTab('items');
        actionHtml = `
          <button class="ctrl-btn accent im-tut-pulse" data-hqtut-go="roster" style="padding:4px 10px;font-size:12px;">📋 出撃編成で${targetCmdName}に装備</button>
          <button class="ctrl-btn primary" data-hqtut-go="items" data-hqtut-item="${boosterInst ? boosterInst.itemInstId : ''}" style="padding:4px 10px;font-size:12px;">🎒 装備管理で付ける</button>
        `;
      }
    } else if (step === 4) {
      title = '「新着任の『速水 少尉』の指揮官データを確認しましょう！」';
      desc = '「剛田さんの61式戦車と如月さんのF-4EJ改に加えて、<strong>速水 蒼士 少尉</strong>が司令部へ着任しています！ まずは『🎖️ 指揮官一覧』タブで、速水少尉の得意兵科を確認してみましょう！」';
      if (this.activeTab !== 'commanders') {
        pulseTab('commanders');
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" data-hqtut-go="commanders" style="padding:4px 10px;font-size:12px;">🎖️ 指揮官一覧を開く</button>';
      } else {
        // 速水のカードと「得意兵科：砲兵系」を強調ハイライト＆大きな会話ポップアップを表示！
        const hayamiCard = this.elBody.querySelector('[data-cmd-card="cmd_hayami"]');
        const hayamiPref = this.elBody.querySelector('[data-cmd-pref="cmd_hayami"]');
        if (hayamiCard) {
          hayamiCard.classList.add('im-tut-card-focus');
          setTimeout(() => hayamiCard.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
        }
        if (hayamiPref) hayamiPref.classList.add('im-tut-pulse');

        const popup = document.createElement('div');
        popup.id = 'im-tut-big-popup';
        popup.className = 'im-tut-big-popup';
        popup.innerHTML = `
          <div class="im-tut-big-inner">
            <div class="im-tut-big-portrait">${window.TacticalGame.getCommanderPortraitSvg('cmd_minase', 72)}</div>
            <div class="im-tut-big-content">
              <div class="im-tut-big-speaker">📡 水瀬 栞（作戦参謀補佐）</div>
              <div class="im-tut-big-text">
                「司令官、光っている部分をご覧ください！<br>
                <strong>速水 少尉は『砲兵系（牽引砲・自走砲）』が得意兵科（火力＋15％・通信ラグ−20％）</strong>なようですね！<br>
                今の自軍には火砲がまだ配備されていません。さっそく開発ツリーで <strong>💣 FH70 155mm牽引榴弾砲</strong> を開発・購入して、速水少尉に任せてみましょう！」
              </div>
              <div class="im-tut-big-actions">
                <button class="ctrl-btn accent large im-tut-pulse" id="btn-hqtut-hayami-ok">🧬 了解！ 兵器開発ツリーで火砲を開発する ▶</button>
                <button class="ctrl-btn" id="btn-hqtut-big-skip" style="font-size:11px;">✕ ガイドをスキップ</button>
              </div>
            </div>
          </div>
        `;
        this.elRoot.appendChild(popup);
        const btnOk = document.getElementById('btn-hqtut-hayami-ok');
        if (btnOk) {
          btnOk.onclick = () => {
            this.hqTutHayamiChecked = true;
            this.saveTutFlags();
            this.activeTab = 'techtree';
            this.render();
          };
        }
        const btnBigSkip = document.getElementById('btn-hqtut-big-skip');
        if (btnBigSkip) {
          btnBigSkip.onclick = () => {
            this.hqTutDismissed = true;
            this.saveTutFlags();
            this.render();
          };
        }
      }
    } else if (step === 5) {
      title = '「開発ツリーで速水少尉用の火砲『💣 FH70 155mm牽引榴弾砲』を開発しましょう！」';
      desc = '「『🧬 兵器開発ツリー』の火砲系統にある <strong>FH70 155mm牽引榴弾砲</strong> の <code>🧬 開発 (130 CR)</code> をクリックしてください！ これでショップから購入できるようになります！」';
      if (data.funds < 130) {
        desc = '「現在資金が 130 CR 未満のため、開発は次回以降に進めましょう！ ガイドをスキップして自由編成へ進めます。」';
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" id="btn-hqtut-lowfunds-skip" style="padding:4px 10px;font-size:12px;">✅ 了解（自由準備へ）</button>';
      } else if (this.activeTab !== 'techtree') {
        pulseTab('techtree');
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" data-hqtut-go="techtree" style="padding:4px 10px;font-size:12px;">🧬 兵器開発ツリーを開く</button>';
      } else {
        const devBtn = this.elBody.querySelector('[data-dev-id="fh70_howitzer"]');
        if (devBtn) {
          devBtn.classList.add('im-tut-pulse');
          devBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    } else if (step === 6) {
      title = '「開発完了！ そのまま『💣 FH70 155mm牽引榴弾砲』を1門購入しましょう！」';
      desc = '「開発ツリー上の <code>🛒 即購入 (200 CR)</code>（または『🛒 兵器購入・売却』タブ）から <strong>FH70 155mm牽引榴弾砲</strong> を1門購入してください！」';
      if (data.funds < 200) {
        desc = '「現在資金が 200 CR 未満のため、購入は次回以降に進めましょう！ ガイドをスキップして自由編成へ進めます。」';
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" id="btn-hqtut-lowfunds-skip" style="padding:4px 10px;font-size:12px;">✅ 了解（自由準備へ）</button>';
      } else if (this.activeTab === 'techtree') {
        const ttBuyBtn = this.elBody.querySelector('[data-tt-buy-id="fh70_howitzer"]');
        if (ttBuyBtn) {
          ttBuyBtn.classList.add('im-tut-pulse');
          ttBuyBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } else if (this.activeTab === 'shop') {
        const buyBtn = this.elBody.querySelector('[data-buy-id="fh70_howitzer"]');
        if (buyBtn) {
          buyBtn.classList.add('im-tut-pulse');
          buyBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } else {
        pulseTab('techtree');
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" data-hqtut-go="techtree" style="padding:4px 10px;font-size:12px;">🧬 開発ツリーで即購入する</button>';
      }
    } else if (step === 7) {
      const needAssign = !hayamiWeapon;
      title = needAssign
        ? '「購入できました！ 『📋 出撃編成』で無人FH70に速水少尉を搭乗させましょう！」'
        : '「ナイス乗り換えです！ 最後に『待機中』ボタンをクリックして『✓ 出撃中』へ切り替えましょう！」';
      desc = needAssign
        ? '「買ったばかりの兵器は無人状態です。『📋 出撃編成』で <strong>FH70牽引砲</strong> の指揮官プルダウンから <strong>速水 蒼士 少尉</strong> を選んで搭乗させてください！」'
        : '「指揮官が乗っただけではまだ待機状態です！ 速水少尉の <strong>待機中</strong> ボタンをクリックして <strong>✓ 出撃中</strong> に切り替えれば、次の作戦から戦場へ出せますよ！」';
      if (this.activeTab !== 'roster') {
        pulseTab('roster');
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" data-hqtut-go="roster" style="padding:4px 10px;font-size:12px;">📋 出撃編成を開く</button>';
      } else if (needAssign) {
        const targetWpn = artilleryWeapon || weapons.find((w) => !w.assignedCommanderId);
        const sel = targetWpn ? this.elBody.querySelector(`select[data-weapon-id="${targetWpn.instanceId}"]`) : this.elBody.querySelector('.im-roster-row.is-reserve .im-cmd-select');
        if (sel) {
          sel.classList.add('im-tut-pulse');
          sel.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } else {
        const toggleBtn = this.elBody.querySelector(`[data-toggle-active="${hayamiWeapon.instanceId}"]`);
        if (toggleBtn) {
          toggleBtn.classList.add('im-tut-pulse');
          toggleBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    } else {
      badge = '✅ 司令部チュートリアル完了 — 自由準備＆出撃OK！';
      title = '「最低限の準備は整いました！ あとは司令官のご判断で準備を整え、Stage 2 へ出撃しましょう！」';
      desc = '「残った資金でさらなる開発・兵器改造・装備購入を行うのも自由です。準備が整ったら右上の <strong>▶ 作戦へ出撃</strong> ボタンから次の作戦へ進みましょう！」';
      const sortieBtn = document.getElementById('btn-im-sortie');
      if (sortieBtn) sortieBtn.classList.add('im-tut-pulse');

      if (!this.hqTutFinalNoteDone) {
        const popup = document.createElement('div');
        popup.id = 'im-tut-big-popup';
        popup.className = 'im-tut-big-popup';
        popup.innerHTML = `
          <div class="im-tut-big-inner">
            <div class="im-tut-big-portrait">${window.TacticalGame.getCommanderPortraitSvg('cmd_minase', 72)}</div>
            <div class="im-tut-big-content">
              <div class="im-tut-big-speaker">📡 水瀬 栞（作戦参謀補佐） — 基礎編成完了！</div>
              <div class="im-tut-big-text">
                「司令官、お疲れさまでした！ これで <strong>最低限の準備は整いましたね</strong>。<br>
                残った作戦資金で <strong>さらなる兵器開発を進めるか、装備の購入や兵器改造・本部強化を行うかは司令官のご判断</strong> です。<br>
                準備ができたら、右上の <strong>『▶ 作戦へ出撃』</strong> ボタンから Stage 2 へ進撃しましょう！」
              </div>
              <div class="im-tut-big-actions">
                <button class="ctrl-btn accent large im-tut-pulse" id="btn-hqtut-final-note-ok">✅ 了解！（自由に準備して出撃する）</button>
              </div>
            </div>
          </div>
        `;
        this.elRoot.appendChild(popup);
        const btnOk = document.getElementById('btn-hqtut-final-note-ok');
        if (btnOk) {
          btnOk.onclick = () => {
            this.hqTutFinalNoteDone = true;
            this.saveTutFlags();
            this.render();
          };
        }
      }
    }

    // STEP 2 完了直後（チケット使い切り直後）に「チケット特例換装は使い切り・追加購入やTier 3発展には開発が必要」の大ポップアップを表示
    if (step === 3 && !this.hqTutTicketNoteDone) {
      const popup = document.createElement('div');
      popup.id = 'im-tut-big-popup';
      popup.className = 'im-tut-big-popup';
      popup.innerHTML = `
        <div class="im-tut-big-inner">
          <div class="im-tut-big-portrait">${window.TacticalGame.getCommanderPortraitSvg('cmd_minase', 72)}</div>
          <div class="im-tut-big-content">
            <div class="im-tut-big-speaker">📡 水瀬 栞（作戦参謀補佐） — 特別換装チケットの注意点</div>
            <div class="im-tut-big-text">
              「司令官、特別換装チケットを2枚とも使い切りましたね！<br>
              ここで大事な注意点です。<strong>特別換装チケットはあくまで1機限定の使い切り特例</strong>です。<br>
              今回換装した兵科も、<strong>ショップで新しく購入したり、さらに上位の Tier 3 へ発展させるには、別途『🧬 開発』が必要</strong>になりますよ！<br>
              では次は、チケットが足りず Tier 1 警備班のまま残った <strong>${targetCmdName}さん</strong> を『底上げ装備』で即戦力化しましょう！」
            </div>
            <div class="im-tut-big-actions">
              <button class="ctrl-btn accent large im-tut-pulse" id="btn-hqtut-ticket-note-ok">📋 了解！ ${targetCmdName}さんに底上げ装備を付ける ▶</button>
              <button class="ctrl-btn" id="btn-hqtut-big-skip" style="font-size:11px;">✕ ガイドをスキップ</button>
            </div>
          </div>
        </div>
      `;
      this.elRoot.appendChild(popup);
      const btnOk = document.getElementById('btn-hqtut-ticket-note-ok');
      if (btnOk) {
        btnOk.onclick = () => {
          this.hqTutTicketNoteDone = true;
          this.saveTutFlags();
          this.activeTab = 'roster';
          this.render();
        };
      }
      const btnBigSkip = document.getElementById('btn-hqtut-big-skip');
      if (btnBigSkip) {
        btnBigSkip.onclick = () => {
          this.hqTutDismissed = true;
          this.saveTutFlags();
          this.render();
        };
      }
    }

    const card = document.createElement('div');
    card.className = 'im-tut-card';
    card.innerHTML = `
      <div class="im-tut-top">
        <span class="im-tut-badge">${badge}</span>
        <div class="im-tut-steps">
          <span class="${step1Done ? 'done' : (step === 1 ? 'curr' : '')}">${step1Done ? '✓' : '1'} 普通科</span>
          <span class="${step2Done ? 'done' : (step === 2 ? 'curr' : '')}">${step2Done ? '✓' : '2'} レーダー</span>
          <span class="${step3Done ? 'done' : (step === 3 ? 'curr' : '')}">${step3Done ? '✓' : '3'} 底上げ装備</span>
          <span class="${step4Done ? 'done' : (step === 4 ? 'curr' : '')}">${step4Done ? '✓' : '4'} 速水確認</span>
          <span class="${step5Done ? 'done' : (step === 5 ? 'curr' : '')}">${step5Done ? '✓' : '5'} 砲兵開発</span>
          <span class="${step6Done ? 'done' : (step === 6 ? 'curr' : '')}">${step6Done ? '✓' : '6'} 購入</span>
          <span class="${step7Done ? 'done' : (step === 7 ? 'curr' : '')}">${step7Done ? '✓' : '7'} 搭乗＆出撃</span>
          <span class="${step === 8 ? 'curr' : ''}">8 開戦</span>
        </div>
        <button class="ctrl-btn" id="btn-hqtut-close" style="padding:2px 8px;font-size:11px;">✕ スキップ</button>
      </div>
      <div class="im-tut-body">
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="flex-shrink:0;">${minaseSvg}</div>
          <div>
            <div class="im-tut-title">${title}</div>
            <div class="im-tut-desc">${desc}</div>
          </div>
        </div>
        ${actionHtml ? `<div class="im-tut-actions">${actionHtml}</div>` : ''}
      </div>
    `;
    this.elBody.insertBefore(card, this.elBody.firstChild);

    const btnSkip = document.getElementById('btn-hqtut-close');
    if (btnSkip) {
      btnSkip.onclick = () => {
        this.hqTutDismissed = true;
        this.saveTutFlags();
        this.render();
      };
    }
    const btnLowFundsSkip = document.getElementById('btn-hqtut-lowfunds-skip');
    if (btnLowFundsSkip) {
      btnLowFundsSkip.onclick = () => {
        this.hqTutDismissed = true;
        this.saveTutFlags();
        this.render();
      };
    }
    card.querySelectorAll('[data-hqtut-go]').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.hqtutItem) {
          this.selectedItemInstId = b.dataset.hqtutItem;
        }
        this.activeTab = b.dataset.hqtutGo;
        this.render();
      };
    });
  }

  // Stage 2 クリア直後向け：水瀬 栞の戦力強化ガイド（新着任＆Tier 1警告 ＋ 昇進＆兵器改造の実演指導）
  renderStage2HqTutorial(data) {
    if (this.hqTut2Dismissed) return;

    const weapons = data.weapons || [];
    const commanders = Object.values(data.commanders || {}).filter((c) => this.campaign.isCommanderUnlocked(c.id));
    const order = window.TacticalGame.RANK_ORDER;

    // 残存している Tier 1 見習い兵科の数を集計
    const tier1Count = weapons.filter((w) => {
      const def = this.campaign.getWeaponDef(w);
      return def && (def.tier || 1) === 1;
    }).length;

    // 昇進済み・昇進可能指揮官の判定
    const hasPromoted = commanders.some((c) => !c.allySpecial && c.rank && c.rank !== 'second_lt');
    const promotableCmds = commanders.filter((c) => {
      if (c.allySpecial || c.rank === 'brigadier') return false;
      const idx = order.indexOf(c.rank || 'second_lt');
      if (idx === -1 || idx >= order.length - 1) return false;
      const reqLv = window.TacticalGame.PROMOTE_REQ_LEVEL[c.rank] || 2;
      return c.level >= reqLv && (data.promotionSeals || 0) > 0;
    });
    const step1Done = hasPromoted || this.hqTut2PromoteSkipped;

    // 兵器改造の完了判定＆優先対象（レーダー車／補給車の Tier 2 以上を最優先）
    const totalUpgradeCount = weapons.reduce((sum, w) => {
      return sum + Object.values(w.upgrades || {}).reduce((a, b) => a + b, 0);
    }, 0);
    const supportUpgCandidates = weapons.filter((w) => {
      const d = this.campaign.getWeaponDef(w);
      return d && this.campaign.getUnitMaxUpgradeLevel(d) > 0 &&
        (d.id === 'radar' || d.baseClass === 'radar' || d.id === 'supply' || d.baseClass === 'supply');
    });
    const anyUpgCandidate = weapons.find((w) => {
      const d = this.campaign.getWeaponDef(w);
      return d && this.campaign.getUnitMaxUpgradeLevel(d) > 0;
    }) || null;
    const targetUpgWpn = supportUpgCandidates[0] || anyUpgCandidate;
    const targetUpgDef = targetUpgWpn ? this.campaign.getWeaponDef(targetUpgWpn) : null;
    const targetIsRadar = Boolean(targetUpgDef && (targetUpgDef.id === 'radar' || targetUpgDef.baseClass === 'radar'));
    const targetIsSupply = Boolean(targetUpgDef && (targetUpgDef.id === 'supply' || targetUpgDef.baseClass === 'supply'));
    const minUpgCost = window.TacticalGame.UPGRADE_COSTS ? window.TacticalGame.UPGRADE_COSTS[0] : 120;
    const step2Done = totalUpgradeCount > 0 || this.hqTut2UpgradeSkipped;

    let step = 1;
    if (!step1Done) step = 1;
    else if (!step2Done) step = 2;
    else step = 3;

    const pulseTab = (tabId) => {
      const grp = (tabId === 'roster' || tabId === 'commanders') ? 'army'
        : ((tabId === 'techtree' || tabId === 'shop') ? 'develop'
          : ((tabId === 'upgrade' || tabId === 'items') ? 'enhance' : tabId));
      this.tabButtons.forEach((b) => {
        if ((b.dataset.group || b.dataset.tab) === grp) b.classList.add('im-tut-pulse');
      });
      const subBtn = this.elBody.querySelector(`[data-subtab="${tabId}"]`);
      if (subBtn) subBtn.classList.add('im-tut-pulse');
    };

    const showBigPopup = (speakerTitle, bodyHtml, okLabel, onOk, showSkip = true) => {
      const popup = document.createElement('div');
      popup.id = 'im-tut-big-popup';
      popup.className = 'im-tut-big-popup';
      popup.innerHTML = `
        <div class="im-tut-big-inner">
          <div class="im-tut-big-portrait">${window.TacticalGame.getCommanderPortraitSvg('cmd_minase', 72)}</div>
          <div class="im-tut-big-content">
            <div class="im-tut-big-speaker">${speakerTitle}</div>
            <div class="im-tut-big-text">${bodyHtml}</div>
            <div class="im-tut-big-actions">
              <button class="ctrl-btn accent large im-tut-pulse" id="btn-hqtut2-big-ok">${okLabel}</button>
              ${showSkip ? '<button class="ctrl-btn" id="btn-hqtut2-big-skip" style="font-size:11px;">✕ ガイドをスキップ</button>' : ''}
            </div>
          </div>
        </div>
      `;
      this.elRoot.appendChild(popup);
      const btnOk = document.getElementById('btn-hqtut2-big-ok');
      if (btnOk) btnOk.onclick = onOk;
      const btnSkip = document.getElementById('btn-hqtut2-big-skip');
      if (btnSkip) {
        btnSkip.onclick = () => {
          this.hqTut2Dismissed = true;
          this.saveTutFlags();
          this.render();
        };
      }
    };

    // 開幕大型ポップアップ：新規3名着任報告 ＋ Tier 1 前線投入の危険警告 ＋ 昇進＆改造の実演導入
    if (!this.hqTut2IntroDone) {
      const tier1Warn = tier1Count > 0
        ? `現在まだ <strong>Tier 1 見習い兵科が ${tier1Count} 部隊</strong> 残っていますが、`
        : '';
      const godaSvg = window.TacticalGame.getCommanderPortraitSvg('cmd_goda', 42);
      const kurodaSvg = window.TacticalGame.getCommanderPortraitSvg('cmd_kuroda', 42);
      showBigPopup(
        '📡 水瀬 栞（作戦参謀補佐） — 戦力増強＆Tier 1警告',
        `「司令官、河川市街戦の勝利おめでとうございます！<br>
        新たに <strong>鷹見 少尉（伏兵歩兵）・佐伯 少尉（高速遊撃）・黒田 少尉（対地爆撃）</strong> の3名が着任しました。開発・購入・部隊配備の手順は前回と同じですので、戦術に合わせて編成してあげてくださいね！<br><br>
        ⚠ <strong>重要なお知らせ：</strong>次の Stage 3（北見山地・山岳要塞）からは敵の正規戦車やジャマー車・自走砲が本格投入されます。${tier1Warn}<strong>Tier 1 の見習い兵科は前線では力不足で非常に危険</strong>（兵器改造も不可）ですので、余裕を見て Tier 2 以上へ換装・更新しておきましょう！」
        <div style="display:flex;align-items:center;gap:10px;margin:10px 0 6px;padding:8px 10px;background:rgba(15,23,42,0.75);border-left:3px solid #f59e0b;border-radius:6px;">
          <div style="flex-shrink:0;">${godaSvg}</div>
          <div style="font-size:12px;line-height:1.5;color:#fde68a;">
            <strong style="color:#fbbf24;">🪖 剛田 鉄平：</strong>「……おい水瀬、そうは言っても俺の61式戦車だって50年前の設計だぞ。中央の連中、最新鋭の10式や主力の90式は引っ込めたままだしな……ま、だからこそ『昇進』と『兵器改造』で旧式を化けさせてやるしかねえんだが！」
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;margin:0 0 10px;padding:8px 10px;background:rgba(15,23,42,0.75);border-left:3px solid #38bdf8;border-radius:6px;">
          <div style="flex-shrink:0;">${kurodaSvg}</div>
          <div style="font-size:12px;line-height:1.5;color:#bae6fd;">
            <strong style="color:#38bdf8;">✈️ 黒田 巌（新着任）：</strong>「ははっ、気にするな剛田。航空支援——特に対地爆撃は旧式機だろうと致命的な差にはなりませんよ。空からの支援は俺に任せてください、司令官！」
          </div>
        </div>
        「ふふっ、心強いですね！ というわけで今回は、部隊を一段階引き上げる <strong>${step1Done ? '『🔧 兵器改造（範囲拡大）』' : '『🎖️ 指揮官昇進』と『🔧 兵器改造』'}</strong> を実演でご案内します！」`,
        step1Done ? '🔧 了解！ 「兵器改造」を確認する ▶' : '🎖️ 了解！ まずは「指揮官昇進」を試してみる ▶',
        () => {
          this.hqTut2IntroDone = true;
          this.saveTutFlags();
          this.activeTab = step1Done ? 'upgrade' : 'commanders';
          this.render();
        }
      );
    } else if (step === 2 && !this.hqTut2UpgradeIntroDone) {
      // 昇進完了直後の大型ポップアップ：兵器改造、特に補給車とレーダー車の範囲拡大の重要性を詳細解説
      showBigPopup(
        '📡 水瀬 栞（作戦参謀補佐） — 兵器改造と「支援範囲拡大」の極意',
        `「昇進お疲れさまでした！ 次は <strong>『🔧 兵器改造』</strong> を実演してみましょう。<br>
        Tier 2 以上の兵器は、資金を使って性能を段階的に底上げできます。<br><br>
        💡 <strong>ここが最重要ポイントです！</strong><br>
        火力強化も大事ですが、特に <strong>📡 レーダー車</strong> と <strong>🚚 補給車</strong> の <strong>範囲拡大改造</strong> は戦場全体の勝率を劇的に変えます！<br>
        ・<strong>📡 レーダー車：</strong><code>データリンク出力強化</code> で <strong>通信中継範囲 +0.5マス</strong>＆ラグ緩和強化、<code>索敵センサー強化</code> で <strong>偵察半径 +0.25マス</strong>！<br>
        ・<strong>🚚 補給車：</strong><code>野戦補給能力強化</code> で <strong>補給半径 +0.25マス</strong>＆修理・弾薬補給速度 +20％！（※野戦支援班のままなら Tier 2 補給車へ換装すると改造可能になります）<br><br>
        さっそく『🔧 兵器改造』で、支援兵器（または主力兵器）を1回改造してみましょう！」`,
        '🔧 了解！ 兵器改造タブで範囲拡大を試す ▶',
        () => {
          this.hqTut2UpgradeIntroDone = true;
          this.saveTutFlags();
          if (targetUpgWpn) this.selectedUpgradeWeaponId = targetUpgWpn.instanceId;
          this.activeTab = 'upgrade';
          this.render();
        }
      );
    } else if (step === 3 && !this.hqTut2FinalDone) {
      // 昇進・改造の実演完了ポップアップ
      showBigPopup(
        '📡 水瀬 栞（作戦参謀補佐） — 戦力強化ガイド完了！',
        `「素晴らしい手際です、司令官！ これで <strong>指揮官昇進</strong> と <strong>兵器改造（特にレーダー・補給の範囲拡大）</strong> の要領はバッチリですね！<br><br>
        あとは <strong>新着任の鷹見・佐伯・黒田の3名</strong> への部隊配備や、残っている <strong>Tier 1 部隊（特に雨宮さんの野戦支援班→補給車など）の Tier 2 更新</strong> を司令官のご判断で進めてください。<br>
        準備が整ったら、右上の <strong>『▶ 作戦へ出撃』</strong> から Stage 3 へ進撃しましょう！」`,
        '✅ 了解！（自由に編成・換装して出撃する）',
        () => {
          this.hqTut2FinalDone = true;
          this.saveTutFlags();
          this.render();
        },
        false
      );
    }

    const minaseSvg = window.TacticalGame.getCommanderPortraitSvg('cmd_minase', 46);
    let badge = `📡 水瀬 栞の戦力強化ガイド STEP ${step} / 3`;
    let title = '';
    let desc = '';
    let actionHtml = '';

    if (step === 1) {
      title = '「『🎖️ 指揮官一覧』で Lv.2 以上の指揮官を1名『昇進』させてみましょう！」';
      desc = '「<strong>🎖️ 昇進辞令書</strong> を使うと階級が上がり、<strong>火力・防御・通信の統率ボーナス</strong>・<strong>大隊規模上限</strong>・<strong>上位装備枠</strong> が解放されます！ 光っている指揮官の <code>🎖️ 中尉へ昇進</code> を押してみてください！」';
      if (this.activeTab !== 'commanders') {
        pulseTab('commanders');
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" data-hqtut2-go="commanders" style="padding:4px 10px;font-size:12px;">🎖️ 指揮官一覧を開く</button>';
      } else if (promotableCmds.length > 0) {
        const firstPromo = promotableCmds[0];
        const promoBtn = this.elBody.querySelector(`[data-promote-cmd="${firstPromo.id}"]`);
        if (promoBtn) {
          promoBtn.classList.add('im-tut-pulse');
          if (this.hqTut2IntroDone) {
            setTimeout(() => promoBtn.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
          }
        }
      } else {
        desc = '「現在昇進可能な指揮官（Lv.2以上＆辞令書あり）がいないため、このまま次の『兵器改造』ガイドへ進みましょう！」';
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" id="btn-hqtut2-skip-promote" style="padding:4px 10px;font-size:12px;">🔧 次へ（兵器改造ガイド）▶</button>';
      }
    } else if (step === 2) {
      const targetName = targetUpgDef ? targetUpgDef.name : 'Tier 2以上の兵器';
      const recStatLabel = targetIsRadar
        ? '『データリンク出力強化（通信中継範囲+0.5）』または『索敵センサー強化（偵察半径+0.25）』'
        : (targetIsSupply ? '『野戦補給能力強化（補給半径+0.25・補給速度+20%）』' : 'お好みの強化項目');
      title = `「『🔧 兵器改造』で ${targetName} を1回改造してみましょう！」`;
      desc = `「特に <strong>レーダー車</strong> と <strong>補給車</strong> の範囲拡大は最優先です！ ${recStatLabel} の <code>改造 (${minUpgCost} CR)</code> をクリックして効果を体感してみましょう！」`;
      if (this.activeTab !== 'upgrade') {
        pulseTab('upgrade');
        actionHtml = `<button class="ctrl-btn accent im-tut-pulse" data-hqtut2-go="upgrade" data-hqtut2-wpn="${targetUpgWpn ? targetUpgWpn.instanceId : ''}" style="padding:4px 10px;font-size:12px;">🔧 兵器改造を開く</button>`;
      } else if (!targetUpgWpn || data.funds < minUpgCost) {
        desc = !targetUpgWpn
          ? '「改造可能な Tier 2 以上の兵器がまだありません。先に開発ツリーで Tier 2 兵科へ換装するか、次へ進んでください！」'
          : `「改造資金（${minUpgCost} CR）が不足しています。このままガイドを完了して自由編成へ進みましょう！」`;
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" id="btn-hqtut2-skip-upgrade" style="padding:4px 10px;font-size:12px;">✅ 確認して次へ進む ▶</button>';
      } else if (this.selectedUpgradeWeaponId !== targetUpgWpn.instanceId) {
        const listEl = this.elBody.querySelector(`[data-select-upg="${targetUpgWpn.instanceId}"]`);
        if (listEl) listEl.classList.add('im-tut-pulse');
        actionHtml = `<button class="ctrl-btn accent im-tut-pulse" data-hqtut2-go="upgrade" data-hqtut2-wpn="${targetUpgWpn.instanceId}" style="padding:4px 10px;font-size:12px;">🎯 ${targetName} を選択する</button>`;
      } else {
        const atkBtn = this.elBody.querySelector('[data-do-upgrade="attack"]');
        if (atkBtn && !atkBtn.disabled) {
          atkBtn.classList.add('im-tut-pulse');
          if (this.hqTut2UpgradeIntroDone) {
            setTimeout(() => atkBtn.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
          }
        }
        if (targetIsRadar) {
          const recBtn = this.elBody.querySelector('[data-do-upgrade="recon"]');
          if (recBtn && !recBtn.disabled) recBtn.classList.add('im-tut-pulse');
        }
      }
    } else {
      badge = '✅ 戦力強化ガイド完了 — 新着任配備・Tier 2換装＆出撃OK！';
      title = '「昇進と兵器改造をマスターしました！ 鷹見・佐伯・黒田の配備や Tier 1 の換装を整えて Stage 3 へ出撃しましょう！」';
      desc = '「Tier 1 見習い兵科は前線では危険です。余裕があれば補給車などへの Tier 2 換装も進め、右上の <strong>▶ 作戦へ出撃</strong> から出撃してください！」';
      const sortieBtn = document.getElementById('btn-im-sortie');
      if (sortieBtn) sortieBtn.classList.add('im-tut-pulse');
    }

    const card = document.createElement('div');
    card.className = 'im-tut-card';
    card.innerHTML = `
      <div class="im-tut-top">
        <span class="im-tut-badge">${badge}</span>
        <div class="im-tut-steps">
          <span class="${step1Done ? 'done' : (step === 1 ? 'curr' : '')}">${step1Done ? '✓' : '1'} 指揮官昇進</span>
          <span class="${step2Done ? 'done' : (step === 2 ? 'curr' : '')}">${step2Done ? '✓' : '2'} 兵器改造（範囲拡大）</span>
          <span class="${step === 3 ? 'curr' : ''}">3 編成＆出撃</span>
        </div>
        <button class="ctrl-btn" id="btn-hqtut2-close" style="padding:2px 8px;font-size:11px;">✕ スキップ</button>
      </div>
      <div class="im-tut-body">
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="flex-shrink:0;">${minaseSvg}</div>
          <div>
            <div class="im-tut-title">${title}</div>
            <div class="im-tut-desc">${desc}</div>
          </div>
        </div>
        ${actionHtml ? `<div class="im-tut-actions">${actionHtml}</div>` : ''}
      </div>
    `;
    this.elBody.insertBefore(card, this.elBody.firstChild);

    const btnSkip = document.getElementById('btn-hqtut2-close');
    if (btnSkip) {
      btnSkip.onclick = () => {
        this.hqTut2Dismissed = true;
        this.saveTutFlags();
        this.render();
      };
    }
    const btnSkipPromo = document.getElementById('btn-hqtut2-skip-promote');
    if (btnSkipPromo) {
      btnSkipPromo.onclick = () => {
        this.hqTut2PromoteSkipped = true;
        this.saveTutFlags();
        this.render();
      };
    }
    const btnSkipUpg = document.getElementById('btn-hqtut2-skip-upgrade');
    if (btnSkipUpg) {
      btnSkipUpg.onclick = () => {
        this.hqTut2UpgradeSkipped = true;
        this.saveTutFlags();
        this.render();
      };
    }
    card.querySelectorAll('[data-hqtut2-go]').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.hqtut2Wpn) {
          this.selectedUpgradeWeaponId = b.dataset.hqtut2Wpn;
        }
        this.activeTab = b.dataset.hqtut2Go;
        this.render();
      };
    });
  }

  // ===== 新タブ: 兵器開発ツリー（Tier 1 見習い → Tier 2 → Tier 3汎用設計書 → Tier 4専用設計書＆換装） =====
  renderTechTreeTab() {
    const data = this.campaign.data;
    const funds = data.funds;
    const t2Tickets = data.tier2Tickets || 0;
    const t3Bp = data.tier3Blueprints || 0;
    const t4Bps = data.tier4Blueprints || [];
    const isFree = data.gameMode !== 'campaign';

    const t4OwnedHtml = Object.values(window.TacticalGame.TIER4_BLUEPRINTS).map((bp) => {
      const has = isFree || t4Bps.includes(bp.id);
      return `<span class="bp-chip ${has ? 'owned' : 'locked'}" title="対象: ${bp.targetLabel}">${bp.icon} ${bp.name}${has ? ' ✓' : ' 🔒'}</span>`;
    }).join('');

    const branchesHtml = window.TacticalGame.TECH_TREE_BRANCHES.map((branch) => {
      const catalog = branch.domain === 'army' ? window.TacticalGame.ARMY_UNITS : window.TacticalGame.AIR_UNITS;
      const nodesHtml = branch.tiers.map((unitId, idx) => {
        const def = catalog[unitId];
        if (!def) return '';
        const developed = this.campaign.isUnitDeveloped(unitId);
        const parentDev = !def.treeParent || this.campaign.isUnitDeveloped(def.treeParent);
        const maxUpg = this.campaign.getUnitMaxUpgradeLevel(def);
        const bpDef = def.requiresBlueprintId ? window.TacticalGame.TIER4_BLUEPRINTS[def.requiresBlueprintId] : null;
        const hasReqBp = !def.requiresBlueprintId || isFree || t4Bps.includes(def.requiresBlueprintId);
        const hasT3Bp = !def.requiresTier3Bp || isFree || t3Bp > 0;
        const canDev = !developed && parentDev && hasReqBp && hasT3Bp && funds >= (def.devCost || 0);

        // 手持ちの親機体（換装アップグレード可能な候補）を探す
        const parentCandidates = def.treeParent
          ? data.weapons.filter((w) => w.domain === branch.domain && w.unitId === def.treeParent)
          : [];
        const retrofitCandidates = developed ? parentCandidates : [];

        // 複数候補がある場合は換装対象機体を選べるセレクトを表示
        const formatCandLabel = (w) => {
          const c = w.assignedCommanderId ? data.commanders[w.assignedCommanderId] : null;
          const upgSum = Object.values(w.upgrades || {}).reduce((a, b) => a + b, 0);
          return `${c ? c.name.split(' ')[0] : '無人機'}${upgSum > 0 ? ` (+${upgSum})` : ''}`;
        };
        const candSelectId = `tt-cand-${unitId}`;
        const candSelectHtml = parentCandidates.length > 1
          ? `<select class="im-cmd-select tt-cand-select" id="${candSelectId}" style="width:100%;margin-bottom:4px;font-size:11px;">
              ${parentCandidates.map((w) => `<option value="${w.instanceId}">対象: ${formatCandLabel(w)}</option>`).join('')}
            </select>`
          : '';

        // Tier 2 特別換装チケットで即換装（未開発でも1機だけ特例換装可。増産・Tier3発展には別途開発が必要）
        let ticketBtnHtml = '';
        if (!isFree && def.tier === 2 && t2Tickets > 0 && parentCandidates.length > 0) {
          const cand = parentCandidates[0];
          const cmdShort = formatCandLabel(cand);
          ticketBtnHtml = `
            <button class="ctrl-btn accent tt-btn" data-t2ticket-wpn="${cand.instanceId}" data-t2ticket-select="${parentCandidates.length > 1 ? candSelectId : ''}" data-t2ticket-target="${unitId}" title="未開発でもこの1機を特例でTier 2へ換装します（ショップ量産・Tier 3開発には別途開発が必要）">
              🎫 チケット特例換装（${parentCandidates.length > 1 ? '選択機体' : cmdShort}→無料）
            </button>
          `;
        }

        let actionHtml = '';
        if (developed) {
          const canBuyNow = funds >= def.price;
          const quickBuyBtn = `<button class="ctrl-btn ${canBuyNow ? 'accent' : ''} tt-btn" data-tt-buy-domain="${branch.domain}" data-tt-buy-id="${unitId}" ${!canBuyNow ? 'disabled' : ''}>🛒 即購入 (${def.price} CR)</button>`;
          if (retrofitCandidates.length > 0) {
            const firstW = retrofitCandidates[0];
            const rCost = this.campaign.getRetrofitCost(firstW, def);
            const canRetro = funds >= rCost;
            actionHtml = `
              <div class="tt-dev-done">✓ 開発済（購入・換装可）</div>
              ${candSelectHtml}
              ${ticketBtnHtml}
              <button class="ctrl-btn ${canRetro ? 'primary' : ''} tt-btn" data-retrofit-wpn="${firstW.instanceId}" data-retrofit-select="${retrofitCandidates.length > 1 ? candSelectId : ''}" data-retrofit-target="${unitId}" ${!canRetro ? 'disabled' : ''}>
                ⬆ 手持ち機体を換装 (${rCost} CR)
              </button>
              ${quickBuyBtn}
            `;
          } else {
            actionHtml = `
              <div class="tt-dev-done">✓ 開発済（ショップ購入可）</div>
              ${quickBuyBtn}
            `;
          }
        } else {
          let reqText = `開発費 ${def.devCost} CR`;
          if (def.requiresTier3Bp) reqText += ' ＋ 📘Tier3設計書×1';
          if (bpDef) reqText += ` ＋ ${bpDef.icon}${bpDef.name}`;
          const btnLabel = !parentDev
            ? '🔒 親兵科を先に開発'
            : (!hasReqBp ? '🔒 専用設計書が必要' : (!hasT3Bp ? '🔒 Tier3設計書不足' : `🧬 開発 (${def.devCost} CR)`));
          actionHtml = `
            <div class="tt-req">${reqText}</div>
            ${ticketBtnHtml ? candSelectHtml : ''}
            ${ticketBtnHtml}
            <button class="ctrl-btn ${canDev ? 'accent' : ''} tt-btn" data-dev-domain="${branch.domain}" data-dev-id="${unitId}" ${!canDev ? 'disabled' : ''}>
              ${btnLabel}
            </button>
          `;
        }

        const arrowHtml = idx < branch.tiers.length - 1 ? '<div class="tt-arrow">➔</div>' : '';
        return `
          <div class="tt-node tier-${def.tier} ${developed ? 'developed' : (parentDev ? 'available' : 'locked')}">
            <div class="tt-node-head">
              <span class="tt-tier-tag t${def.tier}">TIER ${def.tier}</span>
              <span class="tt-upg-cap">改造上限 Lv.${maxUpg}</span>
            </div>
            <div class="tt-node-name">${def.icon} ${def.name}</div>
            <div class="tt-node-spec" title="${branch.domain === 'army' ? '戦場への配備コスト・最大耐久・攻撃力' : 'CD（クールダウン）：再出撃までの補給待ち時間'}">${branch.domain === 'army' ? `コスト:${def.cost} / HP:${def.maxHp} / 火力:${def.attack}` : `CD:${def.cooldown}s / 火力:${def.attack}`}</div>
            <div class="tt-node-desc">${def.roleDesc}</div>
            ${actionHtml}
          </div>
          ${arrowHtml}
        `;
      }).join('');

      return `
        <div class="tt-branch-row">
          <div class="tt-branch-title">${branch.title}</div>
          <div class="tt-chain">${nodesHtml}</div>
        </div>
      `;
    }).join('');

    const ch2Unlocked = this.campaign.isChapter2Unlocked();
    this.elBody.innerHTML = `
      <div class="im-section">
        <div class="im-section-title">
          <span>🧬 兵器開発ツリー（Tier 1 見習い → Tier 2 → Tier 3 汎用設計書 → Tier 4 兵科専用設計書）</span>
          <span class="im-hint">開発するとショップ購入が解禁され、手持ちの下位機体から改造値を引き継いで「換装アップグレード」もできます</span>
        </div>
        <div class="tt-bp-bar">
          <div class="tt-bp-t3">
            <strong>🎫 Tier 2 特別換装チケット：</strong>
            <span style="color:#4ade80;font-size:15px;font-weight:800;margin-right:16px;">${isFree ? '∞ (フリー)' : `${t2Tickets} 枚`}</span>
            <strong>📘 Tier 3 汎用開発設計書：</strong>
            <span style="color:#38bdf8;font-size:15px;font-weight:800;">${isFree ? '∞ (フリー)' : `${t3Bp} 枚`}</span>
            ${!isFree ? (ch2Unlocked
              ? `<button class="ctrl-btn ${funds >= 360 ? 'primary' : ''}" id="btn-tt-buy-t3bp" ${funds < 360 ? 'disabled' : ''} style="margin-left:10px;">Tier3設計書を購入 (360 CR)</button>`
              : `<span class="normal-badge" style="margin-left:10px;">🔒 購入はChapter 2（Stage 9制圧後）に解放</span>`) : ''}
          </div>
          <div class="tt-bp-t4-list">
            <strong style="font-size:11px;color:#fde047;">🏆 Tier 4 兵科専用設計書（ステージ報酬・ボス撃破で獲得）：</strong>
            <div class="bp-chip-wrap">${t4OwnedHtml}</div>
          </div>
        </div>
        <div class="tt-branches">${branchesHtml}</div>
      </div>
    `;

    const btnBuyT3 = document.getElementById('btn-tt-buy-t3bp');
    if (btnBuyT3) {
      btnBuyT3.onclick = () => {
        const res = this.campaign.buyTier3Blueprint();
        if (!res.ok) this.showToast(res.reason, true);
        else {
          if (this.callbacks.onPlayCash) this.callbacks.onPlayCash();
          this.showToast('📘 Tier 3 汎用開発設計書を購入しました！', false);
          this.render();
        }
      };
    }

    this.elBody.querySelectorAll('[data-dev-id]').forEach((btn) => {
      btn.onclick = () => {
        const res = this.campaign.developUnit(btn.dataset.devDomain, btn.dataset.devId);
        if (!res.ok) this.showToast(res.reason, true);
        else {
          if (this.callbacks.onPlayCash) this.callbacks.onPlayCash();
          this.showToast(`🧬 【${res.def.name}】の開発に成功！ショップ購入＆換装が可能になりました！`, false);
          this.render();
        }
      };
    });

    this.elBody.querySelectorAll('[data-t2ticket-wpn]').forEach((btn) => {
      btn.onclick = () => {
        const selEl = btn.dataset.t2ticketSelect ? document.getElementById(btn.dataset.t2ticketSelect) : null;
        const wpnId = selEl ? selEl.value : btn.dataset.t2ticketWpn;
        const res = this.campaign.useTier2Ticket(wpnId, btn.dataset.t2ticketTarget);
        if (!res.ok) this.showToast(res.reason, true);
        else {
          if (this.callbacks.onPlayCash) this.callbacks.onPlayCash();
          this.showToast(`🎫 特別換装チケットで【${res.targetDef.name}】へ特例換装しました！（増産・Tier 3発展には開発が必要です）`, false);
          this.render();
        }
      };
    });

    this.elBody.querySelectorAll('[data-tt-buy-id]').forEach((btn) => {
      btn.onclick = () => {
        this.handleWeaponPurchase(btn.dataset.ttBuyDomain, btn.dataset.ttBuyId);
      };
    });

    this.elBody.querySelectorAll('[data-retrofit-wpn]').forEach((btn) => {
      btn.onclick = () => {
        const selEl = btn.dataset.retrofitSelect ? document.getElementById(btn.dataset.retrofitSelect) : null;
        const wpnId = selEl ? selEl.value : btn.dataset.retrofitWpn;
        const res = this.campaign.retrofitWeapon(wpnId, btn.dataset.retrofitTarget);
        if (!res.ok) this.showToast(res.reason, true);
        else {
          if (this.callbacks.onPlayCash) this.callbacks.onPlayCash();
          this.showToast(`⬆ 【${res.targetDef.name}】へ換装アップグレード完了！（指揮官・改造レベル引継）`, false);
          this.render();
        }
      };
    });
  }

  // ===== タブ1: 出撃編成＆指揮官乗り換え =====
  renderRosterTab() {
    const data = this.campaign.data;
    const commandersList = Object.values(data.commanders).filter((c) => this.campaign.isCommanderUnlocked(c.id));
    const armyWeapons = data.weapons.filter((w) => w.domain === 'army');
    const airWeapons = data.weapons.filter((w) => w.domain === 'air');
    const activeArmyCount = armyWeapons.filter((w) => w.active).length;
    const activeAirCount = airWeapons.filter((w) => w.active).length;

    const renderWeaponRow = (w) => {
      const def = this.campaign.getWeaponDef(w);
      const cmd = w.assignedCommanderId ? data.commanders[w.assignedCommanderId] : null;
      const preferred = cmd ? this.isPreferredCommander(cmd, def) : false;
      const totalUpg = Object.values(w.upgrades).reduce((a, b) => a + b, 0);

      const optionsHtml = [
        `<option value="" ${!cmd ? 'selected' : ''}>-- 無人（未配属） --</option>`,
        ...commandersList.map((c) => {
          const isPref = this.isPreferredCommander(c, def);
          const sel = cmd && c.id === cmd.id ? 'selected' : '';
          const riding = data.weapons.find((other) => other.assignedCommanderId === c.id && other.instanceId !== w.instanceId);
          const rideTag = riding ? ` [${this.campaign.getWeaponDef(riding).shortName}から乗換]` : '';
          return `<option value="${c.id}" ${sel}>${isPref ? '★ ' : ''}${c.name} (Lv.${c.level})${rideTag}</option>`;
        }),
      ].join('');

      const eqItem = cmd ? this.campaign.getCommanderEquippedItem(cmd.id) : null;
      const rankInfo = cmd
        ? (window.TacticalGame.RANK_DEFS[cmd.rank] || window.TacticalGame.RANK_DEFS.captain)
        : null;
      const rankCost = rankInfo ? rankInfo.cost : 0;
      const itemCost = eqItem && eqItem.def.costMod ? eqItem.def.costMod : 0;
      const effCost = w.domain === 'army'
        ? Math.max(5, def.cost + rankCost + itemCost)
        : def.cooldown;
      const costBreakdown = w.domain === 'army'
        ? `実効コスト: <strong>${effCost}</strong> <small>(兵器${def.cost}${rankCost > 0 ? `+階級${rankCost}` : ''}${itemCost !== 0 ? `${itemCost > 0 ? '+' : ''}${itemCost}装備` : ''})</small> / 規模上限: <strong style="color:#38bdf8">${rankInfo ? rankInfo.maxEchelon : '—'}</strong>`
        : `再出撃CD: ${def.cooldown}s`;

      // この指揮官が選択できる戦術アイテム一覧（陸軍・空軍共通、階級による装備ティア制限あり）
      let itemSelectHtml = '';
      if (cmd) {
        const owned = data.ownedItems || [];
        const itemOpts = [
          `<option value="">-- 装備なし --</option>`,
          ...owned.map((it) => {
            const idef = window.TacticalGame.ITEMS[it.itemId];
            if (!idef) return '';
            const isMine = it.assignedCommanderId === cmd.id;
            const chk = this.campaign.canCommanderEquipItem(cmd.id, idef);
            const otherCmd = it.assignedCommanderId && !isMine ? data.commanders[it.assignedCommanderId] : null;
            const costStr = idef.costMod >= 0 ? `+${idef.costMod}` : `${idef.costMod}`;
            const reqTag = !chk.ok ? ` [🔒${idef.tier === 2 ? '中尉〜' : '大尉〜'}]` : '';
            const tag = otherCmd ? ` [${otherCmd.name.split(' ')[0]}から外す]` : '';
            return `<option value="${it.itemInstId}" ${isMine ? 'selected' : ''} ${!chk.ok && !isMine ? 'disabled' : ''}>[T${idef.tier || 1}] ${idef.icon} ${idef.shortName} (コスト${costStr})${reqTag}${tag}</option>`;
          }),
        ].join('');
        itemSelectHtml = `
          <select class="im-item-select" data-equip-cmd="${cmd.id}" title="指揮官に戦術装備を装着（少尉:T1 / 中尉:T2 / 大尉〜:T3〜4）">
            ${itemOpts}
          </select>
        `;
      }

      const portraitHtml = cmd
        ? window.TacticalGame.getCommanderPortraitSvg(cmd.id, 38)
        : '<div class="portrait-empty">無人</div>';

      return `
        <div class="im-roster-row ${w.active ? 'is-active' : 'is-reserve'}">
          <div class="im-order-btns">
            <button class="order-btn" data-move-order="${w.instanceId}" data-dir="-1" title="上（左）へ移動">▲</button>
            <button class="order-btn" data-move-order="${w.instanceId}" data-dir="1" title="下（右）へ移動">▼</button>
          </div>
          ${portraitHtml}
          <div class="im-roster-main">
            <div class="im-weapon-head">
              <span class="im-weapon-icon">${def.icon}</span>
              <span class="im-weapon-name">${def.name}</span>
              <span class="tt-tier-tag t${def.tier || 1}">TIER ${def.tier || 1}</span>
              <span class="role-tag ${def.roleTagType || ''}">${def.roleTag || ''}</span>
              ${totalUpg > 0 ? `<span class="upg-badge">改造 +${totalUpg}</span>` : ''}
              ${eqItem ? `<span class="tier-badge">${eqItem.def.icon} ${eqItem.def.shortName}</span>` : ''}
            </div>
            <div class="im-weapon-meta">
              ${costBreakdown} /
              ${cmd
                ? `スキル: <strong style="color:#f59e0b">${cmd.skillName}</strong> — ${cmd.skillDesc}`
                : '<span style="color:#f87171">無人状態：指揮官を搭乗させると出撃編成に組み込めます</span>'}
            </div>
          </div>

          <div class="im-roster-controls">
            <div class="im-cmd-select-wrap">
              <select class="im-cmd-select" data-weapon-id="${w.instanceId}">
                ${optionsHtml}
              </select>
              ${itemSelectHtml}
              ${cmd
                ? (preferred ? '<span class="match-badge">得意兵科 +15%</span>' : '<span class="normal-badge">通常適性</span>')
                : '<span class="unmanned-badge">無人</span>'}
            </div>
            <div style="display:flex;gap:4px;align-items:center;">
              <button class="ctrl-btn" data-quick-tab="upgrade" data-quick-weapon="${w.instanceId}" style="padding:3px 7px;font-size:11px;" title="この兵器の改造画面へ移動">🔧 強化</button>
              <button class="ctrl-btn" data-quick-tab="items" data-quick-item="${eqItem ? eqItem.inst.itemInstId : ''}" style="padding:3px 7px;font-size:11px;" title="戦術装備タブへ移動">🎖 装備</button>
              <button class="ctrl-btn ${w.active ? 'primary' : ''}" data-toggle-active="${w.instanceId}" ${!cmd && !w.active ? 'disabled' : ''}>
                ${w.active ? '✓ 出撃中' : (cmd ? '待機中' : '搭乗待ち')}
              </button>
            </div>
          </div>
        </div>
      `;
    };

    const armyCostTotal = this.campaign.getActiveArmyRosterCost();
    const armyCostCap = this.campaign.getRosterCostCap();
    const isOverCap = armyCostTotal > armyCostCap;

    this.elBody.innerHTML = `
      <div class="im-section">
        <div class="im-section-title">
          <span>
            陸軍部隊編成（枠: ${activeArmyCount} / 12 ｜ <span title="CAP（キャパシティ）：出撃編成に組み込める陸軍部隊コストの合計上限。本部強化で拡張可能">編成コスト</span>:
            <strong style="color:${isOverCap ? '#ef4444' : '#22c55e'}" title="CAP上限を超えると出撃できません">${armyCostTotal} / ${armyCostCap} CAP</strong>）
          </span>
          <span class="im-hint">${isOverCap ? '⚠ CAP超過中！編成を外すか本部強化でCAPを拡張してください' : '軽量部隊を多く並べるか、精鋭部隊を少数組むか自由に編成できます'}</span>
        </div>
        <div class="im-roster-list">
          ${armyWeapons.map(renderWeaponRow).join('')}
        </div>
      </div>

      <div class="im-section">
        <div class="im-section-title">
          <span>後方航空基地編成（出撃枠: ${activeAirCount} / 3）</span>
          <span class="im-hint">空軍機体にも指揮官を自由に乗り換え可能です</span>
        </div>
        <div class="im-roster-list">
          ${airWeapons.map(renderWeaponRow).join('')}
        </div>
      </div>
    `;

    // イベントバインド
    this.elBody.querySelectorAll('.im-cmd-select').forEach((sel) => {
      sel.onchange = () => {
        this.campaign.assignCommander(sel.dataset.weaponId, sel.value);
        this.showToast('指揮官の乗り換えを完了しました。', false);
        this.render();
      };
    });

    this.elBody.querySelectorAll('.im-item-select').forEach((sel) => {
      sel.onchange = () => {
        const res = this.campaign.equipItemToCommander(sel.dataset.equipCmd, sel.value);
        if (res && !res.ok) this.showToast(res.reason || '装備の変更に失敗しました。', true);
        else this.showToast('戦術アイテムの装備を変更しました。', false);
        this.render();
      };
    });

    this.elBody.querySelectorAll('[data-move-order]').forEach((btn) => {
      btn.onclick = () => {
        const dir = Number(btn.dataset.dir);
        if (this.campaign.moveWeaponOrder(btn.dataset.moveOrder, dir)) {
          this.render();
        }
      };
    });

    this.elBody.querySelectorAll('[data-quick-tab]').forEach((btn) => {
      btn.onclick = () => {
        if (btn.dataset.quickWeapon) {
          this.selectedUpgradeWeaponId = btn.dataset.quickWeapon;
        }
        if (btn.dataset.quickItem) {
          this.selectedItemInstId = btn.dataset.quickItem;
        }
        this.activeTab = btn.dataset.quickTab;
        this.render();
      };
    });

    this.elBody.querySelectorAll('[data-toggle-active]').forEach((btn) => {
      btn.onclick = () => {
        const res = this.campaign.toggleWeaponActive(btn.dataset.toggleActive);
        if (!res.ok) this.showToast(res.reason, true);
        else this.render();
      };
    });
  }

  // パワプロ風ランク(SS〜G)判定ヘルパー（105以上でSS解禁！）
  getPowerProGrade(score) {
    const v = Math.max(0, Math.min(130, Math.round(score)));
    if (v >= 105) return { grade: 'SS', score: v };
    if (v >= 90) return { grade: 'S', score: v };
    if (v >= 80) return { grade: 'A', score: v };
    if (v >= 70) return { grade: 'B', score: v };
    if (v >= 60) return { grade: 'C', score: v };
    if (v >= 50) return { grade: 'D', score: v };
    if (v >= 40) return { grade: 'E', score: v };
    if (v >= 30) return { grade: 'F', score: v };
    return { grade: 'G', score: v };
  }

  // 指揮官の適性区分（陸軍向き / 空軍向き / 陸空両用）を判定
  getCommanderDomainType(cmd) {
    const airIds = new Set(['fighter', 'bomber', 'recon_plane', 'stealth_fighter', 'stealth_bomber', 'recon_uav']);
    const hasAir = cmd.preferredClasses.some((c) => airIds.has(c));
    const hasArmy = cmd.preferredClasses.some((c) => !airIds.has(c));
    if (hasAir && hasArmy) return { type: 'hybrid', label: '⭐ 陸空両用' };
    if (hasAir) return { type: 'air', label: '✈️ 空軍向き' };
    return { type: 'army', label: '🪖 陸軍向き' };
  }

  // ===== タブ1.5: 指揮官ステータス一覧 =====
  renderCommandersTab() {
    const data = this.campaign.data;
    const commanders = Object.values(data.commanders).filter((c) => this.campaign.isCommanderUnlocked(c.id));
    const classNames = {
      infantry: '歩兵系',
      mech_infantry: '機械化歩兵',
      tank: '戦車系',
      artillery: '自走砲/MLRS',
      aa_vehicle: '対空/SAM',
      radar: 'レーダー車',
      supply: '補給隊',
      fighter: '戦闘機系',
      bomber: '爆撃機系',
      recon_plane: '偵察機/UAV',
    };

    const renderStatCell = (label, gradeObj, rawText) => `
      <div class="pp-stat-cell" title="実効補正: ${rawText}">
        <span class="pp-stat-label">${label}</span>
        <span class="pp-stat-val">
          <span class="pp-grade grade-${gradeObj.grade}">${gradeObj.grade}</span>
          <span class="pp-num">(${gradeObj.score})</span>
        </span>
      </div>
    `;

    const cardsHtml = commanders.map((cmd) => {
      const lvBonus = (cmd.level - 1) * (cmd.growthMult !== undefined ? cmd.growthMult : 1.0);
      const rankInfo = window.TacticalGame.RANK_DEFS[cmd.rank] || window.TacticalGame.RANK_DEFS.captain;
      const domainInfo = this.getCommanderDomainType(cmd);
      const eqItem = this.campaign.getCommanderEquippedItem(cmd.id);
      const itemDef = eqItem ? eqItem.def : null;
      const itemAcc = itemDef && itemDef.accBonus ? itemDef.accBonus : 0;
      const itemRecon = itemDef && itemDef.reconBonus ? itemDef.reconBonus : 0;
      const itemCommBonus = itemDef && itemDef.commDelayMult ? Math.round((1 - itemDef.commDelayMult) * 100) : 0;
      const itemAtkBonus = itemDef && (itemDef.vsBossMult || itemDef.vsArmorMult) ? 12 : 0;
      const itemDefBonus = itemDef && itemDef.hpMult ? Math.round((itemDef.hpMult - 1) * 40) : 0;

      const effAtk = Math.round((cmd.attackBonus + (rankInfo.atkBonus || 0) + lvBonus * 0.06) * 100) + itemAtkBonus;
      const effDef = Math.round((cmd.defenseBonus + (rankInfo.defBonus || 0) + lvBonus * 0.04) * 100) + itemDefBonus;
      const effComm = Math.min(85, Math.round((cmd.commSpeed + (rankInfo.commBonus || 0) + lvBonus * 0.03) * 100) + itemCommBonus);
      const effRecon = cmd.reconBonus + lvBonus * 2 + itemRecon;
      const effAcc = (cmd.accBonus || 0) + lvBonus * 2 + itemAcc;
      const effEvd = cmd.evadeBonus || 0;
      const expNeeded = cmd.level * 100;
      const expPct = Math.round((cmd.exp / expNeeded) * 100);

      // 0〜100のパワプロ式能力値へ換算（装備アイテム補正込み！）
      const gAtk = this.getPowerProGrade(20 + effAtk * 1.45);
      const gDef = this.getPowerProGrade(25 + effDef * 1.8);
      const gAcc = this.getPowerProGrade(35 + effAcc * 2.5);
      const gEvd = this.getPowerProGrade(30 + effEvd * 4.2);
      const gComm = this.getPowerProGrade(20 + effComm * 1.45);
      const gRecon = this.getPowerProGrade(25 + effRecon * 2.3);

      const riding = data.weapons.find((w) => w.assignedCommanderId === cmd.id);
      const ridingLabel = riding
        ? `${this.campaign.getWeaponDef(riding).icon} ${this.campaign.getWeaponDef(riding).name}${riding.active ? ' [出撃中]' : ' [待機]'}`
        : '未配属（司令部待機）';
      const extras = window.TacticalGame.COMMANDER_EXTRAS && window.TacticalGame.COMMANDER_EXTRAS[cmd.id];
      const activeSk = extras ? window.TacticalGame.ACTIVE_SKILLS[extras.activeSkillId] : null;
      const p2 = extras ? extras.passive2 : null;
      const p2Unlocked = cmd.level >= 3;

      const order = window.TacticalGame.RANK_ORDER;
      const currRankIdx = order.indexOf(cmd.rank || 'second_lt');
      const nextRankId = currRankIdx >= 0 && currRankIdx < order.length - 1 ? order[currRankIdx + 1] : null;
      const nextRankDef = nextRankId ? window.TacticalGame.RANK_DEFS[nextRankId] : null;
      const reqLv = window.TacticalGame.PROMOTE_REQ_LEVEL[cmd.rank] || 99;
      const canPromote = Boolean(nextRankDef && cmd.level >= reqLv && (data.promotionSeals || 0) > 0);

      const prefHtml = cmd.preferredClasses
        .map((cid) => `<span class="match-badge">${classNames[cid] || cid}</span>`)
        .join(' ');

      const portraitHtml = window.TacticalGame.getCommanderPortraitSvg(cmd.id, 52);

      return `
        <div class="im-cmd-card domain-${domainInfo.type}" data-cmd-card="${cmd.id}">
          <div class="im-cmd-head">
            <div style="display:flex;align-items:center;gap:10px;">
              ${portraitHtml}
              <div>
                <div class="im-weapon-name">
                  ${cmd.name}
                  <span class="domain-badge domain-badge-${domainInfo.type}">${domainInfo.label}</span>
                </div>
                <div class="im-hint" style="margin-top:2px;">
                  階級コスト <strong>+${rankInfo.cost}</strong> / 最大:<strong>${rankInfo.maxEchelon}</strong> / 搭乗: <strong style="color:#e2e8f0">${ridingLabel}</strong>${eqItem ? ` / 装備: <strong style="color:#fde68a">${eqItem.def.icon}${eqItem.def.shortName}</strong>` : ''}
                </div>
                ${(cmd.bio || (window.TacticalGame.COMMANDERS[cmd.id] && window.TacticalGame.COMMANDERS[cmd.id].bio)) ? `<div style="font-size:11px;color:#94a3b8;margin-top:3px;line-height:1.4;">${cmd.bio || window.TacticalGame.COMMANDERS[cmd.id].bio}</div>` : ''}
              </div>
            </div>
            <span class="upg-badge" style="font-size:12px;padding:3px 8px;">Lv.${cmd.level}</span>
          </div>

          <div class="bar-row">
            <div class="bar-label"><span>EXP</span><span>${cmd.exp} / ${expNeeded}</span></div>
            <div class="bar-track"><div class="bar-fill exp" style="width:${expPct}%"></div></div>
          </div>

          <div class="im-cmd-pref" data-cmd-pref="${cmd.id}">得意兵科: ${prefHtml}</div>

          <div class="pp-stat-grid">
            ${renderStatCell('火力', gAtk, `+${effAtk}%`)}
            ${renderStatCell('防御', gDef, `+${effDef}%`)}
            ${renderStatCell('命中', gAcc, `+${effAcc}%`)}
            ${renderStatCell('回避', gEvd, `+${effEvd}%`)}
            ${renderStatCell('通信', gComm, `-${effComm}%`)}
            ${renderStatCell('索敵', gRecon, `+${effRecon}`)}
          </div>

          <div class="skill-line">
            <span class="skill-name">★ パッシブ1: ${cmd.skillName}</span>: ${cmd.skillDesc}
          </div>
          ${p2 ? `<div class="skill-line" style="opacity:${p2Unlocked ? 1 : 0.55}"><span style="color:#c084fc">◆ パッシブ2: ${p2.name}</span>: ${p2.desc} ${p2Unlocked ? '<strong style="color:#22c55e">[解放済]</strong>' : '[Lv3で解放]'}</div>` : ''}
          ${activeSk ? `<div class="skill-line"><span style="color:#38bdf8">${activeSk.icon} アクティブ: ${activeSk.name}</span>: ${activeSk.desc}</div>` : ''}
          ${itemDef ? `<div class="skill-line" style="background:rgba(250,204,21,0.08);padding:4px 6px;border-radius:4px;border-left:2px solid #facc15;"><span style="color:#fde047">${itemDef.icon} 装備中: ${itemDef.name}</span> — ${itemDef.desc}</div>` : ''}
          ${rankInfo.auraRadius > 0 ? `<div class="skill-line"><span style="color:#fbbf24">⭐ ${rankInfo.label}指揮官オーラ</span>: 周囲${rankInfo.auraRadius}マスの味方全員の火力・防御+${rankInfo.id === 'brigadier' ? '10' : '8'}%</div>` : ''}

          ${nextRankDef
            ? `<button class="ctrl-btn ${canPromote ? 'accent' : ''}" data-promote-cmd="${cmd.id}" ${!canPromote ? 'disabled' : ''}>
                🎖️ ${nextRankDef.label}へ昇進（必要: Lv.${reqLv}・辞令書1枚）
              </button>`
            : `<div class="im-hint" style="color:#fbbf24;text-align:center;">★ 最高階級（${rankInfo.label}）到達</div>`}
        </div>
      `;
    }).join('');

    this.elBody.innerHTML = `
      <div class="im-section">
        <div class="im-section-title">
          <span>指揮官ステータス一覧（全${commanders.length}名 ｜ 所持 🎖️昇進辞令書: <strong style="color:#fbbf24">${data.promotionSeals || 0} 枚</strong>）</span>
          <span class="im-hint">Lv.3で第2パッシブ解放。昇進辞令書を使うと階級が上がり、統率ボーナス・大隊上限が解放されます</span>
        </div>
        <div class="im-cmd-grid">${cardsHtml}</div>
      </div>
    `;

    this.elBody.querySelectorAll('[data-promote-cmd]').forEach((btn) => {
      btn.onclick = () => {
        const res = this.campaign.promoteCommander(btn.dataset.promoteCmd);
        if (!res.ok) this.showToast(res.reason, true);
        else {
          if (this.callbacks.onPlayLevelUp) this.callbacks.onPlayLevelUp();
          this.showToast(`🎖️ ${res.commanderName} に昇進しました！ 階級統率・編成規模上限が強化されました！`, false);
          this.render();
        }
      };
    });
  }

  // ===== タブ2: 兵器改造 =====
  renderUpgradeTab() {
    const weapons = this.campaign.data.weapons;
    if (!this.selectedUpgradeWeaponId || !weapons.some((w) => w.instanceId === this.selectedUpgradeWeaponId)) {
      this.selectedUpgradeWeaponId = weapons[0] ? weapons[0].instanceId : null;
    }
    const selWeapon = weapons.find((w) => w.instanceId === this.selectedUpgradeWeaponId);
    const selDef = selWeapon ? this.campaign.getWeaponDef(selWeapon) : null;

    const listHtml = weapons.map((w) => {
      const def = this.campaign.getWeaponDef(w);
      const totalUpg = Object.values(w.upgrades).reduce((a, b) => a + b, 0);
      return `
        <div class="im-upg-item ${w.instanceId === this.selectedUpgradeWeaponId ? 'selected' : ''}" data-select-upg="${w.instanceId}">
          <span>${def.icon} ${def.name}</span>
          <span class="upg-mini">+${totalUpg}</span>
        </div>
      `;
    }).join('');

    // 兵科ごとに無駄のない専用改造項目を生成（Tier 2/3/4 すべての支援兵器に対応）
    const isRadarSel = Boolean(selDef && (selDef.id === 'radar' || selDef.baseClass === 'radar'));
    const isSupplySel = Boolean(selDef && (selDef.id === 'supply' || selDef.baseClass === 'supply'));
    let attackLabel = '火力強化';
    let attackEffect = '攻撃力 +10% / Lv';
    if (isRadarSel) {
      attackLabel = 'データリンク出力強化';
      attackEffect = '通信中継範囲 +0.5 / ラグ緩和さらに強化 / 偵察力 +4';
    } else if (isSupplySel) {
      attackLabel = '野戦補給能力強化';
      attackEffect = 'HP修理・弾薬補給速度 +20% / 補給半径 +0.25';
    } else if (selWeapon && selDef && selDef.targetType === 'recon') {
      attackLabel = '滞空・光学解析強化';
      attackEffect = '目標上空の滞空時間 +1.5秒 / 偵察力 +5';
    }

    const isAir = selWeapon && selWeapon.domain === 'air';
    const hasSetup = selDef && selDef.setupTime;

    const statDefs = [
      { key: 'attack', label: attackLabel, effect: attackEffect },
      {
        key: 'defense',
        label: isAir ? 'ペイロード・有効範囲強化' : '装甲・耐久強化',
        effect: isAir ? '迎撃・爆撃・偵察の有効半径 +0.25マス / Lv' : '最大HP +12% / 装甲 +2 / Lv',
      },
      {
        key: 'mobility',
        label: isAir ? '整備・再出撃短縮' : (hasSetup ? '機動・展開速度強化' : '機動力強化'),
        effect: isAir ? '再出撃クールダウン -8% / Lv' : (hasSetup ? '移動速度 +8% / 設備展開時間 -8% / Lv' : '移動速度 +8% / Lv'),
      },
      { key: 'comm', label: '通信機器改修', effect: '通信タイムラグ -10% / Lv' },
      { key: 'recon', label: '索敵センサー強化', effect: '偵察力 +6 / 偵察半径 +0.25 / Lv' },
    ];

    // 兵器（ユニット）のパワプロ風S〜Gステータス評価＋地形適性バー（◎○△×）を計算
    let unitStatsGridHtml = '';
    if (selWeapon && selDef) {
      const terrainKeys = ['PLAIN', 'ROAD', 'FOREST', 'CITY', 'BEACH', 'MOUNTAIN', 'RIVER'];
      const shortNames = { PLAIN: '平地', ROAD: '道路', FOREST: '森林', CITY: '市街', BEACH: '砂浜', MOUNTAIN: '山岳', RIVER: '河川' };
      const canPassMtn = selDef.category === 'infantry' || Boolean(selDef.canCrossMountain);
      const terrainAptHtml = `
        <div class="terrain-apt-bar">
          <span class="terrain-apt-title">🗺️ 地形適性</span>
          <div class="terrain-apt-cells">
            ${terrainKeys.map((tk) => {
              const t = window.TacticalGame.TERRAINS[tk];
              if (!t) return '';
              let mark = 'B';
              let cls = 'apt-ok';
              let tip = '';
              if (isAir) {
                mark = 'A';
                cls = 'apt-best';
                tip = `${t.name}: 空軍は地形制約なし`;
              } else {
                const passable = canPassMtn ? t.passableInfantry : t.passableVehicle;
                if (!passable) {
                  mark = '-';
                  cls = 'apt-ng';
                  tip = `${t.name}: 侵入不可`;
                } else if (selDef.category === 'infantry') {
                  const eff = t.id === 'ROAD' ? 1.12 : 0.95;
                  mark = 'B';
                  cls = 'apt-ok';
                  tip = `${t.name}: 歩兵は不整地でも減速せず安定機動 (${Math.round(eff * 100)}%) / 防御 ${t.defenseBonus >= 0 ? '+' : ''}${t.defenseBonus}%`;
                } else {
                  const rough = (selDef.roughTerrainPenalty && t.moveMult < 0.9) ? selDef.roughTerrainPenalty : 1.0;
                  const eff = Math.max(0.35, t.moveMult) * rough;
                  if (eff >= 1.2) { mark = 'A'; cls = 'apt-best'; }
                  else if (eff >= 0.72) { mark = 'B'; cls = 'apt-ok'; }
                  else { mark = 'C'; cls = 'apt-warn'; }
                  tip = `${t.name}: 移動速度 ${Math.round(eff * 100)}% / 防御 ${t.defenseBonus >= 0 ? '+' : ''}${t.defenseBonus}%`;
                }
              }
              return `<span class="terrain-apt-cell" title="${tip}"><small>${shortNames[tk]}</small><strong class="${cls}">${mark}</strong></span>`;
            }).join('')}
          </div>
        </div>
      `;

      const upg = selWeapon.upgrades || { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 };
      const renderUnitStat = (label, score, rawText) => {
        const g = this.getPowerProGrade(score);
        return `
          <div class="pp-stat-cell" title="実効値: ${rawText}">
            <span class="pp-stat-label">${label}</span>
            <span class="pp-stat-val">
              <span class="pp-grade grade-${g.grade}">${g.grade}</span>
              <span class="pp-num">(${g.score})</span>
            </span>
          </div>
        `;
      };

      if (!isAir) {
        const ridingCmd = selWeapon.assignedCommanderId ? this.campaign.data.commanders[selWeapon.assignedCommanderId] : null;
        const eqObj = ridingCmd ? this.campaign.getCommanderEquippedItem(ridingCmd.id) : null;
        const it = eqObj ? eqObj.def : null;

        const effAtkRaw = Math.round(selDef.attack * (1 + (upg.attack || 0) * 0.10) * (it && it.fireRateMult ? it.fireRateMult : 1.0));
        const effAtk = (selDef.attack > 0 && it && it.floorAttack) ? Math.max(effAtkRaw, it.floorAttack) : effAtkRaw;
        const effHpRaw = Math.round(selDef.maxHp * (1 + (upg.defense || 0) * 0.12) * (it && it.hpMult ? it.hpMult : 1.0));
        const effHp = (it && it.floorHp) ? Math.max(effHpRaw, it.floorHp) : effHpRaw;
        const effArmorRaw = selDef.armor + (upg.defense || 0) * 2 + (it && it.armorBonus ? it.armorBonus : 0);
        const effArmor = (it && it.floorArmor) ? Math.max(effArmorRaw, it.floorArmor) : effArmorRaw;
        const effRange = selDef.rangeMax + (isSupplySel ? (upg.attack || 0) * 0.25 : (isRadarSel ? (upg.recon || 0) * 0.25 : 0)) + (it && it.rangeBonus && selDef.attack > 0 ? it.rangeBonus : 0);
        const effMob = selDef.moveSpeed * (1 + (upg.mobility || 0) * 0.08) * (it && it.moveSpeedMult ? it.moveSpeedMult : 1.0);
        const effComm = Math.max(0.75, selDef.baseCommDelay * Math.max(0.38, 1 - (upg.comm || 0) * 0.10) * (it && it.commDelayMult ? it.commDelayMult : 1.0));
        const effRecon = selDef.reconPower + (upg.recon || 0) * 6 + (isRadarSel ? (upg.attack || 0) * 4 : 0) + (it && it.reconBonus ? it.reconBonus : 0);

        const sAtk = selDef.attack > 0 ? Math.min(125, 15 + effAtk * 0.72) : (25 + (upg.attack || 0) * 14);
        const sDef = Math.min(125, 15 + effHp * 0.15 + effArmor * 0.7);
        const sRng = Math.min(125, 15 + effRange * 12.5);
        const sMob = Math.min(125, 15 + effMob * 48);
        const sComm = Math.min(125, Math.max(15, 105 - effComm * 22));
        const sRec = Math.min(125, 10 + effRecon * 0.85);

        unitStatsGridHtml = `
          ${it ? `<div class="im-hint" style="color:#fde047;margin-top:4px;">${it.icon} 搭乗指揮官の装備【${it.name}】補正を反映中</div>` : ''}
          <div class="pp-stat-grid" style="margin-top:8px;">
            ${renderUnitStat(selDef.attack > 0 ? '火力' : '支援力', sAtk, selDef.attack > 0 ? `${effAtk}` : `特化Lv.${upg.attack || 0}`)}
            ${renderUnitStat('耐久', sDef, `HP:${effHp} / 装甲:${effArmor}`)}
            ${renderUnitStat('射程', sRng, `${effRange.toFixed(1)}マス`)}
            ${renderUnitStat('機動', sMob, `${effMob.toFixed(2)}/s`)}
            ${renderUnitStat('通信', sComm, `遅延${effComm.toFixed(2)}s`)}
            ${renderUnitStat('索敵', sRec, `索敵力${effRecon}`)}
          </div>
          ${terrainAptHtml}
        `;
      } else {
        const effAtk = Math.round(selDef.attack * (1 + (upg.attack || 0) * 0.10));
        const effRad = selDef.effectRadius + (upg.defense || 0) * 0.25;
        const effCd = Math.max(4, selDef.cooldown * (1 - (upg.mobility || 0) * 0.08));
        const effComm = Math.max(0.3, selDef.baseCommDelay * Math.max(0.25, 1 - (upg.comm || 0) * 0.10));
        const effRecon = selDef.reconPower + (upg.recon || 0) * 6;
        const effLoiter = selDef.loiterDuration + (selDef.targetType === 'recon' ? (upg.attack || 0) * 1.5 : 0);

        const sAtk = selDef.attack > 0 ? Math.min(125, 20 + effAtk * 0.35) : Math.min(125, 35 + effLoiter * 3.2);
        const sRad = Math.min(125, 20 + effRad * 13);
        const sCd = Math.min(125, Math.max(15, 110 - effCd * 3.8));
        const sSpd = Math.min(125, 25 + selDef.speed * 8.2);
        const sComm = Math.min(125, Math.max(15, 105 - effComm * 25));
        const sRec = Math.min(125, 15 + effRecon * 0.78);

        unitStatsGridHtml = `
          <div class="pp-stat-grid" style="margin-top:8px;">
            ${renderUnitStat(selDef.attack > 0 ? '火力' : '滞空', sAtk, selDef.attack > 0 ? `${effAtk}` : `${effLoiter.toFixed(1)}秒`)}
            ${renderUnitStat('範囲', sRad, `半径${effRad.toFixed(1)}マス`)}
            ${renderUnitStat('回転率', sCd, `CD ${effCd.toFixed(1)}s`)}
            ${renderUnitStat('速力', sSpd, `${selDef.speed}/s`)}
            ${renderUnitStat('通信', sComm, `遅延${effComm.toFixed(2)}s`)}
            ${renderUnitStat('索敵', sRec, `索敵力${effRecon}`)}
          </div>
          ${terrainAptHtml}
        `;
      }
    }

    const selMaxLv = selDef ? this.campaign.getUnitMaxUpgradeLevel(selDef) : window.TacticalGame.MAX_UPGRADE_LEVEL;
    const detailHtml = selWeapon ? `
      <div class="im-upg-header">
        <div>
          <h3>${selDef.icon} ${selDef.name} <span class="tt-tier-tag t${selDef.tier || 2}">TIER ${selDef.tier || 2}</span> <span class="domain-badge domain-badge-${isAir ? 'air' : 'army'}">${isAir ? '✈️ 空軍機体' : '🪖 陸軍兵器'}</span></h3>
          <p class="im-hint">${selDef.roleDesc}（基本コスト: ${isAir ? `配備${selDef.deployCost}` : selDef.cost} / このティアの改造上限: <strong>Lv.${selMaxLv}</strong>）</p>
          ${unitStatsGridHtml}
        </div>
      </div>
      ${selMaxLv <= 0 ? '<div class="im-danger-zone" style="margin-top:8px;">⚠ Tier 1 見習い兵科は改造できません。「🧬 兵器開発ツリー」から Tier 2 以上の専門兵科へ開発・換装してください。</div>' : ''}
      <div class="im-upg-rows">
        ${statDefs.map((sd) => {
          const lv = selWeapon.upgrades[sd.key] || 0;
          const isMax = lv >= selMaxLv;
          const cost = isMax ? 0 : window.TacticalGame.UPGRADE_COSTS[lv];
          const canAfford = selMaxLv > 0 && !isMax && this.campaign.data.funds >= cost;
          const pips = Array.from({ length: Math.max(1, selMaxLv) }, (_, i) =>
            selMaxLv <= 0 ? '<span class="upg-pip" style="opacity:0.25"></span>' : `<span class="upg-pip ${i < lv ? 'filled' : ''}"></span>`
          ).join('');
          return `
            <div class="im-upg-row">
              <div class="im-upg-info">
                <div class="im-upg-label">${sd.label} <span>Lv.${lv} / ${selMaxLv}</span></div>
                <div class="im-upg-effect">${sd.effect}</div>
                <div class="upg-pips">${pips}</div>
              </div>
              <button class="ctrl-btn ${canAfford ? 'accent' : ''}" data-do-upgrade="${sd.key}" ${!canAfford ? 'disabled' : ''}>
                ${selMaxLv <= 0 ? '改造不可' : (isMax ? 'MAX' : `改造 (${cost} CR)`)}
              </button>
            </div>
          `;
        }).join('')}
      </div>
    ` : '<p>改造する兵器を選択してください。</p>';

    this.elBody.innerHTML = `
      <div class="im-upgrade-layout">
        <div class="im-upg-list">${listHtml}</div>
        <div class="im-upg-detail">${detailHtml}</div>
      </div>
    `;

    this.elBody.querySelectorAll('[data-select-upg]').forEach((el) => {
      el.onclick = () => {
        this.selectedUpgradeWeaponId = el.dataset.selectUpg;
        this.render();
      };
    });

    this.elBody.querySelectorAll('[data-do-upgrade]').forEach((btn) => {
      btn.onclick = () => {
        const res = this.campaign.upgradeWeapon(this.selectedUpgradeWeaponId, btn.dataset.doUpgrade);
        if (!res.ok) this.showToast(res.reason, true);
        else {
          this.showToast(`改造完了！ Lv.${res.newLevel} に強化されました。`, false);
          this.render();
        }
      };
    });
  }

  // ===== 新タブ: 🎒 保有装備一覧＆詳細ステータス管理画面 =====
  renderItemsTab() {
    const data = this.campaign.data;
    const owned = data.ownedItems || [];
    if (!this.selectedItemInstId || !owned.some((o) => o.itemInstId === this.selectedItemInstId)) {
      this.selectedItemInstId = owned[0] ? owned[0].itemInstId : null;
    }

    const reqRankLabel = (tier) => (tier <= 1 ? '少尉以上（全指揮官）' : (tier === 2 ? '中尉以上' : '大尉以上'));

    const listHtml = owned.length > 0
      ? owned.map((it) => {
          const def = window.TacticalGame.ITEMS[it.itemId];
          if (!def) return '';
          const isSel = it.itemInstId === this.selectedItemInstId;
          const cmd = it.assignedCommanderId ? data.commanders[it.assignedCommanderId] : null;
          return `
            <div class="im-upg-item ${isSel ? 'selected' : ''}" data-select-item="${it.itemInstId}">
              <span><span class="tt-tier-tag t${def.tier || 1}" style="margin-right:4px;">T${def.tier || 1}</span>${def.icon} ${def.shortName}</span>
              <span class="upg-mini">${cmd ? cmd.name.split(' ')[0] : '未装備'}</span>
            </div>
          `;
        }).join('')
      : '<div style="padding:12px;font-size:12px;color:#94a3b8;">保有している装備がありません。ショップで購入するか、ステージ報酬で獲得できます。</div>';

    const selInst = owned.find((o) => o.itemInstId === this.selectedItemInstId);
    const selDef = selInst ? window.TacticalGame.ITEMS[selInst.itemId] : null;

    let detailHtml = '<p style="color:#94a3b8;padding:12px;">左のリストから装備を選択すると、詳細な補正ステータスと装備先の変更ができます。</p>';
    if (selInst && selDef) {
      const statBadges = [];
      const costStr = selDef.costMod > 0 ? `+${selDef.costMod}` : `${selDef.costMod || 0}`;
      statBadges.push({ label: '出撃コスト補正', val: costStr, tone: selDef.costMod <= 0 ? 'good' : 'warn' });
      statBadges.push({ label: '装備ティア / 必要階級', val: `TIER ${selDef.tier || 1}（${reqRankLabel(selDef.tier || 1)}）`, tone: 'info' });
      if (selDef.floorAttack) statBadges.push({ label: '最低火力保証（初期救済）', val: `最低 ${selDef.floorAttack} (D相当)`, tone: 'good' });
      if (selDef.floorHp) statBadges.push({ label: '最低HP保証（初期救済）', val: `最低 ${selDef.floorHp}`, tone: 'good' });
      if (selDef.floorArmor) statBadges.push({ label: '最低装甲保証（初期救済）', val: `最低 ${selDef.floorArmor}`, tone: 'good' });
      if (selDef.hpMult) statBadges.push({ label: '最大HP倍率', val: `${selDef.hpMult >= 1 ? '+' : ''}${Math.round((selDef.hpMult - 1) * 100)}%`, tone: selDef.hpMult >= 1 ? 'good' : 'warn' });
      if (selDef.armorBonus) statBadges.push({ label: '装甲ボーナス', val: `+${selDef.armorBonus}`, tone: 'good' });
      if (selDef.fireRateMult) statBadges.push({ label: '攻撃速度倍率', val: `+${Math.round((selDef.fireRateMult - 1) * 100)}%`, tone: 'good' });
      if (selDef.rangeBonus) statBadges.push({ label: '射程ボーナス', val: `+${selDef.rangeBonus} マス`, tone: 'good' });
      if (selDef.moveSpeedMult) statBadges.push({ label: '移動速度倍率', val: `${selDef.moveSpeedMult >= 1 ? '+' : ''}${Math.round((selDef.moveSpeedMult - 1) * 100)}%`, tone: selDef.moveSpeedMult >= 1 ? 'good' : 'warn' });
      if (selDef.commDelayMult) statBadges.push({ label: '通信タイムラグ', val: `${Math.round((selDef.commDelayMult - 1) * 100)}%`, tone: 'good' });
      if (selDef.reconBonus) statBadges.push({ label: '偵察力ボーナス', val: `+${selDef.reconBonus}`, tone: 'good' });
      if (selDef.reconRadiusBonus) statBadges.push({ label: '偵察半径ボーナス', val: `+${selDef.reconRadiusBonus} マス`, tone: 'good' });
      if (selDef.ammoMult) statBadges.push({ label: '最大弾薬倍率', val: `+${Math.round((selDef.ammoMult - 1) * 100)}%`, tone: 'good' });
      if (selDef.accBonus) statBadges.push({ label: '命中率ボーナス', val: `+${selDef.accBonus}%`, tone: 'good' });
      if (selDef.evadeBonus) statBadges.push({ label: '回避率ボーナス', val: `+${selDef.evadeBonus}%`, tone: 'good' });
      if (selDef.critBonus) statBadges.push({ label: 'クリティカル率', val: `+${selDef.critBonus}%`, tone: 'good' });
      if (selDef.vsArmorMult) statBadges.push({ label: '対装甲・戦車特攻', val: `+${Math.round((selDef.vsArmorMult - 1) * 100)}%`, tone: 'good' });
      if (selDef.vsBossMult) statBadges.push({ label: '超兵器BOSS特攻', val: `+${Math.round((selDef.vsBossMult - 1) * 100)}%`, tone: 'good' });
      if (selDef.enableAirTarget) statBadges.push({ label: '対空射撃解禁', val: `可（対空 +${Math.round(((selDef.vsAirMult || 1) - 1) * 100)}%）`, tone: 'good' });

      const unlockedCmds = Object.values(data.commanders).filter((c) => this.campaign.isCommanderUnlocked(c.id));
      const cmdOpts = [
        `<option value="">-- 未装備（倉庫保管） --</option>`,
        ...unlockedCmds.map((c) => {
          const chk = this.campaign.canCommanderEquipItem(c.id, selDef);
          const isCur = selInst.assignedCommanderId === c.id;
          const riding = data.weapons.find((w) => w.assignedCommanderId === c.id);
          const rideLabel = riding ? ` [${this.campaign.getWeaponDef(riding).shortName}]` : ' [待機]';
          const lockLabel = !chk.ok ? ` 🔒階級不足` : '';
          return `<option value="${c.id}" ${isCur ? 'selected' : ''} ${!chk.ok && !isCur ? 'disabled' : ''}>${c.name} (Lv.${c.level})${rideLabel}${lockLabel}</option>`;
        }),
      ].join('');

      detailHtml = `
        <div class="im-upg-header">
          <div>
            <h3>${selDef.icon} ${selDef.name} <span class="tt-tier-tag t${selDef.tier || 1}">TIER ${selDef.tier || 1}</span> ${selDef.rare ? '<span class="tier-badge">非売品レア</span>' : ''}</h3>
            <p class="im-hint">${selDef.desc}</p>
          </div>
        </div>
        <div class="stat-grid" style="margin-top:8px;">
          ${statBadges.map((b) => `
            <div class="stat-cell">
              <span>${b.label}</span>
              <span style="color:${b.tone === 'good' ? '#4ade80' : (b.tone === 'warn' ? '#fbbf24' : '#38bdf8')}">${b.val}</span>
            </div>
          `).join('')}
        </div>
        <div class="im-upg-row" style="margin-top:12px;">
          <div class="im-upg-info">
            <div class="im-upg-label">🎖️ 装備する指揮官を選択（階級制限：${reqRankLabel(selDef.tier || 1)}）</div>
            <div class="im-upg-effect">少尉：Tier 1まで ／ 中尉：Tier 2まで ／ 大尉以上：Tier 3〜4（レア）すべて装備可能</div>
          </div>
          <select id="sel-item-assign-cmd" class="im-cmd-select">${cmdOpts}</select>
        </div>
      `;
    }

    this.elBody.innerHTML = `
      <div class="im-section">
        <div class="im-section-title">
          <span>🎒 保有戦術装備一覧 ＆ ステータス詳細（全 ${owned.length} 個）</span>
          <span class="im-hint">階級を「中尉」「大尉」へ昇進させると、より高ティアの強力な装備・レア装備が扱えるようになります</span>
        </div>
        <div class="im-upgrade-layout">
          <div class="im-upg-list">${listHtml}</div>
          <div class="im-upg-detail">${detailHtml}</div>
        </div>
      </div>
    `;

    this.elBody.querySelectorAll('[data-select-item]').forEach((el) => {
      el.onclick = () => {
        this.selectedItemInstId = el.dataset.selectItem;
        this.render();
      };
    });

    const assignSel = document.getElementById('sel-item-assign-cmd');
    if (assignSel && selInst) {
      assignSel.onchange = () => {
        const targetCmdId = assignSel.value;
        // まず現在の装備先から外す
        if (selInst.assignedCommanderId) {
          this.campaign.equipItemToCommander(selInst.assignedCommanderId, '');
        }
        if (targetCmdId) {
          const res = this.campaign.equipItemToCommander(targetCmdId, selInst.itemInstId);
          if (res && !res.ok) {
            this.showToast(res.reason, true);
          } else {
            this.showToast(`${selDef.icon} ${selDef.name} を装備しました！`, false);
          }
        } else {
          this.showToast(`${selDef.icon} ${selDef.name} を倉庫へ戻しました。`, false);
        }
        this.render();
      };
    }
  }

  // ===== タブ2.5: 本部機能強化（HQ Upgrades） =====
  renderHqTab() {
    const hq = this.campaign.data.hqUpgrades || { maxCost: 0, initialCost: 0, hqComm: 0, hqHp: 0, fundsBonus: 0 };
    const hqItems = [
      {
        key: 'maxCost',
        icon: '🎖️',
        label: '兵站司令部拡張（編成コストCAP＆上限）',
        effect: '陸軍の編成コストCAP（基本160）および戦場コスト上限を +20 / Lv 拡張',
        currentText: `現在CAP: ${this.campaign.getRosterCostCap()} (+${(hq.maxCost || 0) * 20})`,
      },
      {
        key: 'initialCost',
        icon: '⚡',
        label: '初期展開予算（開幕初期コスト増加）',
        effect: '段階コストステージ(Stage 4以降)の開幕利用可能コストを +3 / Lv 増加（最大+15）',
        currentText: `現在ボーナス: 初期コスト +${(hq.initialCost || 0) * 3}`,
      },
      {
        key: 'hqDefense',
        icon: '🔫',
        label: '本陣近接防御システム（CIWS＆近接警戒網）',
        effect: '自軍本陣(HQ)から至近距離の敵(対地・対空)を自動機銃迎撃し、本陣の索敵範囲を拡大（空挺奇襲対策！）',
        currentText: (hq.hqDefense || 0) > 0
          ? `稼働中: 射程${(2.2 + hq.hqDefense * 0.35).toFixed(1)} / 火力${14 + hq.hqDefense * 9} / 索敵+${(hq.hqDefense * 0.45).toFixed(1)}`
          : '未配備（Lv.1から本陣自動迎撃が起動）',
      },
      {
        key: 'hqComm',
        icon: '🛰️',
        label: '戦術通信衛星リンク',
        effect: '全味方陸軍・空軍の通信タイムラグを -6% / Lv 短縮',
        currentText: `現在ボーナス: 通信ラグ -${(hq.hqComm || 0) * 6}%`,
      },
      {
        key: 'hqHp',
        icon: '🏰',
        label: '本陣防衛要塞化',
        effect: '自軍本陣の最大耐久力を +25 / Lv 強化',
        currentText: `現在ボーナス: 本陣HP +${(hq.hqHp || 0) * 25}`,
      },
      {
        key: 'fundsBonus',
        icon: '💰',
        label: '戦時予算増額（獲得資金アップ）',
        effect: '敵撃破およびステージクリア時の獲得資金を +12% / Lv 増加',
        currentText: `現在ボーナス: 獲得資金 +${(hq.fundsBonus || 0) * 12}%`,
      },
    ];

    const rowsHtml = hqItems.map((item) => {
      const lv = hq[item.key] || 0;
      const isMax = lv >= window.TacticalGame.MAX_UPGRADE_LEVEL;
      const cost = isMax ? 0 : window.TacticalGame.HQ_UPGRADE_COSTS[lv];
      const canAfford = !isMax && this.campaign.data.funds >= cost;
      const pips = Array.from({ length: window.TacticalGame.MAX_UPGRADE_LEVEL }, (_, i) =>
        `<span class="upg-pip ${i < lv ? 'filled' : ''}"></span>`
      ).join('');
      return `
        <div class="im-upg-row">
          <div class="im-upg-info">
            <div class="im-upg-label">${item.icon} ${item.label} <span>Lv.${lv} / 5</span></div>
            <div class="im-upg-effect">${item.effect}（<strong style="color:#38bdf8">${item.currentText}</strong>）</div>
            <div class="upg-pips">${pips}</div>
          </div>
          <button class="ctrl-btn ${canAfford ? 'accent' : ''}" data-hq-upgrade="${item.key}" ${!canAfford ? 'disabled' : ''}>
            ${isMax ? 'MAX' : `強化 (${cost} CR)`}
          </button>
        </div>
      `;
    }).join('');

    this.elBody.innerHTML = `
      <div class="im-section">
        <div class="im-section-title">
          <span>本部機能強化（全ステージ・全軍に永続適用）</span>
          <span class="im-hint">上位兵器が増えたら「兵站司令部拡張」でコスト上限を引き上げましょう</span>
        </div>
        <div class="im-upg-rows">${rowsHtml}</div>
      </div>
    `;

    this.elBody.querySelectorAll('[data-hq-upgrade]').forEach((btn) => {
      btn.onclick = () => {
        const res = this.campaign.upgradeHQ(btn.dataset.hqUpgrade);
        if (!res.ok) this.showToast(res.reason, true);
        else {
          this.showToast(`本部機能を Lv.${res.newLevel} に強化しました！`, false);
          this.render();
        }
      };
    });
  }

  // ===== タブ3: 兵器購入・売却 =====
  renderShopTab() {
    const funds = this.campaign.data.funds;
    const renderShopCard = (domain, def) => {
      const unlocked = this.campaign.isUnitUnlocked(def.id);
      const canBuy = unlocked && funds >= def.price;
      return `
        <div class="im-shop-card ${def.tier >= 4 ? 'tier2-card' : ''}" style="opacity:${unlocked ? 1 : 0.52}">
          <div class="im-weapon-head">
            <span class="im-weapon-icon">${def.icon}</span>
            <span class="im-weapon-name">${def.name}</span>
            <span class="tt-tier-tag t${def.tier || 2}">TIER ${def.tier || 2}</span>
          </div>
          <div class="im-shop-tags">
            <span class="role-tag ${def.roleTagType || ''}">${def.roleTag || ''}</span>
            <span class="im-shop-spec">${domain === 'army' ? `コスト:${def.cost} / HP:${def.maxHp} / 火力:${def.attack}` : `CD:${def.cooldown}s / 火力:${def.attack} / 範囲:${def.effectRadius}`}</span>
          </div>
          <p class="im-shop-desc">${def.roleDesc}</p>
          <button class="ctrl-btn ${canBuy ? 'primary' : ''}" data-buy-domain="${domain}" data-buy-id="${def.id}" ${!canBuy ? 'disabled' : ''}>
            ${unlocked ? `購入する (${def.price} CR)` : '🔒 開発ツリーで未開発'}
          </button>
        </div>
      `;
    };

    const armyCatalog = Object.values(window.TacticalGame.ARMY_UNITS);
    const airCatalog = Object.values(window.TacticalGame.AIR_UNITS);

    const sellRows = this.campaign.data.weapons.map((w) => {
      const def = this.campaign.getWeaponDef(w);
      const refund = this.campaign.getSellPrice(w);
      return `
        <div class="im-sell-row">
          <span>${def.icon} ${def.name} ${w.active ? '<small style="color:#38bdf8">[出撃中]</small>' : '<small style="color:#94a3b8">[待機]</small>'}</span>
          <button class="ctrl-btn danger" data-sell-id="${w.instanceId}">売却 (+${refund} CR)</button>
        </div>
      `;
    }).join('');

    const itemCatalog = Object.values(window.TacticalGame.ITEMS || {}).filter((it) => !it.shopHidden);
    const itemCardsHtml = itemCatalog.map((it) => {
      const canBuy = funds >= it.price;
      const ownedCount = (this.campaign.data.ownedItems || []).filter((o) => o.itemId === it.id).length;
      const costStr = it.costMod >= 0 ? `コスト+${it.costMod}` : `コスト${it.costMod}`;
      const reqStr = (it.tier || 1) <= 1 ? '少尉〜' : (it.tier === 2 ? '中尉〜' : '大尉〜');
      return `
        <div class="im-shop-card ${it.tier >= 3 ? 'tier2-card' : ''}">
          <div class="im-weapon-head">
            <span class="im-weapon-icon">${it.icon}</span>
            <span class="im-weapon-name">${it.name}</span>
            <span class="tt-tier-tag t${it.tier || 1}">T${it.tier || 1} (${reqStr})</span>
            <span class="unit-badge">${costStr}</span>
          </div>
          <p class="im-shop-desc">${it.desc}</p>
          <div class="im-hint">所持数: ${ownedCount} 個</div>
          <button class="ctrl-btn ${canBuy ? 'accent' : ''}" data-buy-item="${it.id}" ${!canBuy ? 'disabled' : ''}>
            購入する (${it.price} CR)
          </button>
        </div>
      `;
    }).join('');

    const sealPrice = window.TacticalGame.PROMOTION_SEAL_PRICE || 420;
    const sealCardHtml = `
      <div class="im-shop-card tier2-card">
        <div class="im-weapon-head">
          <span class="im-weapon-icon">🎖️</span>
          <span class="im-weapon-name">昇進辞令書（クラスチェンジ）</span>
          <span class="tier-badge">特別アイテム</span>
        </div>
        <p class="im-shop-desc">「指揮官一覧」タブで使用し、条件Lvに達した指揮官の階級を1段階昇進させる（少尉→中尉→大尉→少佐→中佐）。</p>
        <div class="im-hint">所持数: ${this.campaign.data.promotionSeals || 0} 枚</div>
        <button class="ctrl-btn ${funds >= sealPrice ? 'accent' : ''}" id="btn-buy-seal" ${funds < sealPrice ? 'disabled' : ''}>
          購入する (${sealPrice} CR)
        </button>
      </div>
    `;

    this.elBody.innerHTML = `
      <div class="im-section">
        <div class="im-section-title">
          <span>🎒 戦術アイテム＆昇進辞令書ショップ</span>
          <span class="im-hint">購入した装備は「出撃編成」タブ、昇進辞令書は「指揮官一覧」タブで使用できます</span>
        </div>
        <div class="im-shop-grid">${sealCardHtml}${itemCardsHtml}</div>
      </div>

      <div class="im-section">
        <div class="im-section-title">
          <span>陸軍兵器ショップ（上位機種への買い替え・追加配備）</span>
        </div>
        <div class="im-shop-grid">
          ${armyCatalog.map((d) => renderShopCard('army', d)).join('')}
        </div>
      </div>

      <div class="im-section">
        <div class="im-section-title">
          <span>空軍機体ショップ（航空基地の戦力刷新）</span>
        </div>
        <div class="im-shop-grid">
          ${airCatalog.map((d) => renderShopCard('air', d)).join('')}
        </div>
      </div>

      <div class="im-section">
        <div class="im-section-title">
          <span>所有兵器の売却（購入額60%＋改造費50%返還）</span>
        </div>
        <div class="im-sell-grid">${sellRows}</div>
      </div>
    `;

    const btnSeal = document.getElementById('btn-buy-seal');
    if (btnSeal) {
      btnSeal.onclick = () => {
        const res = this.campaign.buyPromotionSeal();
        if (!res.ok) this.showToast(res.reason, true);
        else {
          if (this.callbacks.onPlayCash) this.callbacks.onPlayCash();
          this.showToast('🎖️ 昇進辞令書を購入しました！「指揮官一覧」タブで指揮官を昇進できます。', false);
          this.render();
        }
      };
    }

    this.elBody.querySelectorAll('[data-buy-item]').forEach((btn) => {
      btn.onclick = () => {
        const res = this.campaign.buyItem(btn.dataset.buyItem);
        if (!res.ok) this.showToast(res.reason, true);
        else {
          if (this.callbacks.onPlayCash) this.callbacks.onPlayCash();
          this.showToast('戦術アイテムを購入しました！「🎒 装備管理」または「出撃編成」で装備できます。', false);
          this.render();
        }
      };
    });

    this.elBody.querySelectorAll('[data-buy-id]').forEach((btn) => {
      btn.onclick = () => {
        this.handleWeaponPurchase(btn.dataset.buyDomain, btn.dataset.buyId);
      };
    });

    this.elBody.querySelectorAll('[data-sell-id]').forEach((btn) => {
      btn.onclick = () => {
        const res = this.campaign.sellWeapon(btn.dataset.sellId);
        if (!res.ok) this.showToast(res.reason, true);
        else {
          if (this.callbacks.onPlayCash) this.callbacks.onPlayCash();
          this.showToast(`兵器を売却し +${res.refund} CR を獲得しました。`, false);
          this.render();
        }
      };
    });
  }

  // 兵器購入の共通処理（Stage 1チュートリアル外では空き指揮官を得意兵科優先で自動搭乗＆出撃ON！）
  handleWeaponPurchase(domain, unitId) {
    const res = this.campaign.buyWeapon(domain, unitId);
    if (!res.ok) {
      this.showToast(res.reason, true);
      return;
    }
    if (this.callbacks.onPlayCash) this.callbacks.onPlayCash();
    const data = this.campaign.data;
    const isStage1Tut = data.gameMode === 'campaign' && (data.clearedStageIds || []).length === 1 && !this.hqTutDismissed;
    const newWeapon = res.weapon || data.weapons[data.weapons.length - 1];
    const def = newWeapon ? this.campaign.getWeaponDef(newWeapon) : null;

    if (!isStage1Tut && newWeapon && def) {
      const assignedIds = new Set(data.weapons.map((w) => w.assignedCommanderId).filter(Boolean));
      const freeCmds = Object.values(data.commanders).filter((c) => this.campaign.isCommanderUnlocked(c.id) && !assignedIds.has(c.id));
      if (freeCmds.length > 0) {
        const preferred = freeCmds.find((c) => this.isPreferredCommander(c, def)) || freeCmds[0];
        this.campaign.assignCommander(newWeapon.instanceId, preferred.id);
        const toggleRes = this.campaign.toggleWeaponActive(newWeapon.instanceId);
        const activeNote = toggleRes && toggleRes.ok ? '＆出撃枠へ編入' : '（待機中）';
        this.showToast(`🛒 【${def.shortName}】を購入！ 空き指揮官の ${preferred.name} が自動搭乗${activeNote}しました！`, false);
        this.render();
        return;
      }
    }
    this.showToast('新型兵器を無人状態で納入しました！「📋 出撃編成」で指揮官を乗り換えて出撃枠へ入れてください。', false);
    this.render();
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
            <span>初期配置: <strong>${st.deployMaxCol !== null && st.deployMaxCol !== undefined ? `本陣手前(列0〜${st.deployMaxCol})のみ` : '全エリア可'}</strong></span>
          </div>
          <button class="ctrl-btn ${isUnlocked ? 'primary' : ''}" data-launch-stage="${idx}" ${!isUnlocked ? 'disabled' : ''}>
            ${btnText}
          </button>
        </div>
      `;
    };

    const ch1Cards = [];
    const ch2Cards = [];
    window.TacticalGame.STAGES.forEach((st, idx) => {
      if ((st.chapter || 1) >= 2) ch2Cards.push(renderStageCard(st, idx));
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
