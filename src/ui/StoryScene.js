// オープニング＆エンディング シネマティック演出モーダル（スライド送り・SKIP対応）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.StoryScene = class StoryScene {
  constructor() {
    this.elRoot = document.getElementById('story-scene-modal');
    this.slides = [];
    this.index = 0;
    this.onComplete = null;
    this.mode = 'OPENING'; // OPENING | ENDING
    this.finalBtnLabel = '▶ 作戦へ進む';
  }

  isOpen() {
    return this.elRoot && !this.elRoot.classList.contains('hidden');
  }

  // ===== オープニング（キャンペーン新規開始時） =====
  playOpening(onComplete) {
    this.mode = 'OPENING';
    this.onComplete = onComplete || null;
    this.finalBtnLabel = '▶ OPERATION 01 へ出撃';
    this.slides = [
      {
        eyebrow: 'PROLOGUE 01 / WORLDLINE-B [JPN] — REAR GUARD BASE',
        title: '左遷された司令官と、後方警備基地',
        theme: 'blue',
        paragraphs: [
          '150年前、プロイセン流の近代軍制で建国された「日本立憲連邦（JPN）」。あなたは旧幕府・地方傍流の家系ゆえに薩長肥中央軍閥から干され、無駄に階級だけ高いまま蝦夷・北方管区の後方訓練・警備基地へ左遷されていた司令官である。',
          'この基地の主任務は新兵の訓練と周辺警備。大蔵省の厳しい予算査定のもと、配備されているのも軽装の警備班、野戦支援班、そして武装も心許ない T-4 練習機のみ。',
          '極東白軍緩衝国・満洲（中華民国）・朝鮮の3重の緩衝ベルトに守られたこの地が戦場になることなどない——誰もがそう思っていた、その日までは。',
        ],
      },
      {
        eyebrow: 'PROLOGUE 02 / SUDDEN INVASION',
        title: '大陸人民連邦・超兵器による電撃侵略',
        theme: 'red',
        paragraphs: [
          'ある日、日本本土を直撃した大規模地震への災害派遣に連邦陸軍の中央師団・輸送兵站・大蔵省予備費が総動員されていた最悪の隙を突き、ユーラシア内陸の巨大国家「大陸人民連邦」が外洋出口の武力奪取を賭けて2正面電撃侵攻を発動。満洲（中華民国）・旅順方面への猛攻に東京の中央軍令部が飛びつき、偵察衛星・暗号通信帯域・連合艦隊主力をすべて西正面へ振り向けた直後、敵北方集団が極東白軍緩衝国を電撃突破した。',
          '幅わずか数kmの間宮海峡を強行渡河した敵軍は、極秘の「超兵器」と広域電子妨害を前面に押し立てて樺太から宗谷海峡（蝦夷）へ雪崩れ込む。災害支援モードからの戦時切替が追いつかない中、東京⇔北方司令部の統一データリンクはジャミングで輻輳し、さらに陸・海・自治邦・大蔵省の4者間で「管区越え出動稟議」と「交戦規定（ROE）承認」がたらい回しにされた結果、正規師団は「東京の決裁待ち」のまま各個撃破された。',
          '戦火は予想を遥かに超える速度で、蝦夷本土の奥深くへと迫っていた。',
        ],
      },
      {
        eyebrow: 'PROLOGUE 03 / INFILTRATION',
        title: '基地周辺への浸透と、皮肉な指揮権',
        theme: 'amber',
        paragraphs: [
          'ついに敵の先遣部隊が、あなたの守る後方基地の周辺にまで浸透を開始した。',
          '前線との連絡が途絶える中、この戦区で最も高い階級を持つ将校は——皮肉にも、左遷されていたはずのあなた自身だった。',
          '後退してくる正規軍の戦車隊・航空隊を束ね、反撃の足掛かりを築けるのはあなたしかいない。',
        ],
      },
      {
        eyebrow: 'PROLOGUE 04 / EMERGENCY ORDER',
        title: '緊急防衛命令',
        theme: 'blue',
        paragraphs: [
          '手元にあるのは軽装の警備部隊と練習機だけ。だが、ここを落とされれば後方は総崩れとなる。',
        ],
        dialogues: [
          { cmdId: 'cmd_kurosawa', name: '黒沢 蓮', text: '敵先遣隊が基地外周へ接近中です！ 軽装部隊しかありませんが、司令官、まずは本陣周辺で防衛線を固めましょう！' },
          { cmdId: 'cmd_minase', name: '水瀬 栞', text: '前線から後退中の正規部隊にも救援要請を発信しました。合流すれば司令官の指揮下へ入ります。……ここを耐え抜けば、必ず反撃できます！' },
        ],
      },
    ];
    this.index = 0;
    this.show();
  }

  // ===== Chapter 1 完結 → Chapter 2 開幕 幕間（Stage 9 撃破後・全5スライド） =====
  playChapter1Clear(onComplete) {
    this.mode = 'CH1_CLEAR';
    this.onComplete = onComplete || null;
    this.finalBtnLabel = '▶ CHAPTER 2 司令部へ進む';
    this.slides = [
      {
        eyebrow: 'CHAPTER 1 CLEARED / INTERLUDE 01',
        title: '試作超兵器撃破——だが、連邦本土は混乱の極みに',
        theme: 'blue',
        paragraphs: [
          '試作超兵器「アイアン・リヴァイアサン」の撃破により、樺太・蝦夷（北方本土）へ雪崩れ込んだ大陸人民連邦の第一次電撃侵攻はいったん食い止められた。',
          'しかし極東白軍緩衝国が突破された衝撃は大きく、日本立憲連邦（JPN）の指揮系統と兵站網はいまも深刻な混乱状態にある。',
          '満洲（中華民国）と朝鮮方面の同盟防衛線も必死の防戦を続けていたが、旅順・黄海を含む西の主戦線は依然として予断を許さなかった。',
        ],
      },
      {
        eyebrow: 'INTERLUDE 02 / THE SECOND WAVE',
        title: '生産能力を断たねば、2度目は耐えられない',
        theme: 'red',
        paragraphs: [
          '偵察・暗号解析部の報告により、大陸人民連邦が内陸部の巨大工業地帯で完成型超兵器の量産体制に入っていることが判明した。',
          'ウラル以東から中央アジアに及ぶ資源を注ぎ込んだ量産機が再び押し寄せれば、疲弊した連邦軍はもう耐えられない。',
          '守り続けるだけでは未来はない——大陸本土へ踏み込み、超兵器生産能力を根絶する反攻が不可欠だった。',
        ],
      },
      {
        eyebrow: 'INTERLUDE 03 / THE LAST COHESIVE FORCE',
        title: '連邦で最も統制の取れた部隊',
        theme: 'amber',
        paragraphs: [
          '連邦内の残存部隊を見渡したとき、最も統制が取れ、実戦を勝ち抜いて戦力を維持していたのは——皮肉にも、薩長肥中央閥から干され左遷されていたあなたが率いる後方警備基地の部隊だった。',
          '軍令部の辞令には「法の下の平等に基づく実力抜擢」の美辞麗句とともに、連邦政府の名目栄典である臨時官位「征西将軍」の称号まで添えられていたが、実態は予算を渋り自派の無傷な精鋭を温存するため、最も危険な大陸最前線へ傍流のあなたを押し付けたに過ぎない。',
          'そして軍令部より極秘の特命が下る。「150年来の盟友・北ドイツ連邦の青島極東派遣軍が、大陸本土への反攻作戦を開始した。貴官の部隊は即座に渡海・合流し、これに協力せよ」',
        ],
      },
      {
        eyebrow: 'INTERLUDE 04 / ALLIED TRANSMISSION',
        title: '青島方面より暗号通信——北ドイツ連邦・極東派遣軍',
        theme: 'blue',
        paragraphs: [
          '暗号回線が接続されると、ノイズの向こうから重厚な声が響いた。150年の日独同盟を体現する歴戦の老将——ヴィクトル・クラウス准将である。',
        ],
        dialogues: [
          { cmdId: 'cmd_kraus', name: 'ヴィクトル・クラウス 准将', text: 'こちら北ドイツ連邦・極東第1防衛軍、クラウスだ。青島橋頭堡から大陸内陸の超兵器工場へ向け進撃を開始したが、敵大軍の反撃は苛烈を極めている。……150年前の軍制改革以来の盟友・日本立憲連邦の精鋭よ。貴官らの到着を、山岳防衛線の先で待っているぞ！' },
          { cmdId: 'cmd_minase', name: '水瀬 栞', text: '北ドイツ連邦軍との戦術データリンク確立！ ……あ、ちなみに部品規格は相変わらず統一されていないそうですけど、気合いでカバーしましょう、司令官！' },
        ],
      },
      {
        eyebrow: 'CHAPTER 2 START / COUNTEROFFENSIVE',
        title: '奥羽・北越諸邦の総力支援——反攻作戦・大陸本土へ',
        theme: 'gold',
        paragraphs: [
          '中央の大蔵省と軍令部が渡海予算を渋るのを尻目に、連邦制の自治財政を握る「奥羽・北越自治邦群（旧幕府・会津・長岡系譜）」と「蝦夷・樺太自治邦」の諸邦議会・重工業界が、150年来の威信回復を懸けて全面支援を決断。特別自治軍債と試作工場ラインを丸ごと注ぎ込んだことで、Tier 3 汎用開発設計書の調達ルートや最新試作兵器の解禁が一気に現実のものとなった。',
          'さらに渡海直前、連邦貴族院の重鎮である徳川宗家からも「150年前、五稜郭の和解以来、我らに賊軍の汚名はない。いまこそ征西将軍の印綬を掲げ、かの蝦夷の地より日本立憲連邦の正統なる官軍として胸を張り堂々と戦い抜け」との激励文が届いた。',
        ],
        dialogues: [
          { cmdId: 'cmd_kurosawa', name: '黒沢 蓮', text: 'すげえぞ司令官！ 奥羽・北越と蝦夷の諸邦が『中央の鼻を明かせ』って自治予算を全ツッパしてくれた！ 150年前に五稜郭で矛を収めたこの蝦夷の地から、今度は俺たちが正統な官軍として大陸へ反攻に打って出るんだ……胸が熱くなるぜ！' },
          { cmdId: 'cmd_goda', name: '剛田 鉄平', text: 'ははっ、気前が良くて助かるぜ！ 北ドイツの連中と背中を預け合って、最新鋭の90式や10式も引っ張り出して大陸の超兵器工場を叩き潰そうじゃねえか！' },
          { cmdId: 'cmd_minase', name: '水瀬 栞', text: 'Tier 3 汎用設計書のショップ調達も解禁されました！ 全隊へ通達、これより Chapter 2・大陸本土反攻作戦を発令します！ まずは敵国境の山岳要塞を突破しましょう！' },
        ],
      },
    ];
    this.index = 0;
    this.show();
  }

  // ===== 各ステージ間 1枚ミニ幕間（干され感・縦割り稟議・旧幕府傍流の成り上がり） =====
  hasStageInterlude(stageId) {
    return Boolean(this.getStageInterludeSlide(stageId));
  }

  getStageInterludeSlide(stageId) {
    const map = {
      stage_01: {
        eyebrow: 'AFTER OPERATION 01 // BUREAUCRATIC RATIONING',
        title: '大蔵省のケチな「特別換装チケット」と現場の合流',
        theme: 'blue',
        paragraphs: [
          '辛くも後方基地を守り抜いたあなたの部隊へ、前線から後退してきた剛田の61式戦車隊と如月のF-4EJ改が合流した。しかし東京の軍令部と大蔵省から届いたのは正規装備ではなく、「1機限りの特別換装チケット2枚」と旧式教導ギアのみだった。',
        ],
        dialogues: [
          { cmdId: 'cmd_kurosawa', name: '黒沢 蓮', text: '旧幕府・奥羽系譜の俺たち後方基地には、有事でも正規の装備稟議すら下ろさないってわけか……相変わらずの縦割りだな。' },
          { cmdId: 'cmd_goda', name: '剛田 鉄平', text: '俺らの北方師団なんてな、電子戦で東京と繋がらねえうえ『管区越えの決裁待ちで待機せよ』で固まってる間に側面を食われてバラバラさ！ 階級が一番上のあんたが独断で指揮を執ってくれて本当に助かったぜ！' },
          { cmdId: 'cmd_kisaragi', name: '如月 隼人', text: '航空総隊も同じだ。交戦規定の承認が東京で止まって離陸許可を待ってる間に滑走路を叩かれた。……あんたの下なら、紙切れを待たずに戦えるってわけだな！' },
        ],
      },
      stage_02: {
        eyebrow: 'AFTER OPERATION 02 // CENTRAL TELEGRAPH',
        title: '東京軍令部からの「越権行為」警告電報',
        theme: 'amber',
        paragraphs: [
          '大陸人民連邦のステルス部隊と重装甲先遣隊を河川市街で撃退した直後、東京の中央軍令部から「後方管区警備部隊による管轄外への独断展開は軍規上の越権行為にあたる。予算および作戦稟議の決裁なく前進するべからず」という冷淡な公電が届いた。',
        ],
        dialogues: [
          { cmdId: 'cmd_minase', name: '水瀬 栞', text: '前線が崩れてるのに『稟議書なしの前進は規則違反』ですって……大蔵省と軍令部の縦割り、ここに極まれりですね。' },
          { cmdId: 'cmd_tachibana', name: '橘 玲奈', text: '現場も見ずに紙切れだけ飛ばす中央より、私は司令官の指揮に従います！ 次も最前線で暴れてやりましょう！' },
        ],
      },
      stage_03: {
        eyebrow: 'AFTER OPERATION 03 // BUDGET FREEZE',
        title: '予算凍結通達と、現場マイスターの意地',
        theme: 'blue',
        paragraphs: [
          '敵ジャマーと自走砲が押し寄せる山岳要塞防衛線を死守するも、大蔵省主計局から「戦時予算枠超過につき新型兵器の開発予算は原則凍結。現地調達・延命改修で対処せよ」の冷たい通達が届く。',
        ],
        dialogues: [
          { cmdId: 'cmd_hayami', name: '速水 蒼士', text: '弾薬も砲身も現場でやりくりしろ、か。だが旧幕府・長岡伝来の戦術眼は、大蔵省の予算書じゃ縛れませんよ。' },
          { cmdId: 'cmd_kurosawa', name: '黒沢 蓮', text: '頼もしいな、速水！ 俺のご先祖も戊辰戦争で長岡の砲陣地の脇から新選組・伝習隊と一緒に切り込み隊で突っ込んだクチなんだ。……150年越しのタッグ、中央の連中に見せつけてやろうぜ！' },
          { cmdId: 'cmd_amamiya', name: '雨宮 誠', text: '補給と整備は俺に任せてください！ 古参の機体でもマイスター連中とピカピカに維持してみせます！' },
        ],
      },
      stage_04: {
        eyebrow: 'AFTER OPERATION 04 // TIER 3 AUTHORIZATION',
        title: '中央組の「伝手」がこじ開けた Tier 3 設計書配給',
        theme: 'gold',
        paragraphs: [
          '夜間防空戦の戦果を盾に、士官学校首席の橘と元・首都圏旅団の佐伯が東京・装備庁の同期へ直談判。中央の伝手を総動員して稟議の壁をこじ開け、次の前線作戦（Stage 5以降）から「Tier 3 汎用開発設計書」を順次配給させる内定をもぎ取った。',
        ],
        dialogues: [
          { cmdId: 'cmd_tachibana', name: '橘 玲奈', text: '士官学校の同期や装備庁の先輩に頭を下げて回りました。中央のコネだって、司令官の部隊を守るためならいくらでも使ってやりますよ！' },
          { cmdId: 'cmd_kisaragi', name: '如月 隼人', text: 'へえ、中央組もやるじゃねえか！ 90式戦車やF-15Jの設計書が下りてくるなら、俺たち古参組も負けてられねえな！' },
          { cmdId: 'cmd_shindo', name: '進藤 翼', text: '済州島・対馬海峡の防空網でも同じでしたよ。現場の実績と、中央に食い込んだ仲間の連携……この部隊、本当に強くなってきましたね！' },
        ],
      },
      stage_05: {
        eyebrow: 'AFTER OPERATION 05 // HIDDEN RESERVES',
        title: '暴風雨の裏側——「中央精鋭師団の温存」',
        theme: 'red',
        paragraphs: [
          '暴風雨の激戦を凌ぎ切った直後、水瀬が傍受した中央暗号通信により、薩長肥系の中央精鋭師団が「首都防衛」を名目に後方で無傷のまま温存されている事実が浮かび上がる。',
        ],
        dialogues: [
          { cmdId: 'cmd_kurosawa', name: '黒沢 蓮', text: '150年前と何も変わっちゃいねえな……俺たち旧幕府系を盾にして、自分たちの無傷の戦力を残す気か。だが、ここで折れたら一般市民がやられる。やってやろうぜ、司令官！' },
          { cmdId: 'cmd_yuki', name: '結城 翼', text: '宗谷海峡の暴風雨に比べりゃ、この程度の嵐は朝飯前です。悪天候でも航空支援は俺が切らしませんよ！' },
        ],
      },
      stage_06: {
        eyebrow: 'AFTER OPERATION 06 // THE OUTCAST REGIMENT',
        title: '派閥を嫌う現場将校たちの集結',
        theme: 'blue',
        paragraphs: [
          '各戦線で孤立していた叩き上げの将校たちが、中央の派閥人事を嫌って次々とあなたの指揮下へ合流。軍令部からは陰で「旧幕府系の寄せ集め連隊」と揶揄され始めていた。作戦会議の休憩中、ふと佐伯がしれっとあなたの出身地を尋ねてくる——あなたが苦笑して小さく頷くと、場の空気が妙に腑に落ちた。',
        ],
        dialogues: [
          { cmdId: 'cmd_saeki', name: '佐伯 翔太', text: '……やっぱり、旧幕府・奥羽系譜のご出身でしたか。首都圏旅団にいた頃、これほどの戦術眼を持つ方がなぜ後方基地に塩漬けなのか不思議だったんですよ。おかげで合点がいきました！' },
          { cmdId: 'cmd_takami', name: '鷹見 健吾', text: 'ははっ、やっぱりな。150年経っても中央の出世レースは血筋と派閥かよ。……ま、腕の立つ司令官の下で戦えるなら、寄せ集め上等だぜ！' },
        ],
      },
      stage_07: {
        eyebrow: 'AFTER OPERATION 07 // RESCUE OF THE ABANDONED',
        title: '見捨てられた孤立部隊の救出',
        theme: 'gold',
        paragraphs: [
          '中央軍令部が「救出コストに見合わない」と切り捨てた孤立友軍と避難民を救出。この一件で、現場の連邦兵たちの間に「左遷された名将」の名声が一気に広まっていく。',
        ],
        dialogues: [
          { cmdId: 'cmd_himuro', name: '氷室 彩香', text: '予算と派閥しか見ない中央とは大違いですね。……あなたの下なら、どんな激戦でも背を預けられます。' },
          { cmdId: 'cmd_kiryu', name: '桐生 剛志', text: '救出した友軍の整備班も俺たちの設営班に合流してくれました。前線レーダーも補給拠点も、爆速で立ててみせますよ！' },
        ],
      },
      stage_08: {
        eyebrow: 'AFTER OPERATION 08 // SHADOW OF LEVIATHAN',
        title: '試作超兵器の影と、中央の「現地一任」',
        theme: 'red',
        paragraphs: [
          '南樺太の敵前線拠点を破壊した直後、大陸人民連邦が切り札の試作超兵器「アイアン・リヴァイアサン」を蝦夷本土へ投入してくる確証を掴んだ。東京からは「迎撃は現地指揮官の裁量に一任する」との丸投げ電報だけが届く。',
          'だが直後、橘と佐伯が中央情報部の同期から裏ルートで極秘解析データを入手——この超兵器は大陸人民連邦がウラル以東で接収した旧設計局の試作技術を、中央の政治的威信のために強引に実用化したものであり、間宮・宗谷海峡を強行渡海させるため重量制限で重装甲板を削ぎ落とした「軽量・渡海強襲仕様」であることが判明した。',
        ],
        dialogues: [
          { cmdId: 'cmd_tachibana', name: '橘 玲奈', text: '中央の伝手から極秘解析を引っ張り出しました！ 連中の超兵器は海峡を渡るために装甲を薄くした『渡海仕様』です。本土仕様の極厚装甲になる前の今なら、確実に撃ち抜けます！' },
          { cmdId: 'cmd_minase', name: '水瀬 栞', text: 'ナイス情報網です、橘さん！ 要するに『失敗したら傍流の責任、勝ったら中央の手柄』って丸投げ電報ですけど……この弱点を突いて全戦力で止めましょう！' },
          { cmdId: 'cmd_sato', name: '佐藤 凛', text: '樺太国境の戦略偵察時代でも、あんな化け物クラスの熱源反応は見たことがありません……。上空からの索敵は私が維持します！' },
        ],
      },
      stage_10: {
        eyebrow: 'AFTER OPERATION 10 // INTO THE CONTINENT',
        title: '山岳要塞突破と、大蔵省からの「3ヶ月」極秘電報',
        theme: 'amber',
        paragraphs: [
          '大陸国境の山岳要塞を突破し、いよいよ日本立憲連邦の反攻部隊は大陸本土へ踏み込んだ。ここから北ドイツ連邦軍との合流へ向け、軽装強襲（11A）か正面機甲突破（11B）かの択一決断を迫られる。',
          'その直後、東京の大蔵省主計局から異例の極秘直通電報が届いた——「奥羽・北越諸邦の特別軍債へ連邦保証を付け、さらに米国へ緊急戦時国債を引き受けさせて遠征費を捻出した。だが連邦財政がこの総力戦に耐えられるのは3ヶ月が限界だ。それを超えればデフォルトで補給ごと止まる。どうかそれまでに決着を付けてくれ」',
        ],
        dialogues: [
          { cmdId: 'cmd_minase', name: '水瀬 栞', text: '……今までケチだなんて言ってごめんなさい、大蔵省。米国への外債発行まで奔走して、裏で国家破綻を防いでくれてたんですね。長期戦は厳禁——最短で決着を付けましょう！' },
          { cmdId: 'cmd_goda', name: '剛田 鉄平', text: 'へっ、背広組も背広組なりに国を背負って戦ってるってわけか！ なら俺たち現場は3ヶ月どころか一気にぶち抜いてやるぜ。どっちのルートで行く、司令官？' },
          { cmdId: 'cmd_kuroda', name: '黒田 巌', text: '財政が尽きる前に敵の重装甲陣地も超兵器工場も上空から更地にしてやる。ルートが決まり次第、いつでも合図をくれ。' },
        ],
      },
      stage_11a: {
        eyebrow: 'AFTER ROUTE 11A // DISTRESS FROM TSINGTAO',
        title: '最上位設計書獲得と、北ドイツ連邦軍からの急報',
        theme: 'red',
        paragraphs: [
          '軽装奇襲作戦の成功で Tier 4 試作設計書を手にした直後、青島方面から進撃していた北ドイツ連邦・クラウス准将の部隊が大陸大軍に包囲されたとの緊急救援要請が飛び込む！',
        ],
        dialogues: [
          { cmdId: 'cmd_minase', name: '水瀬 栞', text: '北ドイツ連邦軍のクラウス准将から救難信号！ 150年来の盟友を見捨てるわけにはいきません、すぐ救援に向かいましょう！' },
        ],
      },
      stage_11b: {
        eyebrow: 'AFTER ROUTE 11B // DISTRESS FROM TSINGTAO',
        title: '要塞突破と、北ドイツ連邦軍からの急報',
        theme: 'red',
        paragraphs: [
          '正面機甲突破で Tier 4 試作設計書を勝ち取った直後、青島方面から進撃していた北ドイツ連邦・クラウス准将の部隊が大陸大軍に包囲されたとの緊急救援要請が飛び込む！',
        ],
        dialogues: [
          { cmdId: 'cmd_minase', name: '水瀬 栞', text: '北ドイツ連邦軍のクラウス准将から救難信号！ 150年来の盟友を見捨てるわけにはいきません、すぐ救援に向かいましょう！' },
        ],
      },
      stage_12: {
        eyebrow: 'AFTER OPERATION 12 // THE IRON ALLIANCE',
        title: 'ボルト1本合わない盟友と、老将の合流',
        theme: 'gold',
        paragraphs: [
          '大陸人民連邦の包囲網を打ち破り、北ドイツ連邦軍のヴィクトル・クラウス准将が正式合流。現地修理効率25%という「150年来の規格不統一」に苦笑しつつも、二国の歴戦将校が肩を並べた。',
        ],
        dialogues: [
          { cmdId: 'cmd_kraus', name: 'ヴィクトル・クラウス 准将', text: '我が北ドイツと日本立憲連邦は150年の盟友だが、戦車のボルト1本すら規格が合わんとはな！ ……だが貴官の指揮は見事だった。この老骨、最後まで預けよう。' },
        ],
      },
      stage_13a: {
        eyebrow: 'AFTER ROUTE 13A // EVE OF FINAL BATTLE',
        title: '制空権奪取——最終決戦・大陸首都外郭へ',
        theme: 'gold',
        paragraphs: [
          '敵航空管制網を叩き潰して制空権を奪取。一方、北ドイツ連邦軍の主力は自ら囮となって大陸内陸の超兵器生産工場へ決死突入を敢行していた。残る最後の超兵器を仕留める時が来た。',
        ],
        dialogues: [
          { cmdId: 'cmd_kurosawa', name: '黒沢 蓮', text: 'クラウス将軍の仲間たちが命を張って工場を潰しに行ってくれたんだ。残る最後の超兵器は、俺たち『干され部隊』が責任を持って叩き潰すぞ！' },
          { cmdId: 'cmd_makabe', name: '真壁 涼', text: '統合幕僚監部を飛び出して前線へ志願した甲斐がありました。全軍の索敵網と火力管制、最終決戦で完璧に統合してみせます！' },
        ],
      },
      stage_13b: {
        eyebrow: 'AFTER ROUTE 13B // EVE OF FINAL BATTLE',
        title: '敵電子戦中枢破壊——最終決戦・大陸首都外郭へ',
        theme: 'gold',
        paragraphs: [
          '敵電子戦中枢コアを破壊し、最終決戦の索敵・通信優位を確保。一方、北ドイツ連邦軍の主力は自ら囮となって大陸内陸の超兵器生産工場へ決死突入を敢行していた。残る最後の超兵器を仕留める時が来た。',
        ],
        dialogues: [
          { cmdId: 'cmd_kurosawa', name: '黒沢 蓮', text: 'クラウス将軍の仲間たちが命を張って工場を潰しに行ってくれたんだ。残る最後の超兵器は、俺たち『干され部隊』が責任を持って叩き潰すぞ！' },
          { cmdId: 'cmd_makabe', name: '真壁 涼', text: '統合幕僚監部を飛び出して前線へ志願した甲斐がありました。全軍の索敵網と火力管制、最終決戦で完璧に統合してみせます！' },
        ],
      },
    };
    return map[stageId] || null;
  }

  playStageInterlude(stageId, onComplete) {
    const slide = this.getStageInterludeSlide(stageId);
    if (!slide) {
      if (onComplete) onComplete();
      return;
    }
    this.mode = 'STAGE_INTERLUDE';
    this.onComplete = onComplete || null;
    this.finalBtnLabel = '▶ 司令部へ戻る';
    this.slides = [slide];
    this.index = 0;
    this.show();
  }

  // ===== エンディング（キャンペーン完全制圧時） =====
  playEnding(campaignState, onComplete) {
    this.mode = 'ENDING';
    this.onComplete = onComplete || null;
    this.finalBtnLabel = '🏆 総合評価・ランキング登録へ';

    const data = campaignState ? campaignState.data : null;
    const diffCfg = campaignState ? campaignState.getDifficultyConfig() : { label: 'NORMAL', color: '#38bdf8' };
    const sorties = (data && data.sortieCount) || 15;
    const cycle = (data && data.ngPlusCycle) || 1;
    const rareCount = (data && data.ownedItems)
      ? data.ownedItems.filter((it) => {
          const d = window.TacticalGame.ITEMS[it.itemId];
          return d && (d.isRare || d.rare || d.tier === 4);
        }).length
      : 0;

    // 最もレベルが高い指揮官をハイライト選出
    let topCmd = null;
    if (data && data.commanders) {
      Object.values(data.commanders).forEach((c) => {
        if (!topCmd || c.level > topCmd.level || (c.level === topCmd.level && (c.exp || 0) > (topCmd.exp || 0))) {
          topCmd = c;
        }
      });
    }
    const weaponCount = (data && data.weapons) ? data.weapons.length : 0;

    this.slides = [
      {
        eyebrow: 'EPILOGUE 01 / LEVIATHAN SILENCED',
        title: '最後の超兵器・完全沈黙',
        theme: 'gold',
        paragraphs: [
          '北ドイツ連邦軍が戦力の大半を失いながらも大陸内陸の超兵器生産工場を破壊し——そして、残された最後の完成型超兵器「リヴァイアサン Mk.II」を、あなたの部隊がついに打ち倒した。',
          'もはや大陸人民連邦に新たな超兵器を生み出す力はない。侵略軍の攻勢は各戦線で完全に崩壊し、極東白軍緩衝国・樺太・満洲国境・旅順・青島を含む全戦線で停戦と撤退が始まった。',
          '長い防衛と反攻の戦役は、ここに終止符を打った。',
        ],
        dialogues: [
          { cmdId: 'enemy_gen_chen', name: '陳 鉄山 上将（大陸人民連邦・降伏無線）', text: '……見事だ、日本立憲連邦の「征西将軍」よ。半世紀の封鎖を破る我らの悲願は、貴官ら現場の兵士たちの誇りに砕かれた。……全軍へ通達、停戦を受諾する。全責任はこの陳鉄山が負う。' },
        ],
      },
      {
        eyebrow: 'EPILOGUE 02 / VOICES FROM THE FRONT',
        title: '戦友たちからの無線',
        theme: 'blue',
        dialogues: [
          { cmdId: 'cmd_kurosawa', name: '黒沢 蓮', text: '軽装の警備班から始まって、まさか超兵器まで叩き落とすとはな…最高の指揮でした、司令官！' },
          { cmdId: 'cmd_goda', name: '剛田 鉄平', text: 'あんたの下で戦えて光栄だったぜ！ 61式から始まった俺たちの機甲隊も、立派な精鋭になったもんだ。' },
          { cmdId: 'cmd_kisaragi', name: '如月 隼人', text: '制空権は最後まで譲らなかったぜ。また厄介な作戦があったら真っ先に呼んでくれよ、司令官。' },
          { cmdId: 'cmd_kraus', name: 'ヴィクトル・クラウス 准将', text: '150年前のプロイセン軍事顧問団以来、我が北ドイツ連邦と日本立憲連邦を結ぶ絆は本物だった。出身や派閥にこだわってこれほどの名将を後方へ左遷していた貴国の中央官僚も、実に見る目がなかったな。同盟国を代表して心より礼を言う！' },
          { cmdId: 'cmd_minase', name: '水瀬 栞', text: '全戦線オールクリアを確認！ 司令官、そして皆さん……本当にお疲れ様でした！' },
        ],
      },
      {
        eyebrow: 'EPILOGUE 03 / COMMANDER ARCHIVE',
        title: '後方基地から始まった戦歴',
        theme: 'gold',
        paragraphs: [
          '訓練と警備だけを担っていた小さな後方基地の部隊は、あなたの指揮のもとで戦史に残る精鋭軍団へと成長を遂げた。',
        ],
        recordHtml: `
          <div class="story-record-grid">
            <div class="story-rec-card">
              <div class="story-rec-label">難易度 / 周回</div>
              <div class="story-rec-val" style="color:${diffCfg.color}">${diffCfg.label} ${cycle > 1 ? `(NG+${cycle})` : '(1ST)'}</div>
            </div>
            <div class="story-rec-card">
              <div class="story-rec-label">総出撃回数</div>
              <div class="story-rec-val">${sorties} 回</div>
            </div>
            <div class="story-rec-card">
              <div class="story-rec-label">保有兵器 / Tier4レア装備</div>
              <div class="story-rec-val">${weaponCount} 部隊 / ${rareCount} 個</div>
            </div>
            ${topCmd ? `
              <div class="story-rec-card story-rec-ace">
                ${window.TacticalGame.getCommanderPortraitSvg(topCmd.id, 44)}
                <div>
                  <div class="story-rec-label">最優秀育成指揮官</div>
                  <div class="story-rec-val">${topCmd.name} <small>Lv.${topCmd.level}</small></div>
                </div>
              </div>
            ` : ''}
          </div>
        `,
      },
      {
        eyebrow: 'WORLDLINE-B [JPN] // OPERATION COMPLETED',
        title: 'THANK YOU FOR PLAYING',
        theme: 'gold',
        paragraphs: [
          '中央から干されていたはずの「征西将軍」の名は、いまや誰もが知る連邦の英雄として語り継がれることになった。',
          'プロイセン流の近代軍制と現場の誇りが守り抜いた、ひとつの歴史の結末——。',
          'さらなる高難易度（HARD / VERY HARD）や未踏の分岐ルート、あるいは150年前に枝分かれした別の世界線が、新たな戦術家としての挑戦を待っている。',
        ],
        isFin: true,
      },
    ];
    this.index = 0;
    this.show();
  }

  // ===== EX-4 制圧後ミニエピローグ（DIN-JDS暫定規格妥結＆勇退＆カレー＆ビール乾杯） =====
  playEx4Epilogue(campaignState, onComplete) {
    this.mode = 'EX4_EPILOGUE';
    this.onComplete = onComplete || null;
    this.finalBtnLabel = '▶ 司令部へ戻る';
    this.slides = [
      {
        eyebrow: 'EX EPILOGUE 01 / 150 YEARS OF HOMEWORK',
        title: 'DIN-JDS暫定規格妥結——150年分の宿題',
        theme: 'gold',
        paragraphs: [
          '日独合同実弾大演習の終結後、両国の技術将校団と装備庁官僚が深夜まで机を囲み、ついに次世代戦車・兵站接続規格「DIN-JDS暫定規格」が妥結した。',
          '150年前の軍事顧問団以来、何度も先送りされてきた「ボルト1本合わない同盟」の宿題は、この演習の泥と硝煙の中でようやく一つの答えに辿り着いたのである。',
        ],
        dialogues: [
          { cmdId: 'cmd_kraus', name: 'ヴィクトル・クラウス 准将', text: '見事だったぞ、日本立憲連邦の戦友よ。我が北ドイツの列車砲も飛行船も、貴官らの統率の前には完全に脱帽だ。……ようやく150年分の宿題を提出できるな！' },
        ],
      },
      {
        eyebrow: 'EX EPILOGUE 02 / PASSING THE BATON',
        title: '後進へ託す指揮権と、静かな勇退',
        theme: 'blue',
        paragraphs: [
          '後方基地から始まった戦役とEX演習のすべてを完遂したあなたは、軍令部から届いた栄転の内示を静かに辞退し、鍛え上げた若手将校たちへ現場の指揮権を託して勇退することを決断した。',
        ],
        dialogues: [
          { cmdId: 'cmd_kurosawa', name: '黒沢 蓮', text: '……本当に降りちゃうんですか、司令官。でも、あんたに叩き込まれたこの部隊なら、もう誰にも負けやしませんよ！' },
          { cmdId: 'cmd_minase', name: '水瀬 栞', text: '胃薬の常備数も、引き継ぎマニュアルにちゃんと書いておきますね。……司令官の下で戦えて、本当に良かったです！' },
          { cmdId: 'cmd_goda', name: '剛田 鉄平', text: 'ははっ、しんみりすんなよ！ 次の代も俺たちがしっかり支えてやるから、安心してうまい飯でも食っててくれ！' },
        ],
      },
      {
        eyebrow: 'EX EPILOGUE 03 / CURRY & BEER ACCORD',
        title: '合同食堂の「100%適合」',
        theme: 'gold',
        paragraphs: [
          '演習最終日の夜。日独の兵士たちが肩を並べる合同食堂の片隅で、あなたはクラウス准将と向かい合い、湯気の立つ海軍カレーと冷えたジョッキを掲げた。',
          '「戦車のボルト規格は25%しか合わなかったが——このカレーとビールは、100%我が国の規格に適合している」。老将の豪快な笑い声が、150年の同盟史を締めくくる最高の一杯になった。',
        ],
        isFin: true,
      },
    ];
    this.index = 0;
    this.show();
  }

  show() {
    if (!this.elRoot) {
      if (this.onComplete) this.onComplete();
      return;
    }
    this.elRoot.classList.remove('hidden');
    this.render();
  }

  finish() {
    if (this.elRoot) this.elRoot.classList.add('hidden');
    const cb = this.onComplete;
    this.onComplete = null;
    if (cb) cb();
  }

  next() {
    if (this.index + 1 < this.slides.length) {
      this.index += 1;
      this.render();
    } else {
      this.finish();
    }
  }

  prev() {
    if (this.index > 0) {
      this.index -= 1;
      this.render();
    }
  }

  render() {
    const slide = this.slides[this.index];
    if (!slide) {
      this.finish();
      return;
    }
    const isLast = this.index === this.slides.length - 1;
    const progressDots = this.slides.map((_, i) =>
      `<span class="story-dot ${i === this.index ? 'active' : (i < this.index ? 'done' : '')}"></span>`
    ).join('');

    const paraHtml = (slide.paragraphs || []).map((p) => `<p class="story-para">${p}</p>`).join('');
    const dlgHtml = (slide.dialogues && slide.dialogues.length > 0)
      ? `<div class="story-dialogues">${slide.dialogues.map((d) => `
          <div class="story-dlg-row">
            ${window.TacticalGame.getCommanderPortraitSvg(d.cmdId, 42)}
            <div class="story-dlg-body">
              <div class="story-dlg-name">${d.name}</div>
              <div class="story-dlg-text">「${d.text}」</div>
            </div>
          </div>
        `).join('')}</div>`
      : '';

    this.elRoot.innerHTML = `
      <div class="story-card theme-${slide.theme || 'blue'} ${slide.isFin ? 'is-fin' : ''}">
        <div class="story-top-bar">
          <span class="story-eyebrow">${slide.eyebrow}</span>
          <button class="ctrl-btn story-skip-btn" id="btn-story-skip">⏭ SKIP</button>
        </div>
        <h2 class="story-title">${slide.title}</h2>
        <div class="story-content">
          ${paraHtml}
          ${dlgHtml}
          ${slide.recordHtml || ''}
        </div>
        <div class="story-footer">
          <div class="story-dots">${progressDots}</div>
          <div class="story-nav">
            ${this.index > 0 ? '<button class="ctrl-btn" id="btn-story-prev">← 戻る</button>' : ''}
            <button class="ctrl-btn ${isLast ? 'accent' : 'primary'} large" id="btn-story-next">
              ${isLast ? this.finalBtnLabel : '次へ ▶'}
            </button>
          </div>
        </div>
        <div class="story-key-hint">Space / Enter で次へ・← で戻る・Esc でスキップ</div>
      </div>
    `;

    const btnSkip = document.getElementById('btn-story-skip');
    const btnPrev = document.getElementById('btn-story-prev');
    const btnNext = document.getElementById('btn-story-next');
    if (btnSkip) btnSkip.onclick = (e) => { e.stopPropagation(); this.finish(); };
    if (btnPrev) btnPrev.onclick = (e) => { e.stopPropagation(); this.prev(); };
    if (btnNext) btnNext.onclick = (e) => { e.stopPropagation(); this.next(); };
  }
};
