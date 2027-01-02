// G2共通ミニ基盤：XSS防御・HiDPI Canvas・動的スクリプト読込・用語ハイライト装飾（Utils.js）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.Utils = {
  _loadedScripts: new Set(),

  // HTMLエスケープ（XSS防止）
  escapeHtml(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  },

  // テキスト内の軍事略語（ブロック内初出1回）をタップ/ホバー解説可能なspanで装飾する
  decorateTerms(rawText) {
    const escaped = this.escapeHtml(rawText);
    const terms = window.TacticalGame.Config && window.TacticalGame.Config.TERMS;
    if (!terms || !terms.length) return escaped;

    // プレースホルダ置換でHTMLタグ内部への二重マッチを完全に防止
    let work = escaped;
    const replacements = [];
    terms.forEach((item, idx) => {
      const kw = this.escapeHtml(item.key);
      const pos = work.indexOf(kw);
      if (pos !== -1) {
        const token = `__TG_TERM_${idx}__`;
        work = work.slice(0, pos) + token + work.slice(pos + kw.length);
        const tip = this.escapeHtml(`${item.key}：${item.desc}`);
        replacements.push({
          token,
          html: `<span class="term-tip" tabindex="0" title="${tip}" data-term-idx="${idx}">${kw}</span>`,
        });
      }
    });

    replacements.forEach((r) => {
      work = work.replace(r.token, r.html);
    });
    return work;
  },

  // iPadタッチ＆PCクリック対応の軍事略語解説ポップオーバーを文書委譲で初期化（重複登録ガード付き）
  bindTermTooltipEvents() {
    if (this._termTooltipBound || typeof document === 'undefined') return;
    this._termTooltipBound = true;

    const closePopover = () => {
      const el = document.getElementById('term-tip-popover');
      if (el) el.classList.add('hidden');
    };

    const ensurePopover = () => {
      let pop = document.getElementById('term-tip-popover');
      if (!pop) {
        pop = document.createElement('div');
        pop.id = 'term-tip-popover';
        pop.className = 'term-tip-popover hidden';
        pop.setAttribute('role', 'tooltip');
        document.body.appendChild(pop);
      }
      return pop;
    };

    document.addEventListener('click', (e) => {
      const target = e.target && e.target.closest ? e.target.closest('.term-tip') : null;
      if (!target) {
        if (e.target && e.target.closest && e.target.closest('#term-tip-popover')) return;
        closePopover();
        return;
      }
      const idx = Number(target.dataset.termIdx);
      const terms = window.TacticalGame.Config && window.TacticalGame.Config.TERMS;
      const item = terms && terms[idx];
      if (!item) return;

      e.stopPropagation();
      const pop = ensurePopover();
      pop.innerHTML = `<strong>${this.escapeHtml(item.key)}</strong><div>${this.escapeHtml(item.desc)}</div>`;
      pop.classList.remove('hidden');

      const rect = target.getBoundingClientRect ? target.getBoundingClientRect() : { left: 16, top: 16, bottom: 36 };
      const vw = (typeof window !== 'undefined' && window.innerWidth) || 1024;
      const vh = (typeof window !== 'undefined' && window.innerHeight) || 768;
      const popW = Math.min(300, vw - 24);
      const popH = 92;
      const left = this.clamp(rect.left, 12, Math.max(12, vw - popW - 12));
      let top = rect.bottom + 8;
      if (top + popH > vh - 12) {
        top = Math.max(12, rect.top - popH - 8);
      }
      pop.style.left = `${Math.round(left)}px`;
      pop.style.top = `${Math.round(top)}px`;
    });

    if (typeof window !== 'undefined' && window.addEventListener) {
      window.addEventListener('keydown', (e) => {
        if (e.code === 'Escape') closePopover();
      });
    }
  },

  // Retina / 高DPIディスプレイ対応のCanvas初期化（論理サイズを維持したまま物理ピクセルを最大2倍化）
  setupHiDPICanvas(canvas, logicalW, logicalH) {
    if (!canvas) return null;
    const dpr = Math.min((typeof window !== 'undefined' && window.devicePixelRatio) || 1, 2);
    const targetW = Math.floor(logicalW * dpr);
    const targetH = Math.floor(logicalH * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    canvas.dataset.logicalWidth = String(logicalW);
    canvas.dataset.logicalHeight = String(logicalH);
    // CSS側で max-width: 100%; height: auto; が効くよう論理アスペクト比の基準サイズを保持
    canvas.style.aspectRatio = `${logicalW} / ${logicalH}`;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, dpr, logicalW, logicalH };
  },

  // マウス/タッチの clientX, clientY を論理Canvas座標（0〜logicalW, 0〜logicalH）へ正確に変換
  clientToLogical(canvas, clientX, clientY, logicalW, logicalH) {
    const rect = canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return { x: 0, y: 0 };
    const lw = logicalW || Number(canvas.dataset.logicalWidth) || canvas.width;
    const lh = logicalH || Number(canvas.dataset.logicalHeight) || canvas.height;
    return {
      x: (clientX - rect.left) * (lw / rect.width),
      y: (clientY - rect.top) * (lh / rect.height),
    };
  },

  // 大型モジュールのオンデマンド遅延ロード（キャッシュバスター自動付与・重複読込防止）
  loadScriptOnce(src) {
    const ver = (window.TacticalGame.Config && window.TacticalGame.Config.ASSET_VER) || '';
    const fullSrc = (ver && src.indexOf('?') === -1) ? `${src}?v=${ver}` : src;
    if (this._loadedScripts.has(src) || this._loadedScripts.has(fullSrc)) {
      return Promise.resolve();
    }
    return new Promise((resolve, reject) => {
      const sc = document.createElement('script');
      sc.src = fullSrc;
      sc.async = true;
      sc.onload = () => {
        this._loadedScripts.add(src);
        this._loadedScripts.add(fullSrc);
        resolve();
      };
      sc.onerror = () => reject(new Error(`スクリプト読み込み失敗: ${fullSrc}`));
      document.body.appendChild(sc);
    });
  },

  clamp(val, min, max) {
    return Math.max(min, Math.min(max, val));
  },

  copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(() => this._fallbackCopy(text));
    }
    return Promise.resolve(this._fallbackCopy(text));
  },

  _fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
    } catch (_e) {
      // 無視
    }
    document.body.removeChild(ta);
    return true;
  },
};
