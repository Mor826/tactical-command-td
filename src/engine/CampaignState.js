// キャンペーン永続状態管理（指揮官育成・兵器所有/改造/乗り換え・資金・ステージ進行）
// ※セーブI/O・マイグレーション・ランキング・マルチバース永続化は src/core/Storage.js へ分離
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.CampaignState = class CampaignState {
  constructor() {
    this.storage = window.TacticalGame.Storage;
    this.activeSlotId = 'free';
    this.storage.migrateLegacySaveIfNeeded();
    this.loadOrInit('free');
  }

  getSlotKey(slotId) {
    return this.storage.getSlotKey(slotId);
  }

  // 初期キャンペーンデータを構築
  createInitialData() {
    const commanders = {};
    Object.values(window.TacticalGame.COMMANDERS).forEach((cmd) => {
      commanders[cmd.id] = { ...cmd };
    });

    let nextInstId = 1;
    const makeWeapon = (domain, unitId, commanderId, active) => ({
      instanceId: `wpn_${nextInstId++}`,
      domain,
      unitId,
      assignedCommanderId: commanderId,
      active,
      upgrades: { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 },
    });

    const weapons = [
      ...window.TacticalGame.DEFAULT_ARMY_ROSTER.map((r) => makeWeapon('army', r.unitId, r.commanderId, true)),
      ...window.TacticalGame.DEFAULT_AIR_ROSTER.map((r) => makeWeapon('air', r.unitId, r.commanderId, true)),
    ];

    return {
      version: 1,
      schemaVersion: window.TacticalGame.Config.SCHEMA_VERSION,
      nextInstId,
      funds: 200,
      currentStageIndex: 0,
      clearedStageIds: [],
      hqUpgrades: {
        maxCost: 0,
        initialCost: 0,
        hqDefense: 0,
        hqComm: 0,
        hqHp: 0,
        fundsBonus: 0,
      },
      ownedItems: [
        { itemInstId: 'itm_1', itemId: 'training_booster', assignedCommanderId: null },
        { itemInstId: 'itm_2', itemId: 'light_gear', assignedCommanderId: null },
      ],
      nextItemInstId: 3,
      promotionSeals: 1,
      tier2Tickets: 0,
      tier3Blueprints: 0,
      tier4Blueprints: [],
      developedUnitIds: null,
      gameMode: 'free',
      difficulty: 'NORMAL',
      ngPlusCycle: 1,
      sortieCount: 0,
      campaignCleared: false,
      campaignResultRegistered: false,
      branchChoices: {},
      alliedSurvivors: 0,
      tutFlags: {},
      decisionHistory: {},
      pendingContinuousCarryOver: null,
      lastSavedAt: new Date().toISOString(),
      storyMode: false,
      unlockedCommanderIds: null,
      unlockedUnitIds: null,
      highScores: {},
      commanders,
      weapons,
    };
  }

  // キャンペーンモード新規開始（少尉・Lv.1＆Tier 1見習い兵科からスタート）
  startNewCampaign(slotId, difficulty) {
    this.activeSlotId = slotId || 'camp_1';
    this.data = this.createInitialData();
    this.data.gameMode = 'campaign';
    this.data.storyMode = true;
    this.data.difficulty = difficulty || 'NORMAL';
    this.data.ngPlusCycle = 1;
    this.data.sortieCount = 0;
    this.data.campaignCleared = false;
    this.data.campaignResultRegistered = false;
    this.data.branchChoices = {};
    this.data.promotionSeals = 2;
    this.data.tier2Tickets = 0;
    this.data.tier3Blueprints = 0;
    this.data.tier4Blueprints = [];
    this.data.ownedItems = [];
    this.data.nextItemInstId = 1;
    this.data.funds = 340;
    const initCmds = ['cmd_kurosawa', 'cmd_tachibana', 'cmd_shindo', 'cmd_minase', 'cmd_amamiya', 'cmd_sato'];
    this.data.unlockedCommanderIds = [...initCmds];
    this.data.unlockedUnitIds = null;
    this.data.developedUnitIds = ['recruit_guard', 'recruit_support', 't4_trainer'];

    Object.values(this.data.commanders).forEach((cmd) => {
      if (cmd.allySpecial) return;
      cmd.rank = 'second_lt';
      cmd.name = cmd.name.replace(/(少尉|中尉|大尉|少佐|中佐|曹長)$/, '少尉');
    });

    let nid = 1;
    const makeW = (domain, unitId, cmdId) => ({
      instanceId: `wpn_${nid++}`,
      domain,
      unitId,
      assignedCommanderId: cmdId,
      active: true,
      upgrades: { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 },
    });
    this.data.weapons = [
      makeW('army', 'recruit_guard', 'cmd_kurosawa'),
      makeW('army', 'recruit_guard', 'cmd_tachibana'),
      makeW('army', 'recruit_guard', 'cmd_shindo'),
      makeW('army', 'recruit_support', 'cmd_minase'),
      makeW('army', 'recruit_support', 'cmd_amamiya'),
      makeW('air', 't4_trainer', 'cmd_sato'),
    ];
    this.data.nextInstId = nid;
    this.save();
  }

  startNewFreeMode() {
    this.activeSlotId = 'free';
    this.data = this.createInitialData();
    this.data.gameMode = 'free';
    this.data.storyMode = false;
    this.data.difficulty = 'NORMAL';
    this.save();
  }

  // 強くてニューゲーム（NG+）開始
  startNewGamePlus(sourceSlotId, targetSlotId, difficulty) {
    const src = this.peekSlot(sourceSlotId);
    if (!src || !src.campaignCleared) return false;
    this.recordArchiveUnlock(src.difficulty || 'NORMAL');
    const cloned = JSON.parse(JSON.stringify(src));
    cloned.gameMode = 'campaign';
    cloned.storyMode = true;
    cloned.difficulty = difficulty || 'HARD';
    cloned.ngPlusCycle = (cloned.ngPlusCycle || 1) + 1;
    cloned.currentStageIndex = 0;
    cloned.clearedStageIds = [];
    cloned.highScores = {};
    cloned.sortieCount = 0;
    cloned.campaignCleared = false;
    cloned.campaignResultRegistered = false;
    cloned.branchChoices = {};
    cloned.decisionHistory = {};
    cloned.unlockedCommanderIds = null;
    cloned.pendingContinuousCarryOver = null;
    cloned.lastSavedAt = new Date().toISOString();

    this.activeSlotId = targetSlotId || sourceSlotId;
    this.data = this.normalizeData(cloned);
    this.save();
    return true;
  }

  startStoryMode() {
    this.startNewCampaign(this.activeSlotId === 'free' ? 'camp_1' : this.activeSlotId, 'NORMAL');
  }

  // セーブ・ロード・ランキング・マルチバース委譲メソッド
  normalizeData(data) {
    return this.storage.normalizeSlotData(data, this.getCampaignTargetStageCount());
  }

  loadOrInit(slotId) {
    if (slotId) this.activeSlotId = slotId;
    const loaded = this.storage.peekSlot(this.activeSlotId);
    if (loaded) {
      this.data = this.normalizeData(loaded);
      this.save();
      return true;
    }
    this.data = this.createInitialData();
    this.data.gameMode = this.activeSlotId === 'free' ? 'free' : 'campaign';
    return false;
  }

  save() {
    this.storage.saveSlot(this.activeSlotId, this.data);
  }

  resetAll() {
    if (this.data && this.data.gameMode === 'campaign') {
      this.startNewCampaign(this.activeSlotId, this.data.difficulty || 'NORMAL');
    } else {
      this.startNewFreeMode();
    }
  }

  peekSlot(slotId) { return this.storage.peekSlot(slotId); }
  deleteSlot(slotId) { this.storage.deleteSlot(slotId); }
  hasAnySave() { return this.storage.hasAnySave(); }
  exportAllBackup() { return this.storage.exportAllBackup(); }
  importAllBackup(rawStr) { return this.storage.importAllBackup(rawStr, this.getCampaignTargetStageCount()); }
  getRankings() { return this.storage.getRankings(); }

  addRankingEntry(callsign, summary) {
    const cleanName = (callsign || 'COMMANDER').toUpperCase().replace(/[^A-Z0-9\-_]/g, '').slice(0, 10) || 'COMMANDER';
    const list = this.getRankings();
    const now = new Date();
    const dateStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const entry = {
      id: `rk_${Date.now()}`,
      callsign: cleanName,
      score: summary.finalScore,
      difficulty: summary.difficulty,
      sorties: summary.sorties,
      totalStages: summary.totalStages,
      ngPlusCycle: summary.ngPlusCycle || 1,
      date: dateStr,
      isDefault: false,
    };
    list.push(entry);
    const trimmed = this.storage.saveRankings(list);
    this.data.campaignResultRegistered = true;
    this.save();
    const rankPos = trimmed.findIndex((r) => r.id === entry.id) + 1;
    return { entry, rankPos };
  }

  recordArchiveUnlock(difficulty) {
    this.storage.recordArchiveUnlock(difficulty);
  }

  getArchiveUnlockState() {
    const state = this.storage.readArchiveUnlockStorage();
    const rankOrder = { NORMAL: 1, HARD: 2, VERY_HARD: 3 };
    const mergeClear = (diff) => {
      const d = diff || 'NORMAL';
      state.normalCleared = true;
      if (d === 'HARD' || d === 'VERY_HARD') state.hardCleared = true;
      if (!state.bestDifficulty || (rankOrder[d] || 1) > (rankOrder[state.bestDifficulty] || 0)) {
        state.bestDifficulty = d;
      }
    };
    if (this.data && this.data.campaignCleared) mergeClear(this.data.difficulty);
    if (state.normalCleared) this.storage.syncMultiverseTd(state.normalCleared, state.hardCleared);
    window.TacticalGame.SAVE_SLOTS.forEach((slotId) => {
      const slot = this.peekSlot(slotId);
      if (slot && slot.campaignCleared) mergeClear(slot.difficulty);
    });
    return state;
  }

  static isDebugPreview() { return window.TacticalGame.Storage.isDebugPreview(); }
  static markTdRanked() { window.TacticalGame.Storage.markTdRanked(); }
  static getMultiverseState() { return window.TacticalGame.Storage.getMultiverseState(); }
  static renderMultiverseBadgeHtml() { return window.TacticalGame.Storage.renderMultiverseBadgeHtml(); }

  // ===== ステージ進行・スコア計算 =====
  isStageUnlocked(stageIdx) {
    if (this.data.gameMode !== 'campaign') return true;
    const st = window.TacticalGame.STAGES[stageIdx];
    if (!st) return false;
    if (st.branchGroup && this.data.branchChoices && this.data.branchChoices[st.branchGroup]) {
      if (this.data.branchChoices[st.branchGroup] !== st.branchChoice) return false;
    }
    if (st.requiresCleared && st.requiresCleared.length > 0) {
      return st.requiresCleared.every((reqId) => this.data.clearedStageIds.includes(reqId));
    }
    if (st.requiresAnyCleared && st.requiresAnyCleared.length > 0) {
      return st.requiresAnyCleared.some((reqId) => this.data.clearedStageIds.includes(reqId));
    }
    if (stageIdx <= 0) return true;
    const prevStage = window.TacticalGame.STAGES[stageIdx - 1];
    if (!prevStage) return false;
    return this.data.clearedStageIds.includes(prevStage.id);
  }

  getNextPlayableStageIndex(preferredIdx) {
    const stages = window.TacticalGame.STAGES;
    const cleared = this.data.clearedStageIds || [];
    const startIdx = Math.max(0, preferredIdx !== undefined ? preferredIdx : (this.data.currentStageIndex || 0));
    for (let i = startIdx; i < stages.length; i++) {
      if (this.isStageUnlocked(i) && !cleared.includes(stages[i].id)) return i;
    }
    for (let i = 0; i < stages.length; i++) {
      if (this.isStageUnlocked(i) && !cleared.includes(stages[i].id)) return i;
    }
    if (startIdx < stages.length && this.isStageUnlocked(startIdx)) return startIdx;
    for (let i = stages.length - 1; i >= 0; i--) {
      if (this.isStageUnlocked(i)) return i;
    }
    return 0;
  }

  isStageLockedByBranch(st) {
    if (this.data.gameMode !== 'campaign' || !st || !st.branchGroup) return false;
    const chosen = this.data.branchChoices && this.data.branchChoices[st.branchGroup];
    return Boolean(chosen && chosen !== st.branchChoice);
  }

  recordSortie() {
    this.data.sortieCount = (this.data.sortieCount || 0) + 1;
    this.save();
  }

  getDifficultyConfig() {
    const diffs = window.TacticalGame.DIFFICULTIES;
    return diffs[this.data.difficulty] || diffs.NORMAL;
  }

  getCampaignTargetStageCount() {
    const stages = (window.TacticalGame.STAGES || []).filter((st) => (st.chapter || 1) <= 2);
    if (!stages.length) return 15;
    const branchGroups = new Set();
    let branchCount = 0;
    stages.forEach((st) => {
      if (st.branchGroup) {
        branchGroups.add(st.branchGroup);
        branchCount += 1;
      }
    });
    return stages.length - (branchCount - branchGroups.size);
  }

  calculateCampaignFinalScore() {
    const stages = (window.TacticalGame.STAGES || []).filter((st) => (st.chapter || 1) <= 2);
    const totalStages = this.getCampaignTargetStageCount();
    const hs = this.data.highScores || {};

    let stageScoreSum = 0;
    stages.forEach((st) => {
      if (hs[st.id] && hs[st.id].score) stageScoreSum += hs[st.id].score;
    });

    const rankOrder = window.TacticalGame.RANK_ORDER || ['second_lt', 'lieutenant', 'captain', 'major', 'lt_colonel'];
    let cmdLvSum = 0;
    let rankPromotions = 0;
    Object.values(this.data.commanders || {}).forEach((c) => {
      cmdLvSum += Math.max(0, (c.level || 1) - 1);
      if (c.rank === 'brigadier') {
        rankPromotions += rankOrder.length;
      } else {
        const rIdx = rankOrder.indexOf(c.rank || 'second_lt');
        if (rIdx > 0) rankPromotions += rIdx;
      }
    });
    let weaponUpgSum = 0;
    (this.data.weapons || []).forEach((w) => {
      Object.values(w.upgrades || {}).forEach((lv) => { weaponUpgSum += lv; });
    });
    const rareCount = (this.data.ownedItems || []).filter((it) => {
      const def = window.TacticalGame.ITEMS[it.itemId];
      return def && def.isRare;
    }).length;
    const unitGrowthScore = Math.min(18000, cmdLvSum * 150 + rankPromotions * 350 + weaponUpgSum * 120 + rareCount * 800);

    let hqLvSum = 0;
    Object.values(this.data.hqUpgrades || {}).forEach((lv) => { hqLvSum += lv; });
    const hqGrowthScore = Math.min(12000, hqLvSum * 400);

    const diffCfg = this.getDifficultyConfig();
    const sorties = Math.max(totalStages, this.data.sortieCount || totalStages);
    const efficiencyMult = diffCfg.noSortiePenalty ? 1.0 : (totalStages / sorties);
    const diffMult = diffCfg.scoreMult || 1.0;

    const baseScore = stageScoreSum + unitGrowthScore + hqGrowthScore;
    const finalScore = Math.round(baseScore * efficiencyMult * diffMult);

    return {
      stageScoreSum,
      unitGrowthScore,
      hqGrowthScore,
      baseScore,
      totalStages,
      sorties,
      efficiencyMult,
      difficulty: diffCfg.id,
      diffMult,
      ngPlusCycle: this.data.ngPlusCycle || 1,
      finalScore,
    };
  }

  // ===== 編成・開発・改造・装備・昇進・ショップ操作 =====
  isCommanderUnlocked(cmdId) {
    if (!this.data.unlockedCommanderIds) return true;
    return this.data.unlockedCommanderIds.includes(cmdId);
  }

  isUnitDeveloped(unitId) {
    if (!this.data.developedUnitIds) return true;
    return this.data.developedUnitIds.includes(unitId);
  }

  isUnitUnlocked(unitId) {
    if (!this.isUnitDeveloped(unitId)) return false;
    if (!this.data.unlockedUnitIds) return true;
    return this.data.unlockedUnitIds.includes(unitId);
  }

  getUnitMaxUpgradeLevel(unitDef) {
    if (!unitDef) return window.TacticalGame.MAX_UPGRADE_LEVEL;
    const map = window.TacticalGame.TIER_MAX_UPGRADE || { 1: 0, 2: 3, 3: 4, 4: 5 };
    return map[unitDef.tier] !== undefined ? map[unitDef.tier] : window.TacticalGame.MAX_UPGRADE_LEVEL;
  }

  isChapter2Unlocked() {
    if (this.data.gameMode !== 'campaign') return true;
    return (this.data.clearedStageIds || []).includes('stage_09');
  }

  buyTier3Blueprint() {
    if (!this.isChapter2Unlocked()) {
      return { ok: false, reason: 'Tier 3 汎用設計書の購入は Chapter 2（Stage 9 制圧後）に解放されます' };
    }
    const price = 360;
    if (this.data.funds < price) return { ok: false, reason: `資金が不足しています（価格: ${price} CR）` };
    this.data.funds -= price;
    this.data.tier3Blueprints = (this.data.tier3Blueprints || 0) + 1;
    this.save();
    return { ok: true };
  }

  developUnit(domain, unitId) {
    const def = domain === 'army' ? window.TacticalGame.ARMY_UNITS[unitId] : window.TacticalGame.AIR_UNITS[unitId];
    if (!def) return { ok: false, reason: '不明な兵器です' };
    if (this.isUnitDeveloped(unitId)) return { ok: false, reason: '既に開発済みです' };
    if (def.treeParent && !this.isUnitDeveloped(def.treeParent)) {
      const pDef = domain === 'army' ? window.TacticalGame.ARMY_UNITS[def.treeParent] : window.TacticalGame.AIR_UNITS[def.treeParent];
      return { ok: false, reason: `先に親兵科【${pDef ? pDef.name : def.treeParent}】を開発してください` };
    }
    if (def.requiresTier3Bp && (this.data.tier3Blueprints || 0) <= 0) {
      return { ok: false, reason: '「Tier 3 汎用開発設計書」が不足しています（ステージクリア報酬またはショップで購入）' };
    }
    if (def.requiresBlueprintId) {
      const bps = this.data.tier4Blueprints || [];
      if (!bps.includes(def.requiresBlueprintId)) {
        const bpDef = window.TacticalGame.TIER4_BLUEPRINTS[def.requiresBlueprintId];
        return { ok: false, reason: `専用設計書【${bpDef ? bpDef.name : def.requiresBlueprintId}】が必要です` };
      }
    }
    const devCost = def.devCost || 0;
    if (this.data.funds < devCost) return { ok: false, reason: `開発資金が不足しています（必要: ${devCost} CR）` };

    this.data.funds -= devCost;
    if (def.requiresTier3Bp) this.data.tier3Blueprints = Math.max(0, (this.data.tier3Blueprints || 0) - 1);
    if (!this.data.developedUnitIds) this.data.developedUnitIds = ['recruit_guard', 'recruit_support', 't4_trainer'];
    this.data.developedUnitIds.push(unitId);
    this.save();
    return { ok: true, def };
  }

  useTier2Ticket(weaponInstanceId, targetUnitId) {
    if ((this.data.tier2Tickets || 0) <= 0) return { ok: false, reason: 'Tier 2 特別換装チケットがありません' };
    const w = this.data.weapons.find((item) => item.instanceId === weaponInstanceId);
    if (!w) return { ok: false, reason: '対象兵器が見つかりません' };
    const targetDef = w.domain === 'army' ? window.TacticalGame.ARMY_UNITS[targetUnitId] : window.TacticalGame.AIR_UNITS[targetUnitId];
    if (!targetDef || targetDef.tier !== 2) return { ok: false, reason: 'このチケットは Tier 2 兵科への換装専用です' };
    if (targetDef.treeParent !== w.unitId) return { ok: false, reason: '直系の Tier 1 見習い兵科からのみ換装できます' };

    this.data.tier2Tickets -= 1;
    w.unitId = targetUnitId;
    this.save();
    return { ok: true, targetDef };
  }

  getRetrofitCost(weapon, targetDef) {
    const currDef = this.getWeaponDef(weapon);
    if (!currDef || !targetDef) return 9999;
    return Math.max(80, Math.round(targetDef.price - currDef.price * 0.55));
  }

  retrofitWeapon(weaponInstanceId, targetUnitId) {
    const w = this.data.weapons.find((item) => item.instanceId === weaponInstanceId);
    if (!w) return { ok: false, reason: '対象兵器が見つかりません' };
    const targetDef = w.domain === 'army' ? window.TacticalGame.ARMY_UNITS[targetUnitId] : window.TacticalGame.AIR_UNITS[targetUnitId];
    if (!targetDef) return { ok: false, reason: '換装先兵器が見つかりません' };
    if (targetDef.treeParent !== w.unitId) return { ok: false, reason: '直系の上位兵科のみ換装できます' };
    if (!this.isUnitDeveloped(targetUnitId)) return { ok: false, reason: '先に開発ツリーでこの兵科を開発してください' };
    const cost = this.getRetrofitCost(w, targetDef);
    if (this.data.funds < cost) return { ok: false, reason: `換装資金が不足しています（必要: ${cost} CR）` };
    this.data.funds -= cost;
    w.unitId = targetUnitId;
    this.save();
    return { ok: true, targetDef, cost };
  }

  getWeaponDef(weapon) {
    return weapon.domain === 'army'
      ? window.TacticalGame.ARMY_UNITS[weapon.unitId]
      : window.TacticalGame.AIR_UNITS[weapon.unitId];
  }

  getActiveArmyWeapons() {
    return this.data.weapons.filter((w) => w.domain === 'army' && w.active && w.assignedCommanderId);
  }

  getActiveAirWeapons() {
    return this.data.weapons.filter((w) => w.domain === 'air' && w.active && w.assignedCommanderId);
  }

  assignCommander(weaponInstanceId, newCommanderId) {
    const target = this.data.weapons.find((w) => w.instanceId === weaponInstanceId);
    if (!target) return false;
    const normalizedNew = newCommanderId || null;
    const oldCommanderId = target.assignedCommanderId || null;
    if (oldCommanderId === normalizedNew) return false;

    this.lastAssignNotice = '';
    const other = normalizedNew
      ? this.data.weapons.find((w) => w.instanceId !== weaponInstanceId && w.assignedCommanderId === normalizedNew)
      : null;

    if (other) {
      other.assignedCommanderId = oldCommanderId;
      if (!other.assignedCommanderId) other.active = false;
    }
    target.assignedCommanderId = normalizedNew;
    if (!target.assignedCommanderId) target.active = false;

    // 乗せ替え・入れ替えによる編成CAP上限／本編★Tier 4同時持ち込み上限バイパスを防止
    const deactivatedNames = [];
    const cap = this.getRosterCostCap();
    const rareLimit = this.getRareEquipLimit();
    const checkAndTrim = (w) => {
      if (!w || !w.active) return;
      const overCap = w.domain === 'army' && this.getActiveArmyRosterCost() > cap;
      const overRare = this.getActiveRareEquipCount() > rareLimit;
      if (overCap || overRare) {
        w.active = false;
        const wDef = this.getWeaponDef(w);
        const reason = overRare ? `★試作装備枠上限(${rareLimit})` : `CAP上限(${cap})`;
        deactivatedNames.push(`${wDef ? wDef.shortName : w.unitId}（${reason}）`);
      }
    };
    checkAndTrim(target);
    checkAndTrim(other);
    if (deactivatedNames.length > 0) {
      this.lastAssignNotice = `※上限超過防止のため ${deactivatedNames.join('・')} を出撃枠から自動解除しました`;
    }

    this.save();
    return true;
  }

  getRosterCostCap() {
    const lv = (this.data.hqUpgrades && this.data.hqUpgrades.maxCost) || 0;
    const extraCap = (this.data.decisionBonuses && this.data.decisionBonuses.extraCap) || 0;
    return window.TacticalGame.BASE_ROSTER_CAP + lv * 20 + extraCap;
  }

  // EX章（Stage 15 制圧後）解放判定
  isExUnlocked() {
    if (!this.data || this.data.gameMode !== 'campaign') return true;
    return (this.data.clearedStageIds || []).includes('stage_15');
  }

  // ★Tier 4 非売品レア装備の本編同時持ち込み上限（Ch.1=2 / Ch.2=3 / EX章＆フリー=無制限）
  getRareEquipLimit(stageObj) {
    if (!this.data || this.data.gameMode !== 'campaign') return Infinity;
    if ((stageObj && (stageObj.chapter || 1) >= 3) || this.isExUnlocked()) return Infinity;
    return this.isChapter2Unlocked() ? 3 : 2;
  }

  getActiveRareEquipCount() {
    if (!this.data || !this.data.ownedItems) return 0;
    const activeCmdIds = new Set(
      this.data.weapons
        .filter((w) => w.active && w.assignedCommanderId)
        .map((w) => w.assignedCommanderId)
    );
    return this.data.ownedItems.filter((it) => {
      if (!it.assignedCommanderId || !activeCmdIds.has(it.assignedCommanderId)) return false;
      const idef = window.TacticalGame.ITEMS[it.itemId];
      return Boolean(idef && idef.isRare);
    }).length;
  }

  getWeaponEffectiveCost(weapon) {
    const def = this.getWeaponDef(weapon);
    if (!def || weapon.domain !== 'army') return 0;
    const cmd = weapon.assignedCommanderId ? this.data.commanders[weapon.assignedCommanderId] : null;
    const rankInfo = cmd ? (window.TacticalGame.RANK_DEFS[cmd.rank] || window.TacticalGame.RANK_DEFS.captain) : null;
    const rankCost = rankInfo ? rankInfo.cost : 0;
    const eqItem = cmd ? this.getCommanderEquippedItem(cmd.id) : null;
    const itemCost = eqItem && eqItem.def.costMod ? eqItem.def.costMod : 0;
    return Math.max(5, def.cost + rankCost + itemCost);
  }

  // V2.0 Phase 2: 装備アイテムの兵科適性スコア算出（qwen2.5-coder:7bの叩き台を実仕様ベースで精緻化）
  scoreItemForUnit(itemDef, unitDef) {
    if (!itemDef || !unitDef) return 0;
    const id = itemDef.id;
    const cls = unitDef.baseClass || unitDef.id;
    const isUnarmed = !unitDef.attack || unitDef.attack <= 0;
    const isTier1 = (unitDef.tier || 1) === 1;
    const isFrontline = cls === 'tank' || cls === 'mech_infantry' || cls === 'infantry';
    const isSupport = cls === 'radar' || cls === 'supply' || cls === 'recon_plane';
    const isAntiAir = cls === 'aa_vehicle' || cls === 'fighter';
    const isArtillery = cls === 'artillery' || cls === 'bomber';

    if (id === 'training_booster') return isTier1 && !isUnarmed ? 95 : 10;
    if (isUnarmed) {
      if (id === 'rare_c4isr_core') return 98;
      if (id === 'night_vision') return 90;
      if (id === 'tactical_radio') return 86;
      if (id === 'field_manual_kit') return 72;
      if (id === 'light_gear') return 62;
      if (id === 'rare_guardian_crest') return 58;
      if (id === 'reactive_armor') return 50;
      return 5;
    }
    if (id === 'rare_meister_kit') return isTier1 ? 97 : 80;
    if (id === 'rare_din_jds_adapter') return cls === 'supply' ? 99 : (cls === 'tank' ? 94 : 84);
    if (id === 'rare_aegis_link') return isAntiAir ? 99 : (unitDef.canTargetAir ? 78 : 70);
    if (id === 'rare_rail_shells') return (cls === 'tank' || isArtillery) ? 98 : 82;
    if (id === 'rare_overdrive_core') return (isArtillery || cls === 'tank' || cls === 'fighter' || cls === 'bomber') ? 96 : 80;
    if (id === 'rare_hero_medal') return isFrontline ? 96 : 78;
    if (id === 'rare_guardian_crest') return (cls === 'tank' || cls === 'infantry') ? 90 : 66;
    if (id === 'rare_stealth_cloak') return (cls === 'infantry' || cls === 'mech_infantry' || cls === 'fighter') ? 92 : 68;
    if (id === 'rare_c4isr_core') return isSupport ? 98 : 72;
    if (id === 'fire_control_radar') return (isArtillery || cls === 'tank' || cls === 'fighter') ? 88 : 65;
    if (id === 'heavy_atgm_pod') return (cls === 'tank' || cls === 'mech_infantry' || cls === 'infantry') ? 86 : 45;
    if (id === 'manpads') return !unitDef.canTargetAir && isFrontline ? 84 : (isAntiAir ? 72 : 30);
    if (id === 'reactive_armor') return isFrontline ? 82 : 40;
    if (id === 'anti_tank_rifle') return cls === 'infantry' ? 78 : (cls === 'mech_infantry' ? 68 : 35);
    if (id === 'extra_ammo') return isArtillery ? 80 : 60;
    if (id === 'night_vision') return (isSupport || cls === 'infantry') ? 74 : 42;
    if (id === 'tactical_radio') return (cls === 'artillery' || cls === 'tank') ? 68 : 54;
    if (id === 'light_gear') return cls === 'infantry' ? 62 : 48;
    if (id === 'field_manual_kit') return 58;
    return 30;
  }

  // V2.0 Phase 2: 未装備アイテムを階級制限・CAP上限を厳守して空き指揮官へ一括自動装着
  autoOptimizeItems() {
    const owned = this.data.ownedItems || [];
    const freeItems = owned.filter((it) => !it.assignedCommanderId);
    if (freeItems.length === 0) return { equippedCount: 0 };

    const targets = this.data.weapons
      .filter((w) => w.assignedCommanderId && !this.getCommanderEquippedItem(w.assignedCommanderId))
      .sort((a, b) => (b.active ? 1 : 0) - (a.active ? 1 : 0));

    let equippedCount = 0;
    const cap = this.getRosterCostCap();
    const rareLimit = this.getRareEquipLimit();

    for (const w of targets) {
      const cmdId = w.assignedCommanderId;
      const unitDef = this.getWeaponDef(w);
      if (!unitDef) continue;
      let bestInst = null;
      let bestScore = -1;

      for (const it of freeItems) {
        if (it.assignedCommanderId) continue;
        const idef = window.TacticalGame.ITEMS[it.itemId];
        if (!idef) continue;
        if (!this.canCommanderEquipItem(cmdId, idef).ok) continue;
        if (idef.isRare && w.active && this.getActiveRareEquipCount() >= rareLimit) continue;
        if (w.domain === 'army' && w.active) {
          const currCost = this.getActiveArmyRosterCost();
          const newCost = currCost - this.getWeaponEffectiveCost(w) + Math.max(5, unitDef.cost + ((window.TacticalGame.RANK_DEFS[this.data.commanders[cmdId].rank] || {}).cost || 0) + (idef.costMod || 0));
          if (newCost > cap) continue;
        }
        const sc = this.scoreItemForUnit(idef, unitDef);
        if (sc > bestScore) {
          bestScore = sc;
          bestInst = it;
        }
      }

      if (bestInst) {
        bestInst.assignedCommanderId = cmdId;
        equippedCount += 1;
      }
    }

    if (equippedCount > 0) this.save();
    return { equippedCount };
  }

  getActiveArmyRosterCost() {
    return this.getActiveArmyWeapons().reduce((sum, w) => sum + this.getWeaponEffectiveCost(w), 0);
  }

  moveWeaponOrder(weaponInstanceId, direction) {
    const target = this.data.weapons.find((w) => w.instanceId === weaponInstanceId);
    if (!target) return false;
    const sameDomain = this.data.weapons.filter((w) => w.domain === target.domain);
    const localIdx = sameDomain.findIndex((w) => w.instanceId === weaponInstanceId);
    const swapLocalIdx = localIdx + direction;
    if (swapLocalIdx < 0 || swapLocalIdx >= sameDomain.length) return false;

    const partner = sameDomain[swapLocalIdx];
    const idxA = this.data.weapons.indexOf(target);
    const idxB = this.data.weapons.indexOf(partner);
    this.data.weapons[idxA] = partner;
    this.data.weapons[idxB] = target;
    this.save();
    return true;
  }

  toggleWeaponActive(weaponInstanceId) {
    const target = this.data.weapons.find((w) => w.instanceId === weaponInstanceId);
    if (!target) return { ok: false, reason: '兵器が見つかりません' };

    if (target.active) {
      const activeCount = this.data.weapons.filter((w) => w.domain === target.domain && w.active).length;
      if (activeCount <= 1) return { ok: false, reason: '最低1部隊は出撃編成に残す必要があります' };
      target.active = false;
      this.save();
      return { ok: true };
    }
    if (!target.assignedCommanderId) {
      return { ok: false, reason: '無人の兵器は出撃できません。先に指揮官を乗り換えて搭乗させてください。' };
    }
    const limit = target.domain === 'army' ? 12 : 3;
    const activeCount = this.data.weapons.filter((w) => w.domain === target.domain && w.active).length;
    if (activeCount >= limit) {
      return { ok: false, reason: `${target.domain === 'army' ? '陸軍は最大12枠' : '空軍は最大3枠'}までです。先に別の兵器を編成から外してください。` };
    }
    if (target.domain === 'army') {
      const cap = this.getRosterCostCap();
      const addCost = this.getWeaponEffectiveCost(target);
      const currentCost = this.getActiveArmyRosterCost();
      if (currentCost + addCost > cap) {
        return {
          ok: false,
          reason: `編成コストCAP(${cap})を超過します（現在${currentCost} + 追加${addCost}）。本部強化でCAPを拡張するか、軽量編成にしてください。`,
        };
      }
    }
    const eqItem = target.assignedCommanderId ? this.getCommanderEquippedItem(target.assignedCommanderId) : null;
    if (eqItem && eqItem.def && eqItem.def.isRare) {
      const rareLimit = this.getRareEquipLimit();
      if (this.getActiveRareEquipCount() >= rareLimit) {
        return {
          ok: false,
          reason: `本編の★Tier 4装備同時持ち込み上限（最大${rareLimit}個：Ch.1=2 / Ch.2=3 / EX=無制限）に達しています。`,
        };
      }
    }
    target.active = true;
    this.save();
    return { ok: true };
  }

  upgradeHQ(key) {
    if (!this.data.hqUpgrades) this.data.hqUpgrades = { maxCost: 0, hqComm: 0, hqHp: 0, fundsBonus: 0 };
    const currentLv = this.data.hqUpgrades[key] || 0;
    if (currentLv >= window.TacticalGame.MAX_UPGRADE_LEVEL) return { ok: false, reason: '既に最大レベルです' };
    const cost = window.TacticalGame.HQ_UPGRADE_COSTS[currentLv];
    if (this.data.funds < cost) return { ok: false, reason: `資金が不足しています（必要: ${cost} CR）` };
    this.data.funds -= cost;
    this.data.hqUpgrades[key] = currentLv + 1;
    this.save();
    return { ok: true, newLevel: currentLv + 1 };
  }

  buyPromotionSeal() {
    const price = window.TacticalGame.PROMOTION_SEAL_PRICE || 420;
    if (this.data.funds < price) return { ok: false, reason: `資金が不足しています（価格: ${price} CR）` };
    this.data.funds -= price;
    this.data.promotionSeals = (this.data.promotionSeals || 0) + 1;
    this.save();
    return { ok: true };
  }

  promoteCommander(commanderId) {
    const cmd = this.data.commanders[commanderId];
    if (!cmd) return { ok: false, reason: '指揮官が見つかりません' };
    const order = window.TacticalGame.RANK_ORDER;
    if (cmd.rank === 'brigadier') return { ok: false, reason: '既に特別最高階級（准将）です' };
    const currIdx = order.indexOf(cmd.rank || 'second_lt');
    if (currIdx === -1 || currIdx >= order.length - 1) return { ok: false, reason: '既に最高階級（中佐）です' };
    const reqLv = window.TacticalGame.PROMOTE_REQ_LEVEL[cmd.rank] || 2;
    if (cmd.level < reqLv) return { ok: false, reason: `昇進には Lv.${reqLv} 以上が必要です（現在 Lv.${cmd.level}）` };
    if ((this.data.promotionSeals || 0) <= 0) return { ok: false, reason: '「昇進辞令書」がありません（ショップ購入またはステージクリアで入手）' };

    const nextRankId = order[currIdx + 1];
    const nextRankDef = window.TacticalGame.RANK_DEFS[nextRankId];
    this.data.promotionSeals -= 1;
    cmd.rank = nextRankId;
    cmd.name = cmd.name.replace(/(少尉|中尉|大尉|少佐|中佐|曹長)$/, nextRankDef.label);
    this.save();
    return { ok: true, newRankLabel: nextRankDef.label, commanderName: cmd.name };
  }

  buyItem(itemId) {
    const def = window.TacticalGame.ITEMS[itemId];
    if (!def) return { ok: false, reason: '不明なアイテムです' };
    if (this.data.funds < def.price) return { ok: false, reason: `資金が不足しています（価格: ${def.price} CR）` };
    this.data.funds -= def.price;
    const inst = { itemInstId: `itm_${this.data.nextItemInstId++}`, itemId, assignedCommanderId: null };
    this.data.ownedItems.push(inst);
    this.save();
    return { ok: true, item: inst };
  }

  canCommanderEquipItem(commanderId, itemDef) {
    if (!itemDef) return { ok: true };
    const cmd = this.data.commanders[commanderId];
    if (!cmd) return { ok: false, reason: '指揮官が見つかりません' };
    const rankDef = window.TacticalGame.RANK_DEFS[cmd.rank || 'second_lt'] || window.TacticalGame.RANK_DEFS.second_lt;
    const maxTier = rankDef.maxItemTier || 1;
    const reqTier = itemDef.tier || 1;
    if (reqTier > maxTier) {
      const reqLabel = reqTier === 2 ? '中尉以上' : '大尉以上';
      return { ok: false, reason: `${cmd.name}（${rankDef.label}）は Tier ${maxTier} 装備までです（Tier ${reqTier} は${reqLabel}が必要）` };
    }
    return { ok: true };
  }

  equipItemToCommander(commanderId, itemInstId) {
    if (itemInstId) {
      const target = this.data.ownedItems.find((it) => it.itemInstId === itemInstId);
      if (target) {
        const idef = window.TacticalGame.ITEMS[target.itemId];
        const chk = this.canCommanderEquipItem(commanderId, idef);
        if (!chk.ok) return chk;
        if (idef && idef.isRare) {
          const ridingActive = this.data.weapons.some((w) => w.active && w.assignedCommanderId === commanderId);
          const alreadyRare = this.getCommanderEquippedItem(commanderId);
          const isSameOrReplacingRare = Boolean(alreadyRare && alreadyRare.def && alreadyRare.def.isRare);
          const wasOnActiveOther = Boolean(
            target.assignedCommanderId &&
            this.data.weapons.some((w) => w.active && w.assignedCommanderId === target.assignedCommanderId)
          );
          if (ridingActive && !isSameOrReplacingRare && !wasOnActiveOther) {
            const rareLimit = this.getRareEquipLimit();
            if (this.getActiveRareEquipCount() >= rareLimit) {
              return {
                ok: false,
                reason: `本編の★Tier 4装備同時持ち込み上限（最大${rareLimit}個：Ch.1=2 / Ch.2=3 / EX=無制限）に達しています。`,
              };
            }
          }
        }
      }
    }
    this.data.ownedItems.forEach((it) => {
      if (it.assignedCommanderId === commanderId) it.assignedCommanderId = null;
    });
    if (itemInstId) {
      const target = this.data.ownedItems.find((it) => it.itemInstId === itemInstId);
      if (target) target.assignedCommanderId = commanderId;
    }
    this.save();
    return { ok: true };
  }

  getCommanderEquippedItem(commanderId) {
    if (!this.data.ownedItems) return null;
    const found = this.data.ownedItems.find((it) => it.assignedCommanderId === commanderId);
    if (!found) return null;
    return { inst: found, def: window.TacticalGame.ITEMS[found.itemId] };
  }

  upgradeWeapon(weaponInstanceId, statKey) {
    const w = this.data.weapons.find((item) => item.instanceId === weaponInstanceId);
    if (!w) return { ok: false, reason: '兵器が見つかりません' };
    const def = this.getWeaponDef(w);
    const maxLv = this.getUnitMaxUpgradeLevel(def);
    if (maxLv <= 0) return { ok: false, reason: 'Tier 1 見習い兵科は改造できません。開発ツリーで上位兵科へ発展させてください。' };
    const currentLv = w.upgrades[statKey] || 0;
    if (currentLv >= maxLv) return { ok: false, reason: `この兵科(Tier ${def.tier})の改造上限は Lv.${maxLv} です` };
    const baseCost = window.TacticalGame.UPGRADE_COSTS[currentLv];
    const bonuses = this.data.decisionBonuses || {};
    const hasCh1Disc = Boolean(!this.isChapter2Unlocked() && bonuses.ch1UpgradeDiscount);
    const hasFieldDisc = Boolean(bonuses.fieldUpgradeDiscount);
    let cost = baseCost;
    if (hasCh1Disc) cost = Math.round(cost * 0.85);
    if (hasFieldDisc) cost = Math.round(cost * 0.90);
    if (this.data.funds < cost) return { ok: false, reason: `資金が不足しています（必要: ${cost} CR）` };
    this.data.funds -= cost;
    w.upgrades[statKey] = currentLv + 1;
    this.save();
    return { ok: true, newLevel: currentLv + 1 };
  }

  buyWeapon(domain, unitId) {
    const def = domain === 'army' ? window.TacticalGame.ARMY_UNITS[unitId] : window.TacticalGame.AIR_UNITS[unitId];
    if (!def) return { ok: false, reason: '不明な兵器です' };
    if (this.data.funds < def.price) return { ok: false, reason: `資金が不足しています（価格: ${def.price} CR）` };

    this.data.funds -= def.price;
    const newWeapon = {
      instanceId: `wpn_${this.data.nextInstId++}`,
      domain,
      unitId,
      assignedCommanderId: null,
      active: false,
      upgrades: { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 },
    };
    this.data.weapons.push(newWeapon);
    this.save();
    return { ok: true, weapon: newWeapon };
  }

  getSellPrice(weapon) {
    const def = this.getWeaponDef(weapon);
    let upgradeSpent = 0;
    Object.values(weapon.upgrades).forEach((lv) => {
      for (let i = 0; i < lv; i++) upgradeSpent += window.TacticalGame.UPGRADE_COSTS[i];
    });
    return Math.round(def.price * 0.6 + upgradeSpent * 0.5);
  }

  sellWeapon(weaponInstanceId) {
    const idx = this.data.weapons.findIndex((w) => w.instanceId === weaponInstanceId);
    if (idx === -1) return { ok: false, reason: '兵器が見つかりません' };
    const target = this.data.weapons[idx];
    const sameDomainCount = this.data.weapons.filter((w) => w.domain === target.domain).length;
    if (sameDomainCount <= 1) return { ok: false, reason: '最後の1機は売却できません' };

    const refund = this.getSellPrice(target);
    this.data.funds += refund;
    this.data.weapons.splice(idx, 1);

    const hasActive = this.data.weapons.some((w) => w.domain === target.domain && w.active);
    if (!hasActive) {
      const assignedFallback = this.data.weapons.find((w) => w.domain === target.domain && w.assignedCommanderId !== null);
      if (assignedFallback) {
        assignedFallback.active = true;
      } else if (target.assignedCommanderId) {
        const unmannedFallback = this.data.weapons.find((w) => w.domain === target.domain);
        if (unmannedFallback) {
          unmannedFallback.assignedCommanderId = target.assignedCommanderId;
          unmannedFallback.active = true;
        }
      }
    }
    this.save();
    return { ok: true, refund };
  }

  // 戦闘結果（獲得資金・指揮官成長・ステージクリア）をキャンペーンへ反映
  commitBattleResult(engine) {
    Object.values(engine.commanders).forEach((battleCmd) => {
      if (this.data.commanders[battleCmd.id]) {
        this.data.commanders[battleCmd.id].level = battleCmd.level;
        this.data.commanders[battleCmd.id].exp = battleCmd.exp;
      }
    });
    this.data.funds += engine.funds;

    let clearBonus = 0;
    let sealEarned = 0;
    let scoreResult = null;
    if (engine.victory) {
      const fundsLv = (this.data.hqUpgrades && this.data.hqUpgrades.fundsBonus) || 0;
      clearBonus = Math.round((engine.stage.clearBonus || 300) * (1 + fundsLv * 0.12));
      this.data.funds += clearBonus;
      this.data.promotionSeals = (this.data.promotionSeals || 0) + 1;
      sealEarned = 1;

      const hqScore = Math.round((engine.hqHp / engine.hqMaxHp) * 3000);
      const lossScore = Math.max(0, 2500 - (engine.allyLosses || 0) * 500);
      const killScore = (engine.kills || 0) * 60;
      const rescuedCount = (engine.rescueTargets || []).filter((r) => r.status === 'RESCUED').length;
      const rescueScore = rescuedCount * 1200 + (engine.objectiveBonusScore || 0);
      const totalScore = hqScore + lossScore + killScore + rescueScore;

      let rank = 'C';
      if (totalScore >= 7400 && engine.hqHp >= engine.hqMaxHp * 0.95 && (engine.allyLosses || 0) === 0) rank = 'S';
      else if (totalScore >= 5800 && engine.hqHp >= engine.hqMaxHp * 0.70) rank = 'A';
      else if (totalScore >= 4200) rank = 'B';

      if (!this.data.highScores) this.data.highScores = {};
      const prev = this.data.highScores[engine.stage.id];
      const isNewRecord = !prev || totalScore > prev.score;
      if (isNewRecord) this.data.highScores[engine.stage.id] = { score: totalScore, rank };
      scoreResult = { totalScore, rank, hqScore, lossScore, killScore, rescueScore, isNewRecord };

      const wasAlreadyCleared = this.data.clearedStageIds.includes(engine.stage.id);
      if (!wasAlreadyCleared) this.data.clearedStageIds.push(engine.stage.id);

      if (this.data.gameMode === 'campaign' && engine.stage.branchGroup && engine.stage.branchChoice) {
        if (!this.data.branchChoices) this.data.branchChoices = {};
        if (!this.data.branchChoices[engine.stage.branchGroup]) {
          this.data.branchChoices[engine.stage.branchGroup] = engine.stage.branchChoice;
        }
      }

      let tier2TicketsEarned = 0;
      let tier3BpEarned = 0;
      const tier4BpEarned = [];
      const stageItemsEarned = [];
      if (this.data.gameMode === 'campaign') {
        if (!wasAlreadyCleared) {
          if (engine.stage.id === 'stage_01') {
            this.data.tier2Tickets = (this.data.tier2Tickets || 0) + 2;
            tier2TicketsEarned = 2;
            if (!this.data.ownedItems) this.data.ownedItems = [];
            ['training_booster', 'field_manual_kit', 'light_gear'].forEach((itemId) => {
              const idef = window.TacticalGame.ITEMS[itemId];
              if (idef) {
                this.data.ownedItems.push({ itemInstId: `itm_${this.data.nextItemInstId++}`, itemId, assignedCommanderId: null });
                stageItemsEarned.push(idef);
              }
            });
          } else if (engine.stage.id === 'stage_02') {
            this.data.tier2Tickets = (this.data.tier2Tickets || 0) + 2;
            tier2TicketsEarned = 2;
          } else if (['stage_05', 'stage_06', 'stage_07', 'stage_08', 'stage_09'].includes(engine.stage.id) || (engine.stage.chapter || 1) >= 2) {
            this.data.tier3Blueprints = (this.data.tier3Blueprints || 0) + 1;
            tier3BpEarned = 1;
          }
        }
        const grantT4Bp = (bpId) => {
          if (!this.data.tier4Blueprints) this.data.tier4Blueprints = [];
          if (!this.data.tier4Blueprints.includes(bpId)) {
            this.data.tier4Blueprints.push(bpId);
            const bpDef = window.TacticalGame.TIER4_BLUEPRINTS[bpId];
            if (bpDef) tier4BpEarned.push(bpDef);
          }
        };
        if (engine.stage.id === 'stage_11a') { grantT4Bp('bp_t4_infantry'); grantT4Bp('bp_t4_mcv'); }
        else if (engine.stage.id === 'stage_11b') { grantT4Bp('bp_t4_mbt'); grantT4Bp('bp_t4_mlrs'); }
        else if (engine.stage.id === 'stage_13a') { grantT4Bp('bp_t4_sam'); grantT4Bp('bp_t4_air'); }
        else if (engine.stage.id === 'stage_13b') { grantT4Bp('bp_t4_support'); }
      }

      let alliedSurvivorsCount = null;
      let krausJoined = false;
      if (engine.stage.id === 'stage_12') {
        const alive = (engine.npcAllies || []).filter((n) => n.hp > 0).length;
        alliedSurvivorsCount = alive;
        this.data.alliedSurvivors = Math.max(this.data.alliedSurvivors || 0, alive);
        if (this.data.unlockedCommanderIds && !this.data.unlockedCommanderIds.includes('cmd_kraus')) {
          this.data.unlockedCommanderIds.push('cmd_kraus');
          krausJoined = true;
        }
        if (!this.data.ownedItems) this.data.ownedItems = [];
        if (!this.data.ownedItems.some((it) => it.itemId === 'rare_guardian_crest')) {
          this.data.ownedItems.push({ itemInstId: `itm_${this.data.nextItemInstId++}`, itemId: 'rare_guardian_crest', assignedCommanderId: 'cmd_kraus' });
          krausJoined = true;
        }
      }

      let unlockMessage = '';
      if (this.data.storyMode && engine.stage.unlockReward) {
        let newlyUnlocked = false;
        (engine.stage.unlockReward.commanders || []).forEach((cid) => {
          if (this.data.unlockedCommanderIds && !this.data.unlockedCommanderIds.includes(cid)) {
            this.data.unlockedCommanderIds.push(cid);
            newlyUnlocked = true;
          }
        });
        (engine.stage.unlockReward.units || []).forEach((uid) => {
          if (this.data.unlockedUnitIds && !this.data.unlockedUnitIds.includes(uid)) {
            this.data.unlockedUnitIds.push(uid);
            newlyUnlocked = true;
          }
        });
        if (newlyUnlocked) {
          if (engine.stage.id === 'stage_01') {
            if (this.data.developedUnitIds) {
              if (!this.data.developedUnitIds.includes('type61_tank')) this.data.developedUnitIds.push('type61_tank');
              if (!this.data.developedUnitIds.includes('f4ej_kai')) this.data.developedUnitIds.push('f4ej_kai');
            }
            if (!this.data.weapons.some((w) => w.unitId === 'type61_tank' || w.unitId === 'tank' || w.unitId === 'mbt_mk2')) {
              this.data.weapons.push({
                instanceId: `wpn_${this.data.nextInstId++}`, domain: 'army', unitId: 'type61_tank',
                assignedCommanderId: 'cmd_goda', active: true,
                upgrades: { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 },
              });
            }
            if (!this.data.weapons.some((w) => w.unitId === 'f4ej_kai' || w.unitId === 'fighter' || w.unitId === 'stealth_fighter')) {
              this.data.weapons.push({
                instanceId: `wpn_${this.data.nextInstId++}`, domain: 'air', unitId: 'f4ej_kai',
                assignedCommanderId: 'cmd_kisaragi', active: true,
                upgrades: { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 },
              });
            }
          }
          unlockMessage = engine.stage.unlockReward.message || '新たな指揮官と兵科が解放されました！';
        }
      }

      let rareItemEarned = null;
      const grantRareIfNotOwned = (itemId) => {
        if (!this.data.ownedItems) this.data.ownedItems = [];
        if (this.data.ownedItems.some((it) => it.itemId === itemId)) return null;
        this.data.ownedItems.push({ itemInstId: `itm_${this.data.nextItemInstId++}`, itemId, assignedCommanderId: null });
        return window.TacticalGame.ITEMS[itemId] || null;
      };
      if (rank === 'S') {
        if (engine.stage.id === 'stage_07') {
          const allRescued = engine.rescueTargets && engine.rescueTargets.length > 0 && engine.rescueTargets.every((r) => r.status === 'RESCUED');
          if (allRescued) rareItemEarned = grantRareIfNotOwned('rare_c4isr_core');
        } else if (engine.stage.id === 'stage_08') rareItemEarned = grantRareIfNotOwned('rare_rail_shells');
        else if (engine.stage.id === 'stage_09') rareItemEarned = grantRareIfNotOwned('rare_hero_medal');
        else if (engine.stage.id === 'stage_10') rareItemEarned = grantRareIfNotOwned('rare_overdrive_core');
        else if (engine.stage.id === 'stage_11a' || engine.stage.id === 'stage_11b') rareItemEarned = grantRareIfNotOwned('rare_stealth_cloak');
        else if (engine.stage.id === 'stage_13a' || engine.stage.id === 'stage_13b') rareItemEarned = grantRareIfNotOwned('rare_aegis_link');
      }

      const clearedIdx = window.TacticalGame.STAGES.findIndex((s) => s.id === engine.stage.id);
      const nextPlayable = this.getNextPlayableStageIndex(clearedIdx + 1);
      if (nextPlayable >= 0 && nextPlayable < window.TacticalGame.STAGES.length) {
        this.data.currentStageIndex = nextPlayable;
      }

      let justCompletedCampaign = false;
      if (this.data.gameMode === 'campaign' && (engine.stage.isFinalBossStage || this.data.clearedStageIds.includes('stage_15'))) {
        this.recordArchiveUnlock(this.data.difficulty || 'NORMAL');
        if (!this.data.campaignCleared) {
          this.data.campaignCleared = true;
          justCompletedCampaign = true;
        }
      }
      // EX-4（日独合同・規格統一実弾大演習）完全制圧時に白書EX補遺を永続解禁
      if (engine.stage.isExFinalBossStage || engine.stage.id === 'stage_ex4') {
        if (this.storage && this.storage.recordExClear) {
          this.storage.recordExClear();
        }
      }

      this.save();
      return {
        clearBonus, sealEarned, scoreResult, unlockMessage, rareItemEarned,
        justCompletedCampaign, tier2TicketsEarned, tier3BpEarned, tier4BpEarned,
        alliedSurvivorsCount, krausJoined, stageItemsEarned,
      };
    }

    this.save();
    return {
      clearBonus, sealEarned, scoreResult, unlockMessage: '', rareItemEarned: null,
      justCompletedCampaign: false, tier2TicketsEarned: 0, tier3BpEarned: 0, tier4BpEarned: [],
      alliedSurvivorsCount: null, krausJoined: false, stageItemsEarned: [],
    };
  }

  // ===== V2.0 Phase 3: インターミッション『緊急決裁トレイ』＆ 最終叙勲/表裏AAR =====
  getPendingDecision() {
    if (!this.data || this.data.gameMode !== 'campaign') return null;
    const list = window.TacticalGame.DECISIONS || [];
    const cleared = this.data.clearedStageIds || [];
    const history = this.data.decisionHistory || {};
    return list.find((d) => (
      !history[d.id] && d.triggerAfterStageIds.some((sid) => cleared.includes(sid))
    )) || null;
  }

  resolveDecision(decisionId, choiceId) {
    const list = window.TacticalGame.DECISIONS || [];
    const dec = list.find((d) => d.id === decisionId);
    if (!dec) return { ok: false, reason: '決裁案件が見つかりません' };
    if (!this.data.decisionHistory) this.data.decisionHistory = {};
    if (this.data.decisionHistory[decisionId]) return { ok: false, reason: '既に決裁済みです' };
    const ch = dec.choices.find((c) => c.id === choiceId);
    if (!ch) return { ok: false, reason: '無効な選択肢です' };

    const eff = ch.effects || {};
    if (eff.funds) {
      this.data.funds = Math.max(0, (this.data.funds || 0) + eff.funds);
    }
    if (eff.promotionSeals) {
      this.data.promotionSeals = (this.data.promotionSeals || 0) + eff.promotionSeals;
    }
    if (eff.tier3Blueprints) {
      this.data.tier3Blueprints = (this.data.tier3Blueprints || 0) + eff.tier3Blueprints;
    }
    if (eff.ch1UpgradeDiscount) {
      if (!this.data.decisionBonuses) this.data.decisionBonuses = { extraCap: 0, ch1UpgradeDiscount: 0 };
      this.data.decisionBonuses.ch1UpgradeDiscount = 1;
    }
    if (eff.nextStageMod) {
      const prev = this.data.pendingStageMods || {};
      this.data.pendingStageMods = {
        initialCostDelta: (prev.initialCostDelta || 0) + (eff.nextStageMod.initialCostDelta || 0),
        ammoRatio: eff.nextStageMod.ammoRatio !== undefined ? Math.min(prev.ammoRatio || 1.0, eff.nextStageMod.ammoRatio) : (prev.ammoRatio || 1.0),
        npcHpMult: eff.nextStageMod.npcHpMult !== undefined ? Math.max(prev.npcHpMult || 1.0, eff.nextStageMod.npcHpMult) : (prev.npcHpMult || 1.0),
      };
    }

    if (!this.data.decisionPoints) this.data.decisionPoints = { civic: 0, ministry: 0, alliance: 0, field: 0 };
    if (eff.points) {
      Object.keys(eff.points).forEach((k) => {
        this.data.decisionPoints[k] = (this.data.decisionPoints[k] || 0) + eff.points[k];
      });
    }

    this.data.decisionHistory[decisionId] = {
      title: dec.title,
      choiceId: ch.id,
      choiceLabel: ch.label,
      summary: ch.summary,
      at: new Date().toISOString(),
    };

    // ルート報酬（特別支給装備 / 大蔵省承認CAP+15）の自動付与チェック
    const unlockedRewards = [];
    const rewards = window.TacticalGame.DECISION_REWARDS || [];
    if (!this.data.decisionBonuses) this.data.decisionBonuses = { extraCap: 0, ch1UpgradeDiscount: 0 };
    if (!this.data.ownedItems) this.data.ownedItems = [];

    for (const rw of rewards) {
      if (!rw.check(this.data.decisionPoints)) continue;
      if (rw.grantItemId) {
        const already = this.data.ownedItems.some((it) => it.itemId === rw.grantItemId);
        if (!already) {
          this.data.ownedItems.push({
            itemInstId: `itm_${this.data.nextItemInstId++}`,
            itemId: rw.grantItemId,
            assignedCommanderId: null,
          });
          unlockedRewards.push(rw.label);
        }
      } else if (rw.extraCap && (this.data.decisionBonuses.extraCap || 0) < rw.extraCap) {
        this.data.decisionBonuses.extraCap = rw.extraCap;
        unlockedRewards.push(rw.label);
      } else if (rw.fieldUpgradeDiscount && !this.data.decisionBonuses.fieldUpgradeDiscount) {
        this.data.decisionBonuses.fieldUpgradeDiscount = 1;
        if (rw.promotionSeals) this.data.promotionSeals = (this.data.promotionSeals || 0) + rw.promotionSeals;
        if (rw.funds) this.data.funds = (this.data.funds || 0) + rw.funds;
        unlockedRewards.push(rw.label);
      }
    }

    this.save();
    return { ok: true, choiceLabel: ch.label, unlockedRewards };
  }

  getCommanderTitlesAndAar() {
    const sum = this.calculateCampaignFinalScore();
    const pts = (this.data && this.data.decisionPoints) || { civic: 0, ministry: 0, alliance: 0, field: 0 };
    const hist = (this.data && this.data.decisionHistory) || {};
    const entries = Object.values(hist);

    let officialMedal = '連邦防衛功労章（銀星）';
    if (sum.difficulty === 'VERY_HARD') officialMedal = '連邦大十字勲章（極限防衛特等）';
    else if (sum.difficulty === 'HARD') officialMedal = '連邦金鵄功績章（甲種）';
    else if (sum.finalScore >= 100000) officialMedal = '連邦殊勲一等章';

    let backTitle = '叩き上げの後方基地所長';
    const maxKey = Object.entries(pts).sort((a, b) => b[1] - a[1])[0];
    if (maxKey && maxKey[1] >= 2) {
      if (maxKey[0] === 'civic') backTitle = '自治邦の守り神（民間信頼特級）';
      else if (maxKey[0] === 'alliance') backTitle = 'ボルト1本の架け橋（日独調整官）';
      else if (maxKey[0] === 'ministry') backTitle = '大蔵省主計局・帳簿の魔術師';
      else if (maxKey[0] === 'field') backTitle = '現場稟議スルーの風雲児';
    }

    const stomachMeds = Math.max(12, entries.length * 9 + Math.max(0, sum.sorties - sum.totalStages) * 6 + ((pts.ministry || 0) * 4));
    const specialItems = (this.data.ownedItems || [])
      .map((it) => window.TacticalGame.ITEMS[it.itemId])
      .filter((d) => d && d.isRare)
      .map((d) => d.shortName);

    return {
      sum,
      pts,
      entries,
      officialMedal,
      backTitle,
      stomachMeds,
      specialItems,
    };
  }
};
