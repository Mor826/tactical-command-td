// G2共通基盤：アプリケーション定数・難易度定義・軍事略語辞書（Config.js）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.Config = {
  APP_VERSION: '2.0.1',
  ASSET_VER: '20270102v201',
  SCHEMA_VERSION: 2,

  UPGRADE_COSTS: [120, 220, 350, 520, 750], // Lv1〜Lv5の兵器改造コスト
  HQ_UPGRADE_COSTS: [200, 360, 560, 820, 1150], // Lv1〜Lv5の本部機能強化コスト
  MAX_UPGRADE_LEVEL: 5,
  BASE_ROSTER_CAP: 160, // 基本の陸軍編成コストCAP

  SAVE_SLOTS: ['free', 'camp_1', 'camp_2', 'camp_3'],

  // 難易度定義（CASUAL / NORMAL 選択可、強くてニューゲームで HARD / VERY_HARD が解放）
  DIFFICULTIES: {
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
  },

  // アーケード筐体風ランキングの初期ライバル記録
  DEFAULT_RANKINGS: [
    { id: 'def_1', callsign: 'VALKYRIE', score: 138500, difficulty: 'HARD', sorties: 16, totalStages: 15, ngPlusCycle: 2, date: '2026-01-15', isDefault: true },
    { id: 'def_2', callsign: 'IRON-FOX', score: 112400, difficulty: 'NORMAL', sorties: 15, totalStages: 15, ngPlusCycle: 1, date: '2026-01-12', isDefault: true },
    { id: 'def_3', callsign: 'STRIKER7', score: 96800, difficulty: 'NORMAL', sorties: 17, totalStages: 15, ngPlusCycle: 1, date: '2026-01-10', isDefault: true },
    { id: 'def_4', callsign: 'AEGIS-HQ', score: 84200, difficulty: 'NORMAL', sorties: 19, totalStages: 15, ngPlusCycle: 1, date: '2026-01-08', isDefault: true },
    { id: 'def_5', callsign: 'ROOKIE01', score: 69500, difficulty: 'NORMAL', sorties: 22, totalStages: 15, ngPlusCycle: 1, date: '2026-01-05', isDefault: true },
  ],

  // 軍事略語・専門用語辞書（Utils.decorateTerms による初出ツールチップ解説用）
  TERMS: [
    { key: 'C4ISR', desc: '指揮・統制・通信・コンピュータ・情報・監視・偵察の統合ネットワーク。本作では索敵網と通信ラグ短縮の要。' },
    { key: 'IFV', desc: '歩兵戦闘車（Infantry Fighting Vehicle）。歩兵の輸送と機関砲・対戦車火力を兼ね備える快速装甲車両。' },
    { key: 'MCV', desc: '機動戦闘車（Maneuver Combat Vehicle）。装輪タイヤで高速道路・街道を急行できる戦車砲搭載車両。' },
    { key: 'RCV', desc: '偵察警戒車（Reconnaissance Combat Vehicle）。高い索敵力と機動力を備えた装輪装甲偵察車。' },
    { key: 'MBT', desc: '主力戦車（Main Battle Tank）。高火力・重装甲で前線を支える地上戦の要。歩兵の対戦車攻撃には注意。' },
    { key: 'MLRS', desc: '多連装ロケットシステム。長射程から広範囲へロケット弾幕を叩き込む制圧砲兵。' },
    { key: 'SAM', desc: '地対空ミサイル（Surface-to-Air Missile）。敵ヘリや航空爆撃を迎撃する防空兵装。' },
    { key: 'CIWS', desc: '近接防空システム。本陣に接近した敵を自動迎撃する高速機関砲・近接防御設備。' },
    { key: 'AWACS', desc: '早期警戒管制機。上空から広範囲のステルス敵や電子妨害を暴き出す空飛ぶ司令塔。' },
    { key: 'ATGM', desc: '対戦車誘導ミサイル。戦車や超兵器の重装甲を貫徹する対装甲兵装。' },
    { key: 'FCS', desc: '射撃統制システム（Fire Control System）。照準・弾道計算を自動化し命中率と連射精度を高める装置。' },
    { key: 'ECM', desc: '電子対抗手段（電子妨害・ジャミング）。レーダー索敵を阻害し通信タイムラグを増大させる。' },
    { key: 'ERA', desc: '爆発反応装甲。被弾時に表面パネルが起爆して対戦車弾の貫徹力を相殺する増加装甲。' },
    { key: 'CAS', desc: '近接航空支援（Close Air Support）。前線で交戦する味方地上部隊を攻撃機・ヘリで直接支援する作戦。' },
    { key: 'FLANK', desc: '側面攻撃。敵または味方の側面（60°〜130°）からの射撃はダメージ+25%の有利補正が入る。' },
    { key: 'BACK', desc: '後方攻撃。敵または味方の背後（130°〜180°）からの射撃はダメージ+45%の痛打補正が入る。' },
    { key: 'CAP', desc: '編成コスト上限（Capacity）。司令部で出撃編成に組み込める陸軍コストの合計上限。本部強化で拡張可。' },
    { key: 'NO-FLY', desc: '暴風雨による飛行禁止警報。発令中は強風のためすべての航空支援機が出撃不可になる。' },
  ],

  // 姉妹作ポータル一覧（全7作・正確なGitHub Pages公開URLを一元管理）
  SISTER_GAMES: [
    { id: 'taisei', mvKey: 'taisei', icon: '📜', name: '大政稟議', url: 'https://mor826.github.io/taisei_ringi/', desc: '1840年・分岐前の歴史 [ERE]', color: '#dc2626', textColor: '#fecaca' },
    { id: 'td', mvKey: 'td', icon: '🎯', name: 'TACTICAL COMMAND: TD', url: 'https://mor826.github.io/tactical-command-td/', desc: '世界線B [JPN] 軍事・戦術編（本作）', color: '#38bdf8', textColor: '#bae6fd', isCurrent: true },
    { id: 'labScale', mvKey: 'labScale', icon: '⚗️', name: 'ラボスケール', url: 'https://mor826.github.io/lab-scale/', desc: '同世界線 [JPN] 産業・技術開発編', color: '#22c55e', textColor: '#bbf7d0' },
    { id: 'cic', mvKey: 'cic', icon: '📡', name: 'TACTICAL COMMAND: CIC', url: 'https://mor826.github.io/tactical-command-cic/', desc: '別世界線 [CIC] 司令室編', color: '#0ea5e9', textColor: '#7dd3fc' },
    { id: 'gungitaku', mvKey: 'gungitaku', icon: '🗺️', name: '軍議卓', url: 'https://mor826.github.io/gungitaku/', desc: '戦国・合議制戦術シミュレーション', color: '#f59e0b', textColor: '#fde68a' },
    { id: 'senbatsu', mvKey: 'senbatsu', icon: '♟️', name: '選抜兵棋演習', url: 'https://mor826.github.io/senbatsu-heiki-enshu/', desc: '近代兵棋・選抜演習シミュレーション', color: '#a855f7', textColor: '#e9d5ff' },
    { id: 'honchoRice', mvKey: 'honchoRice', icon: '🌾', name: '本朝米騒動', url: 'https://mor826.github.io/honcho_komesoudou/', desc: '幕末〜近代・経済兵站シミュレーション', color: '#eab308', textColor: '#fef08a' },
  ],
};

// 既存モジュールとの100%後方互換エイリアス
window.TacticalGame.UPGRADE_COSTS = window.TacticalGame.Config.UPGRADE_COSTS;
window.TacticalGame.HQ_UPGRADE_COSTS = window.TacticalGame.Config.HQ_UPGRADE_COSTS;
window.TacticalGame.MAX_UPGRADE_LEVEL = window.TacticalGame.Config.MAX_UPGRADE_LEVEL;
window.TacticalGame.BASE_ROSTER_CAP = window.TacticalGame.Config.BASE_ROSTER_CAP;
window.TacticalGame.DIFFICULTIES = window.TacticalGame.Config.DIFFICULTIES;
window.TacticalGame.DEFAULT_RANKINGS = window.TacticalGame.Config.DEFAULT_RANKINGS;
window.TacticalGame.SAVE_SLOTS = window.TacticalGame.Config.SAVE_SLOTS;
