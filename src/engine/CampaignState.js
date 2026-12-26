// キャンペーン永続状態管理（指揮官育成・兵器所有/改造/乗り換え・資金・ステージ進行・セーブ）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.UPGRADE_COSTS = [120, 220, 350, 520, 750]; // Lv1〜Lv5の兵器改造コスト
window.TacticalGame.HQ_UPGRADE_COSTS = [200, 360, 560, 820, 1150]; // Lv1〜Lv5の本部機能強化コスト
window.TacticalGame.MAX_UPGRADE_LEVEL = 5;
window.TacticalGame.BASE_ROSTER_CAP = 160; // 基本の陸軍編成コストCAP

// 難易度定義（CASUAL / NORMAL 選択可、強くてニューゲームで HARD / VERY_HARD が解放！）
window.TacticalGame.DIFFICULTIES = {
  CASUAL: {
    id: 'CASUAL',
    label: 'CASUAL',
    desc: '入門・物語重視：敵HP/火力-25% / 通信ラグ・展開-15% / 稼ぎ出撃ペナルティなし（スコア倍率 ×0.80）',
    scoreMult: 0.80,
    enemyHpMult: 0.75,
    enemyAtkMult: 0.75,
    enemySpeedMult: 0.92,
    commDelayMult: 0.85,
    setupTimeMult: 0.85,
    ambushExtraCount: 0,
    noSortiePenalty: true,
    color: '#4ade80',
  },
  NORMAL: {
    id: 'NORMAL',
    label: 'NORMAL',
    desc: '標準難易度（スコア倍率 ×1.0）',
    scoreMult: 1.0,
    enemyHpMult: 1.0,
    enemyAtkMult: 1.0,
    enemySpeedMult: 1.0,
    commDelayMult: 1.0,
    setupTimeMult: 1.0,
    ambushExtraCount: 0,
    color: '#38bdf8',
  },
  HARD: {
    id: 'HARD',
    label: 'HARD',
    desc: '精鋭敵軍：HP+35% / 火力+25% / 速度+10% / 通信ラグ・展開+35%（スコア倍率 ×1.35）',
    scoreMult: 1.35,
    enemyHpMult: 1.35,
    enemyAtkMult: 1.25,
    enemySpeedMult: 1.10,
    commDelayMult: 1.35,
    setupTimeMult: 1.35,
    ambushExtraCount: 2,
    color: '#f59e0b',
  },
  VERY_HARD: {
    id: 'VERY_HARD',
    label: 'VERY HARD',
    desc: '極限戦線：HP+75% / 火力+50% / 速度+15% / 通信ラグ+70%・展開+65%（スコア倍率 ×1.75）',
    scoreMult: 1.75,
    enemyHpMult: 1.75,
    enemyAtkMult: 1.50,
    enemySpeedMult: 1.15,
    commDelayMult: 1.70,
    setupTimeMult: 1.65,
    ambushExtraCount: 5,
    color: '#ef4444',
  },
};

// アーケード筐体風ランキングの初期ライバル記録
window.TacticalGame.DEFAULT_RANKINGS = [
  { id: 'def_1', callsign: 'VALKYRIE', score: 138500, difficulty: 'HARD', sorties: 16, totalStages: 15, ngPlusCycle: 2, date: '2026-01-15', isDefault: true },
  { id: 'def_2', callsign: 'IRON-FOX', score: 112400, difficulty: 'NORMAL', sorties: 15, totalStages: 15, ngPlusCycle: 1, date: '2026-01-12', isDefault: true },
  { id: 'def_3', callsign: 'STRIKER7', score: 96800, difficulty: 'NORMAL', sorties: 17, totalStages: 15, ngPlusCycle: 1, date: '2026-01-10', isDefault: true },
  { id: 'def_4', callsign: 'AEGIS-HQ', score: 84200, difficulty: 'NORMAL', sorties: 19, totalStages: 15, ngPlusCycle: 1, date: '2026-01-08', isDefault: true },
  { id: 'def_5', callsign: 'ROOKIE01', score: 69500, difficulty: 'NORMAL', sorties: 22, totalStages: 15, ngPlusCycle: 1, date: '2026-01-05', isDefault: true },
];

window.TacticalGame.SAVE_SLOTS = ['free', 'camp_1', 'camp_2', 'camp_3'];

window.TacticalGame.CampaignState = class CampaignState {
  constructor() {
    this.legacyStorageKey = 'tactical_command_campaign_v1';
    this.slotPrefix = 'tactical_command_slot_v2_';
    this.rankingKey = 'tactical_command_rankings_v1';
    this.archiveUnlockKey = 'tactical_command_archive_unlock_v1';
    this.activeSlotId = 'free';
    this.migrateLegacySaveIfNeeded();
    this.loadOrInit('free');
  }

  getSlotKey(slotId) {
    return `${this.slotPrefix}${slotId}`;
  }

  // 旧バージョンの単一セーブデータがあればフリーモード枠へ自動移行
  migrateLegacySaveIfNeeded() {
    try {
      const legacyRaw = localStorage.getItem(this.legacyStorageKey);
      const freeRaw = localStorage.getItem(this.getSlotKey('free'));
      if (legacyRaw && !freeRaw) {
        const parsed = JSON.parse(legacyRaw);
        if (parsed && parsed.version === 1) {
          parsed.gameMode = parsed.storyMode ? 'campaign' : 'free';
          parsed.difficulty = parsed.difficulty || 'NORMAL';
          parsed.ngPlusCycle = parsed.ngPlusCycle || 1;
          parsed.sortieCount = parsed.sortieCount || 0;
          parsed.campaignCleared = parsed.campaignCleared || false;
          parsed.campaignResultRegistered = parsed.campaignResultRegistered || false;
          parsed.lastSavedAt = new Date().toISOString();
          const targetSlot = parsed.storyMode ? 'camp_1' : 'free';
          localStorage.setItem(this.getSlotKey(targetSlot), JSON.stringify(parsed));
        }
      }
    } catch (e) {
      // マイグレーション失敗時は無視
    }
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
      domain, // 'army' | 'air'
      unitId,
      assignedCommanderId: commanderId,
      active, // 出撃枠に編成されているか
      upgrades: {
        attack: 0,
        defense: 0,
        mobility: 0,
        comm: 0,
        recon: 0,
      },
    });

    const weapons = [
      ...window.TacticalGame.DEFAULT_ARMY_ROSTER.map((r) =>
        makeWeapon('army', r.unitId, r.commanderId, true)
      ),
      ...window.TacticalGame.DEFAULT_AIR_ROSTER.map((r) =>
        makeWeapon('air', r.unitId, r.commanderId, true)
      ),
    ];

    return {
      version: 1,
      nextInstId,
      funds: 200, // 初期軍資金（少し改造や買い替えを試せる）
      currentStageIndex: 0,
      clearedStageIds: [],
      hqUpgrades: {
        maxCost: 0,     // 編成コストCAP＆上限 +20 / Lv
        initialCost: 0, // 段階コストステージの初期コスト +3 / Lv（最大+15）
        hqDefense: 0,   // 本陣近接防御(CIWS機銃＆近接索敵) Lv1〜5
        hqComm: 0,      // 全軍通信ラグ -6% / Lv
        hqHp: 0,        // 本陣耐久 +25 / Lv
        fundsBonus: 0,  // 獲得資金 +12% / Lv
      },
      // 所有戦術アイテム（初期支給でTier 1の救済・軽量装備を2個所持）
      ownedItems: [
        { itemInstId: 'itm_1', itemId: 'training_booster', assignedCommanderId: null },
        { itemInstId: 'itm_2', itemId: 'light_gear', assignedCommanderId: null },
      ],
      nextItemInstId: 3,
      promotionSeals: 1, // 昇進辞令書（FE式クラスチェンジアイテム）
      tier2Tickets: 0, // Tier 2 特別換装チケット（開発＆換装費無料でTier1→Tier2へ即時換装）
      tier3Blueprints: 0, // Tier 3 汎用主力開発設計書
      tier4Blueprints: [], // Tier 4 兵科専用設計書ID配列
      developedUnitIds: null, // null=全開発済（フリーモード）、配列=開発済みユニットID
      gameMode: 'free', // 'free' | 'campaign'
      difficulty: 'NORMAL', // 'NORMAL' | 'HARD' | 'VERY_HARD'
      ngPlusCycle: 1, // 周回数（1=通常、2以上=強くてニューゲーム）
      sortieCount: 0, // キャンペーン総出撃回数
      campaignCleared: false, // 全ステージ制圧フラグ
      campaignResultRegistered: false, // ランキング登録済みフラグ
      branchChoices: {}, // 分岐ルート選択記録 { ch2_branch_1: 'A', ... }
      alliedSurvivors: 0, // Stage 12 同盟国軍の生存部隊数（Stage 14 前半の援軍数に反映！）
      tutFlags: {}, // 司令部チュートリアル等の閲覧・完了フラグ永続化
      pendingContinuousCarryOver: null, // Stage 14→15 連続突入時の引き継ぎ状態保全
      lastSavedAt: new Date().toISOString(),
      storyMode: false,
      unlockedCommanderIds: null, // null=全解放（通常モード）、配列=ストーリー段階解放
      unlockedUnitIds: null,
      highScores: {},    // ステージIDごとのハイスコア { score, rank }
      commanders,
      weapons,
    };
  }

  // キャンペーンモード新規開始（全員「少尉・Lv.1」＆Tier 1見習い兵科からスタートし、ツリー開発で発展！）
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
    this.data.tier2Tickets = 0; // Stage 1クリア報酬で初期部隊数分（6枚）を支給！
    this.data.tier3Blueprints = 0; // Stage 3以降で入手開始
    this.data.tier4Blueprints = [];
    this.data.ownedItems = []; // Stage 1クリア報酬でTier 1装備3種を各1個ずつ支給！
    this.data.nextItemInstId = 1;
    this.data.funds = 340;
    const initCmds = ['cmd_kurosawa', 'cmd_tachibana', 'cmd_shindo', 'cmd_minase', 'cmd_amamiya', 'cmd_sato'];
    this.data.unlockedCommanderIds = [...initCmds];
    this.data.unlockedUnitIds = null; // 兵器解放は developedUnitIds（開発ツリー）で一元管理
    this.data.developedUnitIds = ['recruit_guard', 'recruit_support', 't4_trainer'];

    Object.values(this.data.commanders).forEach((cmd) => {
      if (cmd.allySpecial) return; // 同盟国老将クラウス准将は特別階級(准将・Lv4)を保持
      cmd.rank = 'second_lt';
      cmd.name = cmd.name.replace(/(少尉|中尉|大尉|少佐|中佐|曹長)$/, '少尉');
    });

    // 初期兵器はTier 1見習い兵科（警備班×3・野戦支援班×2・T-4練習機[佐藤]×1）で構成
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

  // フリーモード新規開始（全ステージ解放・自由に検証・プレイ可能）
  startNewFreeMode() {
    this.activeSlotId = 'free';
    this.data = this.createInitialData();
    this.data.gameMode = 'free';
    this.data.storyMode = false;
    this.data.difficulty = 'NORMAL';
    this.save();
  }

  // クリアデータからの「強くてニューゲーム（NG+）」開始（難易度 HARD / VERY HARD 選択可）
  startNewGamePlus(sourceSlotId, targetSlotId, difficulty) {
    const src = this.peekSlot(sourceSlotId);
    if (!src || !src.campaignCleared) return false;
    // 上書き開始前にクリア特典解放実績を永続保存しておく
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
    // NG+では全指揮官を解放済みとし、1周目で開発・獲得した兵科・設計書を引き継いで高難度＆別ルート設計書回収へ挑める
    cloned.unlockedCommanderIds = null;
    cloned.pendingContinuousCarryOver = null;
    cloned.lastSavedAt = new Date().toISOString();

    this.activeSlotId = targetSlotId || sourceSlotId;
    this.data = this.normalizeData(cloned);
    this.save();
    return true;
  }

  // 既存互換用エイリアス
  startStoryMode() {
    this.startNewCampaign(this.activeSlotId === 'free' ? 'camp_1' : this.activeSlotId, 'NORMAL');
  }

  // 指定ステージが選択可能か（キャンペーンは1ステージずつ＆択一分岐ロック、フリーは全解放）
  isStageUnlocked(stageIdx) {
    if (this.data.gameMode !== 'campaign') return true;
    const st = window.TacticalGame.STAGES[stageIdx];
    if (!st) return false;
    // 択一分岐で既に別ルートを攻略済みならロック
    if (st.branchGroup && this.data.branchChoices && this.data.branchChoices[st.branchGroup]) {
      if (this.data.branchChoices[st.branchGroup] !== st.branchChoice) return false;
    }
    // 明示的な解放条件（requiresCleared / requiresAnyCleared）がある場合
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

  // 現在の状況で次に出撃可能なステージインデックスを返す（分岐ロック回避）
  getNextPlayableStageIndex(preferredIdx) {
    const stages = window.TacticalGame.STAGES;
    const cleared = this.data.clearedStageIds || [];
    const startIdx = Math.max(0, preferredIdx !== undefined ? preferredIdx : (this.data.currentStageIndex || 0));
    for (let i = startIdx; i < stages.length; i++) {
      if (this.isStageUnlocked(i) && !cleared.includes(stages[i].id)) {
        return i;
      }
    }
    for (let i = 0; i < stages.length; i++) {
      if (this.isStageUnlocked(i) && !cleared.includes(stages[i].id)) {
        return i;
      }
    }
    if (startIdx < stages.length && this.isStageUnlocked(startIdx)) {
      return startIdx;
    }
    for (let i = stages.length - 1; i >= 0; i--) {
      if (this.isStageUnlocked(i)) return i;
    }
    return 0;
  }

  // 分岐ロック理由を取得（UI表示用）
  isStageLockedByBranch(st) {
    if (this.data.gameMode !== 'campaign' || !st || !st.branchGroup) return false;
    const chosen = this.data.branchChoices && this.data.branchChoices[st.branchGroup];
    return Boolean(chosen && chosen !== st.branchChoice);
  }

  // 出撃回数を記録（作戦開始ボタン押下時に呼ぶ）
  recordSortie() {
    this.data.sortieCount = (this.data.sortieCount || 0) + 1;
    this.save();
  }

  // 現在の難易度定義を取得
  getDifficultyConfig() {
    const diffs = window.TacticalGame.DIFFICULTIES;
    return diffs[this.data.difficulty] || diffs.NORMAL;
  }

  // 1周のキャンペーン攻略ステージ数（択一分岐の片方分を差し引いた実質攻略数：15）
  getCampaignTargetStageCount() {
    const stages = window.TacticalGame.STAGES;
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

  // キャンペーン全制圧時の総合得点を計算
  calculateCampaignFinalScore() {
    const stages = window.TacticalGame.STAGES;
    const totalStages = this.getCampaignTargetStageCount();
    const hs = this.data.highScores || {};

    // 1. 各ステージのハイスコア合計
    let stageScoreSum = 0;
    stages.forEach((st) => {
      if (hs[st.id] && hs[st.id].score) stageScoreSum += hs[st.id].score;
    });

    // 2. 部隊育成スコア（上限 18,000pt）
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

    // 3. 本部育成スコア（上限 12,000pt）
    let hqLvSum = 0;
    Object.values(this.data.hqUpgrades || {}).forEach((lv) => { hqLvSum += lv; });
    const hqGrowthScore = Math.min(12000, hqLvSum * 400);

    // 4. 出撃効率係数（総ステージ数 ÷ 総出撃回数、最大1.0。CASUAL難易度は稼ぎ出撃ペナルティなし）
    const diffCfg = this.getDifficultyConfig();
    const sorties = Math.max(totalStages, this.data.sortieCount || totalStages);
    const efficiencyMult = diffCfg.noSortiePenalty ? 1.0 : (totalStages / sorties);

    // 5. 難易度倍率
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

  // スロット一覧の要約を取得（タイトル/ロード画面用）
  peekSlot(slotId) {
    try {
      const raw = localStorage.getItem(this.getSlotKey(slotId));
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return (parsed && parsed.version === 1 && parsed.weapons && parsed.commanders) ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  deleteSlot(slotId) {
    try {
      localStorage.removeItem(this.getSlotKey(slotId));
    } catch (e) {
      // 無視
    }
  }

  hasAnySave() {
    return window.TacticalGame.SAVE_SLOTS.some((id) => Boolean(this.peekSlot(id)));
  }

  // 全セーブスロット＆ランキングのJSONバックアップ文字列を生成
  exportAllBackup() {
    const slots = {};
    window.TacticalGame.SAVE_SLOTS.forEach((id) => {
      const d = this.peekSlot(id);
      if (d) slots[id] = d;
    });
    const payload = {
      app: 'TACTICAL_COMMAND_BACKUP_V1',
      exportedAt: new Date().toISOString(),
      slots,
      rankings: this.getRankings(),
    };
    return JSON.stringify(payload);
  }

  // JSONバックアップ文字列から全セーブスロット＆ランキングを復元
  importAllBackup(rawStr) {
    try {
      const parsed = JSON.parse((rawStr || '').trim());
      if (!parsed || parsed.app !== 'TACTICAL_COMMAND_BACKUP_V1' || !parsed.slots) {
        return { ok: false, reason: 'バックアップデータの形式が正しくありません' };
      }
      let count = 0;
      window.TacticalGame.SAVE_SLOTS.forEach((id) => {
        if (parsed.slots[id] && parsed.slots[id].weapons && parsed.slots[id].commanders) {
          localStorage.setItem(this.getSlotKey(id), JSON.stringify(this.normalizeData(parsed.slots[id])));
          count += 1;
        }
      });
      if (Array.isArray(parsed.rankings)) {
        localStorage.setItem(this.rankingKey, JSON.stringify(parsed.rankings.slice(0, 20)));
      }
      return { ok: true, count };
    } catch (e) {
      return { ok: false, reason: 'JSONの解析に失敗しました。コピー漏れがないか確認してください。' };
    }
  }

  // アーケード筐体風ランキング取得・登録
  getRankings() {
    try {
      const raw = localStorage.getItem(this.rankingKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.sort((a, b) => b.score - a.score);
        }
      }
    } catch (e) {
      // 無視
    }
    const defaults = window.TacticalGame.DEFAULT_RANKINGS.map((r) => ({ ...r }));
    try {
      localStorage.setItem(this.rankingKey, JSON.stringify(defaults));
    } catch (e) {
      // 無視
    }
    return defaults;
  }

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
    list.sort((a, b) => b.score - a.score);
    const trimmed = list.slice(0, 20);
    try {
      localStorage.setItem(this.rankingKey, JSON.stringify(trimmed));
    } catch (e) {
      // 無視
    }
    this.data.campaignResultRegistered = true;
    this.save();
    const rankPos = trimmed.findIndex((r) => r.id === entry.id) + 1;
    return { entry, rankPos };
  }

  isCommanderUnlocked(cmdId) {
    if (!this.data.unlockedCommanderIds) return true;
    return this.data.unlockedCommanderIds.includes(cmdId);
  }

  // 兵器が開発済み（ショップ購入・換装可能）か
  isUnitDeveloped(unitId) {
    if (!this.data.developedUnitIds) return true;
    return this.data.developedUnitIds.includes(unitId);
  }

  isUnitUnlocked(unitId) {
    if (!this.isUnitDeveloped(unitId)) return false;
    if (!this.data.unlockedUnitIds) return true;
    return this.data.unlockedUnitIds.includes(unitId);
  }

  // 兵器のティア別改造上限レベルを取得（Tier1:0 / Tier2:3 / Tier3:4 / Tier4:5）
  getUnitMaxUpgradeLevel(unitDef) {
    if (!unitDef) return window.TacticalGame.MAX_UPGRADE_LEVEL;
    const map = window.TacticalGame.TIER_MAX_UPGRADE || { 1: 0, 2: 3, 3: 4, 4: 5 };
    return map[unitDef.tier] !== undefined ? map[unitDef.tier] : window.TacticalGame.MAX_UPGRADE_LEVEL;
  }

  // Chapter 2 到達（Stage 9 制圧済み）かどうか
  isChapter2Unlocked() {
    if (this.data.gameMode !== 'campaign') return true;
    return (this.data.clearedStageIds || []).includes('stage_09');
  }

  // Tier 3 汎用設計書の購入（キャンペーンでは Chapter 2 到達後に購入解禁！）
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

  // 開発ツリーでの新兵器開発（ショップ購入を解禁）
  developUnit(domain, unitId) {
    const def = domain === 'army'
      ? window.TacticalGame.ARMY_UNITS[unitId]
      : window.TacticalGame.AIR_UNITS[unitId];
    if (!def) return { ok: false, reason: '不明な兵器です' };
    if (this.isUnitDeveloped(unitId)) return { ok: false, reason: '既に開発済みです' };
    if (def.treeParent && !this.isUnitDeveloped(def.treeParent)) {
      const pDef = domain === 'army'
        ? window.TacticalGame.ARMY_UNITS[def.treeParent]
        : window.TacticalGame.AIR_UNITS[def.treeParent];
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
    if (this.data.funds < devCost) {
      return { ok: false, reason: `開発資金が不足しています（必要: ${devCost} CR）` };
    }

    this.data.funds -= devCost;
    if (def.requiresTier3Bp) {
      this.data.tier3Blueprints = Math.max(0, (this.data.tier3Blueprints || 0) - 1);
    }
    if (!this.data.developedUnitIds) {
      this.data.developedUnitIds = ['recruit_guard', 'recruit_support', 't4_trainer'];
    }
    this.data.developedUnitIds.push(unitId);
    this.save();
    return { ok: true, def };
  }

  // Tier 2 特別換装チケットを使用（未開発でも手持ちのTier 1機体1機を無料でTier 2へ特例換装！※開発解放・量産には別途開発が必要）
  useTier2Ticket(weaponInstanceId, targetUnitId) {
    if ((this.data.tier2Tickets || 0) <= 0) {
      return { ok: false, reason: 'Tier 2 特別換装チケットがありません' };
    }
    const w = this.data.weapons.find((item) => item.instanceId === weaponInstanceId);
    if (!w) return { ok: false, reason: '対象兵器が見つかりません' };
    const targetDef = w.domain === 'army'
      ? window.TacticalGame.ARMY_UNITS[targetUnitId]
      : window.TacticalGame.AIR_UNITS[targetUnitId];
    if (!targetDef || targetDef.tier !== 2) {
      return { ok: false, reason: 'このチケットは Tier 2 兵科への換装専用です' };
    }
    if (targetDef.treeParent !== w.unitId) {
      return { ok: false, reason: '直系の Tier 1 見習い兵科からのみ換装できます' };
    }

    this.data.tier2Tickets -= 1;
    w.unitId = targetUnitId;
    this.save();
    return { ok: true, targetDef };
  }

  // 手持ちの下位兵器を直系上位兵器へ「換装アップグレード」（指揮官・改造レベルを引き継ぎ！）
  getRetrofitCost(weapon, targetDef) {
    const currDef = this.getWeaponDef(weapon);
    if (!currDef || !targetDef) return 9999;
    return Math.max(80, Math.round(targetDef.price - currDef.price * 0.55));
  }

  retrofitWeapon(weaponInstanceId, targetUnitId) {
    const w = this.data.weapons.find((item) => item.instanceId === weaponInstanceId);
    if (!w) return { ok: false, reason: '対象兵器が見つかりません' };
    const targetDef = w.domain === 'army'
      ? window.TacticalGame.ARMY_UNITS[targetUnitId]
      : window.TacticalGame.AIR_UNITS[targetUnitId];
    if (!targetDef) return { ok: false, reason: '換装先兵器が見つかりません' };
    if (targetDef.treeParent !== w.unitId) {
      return { ok: false, reason: '直系の上位兵科のみ換装できます' };
    }
    if (!this.isUnitDeveloped(targetUnitId)) {
      return { ok: false, reason: '先に開発ツリーでこの兵科を開発してください' };
    }
    const cost = this.getRetrofitCost(w, targetDef);
    if (this.data.funds < cost) {
      return { ok: false, reason: `換装資金が不足しています（必要: ${cost} CR）` };
    }
    this.data.funds -= cost;
    w.unitId = targetUnitId;
    this.save();
    return { ok: true, targetDef, cost };
  }

  // 既存セーブデータのマイグレーション＆正規化
  normalizeData(data) {
    if (!data.hqUpgrades) {
      data.hqUpgrades = { maxCost: 0, initialCost: 0, hqDefense: 0, hqComm: 0, hqHp: 0, fundsBonus: 0 };
    } else {
      if (data.hqUpgrades.initialCost === undefined) data.hqUpgrades.initialCost = 0;
      if (data.hqUpgrades.hqDefense === undefined) data.hqUpgrades.hqDefense = 0;
    }
    if (!data.ownedItems) {
      data.ownedItems = [
        { itemInstId: 'itm_1', itemId: 'light_gear', assignedCommanderId: null },
        { itemInstId: 'itm_2', itemId: 'anti_tank_rifle', assignedCommanderId: null },
      ];
      data.nextItemInstId = 3;
    }
    if (data.promotionSeals === undefined) data.promotionSeals = 1;
    if (data.tier2Tickets === undefined) data.tier2Tickets = 0;
    if (data.tier3Blueprints === undefined) data.tier3Blueprints = 0;
    if (!Array.isArray(data.tier4Blueprints)) data.tier4Blueprints = [];
    if (data.developedUnitIds === undefined) data.developedUnitIds = null;
    if (!data.highScores) data.highScores = {};
    if (!data.gameMode) data.gameMode = data.storyMode ? 'campaign' : 'free';
    if (!data.difficulty) data.difficulty = 'NORMAL';
    if (!data.ngPlusCycle) data.ngPlusCycle = 1;
    if (data.sortieCount === undefined) data.sortieCount = 0;
    if (data.campaignCleared === undefined) {
      data.campaignCleared = data.gameMode === 'campaign' &&
        (data.clearedStageIds || []).length >= this.getCampaignTargetStageCount();
    }
    if (data.campaignResultRegistered === undefined) data.campaignResultRegistered = false;
    if (!data.branchChoices) data.branchChoices = {};
    if (data.alliedSurvivors === undefined) data.alliedSurvivors = 0;

    // 新規追加されたフリー指揮官を既存セーブへ自動合流＆命中/回避基本値を補完
    Object.values(window.TacticalGame.COMMANDERS).forEach((cmd) => {
      if (!data.commanders[cmd.id]) {
        const copy = { ...cmd };
        if (data.storyMode && !cmd.allySpecial) {
          copy.rank = 'second_lt';
          copy.name = copy.name.replace(/(少尉|中尉|大尉|少佐|中佐|曹長)$/, '少尉');
        }
        data.commanders[cmd.id] = copy;
      } else {
        if (!data.commanders[cmd.id].rank || data.commanders[cmd.id].rank === 'sergeant') {
          data.commanders[cmd.id].rank = 'second_lt';
          data.commanders[cmd.id].name = data.commanders[cmd.id].name.replace(/曹長$/, '少尉');
        }
        if (data.commanders[cmd.id].accBonus === undefined) {
          data.commanders[cmd.id].accBonus = cmd.accBonus || 0;
          data.commanders[cmd.id].evadeBonus = cmd.evadeBonus || 0;
        }
        // 老将クラウス准将のパラメータ上方修正マイグレーション（Lv.4旧データ→Lv.10新仕様）
        if (cmd.id === 'cmd_kraus' && data.commanders[cmd.id].growthMult === undefined) {
          data.commanders[cmd.id].level = Math.max(data.commanders[cmd.id].level || 1, cmd.level);
          data.commanders[cmd.id].rank = cmd.rank;
          data.commanders[cmd.id].name = cmd.name;
          data.commanders[cmd.id].growthMult = cmd.growthMult;
          data.commanders[cmd.id].attackBonus = cmd.attackBonus;
          data.commanders[cmd.id].defenseBonus = cmd.defenseBonus;
          data.commanders[cmd.id].commSpeed = cmd.commSpeed;
          data.commanders[cmd.id].reconBonus = cmd.reconBonus;
          data.commanders[cmd.id].accBonus = cmd.accBonus;
          data.commanders[cmd.id].evadeBonus = cmd.evadeBonus;
          data.commanders[cmd.id].skillDesc = cmd.skillDesc;
        }
      }
    });
    // 重複指揮官の修正
    const seenCmds = new Set();
    data.weapons.forEach((w) => {
      if (w.assignedCommanderId) {
        if (seenCmds.has(w.assignedCommanderId)) {
          w.assignedCommanderId = null;
          w.active = false;
        } else {
          seenCmds.add(w.assignedCommanderId);
        }
      } else {
        w.active = false;
      }
    });
    return data;
  }

  loadOrInit(slotId) {
    if (slotId) this.activeSlotId = slotId;
    try {
      const raw = localStorage.getItem(this.getSlotKey(this.activeSlotId));
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.version === 1 && parsed.weapons && parsed.commanders) {
          this.data = this.normalizeData(parsed);
          this.save();
          return true;
        }
      }
    } catch (e) {
      // セーブ読み込み失敗時は初期化
    }
    this.data = this.createInitialData();
    this.data.gameMode = this.activeSlotId === 'free' ? 'free' : 'campaign';
    return false;
  }

  save() {
    try {
      this.data.lastSavedAt = new Date().toISOString();
      localStorage.setItem(this.getSlotKey(this.activeSlotId), JSON.stringify(this.data));
    } catch (e) {
      // ローカルストレージ無効環境ではスキップ
    }
  }

  resetAll() {
    if (this.data && this.data.gameMode === 'campaign') {
      this.startNewCampaign(this.activeSlotId, this.data.difficulty || 'NORMAL');
    } else {
      this.startNewFreeMode();
    }
  }

  // 兵器定義を取得
  getWeaponDef(weapon) {
    return weapon.domain === 'army'
      ? window.TacticalGame.ARMY_UNITS[weapon.unitId]
      : window.TacticalGame.AIR_UNITS[weapon.unitId];
  }

  // 出撃編成中の陸軍・空軍兵器リストを取得（必ず指揮官搭乗済みのもののみ）
  getActiveArmyWeapons() {
    return this.data.weapons.filter((w) => w.domain === 'army' && w.active && w.assignedCommanderId);
  }

  getActiveAirWeapons() {
    return this.data.weapons.filter((w) => w.domain === 'air' && w.active && w.assignedCommanderId);
  }

  // 指揮官の乗り換え（重複不可・無人化対応）
  assignCommander(weaponInstanceId, newCommanderId) {
    const target = this.data.weapons.find((w) => w.instanceId === weaponInstanceId);
    if (!target) return false;
    const normalizedNew = newCommanderId || null;
    const oldCommanderId = target.assignedCommanderId || null;
    if (oldCommanderId === normalizedNew) return false;

    if (normalizedNew) {
      // 他の兵器にその指揮官が乗っていた場合、元の兵器と入れ替える（元が無人なら元の兵器を無人＆待機に）
      const other = this.data.weapons.find(
        (w) => w.instanceId !== weaponInstanceId && w.assignedCommanderId === normalizedNew
      );
      if (other) {
        other.assignedCommanderId = oldCommanderId;
        if (!other.assignedCommanderId) {
          other.active = false;
        }
      }
    }

    target.assignedCommanderId = normalizedNew;
    if (!target.assignedCommanderId) {
      target.active = false;
    }
    this.save();
    return true;
  }

  // 陸軍編成コストCAPを取得（基本160 + 本部「兵站司令部拡張」+20/Lv）
  getRosterCostCap() {
    const lv = (this.data.hqUpgrades && this.data.hqUpgrades.maxCost) || 0;
    return window.TacticalGame.BASE_ROSTER_CAP + lv * 20;
  }

  // 単体兵器の実効出撃コスト（兵器＋指揮官階級＋装備アイテム）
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

  // 現在出撃中に編成されている陸軍部隊の合計コスト
  getActiveArmyRosterCost() {
    return this.getActiveArmyWeapons().reduce((sum, w) => sum + this.getWeaponEffectiveCost(w), 0);
  }

  // 同一軍種(陸軍/空軍)内で部隊の表示順を1つ上(-1)または下(+1)へ入れ替える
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

  // 出撃枠のON/OFF切替（陸軍は最大12枠＆編成コストCAP以内、空軍は最大3枠。無人兵器は出撃不可）
  toggleWeaponActive(weaponInstanceId) {
    const target = this.data.weapons.find((w) => w.instanceId === weaponInstanceId);
    if (!target) return { ok: false, reason: '兵器が見つかりません' };

    if (target.active) {
      const activeCount = this.data.weapons.filter((w) => w.domain === target.domain && w.active).length;
      if (activeCount <= 1) {
        return { ok: false, reason: '最低1部隊は出撃編成に残す必要があります' };
      }
      target.active = false;
      this.save();
      return { ok: true };
    } else {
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
      target.active = true;
      this.save();
      return { ok: true };
    }
  }

  // 本部機能の強化
  upgradeHQ(key) {
    if (!this.data.hqUpgrades) {
      this.data.hqUpgrades = { maxCost: 0, hqComm: 0, hqHp: 0, fundsBonus: 0 };
    }
    const currentLv = this.data.hqUpgrades[key] || 0;
    if (currentLv >= window.TacticalGame.MAX_UPGRADE_LEVEL) {
      return { ok: false, reason: '既に最大レベルです' };
    }
    const cost = window.TacticalGame.HQ_UPGRADE_COSTS[currentLv];
    if (this.data.funds < cost) {
      return { ok: false, reason: `資金が不足しています（必要: ${cost} CR）` };
    }
    this.data.funds -= cost;
    this.data.hqUpgrades[key] = currentLv + 1;
    this.save();
    return { ok: true, newLevel: currentLv + 1 };
  }

  // 昇進辞令書の購入
  buyPromotionSeal() {
    const price = window.TacticalGame.PROMOTION_SEAL_PRICE || 420;
    if (this.data.funds < price) {
      return { ok: false, reason: `資金が不足しています（価格: ${price} CR）` };
    }
    this.data.funds -= price;
    this.data.promotionSeals = (this.data.promotionSeals || 0) + 1;
    this.save();
    return { ok: true };
  }

  // 指揮官の階級昇進（FE式クラスチェンジ）
  promoteCommander(commanderId) {
    const cmd = this.data.commanders[commanderId];
    if (!cmd) return { ok: false, reason: '指揮官が見つかりません' };
    const order = window.TacticalGame.RANK_ORDER;
    if (cmd.rank === 'brigadier') {
      return { ok: false, reason: '既に特別最高階級（准将）です' };
    }
    const currIdx = order.indexOf(cmd.rank || 'second_lt');
    if (currIdx === -1 || currIdx >= order.length - 1) {
      return { ok: false, reason: '既に最高階級（中佐）です' };
    }
    const reqLv = window.TacticalGame.PROMOTE_REQ_LEVEL[cmd.rank] || 2;
    if (cmd.level < reqLv) {
      return { ok: false, reason: `昇進には Lv.${reqLv} 以上が必要です（現在 Lv.${cmd.level}）` };
    }
    if ((this.data.promotionSeals || 0) <= 0) {
      return { ok: false, reason: '「昇進辞令書」がありません（ショップ購入またはステージクリアで入手）' };
    }

    const nextRankId = order[currIdx + 1];
    const nextRankDef = window.TacticalGame.RANK_DEFS[nextRankId];
    this.data.promotionSeals -= 1;
    cmd.rank = nextRankId;
    cmd.name = cmd.name.replace(/(少尉|中尉|大尉|少佐|中佐|曹長)$/, nextRankDef.label);
    this.save();
    return { ok: true, newRankLabel: nextRankDef.label, commanderName: cmd.name };
  }

  // 戦術アイテムの購入
  buyItem(itemId) {
    const def = window.TacticalGame.ITEMS[itemId];
    if (!def) return { ok: false, reason: '不明なアイテムです' };
    if (this.data.funds < def.price) {
      return { ok: false, reason: `資金が不足しています（価格: ${def.price} CR）` };
    }
    this.data.funds -= def.price;
    const inst = {
      itemInstId: `itm_${this.data.nextItemInstId++}`,
      itemId,
      assignedCommanderId: null,
    };
    this.data.ownedItems.push(inst);
    this.save();
    return { ok: true, item: inst };
  }

  // 指揮官が指定アイテムを階級制限的に装備可能か判定（少尉:T1 / 中尉:T2 / 大尉以上:T3〜4）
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

  // 指揮官への戦術アイテム装備・付け替え（空文字で装備解除・階級ティア制限チェック付き）
  equipItemToCommander(commanderId, itemInstId) {
    if (itemInstId) {
      const target = this.data.ownedItems.find((it) => it.itemInstId === itemInstId);
      if (target) {
        const idef = window.TacticalGame.ITEMS[target.itemId];
        const chk = this.canCommanderEquipItem(commanderId, idef);
        if (!chk.ok) return chk;
      }
    }
    // まずこの指揮官が現在装備しているアイテムを外す
    this.data.ownedItems.forEach((it) => {
      if (it.assignedCommanderId === commanderId) {
        it.assignedCommanderId = null;
      }
    });
    if (itemInstId) {
      const target = this.data.ownedItems.find((it) => it.itemInstId === itemInstId);
      if (target) {
        target.assignedCommanderId = commanderId;
      }
    }
    this.save();
    return { ok: true };
  }

  // 指定指揮官が装備中のアイテム定義を取得
  getCommanderEquippedItem(commanderId) {
    if (!this.data.ownedItems) return null;
    const found = this.data.ownedItems.find((it) => it.assignedCommanderId === commanderId);
    if (!found) return null;
    return { inst: found, def: window.TacticalGame.ITEMS[found.itemId] };
  }

  // 兵器の改造（ティア別改造上限：Tier1=0 / Tier2=3 / Tier3=4 / Tier4=5）
  upgradeWeapon(weaponInstanceId, statKey) {
    const w = this.data.weapons.find((item) => item.instanceId === weaponInstanceId);
    if (!w) return { ok: false, reason: '兵器が見つかりません' };
    const def = this.getWeaponDef(w);
    const maxLv = this.getUnitMaxUpgradeLevel(def);
    if (maxLv <= 0) {
      return { ok: false, reason: 'Tier 1 見習い兵科は改造できません。開発ツリーで上位兵科へ発展させてください。' };
    }
    const currentLv = w.upgrades[statKey] || 0;
    if (currentLv >= maxLv) {
      return { ok: false, reason: `この兵科(Tier ${def.tier})の改造上限は Lv.${maxLv} です` };
    }
    const cost = window.TacticalGame.UPGRADE_COSTS[currentLv];
    if (this.data.funds < cost) {
      return { ok: false, reason: `資金が不足しています（必要: ${cost} CR）` };
    }
    this.data.funds -= cost;
    w.upgrades[statKey] = currentLv + 1;
    this.save();
    return { ok: true, newLevel: currentLv + 1 };
  }

  // 新規兵器の購入（購入直後は「無人・待機中」で格納庫へ配備）
  buyWeapon(domain, unitId) {
    const def = domain === 'army'
      ? window.TacticalGame.ARMY_UNITS[unitId]
      : window.TacticalGame.AIR_UNITS[unitId];
    if (!def) return { ok: false, reason: '不明な兵器です' };
    if (this.data.funds < def.price) {
      return { ok: false, reason: `資金が不足しています（価格: ${def.price} CR）` };
    }

    this.data.funds -= def.price;
    const newWeapon = {
      instanceId: `wpn_${this.data.nextInstId++}`,
      domain,
      unitId,
      assignedCommanderId: null, // 無人状態で納入（出撃編成タブで指揮官を乗り換える）
      active: false,
      upgrades: { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 },
    };
    this.data.weapons.push(newWeapon);
    this.save();
    return { ok: true, weapon: newWeapon };
  }

  // 兵器の売却（購入価格の60% + 改造費用の50%を返還）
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
    if (sameDomainCount <= 1) {
      return { ok: false, reason: '最後の1機は売却できません' };
    }
    const refund = this.getSellPrice(target);
    this.data.funds += refund;
    this.data.weapons.splice(idx, 1);

    // もしアクティブが0になったら同じdomainの指揮官配属済み兵器を優先して自動でアクティブに（無人兵器はアクティブ化しない）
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
    // 指揮官のレベルとEXPを反映
    Object.values(engine.commanders).forEach((battleCmd) => {
      if (this.data.commanders[battleCmd.id]) {
        this.data.commanders[battleCmd.id].level = battleCmd.level;
        this.data.commanders[battleCmd.id].exp = battleCmd.exp;
      }
    });

    // 戦闘中に獲得した資金を加算
    this.data.funds += engine.funds;

    // 勝利時はクリアボーナス＋昇進辞令書1枚支給＋戦術スコア採点＆ハイスコア記録
    let clearBonus = 0;
    let sealEarned = 0;
    let scoreResult = null;
    if (engine.victory) {
      const fundsLv = (this.data.hqUpgrades && this.data.hqUpgrades.fundsBonus) || 0;
      clearBonus = Math.round((engine.stage.clearBonus || 300) * (1 + fundsLv * 0.12));
      this.data.funds += clearBonus;
      this.data.promotionSeals = (this.data.promotionSeals || 0) + 1;
      sealEarned = 1;

      // 戦術スコア採点（目標破壊・超兵器撃破ボーナス込み）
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
      if (isNewRecord) {
        this.data.highScores[engine.stage.id] = { score: totalScore, rank };
      }
      scoreResult = { totalScore, rank, hqScore, lossScore, killScore, rescueScore, isNewRecord };

      const wasAlreadyCleared = this.data.clearedStageIds.includes(engine.stage.id);
      if (!wasAlreadyCleared) {
        this.data.clearedStageIds.push(engine.stage.id);
      }
      // 択一分岐ルートを記録（もう片方の分岐は今周回ではロックされる）
      if (this.data.gameMode === 'campaign' && engine.stage.branchGroup && engine.stage.branchChoice) {
        if (!this.data.branchChoices) this.data.branchChoices = {};
        if (!this.data.branchChoices[engine.stage.branchGroup]) {
          this.data.branchChoices[engine.stage.branchGroup] = engine.stage.branchChoice;
        }
      }

      // 設計書・特別換装チケット・Stage 1 Tier 1装備ドロップ処理
      let tier2TicketsEarned = 0;
      let tier3BpEarned = 0;
      const tier4BpEarned = [];
      const stageItemsEarned = [];
      if (this.data.gameMode === 'campaign') {
        if (!wasAlreadyCleared) {
          if (engine.stage.id === 'stage_01') {
            this.data.tier2Tickets = (this.data.tier2Tickets || 0) + 2; // 厳選2枚！
            tier2TicketsEarned = 2;
            // Tier 1 装備3種を各1個ずつ支給！
            if (!this.data.ownedItems) this.data.ownedItems = [];
            ['training_booster', 'field_manual_kit', 'light_gear'].forEach((itemId) => {
              const idef = window.TacticalGame.ITEMS[itemId];
              if (idef) {
                this.data.ownedItems.push({
                  itemInstId: `itm_${this.data.nextItemInstId++}`,
                  itemId,
                  assignedCommanderId: null,
                });
                stageItemsEarned.push(idef);
              }
            });
          } else if (engine.stage.id === 'stage_02') {
            this.data.tier2Tickets = (this.data.tier2Tickets || 0) + 2; // 計4枚に絞り込み
            tier2TicketsEarned = 2;
          } else if (['stage_05', 'stage_06', 'stage_07', 'stage_08'].includes(engine.stage.id)) {
            // Chapter 1 では Stage 5〜8 の4ステージ限定で Tier 3 設計書ドロップ（計4個）
            this.data.tier3Blueprints = (this.data.tier3Blueprints || 0) + 1;
            tier3BpEarned = 1;
          } else if (engine.stage.id === 'stage_09') {
            // Ch.1 ラスト試作超兵器撃破：Ch.2 解放＆Tier 3 設計書×1
            this.data.tier3Blueprints = (this.data.tier3Blueprints || 0) + 1;
            tier3BpEarned = 1;
          } else if ((engine.stage.chapter || 1) >= 2) {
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
        if (engine.stage.id === 'stage_11a') {
          grantT4Bp('bp_t4_infantry');
          grantT4Bp('bp_t4_mcv');
        } else if (engine.stage.id === 'stage_11b') {
          grantT4Bp('bp_t4_mbt');
          grantT4Bp('bp_t4_mlrs');
        } else if (engine.stage.id === 'stage_13a') {
          grantT4Bp('bp_t4_sam');
          grantT4Bp('bp_t4_air');
        } else if (engine.stage.id === 'stage_13b') {
          grantT4Bp('bp_t4_support');
        }
      }

      // Stage 12 同盟国救援作戦：生存した同盟国部隊数を記録＆老将軍クラウス准将（専用レア装備付き）が正式加入！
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
        // 老将軍専用の非売品レア装備を未所持なら支給＆クラウス准将へ自動装備
        if (!this.data.ownedItems) this.data.ownedItems = [];
        if (!this.data.ownedItems.some((it) => it.itemId === 'rare_guardian_crest')) {
          this.data.ownedItems.push({
            itemInstId: `itm_${this.data.nextItemInstId++}`,
            itemId: 'rare_guardian_crest',
            assignedCommanderId: 'cmd_kraus',
          });
          krausJoined = true;
        }
      }
      // ストーリーモード時の新指揮官・新兵科の段階的解放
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
          // Stage 1クリア時は増援で駆けつけた剛田の61式戦車(Tier2)＆如月のF-4EJ改(Tier2)を自軍へ正式配備＆開発解放！
          if (engine.stage.id === 'stage_01') {
            if (this.data.developedUnitIds) {
              if (!this.data.developedUnitIds.includes('type61_tank')) this.data.developedUnitIds.push('type61_tank');
              if (!this.data.developedUnitIds.includes('f4ej_kai')) this.data.developedUnitIds.push('f4ej_kai');
            }
            const hasTank = this.data.weapons.some((w) => w.unitId === 'type61_tank' || w.unitId === 'tank' || w.unitId === 'mbt_mk2');
            if (!hasTank) {
              this.data.weapons.push({
                instanceId: `wpn_${this.data.nextInstId++}`,
                domain: 'army',
                unitId: 'type61_tank',
                assignedCommanderId: 'cmd_goda',
                active: true,
                upgrades: { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 },
              });
            }
            const hasFighter = this.data.weapons.some((w) => w.unitId === 'f4ej_kai' || w.unitId === 'fighter' || w.unitId === 'stealth_fighter');
            if (!hasFighter) {
              this.data.weapons.push({
                instanceId: `wpn_${this.data.nextInstId++}`,
                domain: 'air',
                unitId: 'f4ej_kai',
                assignedCommanderId: 'cmd_kisaragi',
                active: true,
                upgrades: { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 },
              });
            }
          }
          unlockMessage = engine.stage.unlockReward.message || '新たな指揮官と兵科が解放されました！';
        }
      }
      // 非売品レア装備（Tier 4）の獲得判定（原則 Sランククリア前提！）
      let rareItemEarned = null;
      const isRankS = rank === 'S';
      const grantRareIfNotOwned = (itemId) => {
        if (!this.data.ownedItems) this.data.ownedItems = [];
        if (this.data.ownedItems.some((it) => it.itemId === itemId)) return null;
        this.data.ownedItems.push({
          itemInstId: `itm_${this.data.nextItemInstId++}`,
          itemId,
          assignedCommanderId: null,
        });
        return window.TacticalGame.ITEMS[itemId] || null;
      };

      if (isRankS) {
        if (engine.stage.id === 'stage_07') {
          const allRescued = engine.rescueTargets && engine.rescueTargets.length > 0 &&
            engine.rescueTargets.every((r) => r.status === 'RESCUED');
          if (allRescued) rareItemEarned = grantRareIfNotOwned('rare_c4isr_core');
        } else if (engine.stage.id === 'stage_08') {
          rareItemEarned = grantRareIfNotOwned('rare_rail_shells');
        } else if (engine.stage.id === 'stage_09') {
          rareItemEarned = grantRareIfNotOwned('rare_hero_medal');
        } else if (engine.stage.id === 'stage_10') {
          rareItemEarned = grantRareIfNotOwned('rare_overdrive_core');
        } else if (engine.stage.id === 'stage_11a' || engine.stage.id === 'stage_11b') {
          rareItemEarned = grantRareIfNotOwned('rare_stealth_cloak');
        } else if (engine.stage.id === 'stage_13a' || engine.stage.id === 'stage_13b') {
          rareItemEarned = grantRareIfNotOwned('rare_aegis_link');
        }
      }

      const clearedIdx = window.TacticalGame.STAGES.findIndex((s) => s.id === engine.stage.id);
      const nextPlayable = this.getNextPlayableStageIndex(clearedIdx + 1);
      if (nextPlayable >= 0 && nextPlayable < window.TacticalGame.STAGES.length) {
        this.data.currentStageIndex = nextPlayable;
      }

      // キャンペーンモードで最終決戦・後半（Stage 15：完成型超兵器 Mk.II）を制圧したか判定
      let justCompletedCampaign = false;
      if (
        this.data.gameMode === 'campaign' &&
        (engine.stage.isFinalBossStage || this.data.clearedStageIds.includes('stage_15'))
      ) {
        this.recordArchiveUnlock(this.data.difficulty || 'NORMAL');
        if (!this.data.campaignCleared) {
          this.data.campaignCleared = true;
          justCompletedCampaign = true;
        }
      }

      this.save();
      return { clearBonus, sealEarned, scoreResult, unlockMessage, rareItemEarned, justCompletedCampaign, tier2TicketsEarned, tier3BpEarned, tier4BpEarned, alliedSurvivorsCount, krausJoined, stageItemsEarned };
    }

    this.save();
    return { clearBonus, sealEarned, scoreResult, unlockMessage: '', rareItemEarned: null, justCompletedCampaign: false, tier2TicketsEarned: 0, tier3BpEarned: 0, tier4BpEarned: [], alliedSurvivorsCount: null, krausJoined: false, stageItemsEarned: [] };
  }

  // クリア後特典資料（防衛白書）の2段階解放実績を永続記録する
  recordArchiveUnlock(difficulty) {
    try {
      const prev = this.readArchiveUnlockStorage();
      const diff = difficulty || 'NORMAL';
      const isHard = diff === 'HARD' || diff === 'VERY_HARD';
      const rankOrder = { NORMAL: 1, HARD: 2, VERY_HARD: 3 };
      const bestDiff = (!prev.bestDifficulty || (rankOrder[diff] || 1) > (rankOrder[prev.bestDifficulty] || 0))
        ? diff
        : prev.bestDifficulty;
      const next = {
        normalCleared: true,
        hardCleared: Boolean(prev.hardCleared || isHard),
        bestDifficulty: bestDiff,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(this.archiveUnlockKey, JSON.stringify(next));
      this.syncMultiverseTd(next.normalCleared, next.hardCleared);
    } catch (e) {
      // ストレージ書き込み不可時は無視
    }
  }

  syncMultiverseTd(cleared, hard) {
    if (!cleared) return;
    try {
      const key = 'mor826_multiverse_v1';
      const empty = { taisei: { cleared: false, ritsuryo: false }, td: { cleared: false, hard: false }, cic: { cleared: false, hard: false } };
      const raw = localStorage.getItem(key);
      const st = raw ? Object.assign({}, empty, JSON.parse(raw)) : empty;
      st.td = Object.assign({ cleared: false, hard: false }, st.td, {
        cleared: true,
        hard: Boolean((st.td && st.td.hard) || hard),
        updatedAt: Date.now(),
      });
      localStorage.setItem(key, JSON.stringify(st));
    } catch (e) {}
  }

  readArchiveUnlockStorage() {
    try {
      const raw = localStorage.getItem(this.archiveUnlockKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            normalCleared: Boolean(parsed.normalCleared),
            hardCleared: Boolean(parsed.hardCleared),
            bestDifficulty: parsed.bestDifficulty || null,
          };
        }
      }
    } catch (e) {
      // 読み込み失敗時は初期状態
    }
    return { normalCleared: false, hardCleared: false, bestDifficulty: null };
  }

  // 永続記録＋全セーブスロットを走査して2段階解放状態（NORMAL通常版 / HARD以上機密版）を返す
  getArchiveUnlockState() {
    const state = this.readArchiveUnlockStorage();
    const rankOrder = { NORMAL: 1, HARD: 2, VERY_HARD: 3 };
    const mergeClear = (diff) => {
      const d = diff || 'NORMAL';
      state.normalCleared = true;
      if (d === 'HARD' || d === 'VERY_HARD') state.hardCleared = true;
      if (!state.bestDifficulty || (rankOrder[d] || 1) > (rankOrder[state.bestDifficulty] || 0)) {
        state.bestDifficulty = d;
      }
    };

    if (this.data && this.data.campaignCleared) {
      mergeClear(this.data.difficulty);
    }
    if (state.normalCleared) {
      this.syncMultiverseTd(state.normalCleared, state.hardCleared);
    }
    window.TacticalGame.SAVE_SLOTS.forEach((slotId) => {
      const slot = this.peekSlot(slotId);
      if (slot && slot.campaignCleared) {
        mergeClear(slot.difficulty);
      }
    });
    return state;
  }

  // ===== 三部作マルチバース連動・ランキング登録特典（ArchiveModal遅延ロード前でも常時利用可能） =====
  static isDebugPreview() {
    try {
      const sp = new URLSearchParams(window.location.search);
      return sp.get('debug') === '1' || sp.get('multiverse') === 'all';
    } catch (e) { return false; }
  }

  static markTdRanked() {
    try {
      localStorage.setItem('td_rank_submitted', '1');
      const key = 'mor826_multiverse_v1';
      const empty = { taisei: { cleared: false, ritsuryo: false }, td: { cleared: false, hard: false }, cic: { cleared: false, hard: false } };
      const raw = localStorage.getItem(key);
      const st = raw ? Object.assign({}, empty, JSON.parse(raw)) : empty;
      st.td = Object.assign({ cleared: false, hard: false }, st.td, { ranked: true, updatedAt: Date.now() });
      localStorage.setItem(key, JSON.stringify(st));
    } catch (e) {}
  }

  static getMultiverseState() {
    const empty = { taisei: { cleared: false, ritsuryo: false }, td: { cleared: false, hard: false }, cic: { cleared: false, hard: false } };
    if (CampaignState.isDebugPreview()) {
      return {
        taisei: { cleared: true, ritsuryo: true },
        td: { cleared: true, hard: true },
        cic: { cleared: true, hard: true },
        allCleared: true,
        debug: true,
      };
    }
    try {
      const raw = localStorage.getItem('mor826_multiverse_v1');
      if (!raw) return Object.assign({}, empty, { allCleared: false, debug: false });
      const p = JSON.parse(raw);
      const st = {
        taisei: Object.assign({ cleared: false, ritsuryo: false }, p && p.taisei),
        td: Object.assign({ cleared: false, hard: false }, p && p.td),
        cic: Object.assign({ cleared: false, hard: false }, p && p.cic),
      };
      return Object.assign({}, st, { allCleared: Boolean(st.taisei.cleared && st.td.cleared && st.cic.cleared), debug: false });
    } catch (e) {
      return Object.assign({}, empty, { allCleared: false, debug: false });
    }
  }

  static renderMultiverseBadgeHtml() {
    const mv = CampaignState.getMultiverseState();
    const pill = (ok, star, label, color) => {
      const bg = ok ? (star ? 'rgba(234,179,8,0.22)' : 'rgba(56,189,248,0.16)') : 'rgba(30,41,59,0.7)';
      const bd = ok ? (star ? '#eab308' : color) : '#475569';
      const tx = ok ? (star ? '#fef08a' : '#e2e8f0') : '#64748b';
      return `<span style="display:inline-block;padding:2px 8px;border-radius:999px;border:1px solid ${bd};background:${bg};color:${tx};font-size:11px;font-weight:700;">${ok ? (star ? '★' : '✓') : '○'} ${label}</span>`;
    };
    const titleTag = mv.allCleared
      ? `<span style="display:inline-block;padding:2px 9px;border-radius:999px;border:1px solid #f59e0b;background:linear-gradient(90deg,rgba(180,83,9,0.45),rgba(126,34,206,0.45));color:#fef08a;font-size:11px;font-weight:700;">🌌 三世界線・統治OS観測者（全踏破）</span>`
      : '';
    return `
      <div style="display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;margin:10px 0 4px;">
        <span style="font-size:11px;color:#94a3b8;font-weight:700;">🌐 三部作踏破：</span>
        ${pill(mv.taisei.cleared, mv.taisei.ritsuryo, '1840分岐 [ERE]', '#f472b6')}
        ${pill(mv.td.cleared, mv.td.hard, '世界線B [JPN]', '#38bdf8')}
        ${pill(mv.cic.cleared, mv.cic.hard, '世界線C [CIC]', '#c084fc')}
        ${titleTag}
      </div>
    `;
  }
};
