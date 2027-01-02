// ゲームエンジン中核オーケストレーター（ステージ初期化・部隊配備/撤退・エフェクト・勝敗判定）
// ※戦闘計算は Combat.js、索敵/通信/航空は C4ISR.js、ウェーブ/敵行動は EnemyAI.js へ責務分割
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.GameEngine = class GameEngine {
  constructor(stageData, campaignState, soundFx, carryOverState) {
    this.stage = stageData;
    this.campaignState = campaignState || null;
    this.sfx = soundFx || null;
    this.carryOverState = carryOverState || null;
    this.cols = stageData.cols;
    this.rows = stageData.rows;
    this.tileSize = stageData.tileSize;

    // 地形グリッド構築
    this.grid = [];
    this.hqTiles = [];
    this.airbaseTiles = [];
    this.spawnTiles = [];
    this.railTiles = [];
    this.stationTiles = [];
    this.reconGrid = [];

    for (let r = 0; r < this.rows; r++) {
      const rowTerrains = [];
      const rowRecon = [];
      for (let c = 0; c < this.cols; c++) {
        const ch = stageData.layout[r][c];
        const terrain = window.TacticalGame.TERRAIN_BY_CODE[ch] || window.TacticalGame.TERRAINS.PLAIN;
        rowTerrains.push(terrain);
        rowRecon.push(15);
        if (terrain.id === 'HQ') this.hqTiles.push({ col: c, row: r });
        if (terrain.id === 'AIRBASE') this.airbaseTiles.push({ col: c, row: r });
        if (terrain.id === 'SPAWN') this.spawnTiles.push({ col: c, row: r });
        if (terrain.id === 'RAIL') this.railTiles.push({ col: c, row: r });
        if (terrain.id === 'STATION') this.stationTiles.push({ col: c, row: r });
      }
      this.grid.push(rowTerrains);
      this.reconGrid.push(rowRecon);
    }

    // 指揮官インスタンス（キャンペーンの成長状態を引き継ぎ、戦闘中にさらに成長）
    this.commanders = {};
    const sourceCommanders = this.campaignState
      ? this.campaignState.data.commanders
      : window.TacticalGame.COMMANDERS;
    Object.values(sourceCommanders).forEach((cmd) => {
      this.commanders[cmd.id] = { ...cmd };
    });

    // 出撃編成（キャンペーンの所有兵器・改造・乗り換え指揮官を反映）
    if (this.campaignState) {
      this.armyRoster = this.campaignState.getActiveArmyWeapons().map((w) => ({
        instanceId: w.instanceId,
        unitId: w.unitId,
        commanderId: w.assignedCommanderId,
        upgrades: { ...w.upgrades },
      }));
      this.airSlots = this.campaignState.getActiveAirWeapons().map((w, idx) => ({
        index: idx,
        instanceId: w.instanceId,
        unitId: w.unitId,
        commanderId: w.assignedCommanderId,
        upgrades: { ...w.upgrades },
        state: stageData.progressiveCost ? 'UNDEPLOYED' : 'READY', // UNDEPLOYED, READY, TRANSMITTING, ACTIVE, COOLDOWN
        commRemaining: 0,
        commTotal: 0,
        cooldownRemaining: 0,
        pendingTarget: null,
      }));
    } else {
      this.armyRoster = window.TacticalGame.DEFAULT_ARMY_ROSTER.map((r, i) => ({
        instanceId: `def_army_${i}`,
        unitId: r.unitId,
        commanderId: r.commanderId,
        upgrades: { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 },
      }));
      this.airSlots = window.TacticalGame.DEFAULT_AIR_ROSTER.map((r, idx) => ({
        index: idx,
        instanceId: `def_air_${idx}`,
        unitId: r.unitId,
        commanderId: r.commanderId,
        upgrades: { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 },
        state: stageData.progressiveCost ? 'UNDEPLOYED' : 'READY',
        commRemaining: 0,
        commTotal: 0,
        cooldownRemaining: 0,
        pendingTarget: null,
      }));
    }

    // EX章ではクラウス准将は青島再建／対抗演習司令官のため自軍編成から除外
    if (stageData.exBanKraus) {
      this.armyRoster = this.armyRoster.filter((r) => r.commanderId !== 'cmd_kraus');
      this.airSlots = this.airSlots.filter((s) => s.commanderId !== 'cmd_kraus');
    }

    // 本部機能強化（HQ Upgrades）の取得
    this.hqUpgrades = (this.campaignState && this.campaignState.data.hqUpgrades)
      ? { ...this.campaignState.data.hqUpgrades }
      : { maxCost: 0, initialCost: 0, hqDefense: 0, hqComm: 0, hqHp: 0, fundsBonus: 0 };
    this.hqDefenseCooldown = 0;

    // ゲーム状態（本部機能強化・段階コスト・天候を反映）
    this.hqMaxHp = stageData.hqMaxHp + (this.hqUpgrades.hqHp || 0) * 25;
    this.hqHp = this.hqMaxHp;
    this.maxCost = stageData.maxCost + (this.hqUpgrades.maxCost || 0) * 20;
    this.progressiveCost = Boolean(stageData.progressiveCost);
    this.availableCost = this.progressiveCost
      ? Math.min(this.maxCost, (stageData.initialCost || 22) + (this.hqUpgrades.initialCost || 0) * 3)
      : this.maxCost;
    this.costRegenPerSec = stageData.costRegenPerSec || 4.6;
    this.environment = stageData.environment || 'CLEAR'; // CLEAR | NIGHT | STORM
    this.isNoFlyActive = false;          // 暴風雨の特定ウェーブで航空機出撃不可
    this.revealedFlankIndices = new Set(); // 増援が出現する瞬間まで非表示
    this.usedCost = 0;
    this.funds = 0;
    this.kills = 0;
    this.allyLosses = 0;
    this.objectiveBonusScore = 0;
    this.battleExpGained = {}; // この戦闘で各指揮官が稼いだEXP（MVP選出用）
    this.elapsedTime = 0;

    this.missionStarted = false; // スタートボタンを押すまで待機
    this.paused = false;
    this.speedMultiplier = 1;
    this.showReconNumbers = false;
    this.gameOver = false;
    this.victory = false;

    // エンティティ
    this.nextEntityId = 1;
    this.allies = [];
    this.rosterCooldowns = {};      // 撤退後の再出撃クールダウン(秒)
    this.savedSkillCooldowns = {};  // 撤退してもリセットされないスキルCD
    // 同盟国NPC部隊（Stage 12固定配置 ＋ Stage 14ではStage 12の生存数に応じて援軍参戦！）
    let initialNpcs = stageData.alliedNpcUnits || [];
    if (stageData.alliedReinforcementPool && stageData.alliedReinforcementPool.length > 0) {
      const survCount = this.campaignState
        ? (this.campaignState.data.gameMode === 'campaign' ? (this.campaignState.data.alliedSurvivors || 0) : 3)
        : 3;
      initialNpcs = stageData.alliedReinforcementPool.slice(0, Math.min(survCount, stageData.alliedReinforcementPool.length));
    }
    this.npcAllies = initialNpcs.map((npc) => ({
      ...npc,
      id: this.nextEntityId++,
      x: npc.col + 0.5,
      y: npc.row + 0.5,
      fireCooldown: 0,
      angle: 0,
      isNpcAlly: true,
    }));
    // 分岐②（13A / 13B）の最終決戦伏線恩恵
    const clearedIds = (this.campaignState && this.campaignState.data.clearedStageIds) || [];
    this.hasRoute13ABonus = Boolean((stageData.isFinalPart1 || stageData.isFinalBossStage) && clearedIds.includes('stage_13a'));
    this.hasRoute13BBonus = Boolean((stageData.isFinalPart1 || stageData.isFinalBossStage) && clearedIds.includes('stage_13b'));
    this.enemies = [];
    this.activeAircraft = [];
    this.enemyAirstrikes = []; // 敵の航空爆撃予告（散開強制イベント）
    this.projectiles = [];
    this.effects = [];
    this.screenShake = 0;
    this.logs = [];

    // ウェーブ制御
    this.currentWaveIndex = -1;
    this.wavePrepTimer = 6.0; // 初回準備時間
    this.spawnQueue = [];
    this.allWavesStarted = false;

    // 救出対象エンティティ（イベント出現 → 合流 → 低速護衛移動 → 本陣到達で救出完了！）
    this.rescueTargets = (stageData.rescueTargets || []).map((rt) => ({
      ...rt,
      x: rt.col + 0.5,
      y: rt.row + 0.5,
      hp: rt.maxHp,
      progress: 0,
      requiredTime: 2.5,
      path: [],
      status: rt.appearWave ? 'HIDDEN' : 'WAITING', // HIDDEN | WAITING | ESCORTING | RESCUED | LOST
    }));

    // 難易度設定（NORMAL / HARD / VERY_HARD）
    this.difficultyConfig = this.campaignState
      ? this.campaignState.getDifficultyConfig()
      : window.TacticalGame.DIFFICULTIES.NORMAL;

    // V2.0 Phase 3: 緊急決裁による次戦1回限定モディファイアの適用
    this.pendingAmmoRatio = 1.0;
    if (this.campaignState && this.campaignState.data && this.campaignState.data.pendingStageMods) {
      const pm = this.campaignState.data.pendingStageMods;
      if (pm.initialCostDelta) {
        this.availableCost = Math.max(10, Math.min(this.maxCost + 15, this.availableCost + pm.initialCostDelta));
      }
      if (pm.npcHpMult && this.npcAllies && this.npcAllies.length > 0) {
        this.npcAllies.forEach((npc) => {
          npc.maxHp = Math.round(npc.maxHp * pm.npcHpMult);
          npc.hp = Math.round(npc.hp * pm.npcHpMult);
        });
      }
      if (pm.ammoRatio) this.pendingAmmoRatio = pm.ammoRatio;
    }

    // 危機時オートポーズ設定（Storage.js で永続化）
    this.autoPauseSettings = (window.TacticalGame.Storage && window.TacticalGame.Storage.loadAutoPauseSettings)
      ? window.TacticalGame.Storage.loadAutoPauseSettings()
      : { airstrike: true, lowHp: true, outOfAmmo: true };

    // 破壊目標施設（Stage 8の敵司令塔・弾薬集積所）を初期配置
    if (stageData.destroyTargets && stageData.destroyTargets.length > 0) {
      const baseDef = window.TacticalGame.ENEMY_UNITS.enemy_target;
      const hpMult = this.difficultyConfig.enemyHpMult || 1.0;
      const atkMult = this.difficultyConfig.enemyAtkMult || 1.0;
      stageData.destroyTargets.forEach((dt) => {
        const scaledHp = Math.round(dt.maxHp * hpMult);
        this.enemies.push({
          id: this.nextEntityId++,
          typeId: 'enemy_target',
          def: { ...baseDef, name: dt.name, symbol: dt.symbol, maxHp: scaledHp, attack: Math.round((baseDef.attack || 0) * atkMult) },
          x: dt.col + 0.5,
          y: dt.row + 0.5,
          col: dt.col,
          row: dt.row,
          hp: scaledHp,
          maxHp: scaledHp,
          fireCooldown: 0,
          engagedTimer: 0,
          spawnTimer: dt.spawnInterval || 18,
          spawnInterval: dt.spawnInterval || 18,
          spawnType: dt.spawnType || 'enemy_ifv',
          hiddenUntilWave: dt.hiddenUntilWave || 0,
          path: [],
          angle: Math.PI,
          detectionState: dt.hiddenUntilWave ? 'HIDDEN' : 'FULL',
          effectiveRecon: dt.hiddenUntilWave ? 0 : 100,
        });
      });
    }

    // 緊急通信バナー表示用
    this.bannerText = '';
    this.bannerTimer = 0;

    // Stage 1 初回向け：開始直後の布陣＆移動操作チュートリアルガイド
    const isStage1FirstRun = this.stage.id === 'stage_01' &&
      !(this.campaignState && this.campaignState.data &&
        Array.isArray(this.campaignState.data.clearedStageIds) &&
        this.campaignState.data.clearedStageIds.includes('stage_01'));
    this.stage1Tutorial = {
      active: isStage1FirstRun,
      dismissed: false,
      airIssued: false,
      completedAt: null,
      sptTargets: [{ col: 1, row: 4 }, { col: 1, row: 5 }],
      grdTargets: [{ col: 2, row: 3 }, { col: 2, row: 5 }, { col: 2, row: 6 }],
    };

    // 初期偵察計算
    this.updateReconGrid(1.0);
    // 最終決戦 前半(Stage 14) → 後半(Stage 15) 連続突入時の引き継ぎ適用！
    if (this.carryOverState) {
      this.hqHp = Math.max(15, Math.min(this.hqMaxHp, this.carryOverState.hqHp));
      // 引き継ぎ座標が Stage 15 で通行不可（山岳・河川等）になった場合は最寄りの安全な空きマスへ自動退避
      const findSafeTile = (unitDef, col, row) => {
        const isInf = unitDef.category === 'infantry' || Boolean(unitDef.canCrossMountain);
        const canPlace = (c, r) => {
          if (c < 0 || c >= this.cols || r < 0 || r >= this.rows) return false;
          const t = this.grid[r][c];
          if (!t || t.id === 'HQ' || t.id === 'AIRBASE' || t.id === 'SPAWN') return false;
          if (!(isInf ? t.passableInfantry : t.passableVehicle)) return false;
          if (this.allies.some((a) => a.col === c && a.row === r)) return false;
          return true;
        };
        if (canPlace(col, row)) return { col, row };
        for (let rad = 1; rad <= 5; rad++) {
          for (let dr = -rad; dr <= rad; dr++) {
            for (let dc = -rad; dc <= rad; dc++) {
              if (Math.abs(dr) !== rad && Math.abs(dc) !== rad) continue;
              if (canPlace(col + dc, row + dr)) return { col: col + dc, row: row + dr };
            }
          }
        }
        return { col: Math.max(1, Math.min(this.cols - 2, col)), row: Math.max(1, Math.min(this.rows - 2, row)) };
      };
      (this.carryOverState.allies || []).forEach((prev) => {
        const rosterIdx = this.armyRoster.findIndex((r) => r.instanceId === prev.rosterInstanceId);
        if (rosterIdx === -1) return;
        const entry = this.armyRoster[rosterIdx];
        const unitDef = window.TacticalGame.ARMY_UNITS[entry.unitId];
        const cmd = this.commanders[entry.commanderId];
        if (!unitDef || !cmd) return;
        const safePos = findSafeTile(unitDef, prev.col, prev.row);
        const upgrades = entry.upgrades || { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 };
        const st = this.getUnitStats(unitDef, cmd, safePos.col, safePos.row, upgrades, prev.fieldRank || 0);
        const effCost = this.getEffectiveDeployCost(unitDef, cmd.id);
        const invCost = prev.investedCost !== undefined ? prev.investedCost : effCost;
        this.allies.push({
          id: this.nextEntityId++,
          rosterInstanceId: entry.instanceId,
          unitId: unitDef.id,
          def: unitDef,
          commanderId: cmd.id,
          upgrades,
          fieldRank: prev.fieldRank || 0,
          baseDeployCost: effCost,
          investedCost: invCost,
          col: safePos.col,
          row: safePos.row,
          x: safePos.col + 0.5,
          y: safePos.row + 0.5,
          hp: Math.max(10, Math.min(st.maxHp, prev.hp)),
          maxHp: st.maxHp,
          ammo: st.maxAmmo > 0 ? Math.max(0, Math.min(st.maxAmmo, prev.ammo)) : 0,
          maxAmmo: st.maxAmmo,
          fireCooldown: 0,
          angle: 0,
          pendingOrder: null,
          movePath: [],
          setupRemaining: 0,
          setupTotal: 0,
          skillCooldown: 0,
          activeSkillId: null,
          activeSkillTimer: 0,
          blitzBuffTimer: 0,
          supportExpTimer: 0,
        });
        this.usedCost += invCost;
      });
      // 前半で既に基地配備していた空軍スロットもそのまま READY 状態で引き継ぐ
      const deployedAirIds = this.carryOverState.deployedAirIds || [];
      if (deployedAirIds.length > 0 && this.airSlots) {
        this.airSlots.forEach((slot) => {
          if (slot.state === 'UNDEPLOYED' && deployedAirIds.includes(slot.instanceId)) {
            slot.state = 'READY';
          }
        });
      }
      this.availableCost = Math.min(this.maxCost, Math.max(this.availableCost, this.usedCost + 30));
      this.updateReconGrid(1.0);
      this.addLog('levelup', `🔥 最終決戦・後半戦へ連続突入！ 前半の残存本陣耐久(${Math.ceil(this.hqHp)})と生存部隊(${this.allies.length}部隊)を引き継ぎました！`);
    }
    if (this.hasRoute13ABonus) {
      this.addLog('success', '✈️ 【13A 制空権奪取の恩恵】敵の航空爆撃威力が 40% 弱体化しています！');
    }
    if (this.hasRoute13BBonus) {
      this.addLog('success', '📡 【13B 電子戦破壊の恩恵】敵ジャマー車の妨害が無力化されています！');
    }
    if (this.stage.deployMaxCol !== null && this.stage.deployMaxCol !== undefined) {
      this.addLog('warn', `作戦開始。本ステージは左端〜列${this.stage.deployMaxCol}（青枠内）のみ初期展開可能です。配置後、移動命令で前線へ進出してください。`);
    } else {
      this.addLog('info', '作戦開始。戦術ポーズ(Space)を活用して初期部隊を展開してください。');
    }
  }

  // ログ追加
  addLog(type, text) {
    const min = String(Math.floor(this.elapsedTime / 60)).padStart(2, '0');
    const sec = String(Math.floor(this.elapsedTime % 60)).padStart(2, '0');
    this.logs.unshift({ time: `${min}:${sec}`, type, text });
    if (this.logs.length > 60) this.logs.pop();
    if (this.onLogUpdate) this.onLogUpdate();
  }

  // 指揮官が装備している戦術アイテム定義を取得
  getCommanderItem(commanderId) {
    if (!this.campaignState) return null;
    const eq = this.campaignState.getCommanderEquippedItem(commanderId);
    return eq ? eq.def : null;
  }

  // 指揮官の階級定義（指揮官コスト・増強上限回数・階級統率ボーナス・オーラ）を取得
  getCommanderRankInfo(commanderId) {
    const cmd = this.commanders[commanderId];
    const rankId = (cmd && cmd.rank) || 'captain';
    return window.TacticalGame.RANK_DEFS[rankId] || window.TacticalGame.RANK_DEFS.captain;
  }

  // ユニットの現在の編成規模呼称を取得（少尉は小隊、尉官以上は中隊→増強中隊→大隊）
  getUnitEchelonName(unit) {
    const rankInfo = this.getCommanderRankInfo(unit.commanderId);
    if (unit.fieldRank === 0) return rankInfo.baseEchelon || '中隊';
    return window.TacticalGame.ECHELON_NAMES[unit.fieldRank] || '増強中隊';
  }

  // 装備アイテム＆指揮官階級コスト込みの実効出撃コスト
  getEffectiveDeployCost(unitDef, commanderId) {
    const item = this.getCommanderItem(commanderId);
    const mod = item && item.costMod ? item.costMod : 0;
    const rankCost = this.getCommanderRankInfo(commanderId).cost || 0;
    return Math.max(5, unitDef.cost + rankCost + mod);
  }

  // 指定の編成スロット(兵器×指揮官)が既にマップ上に展開中か
  isRosterDeployed(rosterInstanceId) {
    return this.allies.some((a) => a.rosterInstanceId === rosterInstanceId);
  }

  // ステージ固有の出撃制限（例：Stage 11Aの重量兵器出撃不可。allowUnitIdsは例外許可）
  isUnitBanned(unitDef) {
    if (!unitDef || !this.stage.bannedUnitClasses || this.stage.bannedUnitClasses.length === 0) return false;
    if (this.stage.allowUnitIds && this.stage.allowUnitIds.includes(unitDef.id)) return false;
    return this.stage.bannedUnitClasses.includes(unitDef.id) ||
      (unitDef.baseClass && this.stage.bannedUnitClasses.includes(unitDef.baseClass));
  }

  // 現地増強(中隊→増強中隊→大隊)の必要追加コスト（指揮官の階級上限を参照）
  getFieldUpgradeCost(unit) {
    if (!unit) return null;
    const rankInfo = this.getCommanderRankInfo(unit.commanderId);
    if (unit.fieldRank >= rankInfo.maxFieldRank) return null;
    const mult = unit.fieldRank === 0 ? 0.5 : 0.7;
    return Math.max(5, Math.round(unit.baseDeployCost * mult));
  }

  // 戦闘中の現地増強（中隊→増強中隊→大隊へ規模拡大）
  upgradeUnitInField(unit) {
    if (!unit) return false;
    const rankInfo = this.getCommanderRankInfo(unit.commanderId);
    if (unit.fieldRank >= rankInfo.maxFieldRank) return false;
    const cost = this.getFieldUpgradeCost(unit);
    if (this.usedCost + cost > Math.floor(this.availableCost)) {
      this.addLog('warn', `コスト不足：増強にはコスト ${cost} が必要です。`);
      return false;
    }
    const cmd = this.commanders[unit.commanderId];
    const oldStats = this.getUnitStats(unit.def, cmd, unit.col, unit.row, unit.upgrades, unit.fieldRank);
    unit.fieldRank += 1;
    this.usedCost += cost;
    unit.investedCost += cost;
    const newStats = this.getUnitStats(unit.def, cmd, unit.col, unit.row, unit.upgrades, unit.fieldRank);

    // HP・弾薬の増加分を即座に反映＆補充
    const hpGain = Math.max(0, newStats.maxHp - oldStats.maxHp);
    unit.maxHp = newStats.maxHp;
    unit.hp = Math.min(unit.maxHp, unit.hp + hpGain + Math.round(newStats.maxHp * 0.15));
    if (unit.maxAmmo > 0) {
      const ammoGain = Math.max(0, newStats.maxAmmo - unit.maxAmmo);
      unit.maxAmmo = newStats.maxAmmo;
      unit.ammo = Math.min(unit.maxAmmo, unit.ammo + ammoGain + Math.round(unit.maxAmmo * 0.25));
    }

    const echelon = window.TacticalGame.ECHELON_NAMES[unit.fieldRank] || '増強';
    const stars = '★'.repeat(unit.fieldRank);
    this.spawnFloatingText(unit.x, unit.y - 0.5, `${echelon} ${stars}!`, '#fbbf24');
    this.addLog('success', `${unit.def.name}（${cmd.name}）が【${echelon} ${stars}】へ規模拡大！（追加コスト ${cost}）`);
    return true;
  }


  // 陸軍ユニットを配置可能かチェック（rosterEntry対応：同一編成の重複展開を禁止）
  canDeployArmy(unitId, col, row, rosterEntry) {
    if (col < 0 || col >= this.cols || row < 0 || row >= this.rows) return { ok: false, reason: 'マップ外です' };
    const unitDef = window.TacticalGame.ARMY_UNITS[unitId];
    if (!unitDef) return { ok: false, reason: '不明な兵科' };

    if (rosterEntry && this.isRosterDeployed(rosterEntry.instanceId)) {
      return { ok: false, reason: 'この部隊（指揮官）は既に戦場へ展開中です' };
    }
    if (rosterEntry && this.rosterCooldowns[rosterEntry.instanceId] > 0) {
      return { ok: false, reason: `再編成中（あと ${Math.ceil(this.rosterCooldowns[rosterEntry.instanceId])} 秒）` };
    }

    if (this.stage.deployZones && Array.isArray(this.stage.deployZones) && this.stage.deployZones.length > 0) {
      const inZone = this.stage.deployZones.some((z) => (
        col >= z.minCol && col <= z.maxCol && row >= z.minRow && row <= z.maxRow
      ));
      if (!inZone) {
        return { ok: false, reason: '指定防衛ゾーン（水色枠内）に配置してください' };
      }
    } else if (this.stage.deployMaxCol !== null && this.stage.deployMaxCol !== undefined && col > this.stage.deployMaxCol) {
      return { ok: false, reason: `展開エリア外です（左端〜列${this.stage.deployMaxCol}の青枠内に配置してください）` };
    }

    const effCost = rosterEntry
      ? this.getEffectiveDeployCost(unitDef, rosterEntry.commanderId)
      : unitDef.cost;
    if (this.usedCost + effCost > Math.floor(this.availableCost)) {
      return {
        ok: false,
        reason: this.progressiveCost
          ? `利用可能コスト(${Math.floor(this.availableCost)})が不足しています（必要:${effCost}）`
          : `出撃コスト上限(${this.maxCost})を超過します`,
      };
    }

    const terrain = this.grid[row][col];
    if (!terrain.deployable) {
      return { ok: false, reason: `${terrain.name}には配置できません` };
    }

    const canPassMtn = unitDef.category === 'infantry' || Boolean(unitDef.canCrossMountain);
    if (canPassMtn ? !terrain.passableInfantry : !terrain.passableVehicle) {
      return { ok: false, reason: `${unitDef.name}は${terrain.name}に侵入できません` };
    }

    // 既に他の味方ユニット・同盟国NPCがいるマスは不可
    const occupied = this.allies.some((u) => u.col === col && u.row === row) ||
      this.npcAllies.some((n) => n.hp > 0 && n.col === col && n.row === row);
    if (occupied) {
      return { ok: false, reason: '他の味方ユニットが配置済みです' };
    }

    return { ok: true };
  }

  // 陸軍ユニットをマップに配置
  deployArmy(rosterIndex, col, row) {
    const entry = this.armyRoster[rosterIndex];
    if (!entry) return null;
    const check = this.canDeployArmy(entry.unitId, col, row, entry);
    if (!check.ok) {
      this.addLog('warn', `配置不可: ${check.reason}`);
      return null;
    }

    const unitDef = window.TacticalGame.ARMY_UNITS[entry.unitId];
    const commander = this.commanders[entry.commanderId];
    const upgrades = entry.upgrades || { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 };
    const effCost = this.getEffectiveDeployCost(unitDef, commander.id);
    const initStats = this.getUnitStats(unitDef, commander, col, row, upgrades, 0);

    const unit = {
      id: this.nextEntityId++,
      rosterInstanceId: entry.instanceId,
      unitId: unitDef.id,
      def: unitDef,
      commanderId: commander.id,
      upgrades,
      fieldRank: 0,           // 戦闘中の現地増強ランク(0〜2)
      baseDeployCost: effCost,
      investedCost: effCost,  // 撤退・大破時に返還される合計投資コスト
      col,
      row,
      x: col + 0.5,
      y: row + 0.5,
      hp: initStats.maxHp,
      maxHp: initStats.maxHp,
      ammo: initStats.maxAmmo > 0 ? Math.max(1, Math.round(initStats.maxAmmo * (this.pendingAmmoRatio || 1.0))) : 0,
      maxAmmo: initStats.maxAmmo,
      fireCooldown: 0,
      angle: 0,
      // 移動＆通信タイムラグ＆設備展開関連
      pendingOrder: null,   // { targetCol, targetRow, path, commRemaining, commTotal }
      movePath: [],         // 現在移動中の経路
      setupRemaining: initStats.setupTime, // レーダー・補給課の展開ラグ(秒)
      setupTotal: initStats.setupTime,
      skillCooldown: this.savedSkillCooldowns[entry.instanceId] || 0, // 撤退してもスキルCDは維持
      activeSkillId: null,    // 発動中スキルID
      activeSkillTimer: 0,    // 発動中スキル残り時間
      blitzBuffTimer: 0,    // 電撃機動バフタイマー
      supportExpTimer: 0,   // レーダー/補給の経験値計測用
      // V2.0 Phase 2 戦術QoL状態
      holdFacing: false,
      pendingFacingAngle: null,
      targetPriority: 'STANDARD', // 'STANDARD' | 'HEAVY' | 'SUPPORT' | 'LOW_HP'
      lowHpAutoPaused: false,
      outOfAmmoAutoPaused: false,
    };

    this.allies.push(unit);
    this.usedCost += effCost;
    this.updateReconGrid(1.0);
    this.spawnFloatingText(unit.x, unit.y - 0.4, `${unitDef.shortName}展開`, '#38bdf8');
    this.addLog('info', `${unitDef.name}（指揮：${commander.name} / コスト${effCost}）を [${col},${row}] に展開。`);
    return unit;
  }


  // 味方陸軍ユニットを撤退（コスト返還＋再編成クールダウン25秒＆スキルCD維持）
  retreatArmy(unitId) {
    const idx = this.allies.findIndex((u) => u.id === unitId);
    if (idx === -1) return false;
    const unit = this.allies[idx];
    const refund = unit.investedCost !== undefined ? unit.investedCost : unit.def.cost;
    this.usedCost = Math.max(0, this.usedCost - refund);
    if (unit.rosterInstanceId) {
      this.rosterCooldowns[unit.rosterInstanceId] = 25;
      this.savedSkillCooldowns[unit.rosterInstanceId] = Math.max(
        this.savedSkillCooldowns[unit.rosterInstanceId] || 0,
        unit.skillCooldown || 0
      );
    }
    this.allies.splice(idx, 1);
    this.addLog('info', `${unit.def.name}を撤退させました（コスト +${refund} 回復 / 再出撃まで25秒）。`);
    return true;
  }


  // フローティングテキスト演出
  spawnFloatingText(x, y, text, color) {
    this.effects.push({
      type: 'text',
      x,
      y,
      text,
      color,
      life: 1.25,
      maxLife: 1.25,
    });
  }

  // 画面シェイクを発生させる（ボス撃破・空爆着弾などの衝撃演出）
  triggerScreenShake(intensity) {
    this.screenShake = Math.max(this.screenShake || 0, Math.min(12, intensity || 0));
  }

  // 爆発エフェクト（衝撃波＋飛び散る火花パーティクル＋爆煙＋大爆発シェイク）
  spawnExplosion(x, y, radius, color) {
    this.effects.push({
      type: 'explosion',
      x,
      y,
      radius,
      color,
      life: 0.45,
      maxLife: 0.45,
    });
    const sparkCount = this.effects.length < 180 ? Math.min(10, Math.max(3, Math.round(radius * 5))) : 0;
    for (let i = 0; i < sparkCount; i++) {
      if (this.effects.length >= 190) break;
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.9 + Math.random() * 1.8) * Math.max(0.65, Math.min(2.0, radius));
      this.effects.push({
        type: 'spark',
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color: i % 2 === 0 ? '#fef08a' : color,
        life: 0.25 + Math.random() * 0.22,
        maxLife: 0.47,
      });
    }
    if (radius >= 0.7 && this.effects.length < 180) {
      const smokeCount = Math.min(4, Math.max(2, Math.round(radius * 1.6)));
      for (let i = 0; i < smokeCount; i++) {
        if (this.effects.length >= 190) break;
        this.effects.push({
          type: 'smoke',
          x: x + (Math.random() - 0.5) * radius * 0.55,
          y: y + (Math.random() - 0.5) * radius * 0.55,
          radius: 0.25 + Math.random() * radius * 0.28,
          life: 0.65 + Math.random() * 0.35,
          maxLife: 1.0,
        });
      }
    }
    if (radius >= 1.45) {
      this.triggerScreenShake(Math.min(10, radius * 3.2));
    }
  }

  // 作戦開始（スタートボタン押下）
  startMission() {
    if (this.missionStarted) return;
    this.missionStarted = true;
    // Stage 1 初回チュートリアル有効時は戦術ポーズ状態で開始し、安全に布陣を誘導する
    if (this.stage1Tutorial && this.stage1Tutorial.active && !this.stage1Tutorial.dismissed) {
      this.paused = true;
      this.addLog('info', '🔰 【布陣ガイド】戦術ポーズ中です。本陣(HQ)の近くへ支援班(SPT)と警備班(GRD)を布陣したら Spaceキーで開戦しましょう！');
    } else {
      this.paused = false;
    }
    if (this.campaignState && this.campaignState.data.gameMode === 'campaign') {
      this.campaignState.recordSortie();
    }
    // 次戦1回限定の決裁モディファイアを作戦開始時に消費クリア
    if (this.campaignState && this.campaignState.data && this.campaignState.data.pendingStageMods) {
      this.campaignState.data.pendingStageMods = null;
      this.campaignState.save();
    }
    this.addLog('success', '作戦開始命令を受領！ 防衛任務を開始します。');
  }

  // Stage 1 チュートリアルガイドの進捗状態を計算（移動予約先も達成とみなす）
  getStage1TutorialState() {
    const tut = this.stage1Tutorial;
    if (!tut || !tut.active || tut.dismissed || !this.missionStarted || this.gameOver) {
      return { visible: false };
    }
    const getDest = (u) => {
      if (u.pendingOrder) return { col: u.pendingOrder.targetCol, row: u.pendingOrder.targetRow };
      if (u.movePath && u.movePath.length > 0) {
        const last = u.movePath[u.movePath.length - 1];
        return { col: last.col, row: last.row };
      }
      return { col: u.col, row: u.row };
    };
    const isSupportUnit = (u) => u.def.id === 'recruit_support' || u.def.id === 'supply' || u.def.id === 'radar' || u.def.baseClass === 'supply' || u.def.baseClass === 'radar';
    const sptTargets = tut.sptTargets.map((t) => {
      const filled = this.allies.some((u) => {
        if (!isSupportUnit(u)) return false;
        const d = getDest(u);
        return d.col === t.col && d.row === t.row;
      });
      return { col: t.col, row: t.row, filled };
    });
    const grdTargets = tut.grdTargets.map((t) => {
      const filled = this.allies.some((u) => {
        if (isSupportUnit(u)) return false;
        const d = getDest(u);
        return d.col === t.col && d.row === t.row;
      });
      return { col: t.col, row: t.row, filled };
    });

    const sptDone = sptTargets.filter((t) => t.filled).length;
    const grdDone = grdTargets.filter((t) => t.filled).length;
    const sptAll = sptDone >= sptTargets.length;
    const grdAll = grdDone >= grdTargets.length;

    let step = 1;
    if (sptAll && !grdAll) step = 2;
    else if (sptAll && grdAll && this.paused) step = 3;
    else if (sptAll && grdAll && !this.paused && !tut.airIssued && this.currentWaveIndex < 1) step = 4;
    else if (sptAll && grdAll && (!this.paused && (tut.airIssued || this.currentWaveIndex >= 1))) step = 5;

    if (step === 5) {
      if (tut.completedAt === null) tut.completedAt = this.elapsedTime;
      if (this.elapsedTime - tut.completedAt > 5.0) {
        tut.active = false;
        return { visible: false };
      }
    }
    return {
      visible: true,
      step,
      sptTargets,
      grdTargets,
      sptDone,
      sptTotal: sptTargets.length,
      grdDone,
      grdTotal: grdTargets.length,
      paused: this.paused,
      airIssued: tut.airIssued,
    };
  }

  dismissStage1Tutorial() {
    if (this.stage1Tutorial) {
      this.stage1Tutorial.dismissed = true;
      this.stage1Tutorial.active = false;
    }
  }

  // V2.0 Phase 2: 危機時オートポーズ発火
  triggerAutoPause(reasonKey, message) {
    if (!this.autoPauseSettings || !this.autoPauseSettings[reasonKey]) return false;
    if (!this.missionStarted || this.gameOver || this.paused) return false;
    this.paused = true;
    this.addLog('warn', `⏸ [オートポーズ] ${message}`);
    this.bannerText = `⏸ ${message}`;
    this.bannerTimer = 4.5;
    return true;
  }

  // V2.0 Phase 2: ユニット戦術指示（向き固定・向き指定・優先目標）
  toggleUnitHoldFacing(unit) {
    if (!unit) return false;
    unit.holdFacing = !unit.holdFacing;
    this.spawnFloatingText(unit.x, unit.y - 0.5, unit.holdFacing ? '🔒 射界ホールド' : '🔓 自動旋回', '#fbbf24');
    this.addLog('info', `${unit.def.shortName}：${unit.holdFacing ? '射界ホールド（向き固定）ON' : '射界ホールド解除（自動旋回）'}`);
    return unit.holdFacing;
  }

  setUnitFacing(unit, angle, lock = true) {
    if (!unit || typeof angle !== 'number') return false;
    unit.angle = angle;
    if (lock) unit.holdFacing = true;
    this.spawnFloatingText(unit.x, unit.y - 0.5, '🔒 向き固定更新', '#fbbf24');
    return true;
  }

  setUnitTargetPriority(unit, prio) {
    const valid = ['STANDARD', 'HEAVY', 'SUPPORT', 'LOW_HP'];
    if (!unit || !valid.includes(prio)) return false;
    unit.targetPriority = prio;
    const labels = { STANDARD: '標準', HEAVY: '重装甲優先', SUPPORT: '支援・砲兵優先', LOW_HP: '低HP優先' };
    this.spawnFloatingText(unit.x, unit.y - 0.5, `🎯 ${labels[prio]}`, '#38bdf8');
    this.addLog('info', `${unit.def.shortName}：交戦優先目標を【${labels[prio]}】へ変更`);
    return true;
  }

  // メインフレーム更新
  update(rawDt) {
    if (!this.missionStarted || this.paused || this.gameOver) return;

    const dt = Math.min(rawDt, 0.05) * this.speedMultiplier;
    this.elapsedTime += dt;
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);

    // 撤退後再出撃クールダウン＆保持スキルCDを減算
    for (const k of Object.keys(this.rosterCooldowns)) {
      if (this.rosterCooldowns[k] > 0) {
        this.rosterCooldowns[k] = Math.max(0, this.rosterCooldowns[k] - dt);
      }
    }
    for (const k of Object.keys(this.savedSkillCooldowns)) {
      if (this.savedSkillCooldowns[k] > 0) {
        this.savedSkillCooldowns[k] = Math.max(0, this.savedSkillCooldowns[k] - dt);
      }
    }

    // 段階コスト供給（Stage 4以降）
    if (this.progressiveCost && this.availableCost < this.maxCost) {
      this.availableCost = Math.min(this.maxCost, this.availableCost + this.costRegenPerSec * dt);
    }

    this.updateWaves(dt);
    this.updateReconGrid(dt);
    this.updateHqDefense(dt);
    this.updateAllies(dt);
    this.updateNpcAllies(dt);
    this.updateRescueTargets(dt);
    this.updateAirSupport(dt);
    this.updateEnemyAirstrikes(dt);
    this.updateEnemies(dt);
    this.updateProjectiles(dt);
    this.updateEffects(dt);
    this.checkVictoryOrDefeat();
  }


  updateEffects(dt) {
    if (this.screenShake > 0) {
      this.screenShake = Math.max(0, this.screenShake - dt * 28);
    }
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.life -= dt;
      if (fx.type === 'text') {
        fx.y -= 0.55 * dt;
      } else if (fx.type === 'spark') {
        fx.x += fx.vx * dt;
        fx.y += fx.vy * dt;
        fx.vx *= Math.max(0, 1 - dt * 4.5);
        fx.vy *= Math.max(0, 1 - dt * 4.5);
      } else if (fx.type === 'smoke') {
        fx.y -= 0.18 * dt;
        fx.radius += 0.28 * dt;
      }
      if (fx.life <= 0) this.effects.splice(i, 1);
    }
  }

  checkVictoryOrDefeat() {
    // 救出ミッションで全救出対象が失われた場合は敗北
    if (this.rescueTargets && this.rescueTargets.length > 0) {
      const allLost = this.rescueTargets.every((rt) => rt.status === 'LOST');
      if (allLost) {
        this.gameOver = true;
        this.victory = false;
        if (this.sfx) {
          this.sfx.stopBgm();
          this.sfx.playDefeatJingle();
        }
        this.addLog('alert', 'すべての救出対象が失われました… 作戦失敗。');
        if (this.campaignState && !this.resultCommitted) {
          this.resultCommitted = true;
          const res = this.campaignState.commitBattleResult(this);
          this.clearBonusEarned = res.clearBonus;
          this.sealEarned = res.sealEarned || 0;
        }
        return;
      }
    }
    if (this.hqHp <= 0) {
      this.gameOver = true;
      this.victory = false;
      if (this.sfx) {
        this.sfx.stopBgm();
        this.sfx.playDefeatJingle();
      }
      this.addLog('alert', '本陣陥落… 作戦失敗。');
      if (this.campaignState && !this.resultCommitted) {
        this.resultCommitted = true;
        const res = this.campaignState.commitBattleResult(this);
        this.clearBonusEarned = res.clearBonus;
        this.sealEarned = res.sealEarned || 0;
      }
      return;
    }
    // 特殊電撃勝利判定（Stage 11A 等：目標施設を全破壊すれば即時勝利 ／ Stage 15：完成型ボス撃破時点で即時勝利！）
    const hasObjectiveInstantWin = Boolean(
      this.stage.instantWinOnObjectivesDestroyed &&
      this.stage.destroyTargets &&
      this.stage.destroyTargets.length > 0 &&
      !this.enemies.some((e) => e.def.isObjective && e.hp > 0)
    );
    const hasBossInstantWin = Boolean(
      this.stage.instantWinOnBossDestroyed &&
      this.bossSpawned &&
      !this.enemies.some((e) => e.def.isBoss && e.hp > 0)
    );
    if (hasObjectiveInstantWin || hasBossInstantWin || (this.allWavesStarted && this.spawnQueue.length === 0 && this.enemies.length === 0)) {
      if (hasBossInstantWin) {
        this.addLog('levelup', '🎉 完全体超兵器「リヴァイアサン Mk.II」を撃破！！ 残存敵軍は総崩れとなり、完全勝利を達成しました！！');
      } else if (hasObjectiveInstantWin && !this.allWavesStarted) {
        this.objectiveBonusScore += 1800;
        this.addLog('levelup', '⚡ 電撃特殊勝利！！ 敵重要拠点を撃破し、残存敵軍は指揮系統を失い総崩れとなりました！（特別スコア +1800）');
      }
      // 全敵撃破時に護衛移動中(ESCORTING)の対象はそのまま安全帰還扱いにする
      if (this.rescueTargets) {
        this.rescueTargets.forEach((rt) => {
          if (rt.status === 'ESCORTING') rt.status = 'RESCUED';
        });
      }
      this.gameOver = true;
      this.victory = true;
      if (this.sfx) {
        this.sfx.stopBgm();
        this.sfx.playVictoryFanfare();
      }
      if (window.TacticalGame.Online) {
        window.TacticalGame.Online.trackEvent('stage_clear', {
          stage_id: this.stage.id,
          difficulty: (this.difficultyConfig && this.difficultyConfig.id) || 'NORMAL',
        });
      }
      this.addLog('success', '全敵部隊の撃破を確認！ 防衛作戦成功！');
      if (this.campaignState && !this.resultCommitted) {
        this.resultCommitted = true;
        const res = this.campaignState.commitBattleResult(this);
        this.clearBonusEarned = res.clearBonus;
        this.sealEarned = res.sealEarned || 0;
        this.scoreResult = res.scoreResult || null;
        this.unlockMessage = res.unlockMessage || '';
        this.rareItemEarned = res.rareItemEarned || null;
        this.justCompletedCampaign = Boolean(res.justCompletedCampaign);
        this.tier2TicketsEarned = res.tier2TicketsEarned || 0;
        this.tier3BpEarned = res.tier3BpEarned || 0;
        this.tier4BpEarned = res.tier4BpEarned || [];
        this.alliedSurvivorsCount = res.alliedSurvivorsCount;
        this.krausJoined = Boolean(res.krausJoined);
        this.stageItemsEarned = res.stageItemsEarned || [];
      }
    }
  }
};

// 分割された責務モジュール（Combat / C4ISR / EnemyAI）をプロトタイプへ統合
[window.TacticalGame.CombatMixin, window.TacticalGame.C4ISRMixin, window.TacticalGame.EnemyAIMixin].forEach((Mixin) => {
  if (!Mixin) return;
  Object.getOwnPropertyNames(Mixin.prototype).forEach((name) => {
    if (name !== 'constructor') {
      Object.defineProperty(
        window.TacticalGame.GameEngine.prototype,
        name,
        Object.getOwnPropertyDescriptor(Mixin.prototype, name)
      );
    }
  });
});
