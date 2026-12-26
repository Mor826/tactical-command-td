// 現代戦術タワーディフェンス コアゲームエンジン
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

  // 兵器3すくみタイプ判定（歩兵系 ＞ 戦車系 ＞ 装甲車/IFV系 ＞ 歩兵系。Tier1見習いは3すくみなし）
  getTriangleType(unitId) {
    if (unitId === 'infantry' || unitId === 'ranger_airborne' || unitId === 'special_forces' || unitId === 'enemy_infantry' || unitId === 'enemy_militia') return 'infantry';
    if (unitId === 'type61_tank' || unitId === 'tank' || unitId === 'mbt_mk2' || unitId === 'enemy_tank' || unitId === 'enemy_old_tank') return 'armor';
    if (unitId === 'mech_infantry' || unitId === 'type87_rcv' || unitId === 'type16_mcv' || unitId === 'enemy_ifv' || unitId === 'enemy_technical' || unitId === 'enemy_stealth') return 'light_veh';
    if (unitId === 'enemy_heli' || unitId === 'enemy_scout_heli') return 'air';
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

  // レーダー車・補給課の設備が展開済みで稼働中かどうか
  isEquipmentOperational(ally) {
    if (!ally.def.setupTime) return true;
    return ally.movePath.length === 0 && (ally.setupRemaining || 0) <= 0;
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
    const commDelay = Math.max(0.75, unitDef.baseCommDelay * Math.max(0.38, commFactor)) * (dc.commDelayMult || 1.0);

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

    // 補給課の専用改造効果（attack枠を「野戦補給能力強化」として使用：全ティア対応）
    const fastSetupSup = commander.skillId === 'fast_setup' ? 0.20 : 0;
    const supplyRateMult = 1 + (isSupplyUnit ? (upg.attack || 0) * 0.20 : 0) + rank * 0.25 + fastSetupSup;
    const supplyRadius = (unitDef.supplyRadius || 0) + (isSupplyUnit ? (upg.attack || 0) * 0.25 : 0) + rank * 0.3;
    const setupSkillMult = commander.skillId === 'fast_setup' ? 0.72 : 1.0;
    const setupTime = unitDef.setupTime
      ? Math.max(1.2, unitDef.setupTime * Math.max(0.55, 1 - (upg.mobility || 0) * 0.08) * setupSkillMult * (dc.setupTimeMult || 1.0))
      : 0;

    return {
      isPreferred,
      item,
      attack,
      maxHp,
      maxAmmo,
      armor,
      defenseBonus: Math.min(75, defenseBonus),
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

    if (this.stage.deployMaxCol !== null && this.stage.deployMaxCol !== undefined && col > this.stage.deployMaxCol) {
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
      ammo: initStats.maxAmmo,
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
    };

    this.allies.push(unit);
    this.usedCost += effCost;
    this.updateReconGrid(1.0);
    this.spawnFloatingText(unit.x, unit.y - 0.4, `${unitDef.shortName}展開`, '#38bdf8');
    this.addLog('info', `${unitDef.name}（指揮：${commander.name} / コスト${effCost}）を [${col},${row}] に展開。`);
    return unit;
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

  // 陸軍ユニットへ移動命令を送信（通信タイムラグ発生！）
  issueMoveOrder(unit, targetCol, targetRow) {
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

  // 次のウェーブを即時開始
  triggerNextWaveNow() {
    if (this.allWavesStarted || this.gameOver) return;
    this.wavePrepTimer = 0.01;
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

  // 救出対象（孤立友軍・民間人）の確保＆低速護衛脱出処理
  updateRescueTargets(dt) {
    if (!this.rescueTargets || this.rescueTargets.length === 0) return;
    for (const rt of this.rescueTargets) {
      if (rt.status === 'WAITING') {
        const rescuer = this.allies.find((a) => a.hp > 0 && Math.hypot(a.x - rt.x, a.y - rt.y) <= 1.85);
        if (rescuer) {
          rt.progress += dt;
          if (rt.progress >= rt.requiredTime) {
            // 合流完了 → 負傷・故障のため超低速で本陣へ向かって護衛脱出開始！
            rt.status = 'ESCORTING';
            const hq = this.hqTiles[0] || { col: 0, row: 5 };
            const found = window.TacticalGame.Pathfinding.findPath(this.grid, rt.col, rt.row, hq.col, hq.row, true);
            rt.path = found ? found.slice(1) : [{ col: hq.col, row: hq.row }];
            this.gainCommanderExp(rescuer.commanderId, 40, rescuer.x, rescuer.y);
            this.spawnFloatingText(rt.x, rt.y - 0.5, '合流完了！本陣へ護衛脱出！', '#38bdf8');
            this.addLog('success', `✅ ${rt.name} と合流！ 負傷・故障のため低速で本陣へ向かいます。本陣まで護衛してください！`);
            if (rt.escortCutIn && this.onCutIn) this.onCutIn(rt.escortCutIn);

            // 護衛開始の瞬間に側面から敵追撃部隊が出現するイベント！
            if (rt.ambushFlankIndex !== undefined && this.stage.flankSpawns && this.stage.flankSpawns[rt.ambushFlankIndex]) {
              if (this.sfx) this.sfx.playAlert();
              this.bannerText = `⚠ 追撃発生！ ${rt.name} の脱出を察知した敵奇襲部隊が側面から出現！ 護衛せよ！`;
              this.bannerTimer = 8.0;
              this.addLog('alert', `⚠ 側面追撃！ ${rt.name} の脱出ルートを狙い側面より敵追撃隊が出現！`);
              this.spawnQueue.push(
                { type: 'enemy_ifv', flankIndex: rt.ambushFlankIndex, timer: 0.4 },
                { type: 'enemy_stealth', flankIndex: rt.ambushFlankIndex, timer: 2.2 },
                { type: 'enemy_ifv', flankIndex: rt.ambushFlankIndex, timer: 4.0 }
              );
            }
          }
        } else if (rt.progress > 0) {
          rt.progress = Math.max(0, rt.progress - dt * 0.4);
        }
      } else if (rt.status === 'ESCORTING') {
        // 超低速で本陣へ向かって移動
        if (rt.path && rt.path.length > 0) {
          const next = rt.path[0];
          const tx = next.col + 0.5;
          const ty = next.row + 0.5;
          const dx = tx - rt.x;
          const dy = ty - rt.y;
          const dist = Math.hypot(dx, dy);
          const step = (rt.escortSpeed || 0.22) * dt;
          if (dist <= step) {
            rt.x = tx;
            rt.y = ty;
            rt.col = next.col;
            rt.row = next.row;
            rt.path.shift();
          } else {
            rt.x += (dx / dist) * step;
            rt.y += (dy / dist) * step;
            rt.col = Math.max(0, Math.min(this.cols - 1, Math.floor(rt.x)));
            rt.row = Math.max(0, Math.min(this.rows - 1, Math.floor(rt.y)));
          }
        }
        const reachedHq = this.hqTiles.some((h) => h.col === rt.col && h.row === rt.row) || !rt.path || rt.path.length === 0;
        if (reachedHq) {
          rt.status = 'RESCUED';
          this.funds += rt.bonusFunds || 250;
          if (rt.bonusCost) {
            this.availableCost = Math.min(this.maxCost, this.availableCost + rt.bonusCost);
          }
          if (this.sfx) this.sfx.playRescue();
          this.spawnFloatingText(rt.x + 0.8, rt.y - 0.4, `護衛脱出成功! +${rt.bonusFunds}CR`, '#22c55e');
          this.addLog('success', `🎉 ${rt.name} が本陣へ無事帰還！ 報酬 +${rt.bonusFunds} CR ＆ コスト +${rt.bonusCost || 0} を獲得！`);
          if (rt.rescuedCutIn && this.onCutIn) this.onCutIn(rt.rescuedCutIn);
        }
      }
    }
  }

  // ウェーブ進行＆敵出現
  updateWaves(dt) {
    if (!this.allWavesStarted) {
      if (this.spawnQueue.length === 0) {
        this.wavePrepTimer -= dt;
        if (this.wavePrepTimer <= 0) {
          this.startNextWave();
        }
      }
    }

    for (let i = this.spawnQueue.length - 1; i >= 0; i--) {
      const item = this.spawnQueue[i];
      item.timer -= dt;
      if (item.timer <= 0) {
        this.spawnEnemy(item.type, item.spawnIndex, item.flankIndex, item.airRoute);
        this.spawnQueue.splice(i, 1);
      }
    }
  }

  startNextWave() {
    this.currentWaveIndex += 1;
    if (this.currentWaveIndex >= this.stage.waves.length) {
      this.allWavesStarted = true;
      return;
    }

    const wave = this.stage.waves[this.currentWaveIndex];
    const waveNum = this.currentWaveIndex + 1;
    this.isNoFlyActive = Boolean(wave.noFly);
    this.addLog('warn', `⚠ ${wave.name} 接近中！ 索敵網を維持し迎撃せよ。`);

    // 指示Wave到達で未公開の破壊目標施設（Stage 13Aの航空管制塔など）の位置を特定！
    let revealedObj = false;
    for (const enemy of this.enemies) {
      if (enemy.def.isObjective && enemy.hiddenUntilWave && waveNum >= enemy.hiddenUntilWave && enemy.detectionState === 'HIDDEN') {
        enemy.hiddenUntilWave = 0;
        enemy.detectionState = 'FULL';
        enemy.effectiveRecon = 100;
        revealedObj = true;
      }
    }
    if (revealedObj) {
      if (this.sfx) this.sfx.playAlert();
      this.bannerText = '📡 偵察本部より座標特定！ 敵重要施設の位置がマップ上へ表示されました！';
      this.bannerTimer = 7.5;
      this.addLog('alert', '📡 重要目標の座標を特定！ 破壊目標施設への攻撃を開始してください！');
    }

    // Stage 12 同盟国NPC部隊：Wave進行時に押されて本陣側へ1〜2マス転進（後退）する動き
    if (this.stage.id === 'stage_12' && waveNum >= 2 && this.npcAllies && this.npcAllies.length > 0) {
      const hq = this.hqTiles[0] || { col: 0, row: 5 };
      for (const npc of this.npcAllies) {
        if (npc.hp <= 0 || (npc.movePath && npc.movePath.length > 0)) continue;
        const targetCol = Math.max(4, npc.col - 2);
        const found = window.TacticalGame.Pathfinding.findPath(this.grid, npc.col, npc.row, targetCol, npc.row, false) ||
          window.TacticalGame.Pathfinding.findPath(this.grid, npc.col, npc.row, hq.col + 3, hq.row, false);
        if (found && found.length > 1) {
          npc.movePath = found.slice(1, 3);
        }
      }
      this.addLog('info', '🤝 同盟国部隊が敵の圧力を受け、後方陣地へ転進移動を開始しました！');
    }

    // イベント出現型の救出対象（指定Waveで初めてSOS信号＆マップ出現！）
    if (this.rescueTargets) {
      for (const rt of this.rescueTargets) {
        if (rt.status === 'HIDDEN' && rt.appearWave === waveNum) {
          rt.status = 'WAITING';
          if (this.sfx) this.sfx.playAlert();
          this.bannerText = `🆘 緊急救難信号！ [${rt.col},${rt.row}] 付近で【${rt.name}】が孤立！ 急行して本陣へ護衛せよ！`;
          this.bannerTimer = 9.0;
          this.spawnFloatingText(rt.x, rt.y - 0.4, `SOS! ${rt.name}`, '#4ade80');
          this.addLog('alert', `🆘 救難信号受信！ [${rt.col},${rt.row}] に【${rt.name}】を確認！ 味方を急行させ本陣へ護衛脱出させてください！`);
          if (rt.appearCutIn && this.onCutIn) this.onCutIn(rt.appearCutIn);
        }
      }
    }

    // ウェーブ固有イベント（支援物資によるコスト上限拡張＆側面奇襲・対空警告など）
    if (wave.event) {
      if (wave.event.bonusCost) {
        this.maxCost += wave.event.bonusCost;
        if (this.progressiveCost) {
          this.availableCost = Math.min(this.maxCost, this.availableCost + wave.event.bonusCost);
        } else {
          this.availableCost = this.maxCost;
        }
        const hq = this.hqTiles[0] || { col: 0, row: 4 };
        this.spawnFloatingText(hq.col + 1.2, hq.row + 0.2, `支援物資! コスト上限 +${wave.event.bonusCost}`, '#22c55e');
      }
      if (wave.event.logAlert) {
        this.addLog('alert', wave.event.logAlert);
        if (this.sfx) this.sfx.playAlert();
      }
      if (wave.event.logSupply) this.addLog('success', wave.event.logSupply);

      // 味方陸軍増援イベント（ストーリー序盤のピンチに駆けつける！）
      if (wave.event.allyReinforcement) {
        const rf = wave.event.allyReinforcement;
        const missing = !rf.ifMissingUnitIds || !this.allies.some((a) => rf.ifMissingUnitIds.includes(a.unitId));
        if (missing) {
          this.spawnAllyReinforcement(rf);
        }
      }

      // 味方航空基地増援イベント（下部デッキへ戦闘機を即座に緊急配備！）
      if (wave.event.airReinforcement) {
        const af = wave.event.airReinforcement;
        const missingAir = !af.ifMissingUnitIds || !this.airSlots.some((s) => af.ifMissingUnitIds.includes(s.unitId));
        if (missingAir) {
          this.spawnAirReinforcement(af);
        }
      }

      // 敵航空爆撃イベント（密集地点を狙い、着弾予告カウントダウンで散開を強制！）
      if (wave.event.enemyAirstrike) {
        this.scheduleEnemyAirstrike(wave.event.enemyAirstrike);
      }

      if (wave.event.bannerText) {
        this.bannerText = wave.event.bannerText;
        this.bannerTimer = 9.0;
      }

      // ウェーブ固有の通信カットイン（Stage 12 同盟国救援など）
      if (wave.event.cutIn && this.onCutIn) {
        this.onCutIn(wave.event.cutIn);
      }
    }

    wave.groups.forEach((group) => {
      for (let i = 0; i < group.count; i++) {
        this.spawnQueue.push({
          type: group.type,
          spawnIndex: group.spawnIndex,
          flankIndex: group.flankIndex,
          airRoute: group.airRoute,
          timer: group.delay + i * group.interval,
        });
      }
    });

    if (this.currentWaveIndex + 1 < this.stage.waves.length) {
      this.wavePrepTimer = this.stage.waves[this.currentWaveIndex + 1].prepTime;
    } else {
      this.allWavesStarted = true;
    }
  }

  // ストーリーイベントによる味方陸軍増援（コスト消費0で即戦場へ合流）
  spawnAllyReinforcement(rf) {
    const unitDef = window.TacticalGame.ARMY_UNITS[rf.unitId];
    const commander = this.commanders[rf.commanderId];
    if (!unitDef || !commander) return;

    // 指定マスが埋まっていれば近傍の空きマスを探す
    let col = rf.col;
    let row = rf.row;
    const isFree = (c, r) =>
      c >= 0 && c < this.cols && r >= 0 && r < this.rows &&
      this.grid[r][c].passableVehicle &&
      !this.allies.some((a) => a.col === c && a.row === r);
    if (!isFree(col, row)) {
      outer: for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          if (isFree(col + dc, row + dr)) {
            col += dc;
            row += dr;
            break outer;
          }
        }
      }
    }

    const upgrades = { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 };
    const initStats = this.getUnitStats(unitDef, commander, col, row, upgrades, 0);
    const unit = {
      id: this.nextEntityId++,
      rosterInstanceId: `reinforce_${rf.unitId}_${rf.commanderId}`,
      unitId: unitDef.id,
      def: unitDef,
      commanderId: commander.id,
      upgrades,
      fieldRank: 0,
      baseDeployCost: unitDef.cost,
      investedCost: 0, // 増援枠なのでコスト消費0
      col,
      row,
      x: col + 0.5,
      y: row + 0.5,
      hp: initStats.maxHp,
      maxHp: initStats.maxHp,
      ammo: initStats.maxAmmo,
      maxAmmo: initStats.maxAmmo,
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
    };

    this.allies.push(unit);
    this.updateReconGrid(1.0);
    if (this.sfx) this.sfx.playRescue();
    this.spawnFloatingText(unit.x, unit.y - 0.5, `味方増援! ${unitDef.shortName}`, '#38bdf8');
    if (rf.bannerText) {
      this.bannerText = rf.bannerText;
      this.bannerTimer = 8.5;
    }
    if (rf.logText) this.addLog('levelup', rf.logText);
    if (rf.cutIn && this.onCutIn) this.onCutIn(rf.cutIn);
  }

  // ストーリーイベントによる味方航空基地増援（下部デッキに即座に追加＆出撃可能に！）
  spawnAirReinforcement(af) {
    const def = window.TacticalGame.AIR_UNITS[af.unitId];
    const cmd = this.commanders[af.commanderId];
    if (!def || !cmd) return;
    this.airSlots.push({
      index: this.airSlots.length,
      instanceId: `reinforce_air_${af.unitId}`,
      unitId: af.unitId,
      commanderId: af.commanderId,
      upgrades: { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 },
      state: 'READY',
      commRemaining: 0,
      commTotal: 0,
      cooldownRemaining: 0,
      pendingTarget: null,
    });
    if (this.sfx) this.sfx.playAirLaunch();
    if (af.logText) this.addLog('levelup', af.logText);
    if (this.onAirDeckChanged) this.onAirDeckChanged();
    if (af.cutIn && this.onCutIn) this.onCutIn(af.cutIn);
  }

  // 敵航空爆撃を予約（味方が最も密集している地点をAIが自動選定！ 13A制圧済みなら威力40%減！）
  scheduleEnemyAirstrike(cfg) {
    const dmgScale = this.hasRoute13ABonus ? 0.6 : 1.0;
    this.enemyAirstrikes.push({
      phase: 'DELAY', // DELAY -> WARNING -> DONE
      delayRemaining: cfg.delay || 3.0,
      warningRemaining: cfg.warningTime || 6.5,
      warningTotal: cfg.warningTime || 6.5,
      radius: cfg.radius || 2.3,
      damage: Math.round((cfg.damage || 115) * dmgScale),
      tx: this.cols * 0.45,
      ty: this.rows * 0.5,
    });
  }

  updateEnemyAirstrikes(dt) {
    for (let i = this.enemyAirstrikes.length - 1; i >= 0; i--) {
      const st = this.enemyAirstrikes[i];
      if (st.phase === 'DELAY') {
        st.delayRemaining -= dt;
        if (st.delayRemaining <= 0) {
          // 味方が最も密集しているユニットの座標を爆撃中心にロックオン！
          if (this.allies.length > 0) {
            let bestAlly = this.allies[0];
            let bestCount = -1;
            for (const a of this.allies) {
              const cnt = this.allies.filter((o) => Math.hypot(o.x - a.x, o.y - a.y) <= st.radius).length;
              if (cnt > bestCount) {
                bestCount = cnt;
                bestAlly = a;
              }
            }
            st.tx = bestAlly.x;
            st.ty = bestAlly.y;
          }
          st.phase = 'WARNING';
          if (this.sfx) this.sfx.playAlert();
          this.bannerText = `💣 敵航空爆撃警報！ 赤い着弾予告エリアから ${st.warningRemaining.toFixed(0)}秒以内に部隊を散開・退避させよ！`;
          this.bannerTimer = 6.5;
          this.addLog('alert', `💣 敵戦術爆撃機が接近！ [${Math.floor(st.tx)},${Math.floor(st.ty)}] 周辺へ ${st.warningRemaining.toFixed(1)}秒後に着弾！ 散開せよ！`);
        }
      } else if (st.phase === 'WARNING') {
        // 対抗策：爆撃予告中に味方戦闘機(targetType==='air')が着弾予定エリア付近へ飛来すると敵爆撃機を迎撃＆大幅弱体化！
        if (!st.intercepted && this.activeAircraft && this.activeAircraft.length > 0) {
          const interceptor = this.activeAircraft.find(
            (pl) => pl.def.targetType === 'air' && Math.hypot(pl.x - st.tx, pl.y - st.ty) <= st.radius + 2.4
          );
          if (interceptor) {
            st.intercepted = true;
            if (this.sfx) this.sfx.playSkill();
            this.spawnFloatingText(st.tx, st.ty - 0.8, '✈️ 爆撃機迎撃! 威力-60%!', '#38bdf8');
            this.addLog('success', '✈️ 味方戦闘機が敵戦術爆撃機の迎撃に成功！ 着弾威力と構造損傷を 60% 軽減しました！');
          }
        }
        st.warningRemaining -= dt;
        if (st.warningRemaining <= 0) {
          // 敵爆撃着弾！範囲内の味方に大ダメージ＋最大HP恒久削り（構造損傷！戦闘機迎撃時は大幅軽減）
          const interceptMult = st.intercepted ? 0.4 : 1.0;
          const maxHpCutRatio = st.intercepted ? 0.08 : 0.22;
          if (this.sfx) this.sfx.playExplosion(true);
          this.spawnExplosion(st.tx, st.ty, st.radius, st.intercepted ? '#fbbf24' : '#ef4444');
          this.spawnFloatingText(st.tx, st.ty - 0.5, st.intercepted ? '敵爆撃(迎撃弱体化)!' : '敵航空爆撃着弾!!', '#ef4444');
          for (const ally of [...this.allies]) {
            if (ally.hp <= 0) continue;
            const d = Math.hypot(ally.x - st.tx, ally.y - st.ty);
            if (d <= st.radius) {
              const cmd = this.commanders[ally.commanderId];
              const stats = this.getUnitStats(ally.def, cmd, ally.col, ally.row, ally.upgrades, ally.fieldRank);
              const ironWallMult = (ally.activeSkillTimer > 0 && ally.activeSkillId === 'iron_wall') ? 0.5 : 1.0;
              let guardianMult = 1.0;
              if (cmd && cmd.skillId === 'guardian_bastion') {
                const tId = this.grid[ally.row][ally.col].id;
                const inFort = tId === 'FOREST' || tId === 'CITY' || tId === 'MOUNTAIN';
                guardianMult = inFort ? 0.57 : 0.72;
              }
              const falloff = 1 - (d / (st.radius + 0.4)) * 0.35;
              const dmg = Math.max(10, (st.damage * interceptMult * falloff - stats.armor * 0.4) * (1 - stats.defenseBonus / 100) * ironWallMult * guardianMult);
              // 最大HPを構造損傷で恒久的に削る（補給車で戻せないダメージ！）
              const newMaxHp = Math.max(40, Math.round(ally.maxHp * (1 - maxHpCutRatio * falloff)));
              ally.maxHp = newMaxHp;
              ally.hp = Math.min(ally.maxHp, ally.hp - dmg);
              this.spawnFloatingText(ally.x, ally.y - 0.4, `構造損傷! MaxHP↓`, '#fb923c');
              if (ally.hp <= 0) {
                this.handleAllyDestroyed(ally, '敵航空爆撃により大破！');
              }
            }
          }
          // 同盟国NPC部隊は爆撃に特に弱い（×1.4倍ダメージ）
          for (const npc of (this.npcAllies || [])) {
            if (npc.hp <= 0) continue;
            const d = Math.hypot(npc.x - st.tx, npc.y - st.ty);
            if (d <= st.radius) {
              npc.hp -= Math.round(st.damage * interceptMult * 1.4);
              if (npc.hp <= 0) {
                npc.hp = 0;
                this.spawnExplosion(npc.x, npc.y, 0.9, '#ef4444');
                this.addLog('alert', `⚠ 同盟国軍【${npc.name}】が敵航空爆撃により壊滅…！`);
              }
            }
          }
          this.enemyAirstrikes.splice(i, 1);
        }
      }
    }
  }

  spawnEnemy(typeId, spawnIndex, flankIndex, airRoute) {
    // 13B電子戦破壊の恩恵：最終決戦後半で敵ジャマー車の出現を無力化！
    if (this.hasRoute13BBonus && typeId === 'enemy_jammer') {
      return;
    }
    const def = window.TacticalGame.ENEMY_UNITS[typeId];
    let spawn;
    if (flankIndex !== undefined && this.stage.flankSpawns && this.stage.flankSpawns[flankIndex]) {
      spawn = this.stage.flankSpawns[flankIndex];
      this.revealedFlankIndices.add(flankIndex); // 出現の瞬間に初めてマップ上へ表示！
      this.spawnFloatingText(spawn.col + 0.5, spawn.row + 0.5, '奇襲降下!', '#ef4444');
    } else {
      spawn = this.spawnTiles[(spawnIndex || 0) % this.spawnTiles.length] || { col: this.cols - 1, row: 2 };
    }
    const hq = this.hqTiles[Math.floor(Math.random() * this.hqTiles.length)] || { col: 0, row: 4 };

    let path = [];
    if (def.domain === 'ground') {
      const found = window.TacticalGame.Pathfinding.findPath(
        this.grid,
        spawn.col,
        spawn.row,
        hq.col,
        hq.row,
        def.id === 'enemy_infantry' || def.id === 'enemy_militia'
      );
      path = found ? found.slice(1) : [{ col: hq.col, row: hq.row }];
    } else {
      // 敵航空ユニット（攻撃ヘリ）：迂回ルート指定時は上辺/下辺沿いに大きく回り込んで本陣へ！
      if (airRoute === 'NORTH_FLANK') {
        path = [
          { col: Math.max(2, spawn.col - 4), row: 1 },
          { col: 2, row: 1 },
          { col: 1, row: hq.row },
          { col: hq.col, row: hq.row },
        ];
      } else if (airRoute === 'SOUTH_FLANK') {
        path = [
          { col: Math.max(2, spawn.col - 4), row: this.rows - 2 },
          { col: 2, row: this.rows - 2 },
          { col: 1, row: hq.row },
          { col: hq.col, row: hq.row },
        ];
      } else {
        path = [{ col: hq.col, row: hq.row }];
      }
    }

    // 難易度補正を敵ステータスへ適用
    const dc = this.difficultyConfig || window.TacticalGame.DIFFICULTIES.NORMAL;
    const scaledDef = {
      ...def,
      maxHp: Math.round(def.maxHp * (dc.enemyHpMult || 1.0)),
      attack: Math.round((def.attack || 0) * (dc.enemyAtkMult || 1.0)),
      speed: Number(((def.speed || 0) * (dc.enemySpeedMult || 1.0)).toFixed(3)),
    };

    // BOSS出現フラグ（Stage 15 のボス撃破即クリア判定用）
    if (scaledDef.isBoss) {
      this.bossSpawned = true;
    }

    this.enemies.push({
      id: this.nextEntityId++,
      typeId,
      def: scaledDef,
      x: spawn.col + 0.5,
      y: spawn.row + 0.5,
      col: spawn.col,
      row: spawn.row,
      hp: scaledDef.maxHp,
      maxHp: scaledDef.maxHp,
      fireCooldown: 0,
      engagedTimer: 0, // 交戦中（足止め減速）タイマー
      path,
      angle: Math.PI,
      detectionState: 'HIDDEN', // HIDDEN, PARTIAL, FULL
      effectiveRecon: 0,
    });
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

    // 敵電子戦ジャマー車による周囲偵察レベルの妨害(-35)（Stage 13B恩恵時はMk.II本体の妨害も無力化）
    for (const enemy of this.enemies) {
      if (enemy.hp <= 0 || !enemy.def.jamRadius) continue;
      if (this.hasRoute13BBonus && enemy.def.isFinalBoss) continue;
      const rad = enemy.def.jamRadius;
      for (let r = 0; r < this.rows; r++) {
        for (let c = 0; c < this.cols; c++) {
          if (Math.hypot(c + 0.5 - enemy.x, r + 0.5 - enemy.y) <= rad) {
            targetGrid[r][c] -= 35;
          }
        }
      }
    }

    // 地形の隠蔽性および夜間・暴風雨の視界ペナルティを差し引き、滑らかに reconGrid へ反映（広域電子スキャン範囲は強制100保証）
    const envReconPenalty = this.environment === 'NIGHT' ? 18 : (this.environment === 'STORM' ? 12 : 0);
    const blend = Math.min(1, dt * 4.5);
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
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
          // 歩兵系は不整地でも鈍足化せず一定ペースを維持（道路での高速化も控えめ）
          terrainMoveMult = currTerrain.id === 'ROAD' ? 1.12 : 0.95;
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
          // 移動完了時に電撃機動バフ発動／設備展開開始
          if (ally.movePath.length === 0) {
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
              suppliedAny = true;
            }
            if (other.maxAmmo > 0 && other.ammo < other.maxAmmo) {
              other.ammo = Math.min(other.maxAmmo, other.ammo + ally.def.ammoPerSec * logisticsMult * dt);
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
      // 弾薬切れ時はごく緩やかに自己補充（補給課の重要性を際立たせる）
      if (ally.maxAmmo > 0 && ally.ammo < 1) {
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

  // 味方ユニットの射撃目標を選定（未発見の敵は攻撃不可！）
  findBestTargetForAlly(ally, stats) {
    let best = null;
    let bestScore = -Infinity;

    for (const enemy of this.enemies) {
      if (enemy.hp <= 0) continue;
      // 偵察レベル不足で未捕捉の敵は撃てない
      if (enemy.detectionState === 'HIDDEN') continue;

      // 対地・対空適性チェック（携帯対空ミサイル装備時は対空可能）
      if (enemy.def.domain === 'ground' && !ally.def.canTargetGround) continue;
      if (enemy.def.domain === 'air' && !stats.canTargetAir) continue;

      const dist = Math.hypot(enemy.x - ally.x, enemy.y - ally.y);
      if (dist < stats.rangeMin || dist > stats.rangeMax) continue;

      // 本陣に近い敵・電子デコイ（高ヘイト囮）・対空車両/SAMなら航空機を優先
      let score = (this.cols - enemy.x) * 10;
      if (enemy.def.isDecoy) score += 320;
      if ((ally.def.id === 'aa_vehicle' || ally.def.id === 'sam_system' || ally.def.baseClass === 'aa_vehicle') && enemy.def.domain === 'air') score += 200;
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
    ally.angle = Math.atan2(target.y - ally.y, target.x - ally.x);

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
    // 16式機動戦闘車などの対装甲ボーナス（全装甲敵対応）
    const isArmoredEnemy = ['enemy_tank', 'enemy_old_tank', 'enemy_ifv', 'enemy_spg', 'enemy_jammer', 'enemy_sam', 'enemy_superweapon', 'enemy_superweapon_mk2'].includes(target.typeId);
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
    // 指揮官固有スキル補正
    if (cmd.skillId === 'heavy_armor' && (target.typeId === 'enemy_tank' || target.typeId === 'enemy_old_tank' || target.def.isBoss)) {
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

    // マズルフラッシュ演出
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
        const isArmoredEnemy = ['enemy_tank', 'enemy_old_tank', 'enemy_ifv', 'enemy_spg', 'enemy_jammer', 'enemy_sam', 'enemy_superweapon', 'enemy_superweapon_mk2'].includes(enemy.typeId);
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

  // 敵ユニットの更新（偵察捕捉判定・進軍・味方への反撃）
  updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (enemy.hp <= 0) {
        this.enemies.splice(i, 1);
        continue;
      }

      // 1. 偵察レベルによる捕捉状態判定（試作超兵器は常時FULLだが、完成型Mk.IIはステルス迷彩持ちで偵察網が必要！）
      if ((enemy.def.isBoss && !enemy.def.isFinalBoss) || (enemy.def.isObjective && !enemy.hiddenUntilWave)) {
        enemy.effectiveRecon = 100;
        enemy.detectionState = 'FULL';
      } else {
        const tileRecon = this.reconGrid[enemy.row][enemy.col];
        const effRecon = Math.max(0, tileRecon - enemy.def.stealth);
        enemy.effectiveRecon = effRecon;
        if (effRecon >= 65) {
          enemy.detectionState = 'FULL';
          if (enemy.def.isObjective && enemy.hiddenUntilWave) enemy.hiddenUntilWave = 0;
        } else if (effRecon >= 35) {
          enemy.detectionState = 'PARTIAL';
        } else {
          enemy.detectionState = 'HIDDEN';
        }
      }

      // 1.2 完成型超兵器 Mk.II の特殊アビリティ（電子デコイ散布 ＆ 上下待ち伏せエリアへの定期支援砲撃）
      if (enemy.def.isFinalBoss) {
        if (enemy.decoyTimer === undefined) enemy.decoyTimer = 9.0;
        if (enemy.barrageTimer === undefined) enemy.barrageTimer = 14.0;
        enemy.decoyTimer -= dt;
        if (enemy.decoyTimer <= 0) {
          enemy.decoyTimer = 15.0;
          const findPassableNear = (tc, tr) => {
            const cc = Math.max(1, Math.min(this.cols - 2, tc));
            const rr = Math.max(1, Math.min(this.rows - 2, tr));
            if (this.grid[rr] && this.grid[rr][cc] && this.grid[rr][cc].passableVehicle) return { c: cc, r: rr };
            for (let rad = 1; rad <= 3; rad++) {
              for (let dr = -rad; dr <= rad; dr++) {
                for (let dc = -rad; dc <= rad; dc++) {
                  const nr = rr + dr;
                  const nc = cc + dc;
                  if (nr >= 1 && nr < this.rows - 1 && nc >= 1 && nc < this.cols - 1 && this.grid[nr][nc].passableVehicle) {
                    return { c: nc, r: nr };
                  }
                }
              }
            }
            return { c: enemy.col, r: enemy.row };
          };
          const d1 = findPassableNear(enemy.col - 1, enemy.row - 2);
          const d2 = findPassableNear(enemy.col - 1, enemy.row + 2);
          this.spawnEnemyFromTile('enemy_decoy', d1.c, d1.r);
          this.spawnEnemyFromTile('enemy_decoy', d2.c, d2.r);
          this.spawnFloatingText(enemy.x, enemy.y - 0.7, '📡 電子デコイ散布!', '#c084fc');
          this.addLog('warn', '📡 リヴァイアサン Mk.II が周囲へ電子デコイを散布！ 味方の照準が吸い寄せられています！');
        }
        enemy.barrageTimer -= dt;
        if (enemy.barrageTimer <= 0) {
          enemy.barrageTimer = 17.5;
          // メイン通り上下（待ち伏せエリア：row 2 or row 9）を狙い撃ちする支援砲撃！
          const ambushRow = Math.random() < 0.5 ? 2.5 : 9.5;
          const ambushCol = Math.max(5, Math.min(14, enemy.col - 2));
          this.enemyAirstrikes.push({
            phase: 'WARNING',
            delayRemaining: 0,
            warningRemaining: 6.5,
            warningTotal: 6.5,
            radius: 2.5,
            damage: Math.round(125 * (this.hasRoute13ABonus ? 0.6 : 1.0)),
            tx: ambushCol,
            ty: ambushRow,
          });
          if (this.sfx) this.sfx.playAlert();
          this.addLog('alert', `💣 Mk.II がメイン通り${ambushRow < 5 ? '北側' : '南側'}の待ち伏せエリアへ支援砲撃を要請！ 散開または戦闘機で迎撃せよ！`);
        }
      }

      // 1.5 破壊目標施設からの定期増援スポーン（未公開の隠し施設は発見後から稼働！）
      if (enemy.def.isObjective && enemy.spawnInterval && !(enemy.hiddenUntilWave && enemy.detectionState === 'HIDDEN')) {
        enemy.spawnTimer -= dt;
        if (enemy.spawnTimer <= 0) {
          enemy.spawnTimer = enemy.spawnInterval;
          this.spawnEnemyFromTile(enemy.spawnType, enemy.col, enemy.row);
          this.spawnFloatingText(enemy.x, enemy.y - 0.5, '拠点増援出撃!', '#f87171');
        }
      }

      // 2. 進軍移動（固定施設は移動しない。交戦中の敵陸軍は足止め減速）
      if (enemy.engagedTimer > 0) enemy.engagedTimer = Math.max(0, enemy.engagedTimer - dt);
      if (!enemy.def.isObjective && enemy.path.length > 0) {
        const next = enemy.path[0];
        const tx = next.col + 0.5;
        const ty = next.row + 0.5;
        const dx = tx - enemy.x;
        const dy = ty - enemy.y;
        const dist = Math.hypot(dx, dy);
        const terrain = this.grid[enemy.row][enemy.col];
        const terrainMult = enemy.def.domain === 'air' ? 1.0 : Math.max(0.45, terrain.moveMult);
        const engageMult = (enemy.def.domain === 'ground' && enemy.engagedTimer > 0) ? 0.55 : 1.0;
        const step = enemy.def.speed * terrainMult * engageMult * dt;
        enemy.angle = Math.atan2(dy, dx);

        if (dist <= step) {
          enemy.x = tx;
          enemy.y = ty;
          enemy.col = next.col;
          enemy.row = next.row;
          enemy.path.shift();
        } else {
          enemy.x += (dx / dist) * step;
          enemy.y += (dy / dist) * step;
          enemy.col = Math.max(0, Math.min(this.cols - 1, Math.floor(enemy.x)));
          enemy.row = Math.max(0, Math.min(this.rows - 1, Math.floor(enemy.y)));
        }
      }

      // 本陣到達チェック（固定施設は除外）
      const reachedHq = !enemy.def.isObjective && (this.hqTiles.some((h) => h.col === enemy.col && h.row === enemy.row) || enemy.path.length === 0);
      if (reachedHq) {
        this.hqHp = Math.max(0, this.hqHp - enemy.def.hqDamage);
        this.spawnExplosion(enemy.x, enemy.y, 1.0, '#ef4444');
        this.addLog('alert', `警告！ ${enemy.def.name} が本陣に突入！（耐久 -${enemy.def.hqDamage}）`);
        this.enemies.splice(i, 1);
        continue;
      }

      // 3. 射程内の味方陸軍または同盟NPCへ攻撃（Mk.II は最大3部隊へマルチターゲット同時攻撃！）
      if (enemy.fireCooldown > 0) enemy.fireCooldown -= dt;
      if (enemy.fireCooldown <= 0 && enemy.def.attack > 0 && enemy.def.fireRate > 0) {
        const prio = enemy.def.aiTargetPriority || 'NEAREST';
        const maxTargets = enemy.def.multiTargetCount || 1;
        const scoredTargets = [];

        for (const ally of this.allies) {
          const d = Math.hypot(ally.x - enemy.x, ally.y - enemy.y);
          if (d > enemy.def.range) continue;
          let score = 100 - d * 10;
          if (prio === 'SUPPORT_FIRST') {
            if (ally.unitId === 'radar' || ally.unitId === 'supply' || ally.unitId === 'recruit_support' || ally.def.baseClass === 'radar' || ally.def.baseClass === 'supply') score += 300;
            else if (ally.unitId === 'artillery' || ally.unitId === 'mlrs' || ally.def.baseClass === 'artillery') score += 180;
          } else if (prio === 'LOW_HP_FIRST') {
            score += (1 - ally.hp / ally.maxHp) * 250;
          } else if (prio === 'HEAVY_FIRST') {
            score += ally.maxHp * 0.4;
          }
          scoredTargets.push({ unit: ally, score });
        }
        for (const npc of (this.npcAllies || [])) {
          if (npc.hp <= 0) continue;
          const d = Math.hypot(npc.x - enemy.x, npc.y - enemy.y);
          if (d > enemy.def.range) continue;
          scoredTargets.push({ unit: npc, score: 95 - d * 10 });
        }

        scoredTargets.sort((a, b) => b.score - a.score);
        const chosenTargets = scoredTargets.slice(0, maxTargets).map((s) => s.unit);

        let targetRescue = null;
        if (chosenTargets.length === 0 && this.rescueTargets) {
          let minRescueDist = Infinity;
          for (const rt of this.rescueTargets) {
            if (rt.status !== 'WAITING' && rt.status !== 'ESCORTING') continue;
            const d = Math.hypot(rt.x - enemy.x, rt.y - enemy.y);
            if (d <= enemy.def.range + 0.6 && d < minRescueDist) {
              minRescueDist = d;
              targetRescue = rt;
            }
          }
        }
        if (chosenTargets.length > 0) {
          enemy.fireCooldown = 1 / enemy.def.fireRate;
          enemy.engagedTimer = enemy.def.isBoss ? 0.5 : 1.6;
          const isEnemyArty = enemy.typeId === 'enemy_spg' || enemy.def.isBoss;
          if (isEnemyArty && this.sfx) this.sfx.playGunshot('artillery');
          chosenTargets.forEach((tUnit, idx) => {
            this.projectiles.push({
              fromTeam: 'enemy',
              sourceUnitId: enemy.typeId,
              startX: enemy.x,
              startY: enemy.y,
              x: enemy.x,
              y: enemy.y,
              tx: tUnit.x,
              ty: tUnit.y,
              targetId: tUnit.id,
              speed: isEnemyArty ? 6.8 : 10.5,
              damage: idx === 0 ? enemy.def.attack : Math.round(enemy.def.attack * 0.72), // 2・3発目は副砲斉射
              splashRadius: idx === 0 ? (enemy.def.splashRadius || 0) : (enemy.def.isBoss ? 0.8 : 0),
              color: isEnemyArty ? '#fb923c' : '#f87171',
              isArtillery: isEnemyArty,
            });
          });
        } else if (targetRescue) {
          enemy.fireCooldown = 1 / enemy.def.fireRate;
          enemy.engagedTimer = 1.0;
          targetRescue.hp -= Math.max(3, Math.round(enemy.def.attack * 0.55));
          this.spawnExplosion(targetRescue.x, targetRescue.y, 0.35, '#f87171');
          if (targetRescue.hp <= 0) {
            targetRescue.hp = 0;
            targetRescue.status = 'LOST';
            if (this.sfx) this.sfx.playAlert();
            this.spawnExplosion(targetRescue.x, targetRescue.y, 1.0, '#ef4444');
            this.addLog('alert', `⚠ 痛恨！ ${targetRescue.name} が敵の攻撃により撃破されました！`);
          }
        }
      }
    }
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
          const eEvade = (eTerrain.id === 'CITY' ? 14 : (eTerrain.id === 'FOREST' ? 10 : 0)) + (directTarget.typeId === 'enemy_stealth' ? 14 : 0);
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
          const eEvade = (eTerrain.id === 'CITY' ? 14 : (eTerrain.id === 'FOREST' ? 10 : 0)) + (enemy.typeId === 'enemy_stealth' ? 14 : 0);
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
        }
      }
    }
  }

  // 敵施設など指定座標から直接敵ユニットを出撃させる
  spawnEnemyFromTile(typeId, col, row) {
    const def = window.TacticalGame.ENEMY_UNITS[typeId];
    if (!def) return;
    const dc = this.difficultyConfig || window.TacticalGame.DIFFICULTIES.NORMAL;
    const scaledDef = {
      ...def,
      maxHp: Math.round(def.maxHp * (dc.enemyHpMult || 1.0)),
      attack: Math.round((def.attack || 0) * (dc.enemyAtkMult || 1.0)),
      speed: Number(((def.speed || 0) * (dc.enemySpeedMult || 1.0)).toFixed(3)),
    };
    const hq = this.hqTiles[Math.floor(Math.random() * this.hqTiles.length)] || { col: 0, row: 5 };
    let path;
    if (def.domain === 'air') {
      // 航空敵（管制塔から出撃する敵ヘリ等）は地形を無視して本陣へ直線飛行
      path = [{ col: hq.col, row: hq.row }];
    } else {
      const found = window.TacticalGame.Pathfinding.findPath(this.grid, col, row, hq.col, hq.row, def.id === 'enemy_infantry');
      path = found ? found.slice(1) : [{ col: hq.col, row: hq.row }];
    }
    // BOSS出現フラグ（Stage 15 のボス撃破即クリア判定用）
    if (scaledDef.isBoss) {
      this.bossSpawned = true;
    }

    this.enemies.push({
      id: this.nextEntityId++,
      typeId,
      def: scaledDef,
      x: col + 0.5,
      y: row + 0.5,
      col,
      row,
      hp: scaledDef.maxHp,
      maxHp: scaledDef.maxHp,
      fireCooldown: 0,
      engagedTimer: 0,
      path,
      angle: Math.PI,
      detectionState: 'HIDDEN',
      effectiveRecon: 0,
    });
  }

  applyDamageToEnemy(enemy, damage, commanderId) {
    enemy.hp -= damage;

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
        this.addLog('levelup', `🎉 超兵器「アイアン・リヴァイアサン」を完全撃破！！ ボーナス +${earned} CR！`);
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
