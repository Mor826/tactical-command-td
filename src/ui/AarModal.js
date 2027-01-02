// V2.0 Phase 3: 表裏2カラムAAR（公式戦報 vs 後方基地決裁＆胃薬精算録）モーダル（AarModal.js・遅延ロード対応）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.AarModal = class AarModal {
  constructor() {
    this.elModal = document.getElementById('aar-modal');
    this.elBody = document.getElementById('aar-body');
  }

  show(campaign) {
    if (!this.elModal || !this.elBody || !campaign || !campaign.getCommanderTitlesAndAar) return;
    const info = campaign.getCommanderTitlesAndAar();
    const esc = (t) => window.TacticalGame.Utils.escapeHtml(t);
    const diffCfg = window.TacticalGame.DIFFICULTIES[info.sum.difficulty] || window.TacticalGame.DIFFICULTIES.NORMAL;
    const histRows = info.entries.length > 0
      ? info.entries.map((e) => `<li><strong>${esc(e.choiceLabel)}</strong><br><small>${esc(e.title)}（${esc(e.summary)}）</small></li>`).join('')
      : '<li>まだ決裁記録がありません（キャンペーンで各ステージ後に発生します）。</li>';
    const rareList = info.specialItems.length > 0 ? info.specialItems.map((n) => esc(n)).join(' / ') : 'なし';
    const isExCleared = Boolean(
      (campaign.data && Array.isArray(campaign.data.clearedStageIds) && campaign.data.clearedStageIds.includes('stage_ex4')) ||
      (window.TacticalGame.Storage && window.TacticalGame.Storage.isExCleared && window.TacticalGame.Storage.isExCleared())
    );
    const exNoteAppend = isExCleared
      ? ' また戦後の日独合同実弾演習を経てDIN-JDS暫定規格妥結に道筋を付け、征西将軍は後進へ指揮権を託して勇退した。'
      : '';

    this.elBody.innerHTML = `
      <div class="aar-header">
        <div>
          <span class="brand-badge" style="background:#b45309;color:#fef3c7;">AFTER ACTION REPORT</span>
          <h2 style="margin:4px 0 0;font-size:18px;">戦役終結・表裏報告書（AAR）</h2>
        </div>
        <button id="btn-aar-close" class="ctrl-btn danger">✕ 閉じる</button>
      </div>

      <div class="aar-grid">
        <section class="aar-col aar-official">
          <div class="aar-col-badge">表：日本立憲連邦軍令部・公式戦果公報</div>
          <div class="aar-medal">🎖️ ${esc(info.officialMedal)}</div>
          <div class="aar-kv"><span>総合スコア</span><strong>${info.sum.finalScore.toLocaleString()} pt</strong></div>
          <div class="aar-kv"><span>作戦難易度</span><strong style="color:${diffCfg.color}">${esc(diffCfg.label)}${info.sum.ngPlusCycle > 1 ? ` (NG+${info.sum.ngPlusCycle})` : ''}</strong></div>
          <div class="aar-kv"><span>制圧作戦数</span><strong>${info.sum.totalStages} ステージ</strong></div>
          <div class="aar-kv"><span>総出撃回数</span><strong>${info.sum.sorties} 回</strong></div>
          <div class="aar-kv"><span>獲得特別装備</span><strong>${rareList}</strong></div>
          <p class="aar-note">「連邦軍令部は当初の想定通り、後方予備戦力の統率と友軍連帯によってリヴァイアサン戦役を完全勝利へ導いた」${exNoteAppend}</p>
        </section>

        <section class="aar-col aar-secret">
          <div class="aar-col-badge">裏：後方基地所長・決裁＆胃薬精算録</div>
          <div class="aar-medal secret">💊 裏称号：${esc(info.backTitle)}</div>
          <div class="aar-pts">
            <span>市民:${info.pts.civic || 0}</span>
            <span>大蔵省:${info.pts.ministry || 0}</span>
            <span>日独:${info.pts.alliance || 0}</span>
            <span>現場:${info.pts.field || 0}</span>
          </div>
          <div class="aar-kv"><span>推定胃薬消費量</span><strong style="color:#fbbf24">${info.stomachMeds} 錠</strong></div>
          <ul class="aar-hist">${histRows}</ul>
        </section>
      </div>

      <div class="aar-actions">
        <button id="btn-aar-copy-x" class="ctrl-btn accent large">📋 Xシェア用テキストをコピー</button>
        <button id="btn-aar-post-x" class="ctrl-btn primary large">𝕏 Xへポスト</button>
        <span id="aar-copy-msg" style="font-size:12px;color:#4ade80;"></span>
      </div>
    `;

    this.elModal.classList.remove('hidden');

    const btnClose = document.getElementById('btn-aar-close');
    if (btnClose) btnClose.onclick = () => this.hide();

    const shareText = [
      `【TACTICAL COMMAND V2.0】キャンペーン完走！`,
      `表の叙勲：${info.officialMedal}（${info.sum.finalScore.toLocaleString()}pt / ${diffCfg.label}）`,
      `裏の称号：${info.backTitle}（胃薬推定${info.stomachMeds}錠）`,
      `決裁数：${info.entries.length}件｜#TacticalCommandTD`,
      `https://mor826.github.io/tactical-command-td/`,
    ].join('\n');

    const btnCopy = document.getElementById('btn-aar-copy-x');
    if (btnCopy) {
      btnCopy.onclick = () => {
        window.TacticalGame.Utils.copyText(shareText).then(() => {
          const msg = document.getElementById('aar-copy-msg');
          if (msg) msg.textContent = '✓ Xシェア用AARテキストをコピーしました！';
        });
      };
    }

    const btnPostX = document.getElementById('btn-aar-post-x');
    if (btnPostX) {
      btnPostX.onclick = () => {
        const url = `https://x.com/intent/tweet?text=${encodeURIComponent(shareText)}`;
        window.open(url, '_blank', 'noopener,noreferrer');
      };
    }
  }

  hide() {
    if (this.elModal) this.elModal.classList.add('hidden');
  }

  isOpen() {
    return Boolean(this.elModal && !this.elModal.classList.contains('hidden'));
  }
};
