// インターミッション画面UI（編成・指揮官乗り換え・兵器改造・購入/売却・ステージ選択）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.IntermissionUI = class IntermissionUI {
  constructor(campaignState, callbacks) {
    this.campaign = campaignState;
    this.callbacks = callbacks;
    this.activeTab = 'roster'; // roster | commanders | techtree | upgrade | items | hq | shop | stages
    this.selectedUpgradeWeaponId = null;
    this.selectedItemInstId = null;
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
    this.elRoot.classList.remove('hidden');
    this.render();
  }

  hide() {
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

    this.tabButtons.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.tab === this.activeTab);
    });

    if (this.activeTab === 'roster') this.renderRosterTab();
    else if (this.activeTab === 'commanders') this.renderCommandersTab();
    else if (this.activeTab === 'techtree') this.renderTechTreeTab();
    else if (this.activeTab === 'upgrade') this.renderUpgradeTab();
    else if (this.activeTab === 'items') this.renderItemsTab();
    else if (this.activeTab === 'hq') this.renderHqTab();
    else if (this.activeTab === 'shop') this.renderShopTab();
    else if (this.activeTab === 'stages') this.renderStagesTab();

    // 序盤（キャンペーンでクリア1〜2ステージ時）の初回司令部ガイドをさりげなく表示
    if (!this.hideHqGuide && data.gameMode === 'campaign' && data.clearedStageIds.length >= 1 && data.clearedStageIds.length <= 2) {
      const guideEl = document.createElement('div');
      guideEl.className = 'hq-beginner-tip';
      guideEl.innerHTML = `
        <span>💡 <strong>司令部ガイド：</strong>「🧬 兵器開発ツリー」で<strong>🎫Tier 2特別換装チケット</strong>を使って初期部隊を上位兵科へ無料換装し、「🎒 装備管理」でTier 1装備を指揮官へ持たせましょう！</span>
        <button class="ctrl-btn" id="btn-hq-guide-close" style="padding:2px 8px;font-size:11px;">✕ 閉じる</button>
      `;
      this.elBody.insertBefore(guideEl, this.elBody.firstChild);
      const btnClose = document.getElementById('btn-hq-guide-close');
      if (btnClose) {
        btnClose.onclick = () => {
          this.hideHqGuide = true;
          guideEl.remove();
        };
      }
    }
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
          if (retrofitCandidates.length > 0) {
            const firstW = retrofitCandidates[0];
            const rCost = this.campaign.getRetrofitCost(firstW, def);
            const canRetro = funds >= rCost;
            actionHtml = `
              <div class="tt-dev-done">✓ 開発済（ショップ解禁）</div>
              ${candSelectHtml}
              ${ticketBtnHtml}
              <button class="ctrl-btn ${canRetro ? 'primary' : ''} tt-btn" data-retrofit-wpn="${firstW.instanceId}" data-retrofit-select="${retrofitCandidates.length > 1 ? candSelectId : ''}" data-retrofit-target="${unitId}" ${!canRetro ? 'disabled' : ''}>
                ⬆ 手持ち機体を換装 (${rCost} CR)
              </button>
            `;
          } else {
            actionHtml = '<div class="tt-dev-done">✓ 開発済（ショップ購入可）</div>';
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
            <div class="tt-node-spec">${branch.domain === 'army' ? `コスト:${def.cost} / HP:${def.maxHp} / 火力:${def.attack}` : `CD:${def.cooldown}s / 火力:${def.attack}`}</div>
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
            陸軍部隊編成（枠: ${activeArmyCount} / 12 ｜ 編成コスト:
            <strong style="color:${isOverCap ? '#ef4444' : '#22c55e'}">${armyCostTotal} / ${armyCostCap} CAP</strong>）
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
        this.campaign.equipItemToCommander(sel.dataset.equipCmd, sel.value);
        this.showToast('戦術アイテムの装備を変更しました。', false);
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
      supply: '補給課',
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
        <div class="im-cmd-card domain-${domainInfo.type}">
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
              </div>
            </div>
            <span class="upg-badge" style="font-size:12px;padding:3px 8px;">Lv.${cmd.level}</span>
          </div>

          <div class="bar-row">
            <div class="bar-label"><span>EXP</span><span>${cmd.exp} / ${expNeeded}</span></div>
            <div class="bar-track"><div class="bar-fill exp" style="width:${expPct}%"></div></div>
          </div>

          <div class="im-cmd-pref">得意兵科: ${prefHtml}</div>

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
          ${rankInfo.auraRadius > 0 ? `<div class="skill-line"><span style="color:#fbbf24">⭐ 指揮官オーラ</span>: 周囲${rankInfo.auraRadius}マスの味方全員の火力・防御+8%</div>` : ''}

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
        const res = this.campaign.buyWeapon(btn.dataset.buyDomain, btn.dataset.buyId);
        if (!res.ok) this.showToast(res.reason, true);
        else {
          if (this.callbacks.onPlayCash) this.callbacks.onPlayCash();
          this.showToast('新型兵器を無人状態で納入しました！「出撃編成」タブで指揮官を乗り換えて出撃枠へ入れてください。', false);
          this.render();
        }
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
        ? '<div style="font-size:11px;color:#fca5a5;">⚓ 出撃制限：戦車系・火砲系は出撃不可（軽装・IFV・空軍のみ）</div>'
        : '';
      const statusBadge = isBranchLocked
        ? '<span class="unmanned-badge">🔒 別ルート攻略済</span>'
        : (!isUnlocked ? '<span class="normal-badge">🔒 未解放</span>' : (isCleared ? '<span class="match-badge">制圧済み</span>' : '<span class="unit-badge">未制圧</span>'));
      const btnText = isBranchLocked
        ? '🔒 今周回は別ルートを選択済み（NG+で挑戦可）'
        : (!isUnlocked
          ? '🔒 前の作戦を制圧すると解放'
          : (isCleared && this.campaign.data.gameMode === 'campaign' ? '▶ 再出撃する（資金稼ぎ可・出撃回数+1）' : '▶ この作戦へ出撃'));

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
