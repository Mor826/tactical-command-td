// 司令部タブ：出撃編成・指揮官乗り換え・指揮官一覧（ImRosterTab.js）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.ImRosterTabMixin = class ImRosterTabMixin {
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
    const rareUsed = this.campaign.getActiveRareEquipCount();
    const rareLimit = this.campaign.getRareEquipLimit();
    const rareLimitLabel = Number.isFinite(rareLimit) ? `${rareUsed} / ${rareLimit}` : `${rareUsed} / ∞(全開放)`;

    this.elBody.innerHTML = `
      <div class="im-section">
        <div class="im-section-title">
          <span>
            陸軍部隊編成（枠: ${activeArmyCount} / 12 ｜ <span title="CAP（キャパシティ）：出撃編成に組み込める陸軍部隊コストの合計上限。本部強化で拡張可能">編成コスト</span>:
            <strong style="color:${isOverCap ? '#ef4444' : '#22c55e'}" title="CAP上限を超えると出撃できません">${armyCostTotal} / ${armyCostCap} CAP</strong>
            ｜ <span title="本編では★Tier 4非売品レア装備の同時持ち込み数を制限（Ch.1:2 / Ch.2:3 / EX章＆フリー:無制限）">★試作装備枠: <strong style="color:#facc15">${rareLimitLabel}</strong></span>）
          </span>
          <span style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
            <span class="im-hint">${isOverCap ? '⚠ CAP超過中！編成を外すか本部強化でCAPを拡張してください' : '軽量部隊を多く並べるか、精鋭部隊を少数組むか自由に編成できます'}</span>
            <button id="btn-im-auto-equip" class="ctrl-btn accent" style="padding:3px 9px;font-size:11px;" title="未装備の戦術アイテムを階級制限とCAP上限の範囲で最適自動装着します">✨ 空き装備おまかせ装着</button>
          </span>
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
        if (this.campaign.lastAssignNotice) {
          this.showToast(`指揮官を乗り換えました。${this.campaign.lastAssignNotice}`, true);
          this.campaign.lastAssignNotice = '';
        } else {
          this.showToast('指揮官の乗り換えを完了しました。', false);
        }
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

    const btnAutoEquip = this.elBody.querySelector('#btn-im-auto-equip');
    if (btnAutoEquip) {
      btnAutoEquip.onclick = () => {
        const res = this.campaign.autoOptimizeItems();
        if (res.equippedCount > 0) {
          if (this.callbacks && this.callbacks.onPlayLevelUp) this.callbacks.onPlayLevelUp();
          this.showToast(`✨ 未装備アイテム ${res.equippedCount} 件を階級・CAP内で最適装着しました！`, false);
        } else {
          this.showToast('自動装着できる空き装備・対象指揮官がありませんでした。', true);
        }
        this.render();
      };
    }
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

};
