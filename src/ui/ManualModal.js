// ゲーム内マニュアルモーダル（📘 簡易マニュアル / 📐 詳細マニュアル・数式リファレンス）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.ManualModal = class ManualModal {
  constructor() {
    this.elRoot = document.getElementById('manual-modal');
    this.elBody = document.getElementById('manual-body');
    this.tabBtns = document.querySelectorAll('.manual-tab-btn');
    this.activeTab = 'simple'; // simple | detail

    this.tabBtns.forEach((btn) => {
      btn.onclick = () => {
        this.activeTab = btn.dataset.manualTab;
        this.render();
      };
    });

    const btnClose = document.getElementById('btn-manual-close');
    if (btnClose) btnClose.onclick = () => this.hide();

    // 背景クリックで閉じる
    if (this.elRoot) {
      this.elRoot.addEventListener('click', (e) => {
        if (e.target === this.elRoot) this.hide();
      });
    }
  }

  show(tab) {
    if (tab) this.activeTab = tab;
    this.elRoot.classList.remove('hidden');
    this.render();
  }

  hide() {
    this.elRoot.classList.add('hidden');
  }

  isOpen() {
    return this.elRoot && !this.elRoot.classList.contains('hidden');
  }

  render() {
    this.tabBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.manualTab === this.activeTab);
    });
    this.elBody.innerHTML = this.activeTab === 'simple'
      ? this.getSimpleHtml()
      : this.getDetailHtml();
    this.elBody.scrollTop = 0;
  }

  // ===== 📘 簡易マニュアル（初心者向けクイックガイド） =====
  getSimpleHtml() {
    return `
      <div class="man-section">
        <h3>🎯 ゲームの目的</h3>
        <p>現代兵器と指揮官を組み合わせて部隊を展開し、自軍本陣（HQ）へ迫る敵軍を迎撃する<strong>リアルタイム戦術タワーディフェンス × SRPG</strong>です。</p>
        <ul>
          <li><strong>戦術ポーズ（Spaceキー）</strong>中も、部隊の配置・移動指示・航空支援・スキル発動がすべて行えます。まずはポーズを活用してじっくり考えましょう。</li>
          <li>戦闘終了後、指揮官のレベル・獲得資金・ハイスコアは自動保存され、<strong>「🏠 司令部」</strong>で乗り換え・改造・兵器購入・昇進を行って次の作戦へ挑めます。</li>
        </ul>
      </div>

      <div class="man-section">
        <h3>🕹️ 基本操作</h3>
        <div class="man-grid">
          <div class="man-card">
            <strong>1. 陸軍の配置</strong>
            <p>下部左の「陸軍出撃編成」カードをクリック → マップの配置可能マスをクリック。ステージ2以降は<strong>青枠（展開エリア）内</strong>にのみ配置できます。</p>
          </div>
          <div class="man-card">
            <strong>2. 移動命令（通信ラグ）</strong>
            <p>配置済みユニットをクリック選択 → マップ上の別マスを<strong>右クリック</strong>（または右パネルの「📍移動」）。通信送信（TX）完了後に移動を開始します。</p>
          </div>
          <div class="man-card">
            <strong>3. 航空基地支援</strong>
            <p>下部右の「後方航空基地支援」カードをクリック → マップ上の目標地点をクリック。戦闘機・爆撃機・偵察機が自動発進して攻撃/偵察し帰投します。</p>
          </div>
          <div class="man-card">
            <strong>4. 現地増強＆スキル</strong>
            <p>戦場のユニットを選択すると、右パネルから<strong>「⬆ 増強（中隊→増強中隊→大隊）」</strong>や指揮官の<strong>アクティブスキル発動</strong>が可能です。</p>
          </div>
        </div>
      </div>

      <div class="man-section">
        <h3>⚔️ 知っておきたい5つの戦術ルール</h3>
        <ol class="man-list">
          <li><strong>偵察レベル（戦場の霧）</strong>：暗い場所（偵察レベルが低いマス）の敵は見えず、<strong>味方は攻撃できません</strong>。レーダー車・歩兵・偵察機で視界を確保してください。</li>
          <li><strong>通信タイムラグ＆設備展開</strong>：移動命令には数秒の通信遅延が発生します。またレーダー車・補給隊は移動中は機能が停止し、到着後に設備を展開する待ち時間があります。</li>
          <li><strong>兵器3すくみ相性</strong>：<code>歩兵系 ＞ 戦車系 ＞ 装甲車(IFV)系 ＞ 歩兵系</code> の相性があり、有利なら火力と命中率が上がります。</li>
          <li><strong>部隊の向き（側面・後方ボーナス）</strong>：各ユニットの矢印が正面です。側面（<code>FLANK!</code>）や後方（<code>BACK!</code>）から撃つと大ダメージ＆命中UP！</li>
          <li><strong>階級とコスト戦略</strong>：指揮官の階級が高いほど出撃コストが増えますが、統率ボーナスや<strong>大隊（★★）までの現地増強</strong>、中佐なら<strong>周囲味方を強化する指揮官オーラ</strong>が使えます。</li>
        </ol>
      </div>

      <div class="man-section">
        <h3>🧬 4ティア兵器開発ツリー ＆ 設計書システム</h3>
        <ul class="man-list">
          <li><strong>Tier 1（見習い兵科 / 改造不可）</strong>：キャンペーン初期部隊。警備班・野戦支援班・T-4練習機からスタート。</li>
          <li><strong>Tier 2（専門兵科 / 改造上限Lv.3）</strong>：Stage 1・Stage 2初回クリア報酬の<strong>「🎫 Tier 2 特別換装チケット」（各2枚・計4枚）</strong>で初期部隊を無料特例換装可能。増産やTier 3発展にはツリー開発が必要。</li>
          <li><strong>Tier 3（主力兵科 / 改造上限Lv.4）</strong>：開発費＋<strong>「📘 Tier 3 汎用開発設計書」</strong>（Ch.1ではStage 5〜8限定で4個ドロップ、ショップ購入はCh.2到達後に解放）で開発。</li>
          <li><strong>Tier 4（最上位兵科 / 改造上限Lv.5）</strong>：Chapter 2の<strong>択一分岐ルート報酬（兵科専用設計書）</strong>で開発解禁！ 手持ちの親機体から改造値を引き継いで換装できます。</li>
        </ul>
      </div>

      <div class="man-section">
        <h3>🎒 装備アイテム 4ティア制 ＆ 指揮官階級制限</h3>
        <ul class="man-list">
          <li><strong>Tier 1（少尉〜装備可）</strong>：コスト負担なし（0〜-3）。Stage 1初回クリアで3種各1個支給。初期ユニット救済用の<code>🔰 新兵教導ギア</code>あり。</li>
          <li><strong>Tier 2（中尉〜装備可）</strong>：コスト+3前後で強力な戦術特化（高速無線・拡張弾薬・暗視装備・対戦車装備）。</li>
          <li><strong>Tier 3（大尉〜装備可）</strong>：コスト+6前後の精鋭装備（携帯対空・増加装甲・先進FCS・重ATGM）。</li>
          <li><strong>Tier 4（大尉〜装備可・非売品レア）</strong>：コスト負担なしで超高性能。Ch.1/Ch.2の指定ステージを<strong>Sランククリア</strong>等で獲得！</li>
        </ul>
      </div>

      <div class="man-section">
        <h3>🔤 ミリタリー略語ミニ辞典（初見向け）</h3>
        <ul class="man-list">
          <li><strong>C4ISR</strong>：指揮・統制・通信・情報・監視・偵察を統合した現代戦術ネットワークのこと。</li>
          <li><strong>IFV / MLRS / SAM / AWACS</strong>：IFV＝歩兵戦闘車、MLRS＝多連装ロケット、SAM＝地対空ミサイル、AWACS＝早期警戒管制機。</li>
          <li><strong>CIWS / ATGM / FCS</strong>：CIWS＝本陣近接防御機銃、ATGM＝対戦車ミサイル、FCS＝射撃管制装置。</li>
          <li><strong>TX / CD / CAP / CR / NO-FLY</strong>：TX＝通信送信中、CD＝航空機再出撃待ち時間、CAP＝陸軍編成コスト上限、CR＝作戦資金、NO-FLY＝暴風による航空機出撃不可警報。</li>
        </ul>
      </div>

      <div class="man-section">
        <h3>💡 攻略のコツ ＆ Chapter 2 ギミック</h3>
        <ul>
          <li><strong>ショートカットキー</strong>：<code>Space</code>=戦術ポーズ ／ <code>1〜9</code>=陸軍部隊選択 ／ <code>Q</code>=選択部隊スキル発動 ／ <code>A,S,D</code>=航空スロット ／ <code>X</code>=速度切替(1x/2x)・<code>Shift+X</code>=0.5xスロー ／ <code>R</code>=偵察数値表示切替 ／ <code>Esc</code>=キャンセル・モーダル閉じ。</li>
          <li><strong>自軍本陣（HQ）の活用</strong>：本陣周囲（半径2.2マス）は常時微弱な自動修理・弾薬補給が稼働します。本部強化で<strong>近接防御(CIWS)</strong>を上げれば本陣空挺奇襲も迎撃可能！</li>
          <li><strong>敵航空爆撃（赤い着弾予告）</strong>：着弾するとダメージだけでなく<strong>最大HPの恒久損傷</strong>を受けます。範囲外へ退避するか、着弾予告中に<strong>味方戦闘機を派遣すると爆撃威力を-60%弱体化</strong>できます！</li>
          <li><strong>地形適性（A/B/C/-）</strong>：<strong>歩兵系</strong>は不整地でも減速せず山岳通行可（道路加速は控えめ）。<strong>61式・90式・10式戦車・99式自走砲・MLRS等</strong>は不整地で減速します。<strong>FH70牽引砲</strong>は山岳通行可＆建物目標へ特攻！</li>
          <li><strong>Chapter 2 分岐＆連戦</strong>：分岐ステージ（11A/B・13A/B）は1周につき片方のみ攻略可能（NG+で別ルート挑戦可）。Stage 12で守った同盟国部隊は最終決戦前半（Stage 14）に援軍参戦し、そのまま残HP・部隊状態を引き継いで後半（Stage 15）へ連続突入します！</li>
        </ul>
      </div>
    `;
  }

  // ===== 📐 詳細マニュアル（マニア向けパラメータ・計算式リファレンス） =====
  getDetailHtml() {
    return `
      <div class="man-section">
        <h3>1. コスト・編成CAP・現地増強の計算式</h3>
        <div class="man-formula">
          実効出撃コスト = max(5, 兵器基本コスト + 指揮官階級コスト + 装備アイテムコスト補正)<br>
          陸軍編成コストCAP = 160 + (本部「兵站司令部拡張」Lv × 20)  ※最大 260 / 最大12枠<br>
          段階コスト初期値(Stage4以降) = ステージ初期値 + (本部「初期展開予算」Lv × 3)
        </div>
        <ul class="man-list">
          <li><strong>現地増強コスト</strong>：中隊→増強中隊(★) = <code>round(実効コスト × 0.5)</code> ／ 増強中隊→大隊(★★) = <code>round(実効コスト × 0.7)</code></li>
          <li><strong>現地増強ボーナス</strong>：Rank 1(★)で <code>火力+25% / 最大HP+25% / 装甲+3 / 最大弾薬+30%</code>、Rank 2(★★)で <code>火力+50% / 最大HP+50% / 装甲+6 / 最大弾薬+60% / 射程+0.4 / 通信ラグ-15%</code>。撤退・大破時は増強分も含め全額返還。</li>
        </ul>
      </div>

      <div class="man-section">
        <h3>2. 階級テーブル＆昇進条件（FE式クラスチェンジ）</h3>
        <table class="man-table">
          <thead>
            <tr><th>階級</th><th>コスト</th><th>編成規模</th><th>階級統率ボーナス</th><th>次階級への昇進条件</th></tr>
          </thead>
          <tbody>
            <tr><td><strong>少尉</strong></td><td>+0</td><td>小隊（増強0回）</td><td>なし（最安コスト）</td><td>Lv.2 ＋ 昇進辞令書1枚</td></tr>
            <tr><td><strong>中尉</strong></td><td>+3</td><td>中隊 → 増強中隊(★)</td><td>なし</td><td>Lv.3 ＋ 昇進辞令書1枚</td></tr>
            <tr><td><strong>大尉</strong></td><td>+5</td><td>中隊 → 増強中隊(★)</td><td>火力+8% / 防御+5% / 通信-5%</td><td>Lv.4 ＋ 昇進辞令書1枚</td></tr>
            <tr><td><strong>少佐</strong></td><td>+8</td><td>中隊 → 大隊(★★)</td><td>火力+12% / 防御+8% / 通信-8%</td><td>Lv.5 ＋ 昇進辞令書1枚</td></tr>
            <tr><td><strong>中佐</strong></td><td>+11</td><td>中隊 → 大隊(★★)</td><td>火力+18% / 防御+12% / 通信-12% ＋ <strong>指揮官オーラ</strong></td><td>最高階級</td></tr>
          </tbody>
        </table>
        <p class="man-note">※<strong>中佐・准将指揮官オーラ</strong>：中佐は周囲 <code>2.5マス</code> 以内の他味方全員に <code>火力+8% / 防御+8%</code>、准将は周囲 <code>2.8マス</code> 以内に <code>火力+10% / 防御+10%</code> を付与。<br>
        ※<strong>指揮官レベル成長（1Lvごと）</strong>：<code>火力+6% / 防御+4% / 通信ラグ-3% / 索敵+2 / 命中+2% / クリティカル+2% / 装甲+1.5</code>。さらに <strong>Lv.3</strong> で全指揮官の<strong>第2パッシブスキル</strong>が自動解放。</p>
      </div>

      <div class="man-section">
        <h3>3. 火力・ダメージ・3すくみ・向き（角度）の計算式</h3>
        <div class="man-formula">
          実効火力 = 基本火力 × (1 + 指揮官基本 + 階級補正 + (Lv-1)×0.06) × 得意兵科(1.15) × 火力改造(1+Lv×0.10) × 現地増強(1+Rank×0.25) × オーラ(1.08)<br>
          最終ダメージ(対敵) = max(4, 実効火力 × 3すくみ × 向き倍率 × 特攻/スキル × クリティカル(1.5) - 敵装甲 × 0.65)<br>
          最終ダメージ(被弾) = max(2, (敵火力 × 3すくみ × 向き倍率 - 味方装甲 × 0.50) × (1 - 防御補正% / 100) × 鉄壁の陣(0.5))
        </div>
        <table class="man-table">
          <thead>
            <tr><th>補正要素</th><th>条件</th><th>ダメージ倍率</th><th>命中 / クリ補正</th></tr>
          </thead>
          <tbody>
            <tr><td><strong>3すくみ有利</strong></td><td>歩兵系→戦車系 / 戦車系→装甲車系 / 装甲車系→歩兵系</td><td><code>×1.22</code></td><td>命中 +14%</td></tr>
            <tr><td><strong>3すくみ不利</strong></td><td>上記の逆相性（例：戦車→歩兵）</td><td><code>×0.80</code></td><td>命中 -18%</td></tr>
            <tr><td><strong>側面攻撃 (FLANK!)</strong></td><td>目標の正面角度から <code>60°〜130°</code></td><td><code>×1.25</code></td><td>命中 +10% / クリ +5%</td></tr>
            <tr><td><strong>後方攻撃 (BACK!)</strong></td><td>目標の正面角度から <code>130°〜180°</code></td><td><code>×1.45</code></td><td>命中 +15% / クリ +15%</td></tr>
          </tbody>
        </table>
      </div>

      <div class="man-section">
        <h3>4. 命中率・回避率・地形効果</h3>
        <div class="man-formula">
          味方命中率 = clamp(20〜100%, 基礎命中(84% / 砲兵80%) + 指揮官基本命中 + (Lv-1)×2% + 得意兵科(5%) + 3すくみ + 向き + 装備/スキル - 移動中射撃(15%) - 不完全捕捉(20%) - 敵地形回避 - ステルス(14%))<br>
          味方回避率 = min(68%, 地形回避 + 歩兵ボーナス(10%) + 指揮官基本回避 + パッシブ2 + アクティブスキル)
        </div>
        <table class="man-table">
          <thead>
            <tr><th>地形</th><th>移動倍率</th><th>防御補正</th><th>隠蔽（偵察減衰）</th><th>味方回避</th><th>特殊効果</th></tr>
          </thead>
          <tbody>
            <tr><td>平地</td><td>100%</td><td>0%</td><td>0</td><td>0%</td><td>標準</td></tr>
            <tr><td>舗装道路</td><td>145%</td><td>-10%</td><td>-5</td><td>0%</td><td>高速機動向き</td></tr>
            <tr><td>森林</td><td>65%</td><td>+25%</td><td>+22</td><td>+14%</td><td>偵察+5</td></tr>
            <tr><td>市街地</td><td>75%</td><td>+35%</td><td>+30</td><td>+18%</td><td>偵察+8</td></tr>
            <tr><td>山岳</td><td>歩兵95% / 山岳可車両48%</td><td>+45%</td><td>+15</td><td>+22%</td><td>高所射程+0.8 / 偵察+20</td></tr>
          </tbody>
        </table>
      </div>

      <div class="man-section">
        <h3>5. 通信タイムラグ・展開時間・偵察レベル・天候制約</h3>
        <div class="man-formula">
          通信ラグ(秒) = max(0.75, 基本ラグ × max(0.38, 1 - 指揮官通信 - (Lv-1)×0.03 - 階級通信 - 通信改造×0.10 - 本部衛星×0.06) × 得意(0.80) × レーダー中継(0.45〜0.75) × 敵ジャマー(1.45)) × 難易度倍率 + 本陣距離×0.04<br>
          設備展開時間(秒) = max(1.2, 基本展開時間 × 装備/スキル補正) × 難易度倍率
        </div>
        <ul class="man-list">
          <li><strong>敵の捕捉閾値</strong>：<code>有効偵察 = マス偵察Lv - 敵ステルス値</code>。<code>35未満</code>=未発見（攻撃不可）、<code>35〜64</code>=不完全捕捉（火力×0.78 / 命中-20%）、<code>65以上</code>=完全捕捉（100%発揮）。</li>
          <li><strong>敵電子戦ジャマー (E-JAM)</strong>：周囲 <code>3.8マス</code> の偵察レベルを <code>-35</code>、味方の通信ラグを <code>×1.45</code> 悪化させる。</li>
          <li><strong>敵防空車両 (E-SAM)</strong>：周囲 <code>4.2マス</code> 内の味方空爆威力を <code>-35%</code>、航空機の滞空時間消耗を <code>1.5倍</code> にする。</li>
          <li><strong>天候ペナルティ</strong>：<strong>夜間</strong>（全マス偵察-18 / 空軍CD×1.35 / 空軍通信×1.20）、<strong>暴風雨</strong>（全マス偵察-12 / 空軍CD×1.60 / 飛行速度×0.75 / 爆撃範囲×0.80 / 陸軍移動×0.90 / 指定WaveでNO-FLY）。</li>
        </ul>
      </div>

      <div class="man-section">
        <h3>6. 戦術スコア・ランク基準・難易度倍率・非売品レア装備（Tier 4）</h3>
        <div class="man-formula">
          ステージスコア = 本陣残存率×3000 + max(0, 2500 - 損失×500) + 撃破×60 + 救出×1200 + 目標/電撃/超兵器ボーナス(1000〜2200)<br>
          評価ランク基準：<strong>S</strong>（7400pt以上 ＆ 本陣HP95%以上 ＆ 無損失） ／ <strong>A</strong>（5800pt以上 ＆ 本陣HP70%以上） ／ <strong>B</strong>（4200pt以上） ／ <strong>C</strong>（それ未満）<br>
          キャンペーン総合得点 = (各ステージ最高スコア合計 + 部隊育成[上限18000] + 本部育成[上限12000]) × (15 ÷ 総出撃回数) × 難易度倍率
        </div>
        <table class="man-table">
          <thead>
            <tr><th>難易度</th><th>解放条件</th><th>敵HP / 火力 / 速度</th><th>通信ラグ / 展開時間</th><th>総合スコア倍率</th></tr>
          </thead>
          <tbody>
            <tr><td><strong>CASUAL</strong></td><td>初期（入門）</td><td>75% / 75% / 92%</td><td>×0.85 / ×0.85</td><td><code>×0.80</code> (稼ぎ制限なし)</td></tr>
            <tr><td><strong>NORMAL</strong></td><td>初期</td><td>100% / 100% / 100%</td><td>×1.00 / ×1.00</td><td><code>×1.00</code></td></tr>
            <tr><td><strong>HARD</strong></td><td>強くてニューゲーム</td><td>135% / 125% / 110%</td><td>×1.35 / ×1.35</td><td><code>×1.35</code></td></tr>
            <tr><td><strong>VERY HARD</strong></td><td>強くてニューゲーム</td><td>175% / 150% / 115%</td><td>×1.70 / ×1.65</td><td><code>×1.75</code></td></tr>
          </tbody>
        </table>
        <ul class="man-list">
          <li><strong>ティア別改造上限 ＆ ステータスランク</strong>：<code>Tier 1: Lv.0</code> ／ <code>Tier 2: Lv.3</code> ／ <code>Tier 3: Lv.4</code> ／ <code>Tier 4: Lv.5</code>。能力評価は <code>G〜S</code> に加え超精鋭の <code>SS</code> ランクを搭載。</li>
          <li><strong>自軍本陣機能</strong>：半径 <code>2.2マス</code> へ常時自動修理（<code>HP+4.5/s</code>）・弾薬補給（<code>+2.0/s</code>）。本部CIWS強化で射程 <code>2.2 + Lv×0.35</code> の自動対地・対空迎撃＆本陣索敵拡大。</li>
          <li><strong>特別階級「准将」（老将クラウス）</strong>：Stage 12救援で加入。初期Lv.10・高初期能力・低成長（<code>EXP×0.35 / 成長×0.40</code>）・常時被ダメ <code>-28%</code>・周囲2.8マス強力オーラ（火力+10% / 防御+10%）。</li>
          <li><strong>非売品 Tier 4 レア装備（Sランク前提ドロップ）</strong>：
            <br>・Ch.1：Stage 7（全救出＋S → 🏆C4ISRコア）／ Stage 8（S → ⚡試作電磁レール弾）／ Stage 9（S → 👑英雄勲章「鋼鉄の星」）
            <br>・Ch.2：Stage 10（S → 🔥統合戦術オーバードライブ）／ Stage 11A・11B（S → 🕶️先進アクティブ光学迷彩）／ Stage 12（加入時装備 → 🛡️守護神の老将勲章）／ Stage 13A・13B（S → 🛰️イージス統合防空リンク）
          </li>
        </ul>
      </div>
    `;
  }
};
