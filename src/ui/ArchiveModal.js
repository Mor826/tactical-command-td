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

  // 防衛白書スタイル戦略版図マップ（東アジア＆中欧・北ドイツ連邦）インラインSVG
  renderWorldMapsHtml() {
    return `
      <div class="arc-map-grid">
        <div class="arc-map-card">
          <div class="arc-map-title">🗺️ 図1：21世紀 東アジア戦略勢力図（JPN ＆ 北ドイツ極東拠点）</div>
          <svg viewBox="0 0 460 330" width="100%" xmlns="http://www.w3.org/2000/svg" class="arc-map-svg">
            <rect width="460" height="330" fill="#0c1b33" rx="6"/>
            <!-- 緯線・経線グリッド -->
            <g stroke="#1e3a5f" stroke-width="0.6" stroke-dasharray="3,3">
              <line x1="0" y1="75" x2="460" y2="75"/><line x1="0" y1="150" x2="460" y2="150"/><line x1="0" y1="225" x2="460" y2="225"/>
              <line x1="115" y1="0" x2="115" y2="330"/><line x1="230" y1="0" x2="230" y2="330"/><line x1="345" y1="0" x2="345" y2="330"/>
            </g>
            <!-- 大陸人民連邦（国共内戦で本土を制圧し、冷戦後の混乱でウラル以東・中央アジアまで吸収した大陸共産政権） -->
            <path d="M0,0 L265,0 L255,62 L160,64 L142,102 L160,136 L154,162 L175,180 L165,204 L182,235 L155,270 L105,302 L0,302 Z" fill="#4c1d24" stroke="#ef4444" stroke-width="1.2"/>
            <text x="86" y="34" fill="#fda4af" font-size="8.2" font-family="Meiryo,sans-serif" text-anchor="middle">旧ソ・ウラル以東〜中央アジア統合圏</text>
            <!-- 満洲：中華民国（東北緩衝国／親米・日独・清の正統継承承認） -->
            <path d="M160,64 L255,62 L244,82 L236,118 L206,126 L160,136 L142,102 Z" fill="#1e3a5f" stroke="#fbbf24" stroke-width="1.3"/>
            <text x="196" y="92" fill="#fef08a" font-size="8.6" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="middle">満洲（中華民国）</text>
            <text x="196" y="103" fill="#fde68a" font-size="6.8" font-family="Meiryo,sans-serif" text-anchor="middle">東北緩衝国・米独投資圏</text>
            <text x="58" y="192" fill="#fca5a5" font-size="10.5" font-weight="bold" font-family="Meiryo,sans-serif">大陸人民連邦</text>
            <text x="48" y="206" fill="#f87171" font-size="7.6" font-family="Meiryo,sans-serif">（大陸共産政権・非承認）</text>
            <text x="54" y="294" fill="#fca5a5" font-size="7.5" font-family="Meiryo,sans-serif" text-anchor="middle">旧仏印（衛星圏）</text>

            <!-- 極東白軍緩衝国（沿海州・ウラジオストク返還） -->
            <path d="M265,0 L335,0 L328,55 L292,102 L262,126 L236,118 L244,82 L255,62 Z" fill="#1e3a2f" stroke="#4ade80" stroke-width="1.2"/>
            <text x="275" y="48" fill="#86efac" font-size="9.5" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="middle">極東白軍</text>
            <text x="275" y="61" fill="#86efac" font-size="9" font-family="Meiryo,sans-serif" text-anchor="middle">緩衝国</text>
            <circle cx="268" cy="112" r="3" fill="#4ade80"/>
            <text x="274" y="115" fill="#bbf7d0" font-size="8" font-family="Meiryo,sans-serif">ウラジオストク</text>

            <!-- 朝鮮（戦後保護国解消・親JPN同盟国） -->
            <path d="M206,126 L242,126 L252,162 L240,196 L216,198 L206,168 Z" fill="#334155" stroke="#94a3b8" stroke-width="1.1"/>
            <text x="225" y="160" fill="#e2e8f0" font-size="9" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="middle">朝鮮</text>
            <text x="225" y="172" fill="#cbd5e1" font-size="7.2" font-family="Meiryo,sans-serif" text-anchor="middle">(親JPN同盟)</text>

            <!-- 旅順〜釜山 縦貫鉄道ライン（株式保有） -->
            <path d="M188,144 L216,154 L236,190" fill="none" stroke="#facc15" stroke-width="2" stroke-dasharray="4,2"/>
            <!-- 旅順（JPN軍港） -->
            <circle cx="186" cy="144" r="4.5" fill="#facc15" stroke="#0f172a" stroke-width="1"/>
            <text x="180" y="135" fill="#fde047" font-size="8.5" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="end">★旅順(JPN)</text>
            <!-- 青島（北ドイツ軍港） -->
            <circle cx="169" cy="175" r="4.5" fill="#22d3ee" stroke="#0f172a" stroke-width="1"/>
            <text x="163" y="191" fill="#67e8f9" font-size="8.5" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="end">✦青島(北独軍港)</text>
            <!-- 上海（国際共同租界）＆ 香港（英領） -->
            <rect x="174" y="226" width="6.5" height="6.5" transform="rotate(45 177 229)" fill="#f472b6" stroke="#0f172a" stroke-width="0.9"/>
            <text x="170" y="233" fill="#fbcfe8" font-size="7.6" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="end">◆上海(共同租界)</text>
            <rect x="136" y="280" width="6.5" height="6.5" transform="rotate(45 139 283)" fill="#f472b6" stroke="#0f172a" stroke-width="0.9"/>
            <text x="131" y="286" fill="#fbcfe8" font-size="7.6" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="end">◆香港(英領)</text>
            <!-- 釜山（軍港使用権）＆ 済州島（JPN領） -->
            <circle cx="238" cy="191" r="3.8" fill="#facc15" stroke="#0f172a" stroke-width="1"/>
            <text x="244" y="194" fill="#fde047" font-size="7.6" font-weight="bold" font-family="Meiryo,sans-serif">釜山(使用権)</text>
            <ellipse cx="222" cy="208" rx="5.5" ry="3" fill="#2563eb" stroke="#93c5fd" stroke-width="0.9"/>
            <text x="214" y="218" fill="#93c5fd" font-size="7.8" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="end">済州島(JPN領)</text>

            <!-- 蝦夷・樺太自治邦（北樺太・千島・北海道） -->
            <path d="M352,14 L366,18 L368,66 L354,68 L348,38 Z" fill="#1d4ed8" stroke="#60a5fa" stroke-width="1.2"/>
            <path d="M376,66 L418,30 L424,36 L382,74 Z" fill="#1d4ed8" stroke="#60a5fa" stroke-width="1"/>
            <path d="M332,76 L372,72 L386,92 L364,114 L334,110 L328,92 Z" fill="#1d4ed8" stroke="#60a5fa" stroke-width="1.2"/>
            <text x="366" y="12" fill="#93c5fd" font-size="8" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="middle">北樺太・千島</text>
            <text x="357" y="96" fill="#dbeafe" font-size="8.5" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="middle">蝦夷・樺太</text>

            <!-- 本州・四国・九州（奥羽・東京・西南中枢） -->
            <path d="M336,120 L358,124 L356,168 L342,194 L300,206 L272,202 L268,188 L302,182 L328,162 Z" fill="#2563eb" stroke="#93c5fd" stroke-width="1.2"/>
            <path d="M276,208 L296,206 L294,218 L276,216 Z" fill="#2563eb" stroke="#93c5fd" stroke-width="1"/>
            <path d="M254,208 L272,208 L270,234 L256,232 Z" fill="#2563eb" stroke="#93c5fd" stroke-width="1.1"/>
            <!-- 沖縄諸島 -->
            <circle cx="222" cy="258" r="3" fill="#3b82f6"/><circle cx="212" cy="268" r="2.5" fill="#3b82f6"/>
            <!-- 東京連邦特別市 -->
            <circle cx="338" cy="182" r="3.8" fill="#ffffff" stroke="#1d4ed8" stroke-width="1.2"/>
            <text x="346" y="185" fill="#ffffff" font-size="8.5" font-weight="bold" font-family="Meiryo,sans-serif">東京</text>
            <text x="364" y="148" fill="#bfdbfe" font-size="8" font-family="Meiryo,sans-serif">奥羽・北越</text>
            <text x="276" y="236" fill="#bfdbfe" font-size="8" font-family="Meiryo,sans-serif">西南中枢</text>

            <!-- 台湾自治邦（JPN構成邦） -->
            <path d="M188,266 L198,274 L194,302 L182,296 L182,274 Z" fill="#1d4ed8" stroke="#60a5fa" stroke-width="1.3"/>
            <text x="204" y="286" fill="#93c5fd" font-size="8.5" font-weight="bold" font-family="Meiryo,sans-serif">台湾自治邦</text>
            <text x="204" y="297" fill="#cbd5e1" font-size="7.5" font-family="Meiryo,sans-serif">(電子・C4ISR)</text>

            <!-- 南洋諸島（北ドイツ太平洋補給拠点） -->
            <path d="M350,270 L412,296" stroke="#22d3ee" stroke-width="1.6" stroke-dasharray="4,3"/>
            <polygon points="416,298 406,298 410,290" fill="#22d3ee"/>
            <text x="348" y="264" fill="#67e8f9" font-size="8.5" font-weight="bold" font-family="Meiryo,sans-serif">✦ 南洋諸島軍港へ</text>
            <text x="348" y="275" fill="#a5f3fc" font-size="7.5" font-family="Meiryo,sans-serif">（北ドイツ太平洋拠点）</text>

            <!-- 凡例 -->
            <rect x="8" y="306" width="444" height="19" fill="rgba(15,23,42,0.86)" rx="3"/>
            <text x="12" y="319" fill="#e2e8f0" font-size="7.2" font-family="Meiryo,sans-serif">■青:JPN　★黄:JPN拠点　✦水:北独拠点　◆桃:上海租界/英領香港　■紺黄:満洲(中華民国)　■緑:白軍　■赤:大陸人民連邦</text>
          </svg>
        </div>

        <div class="arc-map-card">
          <div class="arc-map-title">🗺️ 図2：21世紀 中欧・北ドイツ連邦（プロイセン系譜）版図</div>
          <svg viewBox="0 0 460 330" width="100%" xmlns="http://www.w3.org/2000/svg" class="arc-map-svg">
            <rect width="460" height="330" fill="#0c1b33" rx="6"/>
            <g stroke="#1e3a5f" stroke-width="0.6" stroke-dasharray="3,3">
              <line x1="0" y1="80" x2="460" y2="80"/><line x1="0" y1="165" x2="460" y2="165"/><line x1="0" y1="250" x2="460" y2="250"/>
              <line x1="115" y1="0" x2="115" y2="330"/><line x1="230" y1="0" x2="230" y2="330"/><line x1="345" y1="0" x2="345" y2="330"/>
            </g>
            <!-- 海域ラベル -->
            <text x="72" y="42" fill="#64748b" font-size="9.5" font-family="Meiryo,sans-serif">北海</text>
            <text x="276" y="38" fill="#64748b" font-size="9.5" font-family="Meiryo,sans-serif">バルト海</text>

            <!-- フランス（西側：戦後 自由フランス帰還・民主復帰） -->
            <path d="M0,120 L84,126 L98,210 L82,298 L0,298 Z" fill="#1e293b" stroke="#64748b" stroke-width="1"/>
            <text x="42" y="210" fill="#cbd5e1" font-size="10" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="middle">フランス</text>
            <text x="42" y="223" fill="#94a3b8" font-size="7.2" font-family="Meiryo,sans-serif" text-anchor="middle">(自由仏帰還・民主化)</text>

            <!-- 大陸赤色圏（東側：1945年休戦ライン） -->
            <path d="M386,36 L460,36 L460,298 L392,298 L376,205 L386,115 Z" fill="#4c1d24" stroke="#ef4444" stroke-width="1.1"/>
            <text x="424" y="158" fill="#fca5a5" font-size="9.5" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="middle">東方</text>
            <text x="424" y="172" fill="#fca5a5" font-size="9.5" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="middle">赤色圏</text>
            <text x="424" y="185" fill="#f87171" font-size="7" font-family="Meiryo,sans-serif" text-anchor="middle">(1945休戦線)</text>

            <!-- ポーランド（旧ロシア領側で独立・回廊なし） -->
            <path d="M294,132 L386,115 L376,214 L298,214 L274,174 Z" fill="#1e3a2f" stroke="#4ade80" stroke-width="1.1"/>
            <text x="334" y="166" fill="#86efac" font-size="9.5" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="middle">ポーランド</text>
            <text x="334" y="179" fill="#bbf7d0" font-size="7.8" font-family="Meiryo,sans-serif" text-anchor="middle">(ワルシャワ中心)</text>

            <!-- 中欧独立諸国（チェコ・ハンガリー等：1945年南独より返還・独立） -->
            <path d="M298,214 L376,214 L392,298 L286,298 L304,264 Z" fill="#27364d" stroke="#94a3b8" stroke-width="1"/>
            <text x="342" y="252" fill="#cbd5e1" font-size="8.2" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="middle">チェコ・洪</text>
            <text x="342" y="264" fill="#94a3b8" font-size="7" font-family="Meiryo,sans-serif" text-anchor="middle">(戦後独立回復)</text>

            <!-- 北ドイツ連邦（プロイセン系譜：東プロイセンまで完全地続き！） -->
            <path d="M84,126 L124,78 L178,64 L232,74 L288,68 L342,48 L384,56 L386,115 L314,122 L284,142 L298,214 L242,208 L194,186 L98,194 Z" fill="#0e7490" stroke="#38bdf8" stroke-width="1.6"/>
            <text x="206" y="112" fill="#f0f9ff" font-size="11.5" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="middle">北ドイツ連邦（プロイセン系譜）</text>
            <text x="206" y="126" fill="#bae6fd" font-size="8.2" font-family="Meiryo,sans-serif" text-anchor="middle">※ポーランド回廊なし・東プロイセンまで地続き</text>

            <!-- 主要都市プロット -->
            <circle cx="142" cy="88" r="3" fill="#ffffff"/><text x="148" y="90" fill="#e0f2fe" font-size="8" font-family="Meiryo,sans-serif">ハンブルク</text>
            <circle cx="204" cy="140" r="4" fill="#fde047" stroke="#0f172a" stroke-width="1"/><text x="211" y="143" fill="#fef08a" font-size="8.8" font-weight="bold" font-family="Meiryo,sans-serif">★ベルリン</text>
            <circle cx="282" cy="80" r="3" fill="#ffffff"/><text x="282" y="92" fill="#e0f2fe" font-size="7.8" font-family="Meiryo,sans-serif" text-anchor="middle">ダンツィヒ</text>
            <circle cx="352" cy="68" r="4" fill="#fde047" stroke="#0f172a" stroke-width="1"/>
            <text x="352" y="81" fill="#fef08a" font-size="8.2" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="middle">ケーニヒスベルク</text>
            <text x="352" y="91" fill="#bae6fd" font-size="7.3" font-family="Meiryo,sans-serif" text-anchor="middle">(東プロイセン)</text>
            <circle cx="268" cy="186" r="3" fill="#ffffff"/><text x="262" y="197" fill="#e0f2fe" font-size="7.8" font-family="Meiryo,sans-serif" text-anchor="end">ブレスラウ(シュレージエン)</text>

            <!-- 南ドイツ連邦（バイエルン＋オーストリア連合・独立民主連邦） -->
            <path d="M98,194 L194,186 L242,208 L298,214 L304,264 L238,288 L158,284 L96,256 Z" fill="#78350f" stroke="#f59e0b" stroke-width="1.3"/>
            <text x="196" y="236" fill="#fef3c7" font-size="10.5" font-weight="bold" font-family="Meiryo,sans-serif" text-anchor="middle">南ドイツ連邦</text>
            <text x="196" y="250" fill="#fde68a" font-size="8" font-family="Meiryo,sans-serif" text-anchor="middle">（バイエルン＋オーストリア連合）</text>
            <circle cx="164" cy="264" r="2.8" fill="#fde68a"/><text x="158" y="274" fill="#fde68a" font-size="7.8" font-family="Meiryo,sans-serif" text-anchor="end">ミュンヘン</text>
            <circle cx="266" cy="260" r="2.8" fill="#fde68a"/><text x="272" y="264" fill="#fde68a" font-size="7.8" font-family="Meiryo,sans-serif">ウィーン</text>

            <!-- 凡例 -->
            <rect x="8" y="306" width="444" height="19" fill="rgba(15,23,42,0.86)" rx="3"/>
            <text x="16" y="319" fill="#e2e8f0" font-size="8" font-family="Meiryo,sans-serif">■ 水色:北ドイツ連邦(同盟国)　■ 茶:南ドイツ連邦(別国家/経済協調)　■ 緑:ポーランド　■ 赤:東方赤色圏</text>
          </svg>
        </div>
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
              <tr><th>首都・主要地域</th><td>東京連邦特別市（中央政府・軍令部）／西南中枢邦（薩長肥系譜）／奥羽・北越自治邦群（旧幕府・会津・長岡系譜）／蝦夷・樺太自治邦／台湾自治邦（電子・C4ISR拠点）</td></tr>
              <tr><th>家族・市民法</th><td><strong>戸籍制度と近代市民法の折衷</strong>。出自・家格・学閥の意識が今なお社会の裏側に色濃く残存。</td></tr>
              <tr><th>通貨・軍事予算</th><td>円（戦時作戦通貨換算：CR）。5正面要衝の常時防衛により<strong>平時でも国防費が対GDP比 3.5〜4.5%（先進立憲国中トップクラスの重負担）</strong>に達し、厳格な大蔵・軍令部縦割り査定と設計書承認制が敷かれている。</td></tr>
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
          <h4>🌍 20世紀の4つの節目：日清・日露・二度の世界大戦と「アメリカ化しない日本」</h4>
          <p>1871年、史実のドイツ帝国成立と同じ年に発足した「大日本連邦帝国」は、150年におよぶ日独同盟を軸に、現実とは大きく異なる20世紀を歩んだ。</p>
          <ul class="arc-list">
            <li><strong>日清戦争（1894–1895）と「日独ダブルゲート」：</strong>プロイセン直伝の陸軍ドクトリンで勝利し、琉球帰属・朝鮮独立・台湾獲得に加え、ドイツが同盟国であるため<strong>三国干渉が起きず遼東半島（旅順）を確保</strong>。同時期にドイツが対岸の<strong>山東半島（青島）</strong>を租借したことで、渤海湾を挟み込む「日独共同防衛ゲート」が完成した。</li>
            <li><strong>日露戦争（1904–1905）— 海軍劣化の辛勝と国産自前主義への覚醒：</strong>旅順をすでに保有しドイツが欧州でロシアを牽制したため陸戦は優勢だった一方、日英同盟がなく英国から主力戦艦を買えなかった日本海軍は劣勢を強いられた。対バルチック艦隊決戦は機雷原・夜間水雷・旅順要塞砲を総動員して突破を阻止したものの、<strong>主力艦の大半を失うボロボロの辛勝</strong>に終わる。このトラウマから「二度と外国造船所に頼らない」という<strong>国産重工業・兵器自前主義</strong>が国是として刻まれた。戦後、大蔵省の財政現実主義から朝鮮は直接併合せず、<strong>釜山・済州島と旅順接続用の縦貫鉄道のみを押さえる保護国</strong>に留めた。さらに満洲奥地の経済開発も自前投資の赤字を避けるため<strong>米国資本（ハリマン鉄道構想の延長）およびドイツ資本へ門戸開放</strong>され、「旅順軍港・縦貫鉄道を守るJPN軍＝満洲の米独資本を守る防波堤」という協調構造が確立した（のちの国共内戦で満洲へ撤退した中華民国・東北緩衝国の後ろ盾となる）。</li>
            <li><strong>第一次世界大戦（1914–1918）— ウラジオストク攻略と北ドイツの存続：</strong>ドイツ側で東アジア限定参戦。寒冷地適性の高い<strong>奥羽・北越自治邦（旧幕府・会津・長岡系譜）の師団</strong>を主力に<strong>ウラジオストク攻略・北樺太確保・ハバロフスク手前でのシベリア鉄道遮断</strong>を達成し、米英からの対露補給路を断った。早期崩壊したロシアは西側が赤化（ソ連化）したが、極東には<strong>経済自立のためウラジオストクを返還した親日独の「白軍緩衝国」</strong>を樹立し、日本は<strong>北樺太・千島の帰属を確定</strong>。欧州ではドイツ帝国が崩壊を免れ痛み分け講和へ持ち込んだものの、オーストリア帝国崩壊の余波でドイツは南北に分裂——<strong>旧プロイセン中心の「北ドイツ関税同盟圏（クラウス准将の母国直系）」</strong>が規律ある立憲国家として存続する一方、南ドイツ・オーストリア圏が戦後混乱で過激ファシズム化した。</li>
            <li><strong>第二次世界大戦（1939–1945）と「ジブラルタル型」要衝＆連邦自治邦の維持：</strong>第一次大戦で賠償金を得られず世界恐慌で破綻した<strong>フランス本土が赤化革命</strong>（旧共和派は北アフリカ等の旧植民地へ逃れ<strong>「自由フランス」</strong>を樹立）、内陸で困窮した<strong>南ドイツ諸邦もドイツ帝国から離脱してオーストリアと合邦（アンシュルス）</strong>し、急進ファシズム化してチェコ・ハンガリー・バルカンへ進出する「中欧帝国」化を図った。1939年、<strong>西の赤化フランス×東の赤化ソ連による北ドイツ東西挟み撃ち</strong>に南独中欧帝国（＋イタリア）が絡む三つ巴の大戦が勃発すると、欧州赤化を恐れた英米・自由フランスが防波堤たる<strong>北ドイツ連邦＆JPN</strong>へ全面協調・航空機支援へ踏み切った。東アジアで日本は、盟友・北ドイツ連邦（青島駐留軍）とともに赤化ソ連および大陸赤色勢力の侵攻を迎え撃ち、要衝を守り抜いた。1945年に赤化フランスと南独ファシズムが崩壊すると、フランスは自由フランスが本土復帰して民主化、南独側はチェコ・バルカンを手放しオーストリアと共に民主的な<strong>『南ドイツ連邦』</strong>として独立（緩やかな中欧経済圏で協調）。ヴェルサイユ条約によるポーランド回廊の分断もソ連によるベルリン占領も存在しないため、同盟国は<strong>『北ドイツ連邦（プロイセン系譜）』として21世紀の現在もベルリン〜ダンツィヒ〜東プロイセン（ケーニヒスベルク）・シュレージエンまで地続きの領土を保持</strong>している（クラウス准将も東プロイセン出身の生粋のプロイセン軍人）。戦後の日本は国名を<strong>『日本立憲連邦（JPN）』</strong>へ穏健移行したが、敗戦していない以上、正当に帰属した領土や軍事上の生命線を手放す理由はなかった。日清戦争で正式帰属した<strong>台湾は「台湾自治邦（台北帝国大学系譜の半導体・C4ISR電子戦R&amp;D拠点）」</strong>、第一次大戦で確定した<strong>北樺太・千島は「蝦夷・樺太自治邦」</strong>として連邦構成邦に留まり、戦後の国共内戦では国民党・旧共和派が米・日・独の後ろ盾がある<strong>満洲へ撤退して『中華民国（東北緩衝国）』を樹立</strong>（清朝の対外債務と条約義務を履行し続けたため国際的に正統継承国として承認）。一方、山海関以南と旧仏印を実効支配した<strong>大陸共産政権（大陸人民連邦）</strong>は、清朝の対外債務と条約承継を拒否して「明の後継」を自称したため国際的非承認のまま孤立。清の承継者でない以上<strong>沿岸租借地（旅順・青島・上海共同租界・英領香港）の返還を法的に要求する根拠がなく</strong>、また列強側も「満洲の中華民国へ返還すれば即座に大陸共産政権に武力奪取される」と判断して各租借地を維持し続けた。その後、同政権は<strong>冷戦終結後の旧ソ連解体期のどさくさに紛れてウラル以東（シベリア内陸）および中央アジア一帯の資源・旧軍事設計局を版図に収め</strong>、巨大な内陸覇権国家へと膨張を遂げた。さらに<strong>渤海湾を挟む「旅順軍港（JPN）× 青島軍港（同盟国）」、第一次大戦で日独が守り抜いた同盟国の「南洋諸島・旧植民地系軍港（太平洋補給拠点）」、および対馬海峡の「済州島（JPN領）」も英国のジブラルタルと同様に21世紀の現在も確保し続けている</strong>（なお<strong>朝鮮は戦後に保護国化を正式解消して親JPN同盟国へ移行</strong>したが、大蔵省が戦前の鉄道・港湾インフラ投資の財産権清算を盾に交渉し、運営権返還の対価として<strong>「鉄道会社の株式」「釜山軍港の恒久使用権」、そして「済州島の正式帰属」</strong>をきっちり確保した。当時の大蔵省主計官は回顧録に<em>「赤字の統治コストは綺麗に手放し、配当と軍港と海峡の鍵だけを受け取る――これぞ財政的勝利である」</em>と記している）。（※青島に同盟国極東駐留軍が存在したからこそChapter 2でクラウス准将の反攻作戦が成立し、同時にウラル以東の資源を得ながらも喉元と海洋出口を押さえられ続けた大陸人民連邦が超兵器開発へ走った歴史的必然ともなった）。アメリカ占領を経なかったため、150年間途切れぬ<strong>「中欧（ドイツ）文化×幕末連邦諸邦」</strong>の独自社会がそのまま現代へ到達した。</li>
          </ul>
          ${this.renderWorldMapsHtml()}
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
          <h4>🍺 現代JPNの日常・社会トリビア：「アメリカ化しなかった中欧×連邦日本」</h4>
          <p>150年間のドイツ同盟と連邦制、そして米占領を経なかった歴史は、現代の市民生活にも強烈なクセを残している。</p>
          <ul class="arc-list">
            <li><strong>🔧 マイスター職人 × 博士号（Dr.）ヒエラルキー ＆「日曜完全閉店法」：</strong>ドイツ流の複線型教育が根付き、精密機械や醸造の「国家資格マイスター」が絶大な尊敬を集める一方、官僚・大企業中研は表札や名刺にまで「〇〇博士（Dr.）」を刻む強烈な肩書社会（課程博士 vs 社会人博士の上下関係も根強い）。さらにドイツ譲りの<strong>「日曜・祝日 商店完全閉店法」</strong>が厳格に生きており、日曜はスーパーもコンビニも閉まるため、海外観光客が「世界屈指のハイテク重工業国なのに日曜に飯が買えない」と驚愕するのが定番。</li>
            <li><strong>🛣️ 「アウトバーン奥羽」と連邦自治邦プライド合戦：</strong>奥羽・北越自治邦（旧幕府・会津・長岡系）はドイツに倣って<strong>一部速度無制限の高速道路（通称：アウトバーン奥羽）</strong>を自腹の極厚舗装で維持し、ドイツ純粋令準拠のクラフトビールを誇る（一方、西南中枢邦［薩長肥］は中央予算の新幹線網と焼酎文化を誇示）。毎年、長岡や会津では「白河関記念日」にガトリング砲の空砲を撃つ祭りがあり、視察に来る中央官僚が毎回気まずい顔をする。</li>
            <li><strong>⚽ 薩長肥 vs 奥羽・会津ダービー ＆「本籍ロンダリング」：</strong>ブンデスリーガ式の地域密着プロスポーツ（邦リーグ）で<strong>「薩摩 vs 会津」「長州 vs 長岡」</strong>が当たると機動隊が出動するレベルのダービーマッチになる。また中央省庁の出世レースで干されないよう東京連邦特別市へ本籍を移す<strong>「本籍ロンダリング」</strong>が密かに流行しているが、人事部DBには3代前の出身邦まで記録されている。</li>
            <li><strong>👑 皇室の現代的役割（最終調停アービタ）：</strong>連邦議会で薩長肥と奥羽が取っ組み合い寸前になると、皇室主催の園遊会に両派の重鎮が呼ばれ、無言で正座させられて場が収まる。</li>
          </ul>
          ${this.renderMinaseNote('司令官が「無駄に階級だけ高いのに、なぜか警備班とT-4練習機しか置いてない後方基地の所長」だった理由、これですよね……。おかげで前線が崩れたとき、この戦区で一番階級が高い司令官が自然に正規軍を束ねられたわけですから、中央の人事部にはある意味感謝かも？ ちなみにうちの基地、日曜閉店法のせいで土曜の夕方にスーパーへ買い出しに行くのが全隊員の最重要作戦になってます。')}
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
          <h4>🛡️ 21世紀JPN軍備総覧 ＆ 国産4ティア防衛装備開発史</h4>
          <p>本土に加え、蝦夷・北樺太・千島、台湾自治邦、さらに旅順・釜山・済州島の海外要衝を防衛するため、日本立憲連邦は<strong>常備軍 約40〜45万人（＋各自治邦の予備・後方警備隊 約30万人）</strong>という大規模なプロフェッショナル志願制軍隊を維持している。</p>
          <table class="arc-table">
            <thead>
              <tr>
                <th style="width:18%;">軍種</th>
                <th style="width:20%;">規模（目安）</th>
                <th style="width:62%;">装備体系・ドクトリンの特徴</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>連邦陸軍<br><small>（最大の主役）</small></th>
                <td>約26万人<br>戦車 約1,000〜1,200両</td>
                <td>日露戦争のトラウマから<strong>100%国産・重工業自前主義</strong>を貫徹。最前線（旅順・台湾・北樺太・中央正規軍）へ 90式→10式戦車(C4I)、87式RCV→16式MCV、99式自走砲→MLRS を集中配備する一方、大蔵省の厳しい予算査定と縦割り承認制のせいで、2線級・後方警備基地では<strong>50年前の61式戦車や軽装警備班（Tier 1）</strong>まで現役温存される「異常な世代混在」が発生している。</td>
              </tr>
              <tr>
                <th>連邦海軍<br><small>（海峡封鎖＆潜水艦）</small></th>
                <td>約8万人<br>大型FFM 約60隻<br>防空旗艦DDG 8隻<br>潜水艦 約35隻<br>高速輸送艦 16隻</td>
                <td>巨大な空母機動部隊は持たず（大蔵省が「赤字だ」と即却下）、防空旗艦DDGも最小限の8隻に抑制。その代わり<strong>①現代版「ポケット戦艦」思想の大型FFM（重武装高速フリゲート・4,800〜5,500t級）約60隻</strong>を5正面海域（旅順・釜山・台湾・北樺太・本土）へ量産配備、<strong>②北ドイツのUボート技術×日本の静音技術による通常動力潜水艦35隻</strong>、<strong>③戦車師団を即応輸送する高速揚陸・RORO輸送艦16隻</strong>へ特化。フリゲート枠の予算で通る船体に台湾製最新レーダーとVLSを過積載する独自艦種は、海外から「大蔵省を騙すための名目上のフリゲート（実態は重武装駆逐艦）」と評されている。</td>
              </tr>
              <tr>
                <th>連邦空軍<br><small>（ライセンス魔改造＆攻撃機）</small></th>
                <td>約7万人<br>作戦機 約550機<br><small>（制空・本格攻撃機・偵察）</small></td>
                <td>専守防衛の制約がないため、防空要撃機だけでなく<strong>本格的な対地・対艦攻撃機（F-2系譜の重武装攻撃機・長距離打撃飛行隊）</strong>をしっかり保有し、旅順・青島・台湾の前線陸軍へ即座に近接航空支援（CAS）を叩き込む実戦ドクトリンを採用。一方で大蔵省の「陸海に重工業予算を割く以上、大型制空機の機体フレームまで一から国産にするのは赤字」という現実主義から、第二次大戦で敵対しなかった<strong>米国より優秀な機体（F-4 / F-15）のライセンス生産権だけを取得し、中身のレーダー・電子戦・火器管制を台湾自治邦（台北帝大系譜）＆本土メーカーで徹底魔改造</strong>する独自路線（T-4練習機［完全国産］→ F-4EJ改 → F-15J［外観だけF-15、中身は別物のJPN仕様C4ISR機］）を確立。そして Tier 4 専用設計書において、ついに日独・台湾の技術を結集した悲願の次世代ステルス機（F-35A / F-X）へと到達した。</td>
              </tr>
            </tbody>
          </table>
          <p>一方で、官僚主義の極みとして悪名高いのが<strong>装備調達の縦割り承認システム</strong>と、それに伴う<strong>「装備更新の慢性的な遅れ」</strong>である。5正面の広大な防衛網を維持する人件費・兵站費が財政を圧迫する中、大蔵・装備庁の認可である<strong>「Tier 2 特別換装チケット」「Tier 3 汎用開発設計書」「Tier 4 兵科専用試作設計書」</strong>の稟議が降りなければ上位兵器は量産されない。結果として、<strong>最新鋭の Tier 4（10式戦車・F-X・最新ロット大型FFM）は全体の1〜2割程度の虎の子に留まり、残りの大半は艦齢30年超の旧式艦やF-4EJ改・61式戦車を現場マイスターの延命魔改造でだましだまし現役運用している</strong>のが実態である。現場の司令官が血の滲む戦果で設計書を勝ち取って初めて、最新鋭機が配備されるのである。</p>

          <h4>🌍 国際国力ランキング：軍事力・経済力・国民生活水準（リヴァイアサン戦役直前・防衛大推計 Top 10）</h4>
          <table class="arc-table">
            <thead>
              <tr>
                <th style="width:44px;">軍事</th>
                <th style="width:21%;">国名・勢力</th>
                <th style="width:54px;">軍事力</th>
                <th style="width:74px;">経済力<br><small>(GDP規模)</small></th>
                <th style="width:74px;">生活水準</th>
                <th>国力バランス・強みと弱み</th>
              </tr>
            </thead>
            <tbody>
              <tr><td><strong>1位</strong></td><td><strong>アメリカ合衆国</strong></td><td><strong>98.5</strong></td><td><strong>98.0</strong> <small>(1位)</small></td><td><strong>89.5</strong> <small>(1位)</small></td><td>二度の大戦を無傷の債権国で抜けた絶対的超大国。世界最強の空母機動部隊・戦略空軍を擁し、フィリピン〜グアム〜ハワイ線を維持。</td></tr>
              <tr><td><strong>2位</strong></td><td><strong>大陸人民連邦</strong><br><small>（大陸共産政権）</small></td><td><strong>92.0</strong></td><td><strong>70.5</strong> <small>(4位)</small></td><td><strong>28.0</strong> <small>(10位)</small></td><td>満洲なし・主要港湾（旅順/青島/上海/香港）ゼロ・貿易封鎖のハンデを抱えつつ、<strong>国民を極貧の配給制へ追い込んでウラル以東・中央アジア資源を超兵器と陸軍物量へ全投入した内陸軍事大国</strong>。</td></tr>
              <tr><td><strong>3位</strong></td><td><strong>北ドイツ連邦</strong><br><small>（プロイセン系譜）</small></td><td><strong>85.5</strong></td><td><strong>80.0</strong> <small>(3位)</small></td><td><strong>87.5</strong> <small>(2位)</small></td><td>東プロイセンまで地続きの領土＋欧州最強の重工業・陸軍・Uボート系潜水艦・青島＆南洋軍港を保持。高賃金とマイスター制度・健全財政で生活水準も世界2位。</td></tr>
              <tr><td><strong>4位</strong></td><td><strong>日本立憲連邦（JPN）</strong></td><td><strong>83.0</strong></td><td><strong>84.0</strong> <small>(2位)</small></td><td><strong>83.0</strong> <small>(3位)</small></td><td>台湾半導体＋本土重工業＋北樺太資源で<strong>世界2位の経済大国</strong>。GDP比3.5〜4.5%の重防衛費で世界4位の軍事を張るが、重税・地域格差・日曜閉店法・装備更新の遅れが足枷。</td></tr>
              <tr><td><strong>5位</strong></td><td><strong>西ロシア</strong><br><small>（旧ソ連・ウラル以西）</small></td><td><strong>76.0</strong></td><td><strong>52.0</strong> <small>(9位)</small></td><td><strong>61.0</strong> <small>(8位)</small></td><td>冷戦後の混乱期にウラル以東の資源地帯を大陸人民連邦へ奪われ経済は縮小したが、モスクワ圏の重工業と戦略核・大規模陸軍は健在。</td></tr>
              <tr><td><strong>6位</strong></td><td><strong>イギリス</strong></td><td><strong>72.5</strong></td><td><strong>68.0</strong> <small>(5位)</small></td><td><strong>81.0</strong> <small>(4位)</small></td><td>帝国衰退は早まったものの、ロンドン金融＋英領香港＋上海共同租界のネットワークと戦略核を維持する老練な海洋大国。</td></tr>
              <tr><td><strong>7位</strong></td><td><strong>フランス</strong></td><td><strong>68.0</strong></td><td><strong>63.5</strong> <small>(6位)</small></td><td><strong>78.5</strong> <small>(6位)</small></td><td>本土赤化→解放の傷と旧仏印喪失が響いたが自由仏帰還後に復興。手厚い福祉と引き換えにスト文化と財政難が慢性化。</td></tr>
              <tr><td><strong>8位</strong></td><td><strong>インド</strong></td><td><strong>66.5</strong></td><td><strong>58.0</strong> <small>(8位)</small></td><td><strong>43.0</strong> <small>(9位)</small></td><td>膨大な人口と陸軍を擁する成長市場。冷戦後の混乱に乗じて中央アジアまで勢力圏を広げた大陸人民連邦を強く警戒して軍拡中。</td></tr>
              <tr><td><strong>9位</strong></td><td><strong>南ドイツ連邦</strong><br><small>（バイエルン＋墺）</small></td><td><strong>59.0</strong></td><td><strong>61.0</strong> <small>(7位)</small></td><td><strong>80.5</strong> <small>(5位)</small></td><td>第二次大戦の敗戦国。冷戦の盾は北ドイツが担ったため賠償免除の恩恵が薄く、チェコ・ハンガリー等への長期賠償と政治的しこりを引きずったが、精密機械・観光で現在は中欧の中堅先進国へ回復。</td></tr>
              <tr><td><strong>10位</strong></td><td><strong>中華民国</strong><br><small>（満洲・東北緩衝国）</small></td><td><strong>54.5</strong></td><td><strong>47.5</strong> <small>(10位)</small></td><td><strong>74.0</strong> <small>(7位)</small></td><td>米国・北ドイツ資本のフロンティア投資とJPN縦貫鉄道が集中したアジア屈指の重工業ハブ。山海関防衛線の要。</td></tr>
            </tbody>
          </table>

          <h4>📊 JPN国民世論調査「親しみを感じる国／感じない国」（戦後最新統計）</h4>
          <div class="arc-poll-grid">
            <table class="arc-table">
              <thead><tr><th style="width:52px;">順位</th><th>💙 親しみを感じる国</th><th>理由（国民アンケート抜粋）</th></tr></thead>
              <tbody>
                <tr><td><strong>1位</strong></td><td><strong>北ドイツ連邦（プロイセン／ドイツ系譜）</strong></td><td>「150年来の揺るぎない盟友」「クラウス准将の救援に泣いた」「職人気質が日本人と合う」</td></tr>
                <tr><td><strong>2位</strong></td><td><strong>北欧・中欧の立憲工業諸国</strong></td><td>「規律と技術力を重んじる堅実な国柄に共感」「派手さはないが信頼できる」</td></tr>
                <tr><td><strong>3位</strong></td><td><strong>米国（経済・技術パートナー）</strong></td><td>「民間技術や航空電子機器の協力相手」「ただし連邦制の思想はかなり違う」</td></tr>
              </tbody>
            </table>
            <table class="arc-table">
              <thead><tr><th style="width:52px;">順位</th><th>💔 親しみを感じない国</th><th>理由（国民アンケート抜粋）</th></tr></thead>
              <tbody>
                <tr><td><strong>1位</strong></td><td><strong>大陸人民連邦（超兵器開発元）</strong></td><td>「問答無用で電撃侵略してきた」「リヴァイアサンの恐怖は忘れない」</td></tr>
                <tr><td><strong>2位</strong></td><td><strong>フランス</strong></td><td>「幕末に幕府へ肩入れして内戦を泥沼化させた記憶が残る」「20世紀に本土赤化革命へ走った不安定さやストライキ文化が理解しがたい」</td></tr>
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
          <h4>🎖 なぜ後方警備基地の部隊が国を救えたのか（緒戦「北方の空白72時間」の真相）</h4>
          <p>戦後の国共内戦で本土を制圧しながらも清朝の対外債務を拒否して「明の後継」を自称し、国際的非承認のまま孤立していた<strong>大陸共産政権（大陸人民連邦）</strong>は、沿岸の主要租借地（旅順・青島・上海共同租界・英領香港）について法的な返還根拠を欠いたまま、列強による外洋封鎖を受け続けていた（※列強側も満洲の中華民国へ返還すれば即座に大陸共産政権へ奪取されると判断し、租借地を維持し続けた）。冷戦終結後の旧ソ連解体期のどさくさに紛れてウラル以東と中央アジアを版図に収め巨大な資源と旧設計局を手に入れた同政権は、ついに不凍港と外洋出口の武力奪取を賭け、極秘裏に完成させた超兵器「アイアン・リヴァイアサン」を前面に立てて2正面電撃侵攻を発動した。</p>
          <p>この緒戦でJPN正規軍団が深刻な指揮麻痺——戦史で<strong>「北方の空白72時間」</strong>と呼ばれる機能不全——に陥った主因は、①直前に日本本土を襲った大規模地震への災害派遣へ中央師団・輸送兵站・大蔵省予備費が総動員されており、災害支援モードから戦時即応への切替が間に合わなかったこと、②その隙を突いた満洲・旅順方面への大規模陽動に東京の中央軍令部が飛びつき、偵察衛星・暗号通信帯域・連合艦隊主力をすべて西正面へ偏重配分したこと、③敵の広域ジャミングによる東京⇔北方方面総監部の統一C4ISRデータリンク輻輳と、陸・海・自治邦・大蔵省の4者間での「管区越え出動稟議」および「交戦規定（ROE）承認」の遅延により、正規師団が『東京の決裁待ち』のまま各個撃破されたこと、の複合危機にある。この硬直を打ち破ったのが、東京の顔色を窺う必要のない左遷司令官の独断専行と、<strong>「通信タイムラグの先を読み、偵察網（C4ISR）を張り、地形と兵站（弾薬・展開時間）を徹底管理する」</strong>という泥臭くも本質的な現場戦術であった。</p>
          <ol class="arc-list">
            <li><strong>Chapter 1（樺太・蝦夷 北方本土防衛戦）：</strong>大陸人民連邦が満洲（中華民国）・旅順方面への猛攻でJPN連合艦隊と満洲軍を釘付けにした隙に、極東白軍緩衝国を電撃突破して間宮海峡〜樺太〜蝦夷へ侵攻。警備班・野戦支援班・T-4練習機という最低限の手札から防衛線を構築した主人公は、後退してきた正規軍（剛田の61式戦車・如月のF-4EJ改ら）を「無駄に高い司令官階級」のもとへ自然に統合し、渡海重量制限ゆえ装甲を削っていた軽量試作超兵器を旭川外郭で撃破して北方本土の崩壊を食い止めた。</li>
            <li><strong>Chapter 2（大陸本土 渡海反攻作戦）：</strong>名目栄典「征西将軍」を授けられ、奥羽・北越・蝦夷諸邦の総力支援を受けて西の主戦場へ渡海。満洲（中華民国）と朝鮮の同盟軍が敵第2梯団を釘付けにしている隙に華北へ突入し、青島方面で孤軍奮闘するクラウス准将の北ドイツ連邦軍を救援。同盟国軍が超兵器生産工場を破壊した直後、残された最後の完成型超兵器「リヴァイアサン Mk.II」を主人公部隊が完全沈黙させた。大陸人民連邦・極東方面軍総司令官の<strong>陳 鉄山 上将</strong>は敗北を認めて停戦文書へ署名し、全戦線からの撤退と武装解除に応じて軍籍を退いた。</li>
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
            <li><strong>常時GDP比4%前後の重防衛費と「装備更新の遅れ」：</strong>平時から<strong>国防費が対GDP比 3.5〜4.5%という異常な重負担</strong>が国家財政を圧迫し続けているうえ、超兵器迎撃のために投入された莫大な戦時国債と5正面要衝の維持費、さらに硬直した設計書承認制による<strong>装備更新の慢性的な遅れ（老朽艦・老朽機の延命依存）</strong>が、次世代の納税者へ重くのしかかっている。</li>
          </ol>
          <h4>📉 主要国 政府負債（対GDP比）ワースト比較 — 戦時国債と5正面防衛の重荷</h4>
          <table class="arc-table">
            <thead>
              <tr><th style="width:82px;">負債順位</th><th style="width:22%;">国名・勢力</th><th style="width:110px;">対GDP比</th><th>財政状況の背景</th></tr>
            </thead>
            <tbody>
              <tr><td><strong>ワースト1位</strong></td><td><strong>日本立憲連邦（JPN）</strong></td><td><strong>195%</strong><br><small>(戦役後 <strong>235%超</strong>)</small></td><td><strong>5正面要衝の常時防衛（GDP比3.5〜4.5%）＋リヴァイアサン戦役の戦時国債</strong>。国内貯蓄と台湾・本土重工業の信用で円建て消化できているが、大蔵省が鬼のように空母と設計書を却下する最大の元凶。</td></tr>
              <tr><td><strong>2位</strong></td><td><strong>フランス</strong></td><td><strong>165%</strong></td><td>第一次大戦の賠償金ゼロ＋本土赤化＆解放の戦災復興費＋左派政権の福祉バラ撒き。</td></tr>
              <tr><td><strong>3位</strong></td><td><strong>大陸人民連邦</strong></td><td><strong>155%</strong> <small>(推計)</small></td><td>清朝の対外債務は拒否したが、超兵器開発と広大な内陸・ウラル以東・旧仏印の治安維持費で国内金融が限界寸前。</td></tr>
              <tr><td><strong>4位</strong></td><td><strong>イギリス</strong></td><td><strong>130%</strong></td><td>二度の大戦の対米戦債と海外要衝維持のツケ。</td></tr>
              <tr><td><strong>5位</strong></td><td><strong>アメリカ合衆国</strong></td><td><strong>115%</strong></td><td>基軸通貨ドルの特権と世界最強の空母機動部隊・西太平洋防衛費。</td></tr>
              <tr><td><strong>6位</strong></td><td><strong>南ドイツ連邦</strong></td><td><strong>108%</strong></td><td>第二次大戦の敗戦国としてチェコ・ハンガリー等への長期賠償公債を背負い（冷戦の盾は北ドイツが担ったため免除されず）、戦後清算のツケが今なお財政に残存。</td></tr>
              <tr><td><em>参考(健全)</em></td><td><strong>北ドイツ連邦</strong></td><td><strong>78%</strong></td><td>プロイセン流の厳格な緊縮財政規律（「黒いゼロ」）を徹底し、重防衛費と主要国トップクラスの健全財政を両立。</td></tr>
            </tbody>
          </table>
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
        short: '特別寄稿',
        title: '特別寄稿（異色論文）：国家統治アーキテクチャ設計仕様書（JPN-OS 技術白書抜粋）',
        html: `
          <div class="arc-meta-banner">
            <strong>文書ID：JPN-ARCH-SPEC-202X（特別寄稿・異色論文）</strong> ／ 編纂：防衛大学校・戦史研究部 ＆ 連邦行政制度調査室<br>
            <strong>分類：</strong>部内限 / RESTRICTED（情報工学アナロジーによる統治構造分析補遺）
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
    // V2.0 EX章完走補遺：極東撤収戦訓 ＆ 日独合同実弾大演習・規格統一最終議事録
    if (this.unlockState.exCleared || ArchiveModal.isDebugPreview()) {
      chapters.push({
        id: 'ex_bonus',
        short: '🚃 EX戦史補遺',
        title: 'EX章完走補遺：極東撤収戦訓 ＆ 日独合同実弾演習・規格統一最終議事録',
        html: `
          <div class="arc-meta-banner">
            <div><strong>🚃 EX-4 制圧特典・特別公開</strong> ／ 編纂：連邦退役司令官室 ＆ 北ドイツ連邦派遣軍事顧問団</div>
          </div>
          <h4>1. 極東緩衝国・撤収掩護戦訓（EX-1〜EX-3）</h4>
          <p>停戦直後の旧ソ連設計局残党による暴走事案において、大蔵省の戦時予算凍結およびクラウス准将の青島離脱下にもかかわらず、後方基地出身の若手〜中堅将校（黒沢・橘・剛田・速水・進藤・水瀬・雨宮ら）は軍用鉄道の内線機動とC4ISR統制を駆使して撤収列車を完遂。これをもって司令官は「もう次世代へ委ねてよい」と退役を決断した。</p>
          <h4>2. 日独合同・規格統一実弾大演習 最終議事録（EX-4）</h4>
          <ul class="arc-list">
            <li><strong>演習検証結果：</strong>北ドイツ連邦軍はDIN野戦整備車・損傷戦車の煙幕後退＆修理復帰・ツェッペリン系無人観測飛行船・クルップ系大口径データリンク列車砲・鉄道内線スイッチを全力投入。JPN側も★試作兵装リミッター解除と上下迂回駅封鎖でこれに応じ、両国参謀本部を唸らせる名勝負となった。</li>
            <li><strong>規格統一の結論：</strong>完全な一方的統一（DIN一色 or JDS一色）は見送られたが、通信プロトコル変換アダプタと転輪・砲弾・ボルトの主要互換インターフェース（通称<strong>「カレー＆ビール協定／DIN-JDS暫定規格」</strong>）が両国議会で無事可決された。</li>
          </ul>
          ${this.renderMinaseNote('演習終了後の合同食堂で、クラウス准将が「ついに転輪のボルトまで合うようになったな、退役してもいつでも青島へ飲みに来い」って笑ってくださったんです。……あの瞬間、150年分の宿題がひとつ終わった気がしました。')}
        `,
      });
    } else {
      chapters.push({
        id: 'ex_bonus',
        short: '🔒 EX戦史補遺',
        title: 'EX章完走補遺：極東撤収戦訓 ＆ 日独合同実弾演習（未解禁）',
        html: `
          <div class="arc-note arc-note-locked">
            <div class="arc-note-head">🔒 【EX章完走者 限定コンテンツ】</div>
            <div class="arc-note-body">Stage 15 制圧後に解放される <strong>EX章（EX-1〜EX-4：日独合同・規格統一実弾大演習）</strong> を完全制圧すると解禁されます。</div>
          </div>
        `,
      });
    }
    // ランキング登録限定・特別付録：ボルト1本戦争 ＆ 防衛省人事秘録
    if (ArchiveModal.isTdRanked()) {
      chapters.push({
        id: 'rank_bonus',
        short: '🏆 番付限定付録',
        title: 'ランキング登録限定・特別付録：ボルト1本戦争 ＆ 防衛省人事秘録（同盟兵站・現場裏話）',
        html: `
          <div class="arc-meta-banner">
            <div><strong>🏆 スコアランキング登録者 限定開示</strong> ／ 編纂：防衛省装備庁・同盟兵站検証班 ＆ 後方警備基地 戦後有志一同</div>
          </div>
          <h4>🔩 1. 「ボルト1本戦争」— なぜ150年同盟で部品規格が25%しか合わないのか</h4>
          <p>Stage 12（同盟国救援作戦）で露呈した<strong>「同盟国軍への現地補給効率25%」</strong>という衝撃の事実。150年も同盟を結び、日露戦争・二度の世界大戦を共に戦い抜き、国民世論調査でも好感度ぶっちぎり1位でありながら、なぜ戦車のボルト1本すら規格が合っていなかったのか——原因は両国の<strong>「異常なまでの職人気質と官僚のプライド」</strong>にあった。</p>
          <ul class="arc-list">
            <li><strong>北ドイツ（プロイセン系譜）側：</strong>厳格なDIN規格・モジュール化・大量整備性を最優先し、「図面通りに組めば誰でも直せる」合理主義。</li>
            <li><strong>日本立憲連邦（JPN）側：</strong>マイスター制度を独自にこじらせた「現場の熟練工がミクロン単位で現物合わせすれば完璧に動く」という独自仕様（JDS規格）＆装備庁・大蔵省の縦割り承認。</li>
            <li><strong>戦後「次期共同戦車開発会議」地獄の議事録：</strong>戦後、クラウス准将の強い提言で開かれた初の規格統一会議では、剛田鉄平（現場の戦車乗り）が「まずは転輪のボルトと砲弾の口径から揃えようぜ！」と叫ぶ横で、大蔵省官僚が「規格変更にはTier 4特別設計書と3省庁の稟議が必要」、メーカー設計部が「うちの焼入れ鋼の方が1.2%硬い」、水瀬栞が「通信プロトコルも文字コードから違います！」と頭を抱え、初日から会議室が戦場と化した。</li>
          </ul>
          <h4>📁 2. 防衛省人事部・極秘「生かしつつ干す」左遷マニュアル ＆ 戦後の手のひら返し記録</h4>
          <ul class="arc-list">
            <li><strong>左遷ルーティングの法則：</strong>奥羽・北越・旧幕府系譜の優秀な将校は、試験成績が良すぎて落とせないため<strong>階級だけは順当に上げる一方、実戦部隊の師団長ではなく「後方訓練・警備基地の所長」や「装備試験場の管理官」へ配属する</strong>ことで、中央軍令部への影響力を完全に遮断していた（＝主人公が『無駄に階級だけ高い後方基地司令官』だった真相）。</li>
            <li><strong>開戦直後のパニックと戦後の改ざん未遂：</strong>超兵器侵攻で中央正規軍団が麻痺した直後、参謀本部では「なぜ前線から撤退した戦車隊が全部あの左遷基地の指揮下に入っているんだ！？」「あそこが一番階級が高い将校のいる戦区だからです！」というコントのようなやり取りが発生。戦後、中央幹部がこっそり人事評価書を「当初より有事の予備総司令官として温存していた」と書き換えようとしたところを、水瀬栞のC4ISR傍受ログにしっかり保存されてしまい、以後だれも司令官に頭が上がらなくなった。</li>
            <li><strong>後方基地・戦後祝勝会（食堂裏話）：</strong>退役前の祝勝会では、黒沢・橘・剛田・如月・水瀬らに加えてクラウス准将も来訪。日曜閉店法の前に買い込んだ食材で炊き出した「基地特製ビーフカレー」と奥羽自治邦の純粋令クラフトビールを味わいながら、クラウス准将が<strong>「規格は25%しか合わなかったが、このカレーとビールは100%我が国の規格に適合している」</strong>と絶賛したという。</li>
          </ul>
          <h4>🎖 3. 海外軍事アナリスト ＆ 同盟国技術視察団の観察報告</h4>
          <div class="arc-note arc-note-minase">
            <div class="arc-note-head">🌍 【海外防衛シンクタンク・現場視察報告】</div>
            <div class="arc-note-body"><em>「平時のJPNは、薩長肥と旧幕府系譜の派閥争い、日曜閉店法、大蔵省の縦割り設計書稟議で今にも自滅しそうな官僚国家に見える。ところがひとたび有事になり中央が麻痺すると、<strong>『150年かけて後方に干されていた優秀な左遷将校たち』</strong>が自動的に正規軍を束ね、通信ラグと弾薬を計算し尽くして超兵器を叩き落としてしまう。<strong>結論：JPNの中央司令部が混乱していても、決して後方基地を甘く見てはいけない（Never Underestimate Their Rear Guard）。</strong>」</em></div>
          </div>
          <div class="arc-note arc-note-secret">
            <div class="arc-note-head">🔧 【同盟国（北ドイツ系譜）技術視察団・報告書抜粋】</div>
            <div class="arc-note-body"><em>「部品規格が25%しか互換性のない我が国の損傷戦車を、JPNの野戦補給兵たちが『町工場の旋盤と気合』で一晩のうちに応急修理し、翌朝には戦線へ送り出していた。あの官僚主義の硬直さと現場マイスターの異常な適応力の落差は、我が国の合理主義では到底説明不能である。」</em></div>
          </div>
        `,
      });
    } else {
      chapters.push({
        id: 'rank_bonus',
        short: '🔒 番付限定付録',
        title: 'ランキング登録限定・特別付録：ボルト1本戦争 ＆ 防衛省人事秘録（未解禁）',
        html: `
          <div class="arc-note arc-note-locked">
            <div class="arc-note-head">🔒 【スコアランキング登録者 限定コンテンツ】</div>
            <div class="arc-note-body">
              キャンペーン完全制圧後の総合評価画面から<strong>スコアランキングへ1回以上登録</strong>すると、以下の書き下ろし特別付録が即時解禁されます！<br><br>
              ・🔩 <strong>「ボルト1本戦争」</strong>：なぜ150年同盟で部品規格が25%しか合わないのか＆戦後共同戦車開発会議 地獄の議事録<br>
              ・📁 <strong>防衛省人事部・極秘「生かしつつ干す」左遷マニュアル</strong> ＆ 後方基地の戦後祝勝会（カレー＆ビール談義）<br>
              ・🎖 <strong>海外軍事アナリスト ＆ 同盟国技術視察団の観察報告</strong><br>
              ・🎁 さらに第0章の <strong>クラウス准将 暗号電文 #00</strong> も同時に先行解禁されます！
            </div>
          </div>
        `,
      });
    }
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

          <h4>⚔️ おまけ：3世界線 4大指標『名目 vs 実態』完全比較（軍事［陸海空］・経済・生活水準・政府負債）</h4>
          <table class="arc-table">
            <thead>
              <tr>
                <th style="width:13%;">指標</th>
                <th style="width:29%;">⛩ ERE（東方律令皇国）</th>
                <th style="width:29%;">⚙ JPN（日本立憲連邦）</th>
                <th style="width:29%;">🕊 CIC（独立市民連邦）</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <th>⚔️ 軍事力<br><small>(陸・海・空)</small></th>
                <td><strong>名目：64.0</strong> <small>(陸62/海66/空64)</small><br><strong>実態：外洋 35 ／ 本土 95+</strong><br><small>本土防衛時は潜60隻・重PC150隻・数百万の対熊郷土軍で「算出不能（Do Not Invade）」</small></td>
                <td><strong>名目：83.0</strong> <small>(陸88/海82/空79)</small><br><strong>実態：80〜85</strong><br><small>5正面要衝と常備45万人の正統派ハードパワー。ただし更新遅れと縦割り通信ラグあり</small></td>
                <td><strong>名目：79.0</strong> <small>(陸74/海84［空母］/空79)</small><br><strong>実態：42.0</strong> <small>(閻魔帳戦区のみ75)</small><br><small>空母込みカタログは立派だが、燃料節約令・誤報・広報直電で実戦は大暴落</small></td>
              </tr>
              <tr>
                <th>🛡️ 防衛費<br><small>(対GDP比)</small></th>
                <td><strong>名目：算出不能</strong> <small>(IMF推計 0.8〜1.0%)</small><br><strong>実態：実質 2.5〜3.0%</strong><br><small>国庫支出は極小だが、無償の『里の雑徭』と『おこころざし』で国民が時間と労力で現物払い</small></td>
                <td><strong>名目・実態：3.5〜4.5%</strong><br><small>（有事は戦時国債でさらに膨張）</small><br><small>3世界線で最も正直かつ重すぎる軍費。大蔵省が吐血しながら大型空母却下・設計書承認制で抑制</small></td>
                <td><strong>名目：1.2〜1.8%</strong> <small>(選挙毎に乱高下)</small><br><strong>実態：実質 2.5%超</strong><br><small>現場の燃料・弾薬を削りつつ、空母等の利権調達は別会計へ付け替え</small></td>
              </tr>
              <tr>
                <th>💰 経済力<br><small>(GDP規模)</small></th>
                <td><strong>名目：算出不能</strong> <small>(IMF推計 世界3〜30位／市場分 55.0)</small><br><strong>実態：78.0</strong><br><small>おこめ券・無償雑徭がGDPに乗らず貧しく見えるが、自給と職人経済の実物国富は超堅実</small></td>
                <td><strong>名目：84.0</strong> <small>(約8兆ドル級)</small><br><strong>実態：82.0（実体経済3国トップ）</strong><br><small>本土重工業＋台湾半導体＋北樺太資源。水増しなしの真面目な実体経済大国</small></td>
                <td><strong>名目：91.0（約11.5兆ドル・3国トップ）</strong><br><strong>実態：54.0</strong> <small>(国内実体経済)</small><br><small>極東タックスヘイブンで多国籍企業の帳簿利益が集積し名目だけ世界2位級だが国内中産層は空洞化</small></td>
              </tr>
              <tr>
                <th>🏡 国民生活<br>水準</th>
                <td><strong>名目：60.0</strong> <small>(貨幣所得のみ)</small><br><strong>実態：物質・治安 89.0</strong><br><small>※ただし<strong>「匿名で放っておかれる自由」は 15.0</strong>（徳ハンターと週末巻狩りの静かな息苦しさ）</small></td>
                <td><strong>名目：83.0</strong> <small>(世界3位)</small><br><strong>実態：80.0</strong><br><small>治安・医療・インフラは最高峰だが、重税・地域格差・日曜閉店法・学閥肩書社会が重荷</small></td>
                <td><strong>名目：92.0</strong> <small>(平均7.4万ドル・欧米10大指標トップ級)</small><br><strong>実態：上位1% 98 ／ 一般在来層 44</strong><br><small>中央値1.8〜2.2万ドル・実効負担70〜80%・無償病院2年待ち・学級崩壊の極端な二極化</small></td>
              </tr>
              <tr>
                <th>📉 政府負債<br><small>(対GDP比)</small></th>
                <td><strong>名目：算出不能</strong> <small>(表面約40%)</small><br><strong>実態：実質 0%</strong><br><small>金利0%国債＋債権者が徳のため償還放棄。代わりに国民が雑徭で現物払い</small></td>
                <td><strong>名目・実態：195%</strong> <small>(戦役後 <strong>235%超</strong>)</small><br><small>粉飾なしの正直な借金（主要国ワースト1位）。国内貯蓄と重工業信用で円建て消化中</small></td>
                <td><strong>名目：95%</strong> <small>(タックスヘイブンGDPで分母水増し)</small><br><strong>実態：260%超（破綻ループ）</strong><br><small>国内実体経済ベースでは常時破綻寸前。定期的に「社会の敵」から財産没収＆看板掛け替え</small></td>
              </tr>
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
        <div class="arc-sister-title">🌐 付録：シリーズ姉妹作ポータル（全7作品・世界線＆統治OSコレクション）</div>
        <div class="arc-sister-row" style="flex-wrap:wrap;gap:6px;">
          <a href="https://mor826.github.io/taisei_ringi/" target="_blank" rel="noopener noreferrer" class="ctrl-btn" style="text-decoration:none;border-color:#dc2626;color:#fecaca;background:rgba(153,27,27,0.28);">🏛 1840年・分岐前『大政稟議』→</a>
          <a href="https://mor826.github.io/lab-scale/" target="_blank" rel="noopener noreferrer" class="ctrl-btn" style="text-decoration:none;border-color:#22c55e;color:#bbf7d0;background:rgba(21,128,61,0.22);">⚗️ 同世界線 [JPN] 産業『ラボスケール』→</a>
          <a href="https://mor826.github.io/tactical-command-cic/" target="_blank" rel="noopener noreferrer" class="ctrl-btn" style="text-decoration:none;border-color:#0ea5e9;color:#bae6fd;background:rgba(14,165,233,0.18);">📡 世界線C『TACTICAL COMMAND: CIC』→</a>
          <a href="https://mor826.github.io/gungitaku/" target="_blank" rel="noopener noreferrer" class="ctrl-btn" style="text-decoration:none;border-color:#f59e0b;color:#fde68a;background:rgba(180,83,9,0.22);">🗺️『軍議卓』→</a>
          <a href="https://mor826.github.io/senbatsu-heiki-enshu/" target="_blank" rel="noopener noreferrer" class="ctrl-btn" style="text-decoration:none;border-color:#a855f7;color:#e9d5ff;background:rgba(107,33,168,0.22);">♟️『選抜兵棋演習』→</a>
          <a href="https://mor826.github.io/honcho_komesoudou/" target="_blank" rel="noopener noreferrer" class="ctrl-btn" style="text-decoration:none;border-color:#eab308;color:#fef08a;background:rgba(161,98,7,0.22);">🌾『本朝米騒動』→</a>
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
    .arc-map-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin: 12px 0 14px;
      page-break-inside: avoid;
    }
    .arc-map-card {
      border: 1px solid #1e3a5f;
      border-radius: 6px;
      padding: 6px;
      background: #0c1b33;
    }
    .arc-map-title {
      font-family: "Meiryo", sans-serif;
      font-size: 8.5pt;
      font-weight: bold;
      color: #fde68a;
      margin-bottom: 5px;
      text-align: center;
    }
    .arc-map-svg { display: block; width: 100%; height: auto; }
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
