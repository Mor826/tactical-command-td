// G2共通セーブ・マイグレーション・ランキング・7作品マルチバース連動基盤（Storage.js）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.Storage = {
  LEGACY_KEY: 'tactical_command_campaign_v1',
  SLOT_PREFIX: 'tactical_command_slot_v2_',
  RANKING_KEY: 'tactical_command_rankings_v1',
  ARCHIVE_UNLOCK_KEY: 'tactical_command_archive_unlock_v1',
  AUTO_PAUSE_KEY: 'tactical_command_autopause_v1',
  MULTIVERSE_KEY: 'mor826_multiverse_v1',
  BACKUP_APP_ID: 'TACTICAL_COMMAND_BACKUP_V1',

  getSlotKey(slotId) {
    return `${this.SLOT_PREFIX}${slotId}`;
  },

  // 旧バージョンの単一セーブデータ（v1）があれば4スロット制（v2_）へ自動マイグレーション
  migrateLegacySaveIfNeeded() {
    try {
      const legacyRaw = localStorage.getItem(this.LEGACY_KEY);
      const freeRaw = localStorage.getItem(this.getSlotKey('free'));
      if (legacyRaw && !freeRaw) {
        const parsed = JSON.parse(legacyRaw);
        if (parsed && parsed.version === 1) {
          parsed.schemaVersion = window.TacticalGame.Config.SCHEMA_VERSION;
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
    } catch (_e) {
      // マイグレーション失敗時は無視
    }
  },

  // セーブオブジェクトが有効か検証（v1.5セーブ version:1 および V2.0 schemaVersion:2 の双方を受理）
  isValidSlotPayload(parsed) {
    return Boolean(
      parsed &&
      typeof parsed === 'object' &&
      (parsed.version === 1 || parsed.schemaVersion >= 1) &&
      Array.isArray(parsed.weapons) &&
      parsed.commanders &&
      typeof parsed.commanders === 'object'
    );
  },

  // 既存セーブデータのマイグレーション＆欠損フィールド正規化（v1.5.2 → V2.0 完全互換）
  normalizeSlotData(data, targetStageCount) {
    data.version = 1; // 万が一旧版で開いた際の安全互換のため保持
    data.schemaVersion = window.TacticalGame.Config.SCHEMA_VERSION;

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
      const reqCount = targetStageCount || 15;
      data.campaignCleared = data.gameMode === 'campaign' &&
        (data.clearedStageIds || []).length >= reqCount;
    }
    if (data.campaignResultRegistered === undefined) data.campaignResultRegistered = false;
    if (!data.branchChoices) data.branchChoices = {};
    if (data.alliedSurvivors === undefined) data.alliedSurvivors = 0;
    if (!data.tutFlags) data.tutFlags = {};
    // V2.0 拡張用フィールド（インターミッション決裁履歴・傾向ポイント・ルート報酬・次戦補正）の初期枠補完
    if (!data.decisionHistory) data.decisionHistory = {};
    if (!data.decisionPoints) data.decisionPoints = { civic: 0, ministry: 0, alliance: 0, field: 0 };
    if (!data.decisionBonuses) data.decisionBonuses = { extraCap: 0, ch1UpgradeDiscount: 0, fieldUpgradeDiscount: 0 };
    if (data.decisionBonuses.fieldUpgradeDiscount === undefined) data.decisionBonuses.fieldUpgradeDiscount = 0;
    if (data.pendingStageMods === undefined) data.pendingStageMods = null;

    // 新規追加されたフリー指揮官を既存セーブへ自動合流＆命中/回避基本値を補完
    Object.values(window.TacticalGame.COMMANDERS || {}).forEach((cmd) => {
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
        // 老将クラウス准将の旧セーブマイグレーション（V2.0.1：常に最新通信プロトコルラグ＆説明文を同期）
        if (cmd.id === 'cmd_kraus') {
          if (data.commanders[cmd.id].growthMult === undefined) {
            data.commanders[cmd.id].level = Math.max(data.commanders[cmd.id].level || 1, cmd.level);
            data.commanders[cmd.id].rank = cmd.rank;
            data.commanders[cmd.id].name = cmd.name;
            data.commanders[cmd.id].growthMult = cmd.growthMult;
            data.commanders[cmd.id].attackBonus = cmd.attackBonus;
            data.commanders[cmd.id].defenseBonus = cmd.defenseBonus;
            data.commanders[cmd.id].reconBonus = cmd.reconBonus;
            data.commanders[cmd.id].accBonus = cmd.accBonus;
            data.commanders[cmd.id].evadeBonus = cmd.evadeBonus;
          }
          data.commanders[cmd.id].commSpeed = cmd.commSpeed;
          data.commanders[cmd.id].protocolDelayMult = cmd.protocolDelayMult;
          data.commanders[cmd.id].skillDesc = cmd.skillDesc;
        }
      }
    });

    // 重複指揮官割り当ての整合性補正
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
  },

  peekSlot(slotId) {
    try {
      const raw = localStorage.getItem(this.getSlotKey(slotId));
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return this.isValidSlotPayload(parsed) ? parsed : null;
    } catch (_e) {
      return null;
    }
  },

  saveSlot(slotId, data) {
    try {
      data.version = 1;
      data.schemaVersion = window.TacticalGame.Config.SCHEMA_VERSION;
      data.lastSavedAt = new Date().toISOString();
      localStorage.setItem(this.getSlotKey(slotId), JSON.stringify(data));
    } catch (_e) {
      // localStorage無効環境ではスキップ
    }
  },

  deleteSlot(slotId) {
    try {
      localStorage.removeItem(this.getSlotKey(slotId));
    } catch (_e) {}
  },

  hasAnySave() {
    return window.TacticalGame.SAVE_SLOTS.some((id) => Boolean(this.peekSlot(id)));
  },

  // 全セーブスロット＆ランキングのJSONバックアップ文字列を生成
  exportAllBackup() {
    const slots = {};
    window.TacticalGame.SAVE_SLOTS.forEach((id) => {
      const d = this.peekSlot(id);
      if (d) slots[id] = d;
    });
    return JSON.stringify({
      app: this.BACKUP_APP_ID,
      schemaVersion: window.TacticalGame.Config.SCHEMA_VERSION,
      exportedAt: new Date().toISOString(),
      slots,
      rankings: this.getRankings(),
    });
  },

  // JSONバックアップ文字列から全セーブスロット＆ランキングを復元
  importAllBackup(rawStr, targetStageCount) {
    try {
      const parsed = JSON.parse((rawStr || '').trim());
      if (!parsed || parsed.app !== this.BACKUP_APP_ID || !parsed.slots) {
        return { ok: false, reason: 'バックアップデータの形式が正しくありません' };
      }
      let count = 0;
      window.TacticalGame.SAVE_SLOTS.forEach((id) => {
        if (this.isValidSlotPayload(parsed.slots[id])) {
          const norm = this.normalizeSlotData(parsed.slots[id], targetStageCount);
          this.saveSlot(id, norm);
          count += 1;
        }
      });
      if (Array.isArray(parsed.rankings)) {
        localStorage.setItem(this.RANKING_KEY, JSON.stringify(parsed.rankings.slice(0, 20)));
      }
      return { ok: true, count };
    } catch (_e) {
      return { ok: false, reason: 'JSONの解析に失敗しました。コピー漏れがないか確認してください。' };
    }
  },

  // ローカルランキング取得・登録
  getRankings() {
    try {
      const raw = localStorage.getItem(this.RANKING_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.sort((a, b) => b.score - a.score);
        }
      }
    } catch (_e) {}
    const defaults = window.TacticalGame.DEFAULT_RANKINGS.map((r) => ({ ...r }));
    try {
      localStorage.setItem(this.RANKING_KEY, JSON.stringify(defaults));
    } catch (_e) {}
    return defaults;
  },

  saveRankings(list) {
    const trimmed = list.sort((a, b) => b.score - a.score).slice(0, 20);
    try {
      localStorage.setItem(this.RANKING_KEY, JSON.stringify(trimmed));
    } catch (_e) {}
    return trimmed;
  },

  // 防衛白書の2段階解放実績ストレージ操作
  readArchiveUnlockStorage() {
    try {
      const raw = localStorage.getItem(this.ARCHIVE_UNLOCK_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            normalCleared: Boolean(parsed.normalCleared),
            hardCleared: Boolean(parsed.hardCleared),
            exCleared: Boolean(parsed.exCleared),
            bestDifficulty: parsed.bestDifficulty || null,
          };
        }
      }
    } catch (_e) {}
    return { normalCleared: false, hardCleared: false, exCleared: false, bestDifficulty: null };
  },

  recordExClear() {
    try {
      const prev = this.readArchiveUnlockStorage();
      const next = {
        normalCleared: true,
        hardCleared: Boolean(prev.hardCleared),
        exCleared: true,
        bestDifficulty: prev.bestDifficulty || 'NORMAL',
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(this.ARCHIVE_UNLOCK_KEY, JSON.stringify(next));
    } catch (_e) {}
  },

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
        exCleared: Boolean(prev.exCleared),
        bestDifficulty: bestDiff,
        updatedAt: new Date().toISOString(),
      };
      localStorage.setItem(this.ARCHIVE_UNLOCK_KEY, JSON.stringify(next));
      this.syncMultiverseTd(next.normalCleared, next.hardCleared);
    } catch (_e) {}
  },

  // 危機時オートポーズ設定の読み込み・保存
  loadAutoPauseSettings() {
    const defaults = { airstrike: true, lowHp: true, outOfAmmo: true };
    try {
      const raw = localStorage.getItem(this.AUTO_PAUSE_KEY);
      if (!raw) return defaults;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          airstrike: parsed.airstrike !== undefined ? Boolean(parsed.airstrike) : true,
          lowHp: parsed.lowHp !== undefined ? Boolean(parsed.lowHp) : true,
          outOfAmmo: parsed.outOfAmmo !== undefined ? Boolean(parsed.outOfAmmo) : true,
        };
      }
    } catch (_e) {}
    return defaults;
  },

  saveAutoPauseSettings(settings) {
    try {
      const clean = {
        airstrike: Boolean(settings && settings.airstrike),
        lowHp: Boolean(settings && settings.lowHp),
        outOfAmmo: Boolean(settings && settings.outOfAmmo),
      };
      localStorage.setItem(this.AUTO_PAUSE_KEY, JSON.stringify(clean));
    } catch (_e) {}
  },

  // ===== シリーズ7作品マルチバース連動（他作のセーブ状態を一切破壊せずマージ更新） =====
  isDebugPreview() {
    try {
      const sp = new URLSearchParams(window.location.search);
      return sp.get('debug') === '1' || sp.get('multiverse') === 'all';
    } catch (_e) {
      return false;
    }
  },

  syncMultiverseTd(cleared, hard) {
    if (!cleared) return;
    try {
      const raw = localStorage.getItem(this.MULTIVERSE_KEY);
      const st = raw ? JSON.parse(raw) : {};
      st.td = Object.assign({ cleared: false, hard: false }, st.td, {
        cleared: true,
        hard: Boolean((st.td && st.td.hard) || hard),
        updatedAt: Date.now(),
      });
      localStorage.setItem(this.MULTIVERSE_KEY, JSON.stringify(st));
    } catch (_e) {}
  },

  markTdRanked() {
    try {
      localStorage.setItem('td_rank_submitted', '1');
      const raw = localStorage.getItem(this.MULTIVERSE_KEY);
      const st = raw ? JSON.parse(raw) : {};
      st.td = Object.assign({ cleared: false, hard: false }, st.td, {
        ranked: true,
        updatedAt: Date.now(),
      });
      localStorage.setItem(this.MULTIVERSE_KEY, JSON.stringify(st));
    } catch (_e) {}
  },

  getMultiverseState() {
    const empty = {
      taisei: { cleared: false, ritsuryo: false },
      td: { cleared: false, hard: false },
      cic: { cleared: false, hard: false },
      labScale: { cleared: false, hard: false },
      gungitaku: { cleared: false, highVirtue: false, hard: false },
      senbatsu: { cleared: false, won: false, champion: false },
      honchoRice: { cleared: false, rankS: false, hardCleared: false },
    };
    if (this.isDebugPreview()) {
      return {
        taisei: { cleared: true, ritsuryo: true },
        td: { cleared: true, hard: true },
        cic: { cleared: true, hard: true },
        labScale: { cleared: true, hard: true },
        gungitaku: { cleared: true, highVirtue: true, hard: true },
        senbatsu: { cleared: true, won: true, champion: true },
        honchoRice: { cleared: true, rankS: true, hardCleared: true },
        allCleared: true,
        debug: true,
      };
    }
    try {
      const raw = localStorage.getItem(this.MULTIVERSE_KEY);
      if (!raw) return Object.assign({}, empty, { allCleared: false, debug: false });
      const p = JSON.parse(raw) || {};
      const st = Object.assign({}, p, {
        taisei: Object.assign({}, empty.taisei, p.taisei),
        td: Object.assign({}, empty.td, p.td),
        cic: Object.assign({}, empty.cic, p.cic),
        labScale: Object.assign({}, empty.labScale, p.labScale),
        gungitaku: Object.assign({}, empty.gungitaku, p.gungitaku),
        senbatsu: Object.assign({}, empty.senbatsu, p.senbatsu),
        honchoRice: Object.assign({}, empty.honchoRice, p.honchoRice),
      });
      return Object.assign(st, {
        allCleared: Boolean(st.taisei.cleared && st.td.cleared && st.cic.cleared),
        debug: false,
      });
    } catch (_e) {
      return Object.assign({}, empty, { allCleared: false, debug: false });
    }
  },

  renderMultiverseBadgeHtml() {
    const mv = this.getMultiverseState();
    const pill = (ok, star, label, color) => {
      const bg = ok ? (star ? 'rgba(234,179,8,0.22)' : 'rgba(56,189,248,0.16)') : 'rgba(30,41,59,0.7)';
      const bd = ok ? (star ? '#eab308' : color) : '#475569';
      const tx = ok ? (star ? '#fef08a' : '#e2e8f0') : '#64748b';
      return `<span style="display:inline-block;padding:2px 8px;border-radius:999px;border:1px solid ${bd};background:${bg};color:${tx};font-size:11px;font-weight:700;">${ok ? (star ? '★' : '✓') : '○'} ${label}</span>`;
    };
    const titleTag = mv.allCleared
      ? `<span style="display:inline-block;padding:2px 9px;border-radius:999px;border:1px solid #f59e0b;background:linear-gradient(90deg,rgba(180,83,9,0.45),rgba(126,34,206,0.45));color:#fef08a;font-size:11px;font-weight:700;">🌌 三世界線・統治OS観測者（全踏破）</span>`
      : '';
    const extraPills = [
      mv.labScale && mv.labScale.cleared ? pill(true, mv.labScale.hard, 'ラボ', '#22c55e') : '',
      mv.gungitaku && mv.gungitaku.cleared ? pill(true, mv.gungitaku.hard, '軍議卓', '#f59e0b') : '',
      mv.senbatsu && mv.senbatsu.cleared ? pill(true, mv.senbatsu.champion, '兵棋演習', '#a855f7') : '',
      mv.honchoRice && mv.honchoRice.cleared ? pill(true, mv.honchoRice.hardCleared, '米騒動', '#eab308') : '',
    ].filter(Boolean).join('');
    return `
      <div style="display:flex;align-items:center;justify-content:center;gap:6px;flex-wrap:wrap;margin:10px 0 4px;">
        <span style="font-size:11px;color:#94a3b8;font-weight:700;">🌐 三部作踏破：</span>
        ${pill(mv.taisei.cleared, mv.taisei.ritsuryo, '1840分岐 [ERE]', '#f472b6')}
        ${pill(mv.td.cleared, mv.td.hard, '世界線B [JPN]', '#38bdf8')}
        ${pill(mv.cic.cleared, mv.cic.hard, '世界線C [CIC]', '#c084fc')}
        ${extraPills}
        ${titleTag}
      </div>
    `;
  },
};
