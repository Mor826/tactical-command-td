// 司令部タブ：兵器改造・戦術装備アイテム・本部機能強化（ImUpgradeHqTab.js）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.ImUpgradeHqTabMixin = class ImUpgradeHqTabMixin {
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

};
