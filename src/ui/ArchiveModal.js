// クリア後特典資料：日本立憲連邦（JPN）近代防衛白書 ＆ リヴァイアサン戦役 正式検証録 モーダル＆PDF印刷出力
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.ArchiveModal = class ArchiveModal {
  constructor() {
    this.elModal = document.getElementById('archive-modal');
    this.elBody = document.getElementById('archive-body');
    this.elNav = document.getElementById('archive-chapter-nav');
    this.elStatusBadge = document.getElementById('archive-clearance-badge');
    this.btnClose = document.getElementById('btn-archive-close');
    this.btnPrint = document.getElementById('btn-archive-print');

    this.unlockState = { normalCleared: false, hardCleared: false, bestDifficulty: null };
    this.activeChapter = 'all';

    if (this.btnClose) {
      this.btnClose.onclick = () => this.hide();
    }
    if (this.btnPrint) {
      this.btnPrint.onclick = () => this.openPrintableWhitepaper();
    }
    if (this.elModal) {
      this.elModal.addEventListener('click', (e) => {
        if (e.target === this.elModal) this.hide();
      });
    }
  }

  isOpen() {
    return Boolean(this.elModal && !this.elModal.classList.contains('hidden'));
  }

  show(unlockState) {
    this.unlockState = unlockState || { normalCleared: true, hardCleared: false, bestDifficulty: 'NORMAL' };
    this.activeChapter = 'all';
    this.render();
    if (this.elModal) {
      this.elModal.classList.remove('hidden');
    }
    if (window.TacticalGame.Online) {
      window.TacticalGame.Online.trackEvent('archive_open', {
        hard_unlocked: Boolean(this.unlockState.hardCleared),
        best_diff: this.unlockState.bestDifficulty || 'NORMAL',
      });
    }
  }

  hide() {
    if (this.elModal) {
      this.elModal.classList.add('hidden');
    }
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

  static isTdRanked() {
    try {
      if (ArchiveModal.isDebugPreview()) return true;
      return localStorage.getItem('td_rank_submitted') === '1';
    } catch (e) { return false; }
  }

  // 機密欄（HARD以上クリアで解禁／#00のみランキング登録特典で先行解禁／未解禁時はロック表示）
  renderSecretBlock(title, authorLabel, bodyHtml) {
    const isPreviewBonus = title && title.includes('#00') && ArchiveModal.isTdRanked();
    if (this.unlockState.hardCleared || isPreviewBonus) {
      const badge = (!this.unlockState.hardCleared && isPreviewBonus) ? '🎁 【ランキング登録特典・先行解禁】' : '🔓 【機密解禁】';
      return `
        <div class="arc-note arc-note-secret">
          <div class="arc-note-head">${badge}${title} <span class="arc-note-author">— ${authorLabel}</span></div>
          <div class="arc-note-body">${bodyHtml}</div>
        </div>
      `;
    }
    const extraHint = (title && title.includes('#00'))
      ? '<br>🏆 <strong>なお、スコアランキングへ1回登録するとこの暗号電文 #00 が即時先行解禁されます！</strong>'
      : '';
    return `
      <div class="arc-note arc-note-locked">
        <div class="arc-note-head">🔒 【機密指定・閲覧制限】${title}</div>
        <div class="arc-note-body">
          この暗号電文・検閲済み追記は <strong>HARD</strong> または <strong>VERY HARD</strong> でキャンペーンを完全制圧すると解禁されます。${extraHint}
        </div>
      </div>
    `;
  }

  renderMinaseNote(bodyHtml) {
    return `
      <div class="arc-note arc-note-minase">
        <div class="arc-note-head">📡 【水瀬 栞・C4ISR補足メモ】</div>
        <div class="arc-note-body">${bodyHtml}</div>
      </div>
    `;
  }

  // 全7章データ構築
  static isDebugPreview() {
    try {
      const sp = new URLSearchParams(window.location.search);
      return sp.get('debug') === '1' || sp.get('multiverse') === 'all';
    } catch (e) { return false; }
  }

  static getMultiverseState() {
    const empty = { taisei: { cleared: false, ritsuryo: false }, td: { cleared: false, hard: false }, cic: { cleared: false, hard: false } };
    if (ArchiveModal.isDebugPreview()) {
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
    const mv = ArchiveModal.getMultiverseState();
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

  getChapters() {
    const mv = ArchiveModal.getMultiverseState();
    const chapters = [
      {
        id: 'ch0',
        short: '第0章',
        title: '第0章：編纂趣意書 ＆ 国家基本プロフィール',
        html: `
          <div class="arc-meta-banner">
            <div><strong>文書分類：</strong>防衛大学校・戦史研究部 編纂（部内限・戦後正式公開版）</div>
            <div><strong>対象世界線：</strong>WORLDLINE-B［国際コード：JPN］— ドイツ流・連邦立憲君主制ルート</div>
            <div><strong>余白注記：</strong>水瀬 栞（C4ISR情報分析）／ ヴィクトル・クラウス准将（同盟国軍事顧問）</div>
          </div>
          <h4>📄 戦史研究部 まえがき</h4>
          <p>本書は、先の大戦（通称「リヴァイアサン戦役」）において崩壊寸前の国内防衛線を支え、ついに敵国の完成型超兵器を沈黙させた後方警備基地部隊の戦訓を記録するとともに、我が<strong>日本立憲連邦（JPN）</strong>の軍制・装備体系・統治構造の起源を総括した公式戦史白書である。</p>
          <p>なぜ中央の正規軍団が緒戦で混乱し、地方へ左遷されていた一介の警備司令官が国を救うことになったのか——その答えは、150年前の「本気の戊辰戦争」と、プロイセン（ドイツ）流の連邦立憲制を導入した建国の経緯に深く根ざしている。</p>
          ${this.renderMinaseNote('司令官、長い作戦本当にお疲れさまでした！ 戦史研究部の堅苦しい白書ですが、私がこっそり現場目線の注釈を入れておきました。コーヒー片手にどうぞ。')}
          ${this.renderSecretBlock(
            'クラウス准将 本国参謀本部宛て暗号電文 #00',
            '同盟国派遣軍事顧問 ヴィクトル・クラウス准将',
            '本国参謀長殿。貴官が興味を示していた極東の盟友国の「公式白書」を入手した。表向きの美辞麗句の裏に、この国の強さと致命的な病巣がすべて書かれている。私の私的所見を各章の余白に付す。'
          )}
          <h4>🏛 国家基本データ（日本立憲連邦）</h4>
          <table class="arc-table">
            <tbody>
              <tr><th>正式国名</th><td><strong>日本立憲連邦</strong>（<em>Constitutional Federation of Japan</em>／旧称：大日本連邦帝国）</td></tr>
              <tr><th>国際コード</th><td><strong>JPN</strong></td></tr>
              <tr><th>建国（現体制）</th><td>明治元年（1868年）戊辰開戦〜明治4年（1871年）五稜郭勅使和解・連邦憲法制定（元号・西暦併用）</td></tr>
              <tr><th>政体</th><td><strong>ドイツ流・連邦立憲君主制</strong>（連邦中央政府＋旧諸藩系譜の自治邦による二層統治）</td></tr>
              <tr><th>皇室の位置づけ</th><td><strong>立憲君主・国家統合の象徴</strong>。明治〜戦前は連邦の最高調停者・統帥権の源泉（実権は宰相と参謀本部）。現代は実権を持たぬ象徴君主として栄典・統合の要を担う。</td></tr>
              <tr><th>首都・主要地域</th><td>東京連邦特別市（中央政府・軍令部）／西南中枢邦（薩長肥系譜）／奥羽・北越自治邦群（旧幕府・会津・長岡系譜）</td></tr>
              <tr><th>家族・市民法</th><td><strong>戸籍制度と近代市民法の折衷</strong>。出自・家格・学閥の意識が今なお社会の裏側に色濃く残存。</td></tr>
              <tr><th>通貨・軍事予算</th><td>円（戦時作戦通貨換算：CR）。厳格な大蔵・軍令部縦割り予算と設計書承認制。</td></tr>
            </tbody>
          </table>
        `,
      },
      {
        id: 'ch1',
        short: '第1章',
        title: '第1章：「本気の戊辰戦争（1868–1871）」とプロイセン急接近の真相',
        html: `
          <h4>🔥 恭順なき江戸開城と、白河関までの大泥沼</h4>
          <p>1840年のアヘン戦争以降、列強の圧力に晒された幕末日本。当時、<strong>幕府にはフランス</strong>、<strong>薩長（維新政府）にはイギリス</strong>がそれぞれ強く肩入れしていた。</p>
          <p>1868年、江戸を戦火に巻き込まないための<strong>江戸開城</strong>こそ実施されたものの、この世界線において徳川本隊は恭順しなかった。精鋭の旗本とフランス式近代陸軍（伝習隊）を温存したまま北方へ転戦し、ゲリラ戦を展開しながら仙台付近で<strong>長岡・会津・奥羽諸藩と合流</strong>——ここに史実とは比較にならない凄惨な<strong>「本気の戊辰戦争」</strong>が幕を開けた。</p>
          <ul class="arc-list">
            <li><strong>日和見諸藩の壊滅：</strong>勝ち馬に乗ろうと旧式装備のまま維新軍へ参陣した諸藩軍は、幕府軍の容赦ない徹底抗戦の前に次々と各個撃破され、ほぼ壊滅状態に陥った。</li>
            <li><strong>長岡ガトリング砲陣地と側面強襲：</strong>北越・奥羽戦線では、<strong>長岡藩が築いたガトリング砲陣地</strong>が圧倒的な火網で維新軍の進撃を釘付けにし、その側面から<strong>伝習隊および新選組から臨時編成された決死の切り込み隊</strong>が突入。この激戦で<strong>土佐藩・水戸藩は藩主の首を取られ、薩長側からも著名な維新志士が多数討ち死に</strong>する惨事となった。</li>
            <li><strong>白河関への押し戻し：</strong>一時は維新軍の戦線が<strong>白河関まで押し戻される</strong>大泥沼へ発展。維新政府側も最終的にまともに軍を維持できたのは<strong>薩摩・長州・肥前の三雄藩</strong>のみであった。</li>
          </ul>
          <h4>📜 英義勇軍介入の危機と、五稜郭の勅使和解</h4>
          <p>泥沼の消耗戦が長引く中、薩長に肩入れしていた<strong>イギリスが「義勇軍の直接参戦（軍事介入）」へ動き出す</strong>という国家存亡の危機が浮上した。このままでは旧幕府側のフランスも巻き込んだ英仏代理戦争・分割植民地化は避けられない——そう判断した朝廷は1871年、薩長肥のメンツよりも日本の独立保全を優先し、五稜郭に籠城していた旧幕府軍本隊へ電撃的に<strong>「朝敵認定の取り消し（官軍・賊軍の認定はうやむやとする）」を告げる勅使</strong>を派遣。名誉ある和解・開城降伏を成立させて英仏から介入の大義名分を一瞬で奪い去り、内戦を終結させた。</p>
          <p>この結末は、国家OSを決定づけた。</p>
          <ol class="arc-list">
            <li><strong>皇室の不可欠な権威：</strong>薩長肥の武力ではなく「英仏の直接介入から日本を救った皇室の調停」で内戦が終わったため、皇室は旧幕府・奥羽側からも連邦統合の要として敬意を集め、<strong>ドイツ帝国型の連邦立憲君主制（大日本連邦帝国）</strong>が成立した。</li>
            <li><strong>イギリス離れとプロイセン（ドイツ）急接近：</strong>陸戦でフランス式伝習隊と長岡新兵器に散々苦しめられたことに加え、<strong>内戦の泥沼に乗じて義勇軍で直接介入しようとしたイギリスへの強烈な不信感</strong>が決定打となり、維新政府は<strong>イギリスと距離を置き、明治初期からアジアへの領土的野心が薄く欧州最強の陸軍国であったプロイセン（ドイツ）へ急接近</strong>した。この時招聘された軍事顧問団との絆が、150年後の同盟国（クラウス准将の母国）との鉄壁の同盟の起源である。</li>
          </ol>
          ${this.renderMinaseNote('防衛大の戦史講義で必ず習うやつですね。「長岡のガトリング陣地で正面を止めて、側面から切り込み隊で叩く」って……よく考えたら、私たちの部隊がやってる「前衛で足止めして側面・後方（FLANK/BACK）から叩く戦術」とそっくりじゃないですか！？')}
          ${this.renderSecretBlock(
            'クラウス准将 暗号電文 #01',
            'ヴィクトル・クラウス准将',
            '我が国（旧プロイセン）の顧問団が150年前にこの国へ招かれた本当の理由は、維新政府の「恐怖」だ。長岡と伝習隊にボロボロにされた薩長肥は、二度と内戦で負けぬよう欧州最強の陸軍システムを丸ごと買い込んだ。皮肉なことに、そのプロイセン流戦術を現代で最も完璧に体現していたのが、彼らが干していた旧幕府系譜の司令官だったのだがな。'
          )}
        `,
      },
      {
        id: 'ch2',
        short: '第2章',
        title: '第2章：「殺すに殺せぬ旧幕府派」と「生かしつつ干す」150年',
        html: `
          <h4>⚖️ 公式には「和解」、実態は「中央軍閥 vs 傍流」</h4>
          <p>五稜郭の勅使和解により、旧幕府・長岡・会津・奥羽諸藩の「朝敵」指定は公式に消滅した。しかも彼らは<strong>数が多すぎるうえ実戦経験も豊富</strong>であり、粛清・排除すれば国家そのものが立ち行かなくなる規模だった。</p>
          <p>そのため新政府は旧幕府派を連邦自治邦や軍・官僚機構へ吸収したが、中央の軍令部・大蔵省・帝国宰相府の要職は、最後まで軍を維持した<strong>薩摩・長州・肥前の三雄藩閥</strong>が独占した。結果として生まれたのが、<strong>「表向きは和解・対等だが、予算と出世ポストだけは徹底的に干す」</strong>という日本立憲連邦特有の二重構造である。</p>
          <ul class="arc-list">
            <li><strong>軍内部の左遷構造：</strong>どれほど戦術眼や階級があっても、旧幕府・奥羽系譜の将校は中央参謀本部から遠ざけられ、辺境や後方の訓練・警備基地へ配置され続けた。</li>
            <li><strong>民間社会・学閥への波及：</strong>同じプロイセン流の厳格な序列・学閥・稟議文化は民間産業界にも深く根付いている。中央の帝国大学系譜と地方・傍流の格差、あるいは企業の中央研究所における「課程博士 vs 社会人博士」や「事業部と工場の縦割り」など、現代のビジネス・R&amp;D現場でも150年前のOSがそのまま稼働している。</li>
          </ul>
          ${this.renderMinaseNote('司令官が「無駄に階級だけ高いのに、なぜか警備班とT-4練習機しか置いてない後方基地の所長」だった理由、これですよね……。おかげで前線が崩れたとき、この戦区で一番階級が高い司令官が自然に正規軍を束ねられたわけですから、中央の人事部にはある意味感謝かも？')}
          ${this.renderSecretBlock(
            '水瀬 栞・検閲削除済み追記（内部傍受メモ）',
            '後方警備基地 C4ISR担当 水瀬 栞',
            '（※戦史研究部の検閲で消されたメモ）実は戦後、中央軍令部の幹部たちが「最初から司令官の才能を見込んで後方予備戦力を任せていた」と報告書を書き換えようとしていたのを、通信傍受ログで見つけちゃいました。あきれすぎて黒沢さんにはまだ見せていません。'
          )}
        `,
      },
      {
        id: 'ch3',
        short: '第3章',
        title: '第3章：国産4ティア防衛装備開発史 ＆ 国民世論調査',
        html: `
          <h4>🛡️ 国産兵器系譜と「設計書・換装チケット」縦割り予算の裏話</h4>
          <p>戦後の軍制再編（大日本連邦帝国→日本立憲連邦）を経ても、プロイセン仕込みの重工業重視と「自国製兵器への執念」は受け継がれた。</p>
          <ul class="arc-list">
            <li><strong>陸軍機甲・火砲系譜：</strong>61式戦車 → 90式戦車 → 10式戦車(C4I) ／ 89式IFV → 87式RCV → 16式MCV ／ FH70 → 99式自走砲 → MLRS</li>
            <li><strong>空軍制空・支援系譜：</strong>T-4練習機 → F-4EJ改 → F-15J → F-35A / F-X</li>
          </ul>
          <p>一方で、官僚主義の極みとして悪名高いのが<strong>装備調達の縦割り承認システム</strong>である。たとえ現場に潤沢な作戦資金（CR）があっても、大蔵・装備庁の認可である<strong>「Tier 2 特別換装チケット」「Tier 3 汎用開発設計書」「Tier 4 兵科専用試作設計書」</strong>の稟議が降りなければ、上位兵器の開発ラインは絶対に動かない。現場の司令官が血の滲む戦果で設計書を勝ち取って初めて、最新鋭機が配備されるのである。</p>

          <h4>📊 JPN国民世論調査「親しみを感じる国／感じない国」（戦後最新統計）</h4>
          <div class="arc-poll-grid">
            <table class="arc-table">
              <thead><tr><th style="width:52px;">順位</th><th>💙 親しみを感じる国</th><th>理由（国民アンケート抜粋）</th></tr></thead>
              <tbody>
                <tr><td><strong>1位</strong></td><td><strong>同盟国（プロイセン／ドイツ系譜）</strong></td><td>「150年来の揺るぎない盟友」「クラウス准将の救援に泣いた」「職人気質が日本人と合う」</td></tr>
                <tr><td><strong>2位</strong></td><td><strong>北欧・中欧の立憲工業諸国</strong></td><td>「規律と技術力を重んじる堅実な国柄に共感」「派手さはないが信頼できる」</td></tr>
                <tr><td><strong>3位</strong></td><td><strong>米国（経済・技術パートナー）</strong></td><td>「民間技術や航空電子機器の協力相手」「ただし連邦制の思想はかなり違う」</td></tr>
              </tbody>
            </table>
            <table class="arc-table">
              <thead><tr><th style="width:52px;">順位</th><th>💔 親しみを感じない国</th><th>理由（国民アンケート抜粋）</th></tr></thead>
              <tbody>
                <tr><td><strong>1位</strong></td><td><strong>侵略隣国（超兵器開発元）</strong></td><td>「問答無用で電撃侵略してきた」「リヴァイアサンの恐怖は忘れない」</td></tr>
                <tr><td><strong>2位</strong></td><td><strong>フランス</strong></td><td>「幕末に幕府へ肩入れして内戦を泥沼化させた記憶が微妙に残る」「ポピュリズムやスト文化が理解しがたい」</td></tr>
                <tr><td><strong>3位</strong></td><td><strong>イギリス</strong></td><td>「戊辰戦争の泥沼に乗じて義勇軍で直接介入しようとした二枚舌外交への根強い不信感」「陸戦ドクトリンも役に立たなかった」</td></tr>
              </tbody>
            </table>
          </div>
          ${this.renderMinaseNote('世論調査、ぶっちぎりの1位が同盟国なのは納得ですね！ それにしても150年前の戊辰戦争のしこりでフランスとイギリスが仲良くワースト2・3位に入っているあたり、我が国民の記憶力の良さ（執念深さ？）がうかがえます。')}
          ${this.renderSecretBlock(
            'クラウス准将 暗号電文 #02',
            'ヴィクトル・クラウス准将',
            '興味深い世論調査だ。我が国への好感度が圧倒的1位なのは喜ばしいが、本国の上層部には一つ警告しておく。Stage 12で露呈した通り、我が国とJPNの軍は<strong>150年も同盟していながら、戦車・装甲車の部品規格を統一していない（現地補給効率25%）</strong>。互いの職人気質と官僚のプライドが招いた失態だ。次期共同開発では必ずボルト1本から規格を揃えねばならん。'
          )}
        `,
      },
      {
        id: 'ch4',
        short: '第4章',
        title: '第4章：リヴァイアサン戦役 正式戦史総括',
        html: `
          <h4>🎖 なぜ後方警備基地の部隊が国を救えたのか</h4>
          <p>超兵器「アイアン・リヴァイアサン」を前面に立てた近隣国の電撃侵攻により、中央の正規軍団は深刻な指揮麻痺に陥った。その危機を覆したのは、<strong>「通信タイムラグの先を読み、偵察網（C4ISR）を張り、地形と兵站（弾薬・展開時間）を徹底管理する」</strong>という、泥臭くも本質的な戦術の積み重ねであった。</p>
          <ol class="arc-list">
            <li><strong>Chapter 1（本土防衛戦）：</strong>警備班・野戦支援班・T-4練習機という最低限の手札から防衛線を構築し、後退してきた正規軍（剛田の61式戦車・如月のF-4EJ改ら）を「無駄に高い司令官階級」のもとへ自然に統合。試作超兵器を撃破し本土崩壊を食い止めた。</li>
            <li><strong>Chapter 2（同盟国反攻作戦）：</strong>国内で最も統制の取れた精鋭部隊として海外派遣特命を受け、孤軍奮闘するクラウス准将の同盟国軍を救援。同盟国軍が戦力の大半を失いながらも敵の超兵器生産工場を破壊した直後、残された最後の完成型超兵器「リヴァイアサン Mk.II」を主人公部隊が完全沈黙させたことで戦争は終結した。</li>
          </ol>
          <h4>🕊 戦後エピローグ（司令官のその後）</h4>
          <p>戦後、連邦議会および皇室より最高位の名誉勲章を授与された司令官であったが、中央軍令部の派閥抗争には一切関心を示さず、部下たち（黒沢・剛田・如月・水瀬ら）の栄転を見届けると、静かに退役を選んだと伝えられる。</p>
          <p class="arc-epilogue-quote"><em>退役後は、国内大手化学メーカーの中央研究所で研究管理職（室長）を務めている甥の「事業部と工場の板挟み」の愚痴を聞きながら、穏やかな余生を送ったという。</em></p>
          ${this.renderMinaseNote('司令官が退役の挨拶のときに「俺はもう十分働いた。あとはお前たちの時代だ」って笑って去っていかれたの、今でも覚えています。……あ、ちなみに退役後に甥っ子さんと飲んでいるところを偶然見かけたんですが、甥っ子さんも司令官そっくりに胃を痛めていましたよ！')}
          ${this.renderSecretBlock(
            'クラウス准将 暗号電文 #03',
            'ヴィクトル・クラウス准将',
            '最終決戦の戦術ログを精査した。あの司令官は、敵のステルス・デコイ・背後奇襲という極限状況下で、誰一人として見捨てず、かつ冷徹にコストと通信遅延を計算し抜いた。出身や派閥にこだわってこれほどの名将を後方基地へ左遷していたJPN中央官僚の無能さには呆れるばかりだが……彼のような現場の将校が生き残っている限り、この国はまだ滅びん。'
          )}
        `,
      },
      {
        id: 'ch5',
        short: '第5章',
        title: '第5章：この世界線の「影」と戦後の課題',
        html: `
          <h4>🌑 勝利の裏側に残る構造的歪み</h4>
          <p>勝利の栄光の裏側で、日本立憲連邦（JPN）は依然として深刻な構造的課題を抱えている。</p>
          <ol class="arc-list">
            <li><strong>硬直した官僚主義と縦割り行政：</strong>今回の戦役で露呈した「想定外の有事に対する中央の即応力欠如」と「設計書・稟議偏重の予算制度」は、戦後も既得権益の抵抗により抜本改革が遅れている。</li>
            <li><strong>薩長肥中央閥と旧幕府・奥羽傍流の地域格差：</strong>英雄となった司令官の活躍により軍内部の派閥人事は一時的に是正されたが、国家インフラ投資や経済中枢の偏在は150年の蓄積ゆえに容易には解消されていない。</li>
            <li><strong>戦後復興と軍拡の財政負担：</strong>超兵器迎撃のために投入された莫大な戦時国債と、損耗した同盟国軍への復興支援コストが、次世代の納税者へ重くのしかかっている。</li>
          </ol>
          ${this.renderMinaseNote('戦争に勝っても、お役所仕事と予算の壁はしぶとく残るんですよね……。でも、私たちが現場で証明した「出自や派閥じゃなく、実力と連携で国を守る」という実績だけは、誰にも消せません。')}
        `,
      },
      {
        id: 'ch6',
        short: '第6章',
        title: '第6章：反実仮想レポート「あり得たかもしれない二つの歴史」',
        html: `
          <h4>🔭 防衛大学校・比較戦史研究班のシミュレーション</h4>
          <p>防衛大学校・比較戦史研究班は、1840〜1870年の開国動乱期における国家選択の分岐点について、地政学・軍事史の観点から<strong>2つの反実仮想モデル</strong>を報告している。</p>
          <ul class="arc-list">
            <li>
              <strong>モデルA：公武合体・幕藩合議制モデル</strong><br>
              1868年に戊辰戦争が回避され、幕府と朝廷の妥協（公武合体）によって緩やかな諸大名合議制へ軟着陸していた場合。内戦による国力損耗は避けられ、高い治安を保ちつつ時代に合わせて<strong>段階的な身分開放と緩やかな議会制（貴族合議の上院＋下院）</strong>へ移行したであろう。一方でプロイセン流の統一参謀本部や重工業動員体制の整備は大きく立ち遅れ、<strong>「遅れてきた近代化」への焦りと段階的開放の過程で滞留した旧士族層・諸藩の不満を解消するため、20世紀初頭に大陸進出を試みた可能性が高い</strong>。しかし各藩の独自兵制の系譜を引く寄合所帯と脆弱な兵站では泥沼戦を戦い抜けず列強の干渉で撤退を余儀なくされ、以後は<strong>緩やかな立憲秩序と農商・軽工業を基盤とする穏健な中立・中堅国</strong>へ収斂したはずだ、と分析している。
            </li>
            <li>
              <strong>モデルC：フランス型・急進共和革命モデル</strong><br>
              五稜郭の勅使和解が成立せず、幕府側のフランス軍事顧問団の影響や急進派の台頭が暴走し、幕府だけでなく<strong>朝廷（皇室）までも廃止するフランス型共和革命</strong>へ突入していた場合。藩閥や旧幕府系譜といった出自のしがらみは一掃された反面、外交は一貫してフランス陣営へ傾斜し、<strong>第一次世界大戦ではドイツ（我々の盟友）と敵対して参戦、ドイツ領南洋諸島を分捕った</strong>と推算される。その後はフランス式エリート養成機関（グランゼコール）仕込みのテクノクラート官僚を送り込み、南洋諸島で<strong>大規模プランテーション経営（および多国籍商社化）</strong>を展開したであろう。しかし「皇室」という最終調停者を失った本国は激しい政権交代と世論分断に晒され、長期的な国防戦略が<strong>選挙と大衆迎合（ポピュリズム）の風向き</strong>に振り回される危うい市民共和国になった、と警鐘を鳴らしている。
            </li>
          </ul>

          <h4>📊 3大歴史モデル 比較分析表（防衛大学校・戦史研究班まとめ）</h4>
          <table class="arc-table">
            <thead>
              <tr>
                <th style="width:15%;">比較項目</th>
                <th style="width:27%;">モデルA：公武合体・幕藩合議型<br><small>（大陸進出挫折→穏健中堅国）</small></th>
                <th style="width:31%;">現実：日本立憲連邦 (JPN)<br><small>（プロイセン流・連邦立憲軍制）</small></th>
                <th style="width:27%;">モデルC：仏型・急進共和革命型<br><small>（親仏南洋経営→世論政治国家）</small></th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>1868年の選択</th>
                <td>戊辰回避・幕府と朝廷の公武合体・大名合議制</td>
                <td><strong>本気の戊辰戦争→五稜郭勅使和解→ドイツ流連邦制</strong></td>
                <td>幕府解体・朝廷廃止・フランス型急進共和革命</td>
              </tr>
              <tr>
                <th>統治の核と皇室</th>
                <td>朝廷・諸侯合議から<strong>段階的開放・緩やかな二院制立憲君主制</strong>へ移行</td>
                <td><strong>象徴立憲君主＋連邦官僚・軍令部</strong>（中央閥 vs 地方自治邦）</td>
                <td>朝廷廃止／直接民意・議会・選挙世論の直結</td>
              </tr>
              <tr>
                <th>20世紀の対外路線</th>
                <td>遅れてきた近代化として<strong>大陸進出を試みるも兵站不足で挫折</strong>→中立路線へ</td>
                <td><strong>プロイセン（ドイツ）系譜の同盟を150年堅持</strong>（第一次大戦も敵対せず）</td>
                <td><strong>常に親仏陣営</strong>。第一次大戦でドイツと敵対し<strong>南洋諸島を奪取・プランテーション経営</strong></td>
              </tr>
              <tr>
                <th>軍事と装備</th>
                <td>各藩の独自兵制が残る寄合所帯／重工業動員は遅延</td>
                <td><strong>国産4ティア装備（61式〜10式）・厳格な階級＆兵站戦術</strong></td>
                <td>伝統軍紀を否定した文民優位・契約軍制／選挙の風向きで予算乱高下</td>
              </tr>
              <tr>
                <th>構造的課題（影）</th>
                <td>近代化遅延と漸進改革ゆえの既得権益・閉塞感</td>
                <td><strong>官僚主義の硬直・中央閥と旧幕府傍流の格差</strong></td>
                <td>特権エリート（多国籍資本）と大衆の分断・ポピュリズムによる国防空洞化</td>
              </tr>
            </tbody>
          </table>

          ${this.renderMinaseNote('もし内戦がなかったら、もっと穏やかな国になっていたのかな……とも思いますが、寄合所帯の軍隊で大陸に打って出て泥沼化するのもキツいですね。かといって、盟友のクラウス准将たちと敵対して南洋でプランテーション経営をしながら、選挙と世論に軍隊が振り回される共和制もちょっと勘弁してほしいかも。派閥に干されて苦労はしましたけど、私はやっぱりこの国の現場で司令官と戦えてよかったです！')}
          ${this.renderSecretBlock(
            'クラウス准将 暗号電文 #04（最終報告）',
            'ヴィクトル・クラウス准将',
            '興味深い反実仮想だ。特にモデルC――もし貴国がフランス流革命へ走り、第一次大戦で我が国から南洋諸島を奪ってプランテーション経営を始めていたとしたら、我々は今日こうして背中を預け合うこともなかっただろう。そして世論と選挙に振り回される共和制の軍隊など、想像するだけで胃が痛くなるな。<br>我が盟友国JPNもまた、硬直した官僚と派閥の業を背負っているが――戦場で実力を示した者を最後に正当に称えるだけの「軍人の誇り」はまだ死んでいなかった。<br>司令官殿、もし次に再び戦火が上がる日が来たら、その時は規格を統一した戦車で、もう一度共に戦おう。—— ヴィクトル・クラウス'
          )}
        `,
      },
      {
        id: 'ch7',
        short: '第7章',
        title: '第7章：国家統治アーキテクチャ設計仕様書（JPN-OS 技術白書抜粋）',
        html: `
          <div class="arc-meta-banner">
            <strong>文書ID：JPN-ARCH-SPEC-202X</strong> ／ 編纂：防衛大学校・戦史研究部 ＆ 連邦行政制度調査室<br>
            <strong>分類：</strong>部内限 / RESTRICTED（戦後総括・技術仕様補遺）
          </div>

          <h4>1. システム概要 ＆ 設計思想（Design Philosophy）</h4>
          <p>本システム（日本立憲連邦統治基盤：通称 <strong>JPN-OS</strong>）は、1868〜1871年（明治元年〜4年）の「本気の戊辰戦争」および五稜郭勅使和解を経て、旧来の統治資産（皇室・戸籍・諸藩構造）を温存したまま、プロイセン（ドイツ）流の連邦立憲君主制・統一参謀本部・重工業官僚アーキテクチャを移植・統合して構築された<strong>高規律・縦割り階層型・重工業連邦ガバナンス基盤</strong>である。</p>
          <p>1871年建国時に設定された基本原則は、<strong>「内戦再発の完全封じ込めと独立保全（皇室を最終調停者とし、旧幕府勢力を粛清せず自治邦へ吸収・無力化）」「重工業・正規軍制の自前構築（プロイセン式兵站・国産兵器開発によるハードパワー担保）」「中央官僚・軍令部による厳格な縦割り統制（大蔵省予算査定・設計書承認制による規律維持）」「表向きの市民平等と実態上の中枢固定（薩長肥中央閥による政権安定化）」</strong>の4点に集約される。</p>

          <h4>2. コア・コンポーネント仕様一覧</h4>
          <table class="arc-table">
            <thead>
              <tr>
                <th style="width:13%;">レイヤー</th>
                <th style="width:21%;">コンポーネント</th>
                <th style="width:33%;">実装仕様 ＆ 設計上の利点</th>
                <th style="width:33%;">設計上のトレードオフ</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>認証・ID層</th>
                <td><strong>戸籍ディレクトリ（LDAP）<br>＆ 非公式属性ACL</strong><br><small>（出身・学閥）</small></td>
                <td>戸籍制度と近代市民法の折衷により、全連邦市民へ法の下の形式的な平等・参政権を付与しつつ、家族・本籍地・学歴の連続的な公的記録基盤を維持。旧幕府・奥羽系譜の市民も法的に対等な構成員として統合し、社会的分断の暴発を防止する。</td>
                <td>法的差別は撤廃されているものの、中央官庁・軍令部・民間大企業の昇進ルーティングにおいて、出身邦（西南中枢邦 vs 奥羽・北越自治邦）や学閥・肩書（帝国大学系譜 vs 地方傍流、課程博士 vs 社会人博士等）が非公式なアクセス制御リスト（ACL）として常時作用し、傍流人材の機会損失を生む。</td>
              </tr>
              <tr>
                <th>入力・意思決定層</th>
                <td><strong>連邦二層ルーター<br>＆ ウォーターフォール承認ゲート</strong><br><small>（設計書・チケットAPI）</small></td>
                <td>東京連邦特別市（中央政府・軍令部）と旧諸藩系譜の自治邦による二層ルーティング、および大蔵省・装備庁・軍令部の多段同期ゲート（設計書・換装チケット制）を採用。平時の予算規律、装備標準化、および現場の独走防止において高い統制力を発揮する。</td>
                <td>承認ゲートの硬直性が極めて高く、想定外の電撃侵攻（事例：リヴァイアサン戦役）発生時に意思決定の致命的な遅延を招く。現場に十分な作戦資金（CR）が存在しても、中央の設計書トークンが発行されない限り上位装備の開発・配備ラインが稼働しない。</td>
              </tr>
              <tr>
                <th>制御層<br><small>（コントロールプレーン）</small></th>
                <td><strong>立憲Rootアービタ（皇室）<br>＆ 中央縦割りオーケストレータ</strong><br><small>（宰相府・参謀本部）</small></td>
                <td>五稜郭勅使和解で権威を確立した皇室を連邦統合・典範の最終調停アービタとし、実務を宰相府とプロイセン流の統一参謀本部が統括。旧幕府・奥羽側からも皇室への敬意が維持されるため、150年間内戦を再発させずに連邦の統一性と対外独立を担保している。</td>
                <td>中央軍閥（薩長肥系譜）が中枢オーケストレータを長期占有した結果、制御層自体が既得権益の防衛と責任回避（戦後の報告書書き換え・検閲等）へ最適化され、現場からの異常検知や危機時の抜本的自己刷新が阻害される。</td>
              </tr>
              <tr>
                <th>言語・演算層</th>
                <td><strong>独自規格ランタイム</strong><br><small>（プロイセン式C4ISR ＆<br>4ティア重工業スタック）</small></td>
                <td>元号・西暦併用の日本語基盤上に、プロイセン式兵站・C4ISR理論と近代法制を完全内製化。国産4ティア防衛装備（61式〜10式戦車、T-4〜F-X等）を一貫開発できる高い重工業・R&Dランタイムを保持する。</td>
                <td>官僚機構と技術現場の強い職人気質・サイロ構造（企業の事業部と工場の断絶を含む）により、150年来の同盟国（ドイツ系譜）とすら戦車・装甲車の部品インターフェースを統一できておらず、共同作戦時の現地補給効率が25%まで低下する。</td>
              </tr>
              <tr>
                <th>決済・財政層</th>
                <td><strong>縦割り予算配分エンジン</strong><br><small>（円／CR台帳 ＆<br>戦時国債モジュール）</small></td>
                <td>国際標準に準拠した近代法定通貨（円／戦時作戦通貨換算：CR）、個人・法人の近代標準二層課税（源泉徴収・法人税）、および戦時国債発行モジュールを備え、重工業投資および大規模軍備調達を機動的に実行可能。大蔵省の厳格な査定ロジックにより、平時のポピュリズム的バラ撒きや財政破綻を抑止する。</td>
                <td>予算配分エンジンの重み付けが西南中枢邦・中央閥へ慢性的に偏在し、奥羽・北越自治邦とのインフラ・地域格差が150年かけて固定化。また、超兵器迎撃や同盟国復興支援に伴う莫大な戦時国債が次世代納税者へ重い債務負荷として残存する。</td>
              </tr>
              <tr>
                <th>監視・評価層</th>
                <td><strong>派閥バイアス人事スケジューラ<br>＆ 戦時実戦オーバーライド</strong></td>
                <td>平時は厳格な階級序列・試験・稟議実績による明確なガバナンス秩序を維持。一方、極限の実戦環境下では、出身や派閥を超越して戦果を挙げた現場指揮官を最終的に正当評価する「軍人の誇り」による評価オーバーライドが機能する。</td>
                <td>平時のスケジューラ評価関数が「出自・派閥・前例踏襲」へ過適合しているため、実力ある旧幕府・奥羽系譜の将校を「高い階級のまま後方警備基地へ退避（左遷）する（生かしつつ干す）」リソース誤配分が常態化している。</td>
              </tr>
            </tbody>
          </table>

          <h4>3. 既知の制約 ＆ フェイルオーバー条件（Known Limitations）</h4>
          <ul class="arc-list">
            <li><strong>LIMIT-01（中央閥の硬直化と想定外有事の初動麻痺）：</strong>大蔵省・軍令部の縦割り承認制と派閥偏重人事により、平時の想定を超える電撃侵攻・超兵器投入（事例：リヴァイアサン戦役）発生時、中央正規軍団が深刻な指揮麻痺と初動崩壊を起こす脆弱性を構造的に内包している。</li>
            <li><strong>LIMIT-02（同盟間インターオペラビリティの欠如）：</strong>150年来の同盟国（プロイセン／ドイツ系譜）と強固な戦略的信頼関係を維持しながらも、双方の官僚的プライドと独自仕様偏重（ボルト1本からの規格不統一）により、戦時共同作戦における現地補給効率が25%へ低下する深刻な兵站ボトルネックを抱える。</li>
            <li><strong>LIMIT-03（設計外の皮肉なフェイルオーバー『左遷傍流ノード』依存）：</strong>中央司令部および前線正規軍団が麻痺した際の事実上の危機回避が、「高い階級のまま後方警備基地へ干されていた旧幕府・奥羽系譜の有能な傍流将校が、戦区内の階級序列上自然に敗残正規軍を統合して戦線を立て直す」という<strong>人事歪みが生んだ設計外の副作用</strong>に依存している。なお、戦後においても既得権益の抵抗により、派閥人事および縦割り稟議の抜本改革は遅延し続けている。</li>
          </ul>

          ${this.renderSecretBlock(
            'クラウス准将 暗号電文 補遺',
            'ヴィクトル・クラウス准将',
            '興味深い「技術仕様書」だ。感情を排して書き出すと、我が盟友国JPNの最大の皮肉が浮き彫りになるな——「中央が150年かけて旧幕府系の名将を干していたおかげで、前線が崩壊したときに最も有能な予備ノードが後方に無傷で残っていた」というわけだ。もっとも、次もそんな偶然が通用するとは思わんことだな。—— ヴィクトル・クラウス'
          )}
          ${mv.taisei.cleared ? this.renderSecretBlock(
            '🔗 平行世界連動解禁：クラウス准将 暗号電文・番外［世界線A：ERE］',
            'ヴィクトル・クラウス准将',
            '『大政稟議』踏破記録を検知。——極秘の反実仮想資料を入手した。貴国が1868年に内戦を回避し、701年製の古代法典を改修したまま21世紀へ到達した世界線があるらしい。しかも法定通貨が全国共通『おこめ券』で、国債は金利0%のうえ債権者が徳のために自ら償還放棄するというのだ……我が国の財務省と参謀本部が聞いたら卒倒するな。だが、それで誰一人飢えず兵站も止まらないのだとすれば、嗤ってばかりもいられんか。'
          ) : ''}
          ${mv.cic.cleared ? this.renderMinaseNote('【🔗 平行世界連動解禁：世界線C・CIC観測メモ】別のシミュレーション世界（CIC）では、司令官が戦場から直通電話で広報や人権委に怒られながら戦ってたらしいですよ！？ うちの縦割り稟議もキツいですけど、あれに比べたらまだマシ……かも？') : ''}
        `,
      },
    ];
    if (mv.allCleared) {
      chapters.push({
        id: 'ch8',
        short: '🌌 統合補遺',
        title: '特別付録：マルチバース統合補遺 — 3大統治OS比較マトリクス（全3作踏破特典）',
        html: `
          <div class="arc-meta-banner">
            <strong>🌌 三世界線・全踏破特典</strong> ／ 対象：大政稟議［ERE］・TACTICAL COMMAND［JPN］・TACTICAL COMMAND: CIC［CIC］
          </div>
          <h4>「銀行（ERE）・メーカー（JPN）・Web（CIC）」— ドメイン過剰適用という世界のバグ</h4>
          <p>1840〜1870年の分岐から生まれた3つの国家OSは、いずれも悪意あるディストピアではなく、<strong>「それぞれが本気で解決したかった課題」へ最適化した結果、単一アーキテクチャを国家の全領域へ過剰適用してしまった（ドメイン不適合）</strong>ことで固有の影を生んでいる。</p>
          <table class="arc-table">
            <thead>
              <tr>
                <th style="width:14%;">比較軸</th>
                <th style="width:28%;">⛩ ERE（RitsuryoOS v2.0）</th>
                <th style="width:29%;">⚙ JPN（JPN-OS）</th>
                <th style="width:29%;">🕊 CIC（CIC-OS）</th>
              </tr>
            </thead>
            <tbody>
              <tr><th>ITシステム類型</th><td><strong>銀行の勘定系</strong>（701年製メインフレーム無停止保守）</td><td><strong>メーカーのオンプレ基幹</strong>（自社工場・縦割りERP）</td><td><strong>Web系クラウドSaaS</strong>（1868年フルスクラッチ・API）</td></tr>
              <tr><th>認証・ID層</th><td>家門階層RBAC ＆ 資格昇格トークン（電子米穀手帳）</td><td>戸籍ディレクトリ（LDAP）＆ 非公式属性ACL（出身・学閥）</td><td>e-Citizenship（3分発行の住民票トークン）</td></tr>
              <tr><th>意思決定層</th><td>二院制デバウンス稟議 ＆ バイパス割込（電子目安箱）</td><td>連邦二層ルーター ＆ ウォーターフォール承認ゲート</td><td>リアルタイム直接参政API（SNS世論直結）</td></tr>
              <tr><th>制御層</th><td>太政官アクティブ-アクティブ ＆ 禁裏Rootフェイルオーバー</td><td>立憲Rootアービタ ＆ 中央縦割りオーケストレータ</td><td>オープン・ガバナンス内閣（B2B業務委託・SLA免責）</td></tr>
              <tr><th>言語・演算層</th><td>閉域縦書き『律令網』＆ 単一GW（博多電子関所）</td><td>独自規格ランタイム（C4ISR・同盟国とボルト非互換）</td><td>二層実行環境（仏語CLI / CIC語UI）</td></tr>
              <tr><th>決済・財政層</th><td>実物米ペッグ（おこめ券）・家門法人一括課税・0%国債</td><td>円／CR台帳・近代二層課税・縦割り予算配分</td><td>二重通貨（ユーロ×Cr）・社会福祉の個人民事負債化</td></tr>
              <tr><th>監視・評価層</th><td>全国大福帳相互監視 ＆ 加点主義『徳』スコア</td><td>派閥バイアス人事スケジューラ ＆ 戦時実戦オーバーライド</td><td>国際ベンチマークAPI ＆ ゼロサム相対評価</td></tr>
              <tr><th>小さな中央の丸投げ先</th><td><strong>地元の共同体（里の雑徭・家門）</strong>へオフロード</td><td>中央縦割りを維持しつつ地方自治邦へ二層分担</td><td><strong>海外のB2B業務委託（グローバルSaaS）</strong>へオフロード</td></tr>
              <tr><th>一族の距離感</th><td>現役国軍の伯父と化学工房親方の父が同居する大家族</td><td>退役軍人の叔父が、化学メーカー中研室長の甥の愚痴を聞く</td><td>15歳で改姓・独立して以来顔を合わせていない甥を思う</td></tr>
            </tbody>
          </table>
          <p><small>※全3作品をご踏破いただき、誠にありがとうございました！</small></p>
        `,
      });
    }
    return chapters;
  }

  render() {
    if (!this.elBody || !this.elNav) return;
    const chapters = this.getChapters();

    if (this.elStatusBadge) {
      if (this.unlockState.hardCleared) {
        this.elStatusBadge.textContent = 'CLEARANCE: TOP SECRET（機密暗号電文・全解禁済）';
        this.elStatusBadge.className = 'arc-clearance-badge top-secret';
      } else {
        this.elStatusBadge.textContent = 'CLEARANCE: STANDARD（通常白書解放 ／ HARD制圧で機密電文解禁）';
        this.elStatusBadge.className = 'arc-clearance-badge standard';
      }
    }

    this.elNav.innerHTML = `
      <button class="arc-nav-btn ${this.activeChapter === 'all' ? 'active' : ''}" data-ch="all">📚 全章通し読み</button>
      ${chapters.map((c) => `
        <button class="arc-nav-btn ${this.activeChapter === c.id ? 'active' : ''}" data-ch="${c.id}">${c.short}</button>
      `).join('')}
    `;
    this.elNav.querySelectorAll('.arc-nav-btn').forEach((btn) => {
      btn.onclick = () => {
        this.activeChapter = btn.dataset.ch;
        this.render();
        if (this.elBody) this.elBody.scrollTop = 0;
      };
    });

    const visibleChapters = this.activeChapter === 'all'
      ? chapters
      : chapters.filter((c) => c.id === this.activeChapter);

    this.elBody.innerHTML = visibleChapters.map((c) => `
      <section class="arc-chapter" id="arc-${c.id}">
        <h3 class="arc-chapter-title">${c.title}</h3>
        ${c.html}
      </section>
    `).join('') + `
      <div class="arc-sister-links">
        <div class="arc-sister-title">🌐 付録：シリーズ姉妹作ポータル（1840年の分岐点 ＆ 別の世界線）</div>
        <div class="arc-sister-row">
          <a href="https://mor826.github.io/taisei_ringi/" target="_blank" rel="noopener noreferrer" class="ctrl-btn" style="text-decoration:none;border-color:#dc2626;color:#fecaca;background:rgba(153,27,27,0.28);">🏛 1840年・分岐前の歴史『大政稟議』へ →</a>
          <a href="https://mor826.github.io/tactical-command-cic/" target="_blank" rel="noopener noreferrer" class="ctrl-btn" style="text-decoration:none;border-color:#0ea5e9;color:#bae6fd;background:rgba(14,165,233,0.18);">📡 別世界線の司令室『TACTICAL COMMAND: CIC』へ →</a>
        </div>
      </div>
    `;
  }

  // A4白紙・PDF保存/印刷用の公式防衛白書レイアウトを別ウィンドウで開く
  openPrintableWhitepaper() {
    const chapters = this.getChapters();
    const clearanceText = this.unlockState.hardCleared
      ? 'TOP SECRET（HARD以上完走・機密暗号電文 全解禁版）'
      : 'STANDARD（NORMAL完走・部内限通常版）';

    const printHtml = `<!DOCTYPE html>
<html lang="ja">
<head>
  <meta charset="UTF-8" />
  <title>日本立憲連邦（JPN）近代防衛白書 ＆ リヴァイアサン戦役 正式検証録</title>
  <style>
    @page { size: A4; margin: 16mm 15mm; }
    * { box-sizing: border-box; }
    body {
      font-family: "Yu Mincho", "Hiragino Mincho ProN", "Meiryo", serif;
      color: #0f172a;
      background: #f8fafc;
      margin: 0;
      padding: 20px;
      line-height: 1.72;
      font-size: 10.5pt;
    }
    .print-toolbar {
      max-width: 820px;
      margin: 0 auto 16px;
      padding: 10px 14px;
      background: #0f172a;
      color: #f8fafc;
      border-radius: 6px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-family: "Segoe UI", "Meiryo", sans-serif;
      font-size: 13px;
    }
    .print-toolbar button {
      background: #d97706;
      color: #fff;
      border: none;
      padding: 7px 16px;
      border-radius: 4px;
      font-weight: bold;
      cursor: pointer;
    }
    .paper {
      max-width: 820px;
      margin: 0 auto;
      background: #ffffff;
      padding: 28px 34px;
      box-shadow: 0 2px 16px rgba(15, 23, 42, 0.12);
      border-top: 6px solid #1e3a5f;
    }
    .cover {
      border: 2px solid #1e3a5f;
      padding: 20px 22px;
      margin-bottom: 22px;
      background: #f8fafc;
      position: relative;
    }
    .stamp {
      position: absolute;
      top: 14px;
      right: 16px;
      border: 2px solid #991b1b;
      color: #991b1b;
      font-family: "Meiryo", sans-serif;
      font-weight: bold;
      font-size: 11px;
      padding: 3px 10px;
      letter-spacing: 0.1em;
    }
    .cover-eyebrow {
      font-family: "Segoe UI", sans-serif;
      font-size: 10px;
      letter-spacing: 0.14em;
      color: #1e3a5f;
      font-weight: bold;
    }
    .cover h1 {
      margin: 6px 0 8px;
      font-size: 19pt;
      color: #0f172a;
      line-height: 1.3;
    }
    .cover-sub {
      font-size: 9.5pt;
      color: #334155;
      font-family: "Meiryo", sans-serif;
    }
    .arc-chapter {
      margin-bottom: 22px;
      page-break-inside: avoid;
    }
    .arc-chapter-title {
      font-family: "Meiryo", sans-serif;
      font-size: 12.5pt;
      color: #1e3a5f;
      border-bottom: 2px solid #b45309;
      padding-bottom: 4px;
      margin: 18px 0 10px;
    }
    h4 {
      font-family: "Meiryo", sans-serif;
      font-size: 10.5pt;
      color: #1e293b;
      margin: 12px 0 6px;
    }
    p { margin: 0 0 8px; }
    .arc-list { margin: 4px 0 10px; padding-left: 20px; }
    .arc-list li { margin-bottom: 5px; }
    .arc-meta-banner {
      background: #f1f5f9;
      border-left: 4px solid #1e3a5f;
      padding: 8px 12px;
      margin-bottom: 10px;
      font-family: "Meiryo", sans-serif;
      font-size: 9pt;
    }
    .arc-table {
      width: 100%;
      border-collapse: collapse;
      margin: 8px 0 12px;
      font-size: 9pt;
      font-family: "Meiryo", sans-serif;
    }
    .arc-table th, .arc-table td {
      border: 1px solid #cbd5e1;
      padding: 6px 8px;
      text-align: left;
      vertical-align: top;
    }
    .arc-table th {
      background: #1e3a5f;
      color: #ffffff;
    }
    .arc-note {
      border-radius: 4px;
      padding: 8px 12px;
      margin: 10px 0;
      font-size: 9.2pt;
      font-family: "Meiryo", sans-serif;
      page-break-inside: avoid;
    }
    .arc-note-minase {
      background: #eff6ff;
      border-left: 4px solid #2563eb;
    }
    .arc-note-secret {
      background: #fffbeb;
      border: 1px solid #d97706;
      border-left: 4px solid #b45309;
    }
    .arc-note-locked {
      background: #f1f5f9;
      border: 1px dashed #94a3b8;
      color: #475569;
    }
    .arc-note-head {
      font-weight: bold;
      margin-bottom: 4px;
      color: #0f172a;
    }
    .arc-epilogue-quote {
      padding: 8px 12px;
      background: #f8fafc;
      border-left: 3px solid #64748b;
      color: #334155;
    }
    .arc-sister-links {
      margin: 12px 0;
      padding: 10px 12px;
      border: 1px solid #cbd5e1;
      background: #f8fafc;
      font-family: "Meiryo", sans-serif;
      font-size: 9pt;
    }
    .arc-sister-links a {
      color: #1e3a5f !important;
      background: none !important;
      border: none !important;
      display: block;
      margin-top: 4px;
    }
    .footer-end {
      margin-top: 24px;
      padding-top: 10px;
      border-top: 1px solid #94a3b8;
      text-align: center;
      font-size: 8.5pt;
      color: #64748b;
      font-family: "Meiryo", sans-serif;
    }
    @media print {
      body { background: #ffffff; padding: 0; }
      .print-toolbar { display: none !important; }
      .paper { box-shadow: none; padding: 0; max-width: none; }
    }
  </style>
</head>
<body>
  <div class="print-toolbar">
    <span>📄 ブラウザの印刷ダイアログで「送信先：PDFに保存」を選ぶとPDFファイルとして保存できます。</span>
    <button onclick="window.print()">🖨️ PDF保存 / 印刷</button>
  </div>
  <div class="paper">
    <div class="cover">
      <div class="stamp">部内限 / RESTRICTED</div>
      <div class="cover-eyebrow">DEFENSE ACADEMY HISTORICAL ARCHIVE // WORLDLINE-B [JPN]</div>
      <h1>日本立憲連邦（JPN）近代防衛白書<br>＆ リヴァイアサン戦役 正式検証録</h1>
      <div class="cover-sub">
        編纂：防衛大学校・戦史研究部 ／ 閲覧権限：${clearanceText}<br>
        TACTICAL COMMAND (TD) キャンペーン完全制圧 特典資料
      </div>
    </div>
    ${chapters.map((c) => `
      <section class="arc-chapter">
        <h3 class="arc-chapter-title">${c.title}</h3>
        ${c.html}
      </section>
    `).join('')}
    <div class="footer-end">
      【防衛大学校・戦史研究部 部内限アーカイブ 完】 — TACTICAL COMMAND (TD) / WORLDLINE-B [JPN]
    </div>
  </div>
</body>
</html>`;

    const win = window.open('', '_blank');
    if (!win) {
      alert('ポップアップがブロックされました。ブラウザのポップアップ許可設定を有効にしてもう一度お試しください。');
      return;
    }
    win.document.open();
    win.document.write(printHtml);
    win.document.close();
    if (window.TacticalGame.Online) {
      window.TacticalGame.Online.trackEvent('archive_print', {
        hard_unlocked: Boolean(this.unlockState.hardCleared),
      });
    }
  }
};
