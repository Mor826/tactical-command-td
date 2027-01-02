// 司令部タブ：4ティア兵器開発ツリー・兵器調達ショップ（ImTechShopTab.js）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.ImTechShopTabMixin = class ImTechShopTabMixin {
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

};
