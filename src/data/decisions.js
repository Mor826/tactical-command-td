// V2.0 Phase 3: インターミッション『緊急決裁トレイ（中間管理職の板挟み）』データ定義（decisions.js）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.DECISIONS = [
  {
    id: 'dec_ch1_hospital',
    triggerAfterStageIds: ['stage_01'],
    chapter: 1,
    sender: '蝦夷・樺太自治邦 災害対策本部',
    title: '天塩川流域・被災民間病院への電源車＆工兵派遣要請',
    body: '本土地震の停電で被災病院の非常電源が限界を迎えています。だが、部隊から人手を割けば次戦の初動展開が手薄になります。',
    choices: [
      {
        id: 'dispatch',
        label: '🏥 電源車・工兵を派遣する',
        summary: '次戦初期コスト -8 ／ 義援資金 +220 CR ／ 市民評価 +2',
        effects: { funds: 220, nextStageMod: { initialCostDelta: -8 }, points: { civic: 2 } },
      },
      {
        id: 'hold_front',
        label: '🪖 防衛線を最優先し見送る',
        summary: '次戦初期コスト +8（初動安定）／ 現場規律 +1',
        effects: { nextStageMod: { initialCostDelta: 8 }, points: { field: 1 } },
      },
    ],
  },
  {
    id: 'dec_ch1_railway',
    triggerAfterStageIds: ['stage_03'],
    chapter: 1,
    sender: '北海道縦貫鉄道 輸送指令室',
    title: '優先ダイヤ割当：避難民・負傷兵特別列車 vs 前線重砲弾薬列車',
    body: '複線区間の片側が損壊し、今夜の優先ダイヤは1本しか確保できません。避難民列車を優先すれば次戦の初期弾薬が不足します。',
    choices: [
      {
        id: 'evac_first',
        label: '🚃 避難民・負傷兵列車を優先',
        summary: '次戦初期弾薬 70% ／ 昇進辞令書 +1 ／ 市民評価 +2',
        effects: { promotionSeals: 1, nextStageMod: { ammoRatio: 0.70 }, points: { civic: 2 } },
      },
      {
        id: 'ammo_first',
        label: '📦 前線重砲・弾薬列車を優先',
        summary: '作戦資金 +200 CR ／ 弾薬満タン維持 ／ 現場評価 +1',
        effects: { funds: 200, points: { field: 1 } },
      },
    ],
  },
  {
    id: 'dec_ch1_audit',
    triggerAfterStageIds: ['stage_05'],
    chapter: 1,
    sender: '大蔵省主計局 特別監査官',
    title: '「未承認の現地応急改造・鹵獲部品流用」監査照会',
    body: '「正式稟議を経ぬ兵器改修の痕跡がある」との照会書が到着。正規手順を呑むか、現場判断で「訓練損耗」として帳簿を丸めるか。',
    choices: [
      {
        id: 'comply',
        label: '📑 正規稟議を通し予算規律を遵守',
        summary: '大蔵省評価 +2 ／ 遠征予備資金 +350 CR 即時承認',
        effects: { funds: 350, points: { ministry: 2 } },
      },
      {
        id: 'fudge_ledger',
        label: '🔧 「訓練損耗」として帳簿を丸める',
        summary: 'Ch.1 改造費 -15% 恒久割引 ／ 現場評価 +2',
        effects: { ch1UpgradeDiscount: 1, points: { field: 2 } },
      },
    ],
  },
  {
    id: 'dec_ch1_requisition',
    triggerAfterStageIds: ['stage_07'],
    chapter: 1,
    sender: '留萌地区 商工マイスター組合',
    title: '孤立集落の民間車両回収と日曜完全閉店法下の非常徴発折衝',
    body: '日曜閉店法で物流網が静止中。地元組合と有償協定を結んで円満に車両を借り受けるか、軍令による強制徴発を発動するか。',
    choices: [
      {
        id: 'accord',
        label: '🤝 地元組合と有償協力協定を締結',
        summary: '資金 -120 CR ／ 次戦初期コスト +6 ／ 市民評価 +2',
        effects: { funds: -120, nextStageMod: { initialCostDelta: 6 }, points: { civic: 2 } },
      },
      {
        id: 'requisition',
        label: '⚖️ 戦時特例による強制徴発を発動',
        summary: '資金 +150 CR ／ 大蔵省評価 +1',
        effects: { funds: 150, points: { ministry: 1 } },
      },
    ],
  },
  {
    id: 'dec_ch2_bonds',
    triggerAfterStageIds: ['stage_09'],
    chapter: 2,
    sender: '東京・大蔵省主計局（極秘電報）',
    title: '連邦財政限界「残り3ヶ月」に伴う遠征予算配分回答',
    body: '「戦時国債で捻出した遠征費も3ヶ月が限界だ」。限られた設計書枠で堅実に回すか、現地調達裁量を強く要求するか。',
    choices: [
      {
        id: 'strict_budget',
        label: '🏛️ 財政規律に協力し正規査定を厳守',
        summary: 'Tier 3 設計書 +1 ／ 大蔵省評価 +2',
        effects: { tier3Blueprints: 1, points: { ministry: 2 } },
      },
      {
        id: 'demand_funds',
        label: '💰 前線即時決裁のため予算枠を強行要求',
        summary: '作戦資金 +350 CR ／ 現場評価 +2',
        effects: { funds: 350, points: { field: 2 } },
      },
    ],
  },
  {
    id: 'dec_ch2_bolts',
    triggerAfterStageIds: ['stage_11a', 'stage_11b'],
    chapter: 2,
    sender: '青島・北ドイツ連邦軍 兵站部',
    title: '規格外ボルトの徹夜旋盤加工要請（『ボルト1本戦争』）',
    body: '同盟国戦車のDIN規格部品と我が国のJDS規格が合わず整備が滞っています。工作班を徹夜稼働させれば次戦の同盟軍耐久が向上します。',
    choices: [
      {
        id: 'night_shift',
        label: '🔩 工作班を全力投入し特注加工する',
        summary: '資金 -180 CR ／ 次戦同盟NPC耐久 +20% ／ 日独協力 +2',
        effects: { funds: -180, nextStageMod: { npcHpMult: 1.20 }, points: { alliance: 2 } },
      },
      {
        id: 'standard_only',
        label: '📋 現行規格で可能な範囲のみ支援',
        summary: '作戦資金 +120 CR ／ 大蔵省評価 +1',
        effects: { funds: 120, points: { ministry: 1 } },
      },
    ],
  },
  {
    id: 'dec_ch2_charset',
    triggerAfterStageIds: ['stage_12'],
    chapter: 2,
    sender: '統合通信班（水瀬 栞 少佐）',
    title: 'クラウス准将との通信文字コード・プロトコル変換チーム編成',
    body: '日独間で戦術データリンクの文字コードが食い違い遅延が発生中。専任の変換チームを割けば規格統一が一気に前進します。',
    choices: [
      {
        id: 'dedicated_team',
        label: '📡 専任プロトコル変換班を編成する',
        summary: '次戦初期コスト -6 ／ 日独協力 +2',
        effects: { nextStageMod: { initialCostDelta: -6 }, points: { alliance: 2 } },
      },
      {
        id: 'voice_relay',
        label: '📻 従来の無線口頭通訳で乗り切る',
        summary: '戦力温存 ／ 現場評価 +1',
        effects: { points: { field: 1 } },
      },
    ],
  },
  {
    id: 'dec_ch2_rations',
    triggerAfterStageIds: ['stage_13a', 'stage_13b'],
    chapter: 2,
    sender: '現地野戦民事班',
    title: '最終決戦前夜：大陸被災都市・投降兵への野戦レーション放出是非',
    body: '決戦域の民間人と投降兵の食糧が尽きています。備蓄を放出すれば士気と評価は上がりますが、次戦の初期弾薬・補給枠がわずかに圧迫されます。',
    choices: [
      {
        id: 'release_rations',
        label: '🍞 人道方針に基づきレーションを放出',
        summary: '次戦初期弾薬 80% ／ 市民評価 +2 ／ 日独協力 +1',
        effects: { nextStageMod: { ammoRatio: 0.80 }, points: { civic: 2, alliance: 1 } },
      },
      {
        id: 'reserve_all',
        label: '⚔️ 最終決戦へ向け全備蓄を温存',
        summary: '次戦初期コスト +10 ／ 現場評価 +1',
        effects: { nextStageMod: { initialCostDelta: 10 }, points: { field: 1 } },
      },
    ],
  },
];

// ルート達成による特別支給報酬（重複支給防止）
window.TacticalGame.DECISION_REWARDS = [
  {
    id: 'rw_civic_meister',
    check: (pts) => (pts.civic || 0) >= 4,
    grantItemId: 'rare_meister_kit',
    label: '自治邦マイスター組合より特別装備【★マイスター改修】が進呈されました！',
  },
  {
    id: 'rw_alliance_adapter',
    check: (pts) => (pts.alliance || 0) >= 3,
    grantItemId: 'rare_din_jds_adapter',
    label: '北ドイツ兵站部との共同試作【★DIN-JDS規格アダプタ】が支給されました！',
  },
  {
    id: 'rw_ministry_cap',
    check: (pts) => (pts.ministry || 0) >= 3,
    extraCap: 15,
    label: '大蔵省主計局より特別承認編成コスト枠【+15 CAP】が恒久解放されました！',
  },
  {
    id: 'rw_field_logistics',
    check: (pts) => (pts.field || 0) >= 3,
    promotionSeals: 2,
    funds: 350,
    fieldUpgradeDiscount: 1,
    label: '前線整備班・現場将校団の結束により【昇進印+2・軍資金+350CR・全兵器改造費-10%】が恒久適用されました！',
  },
];
