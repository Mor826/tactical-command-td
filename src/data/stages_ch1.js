// ステージデータ定義：Chapter 1（Stage 1〜9：蝦夷・樺太北方本土防衛戦）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.STAGES_CH1 = [
  {
    id: 'stage_01',
    name: 'OPERATION 01: 蝦夷北部・後方訓練基地防衛線',
    cols: 16,
    rows: 10,
    tileSize: 60,
    maxCost: 165,
    hqMaxHp: 100,
    deployMaxCol: null, // 全マップ配置可（入門ステージ）
    clearBonus: 350,
    briefing: '前線防衛の基本作戦。全エリアに初期配置可能。索敵網の維持とWave 4の対空迎撃を学ぼう。',
    dialogue: [
      { cmdId: 'cmd_kurosawa', text: '敵先遣隊が国境線を越えた。まずは警備班と支援班で索敵網と防衛線を固めるぞ！' },
      { cmdId: 'cmd_minase', text: 'こちらオーバーウォッチ。偵察レベルが低いと迎撃できません。視界確保を最優先で！' },
    ],
    unlockReward: {
      commanders: ['cmd_goda', 'cmd_kisaragi', 'cmd_hayami'],
      units: ['type61_tank', 'f4ej_kai'],
      message: '🎖️ 増援部隊が正式合流！ 剛田(61式戦車)・如月(F-4EJ改)・速水が着任し、開発ツリーで61式戦車＆F-4EJ改が解放されました！',
    },
    // 地形コード:
    // .=平地, R=舗装道路, F=森林, C=市街地, M=山岳, W=河川, H=自軍本陣, A=航空基地, S=敵侵入口
    layout: [
      'A..M..F..W..F..S',
      'A..R..F..W..R..R',
      '...RRRRRRRRRRRRR',
      '..F..C...W..C..F',
      'H.R..C.M.W.F...S',
      'H.R..F.M.W..C..R',
      '..R..F...W..C..R',
      '...RRRRRRRRRRRRR',
      'A..M..C..W..F...',
      'A.....F..W..M...',
    ],
    // 5ウェーブ構成（Tier 1 敵中心の入門防衛戦）
    waves: [
      {
        name: 'Wave 1: 敵先遣民兵・軽車両 [Tier 1]',
        prepTime: 10,
        groups: [
          { type: 'enemy_militia', count: 4, interval: 3.4, spawnIndex: 0, delay: 0 },
          { type: 'enemy_technical', count: 2, interval: 5.0, spawnIndex: 1, delay: 4.5 },
        ],
      },
      {
        name: 'Wave 2: 武装トラック隊の進出 [Tier 1]',
        prepTime: 16,
        groups: [
          { type: 'enemy_technical', count: 3, interval: 4.2, spawnIndex: 0, delay: 0 },
          { type: 'enemy_militia', count: 4, interval: 2.8, spawnIndex: 1, delay: 3.5 },
          { type: 'enemy_technical', count: 1, interval: 5.0, spawnIndex: 1, delay: 8.0 },
        ],
      },
      {
        name: 'Wave 3: 敵旧式戦車の進攻（味方61式戦車増援！）',
        prepTime: 18,
        event: {
          // キャンペーン初期等で自軍に戦車がいない場合、剛田の61式戦車(Tier 2)が緊急参戦！
          allyReinforcement: {
            ifMissingUnitIds: ['type61_tank', 'tank', 'mbt_mk2'],
            unitId: 'type61_tank',
            commanderId: 'cmd_goda',
            col: 3,
            row: 2,
            bannerText: '🚜 味方増援到着！ 剛田（61式戦車）が北側街道より急行！ 敵戦車隊を迎え撃て！',
            logText: '🚜 味方増援：剛田の61式戦車が北側[3,2]へ緊急参戦！（コスト消費なし・自由に操作可能）',
            cutIn: {
              badge: '🚜 REINFORCEMENT — 北側ルートより機甲増援！',
              commanderId: 'cmd_goda',
              unitLabel: '61式戦車 [Tier 2]',
              message: '待たせたな、剛田だ！ 北側から61式戦車で駆けつけたぞ！ 敵の旧式戦車などまとめて吹き飛ばしてやる！',
              hint: '💡 このステージでは飛び抜けた火力・装甲を持つ強力な主力戦車です。前線の盾＆火力軸としてフル活用してください（※移動は舗装道路推奨）。',
            },
          },
        },
        groups: [
          { type: 'enemy_old_tank', count: 2, interval: 6.5, spawnIndex: 0, delay: 0 },
          { type: 'enemy_technical', count: 3, interval: 4.2, spawnIndex: 1, delay: 3.0 },
          { type: 'enemy_militia', count: 3, interval: 3.2, spawnIndex: 0, delay: 5.5 },
        ],
      },
      {
        name: 'Wave 4: 敵軽武装ヘリ出現＆F-4EJ改 航空増援！',
        prepTime: 18,
        // 入門マップ向け：対空戦力投入のための緊急支援物資＆F-4EJ改(Tier 2)増援イベント
        event: {
          bonusCost: 30,
          airReinforcement: {
            ifMissingUnitIds: ['f4ej_kai', 'fighter', 'stealth_fighter'],
            unitId: 'f4ej_kai',
            commanderId: 'cmd_kisaragi',
            logText: '✈️ 航空増援到着！ 如月（F-4EJ改 ファントムII）が後方航空基地へ緊急展開！ 下部デッキから出撃指示を出せます！',
            cutIn: {
              badge: '✈️ AIR REINFORCEMENT — 北方空域より航空増援！',
              commanderId: 'cmd_kisaragi',
              unitLabel: 'F-4EJ改 ファントムII [Tier 2]',
              message: 'こちら如月、F-4EJ改で空域に急行した！ 敵ヘリも地上の連中もまとめて片付けてやるよ！',
              hint: '💡 このステージでは非常に強力なTier 2戦闘機です。下部右の航空デッキから出撃させ、敵ヘリ撃墜や敵本隊の削りに惜しみなく使ってください！',
            },
          },
          bannerText: '⚠ 敵軽武装ヘリ接近！ 支援物資(コスト上限+30)＆F-4EJ改が緊急展開！ 航空迎撃で撃墜せよ！',
          logAlert: '⚠ 緊急警報！ 敵軽武装ヘリ(T1-HEL)が戦域に侵入！ 航空基地の「F-4EJ改」や「T-4練習機」で迎撃せよ！',
          logSupply: '📦 司令部より緊急支援物資が到着！ 出撃コスト上限が +30 拡張されました。',
        },
        groups: [
          { type: 'enemy_scout_heli', count: 1, interval: 5.0, spawnIndex: 0, delay: 3.5 },
          { type: 'enemy_technical', count: 2, interval: 4.5, spawnIndex: 1, delay: 1.0 },
          { type: 'enemy_old_tank', count: 2, interval: 6.5, spawnIndex: 1, delay: 3.5 },
          { type: 'enemy_militia', count: 3, interval: 3.0, spawnIndex: 0, delay: 6.0 },
        ],
      },
      {
        name: 'Wave 5: 敵先遣本隊 総攻撃（敵正規戦車1両確認！）',
        prepTime: 20,
        groups: [
          { type: 'enemy_old_tank', count: 2, interval: 6.0, spawnIndex: 0, delay: 0 },
          { type: 'enemy_tank', count: 1, interval: 6.5, spawnIndex: 1, delay: 4.5 },
          { type: 'enemy_scout_heli', count: 2, interval: 6.5, spawnIndex: 0, delay: 6.0 },
          { type: 'enemy_technical', count: 3, interval: 4.0, spawnIndex: 1, delay: 8.5 },
        ],
      },
    ],
  },
  // ===== ステージ2：広域20x12マップ＋展開ゾーン制限（本陣手前のみ配置可 → 自力機動で前線展開！） =====
  {
    id: 'stage_02',
    name: 'OPERATION 02: 天塩川下流・広域河川市街防衛戦',
    cols: 20,
    rows: 12,
    tileSize: 48,
    maxCost: 195,
    hqMaxHp: 100,
    deployMaxCol: 5, // 左端〜列5（本陣手前）のみ初期配置可能！前線へは自力移動で展開
    clearBonus: 550,
    briefing: '【広域20×12・展開制限あり】本陣手前の青枠内のみ配置可能。南北の街道が広く離れているため、散開配置と高台からの砲撃・歩兵の待ち伏せが鍵。',
    dialogue: [
      { cmdId: 'cmd_tachibana', text: 'ここからは本陣手前で展開してから自力で前線へ進出する。街道と機動力を使うわよ！' },
      { cmdId: 'cmd_amamiya', text: '戦場が広いです。補給隊は移動・展開に時間がかかるので早めの配置をお願いします！' },
    ],
    unlockReward: {
      commanders: ['cmd_kuroda', 'cmd_takami', 'cmd_saeki'],
      units: [],
      message: '🎖️ 新戦力合流！ 黒田(対地航空)・鷹見(伏兵歩兵)・佐伯(高速遊撃)の3名が着任しました！',
    },
    layout: [
      'A..M..M.FF..W..F...S',
      'A..R..M..F..W..R...R',
      '...RRRRRRRRRRRRRRRRR',
      '..FR..C..F..W..C..FF',
      '..CR..C..M..W..C...C',
      'H.RR.....M..W..F...S',
      'H.RR..F..M..W..C...R',
      '..FR..C.....W..C..RR',
      '..FR..C..F..W..F..R.',
      '...RRRRRRRRRRRRRRRR.',
      'A..M..F..M..W..C...S',
      'A..M..F..M..W..M..RR',
    ],
    waves: [
      {
        name: 'Wave 1: 市街地浸透部隊',
        prepTime: 16, // 自力展開のためのゆとり時間
        groups: [
          { type: 'enemy_militia', count: 4, interval: 3.2, spawnIndex: 0, delay: 0 },
          { type: 'enemy_technical', count: 2, interval: 4.5, spawnIndex: 2, delay: 3.0 },
          { type: 'enemy_stealth', count: 1, interval: 4.5, spawnIndex: 1, delay: 5.0 },
        ],
      },
      {
        name: 'Wave 2: 橋頭堡強襲部隊',
        prepTime: 18,
        groups: [
          { type: 'enemy_ifv', count: 3, interval: 3.8, spawnIndex: 0, delay: 0 },
          { type: 'enemy_technical', count: 3, interval: 4.0, spawnIndex: 2, delay: 2.5 },
          { type: 'enemy_scout_heli', count: 1, interval: 5.0, spawnIndex: 1, delay: 5.5 },
        ],
      },
      {
        name: 'Wave 3: 装甲＆隠密複合進攻',
        prepTime: 18,
        groups: [
          { type: 'enemy_old_tank', count: 2, interval: 5.5, spawnIndex: 0, delay: 0 },
          { type: 'enemy_stealth', count: 2, interval: 4.2, spawnIndex: 1, delay: 2.5 },
          { type: 'enemy_tank', count: 1, interval: 5.5, spawnIndex: 2, delay: 5.0 },
        ],
      },
      {
        name: 'Wave 4: 立体包囲作戦',
        prepTime: 18,
        event: {
          bonusCost: 25,
          bannerText: '📦 前線補給完了！ 出撃コスト上限 +25！ 敵ヘリ編隊と装甲部隊の同時攻撃に備えよ！',
          logSupply: '📦 本部より増援枠認可！ 出撃コスト上限が +25 拡張されました。',
        },
        groups: [
          { type: 'enemy_scout_heli', count: 2, interval: 4.8, spawnIndex: 0, delay: 1.0 },
          { type: 'enemy_old_tank', count: 2, interval: 5.2, spawnIndex: 2, delay: 2.0 },
          { type: 'enemy_tank', count: 2, interval: 5.2, spawnIndex: 0, delay: 4.0 },
          { type: 'enemy_stealth', count: 2, interval: 4.0, spawnIndex: 1, delay: 5.0 },
        ],
      },
      {
        name: 'Wave 5: 市街決戦・総攻撃',
        prepTime: 20,
        groups: [
          { type: 'enemy_tank', count: 3, interval: 4.8, spawnIndex: 0, delay: 0 },
          { type: 'enemy_old_tank', count: 2, interval: 5.0, spawnIndex: 2, delay: 2.0 },
          { type: 'enemy_heli', count: 2, interval: 5.0, spawnIndex: 1, delay: 3.5 },
          { type: 'enemy_stealth', count: 2, interval: 4.0, spawnIndex: 1, delay: 5.5 },
          { type: 'enemy_ifv', count: 3, interval: 3.5, spawnIndex: 0, delay: 7.0 },
        ],
      },
    ],
  },
  // ===== ステージ3：広域20x12 山岳要塞・総力防衛戦 =====
  {
    id: 'stage_03',
    name: 'OPERATION 03: 北見山地・山岳要塞防衛戦',
    cols: 20,
    rows: 12,
    tileSize: 48,
    maxCost: 225,
    hqMaxHp: 100,
    deployMaxCol: 4, // 左端〜列4のみ初期配置可能！
    clearBonus: 900,
    briefing: '【山岳要塞戦・広域20×12・展開制限あり】北峠・中央渓谷・南迂回線の3正面総攻撃。敵電子戦ジャマー車や敵自走砲にも警戒せよ！（💡 右パネルの「🔒 射界固定(H)」で正面装甲を維持、「🎯 優先目標(T)」で支援・砲兵を優先撃破できます）',
    dialogue: [
      { cmdId: 'cmd_goda', text: '敵に電子戦ジャマー車と自走砲の影あり。側面・後方へ回り込んで装甲の薄い場所を叩け！' },
      { cmdId: 'cmd_hayami', text: '敵砲兵を放置すると危険です。偵察機で位置を特定し、先制砲撃か爆撃で潰しましょう。' },
    ],
    unlockReward: {
      commanders: ['cmd_himuro', 'cmd_kiryu'],
      units: [],
      message: '🎖️ 精鋭合流！ 氷室(重戦車)・桐生(兵站整備)の2名が着任しました！ 次の激戦に備えて部隊を強化しましょう！',
    },
    layout: [
      'A..M..M..M..F..M...S',
      'A..RRRRRRRRRRRRRRRRR',
      '...R..M..C..M..F...R',
      '..FR..W..R..W..C..FF',
      '..MR..W..C..W..M...C',
      'H.RRRRRRRRRRRRRRRRRS',
      'H.RR..W..M..W..C...R',
      '..MR..W..R..W..F...R',
      '..FR..M..C..M..C..FF',
      '...R..M..F..M..F...R',
      'A..RRRRRRRRRRRRRRRRS',
      'A..M..F..M..M..F....',
    ],
    waves: [
      {
        name: 'Wave 1: 三方面先遣隊',
        prepTime: 16,
        groups: [
          { type: 'enemy_ifv', count: 3, interval: 3.5, spawnIndex: 0, delay: 0 },
          { type: 'enemy_stealth', count: 3, interval: 4.0, spawnIndex: 1, delay: 2.0 },
          { type: 'enemy_ifv', count: 3, interval: 3.5, spawnIndex: 2, delay: 4.0 },
        ],
      },
      {
        name: 'Wave 2: 渓谷装甲突破隊',
        prepTime: 18,
        groups: [
          { type: 'enemy_tank', count: 3, interval: 4.5, spawnIndex: 1, delay: 0 },
          { type: 'enemy_heli', count: 2, interval: 4.5, spawnIndex: 0, delay: 3.0 },
          { type: 'enemy_infantry', count: 5, interval: 2.4, spawnIndex: 2, delay: 2.0 },
        ],
      },
      {
        name: 'Wave 3: 航空強襲＆隠密工作',
        prepTime: 18,
        groups: [
          { type: 'enemy_heli', count: 4, interval: 3.8, spawnIndex: 1, delay: 0 },
          { type: 'enemy_stealth', count: 4, interval: 3.4, spawnIndex: 0, delay: 2.0 },
          { type: 'enemy_tank', count: 3, interval: 4.8, spawnIndex: 2, delay: 4.0 },
        ],
      },
      {
        name: 'Wave 4: 重装甲師団＆電子戦ジャマー進攻',
        prepTime: 20,
        event: {
          bonusCost: 35,
          bannerText: '⚠ 敵電子戦ジャマー車＆自走砲確認！ 司令部増援コスト+35！ 優先撃破せよ！',
          logSupply: '📦 司令部特別増援！ 出撃コスト上限が +35 拡張されました。',
        },
        groups: [
          { type: 'enemy_tank', count: 3, interval: 4.2, spawnIndex: 0, delay: 0 },
          { type: 'enemy_jammer', count: 1, interval: 6.0, spawnIndex: 1, delay: 1.5 },
          { type: 'enemy_spg', count: 1, interval: 6.0, spawnIndex: 2, delay: 3.0 },
          { type: 'enemy_tank', count: 3, interval: 4.2, spawnIndex: 1, delay: 3.5 },
          { type: 'enemy_heli', count: 3, interval: 4.2, spawnIndex: 2, delay: 5.0 },
        ],
      },
      {
        name: 'Wave 5: 最終総攻撃',
        prepTime: 22,
        groups: [
          { type: 'enemy_tank', count: 5, interval: 3.8, spawnIndex: 1, delay: 0 },
          { type: 'enemy_tank', count: 4, interval: 4.2, spawnIndex: 0, delay: 2.0 },
          { type: 'enemy_tank', count: 4, interval: 4.2, spawnIndex: 2, delay: 3.0 },
          { type: 'enemy_heli', count: 5, interval: 3.6, spawnIndex: 0, delay: 4.5 },
          { type: 'enemy_stealth', count: 4, interval: 3.2, spawnIndex: 1, delay: 6.0 },
        ],
      },
    ],
  },
  // ===== ステージ4：夜間強襲・段階コスト・航空機配備・上下サイド増援 =====
  {
    id: 'stage_04',
    name: 'OPERATION 04: 宗谷海峡・夜間強襲迎撃戦',
    cols: 20,
    rows: 12,
    tileSize: 48,
    maxCost: 240,
    hqMaxHp: 100,
    deployMaxCol: 5,
    environment: 'NIGHT',       // 夜間：索敵レベル低下(-18)＆空軍CD+35%・通信+20%
    progressiveCost: true,      // 時間経過コスト供給＆空軍も配備コストが必要
    initialCost: 26,            // 開幕は歩兵中隊1〜2部隊分のコストからスタート！
    costRegenPerSec: 1.45,      // Wave 5開始頃に満タンになるペース
    clearBonus: 1200,
    briefing: '【夜間・段階コスト・側面奇襲あり】初期コストは最小限から開始。敵ジャマー車と敵防空車も混在する夜間戦を乗り切れ！',
    dialogue: [
      { cmdId: 'cmd_sato', text: '夜間作戦です。視界が極端に低下しています。暗視スコープや偵察機を活用してください。' },
      { cmdId: 'cmd_takami', text: '側面からの奇襲もあるはずだ。軽装備の部隊で初動を抑えつつ、敵ジャマー車を最優先で潰すぞ！' },
    ],
    unlockReward: {
      commanders: ['cmd_yuki', 'cmd_makabe'],
      units: [],
      message: '🎖️ 最終主力指揮官合流！ 結城(全天候航空)・真壁(統合火力管制)の2名が着任しました！',
    },
    flankSpawns: [
      { col: 8, row: 0, label: '北側面' },
      { col: 8, row: 11, label: '南側面' },
    ],
    layout: [
      'A..M..F..M..C..F...S',
      'A..R..F..R..R..R...R',
      '...RRRRRRRRRRRRRRRRR',
      '..FC..C..W..C..F..CC',
      '..FR..C..W..M..C...F',
      'H.RR..F..W..M..F...S',
      'H.RR..C..W..F..C...R',
      '..CR..C..W..C..C..RR',
      '..FR..F..W..F..M..R.',
      '...RRRRRRRRRRRRRRRR.',
      'A..M..C..F..C..F...S',
      'A..M..F..M..F..M..RR',
    ],
    waves: [
      {
        name: 'Wave 1: 夜間先遣偵察隊',
        prepTime: 14,
        groups: [
          { type: 'enemy_infantry', count: 4, interval: 3.0, spawnIndex: 0, delay: 0 },
          { type: 'enemy_stealth', count: 3, interval: 4.0, spawnIndex: 1, delay: 3.0 },
        ],
      },
      {
        name: 'Wave 2: 北側面からの夜間奇襲！',
        prepTime: 16,
        event: {
          bannerText: '⚠ 側面奇襲警報！ マップ北端(上サイド)の森林より敵増援部隊が出現！',
          logAlert: '⚠ 緊急警報！ マップ北側サイドから敵奇襲部隊が侵入！ 迎撃部隊を回してください！',
          cutIn: {
            badge: '📡 ENEMY INTERCEPT — 大陸人民連邦・極東方面軍司令官',
            commanderId: 'enemy_gen_chen',
            speakerName: '陳 鉄山 上将（大陸人民連邦軍）',
            unitLabel: '敵極東方面軍 総司令官',
            message: '……ほう、日本立憲連邦の正規軍を退けた後に残ったのが、後方警備の傍流部隊か。だが闇と電子妨害の前では同じこと。北翼から食い破れ！',
            hint: '💡 マップ北側（上端）から側面奇襲が発生します！ レーダー車や歩兵で視界を広げ、遊撃部隊を北側へ回して迎撃しましょう。',
          },
        },
        groups: [
          { type: 'enemy_ifv', count: 3, interval: 3.5, spawnIndex: 0, delay: 0 },
          { type: 'enemy_stealth', count: 3, interval: 3.5, flankIndex: 0, delay: 2.0 },
          { type: 'enemy_infantry', count: 4, interval: 2.5, flankIndex: 0, delay: 4.0 },
        ],
      },
      {
        name: 'Wave 3: 装甲部隊＆南側面増援',
        prepTime: 18,
        event: {
          bannerText: '⚠ 南側面増援確認！ マップ南端(下サイド)より敵機械化部隊が迂回侵入！',
          logAlert: '⚠ 敵増援がマップ南側サイドから出現！ 本陣南側を防衛せよ！',
        },
        groups: [
          { type: 'enemy_tank', count: 3, interval: 4.8, spawnIndex: 1, delay: 0 },
          { type: 'enemy_ifv', count: 3, interval: 3.4, flankIndex: 1, delay: 3.0 },
          { type: 'enemy_heli', count: 2, interval: 4.5, spawnIndex: 2, delay: 4.0 },
        ],
      },
      {
        name: 'Wave 4: 夜間重装甲・電子戦＆防空混成隊',
        prepTime: 20,
        groups: [
          { type: 'enemy_tank', count: 3, interval: 4.5, spawnIndex: 0, delay: 0 },
          { type: 'enemy_jammer', count: 1, interval: 5.0, spawnIndex: 1, delay: 1.5 },
          { type: 'enemy_sam', count: 1, interval: 5.0, spawnIndex: 2, delay: 2.5 },
          { type: 'enemy_tank', count: 3, interval: 4.8, spawnIndex: 2, delay: 3.0 },
          { type: 'enemy_heli', count: 3, interval: 4.0, spawnIndex: 1, delay: 4.5 },
          { type: 'enemy_stealth', count: 3, interval: 3.2, flankIndex: 0, delay: 5.5 },
        ],
      },
      {
        name: 'Wave 5: 夜間総攻撃（正面＋南北挟撃）',
        prepTime: 22,
        event: {
          bannerText: '⚠ 全面挟撃！ 正面および南北両サイドより敵増援が一斉進攻！',
          logAlert: '⚠ 敵軍が正面および南北サイドから全面挟撃を開始しました！',
        },
        groups: [
          { type: 'enemy_tank', count: 4, interval: 4.2, spawnIndex: 1, delay: 0 },
          { type: 'enemy_tank', count: 3, interval: 4.5, spawnIndex: 0, delay: 2.0 },
          { type: 'enemy_ifv', count: 3, interval: 3.2, flankIndex: 0, delay: 3.0 },
          { type: 'enemy_ifv', count: 3, interval: 3.2, flankIndex: 1, delay: 4.0 },
          { type: 'enemy_heli', count: 4, interval: 3.8, spawnIndex: 2, delay: 5.5 },
        ],
      },
    ],
  },
  // ===== ステージ5：暴風雨・航空厳戒制約・四面防衛戦 =====
  {
    id: 'stage_05',
    name: 'OPERATION 05: 宗谷・樺太沿岸 暴風雨四面防衛戦',
    cols: 20,
    rows: 12,
    tileSize: 48,
    maxCost: 265,
    hqMaxHp: 100,
    deployMaxCol: 4,
    environment: 'STORM',       // 暴風雨：空軍CD+60%＆速度-25%＆範囲縮小、索敵-12、陸軍移動-10%
    noFlyWaves: [2, 4],         // Wave 2・Wave 4 は強風のため航空機出撃不可！(1始まり表記)
    progressiveCost: true,
    initialCost: 30,
    costRegenPerSec: 1.55,      // Wave 5開始頃に満タンになるペース
    clearBonus: 1600,
    briefing: '【暴風雨・Wave2/4航空禁止・段階コスト】悪天候によりWave 2とWave 4は強風のため航空機が出撃不可！ 敵自走砲・防空車を含む四面進攻を陸軍の連携で凌げ！',
    dialogue: [
      { cmdId: 'cmd_yuki', text: 'ひどい嵐だ…Wave 2とWave 4は強風で航空基地が閉鎖される。陸軍の奮戦に期待する！' },
      { cmdId: 'cmd_himuro', text: '了解。敵自走砲の長距離砲撃に気をつけつつ、側面攻撃で敵戦車を確実に撃破するわ。' },
    ],
    flankSpawns: [
      { col: 9, row: 0, label: '北街道増援' },
      { col: 9, row: 11, label: '南街道増援' },
    ],
    layout: [
      'A..F..F..R..F..M...S',
      'A..RRRRRRRRRRRRRRRRR',
      '...R..C..R..M..C...R',
      '..FR..W..R..W..C..FF',
      '..CR..W..C..W..F...C',
      'H.RRRRRRRRRRRRRRRRRS',
      'H.RR..W..C..W..M...R',
      '..MR..W..R..W..C...R',
      '..FR..C..R..M..F..CC',
      '...R..F..R..C..F...R',
      'A..RRRRRRRRRRRRRRRRS',
      'A..F..M..R..F..M....',
    ],
    waves: [
      {
        name: 'Wave 1: 嵐の中の先鋒部隊',
        prepTime: 16,
        groups: [
          { type: 'enemy_ifv', count: 4, interval: 3.4, spawnIndex: 0, delay: 0 },
          { type: 'enemy_stealth', count: 3, interval: 3.8, spawnIndex: 1, delay: 2.5 },
          { type: 'enemy_ifv', count: 3, interval: 3.5, spawnIndex: 2, delay: 4.5 },
        ],
      },
      {
        name: 'Wave 2: 暴風警報(航空禁止)＆南北同時増援！',
        prepTime: 18,
        noFly: true,
        event: {
          bannerText: '⛈ 暴風警報！ このウェーブは強風のため航空機出撃不可(NO-FLY)！ 南北街道より敵増援出現！',
          logAlert: '⛈ 暴風警報発令！ Wave 2 は航空機出撃不可です！ さらに南北街道から敵増援が出現！',
        },
        groups: [
          { type: 'enemy_tank', count: 3, interval: 4.8, spawnIndex: 1, delay: 0 },
          { type: 'enemy_ifv', count: 3, interval: 3.5, flankIndex: 0, delay: 2.0 },
          { type: 'enemy_ifv', count: 3, interval: 3.5, flankIndex: 1, delay: 3.5 },
        ],
      },
      {
        name: 'Wave 3: 装甲師団＆自走砲・防空車両',
        prepTime: 20,
        groups: [
          { type: 'enemy_tank', count: 3, interval: 4.2, spawnIndex: 0, delay: 0 },
          { type: 'enemy_spg', count: 2, interval: 6.0, spawnIndex: 1, delay: 1.5 },
          { type: 'enemy_sam', count: 1, interval: 5.0, spawnIndex: 2, delay: 2.0 },
          { type: 'enemy_tank', count: 3, interval: 4.2, spawnIndex: 2, delay: 3.0 },
          { type: 'enemy_stealth', count: 4, interval: 3.2, flankIndex: 0, delay: 4.5 },
          { type: 'enemy_heli', count: 3, interval: 4.2, spawnIndex: 1, delay: 5.5 },
        ],
      },
      {
        name: 'Wave 4: 暴風警報(航空禁止)＆四面同時圧迫',
        prepTime: 20,
        noFly: true,
        event: {
          bannerText: '⛈ 暴風警報！ Wave 4 は航空機出撃不可(NO-FLY)！ 南北両サイドより敵戦車増援が出現！',
          logAlert: '⛈ 暴風警報発令！ Wave 4 は航空機出撃不可です！ 陸軍のみで南北戦車増援を迎撃せよ！',
        },
        groups: [
          { type: 'enemy_tank', count: 3, interval: 4.5, flankIndex: 0, delay: 0 },
          { type: 'enemy_tank', count: 3, interval: 4.5, flankIndex: 1, delay: 1.5 },
          { type: 'enemy_tank', count: 4, interval: 4.4, spawnIndex: 1, delay: 3.0 },
          { type: 'enemy_heli', count: 4, interval: 3.8, spawnIndex: 0, delay: 5.0 },
        ],
      },
      {
        name: 'Wave 5: 暴風雨の最終決戦',
        prepTime: 22,
        event: {
          bannerText: '⚠ 最終総攻撃！ 全方位より敵主力・航空部隊が殺到中！',
          logAlert: '⚠ 敵最終総攻撃開始！ 本陣を死守せよ！',
        },
        groups: [
          { type: 'enemy_tank', count: 5, interval: 3.8, spawnIndex: 1, delay: 0 },
          { type: 'enemy_tank', count: 4, interval: 4.2, spawnIndex: 0, delay: 2.0 },
          { type: 'enemy_tank', count: 4, interval: 4.2, spawnIndex: 2, delay: 2.5 },
          { type: 'enemy_tank', count: 3, interval: 4.5, flankIndex: 0, delay: 4.0 },
          { type: 'enemy_tank', count: 3, interval: 4.5, flankIndex: 1, delay: 4.5 },
          { type: 'enemy_heli', count: 5, interval: 3.6, spawnIndex: 2, delay: 6.0 },
        ],
      },
    ],
  },
  // ===== ステージ6：機動防御・方面転換戦（Waveごとに攻撃方面が南東⇔北東⇔中央へ劇的に転換！） =====
  {
    id: 'stage_06',
    name: 'OPERATION 06: 石狩回廊・機動防御 方面転換戦',
    cols: 20,
    rows: 12,
    tileSize: 48,
    maxCost: 280,
    hqMaxHp: 100,
    deployMaxCol: 5,
    environment: 'CLEAR',
    progressiveCost: true,
    initialCost: 34,
    costRegenPerSec: 1.60,      // Wave 5開始頃に満タンになるペース
    clearBonus: 2000,
    briefing: '【機動防御・方面転換】敵はウェーブごとに攻撃方面を【南東→北東→中央→北側面→南北波状】へ大胆に転換します！ 列6の南北縦断道路を活用し、通信ラグを見越して部隊を再配置せよ！',
    dialogue: [
      { cmdId: 'cmd_saeki', text: '敵は陽動を繰り返す気だ！ 列6の縦断道路を使えば南北への転戦が間に合うぞ！' },
      { cmdId: 'cmd_makabe', text: '敵の主攻転換を見極め、通信タイムラグを逆算して早めに移動命令を出してください。' },
    ],
    flankSpawns: [
      { col: 10, row: 0, label: '北側面増援' },
      { col: 10, row: 11, label: '南側面増援' },
    ],
    layout: [
      'A..M..F..M..F..M...S',
      'A..RRRRRRRRRRRRRRRRR',
      '...R..F..C..F..C...R',
      '..FR..R..M..W..M..FF',
      '..CR..R..C..W..F...F',
      'H.RR..RRRRRRRRRRRRRS',
      'H.RR..R..F..W..C...R',
      '..MR..R..C..W..M...R',
      '..FR..R..M..W..F..CC',
      '...R..F..C..F..C...R',
      'A..RRRRRRRRRRRRRRRRS',
      'A..M..F..M..F..M....',
    ],
    waves: [
      {
        name: 'Wave 1: 【南東ルート】敵先遣機械化大隊 集中進攻',
        prepTime: 16,
        event: {
          bannerText: '📡 方面情報：Wave 1 は【南東ルート（下街道）】へ集中進攻！ 部隊を南側へ展開せよ！',
          logAlert: '📡 敵主力は【南東ルート（下街道）】に集中しています！ 南側防衛線を構築してください。',
        },
        groups: [
          { type: 'enemy_infantry', count: 5, interval: 2.5, spawnIndex: 2, delay: 0 },
          { type: 'enemy_ifv', count: 4, interval: 3.2, spawnIndex: 2, delay: 3.5 },
          { type: 'enemy_stealth', count: 2, interval: 4.0, spawnIndex: 2, delay: 7.0 },
        ],
      },
      {
        name: 'Wave 2: 【北東ルート】へ主攻転換！ 戦車隊急襲',
        prepTime: 22, // 部隊を南から北へ再配置するための機動猶予
        event: {
          bannerText: '⚠ 主攻転換！ 敵は【北東ルート（上街道）】へ大部隊を集中！ 列6縦断道路で北へ再配置せよ！',
          logAlert: '⚠ 敵の主攻が南東から【北東ルート（上街道）】へ完全転換！ 南側の部隊を急ぎ北へ移動させてください！',
        },
        groups: [
          { type: 'enemy_tank', count: 4, interval: 4.0, spawnIndex: 0, delay: 0 },
          { type: 'enemy_ifv', count: 4, interval: 3.2, spawnIndex: 0, delay: 3.0 },
          { type: 'enemy_heli', count: 2, interval: 4.5, spawnIndex: 0, delay: 6.0 },
        ],
      },
      {
        name: 'Wave 3: 【中央渓谷＆南東】への波状攻撃転換',
        prepTime: 22,
        event: {
          bannerText: '⚠ 方面転換！ 今度は【中央渓谷】と【南東ルート】へ敵装甲部隊が殺到中！',
          logAlert: '⚠ 敵は北東を陽動に【中央渓谷＆南東ルート】へ主力を移動！ 戦力を中央〜南へ再配置せよ！',
        },
        groups: [
          { type: 'enemy_tank', count: 4, interval: 4.0, spawnIndex: 1, delay: 0 },
          { type: 'enemy_stealth', count: 4, interval: 3.0, spawnIndex: 1, delay: 2.5 },
          { type: 'enemy_tank', count: 3, interval: 4.5, spawnIndex: 2, delay: 5.0 },
          { type: 'enemy_heli', count: 3, interval: 4.0, spawnIndex: 2, delay: 7.0 },
        ],
      },
      {
        name: 'Wave 4: 【北側面奇襲＆北東】集中突破作戦',
        prepTime: 22,
        event: {
          bannerText: '⚠ 緊急警報！ 【北側面（上サイド）】奇襲部隊と【北東主力】が北部を同時強襲！',
          logAlert: '⚠ 北側面サイドからの奇襲部隊と北東主力が同時進攻！ 北部防衛線へ総力を集中せよ！',
        },
        groups: [
          { type: 'enemy_ifv', count: 4, interval: 3.0, flankIndex: 0, delay: 0 },
          { type: 'enemy_tank', count: 4, interval: 4.0, spawnIndex: 0, delay: 1.5 },
          { type: 'enemy_stealth', count: 3, interval: 3.2, flankIndex: 0, delay: 4.0 },
          { type: 'enemy_heli', count: 4, interval: 3.6, spawnIndex: 0, delay: 5.5 },
        ],
      },
      {
        name: 'Wave 5: 南北時間差・波状総攻撃',
        prepTime: 24,
        event: {
          bannerText: '⚠ 最終決戦！ 先陣が【南東＋南側面】、後続が【北東＋中央】から時間差総攻撃！',
          logAlert: '⚠ 敵最終波状総攻撃！ まず南側を叩き、すかさず北・中央へ戦力を転用せよ！',
        },
        groups: [
          // 先陣：南東＆南側面
          { type: 'enemy_tank', count: 4, interval: 3.8, spawnIndex: 2, delay: 0 },
          { type: 'enemy_ifv', count: 4, interval: 3.0, flankIndex: 1, delay: 1.5 },
          // 後続（14秒遅れ）：北東＆中央
          { type: 'enemy_tank', count: 5, interval: 3.8, spawnIndex: 0, delay: 14.0 },
          { type: 'enemy_tank', count: 4, interval: 4.0, spawnIndex: 1, delay: 16.0 },
          { type: 'enemy_heli', count: 5, interval: 3.5, spawnIndex: 1, delay: 18.0 },
        ],
      },
    ],
  },
  // ===== ステージ7：孤立友軍・民間人救出作戦（移動強制ミッション！） =====
  {
    id: 'stage_07',
    name: 'OPERATION 07: 留萌・宗谷撤退路 孤立友軍救出作戦',
    cols: 20,
    rows: 12,
    tileSize: 48,
    maxCost: 290,
    hqMaxHp: 100,
    deployMaxCol: 5,
    environment: 'CLEAR',
    progressiveCost: true,
    initialCost: 40,
    costRegenPerSec: 1.75,
    clearBonus: 2400,
    briefing: '【イベント救出＆護衛脱出】作戦途中で孤立友軍・民間人から救難信号が入ります！ 出現地点へ急行し合流すると、負傷・故障のため超低速で本陣へ脱出開始（同時に側面から敵追撃部隊が出現！）。本陣まで護衛し切れ！',
    dialogue: [
      { cmdId: 'cmd_kurosawa', text: '東部市街地に取り残された友軍と民間人がいる。SOS信号が入り次第、即座に急行するぞ！' },
      { cmdId: 'cmd_kiryu', text: '避難車両は故障して低速しか出せないようです。側面からの追撃を叩きながら本陣まで守り抜きましょう！' },
    ],
    rescueTargets: [
      {
        id: 'res_ally', name: '孤立友軍小隊', symbol: 'ALLY', col: 15, row: 2,
        appearWave: 2, // Wave 2開始のイベントで初めて場所が判明！
        maxHp: 240, escortSpeed: 0.22, bonusFunds: 280, bonusCost: 20,
        ambushFlankIndex: 0, // 護衛開始の瞬間に北側面から敵追撃部隊が出現！
        appearCutIn: {
          badge: '🆘 EMERGENCY SOS — 東部北側より救難信号！',
          speakerName: '孤立友軍 第3偵察小隊長',
          speakerIcon: '💂',
          unitLabel: '孤立友軍小隊 [15,2]',
          message: 'こちら東部市街地の第3偵察小隊！ 敵包囲網に孤立、負傷者多数！ 誰か応答してくれ！',
          hint: '💡 北側 [15,2] の緑枠へ味方を急行させて確保すると本陣へ脱出開始します（合流と同時に北側面から敵追撃隊が出現するため護衛必須！）。',
        },
        escortCutIn: {
          badge: '⚠ ESCORT START — 友軍合流＆敵追撃発生！',
          speakerName: '孤立友軍 第3偵察小隊長',
          speakerIcon: '💂',
          unitLabel: '低速護衛脱出中',
          message: '合流感謝する！ 負傷兵を抱えて足が遅いが、なんとか本陣まで辿り着いてみせる…北側面から敵の追撃が来たぞ！',
          hint: '💡 友軍小隊は超低速で本陣へ向かいます。周囲を囲んで敵の追撃部隊を排除しながら守り抜いてください！',
        },
        rescuedCutIn: {
          badge: '✅ RESCUE COMPLETE — 友軍小隊 帰還完了！',
          speakerName: '孤立友軍 第3偵察小隊長',
          speakerIcon: '💂',
          unitLabel: '救出成功 (+280 CR)',
          message: '無事に本陣へ帰還できた！ 命の恩人だ、予備物資と作戦資金をそちらへ回す！',
          hint: '💡 報酬資金 +280 CR ＆ 出撃コスト +20 を獲得しました！',
        },
      },
      {
        id: 'res_civ', name: '民間人避難車', symbol: 'CIV', col: 15, row: 8,
        appearWave: 3, // Wave 3開始のイベントで初めて場所が判明！
        maxHp: 200, escortSpeed: 0.20, bonusFunds: 320, bonusCost: 20,
        ambushFlankIndex: 1, // 護衛開始の瞬間に南側面から敵追撃部隊が出現！
        appearCutIn: {
          badge: '🆘 CIVILIAN SOS — 東部南側より緊急救助要請！',
          speakerName: '民間人避難車 代表',
          speakerIcon: '🚐',
          unitLabel: '民間人避難車 [15,8]',
          message: '助けてください！ 避難バスが南側市街地で故障して動けません！ 敵の装甲車がすぐそこまで迫っています…！',
          hint: '💡 南側 [15,8] の緑枠へ急行し合流してください。全員救出＋Sランクで非売品 Tier 4 レア装備「🏆C4ISRコア」を獲得できます！',
        },
        escortCutIn: {
          badge: '⚠ ESCORT START — 避難車合流＆南側面追撃！',
          speakerName: '民間人避難車 代表',
          speakerIcon: '🚐',
          unitLabel: '故障車両・低速避難中',
          message: 'ありがとうございます！ エンジンが故障していてノロノロしか走れません…南側から敵が追ってきました、どうか守ってください！',
          hint: '💡 避難車は耐久が低めです。敵の射線に入らないよう味方部隊を前に出して盾になってください！',
        },
        rescuedCutIn: {
          badge: '✅ RESCUE COMPLETE — 民間人避難車 保護完了！',
          speakerName: '民間人避難車 代表',
          speakerIcon: '🚐',
          unitLabel: '救出成功 (+320 CR)',
          message: 'みんな無事に助かりました…！ 本当に、本当にありがとうございます！！',
          hint: '💡 報酬資金 +320 CR ＆ 出撃コスト +20 を獲得しました！',
        },
      },
    ],
    flankSpawns: [
      { col: 11, row: 0, label: '北側面増援' },
      { col: 11, row: 11, label: '南側面増援' },
    ],
    layout: [
      'A..M..F..M..F..C...S',
      'A..RRRRRRRRRRRRRRRRR',
      '...R..F..C..F..C...R',
      '..FR..R..C..W..C..FF',
      '..CR..R..M..W..F...F',
      'H.RR..RRRRRRRRRRRRRS',
      'H.RR..R..C..W..C...R',
      '..MR..R..C..W..M...R',
      '..FR..R..F..W..C..CC',
      '...R..C..C..F..C...R',
      'A..RRRRRRRRRRRRRRRRS',
      'A..M..F..M..F..M....',
    ],
    waves: [
      {
        name: 'Wave 1: 孤立拠点への敵偵察部隊',
        prepTime: 14,
        event: {
          bannerText: '🆘 救出任務開始！ 敵先遣隊を撃退しつつ、Wave 2〜3で発信される孤立友軍・民間人のSOSに備えよ！',
          logAlert: '🆘 救難信号を受信したら味方陸軍を緑枠の周囲1.8マス内へ移動させ、2.5秒確保して本陣へ護衛脱出させてください！',
        },
        groups: [
          { type: 'enemy_infantry', count: 4, interval: 3.0, spawnIndex: 0, delay: 0 },
          { type: 'enemy_ifv', count: 3, interval: 3.8, spawnIndex: 2, delay: 3.0 },
        ],
      },
      {
        name: 'Wave 2: 市街地包囲部隊 接近',
        prepTime: 18,
        groups: [
          { type: 'enemy_ifv', count: 4, interval: 3.4, spawnIndex: 0, delay: 0 },
          { type: 'enemy_stealth', count: 3, interval: 3.6, spawnIndex: 1, delay: 2.0 },
          { type: 'enemy_ifv', count: 3, interval: 3.8, spawnIndex: 2, delay: 4.0 },
        ],
      },
      {
        name: 'Wave 3: 装甲隊＆南北側面追撃',
        prepTime: 20,
        event: {
          bannerText: '⚠ 追撃部隊出現！ 救出部隊の退路を断つため、南北側面より敵増援が接近中！',
          logAlert: '⚠ 南北側面から敵追撃部隊が出現！ 救出部隊を撤収・合流させて迎撃せよ！',
        },
        groups: [
          { type: 'enemy_tank', count: 3, interval: 4.5, spawnIndex: 1, delay: 0 },
          { type: 'enemy_ifv', count: 3, interval: 3.2, flankIndex: 0, delay: 2.5 },
          { type: 'enemy_ifv', count: 3, interval: 3.2, flankIndex: 1, delay: 4.0 },
          { type: 'enemy_heli', count: 2, interval: 4.5, spawnIndex: 0, delay: 6.0 },
        ],
      },
      {
        name: 'Wave 4: 重装甲殲滅隊',
        prepTime: 20,
        groups: [
          { type: 'enemy_tank', count: 4, interval: 4.2, spawnIndex: 0, delay: 0 },
          { type: 'enemy_tank', count: 4, interval: 4.2, spawnIndex: 2, delay: 2.0 },
          { type: 'enemy_heli', count: 3, interval: 4.0, spawnIndex: 1, delay: 4.5 },
        ],
      },
      {
        name: 'Wave 5: 総力追撃戦',
        prepTime: 22,
        groups: [
          { type: 'enemy_tank', count: 5, interval: 3.8, spawnIndex: 1, delay: 0 },
          { type: 'enemy_tank', count: 4, interval: 4.2, spawnIndex: 0, delay: 2.0 },
          { type: 'enemy_tank', count: 4, interval: 4.2, spawnIndex: 2, delay: 3.0 },
          { type: 'enemy_heli', count: 4, interval: 3.6, spawnIndex: 1, delay: 5.0 },
        ],
      },
    ],
  },
  // ===== ステージ8：敵陣奥の重要施設破壊作戦（攻勢ミッション！） =====
  {
    id: 'stage_08',
    name: 'OPERATION 08: 南樺太・大泊橋頭堡 敵前線拠点破壊作戦',
    cols: 20,
    rows: 12,
    tileSize: 48,
    maxCost: 300,
    hqMaxHp: 100,
    deployMaxCol: 5,
    environment: 'CLEAR',
    progressiveCost: true,
    initialCost: 42,
    costRegenPerSec: 1.8,
    clearBonus: 2800,
    briefing: '【攻勢・目標破壊作戦】敵陣奥の「敵通信司令塔(北)」と「敵弾薬集積所(南)」を破壊せよ！ 施設が残存している間、敵防衛小隊が継続的に出撃してきます。前線を押し上げて両施設を撃破せよ！',
    dialogue: [
      { cmdId: 'cmd_tachibana', text: '今回は守りだけじゃない。敵陣奥の司令塔と弾薬庫を直接ぶち抜く攻勢作戦よ！' },
      { cmdId: 'cmd_hayami', text: '敵施設が残っている間は増援が止まりません。自走砲・爆撃機と機動部隊を連動させましょう。' },
    ],
    destroyTargets: [
      { id: 'obj_tower', name: '敵通信司令塔', symbol: 'TOWER', col: 17, row: 2, maxHp: 950, spawnInterval: 18, spawnType: 'enemy_ifv' },
      { id: 'obj_depot', name: '敵弾薬集積所', symbol: 'DEPOT', col: 17, row: 8, maxHp: 1050, spawnInterval: 20, spawnType: 'enemy_tank' },
    ],
    layout: [
      'A..M..F..M..C..F...S',
      'A..RRRRRRRRRRRRRRRRR',
      '...R..F..C..F..C.C.R',
      '..FR..R..W..M..C..FF',
      '..CR..R..W..C..F...C',
      'H.RR..RRRRRRRRRRRRRS',
      'H.RR..R..W..C..C...R',
      '..MR..R..W..M..F...R',
      '..FR..F..C..F..C.C.R',
      '...R..C..F..C..F...R',
      'A..RRRRRRRRRRRRRRRRS',
      'A..M..F..M..F..M....',
    ],
    waves: [
      {
        name: 'Wave 1: 敵拠点防衛前衛隊',
        prepTime: 14,
        event: {
          bannerText: '🎯 攻勢作戦開始！ 敵陣奥の2大施設【通信司令塔(北)】【弾薬集積所(南)】を破壊せよ！',
          logAlert: '🎯 敵施設が残存している間、定期的に敵増援が出撃します。部隊を前進させて破壊してください！',
        },
        groups: [
          { type: 'enemy_ifv', count: 3, interval: 3.5, spawnIndex: 0, delay: 0 },
          { type: 'enemy_jammer', count: 1, interval: 5.0, spawnIndex: 1, delay: 3.0 },
          { type: 'enemy_infantry', count: 4, interval: 2.8, spawnIndex: 2, delay: 2.0 },
        ],
      },
      {
        name: 'Wave 2: 敵防空・砲兵防衛網',
        prepTime: 18,
        groups: [
          { type: 'enemy_sam', count: 1, interval: 5.0, spawnIndex: 0, delay: 0 },
          { type: 'enemy_spg', count: 1, interval: 6.0, spawnIndex: 2, delay: 2.0 },
          { type: 'enemy_tank', count: 3, interval: 4.5, spawnIndex: 1, delay: 3.0 },
        ],
      },
      {
        name: 'Wave 3: 拠点反撃装甲隊',
        prepTime: 20,
        groups: [
          { type: 'enemy_tank', count: 3, interval: 4.2, spawnIndex: 0, delay: 0 },
          { type: 'enemy_tank', count: 3, interval: 4.2, spawnIndex: 2, delay: 2.0 },
          { type: 'enemy_heli', count: 3, interval: 4.0, spawnIndex: 1, delay: 4.0 },
        ],
      },
      {
        name: 'Wave 4: 最終防衛線・総反撃（敵航空爆撃警報！）',
        prepTime: 22,
        event: {
          enemyAirstrike: { delay: 4.0, warningTime: 6.5, radius: 2.3, damage: 110 },
        },
        groups: [
          { type: 'enemy_tank', count: 4, interval: 4.0, spawnIndex: 1, delay: 0 },
          { type: 'enemy_jammer', count: 1, interval: 5.0, spawnIndex: 0, delay: 2.0 },
          { type: 'enemy_spg', count: 2, interval: 5.5, spawnIndex: 2, delay: 3.0 },
          { type: 'enemy_heli', count: 4, interval: 3.8, spawnIndex: 0, delay: 5.0 },
        ],
      },
    ],
  },
  // ===== ステージ9（最終決戦）：鋼鉄の咆哮風 超兵器ボス「アイアン・リヴァイアサン」迎撃戦 =====
  {
    id: 'stage_09',
    name: 'FINAL OPERATION (CH.1): 旭川外郭・超兵器「リヴァイアサン」迎撃戦',
    cols: 20,
    rows: 12,
    tileSize: 48,
    maxCost: 340,
    hqMaxHp: 100,
    deployMaxCol: 5,
    environment: 'NIGHT',
    progressiveCost: true,
    initialCost: 50,
    costRegenPerSec: 2.0,
    clearBonus: 5000,
    briefing: '【Chapter 1 最終決戦・試作超兵器迎撃】大陸人民連邦が蝦夷本土の防壁突破を狙い、間宮・宗谷海峡を強行渡海させるため重装甲板を削った「アイアン・リヴァイアサン（軽量・渡海試作型）」を戦線へ投入！ 渡海仕様ゆえ装甲と火器管制に隙がある今こそ撃破の好機。南北から包囲し Chapter 1 を決着させよ！',
    dialogue: [
      { cmdId: 'cmd_goda', text: 'こいつが大陸人民連邦の極秘兵器「アイアン・リヴァイアサン」か…！ だが橘の極秘情報通り、海峡を渡るために装甲を削った軽量・渡海仕様だ！ 俺たちの砲弾でもぶち抜けるぞ！' },
      { cmdId: 'cmd_kurosawa', text: '完全体になる前にここで仕留める！ 俺たちの蝦夷・北方本土を抜かせるわけにはいかない。南北の街道から包囲撃破するぞ！' },
      { cmdId: 'cmd_kisaragi', text: '連邦空軍も全機発進準備完了！ これを倒せば大陸本土への反攻作戦（Chapter 2）が始まる！' },
    ],
    flankSpawns: [
      { col: 10, row: 0, label: '北側面護衛' },
      { col: 10, row: 11, label: '南側面護衛' },
    ],
    layout: [
      'A..M..M..F..M..M...S',
      'A..RRRRRRRRRRRRRRRRR',
      '...R..C..F..C..F...R',
      '..FR..R..M..C..M..FF',
      '..CR..RRRRRRRRRRRR.C',
      'H.RRRRRRRRRRRRRRRRRS',
      'H.RRRRRRRRRRRRRRRRRR',
      '..MR..R..M..C..M...R',
      '..FR..C..F..C..F..CC',
      '...R..F..C..F..C...R',
      'A..RRRRRRRRRRRRRRRRS',
      'A..M..M..F..M..M....',
    ],
    waves: [
      {
        name: 'Wave 1: 超兵器先遣掃討隊',
        prepTime: 14,
        groups: [
          { type: 'enemy_ifv', count: 4, interval: 3.0, spawnIndex: 1, delay: 0 },
          { type: 'enemy_stealth', count: 3, interval: 3.5, spawnIndex: 0, delay: 2.0 },
          { type: 'enemy_ifv', count: 3, interval: 3.5, spawnIndex: 2, delay: 3.5 },
        ],
      },
      {
        name: 'Wave 2: 親衛装甲大隊＆電子戦部隊',
        prepTime: 18,
        groups: [
          { type: 'enemy_tank', count: 3, interval: 4.2, spawnIndex: 1, delay: 0 },
          { type: 'enemy_jammer', count: 1, interval: 5.0, spawnIndex: 0, delay: 2.0 },
          { type: 'enemy_sam', count: 1, interval: 5.0, spawnIndex: 2, delay: 2.5 },
          { type: 'enemy_heli', count: 3, interval: 4.0, spawnIndex: 0, delay: 4.5 },
        ],
      },
      {
        name: 'Wave 3: ⚠ 超兵器「アイアン・リヴァイアサン」降臨！',
        prepTime: 16,
        event: {
          bonusCost: 40,
          bannerText: '🚨 警報！ 巨大陸上超兵器「アイアン・リヴァイアサン」中央大通りへ出現！ 本陣到達で即陥落！ 全軍で包囲撃破せよ！',
          logAlert: '🚨 BOSS出現！ 超兵器「アイアン・リヴァイアサン」(HP 3600 / 超重装甲) が進撃開始！ 側面・後方から集中攻撃せよ！',
          logSupply: '📦 日本立憲連邦・統合幕僚監部より最終決戦予算認可！ 出撃コスト上限 +40！',
          cutIn: {
            badge: '📡 ENEMY INTERCEPT — 大陸人民連邦・極東方面軍司令官',
            commanderId: 'enemy_gen_chen',
            speakerName: '陳 鉄山 上将（大陸人民連邦軍）',
            unitLabel: '試作超兵器「リヴァイアサン」出撃！',
            message: '我々は半世紀以上、内陸に閉じ込められ続けた。樺太も旅順も青島も、列強の防壁ごと焼き払い、外洋への道を切り開く――試作陸上戦艦『リヴァイアサン』、前進せよ！',
            hint: '💡 超兵器は巨体ゆえ常時視認可能です。正面から撃ち合わず、南北の街道から側面(FLANK!)・後方(BACK!)へ回り込んで集中砲火を浴びせましょう！',
          },
        },
        groups: [
          { type: 'enemy_superweapon', count: 1, interval: 1.0, spawnIndex: 1, delay: 0.5 },
          { type: 'enemy_tank', count: 3, interval: 4.8, spawnIndex: 0, delay: 3.0 },
          { type: 'enemy_tank', count: 3, interval: 4.8, spawnIndex: 2, delay: 4.0 },
          { type: 'enemy_sam', count: 1, interval: 5.0, spawnIndex: 1, delay: 6.0 },
        ],
      },
      {
        name: 'Wave 4: 親衛隊・南北側面同時増援＆敵航空爆撃！',
        prepTime: 24,
        event: {
          bannerText: '⚠ 超兵器を援護するため、南北両サイド増援＆敵戦術爆撃機が接近中！',
          logAlert: '⚠ 敵親衛隊が南北側面から挟撃＆敵航空爆撃が迫っています！',
          enemyAirstrike: { delay: 5.0, warningTime: 6.5, radius: 2.4, damage: 120 },
        },
        groups: [
          { type: 'enemy_ifv', count: 3, interval: 3.2, flankIndex: 0, delay: 0 },
          { type: 'enemy_ifv', count: 3, interval: 3.2, flankIndex: 1, delay: 1.5 },
          { type: 'enemy_spg', count: 2, interval: 6.0, spawnIndex: 1, delay: 3.0 },
          { type: 'enemy_heli', count: 4, interval: 3.8, spawnIndex: 0, airRoute: 'NORTH_FLANK', delay: 4.5 },
        ],
      },
    ],
  },
];
