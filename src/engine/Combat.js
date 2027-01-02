// 戦闘計算・兵科3すくみ・向き補正・実効ステータス・射撃・弾道着弾処理（Combat.js）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.CombatMixin = class CombatMixin {
  // 部隊の「向き」による側面・後方攻撃ボーナス判定（正面0° / 側面60°〜130° / 後方130°〜180°）
  getDirectionalBonus(attackerX, attackerY, target) {
    if (!target || target.angle === undefined) return { dmgMult: 1.0, accMod: 0, critMod: 0, tag: '' };
    // ターゲットから見た攻撃者への角度
    const angleToAttacker = Math.atan2(attackerY - target.y, attackerX - target.x);
    let diff = Math.abs(angleToAttacker - target.angle);
    while (diff > Math.PI) diff = Math.abs(diff - Math.PI * 2);
    const deg = (diff * 180) / Math.PI;
    if (deg >= 130) {
      return { dmgMult: 1.45, accMod: 15, critMod: 15, tag: 'BACK!' };
    }
    if (deg >= 60) {
      return { dmgMult: 1.25, accMod: 10, critMod: 5, tag: 'FLANK!' };
    }
    return { dmgMult: 1.0, accMod: 0, critMod: 0, tag: '' };
  }

  // 兵器3すくみタイプ判定（歩兵系 ＞ 戦車系 ＞ 装甲車/IFV系 ＞ 歩兵系。敵ユニットはENEMY_UNITSデータ駆動フラグを参照）
  getTriangleType(unitId) {
    if (unitId === 'infantry' || unitId === 'ranger_airborne' || unitId === 'special_forces') return 'infantry';
    if (unitId === 'type61_tank' || unitId === 'tank' || unitId === 'mbt_mk2') return 'armor';
    if (unitId === 'mech_infantry' || unitId === 'type87_rcv' || unitId === 'type16_mcv') return 'light_veh';
    const eDef = window.TacticalGame.ENEMY_UNITS && window.TacticalGame.ENEMY_UNITS[unitId];
    if (eDef) {
      if (eDef.triangleType) return eDef.triangleType;
      return eDef.domain === 'air' ? 'air' : 'other';
    }
    return 'other';
  }

  getTriangleMatchup(atkId, defId) {
    const a = this.getTriangleType(atkId);
    const d = this.getTriangleType(defId);
    if (
      (a === 'infantry' && d === 'armor') ||
      (a === 'armor' && d === 'light_veh') ||
      (a === 'light_veh' && d === 'infantry')
    ) {
      return { dmgMult: 1.22, accMod: 14, label: '有利' };
    }
    if (
      (a === 'armor' && d === 'infantry') ||
      (a === 'light_veh' && d === 'armor') ||
      (a === 'infantry' && d === 'light_veh')
    ) {
      return { dmgMult: 0.80, accMod: -18, label: '不利' };
    }
    return { dmgMult: 1.0, accMod: 0, label: '通常' };
  }

  // 指揮官の追加パッシブ（Lv.3解放）＆アクティブスキル定義を取得
  getCommanderExtras(commanderId) {
    return (window.TacticalGame.COMMANDER_EXTRAS && window.TacticalGame.COMMANDER_EXTRAS[commanderId]) || null;
  }

  // 指揮官アクティブスキル発動（戦闘中の切り札）
  activateUnitSkill(unit) {
    if (!unit || unit.skillCooldown > 0) return false;
    const extras = this.getCommanderExtras(unit.commanderId);
    if (!extras) return false;
    const skill = window.TacticalGame.ACTIVE_SKILLS[extras.activeSkillId];
    if (!skill) return false;

    unit.skillCooldown = skill.cooldown;
    unit.activeSkillId = skill.id;
    unit.activeSkillTimer = skill.duration;

    // 即時効果系
    if (skill.id === 'rapid_march' && unit.pendingOrder) {
      // 通信中の命令を即座に実行開始！
      unit.movePath = unit.pendingOrder.path;
      unit.pendingOrder = null;
    } else if (skill.id === 'emergency_repair') {
      for (const other of this.allies) {
        if (Math.hypot(other.x - unit.x, other.y - unit.y) <= 3.5) {
          other.hp = Math.min(other.maxHp, other.hp + Math.round(other.maxHp * 0.35));
          if (other.maxAmmo > 0) other.ammo = other.maxAmmo;
        }
      }
      this.spawnExplosion(unit.x, unit.y, 3.5, '#22c55e');
    }

    if (this.sfx) this.sfx.playSkill();
    const cmd = this.commanders[unit.commanderId];
    this.effects.push({
      type: 'skill_ring',
      x: unit.x,
      y: unit.y,
      radius: 2.3,
      color: '#38bdf8',
      life: 0.55,
      maxLife: 0.55,
    });
    this.spawnFloatingText(unit.x, unit.y - 0.55, `${skill.icon} ${skill.name}!`, '#38bdf8');
    this.addLog('levelup', `${skill.icon} ${cmd.name} がスキル【${skill.name}】を発動！（${skill.desc}）`);
    return true;
  }


  // 指揮官と兵科の相性・実効ステータスを計算（兵器改造・本部強化・装備アイテム・現地増強を反映）
  getUnitStats(unitDef, commander, col, row, upgrades, fieldRank) {
    const upg = upgrades || { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 };
    const rank = fieldRank || 0;
    const item = this.getCommanderItem(commander.id);
    const isPreferred = commander.preferredClasses.includes(unitDef.id) ||
      (unitDef.baseClass && commander.preferredClasses.includes(unitDef.baseClass));
    const lvBonus = (commander.level - 1) * (commander.growthMult !== undefined ? commander.growthMult : 1.0);
    const matchMult = isPreferred ? 1.15 : 1.0;

    const terrain = (col !== undefined && row !== undefined)
      ? this.grid[row][col]
      : window.TacticalGame.TERRAINS.PLAIN;

    // 周囲の稼働中レーダー車による通信データリンク恩恵 ＆ 中佐の指揮官オーラを確認
    let radarCommMult = 1.0;
    let hasCommanderAura = false;
    let auraSourceRank = null;
    if (col !== undefined && row !== undefined) {
      for (const ally of this.allies) {
        if (ally.hp <= 0) continue;
        const dist = Math.hypot(ally.x - (col + 0.5), ally.y - (row + 0.5));
        if (ally.def.commRelayRadius && this.isEquipmentOperational(ally)) {
          const allyCmd = this.commanders[ally.commanderId];
          const allyUpg = ally.upgrades || { attack: 0 };
          const extraR = (allyCmd.skillId === 'tactical_datalink' ? 1.0 : 0) + (allyUpg.attack || 0) * 0.5;
          if (dist <= ally.def.commRelayRadius + extraR) {
            const baseRelay = allyCmd.skillId === 'tactical_datalink' ? 0.65 : 0.75;
            radarCommMult = Math.min(radarCommMult, Math.max(0.45, baseRelay - (allyUpg.attack || 0) * 0.04));
          }
        }
        // 中佐・准将の指揮官オーラ（中佐:周囲2.5マス +8%/+8%、准将:周囲2.8マス +10%/+10%）
        const allyRank = this.getCommanderRankInfo(ally.commanderId);
        if (allyRank.auraRadius > 0 && ally.commanderId !== commander.id && dist <= allyRank.auraRadius) {
          hasCommanderAura = true;
          if (allyRank.id === 'brigadier') {
            auraSourceRank = 'brigadier';
          } else if (!auraSourceRank) {
            auraSourceRank = allyRank.id;
          }
        }
      }
    }

    // 階級統率ボーナス（大尉・少佐・中佐・准将）
    const rankInfo = this.getCommanderRankInfo(commander.id);
    const rankAtkBonus = rankInfo.atkBonus || 0;
    const rankDefBonus = rankInfo.defBonus || 0;
    const rankCommBonus = rankInfo.commBonus || 0;
    const auraAtkMult = hasCommanderAura ? (auraSourceRank === 'brigadier' ? 1.10 : 1.08) : 1.0;
    const auraDefBonus = hasCommanderAura ? (auraSourceRank === 'brigadier' ? 10 : 8) : 0;

    // 第2パッシブスキル（Lv.3以上で自動解放）
    const extras = this.getCommanderExtras(commander.id);
    const p2 = (extras && commander.level >= 3) ? extras.passive2 : null;

    // 周囲の敵電子戦ジャマー車による通信妨害チェック（Stage 13B恩恵時はMk.II本体の妨害も無力化）
    let isJammed = false;
    if (col !== undefined && row !== undefined) {
      for (const enemy of this.enemies) {
        if (enemy.hp > 0 && enemy.def.jamRadius) {
          if (this.hasRoute13BBonus && enemy.def.isFinalBoss) continue;
          if (Math.hypot(enemy.x - (col + 0.5), enemy.y - (row + 0.5)) <= enemy.def.jamRadius) {
            isJammed = true;
            break;
          }
        }
      }
    }

    // 通信タイムラグ計算（過度な0秒化を防ぎ下限0.75s＆係数下限0.38を確保＋HARD/VERY_HARDでラグ強調！）
    const dc = this.difficultyConfig || window.TacticalGame.DIFFICULTIES.NORMAL;
    const hqCommBonus = (this.hqUpgrades && this.hqUpgrades.hqComm ? this.hqUpgrades.hqComm * 0.06 : 0);
    let commFactor = 1.0 - commander.commSpeed - lvBonus * 0.03 - rankCommBonus - (upg.comm || 0) * 0.10 - hqCommBonus;
    if (isPreferred) commFactor *= 0.80;
    if (commander.skillId === 'rapid_response' || commander.skillId === 'rapid_deploy') commFactor *= 0.88;
    if (item && item.commDelayMult) commFactor *= item.commDelayMult;
    if (rank >= 2) commFactor *= 0.85;
    commFactor *= radarCommMult;
    if (this.hasRoute13BBonus) commFactor *= 0.80; // Stage 13B電子戦破壊恩恵：自軍通信ラグ-20%
    if (isJammed) commFactor *= 1.45;
    // クラウス准将等の通信プロトコル変換ラグ（DIN-JDS共通規格アダプタで完全解消）
    const protocolMult = (commander.protocolDelayMult && !(item && item.ignoreProtocolDelay)) ? commander.protocolDelayMult : 1.0;
    const commDelay = Math.max(0.75, unitDef.baseCommDelay * Math.max(0.38, commFactor)) * protocolMult * (dc.commDelayMult || 1.0);

    // 火力・HP・防御・射程・移動・偵察・弾薬・命中/回避/クリティカル
    const attackUpgMult = 1 + (upg.attack || 0) * 0.10;
    const rankAtkMult = 1 + rank * 0.25;
    const inCover = terrain.id === 'FOREST' || terrain.id === 'CITY' || terrain.id === 'MOUNTAIN';
    const ambushAtkMult = (commander.skillId === 'ambush_master' && inCover) ? 1.20 : 1.0;
    const attackRaw = Math.round(unitDef.attack * (1 + commander.attackBonus + rankAtkBonus + lvBonus * 0.06) * matchMult * attackUpgMult * rankAtkMult * ambushAtkMult * auraAtkMult);
    const attack = (unitDef.attack > 0 && item && item.floorAttack) ? Math.max(attackRaw, item.floorAttack) : attackRaw;

    const itemHpMult = item && item.hpMult ? item.hpMult : 1.0;
    const rankHpMult = 1 + rank * 0.25;
    const maxHpRaw = Math.round(unitDef.maxHp * (1 + (upg.defense || 0) * 0.12) * itemHpMult * rankHpMult);
    const maxHp = (item && item.floorHp) ? Math.max(maxHpRaw, item.floorHp) : maxHpRaw;
    const armorRaw = unitDef.armor + Math.floor(lvBonus * 1.5) + (upg.defense || 0) * 2 + (item && item.armorBonus ? item.armorBonus : 0) + (p2 && p2.armorBonus ? p2.armorBonus : 0) + rank * 3;
    const armor = (item && item.floorArmor) ? Math.max(armorRaw, item.floorArmor) : armorRaw;

    const itemAmmoMult = item && item.ammoMult ? item.ammoMult : 1.0;
    const rankAmmoMult = 1 + rank * 0.30;
    const maxAmmo = unitDef.maxAmmo > 0 ? Math.round(unitDef.maxAmmo * itemAmmoMult * rankAmmoMult) : 0;

    let defenseBonus = terrain.defenseBonus + Math.round((commander.defenseBonus + rankDefBonus + lvBonus * 0.04) * 100) + auraDefBonus;
    if (commander.skillId === 'rapid_response' && (terrain.id === 'FOREST' || terrain.id === 'CITY')) {
      defenseBonus += 10;
    }
    if (commander.skillId === 'heavy_armor') {
      defenseBonus += 15;
    }

    const isSupplyUnit = unitDef.id === 'supply' || unitDef.baseClass === 'supply';
    const isRadarUnit = unitDef.id === 'radar' || unitDef.baseClass === 'radar';
    const isArtilleryUnit = unitDef.id === 'artillery' || unitDef.id === 'mlrs' || unitDef.baseClass === 'artillery';

    const itemRecon = item && item.reconBonus ? item.reconBonus : 0;
    const itemReconRad = item && item.reconRadiusBonus ? item.reconRadiusBonus : 0;
    const p2Recon = p2 && p2.reconBonus ? p2.reconBonus : 0;
    const p2ReconRad = p2 && p2.reconRadiusBonus ? p2.reconRadiusBonus : 0;

    let rangeMax = unitDef.rangeMax + (unitDef.attack > 0 ? terrain.rangeBonus : 0);
    if (isSupplyUnit) rangeMax += (upg.attack || 0) * 0.25 + rank * 0.3;
    if (isRadarUnit) rangeMax += (upg.recon || 0) * 0.25 + (commander.skillId === 'tactical_datalink' ? 1.0 : 0) + itemReconRad + p2ReconRad;
    if (commander.skillId === 'air_defense' || commander.skillId === 'integrated_fire') rangeMax += 0.5;
    if (item && item.rangeBonus && unitDef.attack > 0) rangeMax += item.rangeBonus;
    if (rank >= 2 && unitDef.attack > 0) rangeMax += 0.4;

    const mobUpgMult = 1 + (upg.mobility || 0) * 0.08;
    const stormMoveMult = this.environment === 'STORM' ? 0.90 : 1.0;
    const itemMoveMult = item && item.moveSpeedMult ? item.moveSpeedMult : 1.0;
    const skillMoveMult = (commander.skillId === 'blitzkrieg' || commander.skillId === 'rapid_deploy') ? 1.15 : 1.0;
    const moveSpeed = unitDef.moveSpeed * skillMoveMult * mobUpgMult * stormMoveMult * itemMoveMult;

    const skillRateMult = commander.skillId === 'precision_aim' ? 1.15 : 1.0;
    const fireRate = unitDef.fireRate * skillRateMult * (item && item.fireRateMult ? item.fireRateMult : 1.0);
    const canTargetAir = Boolean(unitDef.canTargetAir || (item && item.enableAirTarget));

    const radarSpecialRecon = isRadarUnit ? (upg.attack || 0) * 4 : 0;
    const ambushRecon = (commander.skillId === 'ambush_master' && inCover) ? 10 : 0;
    const reconPower = unitDef.reconPower + commander.reconBonus + lvBonus * 2 + terrain.reconBonus + (upg.recon || 0) * 6 + radarSpecialRecon + itemRecon + ambushRecon + p2Recon;
    const reconRadius = unitDef.reconRadius + (commander.skillId === 'tactical_datalink' ? 1.0 : 0) + (upg.recon || 0) * 0.25 + itemReconRad + p2ReconRad;

    // 命中率・回避率・クリティカル率（指揮官の基本命中・回避＋レア装備補正を反映）
    const baseAcc = isArtilleryUnit ? 80 : 84;
    const itemAcc = item && item.accBonus ? item.accBonus : 0;
    const itemCrit = item && item.critBonus ? item.critBonus : 0;
    const accuracy = baseAcc + (commander.accBonus || 0) + lvBonus * 2 + (isPreferred ? 5 : 0) + (p2 && p2.accBonus ? p2.accBonus : 0) + itemAcc;
    const terrainEvade = terrain.id === 'MOUNTAIN' ? 22 : (terrain.id === 'CITY' ? 18 : (terrain.id === 'FOREST' ? 14 : 0));
    const classEvade = unitDef.category === 'infantry' ? 10 : 0;
    const itemEvade = item && item.evadeBonus ? item.evadeBonus : 0;
    const evasion = Math.min(68, terrainEvade + classEvade + (commander.evadeBonus || 0) + (p2 && p2.evadeBonus ? p2.evadeBonus : 0) + itemEvade);
    const critChance = 8 + lvBonus * 2 + (p2 && p2.critBonus ? p2.critBonus : 0) + itemCrit;

    // 防御補正ソフトキャップ（55%超は半減カーブで減衰し上限75%キャップ）
    const rawDefBonus = defenseBonus;
    const cappedDefBonus = rawDefBonus > 55 ? Math.min(75, 55 + Math.round((rawDefBonus - 55) * 0.5)) : rawDefBonus;

    // 補給課の専用改造効果（attack枠を「野戦補給能力強化」として使用：全ティア対応）
    const fastSetupSup = commander.skillId === 'fast_setup' ? 0.20 : 0;
    const itemSupplyBonus = (item && item.supplyRateBonus) ? item.supplyRateBonus : 0;
    const supplyRateMult = 1 + (isSupplyUnit ? (upg.attack || 0) * 0.20 : 0) + rank * 0.25 + fastSetupSup + itemSupplyBonus;
    const supplyRadius = (unitDef.supplyRadius || 0) + (isSupplyUnit ? (upg.attack || 0) * 0.25 : 0) + rank * 0.3;
    const setupSkillMult = commander.skillId === 'fast_setup' ? 0.72 : 1.0;
    const itemSetupMult = (item && item.setupTimeMult) ? item.setupTimeMult : 1.0;
    const setupTime = unitDef.setupTime
      ? Math.max(1.2, unitDef.setupTime * Math.max(0.55, 1 - (upg.mobility || 0) * 0.08) * setupSkillMult * itemSetupMult * (dc.setupTimeMult || 1.0))
      : 0;

    return {
      isPreferred,
      item,
      attack,
      maxHp,
      maxAmmo,
      armor,
      defenseBonus: cappedDefBonus,
      rangeMin: unitDef.rangeMin || 0,
      rangeMax,
      fireRate,
      canTargetAir,
      moveSpeed,
      commDelay,
      reconPower,
      reconRadius,
      supplyRateMult,
      supplyRadius,
      setupTime,
      accuracy,
      evasion,
      critChance,
      passive2: p2,
      radarLinked: radarCommMult < 1.0,
      hasCommanderAura,
      auraSourceRank,
      isJammed,
    };
  }


  // 味方陸軍ユニットが敵攻撃で大破した際の共通処理（コスト返還＋再出撃CD35秒＆スキルCD保持）
  handleAllyDestroyed(ally, reasonText) {
    const cmd = this.commanders[ally.commanderId];
    this.spawnExplosion(ally.x, ally.y, 0.9, '#ef4444');
    this.allyLosses += 1;
    const lostRefund = ally.investedCost !== undefined ? ally.investedCost : ally.def.cost;
    this.usedCost = Math.max(0, this.usedCost - lostRefund);
    if (ally.rosterInstanceId) {
      this.rosterCooldowns[ally.rosterInstanceId] = Math.max(this.rosterCooldowns[ally.rosterInstanceId] || 0, 35);
      this.savedSkillCooldowns[ally.rosterInstanceId] = Math.max(
        this.savedSkillCooldowns[ally.rosterInstanceId] || 0,
        ally.skillCooldown || 0
      );
    }
    this.addLog('alert', `損失！ ${ally.def.name}（${cmd ? cmd.name : '不明'}）が${reasonText}（再出撃まで35秒）`);
    this.allies = this.allies.filter((a) => a.id !== ally.id);
  }


  // 指揮官への経験値付与とレベルアップ処理（老将軍など expMult による低成長率対応）
  gainCommanderExp(commanderId, amount, worldX, worldY) {
    const cmd = this.commanders[commanderId];
    if (!cmd) return;
    const gain = Math.max(1, Math.round(amount * (cmd.expMult !== undefined ? cmd.expMult : 1.0)));
    this.battleExpGained[commanderId] = (this.battleExpGained[commanderId] || 0) + gain;
    cmd.exp += gain;
    let needed = cmd.level * 100;
    while (cmd.exp >= needed) {
      cmd.exp -= needed;
      cmd.level += 1;
      needed = cmd.level * 100;
      if (this.sfx) this.sfx.playLevelUp();
      this.spawnFloatingText(worldX, worldY - 0.55, `LEVEL UP! Lv.${cmd.level}`, '#c084fc');
      const p2Unlock = cmd.level === 3 ? ' ＋ 第2パッシブスキル解放！' : '';
      this.addLog(
        'levelup',
        `★ ${cmd.name} が Lv.${cmd.level} に昇格！ 火力・防御・通信速度・索敵が強化されました${p2Unlock}`
      );
    }
  }


  // 本陣機能：近接補給・修理（常時・見習い支援相当）＆ 近接防御システム（CIWS機銃）
  updateHqDefense(dt) {
    // 1. 本陣周囲(半径2.2マス)の味方陸軍へ見習い支援相当の微弱な自動修理・弾薬補給（常時稼働）
    const hqSupplyRad = 2.2;
    for (const ally of this.allies) {
      if (ally.hp <= 0) continue;
      const nearHq = this.hqTiles.some((t) => Math.hypot(ally.x - (t.col + 0.5), ally.y - (t.row + 0.5)) <= hqSupplyRad);
      if (nearHq) {
        if (ally.hp < ally.maxHp) {
          ally.hp = Math.min(ally.maxHp, ally.hp + 4.5 * dt);
        }
        if (ally.maxAmmo > 0 && ally.ammo < ally.maxAmmo) {
          ally.ammo = Math.min(ally.maxAmmo, ally.ammo + 2.0 * dt);
        }
      }
    }

    // 2. 本陣近接防御システム（CIWS機銃：本部強化Lv1以上で起動）
    const defLv = (this.hqUpgrades && this.hqUpgrades.hqDefense) || 0;
    if (defLv <= 0) return;
    if (this.hqDefenseCooldown > 0) {
      this.hqDefenseCooldown -= dt;
      return;
    }
    const hqRange = 2.2 + defLv * 0.35;
    const hqAtk = 14 + defLv * 9;
    const hqRate = 1.4 + defLv * 0.25;

    for (const tile of this.hqTiles) {
      const hx = tile.col + 0.5;
      const hy = tile.row + 0.5;
      let target = null;
      let minDist = Infinity;
      for (const enemy of this.enemies) {
        if (enemy.hp <= 0 || enemy.detectionState === 'HIDDEN') continue;
        const d = Math.hypot(enemy.x - hx, enemy.y - hy);
        if (d <= hqRange && d < minDist) {
          minDist = d;
          target = enemy;
        }
      }
      if (target) {
        this.hqDefenseCooldown = 1 / hqRate;
        if (this.sfx) this.sfx.playGunshot('rifle');
        this.projectiles.push({
          fromTeam: 'ally',
          sourceCommanderId: null,
          sourceUnitId: 'hq_ciws',
          startX: hx,
          startY: hy,
          x: hx,
          y: hy,
          tx: target.x,
          ty: target.y,
          targetId: target.id,
          speed: 16,
          damage: hqAtk,
          hitChance: 92,
          critChance: 10,
          splashRadius: 0,
          color: '#38bdf8',
          isArtillery: false,
        });
        break;
      }
    }
  }

  // 同盟国NPC部隊の自律迎撃＆Wave転進移動処理
  updateNpcAllies(dt) {
    if (!this.npcAllies || this.npcAllies.length === 0) return;
    for (const npc of this.npcAllies) {
      if (npc.hp <= 0) continue;
      // 転進・後退移動パスがある場合、じわじわ移動
      if (npc.movePath && npc.movePath.length > 0) {
        const next = npc.movePath[0];
        const tx = next.col + 0.5;
        const ty = next.row + 0.5;
        const dx = tx - npc.x;
        const dy = ty - npc.y;
        const dist = Math.hypot(dx, dy);
        const step = (npc.moveSpeed || 0.35) * dt;
        if (dist <= step) {
          npc.x = tx;
          npc.y = ty;
          npc.col = next.col;
          npc.row = next.row;
          npc.movePath.shift();
        } else {
          npc.x += (dx / dist) * step;
          npc.y += (dy / dist) * step;
          npc.col = Math.max(0, Math.min(this.cols - 1, Math.floor(npc.x)));
          npc.row = Math.max(0, Math.min(this.rows - 1, Math.floor(npc.y)));
        }
      }
      if (npc.fireCooldown > 0) npc.fireCooldown -= dt;
      if (npc.fireCooldown <= 0) {
        let target = null;
        let minDist = Infinity;
        for (const enemy of this.enemies) {
          if (enemy.hp <= 0 || enemy.detectionState === 'HIDDEN') continue;
          if (enemy.def.domain === 'air' && !npc.canTargetAir) continue;
          const d = Math.hypot(enemy.x - npc.x, enemy.y - npc.y);
          if (d <= npc.range && d < minDist) {
            minDist = d;
            target = enemy;
          }
        }
        if (target) {
          npc.fireCooldown = 1 / (npc.fireRate || 0.8);
          npc.angle = Math.atan2(target.y - npc.y, target.x - npc.x);
          this.projectiles.push({
            fromTeam: 'ally',
            sourceCommanderId: null,
            sourceUnitId: 'npc_ally',
            startX: npc.x,
            startY: npc.y,
            x: npc.x,
            y: npc.y,
            tx: target.x,
            ty: target.y,
            targetId: target.id,
            speed: 13,
            damage: npc.attack,
            hitChance: 86,
            critChance: 8,
            splashRadius: 0,
            color: '#10b981',
            isArtillery: false,
          });
        }
      }
    }
  }


  // 味方ユニットの射撃目標を選定（未発見の敵は攻撃不可！ターゲット優先度4モード対応）
  findBestTargetForAlly(ally, stats) {
    let best = null;
    let bestScore = -Infinity;
    const prio = ally.targetPriority || 'STANDARD';
    const isSupportType = (e) => Boolean(e && e.def && (e.def.isSupport || e.def.isEnemySupport || e.def.isAirship));

    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue;
      // 偵察レベル不足で未捕捉の敵は撃てない
      if (enemy.detectionState === 'HIDDEN') continue;

      // 対地・対空適性チェック（携帯対空ミサイル装備時は対空可能）
      if (enemy.def.domain === 'ground' && !ally.def.canTargetGround) continue;
      if (enemy.def.domain === 'air' && !stats.canTargetAir) continue;

      const dist = Math.hypot(enemy.x - ally.x, enemy.y - ally.y);
      if (dist < stats.rangeMin || dist > stats.rangeMax) continue;

      let score = 0;
      if (prio === 'HEAVY') {
        score = (enemy.def.armor || 0) * 14 + (enemy.maxHp || 0) * 0.12 + (enemy.def.isBoss ? 260 : 0) + (enemy.def.isDecoy ? 60 : 0);
      } else if (prio === 'SUPPORT') {
        // 支援・砲兵優先時は電子デコイに誘引されない！
        score = (isSupportType(enemy) ? 360 : 0) + (this.cols - enemy.x) * 6;
      } else if (prio === 'LOW_HP') {
        score = (1 - enemy.hp / enemy.maxHp) * 340 + (enemy.hp <= stats.attack * 1.5 ? 180 : 0) + (enemy.def.isDecoy ? 50 : 0);
      } else {
        // STANDARD：本陣に近い敵・電子デコイ（高ヘイト囮）・対空車両/SAMなら航空機を優先
        score = (this.cols - enemy.x) * 10;
        if (enemy.def.isDecoy) score += 320;
        if ((ally.def.id === 'aa_vehicle' || ally.def.id === 'sam_system' || ally.def.baseClass === 'aa_vehicle') && enemy.def.domain === 'air') score += 200;
      }
      if (enemy.detectionState === 'FULL') score += 20;

      if (score > bestScore) {
        bestScore = score;
        best = enemy;
      }
    }
    return best;
  }

  fireAllyWeapon(ally, target, stats, cmd) {
    const isBarrage = ally.activeSkillTimer > 0 && ally.activeSkillId === 'rapid_barrage';
    const isFocus = ally.activeSkillTimer > 0 && ally.activeSkillId === 'focus_strike';
    const isSalvo = ally.activeSkillTimer > 0 && ally.activeSkillId === 'crimson_salvo';
    const rateMult = (ally.blitzBuffTimer > 0 ? 1.2 : 1.0) * (isBarrage ? 1.5 : 1.0) * (isSalvo ? 1.35 : 1.0);
    ally.fireCooldown = 1 / (stats.fireRate * rateMult);
    if (ally.maxAmmo > 0 && !isBarrage) ally.ammo = Math.max(0, ally.ammo - 1);
    // 射界ホールド（向き固定）中は正面装甲の向きを維持し、自動旋回しない
    if (!ally.holdFacing) {
      ally.angle = Math.atan2(target.y - ally.y, target.x - ally.x);
    }

    // 兵器3すくみ相性（歩兵＞戦車＞装甲車＞歩兵）
    const matchup = this.getTriangleMatchup(ally.def.id, target.typeId);
    let damage = stats.attack * matchup.dmgMult * (isSalvo ? 1.45 : 1.0);

    // 対空・対地倍率（携帯対空ミサイル装備時は対空ペナルティ無効＆大幅特攻）
    if (target.def.domain === 'air') {
      if (stats.item && stats.item.vsAirMult) {
        damage *= stats.item.vsAirMult;
      } else if (ally.def.airDamageMult !== undefined) {
        damage *= ally.def.airDamageMult;
      }
    }
    if (target.def.domain === 'ground' && ally.def.groundDamageMult !== undefined) {
      damage *= ally.def.groundDamageMult;
    }
    // 建物破壊目標(isObjective)に対する兵科相性：歩兵は耐性あり(×0.35)、牽引砲・自走砲は要塞特攻(×1.85)！
    if (target.def.isObjective) {
      if (ally.def.category === 'infantry') {
        damage *= 0.35;
      } else if (ally.def.id === 'fh70_howitzer' || ally.def.id === 'artillery' || ally.def.id === 'mlrs') {
        damage *= 1.85;
      }
    }
    // 16式機動戦闘車などの対装甲ボーナス（データ駆動フラグでEX敵を含む全装甲敵対応）
    const isArmoredEnemy = Boolean(target.def && target.def.isArmored);
    if (ally.def.vsArmorBonus && isArmoredEnemy) {
      damage *= ally.def.vsArmorBonus;
    }
    // 超兵器BOSS特攻（試作電磁レール弾）＆対戦車ライフル／重ATGM特攻（重複時は高い倍率を適用）
    if (stats.item) {
      const bossMult = (stats.item.vsBossMult && target.def.isBoss) ? stats.item.vsBossMult : 1.0;
      const armorMult = (stats.item.vsArmorMult && isArmoredEnemy) ? stats.item.vsArmorMult : 1.0;
      const bestItemMult = Math.max(bossMult, armorMult);
      if (bestItemMult > 1.0) damage *= bestItemMult;
    }
    // 偵察状態による命中・ダメージ補正
    if (target.detectionState === 'PARTIAL') {
      damage *= 0.78;
    } else if (target.detectionState === 'FULL') {
      if (cmd.skillId === 'precision_fire') damage *= 1.25;
      if (cmd.skillId === 'integrated_fire') damage *= 1.18;
    }
    // 指揮官固有スキル補正（データ駆動フラグ isTank によりEX北独戦車も対象）
    if (cmd.skillId === 'heavy_armor' && ((target.def && target.def.isTank) || target.def.isBoss)) {
      damage *= 1.2;
    }
    if (cmd.skillId === 'precision_aim' && target.def.armor >= 12) {
      damage *= 1.12;
    }
    if (cmd.skillId === 'air_defense' && target.def.domain === 'air') {
      damage *= 1.25;
    }

    const isArtilleryLike = ally.def.id === 'artillery' || ally.def.id === 'mlrs' || ally.def.baseClass === 'artillery';
    const isAaLike = ally.def.id === 'aa_vehicle' || ally.def.id === 'sam_system' || ally.def.baseClass === 'aa_vehicle';

    // 射撃効果音
    if (this.sfx) {
      if (isArtilleryLike) this.sfx.playGunshot('artillery');
      else if (isAaLike) this.sfx.playGunshot('missile');
      else if (ally.def.id === 'tank' || ally.def.id === 'mbt_mk2' || ally.def.baseClass === 'tank' || ally.def.id === 'type16_mcv') this.sfx.playGunshot('cannon');
      else this.sfx.playGunshot('rifle');
    }

    const isMoving = ally.movePath && ally.movePath.length > 0;
    const p2 = stats.passive2 || null;
    const moveAccPenalty = (isMoving && !(p2 && p2.ignoreMovePenalty)) ? 15 : 0;
    const vsAirAccBonus = (target.def.domain === 'air' && p2 && p2.vsAirAccBonus) ? p2.vsAirAccBonus : 0;
    const hitChance = isFocus
      ? 100
      : Math.max(25, Math.min(98, stats.accuracy + vsAirAccBonus + matchup.accMod + (isSalvo ? 20 : 0) - (target.detectionState === 'PARTIAL' ? 20 : 0) - moveAccPenalty));
    const critChance = stats.critChance + (isFocus ? 35 : 0);

    // マズルフラッシュ演出＆敵側観測網への発砲露見タイマー（3.5秒）
    ally.firedRevealTimer = 3.5;
    this.effects.push({
      type: 'muzzle',
      x: ally.x + Math.cos(ally.angle) * 0.35,
      y: ally.y + Math.sin(ally.angle) * 0.35,
      color: isArtilleryLike ? '#f97316' : '#fef08a',
      life: 0.14,
      maxLife: 0.14,
    });

    this.projectiles.push({
      fromTeam: 'ally',
      sourceCommanderId: ally.commanderId,
      sourceUnitId: ally.def.id,
      startX: ally.x,
      startY: ally.y,
      x: ally.x,
      y: ally.y,
      tx: target.x,
      ty: target.y,
      targetId: target.id,
      speed: isArtilleryLike ? 7.2 : 14.0,
      damage,
      baseSplashDamage: stats.attack * (isSalvo ? 1.45 : 1.0),
      hitChance,
      guaranteedHit: isFocus,
      critChance,
      splashRadius: ally.def.splashRadius || 0,
      color: isArtilleryLike ? '#f59e0b' : (isAaLike ? '#38bdf8' : '#fef08a'),
      isArtillery: isArtilleryLike,
      canTargetAir: Boolean(stats.canTargetAir),
    });
  }


  // 弾丸・ミサイル更新
  updateProjectiles(dt) {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];

      // 誘導・目標位置追従（自走砲の着弾点は固定座標）
      if (!p.isArtillery && p.targetId) {
        const list = p.fromTeam === 'ally' ? this.enemies : [...this.allies, ...(this.npcAllies || [])];
        const t = list.find((e) => e.id === p.targetId);
        if (t) {
          p.tx = t.x;
          p.ty = t.y;
        }
      }

      const dx = p.tx - p.x;
      const dy = p.ty - p.y;
      const dist = Math.hypot(dx, dy);
      const step = p.speed * dt;

      if (dist <= step) {
        this.resolveProjectileImpact(p);
        this.projectiles.splice(i, 1);
      } else {
        p.x += (dx / dist) * step;
        p.y += (dy / dist) * step;
      }
    }
  }

  resolveProjectileImpact(p) {
    if (p.fromTeam === 'ally') {
      if (p.splashRadius > 0) {
        let directTarget = p.targetId ? this.enemies.find((e) => e.id === p.targetId && e.hp > 0) : null;
        // 砲兵の固定着弾弾は、着弾時に敵が爆風圏外へ逃げていれば直撃対象から外す
        if (p.isArtillery && directTarget && Math.hypot(directTarget.x - p.tx, directTarget.y - p.ty) > p.splashRadius + 0.65) {
          directTarget = null;
        }
        // 戦車・SAM・火砲の直撃対象にも向きボーナス(FLANK!/BACK!)と命中判定を適用（必中集中時は回避バイパス！）
        let directMissedNonArtillery = false;
        if (directTarget && !(p.isArtillery && directTarget.def.domain === 'air')) {
          const dirBonus = (directTarget.def.domain === 'ground' && p.startX !== undefined)
            ? this.getDirectionalBonus(p.startX, p.startY, directTarget)
            : { dmgMult: 1.0, accMod: 0, critMod: 0, tag: '' };
          const eTerrain = this.grid[directTarget.row][directTarget.col];
          const smokeEvade = (directTarget.smokeTimer > 0) ? 20 : 0;
          const eEvade = (eTerrain.id === 'CITY' ? 14 : (eTerrain.id === 'FOREST' ? 10 : 0)) + (directTarget.typeId === 'enemy_stealth' ? 14 : 0) + smokeEvade;
          const finalHit = p.guaranteedHit ? 100 : Math.max(20, Math.min(100, (p.hitChance || 86) + dirBonus.accMod - eEvade));
          if (!p.guaranteedHit && Math.random() * 100 > finalHit) {
            if (this.sfx) this.sfx.playMiss();
            this.spawnFloatingText(directTarget.x, directTarget.y - 0.3, p.isArtillery ? '至近弾' : 'MISS', '#94a3b8');
            // 砲兵は外れても直撃対象へ至近弾爆風(55%)、戦車/SAMは直撃ミス時は爆発・周囲スプラッシュもなし
            if (!p.isArtillery) {
              directMissedNonArtillery = true;
            } else {
              const nearDmg = Math.max(4, p.damage * 0.55 - directTarget.def.armor * 0.55);
              this.applyDamageToEnemy(directTarget, nearDmg, p.sourceCommanderId);
            }
          } else {
            const isCrit = Math.random() * 100 < ((p.critChance || 8) + dirBonus.critMod);
            const dmg = Math.max(5, p.damage * dirBonus.dmgMult * (isCrit ? 1.5 : 1.0) - directTarget.def.armor * 0.55);
            if (dirBonus.tag) {
              this.spawnFloatingText(directTarget.x, directTarget.y - 0.65, isCrit ? `${dirBonus.tag} CRIT!` : dirBonus.tag, '#f97316');
            } else if (isCrit) {
              this.spawnFloatingText(directTarget.x, directTarget.y - 0.5, 'CRIT!', '#fbbf24');
            }
            this.applyDamageToEnemy(directTarget, dmg, p.sourceCommanderId);
          }
        }
        if (directMissedNonArtillery) return;
        if (this.sfx) this.sfx.playExplosion(p.isArtillery);
        this.spawnExplosion(p.tx, p.ty, p.splashRadius, p.color);
        // 周囲の敵への爆風スプラッシュ（直撃対象は処理済みのため除外・対空不可兵器の爆風は航空機に当たらない）
        const srcCmd = p.sourceCommanderId ? this.commanders[p.sourceCommanderId] : null;
        for (const enemy of this.enemies) {
          if (enemy.hp <= 0) continue;
          if (directTarget && enemy.id === directTarget.id) continue;
          if ((p.isArtillery || p.canTargetAir === false) && enemy.def.domain === 'air') continue;
          const d = Math.hypot(enemy.x - p.tx, enemy.y - p.ty);
          if (d <= p.splashRadius) {
            const falloff = 1 - (d / (p.splashRadius + 0.3)) * 0.50;
            let splashBase = p.baseSplashDamage !== undefined ? p.baseSplashDamage : p.damage;
            if (enemy.detectionState === 'PARTIAL') {
              splashBase *= 0.78;
            } else if (enemy.detectionState === 'FULL' && srcCmd) {
              if (srcCmd.skillId === 'precision_fire') splashBase *= 1.25;
              if (srcCmd.skillId === 'integrated_fire') splashBase *= 1.18;
            }
            const dmg = Math.max(4, splashBase * falloff * 0.72 - enemy.def.armor * 0.55);
            this.applyDamageToEnemy(enemy, dmg, p.sourceCommanderId);
          }
        }
      } else {
        const enemy = this.enemies.find((e) => e.id === p.targetId);
        if (enemy && enemy.hp > 0) {
          // 向きによる側面(FLANK!)/後方(BACK!)ボーナス＋地形回避・ステルス・3すくみ相性（必中集中時は回避バイパス！）
          const dirBonus = (enemy.def.domain === 'ground' && p.startX !== undefined)
            ? this.getDirectionalBonus(p.startX, p.startY, enemy)
            : { dmgMult: 1.0, accMod: 0, critMod: 0, tag: '' };
          const eTerrain = this.grid[enemy.row][enemy.col];
          const smokeEvade = (enemy.smokeTimer > 0) ? 20 : 0;
          const eEvade = (eTerrain.id === 'CITY' ? 14 : (eTerrain.id === 'FOREST' ? 10 : 0)) + (enemy.typeId === 'enemy_stealth' ? 14 : 0) + smokeEvade;
          const finalHit = p.guaranteedHit ? 100 : Math.max(20, Math.min(100, (p.hitChance || 88) + dirBonus.accMod - eEvade));
          if (!p.guaranteedHit && Math.random() * 100 > finalHit) {
            if (this.sfx) this.sfx.playMiss();
            this.spawnFloatingText(enemy.x, enemy.y - 0.3, 'MISS', '#94a3b8');
            return;
          }
          const isCrit = Math.random() * 100 < ((p.critChance || 8) + dirBonus.critMod);
          const dmg = Math.max(4, p.damage * dirBonus.dmgMult * (isCrit ? 1.5 : 1.0) - enemy.def.armor * 0.65);
          if (dirBonus.tag) {
            this.spawnFloatingText(enemy.x, enemy.y - 0.65, isCrit ? `${dirBonus.tag} CRIT!` : dirBonus.tag, '#f97316');
          } else if (isCrit) {
            this.spawnFloatingText(enemy.x, enemy.y - 0.5, 'CRIT!', '#fbbf24');
          }
          this.applyDamageToEnemy(enemy, dmg, p.sourceCommanderId);
          this.spawnExplosion(p.tx, p.ty, 0.35, p.color);
        }
      }
    } else {
      // 敵から味方陸軍への着弾（敵自走砲の範囲砲撃＋側面/後方ボーナス＋3すくみ＋回避＋鉄壁の陣）
      if (p.splashRadius > 0) {
        if (this.sfx) this.sfx.playExplosion(true);
        this.spawnExplosion(p.tx, p.ty, p.splashRadius, p.color);
        for (const ally of [...this.allies]) {
          if (ally.hp <= 0) continue;
          const d = Math.hypot(ally.x - p.tx, ally.y - p.ty);
          if (d <= p.splashRadius) {
            const cmd = this.commanders[ally.commanderId];
            const stats = this.getUnitStats(ally.def, cmd, ally.col, ally.row, ally.upgrades, ally.fieldRank);
            const ironWallMult = (ally.activeSkillTimer > 0 && ally.activeSkillId === 'iron_wall') ? 0.5 : 1.0;
            let guardianMult = 1.0;
            if (cmd && cmd.skillId === 'guardian_bastion') {
              const tId = this.grid[ally.row][ally.col].id;
              const inFort = tId === 'FOREST' || tId === 'CITY' || tId === 'MOUNTAIN';
              guardianMult = inFort ? 0.57 : 0.72;
            }
            const falloff = 1 - (d / (p.splashRadius + 0.3)) * 0.4;
            const mitigated = Math.max(3, (p.damage * falloff - stats.armor * 0.45) * (1 - stats.defenseBonus / 100) * ironWallMult * guardianMult);
            ally.hp -= mitigated;
            if (ally.hp <= 0) {
              this.handleAllyDestroyed(ally, '敵砲撃により大破！');
            } else if (ally.hp <= ally.maxHp * 0.30 && !ally.lowHpAutoPaused) {
              ally.lowHpAutoPaused = true;
              this.triggerAutoPause('lowHp', `${ally.def.shortName} の耐久が30%以下になりました！`);
            }
          }
        }
        // 同盟国NPC部隊にも敵範囲砲撃を適用
        for (const npc of (this.npcAllies || [])) {
          if (npc.hp <= 0) continue;
          const d = Math.hypot(npc.x - p.tx, npc.y - p.ty);
          if (d <= p.splashRadius) {
            const falloff = 1 - (d / (p.splashRadius + 0.3)) * 0.4;
            const npcDmg = Math.max(3, p.damage * falloff - (npc.armor || 10) * 0.45);
            npc.hp -= npcDmg;
            if (npc.hp <= 0) {
              npc.hp = 0;
              this.spawnExplosion(npc.x, npc.y, 0.9, '#ef4444');
              this.addLog('alert', `⚠ 同盟国軍【${npc.name}】が敵砲撃により壊滅…！`);
            }
          }
        }
        return;
      }

      const npcTarget = (this.npcAllies || []).find((n) => n.id === p.targetId && n.hp > 0);
      if (npcTarget) {
        const npcDmg = Math.max(2, p.damage - (npcTarget.armor || 10) * 0.45);
        npcTarget.hp -= npcDmg;
        this.spawnExplosion(npcTarget.x, npcTarget.y, 0.3, '#f87171');
        if (npcTarget.hp <= 0) {
          npcTarget.hp = 0;
          if (this.sfx) this.sfx.playExplosion(true);
          this.spawnExplosion(npcTarget.x, npcTarget.y, 0.9, '#ef4444');
          this.addLog('alert', `⚠ 同盟国軍【${npcTarget.name}】が敵の猛攻により壊滅…！`);
        }
        return;
      }

      const ally = this.allies.find((a) => a.id === p.targetId);
      if (ally && ally.hp > 0) {
        const cmd = this.commanders[ally.commanderId];
        const stats = this.getUnitStats(ally.def, cmd, ally.col, ally.row, ally.upgrades, ally.fieldRank);
        const dirBonus = p.startX !== undefined
          ? this.getDirectionalBonus(p.startX, p.startY, ally)
          : { dmgMult: 1.0, accMod: 0, critMod: 0, tag: '' };
        const matchup = p.sourceUnitId ? this.getTriangleMatchup(p.sourceUnitId, ally.def.id) : { dmgMult: 1.0, accMod: 0 };
        const skillEvade = ally.activeSkillTimer > 0
          ? (ally.activeSkillId === 'iron_wall' ? 20 : (ally.activeSkillId === 'rapid_march' ? 15 : 0))
          : 0;
        const enemyHit = Math.max(22, Math.min(95, 84 + matchup.accMod + dirBonus.accMod - stats.evasion - skillEvade));
        if (Math.random() * 100 > enemyHit) {
          if (this.sfx) this.sfx.playMiss();
          this.spawnFloatingText(ally.x, ally.y - 0.3, 'EVADE!', '#38bdf8');
          return;
        }
        const ironWallMult = (ally.activeSkillTimer > 0 && ally.activeSkillId === 'iron_wall') ? 0.5 : 1.0;
        // 老将軍「鉄壁の守護神」パッシブ：常時被ダメ-28%、防御地形(森林/市街地/山岳)でさらに-15%！
        let guardianMult = 1.0;
        if (cmd.skillId === 'guardian_bastion') {
          const tId = this.grid[ally.row][ally.col].id;
          const inFort = tId === 'FOREST' || tId === 'CITY' || tId === 'MOUNTAIN';
          guardianMult = inFort ? 0.57 : 0.72;
        }
        const mitigated = Math.max(2, (p.damage * matchup.dmgMult * dirBonus.dmgMult - stats.armor * 0.5) * (1 - stats.defenseBonus / 100) * ironWallMult * guardianMult);
        ally.hp -= mitigated;
        if (ally.hp <= 0) {
          if (this.sfx) this.sfx.playExplosion(true);
          this.handleAllyDestroyed(ally, '敵の攻撃により大破！');
        } else if (ally.hp <= ally.maxHp * 0.30 && !ally.lowHpAutoPaused) {
          ally.lowHpAutoPaused = true;
          this.triggerAutoPause('lowHp', `${ally.def.shortName} の耐久が30%以下になりました！`);
        }
      }
    }
  }


  applyDamageToEnemy(enemy, damage, commanderId) {
    enemy.hp -= damage;

    // 集結待機（STAGING / STAGING_APPROACH）中の敵が先制被弾したら、同グループの待機を即時解除して突撃移行！
    if (enemy.aiState === 'STAGING' || enemy.aiState === 'STAGING_APPROACH') {
      const grp = enemy.syncGroupId;
      for (const other of this.enemies) {
        if ((other.aiState === 'STAGING' || other.aiState === 'STAGING_APPROACH') && (!grp || other.syncGroupId === grp)) {
          other.aiState = 'ADVANCE';
          other.stagingTimer = 0;
        }
      }
      this.spawnFloatingText(enemy.x, enemy.y - 0.65, '集結破砕! 突撃開始', '#fbbf24');
    }

    // 完成型超兵器 Mk.II の多段階フェーズ移行ギミック（HP66%・HP33%）
    if (enemy.def.isFinalBoss && enemy.hp > 0) {
      if (!enemy.phase2Triggered && enemy.hp <= enemy.maxHp * 0.66) {
        enemy.phase2Triggered = true;
        if (this.sfx) this.sfx.playAlert();
        const extraAmbush = (this.difficultyConfig && this.difficultyConfig.ambushExtraCount) || 0;
        const baseAmbush = 4 + extraAmbush; // NORMAL:4 / HARD:6 / VERY_HARD:9
        this.bannerText = `🚨 リヴァイアサン Mk.II【フェーズ2】本陣南北へ敵大部隊(${baseAmbush}部隊)が奇襲降下＆超広域主砲爆撃！！`;
        this.bannerTimer = 9.0;
        this.addLog('alert', `🚨 警報！ 待ち伏せの裏をかき本陣すぐ近くへ敵奇襲部隊(${baseAmbush}部隊)が出現！ 同時に超広域主砲爆撃が迫る！`);
        for (let k = 0; k < baseAmbush; k++) {
          const isNorth = k % 2 === 0;
          const uType = k % 3 === 0 ? 'enemy_tank' : (k % 3 === 1 ? 'enemy_stealth' : 'enemy_ifv');
          this.spawnQueue.push({
            type: uType,
            flankIndex: isNorth ? 2 : 3, // 本陣北[3,2] / 本陣南[3,9]
            timer: 0.4 + k * 0.9,
          });
        }
        this.scheduleEnemyAirstrike({ delay: 1.2, warningTime: 6.5, radius: 2.7, damage: 135 });
      } else if (!enemy.phase3Triggered && enemy.hp <= enemy.maxHp * 0.33) {
        enemy.phase3Triggered = true;
        if (this.sfx) this.sfx.playAlert();
        enemy.def.speed = Number((enemy.def.speed * 1.25).toFixed(3));
        enemy.def.fireRate = Number((enemy.def.fireRate * 1.25).toFixed(2));
        this.bannerText = '🔥 リヴァイアサン Mk.II【最終フェーズ】全門斉射・決死進撃モード！ 最後の超広域主砲爆撃を回避せよ！';
        this.bannerTimer = 8.5;
        this.addLog('alert', '🔥 完成型超兵器が最終フェーズへ突入！ 速度＆連射力UP＋最終超広域主砲爆撃！');
        this.scheduleEnemyAirstrike({ delay: 1.0, warningTime: 6.5, radius: 2.9, damage: 145 });
      }
    }

    if (enemy.hp <= 0) {
      enemy.hp = 0;
      this.kills += 1;
      const fundsMult = 1 + ((this.hqUpgrades && this.hqUpgrades.fundsBonus) || 0) * 0.12;
      const earned = Math.round(enemy.def.rewardFunds * fundsMult);
      this.funds += earned;
      if (enemy.def.isBoss) {
        this.objectiveBonusScore += 2200;
        if (this.sfx) this.sfx.playExplosion(true);
        this.spawnExplosion(enemy.x, enemy.y, 2.4, '#f97316');
        this.spawnExplosion(enemy.x - 0.5, enemy.y - 0.3, 1.5, '#fbbf24');
        this.spawnExplosion(enemy.x + 0.5, enemy.y + 0.3, 1.5, '#ef4444');
        this.spawnFloatingText(enemy.x, enemy.y - 0.6, `超兵器撃破!! +${earned}CR`, '#fde047');
        this.addLog('levelup', `🎉 超兵器「${enemy.def.name}」を完全撃破！！ ボーナス +${earned} CR！`);
      } else if (enemy.def.isObjective) {
        this.objectiveBonusScore += 1000;
        if (this.sfx) this.sfx.playExplosion(true);
        this.spawnExplosion(enemy.x, enemy.y, 1.6, '#f97316');
        this.spawnFloatingText(enemy.x, enemy.y - 0.5, `目標破壊! +${earned}CR`, '#22c55e');
        this.addLog('success', `💥 重要目標【${enemy.def.name}】を破壊！ この拠点からの敵増援が停止しました！`);
      } else {
        this.spawnExplosion(enemy.x, enemy.y, 0.75, '#f97316');
        this.spawnFloatingText(enemy.x, enemy.y - 0.35, `+${earned}CR`, '#fbbf24');
      }
      if (commanderId) {
        this.gainCommanderExp(commanderId, enemy.def.rewardExp, enemy.x, enemy.y);
      }
    }
  }
};
