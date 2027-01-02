// 偵察グリッド（戦場の霧）・通信タイムラグ・設備展開・補給網・味方陸空軍行動（C4ISR.js）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.C4ISRMixin = class C4ISRMixin {
  // レーダー車・補給課の設備が展開済みで稼働中かどうか
  isEquipmentOperational(ally) {
    if (!ally.def.setupTime) return true;
    return ally.movePath.length === 0 && (ally.setupRemaining || 0) <= 0;
  }


  // 航空隊用の指揮官・階級・パッシブ2・装備アイテム統合補正を算出
  getAirCommanderBonuses(def, cmd, upgrades) {
    const upg = upgrades || { attack: 0, defense: 0, comm: 0 };
    const item = this.getCommanderItem(cmd.id);
    const rankInfo = this.getCommanderRankInfo(cmd.id);
    const extras = this.getCommanderExtras(cmd.id);
    const p2 = (extras && cmd.level >= 3) ? extras.passive2 : null;
    const lvBonus = (cmd.level - 1) * (cmd.growthMult !== undefined ? cmd.growthMult : 1.0);
    const isPreferred = cmd.preferredClasses.includes(def.id) ||
      (def.baseClass && cmd.preferredClasses.includes(def.baseClass));
    const upgAtk = 1 + (upg.attack || 0) * 0.10;
    const matchMult = isPreferred ? 1.15 : 1.0;
    const atkMult = (1 + cmd.attackBonus + (rankInfo.atkBonus || 0) + lvBonus * 0.06) * matchMult * upgAtk;
    const accuracy = 86 + (cmd.accBonus || 0) + lvBonus * 2 + (isPreferred ? 5 : 0) + (p2 && p2.accBonus ? p2.accBonus : 0) + (item && item.accBonus ? item.accBonus : 0);
    const critChance = 8 + lvBonus * 2 + (p2 && p2.critBonus ? p2.critBonus : 0) + (item && item.critBonus ? item.critBonus : 0);
    return { item, rankInfo, p2, lvBonus, isPreferred, atkMult, accuracy, critChance };
  }


  // 陸軍ユニットへ移動命令を送信（通信タイムラグ発生・第4引数で到着後の待機向き指定＆射界ホールド可）
  issueMoveOrder(unit, targetCol, targetRow, facingAngle = null) {
    if (!unit) return false;
    if (unit.col === targetCol && unit.row === targetRow) return false;

    // 他の味方が既にいるマスや移動予定先（送信待ち・移動中最終地点）と被らないかチェック
    const occupied = this.allies.some((u) => {
      if (u.id === unit.id) return false;
      if (u.col === targetCol && u.row === targetRow) return true;
      if (u.pendingOrder && u.pendingOrder.targetCol === targetCol && u.pendingOrder.targetRow === targetRow) return true;
      if (u.movePath && u.movePath.length > 0) {
        const last = u.movePath[u.movePath.length - 1];
        if (last.col === targetCol && last.row === targetRow) return true;
      }
      return false;
    });
    const npcOccupied = (this.npcAllies || []).some((n) => n.hp > 0 && n.col === targetCol && n.row === targetRow);
    if (occupied || npcOccupied) {
      this.addLog('warn', '移動先マスには他の味方・同盟ユニットが存在します。');
      return false;
    }

    const isInfantry = unit.def.category === 'infantry';
    const canCrossMtnVehicle = !isInfantry && Boolean(unit.def.canCrossMountain);
    const path = window.TacticalGame.Pathfinding.findPath(
      this.grid,
      unit.col,
      unit.row,
      targetCol,
      targetRow,
      isInfantry,
      canCrossMtnVehicle,
      unit.def.roughTerrainPenalty || 1.0
    );

    if (!path || path.length <= 1) {
      this.addLog('warn', `${unit.def.name}はその地点へ移動できません。`);
      return false;
    }

    const commander = this.commanders[unit.commanderId];
    const stats = this.getUnitStats(unit.def, commander, unit.col, unit.row, unit.upgrades, unit.fieldRank);

    // 本陣からの距離によってわずかに通信遅延が伸びる（緊急強行軍発動中はラグ0秒！）
    const hq = this.hqTiles[0] || { col: 0, row: 4 };
    const distFromHq = Math.hypot(unit.col - hq.col, unit.row - hq.row);
    const isRapid = unit.activeSkillTimer > 0 && unit.activeSkillId === 'rapid_march';
    const totalDelay = isRapid ? 0.05 : Number((stats.commDelay + distFromHq * 0.04).toFixed(2));

    unit.pendingOrder = {
      targetCol,
      targetRow,
      path: path.slice(1), // 最初のマスは現在地なので除外
      commRemaining: totalDelay,
      commTotal: totalDelay,
      facingAngle: (typeof facingAngle === 'number') ? facingAngle : null,
    };

    if (this.sfx) this.sfx.playCommTx();

    this.addLog(
      'info',
      `[${commander.callsign}] へ移動命令を送信中…（通信ラグ: ${totalDelay.toFixed(1)}秒）`
    );
    return true;
  }

  // Stage 4以降：未配備の空軍機体をコスト消費して航空基地へ配備する
  deployAirSlot(slotIndex) {
    const slot = this.airSlots[slotIndex];
    if (!slot || slot.state !== 'UNDEPLOYED') return false;
    const def = window.TacticalGame.AIR_UNITS[slot.unitId];
    const cost = def.deployCost || 25;
    if (this.usedCost + cost > Math.floor(this.availableCost)) {
      this.addLog('warn', `コスト不足：${def.name}の基地配備にはコスト ${cost} が必要です。`);
      return false;
    }
    this.usedCost += cost;
    slot.state = 'READY';
    const base = this.airbaseTiles[slot.index % this.airbaseTiles.length] || { col: 0, row: 0 };
    this.spawnFloatingText(base.col + 0.8, base.row + 0.4, `${def.shortName} 配備完了!`, '#f59e0b');
    this.addLog('success', `航空基地に ${def.name} を配備しました（コスト ${cost} 消費）。出撃指示が可能です！`);
    return true;
  }

  // 空軍スロットへ出撃指示を送信（航空基地から自動発進）
  issueAirStrike(slotIndex, targetCol, targetRow) {
    if (this.isNoFlyActive) {
      this.addLog('alert', '⛈ 暴風警報(NO-FLY)発令中のため、このウェーブ中は航空機が出撃できません！');
      return false;
    }
    const slot = this.airSlots[slotIndex];
    if (!slot || slot.state !== 'READY') {
      this.addLog('warn', 'その航空機は現在出撃準備中または作戦行動中です。');
      return false;
    }

    const def = window.TacticalGame.AIR_UNITS[slot.unitId];
    if (this.stage1Tutorial && this.stage1Tutorial.active) {
      this.stage1Tutorial.airIssued = true;
    }
    const cmd = this.commanders[slot.commanderId];
    const upg = slot.upgrades || { comm: 0 };
    const airB = this.getAirCommanderBonuses(def, cmd, upg);
    const hqCommBonus = (this.hqUpgrades && this.hqUpgrades.hqComm ? this.hqUpgrades.hqComm * 0.06 : 0);
    let commFactor = 1.0 - cmd.commSpeed - airB.lvBonus * 0.03 - (airB.rankInfo.commBonus || 0) - (upg.comm || 0) * 0.10 - hqCommBonus;
    if (airB.isPreferred) commFactor *= 0.80;
    if (cmd.skillId === 'air_superiority') commFactor *= 0.8;
    if (airB.item && airB.item.commDelayMult) commFactor *= airB.item.commDelayMult;
    const envCommMult = this.environment === 'NIGHT' ? 1.2 : (this.environment === 'STORM' ? 1.3 : 1.0);
    const totalDelay = Math.max(0.35, def.baseCommDelay * Math.max(0.20, commFactor) * envCommMult);

    slot.state = 'TRANSMITTING';
    slot.commTotal = totalDelay;
    slot.commRemaining = totalDelay;
    slot.pendingTarget = { col: targetCol, row: targetRow, x: targetCol + 0.5, y: targetRow + 0.5 };

    if (this.sfx) this.sfx.playCommTx();
    this.addLog(
      'info',
      `航空基地 [${cmd.callsign} / ${def.name}] へ出撃指令送信中（ラグ ${totalDelay.toFixed(1)}秒）`
    );
    return true;
  }


  // 偵察レベル（戦場の霧）グリッドの計算
  updateReconGrid(dt) {
    const targetGrid = Array.from({ length: this.rows }, () => Array(this.cols).fill(15));
    const ewScanGrid = Array.from({ length: this.rows }, () => Array(this.cols).fill(false));

    // 本陣・航空基地周辺は基礎偵察レベルが高い（本部近接防御Lvで本陣索敵半径さらに拡大）
    const hqReconExtra = ((this.hqUpgrades && this.hqUpgrades.hqDefense) || 0) * 0.45;
    for (const tile of [...this.hqTiles, ...this.airbaseTiles]) {
      const baseRad = this.hqTiles.includes(tile) ? (3.5 + hqReconExtra) : 3.5;
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const d = Math.hypot(c - tile.col, r - tile.row);
          if (d <= baseRad) {
            targetGrid[r][c] = Math.max(targetGrid[r][c], 90 - d * 13);
          }
        }
      }
    }

    // 味方陸軍ユニット＆同盟国NPC部隊による偵察レベル加算
    for (const npc of (this.npcAllies || [])) {
      if (npc.hp <= 0) continue;
      const rad = npc.reconRadius || 2.6;
      for (let r = Math.max(0, Math.floor(npc.y - rad - 1)); r <= Math.min(this.rows - 1, Math.ceil(npc.y + rad + 1)); r++) {
        for (let c = Math.max(0, Math.floor(npc.x - rad - 1)); c <= Math.min(this.cols - 1, Math.ceil(npc.x + rad + 1)); c++) {
          const d = Math.hypot(c + 0.5 - npc.x, r + 0.5 - npc.y);
          if (d <= rad) {
            const val = 72 * (1 - (d / (rad + 0.5)) * 0.5);
            if (val > targetGrid[r][c]) targetGrid[r][c] = val;
          }
        }
      }
    }
    for (const ally of this.allies) {
      const cmd = this.commanders[ally.commanderId];
      const stats = this.getUnitStats(ally.def, cmd, ally.col, ally.row, ally.upgrades, ally.fieldRank);
      // レーダー車が移動中・展開中の場合は広域レーダー停止（自身の周囲1.8マスのみ）
      // アクティブスキル「広域電子スキャン」発動中は周囲6.5マスを強制偵察100！
      const isEwScan = ally.activeSkillTimer > 0 && ally.activeSkillId === 'ew_scan';
      const operational = this.isEquipmentOperational(ally);
      const isRadarType = Boolean(ally.def.commRelayRadius);
      const rad = isEwScan ? 6.5 : ((isRadarType && !operational) ? 1.8 : stats.reconRadius);
      const pow = isEwScan ? 120 : ((isRadarType && !operational) ? 35 : stats.reconPower);
      const minR = Math.max(0, Math.floor(ally.y - rad - 1));
      const maxR = Math.min(this.rows - 1, Math.ceil(ally.y + rad + 1));
      const minC = Math.max(0, Math.floor(ally.x - rad - 1));
      const maxC = Math.min(this.cols - 1, Math.ceil(ally.x + rad + 1));

      for (let r = minR; r <= maxR; r++) {
        for (let c = minC; c <= maxC; c++) {
          const d = Math.hypot(c + 0.5 - ally.x, r + 0.5 - ally.y);
          if (d <= rad) {
            if (isEwScan) {
              ewScanGrid[r][c] = true;
            }
            const falloff = 1 - (d / (rad + 0.5)) * 0.55;
            const val = pow * falloff;
            if (val > targetGrid[r][c]) targetGrid[r][c] = val;
          }
        }
      }
    }

    // 飛行中の味方航空機（特に偵察機・UAV・AWACS）による広域偵察（ジャミング対抗のため早期100キャップ撤廃）
    for (const plane of this.activeAircraft) {
      const cmd = this.commanders[plane.commanderId];
      const upg = plane.upgrades || { attack: 0, defense: 0, recon: 0 };
      const reconSpecial = plane.def.targetType === 'recon' ? (upg.attack || 0) * 5 : 0;
      const bonus = cmd.reconBonus + (cmd.level - 1) * 2 + (upg.recon || 0) * 6 + reconSpecial;
      const rad = plane.def.reconRadius + (upg.recon || 0) * 0.25 + (upg.defense || 0) * 0.25;
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          const d = Math.hypot(c + 0.5 - plane.x, r + 0.5 - plane.y);
          if (d <= rad) {
            const val = (plane.def.reconPower + bonus) * (1 - (d / (rad + 0.8)) * 0.35);
            if (val > targetGrid[r][c]) targetGrid[r][c] = val;
          }
        }
      }
    }

    // 敵電子戦ジャマー車による周囲偵察レベルの妨害(-35) ＆ 案C：敵戦車スモーク展開による遮蔽(-28)
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue;
      if (enemy.def.jamRadius && !(this.hasRoute13BBonus && enemy.def.isFinalBoss)) {
        const rad = enemy.def.jamRadius;
        for (let r = 0; r < this.rows; r++) {
          for (let c = 0; c < this.cols; c++) {
            if (Math.hypot(c + 0.5 - enemy.x, r + 0.5 - enemy.y) <= rad) {
              targetGrid[r][c] -= 35;
            }
          }
        }
      }
      if (enemy.smokeTimer > 0) {
        const sRad = 2.2;
        for (let r = Math.max(0, Math.floor(enemy.y - sRad)); r <= Math.min(this.rows - 1, Math.ceil(enemy.y + sRad)); r++) {
          for (let c = Math.max(0, Math.floor(enemy.x - sRad)); c <= Math.min(this.cols - 1, Math.ceil(enemy.x + sRad)); c++) {
            if (Math.hypot(c + 0.5 - enemy.x, r + 0.5 - enemy.y) <= sRad) {
              targetGrid[r][c] -= 28;
            }
          }
        }
      }
    }

    // 地形の隠蔽性および夜間・暴風雨の視界ペナルティを差し引き、滑らかに reconGrid へ反映（広域電子スキャン範囲またはデバッグ神の視点ON時は強制100保証）
    const envReconPenalty = this.environment === 'NIGHT' ? 18 : (this.environment === 'STORM' ? 12 : 0);
    const blend = Math.min(1, dt * 4.5);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.debugGodView) {
          this.reconGrid[r][c] = 100;
          continue;
        }
        const terrain = this.grid[r][c];
        const finalTarget = ewScanGrid[r][c]
          ? 100
          : Math.max(5, Math.min(100, targetGrid[r][c] - terrain.concealment * 0.65 - envReconPenalty));
        this.reconGrid[r][c] += (finalTarget - this.reconGrid[r][c]) * blend;
      }
    }
  }

  // 味方陸軍の通信処理・移動・補給・戦闘更新
  updateAllies(dt) {
    for (const ally of this.allies) {
      const cmd = this.commanders[ally.commanderId];
      const stats = this.getUnitStats(ally.def, cmd, ally.col, ally.row, ally.upgrades, ally.fieldRank);

      if (ally.blitzBuffTimer > 0) ally.blitzBuffTimer = Math.max(0, ally.blitzBuffTimer - dt);
      if (ally.firedRevealTimer > 0) ally.firedRevealTimer = Math.max(0, ally.firedRevealTimer - dt);
      if (ally.skillCooldown > 0) ally.skillCooldown = Math.max(0, ally.skillCooldown - dt);
      if (ally.activeSkillTimer > 0) {
        ally.activeSkillTimer = Math.max(0, ally.activeSkillTimer - dt);
        if (ally.activeSkillTimer === 0) ally.activeSkillId = null;
      }

      // 1. 通信タイムラグの処理
      if (ally.pendingOrder) {
        ally.pendingOrder.commRemaining -= dt;
        if (ally.pendingOrder.commRemaining <= 0) {
          ally.movePath = ally.pendingOrder.path;
          ally.pendingFacingAngle = (typeof ally.pendingOrder.facingAngle === 'number') ? ally.pendingOrder.facingAngle : null;
          ally.pendingOrder = null;
          if (this.sfx) this.sfx.playCommRoger();
          this.spawnFloatingText(ally.x, ally.y - 0.45, '了解 (ROGER)', '#22c55e');
        }
      }

      // 2. 移動処理（地形の移動倍率＋緊急強行軍スキルを反映）
      if (ally.movePath.length > 0) {
        // 移動開始時はレーダー・補給設備を撤収状態にする
        if (stats.setupTime > 0) {
          ally.setupRemaining = stats.setupTime;
          ally.setupTotal = stats.setupTime;
        }
        const nextTile = ally.movePath[0];
        const tx = nextTile.col + 0.5;
        const ty = nextTile.row + 0.5;
        const dx = tx - ally.x;
        const dy = ty - ally.y;
        const dist = Math.hypot(dx, dy);
        const currTerrain = this.grid[ally.row][ally.col];
        const rapidMult = (ally.activeSkillTimer > 0 && ally.activeSkillId === 'rapid_march') ? 1.45 : 1.0;
        let terrainMoveMult;
        if (ally.def.category === 'infantry') {
          // 歩兵系は不整地でも鈍足化せず、鉄道・駅・道路の移動ボーナスを受ける
          if (currTerrain.id === 'RAIL') terrainMoveMult = 1.30;
          else if (currTerrain.id === 'STATION') terrainMoveMult = 1.15;
          else if (currTerrain.id === 'ROAD') terrainMoveMult = 1.12;
          else terrainMoveMult = 0.95;
        } else {
          // 車両・戦車・自走砲は不整地で減速（roughTerrainPenalty付きはさらに大幅減速）
          const roughPenalty = (ally.def.roughTerrainPenalty && currTerrain.moveMult < 0.9) ? ally.def.roughTerrainPenalty : 1.0;
          terrainMoveMult = Math.max(0.35, currTerrain.moveMult) * roughPenalty;
        }
        const step = stats.moveSpeed * terrainMoveMult * rapidMult * dt;

        ally.angle = Math.atan2(dy, dx);
        if (dist <= step) {
          ally.x = tx;
          ally.y = ty;
          ally.col = nextTile.col;
          ally.row = nextTile.row;
          ally.movePath.shift();
          // 移動完了時に電撃機動バフ発動／設備展開開始／指定向きへの射界ホールド適用
          if (ally.movePath.length === 0) {
            if (ally.pendingFacingAngle !== null && ally.pendingFacingAngle !== undefined) {
              ally.angle = ally.pendingFacingAngle;
              ally.holdFacing = true;
              ally.pendingFacingAngle = null;
            }
            if (cmd.skillId === 'blitzkrieg') {
              ally.blitzBuffTimer = 5.0;
              this.spawnFloatingText(ally.x, ally.y - 0.4, '電撃機動!', '#f59e0b');
            }
            if (stats.setupTime > 0) {
              this.spawnFloatingText(ally.x, ally.y - 0.4, '設備展開中…', '#f59e0b');
            }
          }
        } else {
          ally.x += (dx / dist) * step;
          ally.y += (dy / dist) * step;
          ally.col = Math.max(0, Math.min(this.cols - 1, Math.floor(ally.x)));
          ally.row = Math.max(0, Math.min(this.rows - 1, Math.floor(ally.y)));
        }
      } else if (ally.setupRemaining > 0) {
        // 停止中に設備を展開（レーダー・補給課）
        ally.setupRemaining = Math.max(0, ally.setupRemaining - dt);
        if (ally.setupRemaining === 0) {
          this.spawnFloatingText(ally.x, ally.y - 0.45, '展開完了!', '#22c55e');
        }
      }

      // 3. 補給課の自動修理＆弾薬補給（移動中・展開中は機能停止！）
      if (ally.def.supplyRadius) {
        if (!this.isEquipmentOperational(ally)) continue;
        const logisticsMult = (cmd.skillId === 'field_logistics' ? 1.4 : 1.0) * stats.supplyRateMult;
        let suppliedAny = false;
        for (const other of this.allies) {
          if (other.id === ally.id) continue;
          const dist = Math.hypot(other.x - ally.x, other.y - ally.y);
          if (dist <= stats.supplyRadius) {
            if (other.hp < other.maxHp) {
              other.hp = Math.min(other.maxHp, other.hp + ally.def.healPerSec * logisticsMult * dt);
              if (other.hp >= other.maxHp * 0.5) other.lowHpAutoPaused = false;
              suppliedAny = true;
            }
            if (other.maxAmmo > 0 && other.ammo < other.maxAmmo) {
              other.ammo = Math.min(other.maxAmmo, other.ammo + ally.def.ammoPerSec * logisticsMult * dt);
              if (other.ammo >= other.maxAmmo * 0.3) other.outOfAmmoAutoPaused = false;
              suppliedAny = true;
            }
          }
        }
        // 同盟国NPC部隊は装備規格が異なるため、味方補給車での修理効率は 25% に低下！
        for (const npc of (this.npcAllies || [])) {
          if (npc.hp <= 0 || npc.hp >= npc.maxHp) continue;
          const dist = Math.hypot(npc.x - ally.x, npc.y - ally.y);
          if (dist <= stats.supplyRadius) {
            npc.hp = Math.min(npc.maxHp, npc.hp + ally.def.healPerSec * logisticsMult * 0.25 * dt);
            suppliedAny = true;
          }
        }
        if (suppliedAny) {
          ally.supportExpTimer += dt;
          if (ally.supportExpTimer >= 2.0) {
            ally.supportExpTimer = 0;
            this.gainCommanderExp(ally.commanderId, 14, ally.x, ally.y);
          }
          continue;
        }
        // 汎用野戦支援班など通信中継も兼ねるユニットは、補給対象がない場合のみ索敵支援経験値ブロックへ進む
        if (!ally.def.commRelayRadius || ally.def.attack > 0) continue;
      }

      // 4. レーダー系（82式・JTPS-P18・C4ISR車・支援班）の索敵支援経験値（稼働中のみ）
      if (ally.def.commRelayRadius && ally.def.attack === 0) {
        if (!this.isEquipmentOperational(ally)) continue;
        const spottingEnemy = this.enemies.some(
          (e) => e.detectionState !== 'HIDDEN' && Math.hypot(e.x - ally.x, e.y - ally.y) <= stats.reconRadius
        );
        if (spottingEnemy) {
          ally.supportExpTimer += dt;
          if (ally.supportExpTimer >= 2.5) {
            ally.supportExpTimer = 0;
            this.gainCommanderExp(ally.commanderId, 12, ally.x, ally.y);
          }
        }
        continue;
      }

      // 5. 戦闘・射撃処理（FH70牽引砲など設営が必要な火砲は移動中・展開中は射撃不可！）
      if (ally.fireCooldown > 0) ally.fireCooldown -= dt;
      if (ally.def.setupTime && !this.isEquipmentOperational(ally)) {
        continue;
      }
      // 弾薬切れ時はごく緩やかに自己補充（補給課の重要性を際立たせる）＋オートポーズ通知
      if (ally.maxAmmo > 0 && ally.ammo < 1) {
        if (!ally.outOfAmmoAutoPaused) {
          ally.outOfAmmoAutoPaused = true;
          this.triggerAutoPause('outOfAmmo', `${ally.def.shortName} の弾薬が枯渇しました！補給車または本陣付近へ移動させてください。`);
        }
        ally.ammo += 0.25 * dt;
        continue;
      }

      if (ally.fireCooldown <= 0 && ally.def.attack > 0) {
        const target = this.findBestTargetForAlly(ally, stats);
        if (target) {
          this.fireAllyWeapon(ally, target, stats, cmd);
        }
      }
    }
  }


  // 空軍スロット＆飛行中の航空機の更新
  updateAirSupport(dt) {
    // 1. スロットの通信待ち＆クールダウン
    for (const slot of this.airSlots) {
      if (slot.state === 'TRANSMITTING') {
        slot.commRemaining -= dt;
        if (slot.commRemaining <= 0) {
          this.launchAircraft(slot);
        }
      } else if (slot.state === 'COOLDOWN') {
        slot.cooldownRemaining -= dt;
        if (slot.cooldownRemaining <= 0) {
          slot.cooldownRemaining = 0;
          slot.state = 'READY';
          const def = window.TacticalGame.AIR_UNITS[slot.unitId];
          this.addLog('success', `航空基地: ${def.name} の再出撃準備が完了しました。`);
        }
      }
    }

    // 2. 飛行中の航空機のオート行動（発進→目標上空で攻撃/偵察→帰投）
    for (let i = this.activeAircraft.length - 1; i >= 0; i--) {
      const plane = this.activeAircraft[i];
      const cmd = this.commanders[plane.commanderId];

      if (plane.phase === 'INBOUND') {
        const dx = plane.targetX - plane.x;
        const dy = plane.targetY - plane.y;
        const dist = Math.hypot(dx, dy);
        plane.angle = Math.atan2(dy, dx);
        const envSpeedMult = this.environment === 'STORM' ? 0.75 : 1.0;
        const step = plane.def.speed * envSpeedMult * dt;
        if (dist <= step) {
          plane.x = plane.targetX;
          plane.y = plane.targetY;
          plane.phase = 'ACTION';
          const upg = plane.upgrades || { attack: 0 };
          const reconLoiterBonus = plane.def.targetType === 'recon' ? (upg.attack || 0) * 1.5 : 0;
          plane.actionTimer = plane.def.loiterDuration + (cmd.skillId === 'wide_optics' ? 3.0 : 0) + reconLoiterBonus;
          plane.attackInterval = 0;
          if (plane.def.targetType === 'ground') {
            this.executeBomberStrike(plane, cmd);
          } else if (plane.def.targetType === 'recon') {
            this.spawnFloatingText(plane.x, plane.y - 0.5, '広域偵察開始!', '#38bdf8');
          }
        } else {
          plane.x += (dx / dist) * step;
          plane.y += (dy / dist) * step;
        }
      } else if (plane.phase === 'ACTION') {
        // 敵防空車両(E-SAM)が周囲4.2マス以内にいる場合、滞空時間が1.5倍速く消耗（対空妨害）
        const underEnemySam = this.enemies.some(
          (e) => e.hp > 0 && e.def.antiAirRadius && Math.hypot(e.x - plane.x, e.y - plane.y) <= e.def.antiAirRadius
        );
        plane.actionTimer -= dt * (underEnemySam ? 1.5 : 1.0);
        // 旋回演出
        plane.orbitAngle = (plane.orbitAngle || 0) + dt * 2.4;
        plane.x = plane.targetX + Math.cos(plane.orbitAngle) * 0.45;
        plane.y = plane.targetY + Math.sin(plane.orbitAngle) * 0.45;
        plane.angle = plane.orbitAngle + Math.PI / 2;

        // 戦闘機の自動迎撃
        if (plane.def.targetType === 'air') {
          plane.attackInterval -= dt;
          if (plane.attackInterval <= 0) {
            plane.attackInterval = 0.42;
            this.executeFighterAttack(plane, cmd);
          }
        }
        // 偵察機・UAVは滞空中に経験値を獲得
        if (plane.def.targetType === 'recon') {
          plane.expTick = (plane.expTick || 0) + dt;
          if (plane.expTick >= 2.5) {
            plane.expTick = 0;
            this.gainCommanderExp(plane.commanderId, 16, plane.x, plane.y);
          }
        }

        if (plane.actionTimer <= 0) {
          plane.phase = 'RTB'; // 航空基地へ帰投
        }
      } else if (plane.phase === 'RTB') {
        const dx = plane.baseX - plane.x;
        const dy = plane.baseY - plane.y;
        const dist = Math.hypot(dx, dy);
        plane.angle = Math.atan2(dy, dx);
        const step = plane.def.speed * 1.15 * dt;
        if (dist <= step) {
          const slot = this.airSlots[plane.slotIndex];
          const mobLv = (slot.upgrades && slot.upgrades.mobility) || 0;
          let envCdMult = this.environment === 'NIGHT' ? 1.35 : (this.environment === 'STORM' ? 1.60 : 1.0);
          if (cmd.skillId === 'all_weather' && envCdMult > 1.0) {
            envCdMult = 1.0 + (envCdMult - 1.0) * 0.5; // 全天候パイロット：悪天候ペナルティ半減
          }
          slot.state = 'COOLDOWN';
          slot.cooldownRemaining = Math.max(4, plane.def.cooldown * (1 - mobLv * 0.08) * envCdMult);
          slot.cooldownTotal = slot.cooldownRemaining;
          this.activeAircraft.splice(i, 1);
        } else {
          plane.x += (dx / dist) * step;
          plane.y += (dy / dist) * step;
        }
      }
    }
  }

  launchAircraft(slot) {
    const def = window.TacticalGame.AIR_UNITS[slot.unitId];
    const base = this.airbaseTiles[slot.index % this.airbaseTiles.length] || { col: 0, row: 0 };
    slot.state = 'ACTIVE';

    this.activeAircraft.push({
      id: this.nextEntityId++,
      slotIndex: slot.index,
      unitId: slot.unitId,
      def,
      commanderId: slot.commanderId,
      upgrades: slot.upgrades || { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 },
      baseX: base.col + 0.5,
      baseY: base.row + 0.5,
      x: base.col + 0.5,
      y: base.row + 0.5,
      targetX: slot.pendingTarget.x,
      targetY: slot.pendingTarget.y,
      angle: 0,
      phase: 'INBOUND',
      actionTimer: 0,
    });

    if (this.sfx) this.sfx.playAirLaunch();
    this.spawnFloatingText(base.col + 0.8, base.row + 0.3, `${def.shortName} 発進!`, '#f59e0b');
    this.addLog('success', `航空基地より ${def.name} がスクランブル発進！`);
  }

  executeFighterAttack(plane, cmd) {
    // 目標範囲内の捕捉済み敵航空機を最優先で狙う（未発見HIDDEN敵は攻撃不可、空軍defense改造で効果範囲+0.25/Lv）
    const rangeBoost = ((plane.upgrades && plane.upgrades.defense) || 0) * 0.25;
    const candidates = this.enemies.filter(
      (e) => e.hp > 0 && e.detectionState !== 'HIDDEN' && Math.hypot(e.x - plane.targetX, e.y - plane.targetY) <= plane.def.effectRadius + rangeBoost
    );
    if (candidates.length === 0) return;

    const airEnemies = candidates.filter((e) => e.def.domain === 'air');
    const target = airEnemies.length > 0 ? airEnemies[0] : candidates[0];
    const airB = this.getAirCommanderBonuses(plane.def, cmd, plane.upgrades);
    const airBonus = (target.def.domain === 'air' && cmd.skillId === 'air_superiority') ? 1.25 : 1.0;
    const reconMult = target.detectionState === 'PARTIAL' ? 0.78 : 1.0;
    const itemVsAir = (target.def.domain === 'air' && airB.item && airB.item.vsAirMult) ? airB.item.vsAirMult : 1.0;
    const baseAtk = (airB.item && airB.item.floorAttack) ? Math.max(plane.def.attack * airB.atkMult, airB.item.floorAttack) : (plane.def.attack * airB.atkMult);
    const dmg = baseAtk * airBonus * itemVsAir * reconMult * (target.def.domain === 'air' ? 1.15 : 0.45);
    const vsAirP2Acc = (target.def.domain === 'air' && airB.p2 && airB.p2.vsAirAccBonus) ? airB.p2.vsAirAccBonus : 0;
    const hitChance = Math.max(25, Math.min(98, airB.accuracy + vsAirP2Acc - (target.detectionState === 'PARTIAL' ? 20 : 0)));

    this.projectiles.push({
      fromTeam: 'ally',
      sourceCommanderId: plane.commanderId,
      x: plane.x,
      y: plane.y,
      tx: target.x,
      ty: target.y,
      targetId: target.id,
      speed: 18,
      damage: dmg,
      hitChance,
      critChance: airB.critChance,
      splashRadius: 0.4,
      color: '#38bdf8',
      isArtillery: false,
      canTargetAir: true,
    });
  }

  executeBomberStrike(plane, cmd) {
    const airB = this.getAirCommanderBonuses(plane.def, cmd, plane.upgrades);
    const rangeBoost = ((plane.upgrades && plane.upgrades.defense) || 0) * 0.25;
    const envRadiusMult = this.environment === 'STORM' ? 0.80 : 1.0;
    const radius = (plane.def.effectRadius + (cmd.skillId === 'carpet_bomb' ? 0.5 : 0) + rangeBoost) * envRadiusMult;
    const underEnemySam = this.enemies.some(
      (e) => e.hp > 0 && e.def.antiAirRadius && Math.hypot(e.x - plane.targetX, e.y - plane.targetY) <= e.def.antiAirRadius
    );
    const samMult = underEnemySam ? 0.65 : 1.0;
    const rawAtk = plane.def.attack * airB.atkMult;
    // 命中率が高い指揮官（黒田パッシブ2等）は精密着弾ボーナスを火力へ反映
    const precisionMult = 1 + Math.max(0, (airB.accuracy - 90) * 0.006);
    const baseDmg = ((airB.item && airB.item.floorAttack) ? Math.max(rawAtk, airB.item.floorAttack) : rawAtk) * samMult * precisionMult;

    if (this.sfx) this.sfx.playExplosion(true);
    this.spawnExplosion(plane.targetX, plane.targetY, radius, '#f97316');
    this.spawnFloatingText(plane.targetX, plane.targetY - 0.5, underEnemySam ? '爆撃着弾(SAM妨害!)' : '爆撃着弾!', '#f97316');

    for (const enemy of this.enemies) {
      if (enemy.hp <= 0 || enemy.def.domain !== 'ground') continue;
      const dist = Math.hypot(enemy.x - plane.targetX, enemy.y - plane.targetY);
      if (dist <= radius) {
        // 偵察レベルが低いと爆撃精度が落ちる
        const reconMult = enemy.detectionState === 'FULL' ? 1.0 : (enemy.detectionState === 'PARTIAL' ? 0.75 : 0.45);
        const isArmoredEnemy = Boolean(enemy.def && enemy.def.isArmored);
        let itemMult = 1.0;
        if (airB.item) {
          const bossM = (airB.item.vsBossMult && enemy.def.isBoss) ? airB.item.vsBossMult : 1.0;
          const armorM = (airB.item.vsArmorMult && isArmoredEnemy) ? airB.item.vsArmorMult : 1.0;
          itemMult = Math.max(bossM, armorM);
        }
        const isCrit = Math.random() * 100 < (airB.critChance || 8);
        const critMult = isCrit ? 1.45 : 1.0;
        const armorPen = cmd.skillId === 'carpet_bomb' ? 0.4 : 0.7;
        const dmg = Math.max(12, baseDmg * reconMult * itemMult * critMult - enemy.def.armor * armorPen);
        if (isCrit) {
          this.spawnFloatingText(enemy.x, enemy.y - 0.55, '精密CRIT!', '#fbbf24');
        }
        this.applyDamageToEnemy(enemy, dmg, plane.commanderId);
      }
    }
  }

};
