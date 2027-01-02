// V2.0 Phase 3: インターミッション『緊急決裁トレイ』UI描画モジュール（ImDecisionTray.js）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.ImDecisionTrayMixin = class ImDecisionTrayMixin {
  renderDecisionTray() {
    const camp = this.campaign;
    if (!camp || !camp.getPendingDecision) return;
    const dec = camp.getPendingDecision();
    if (!dec) return;

    // Stage 1 / Stage 2 のインタラクティブチュートリアル直後は操作導線を妨げないよう下部表示にする
    const wrap = document.createElement('div');
    wrap.className = 'im-decision-tray';
    const esc = (t) => window.TacticalGame.Utils.escapeHtml(t);
    const deco = (t) => window.TacticalGame.Utils.decorateTerms(t);

    wrap.innerHTML = `
      <div class="im-dec-head">
        <span class="im-dec-badge">📋 緊急決裁案件（Ch.${dec.chapter}）</span>
        <span class="im-dec-sender">発信元：${esc(dec.sender)}</span>
      </div>
      <div class="im-dec-title">${esc(dec.title)}</div>
      <div class="im-dec-body">${deco(dec.body)}</div>
      <div class="im-dec-choices">
        ${dec.choices.map((ch) => `
          <button class="im-dec-btn" data-dec-id="${dec.id}" data-choice-id="${ch.id}">
            <strong>${esc(ch.label)}</strong>
            <small>${esc(ch.summary)}</small>
          </button>
        `).join('')}
      </div>
    `;

    // Stage 1 / Stage 2 のインタラクティブチュートリアル表示中は操作導線を妨げないよう下部へ配置
    const clearedLen = (camp.data && Array.isArray(camp.data.clearedStageIds)) ? camp.data.clearedStageIds.length : 0;
    const isTutActive = Boolean(
      camp.data &&
      camp.data.gameMode === 'campaign' &&
      (camp.data.ngPlusCycle || 1) <= 1 &&
      ((clearedLen === 1 && !this.hqTutDismissed) || (clearedLen === 2 && !this.st2TutDismissed))
    );
    if (isTutActive) {
      this.elBody.appendChild(wrap);
    } else {
      this.elBody.insertBefore(wrap, this.elBody.firstChild);
    }

    wrap.querySelectorAll('.im-dec-btn').forEach((btn) => {
      btn.onclick = () => {
        const res = camp.resolveDecision(btn.dataset.decId, btn.dataset.choiceId);
        if (res && res.ok) {
          if (this.callbacks && this.callbacks.onPlayCash) this.callbacks.onPlayCash();
          const rewardNote = res.unlockedRewards && res.unlockedRewards.length > 0
            ? ` ／ ${res.unlockedRewards.join('・')}`
            : '';
          this.showToast(`📋 決裁完了：${res.choiceLabel}${rewardNote}`, false);
          this.render();
        } else {
          this.showToast((res && res.reason) || '決裁処理に失敗しました。', true);
        }
      };
    });
  }
};
