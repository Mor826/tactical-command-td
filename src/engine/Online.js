// オンライン機能モジュール（GA4 アクセス解析 ＆ GoogleスプレッドシートGAS オンライン司令官番付）
// ※ RANKING_API_URL が未設定（空文字）のままでもエラーゼロで通常プレイ・ローカルランキングが動作します。
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.Online = (() => {
  // =========================================================================
  // ★ 公開設定：GAS URL を貼り付けてアップロードするとオンライン番付が即稼働します
  //   詳しい手順は docs/ONLINE_SETUP.md を参照してください。
  // =========================================================================
  const ONLINE_CONFIG = {
    // Google Analytics 4 の測定 ID（TD専用ストリーム）
    GA4_MEASUREMENT_ID: 'G-CEKQ2XGWMY',
    // Google Apps Script（ウェブアプリ）の公開 URL（TD専用スプレッドシート）
    RANKING_API_URL: 'https://script.google.com/macros/s/AKfycbw7ELz2nikIhnqXcO8ixXk6F7Lg7Hf3_-oQZCASSTUC94hp9ktLv4R4tpld1OZRFskc/exec',
    // 本作の公開URL
    GAME_URL: 'https://mor826.github.io/tactical-command-td/',
  };

  const STORAGE_CALLSIGN_KEY = 'td_online_callsign_v1';
  const STORAGE_CLIENT_KEY = 'td_online_client_id_v1';
  const submittedRuns = new Set();
  let analyticsInitialized = false;

  function isWebOrigin() {
    return typeof location !== 'undefined' && (location.protocol === 'http:' || location.protocol === 'https:');
  }

  function getClientId() {
    try {
      let cid = localStorage.getItem(STORAGE_CLIENT_KEY);
      if (!cid) {
        cid = 'td_' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
        localStorage.setItem(STORAGE_CLIENT_KEY, cid);
      }
      return cid;
    } catch (e) {
      return 'td_anon';
    }
  }

  function getSavedCallsign() {
    try {
      return localStorage.getItem(STORAGE_CALLSIGN_KEY) || '';
    } catch (e) {
      return '';
    }
  }

  function saveCallsign(name) {
    try {
      localStorage.setItem(STORAGE_CALLSIGN_KEY, String(name || '').trim().slice(0, 12));
    } catch (e) {}
  }

  // ===== 1. Google Analytics 4（GA4）動的初期化 ＆ イベント送信 =====
  function isAnalyticsEnabled() {
    return isWebOrigin() && /^G-[A-Z0-9]+$/i.test(ONLINE_CONFIG.GA4_MEASUREMENT_ID.trim());
  }

  function initAnalytics() {
    if (analyticsInitialized || !isAnalyticsEnabled()) return;
    analyticsInitialized = true;
    const id = ONLINE_CONFIG.GA4_MEASUREMENT_ID.trim();
    try {
      window.dataLayer = window.dataLayer || [];
      window.gtag = window.gtag || function () { window.dataLayer.push(arguments); };
      window.gtag('js', new Date());
      window.gtag('config', id, { anonymize_ip: true });

      const script = document.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(id)}`;
      document.head.appendChild(script);
    } catch (e) {}
  }

  function trackEvent(eventName, params) {
    if (!analyticsInitialized || typeof window.gtag !== 'function') return;
    try {
      window.gtag('event', eventName, params || {});
    } catch (e) {}
  }

  // ===== 2. オンライン司令官番付（Google Apps Script + スプレッドシート） =====
  function isRankingEnabled() {
    return /^https:\/\/script\.google\.com\/macros\/s\/.+\/exec/i.test(ONLINE_CONFIG.RANKING_API_URL.trim());
  }

  function fetchWithTimeout(url, options, timeoutMs) {
    const ms = timeoutMs || 9000;
    const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), ms) : null;
    const opts = controller ? { ...(options || {}), signal: controller.signal } : (options || {});
    return fetch(url, opts).finally(() => {
      if (timer) clearTimeout(timer);
    });
  }

  async function fetchRanking(limit) {
    const lim = limit || 20;
    if (!isRankingEnabled()) {
      return { ok: false, reason: 'unconfigured', items: [], stats: null };
    }
    const base = ONLINE_CONFIG.RANKING_API_URL.trim();
    const sep = base.includes('?') ? '&' : '?';
    const url = `${base}${sep}action=list&limit=${encodeURIComponent(lim)}&cid=${encodeURIComponent(getClientId())}&_t=${Date.now()}`;
    try {
      const res = await fetchWithTimeout(url, { method: 'GET', mode: 'cors', cache: 'no-store' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data || data.ok === false) {
        return { ok: false, reason: (data && data.error) || 'api_error', items: [], stats: null };
      }
      return {
        ok: true,
        items: Array.isArray(data.items) ? data.items : [],
        stats: data.stats || null,
      };
    } catch (err) {
      return { ok: false, reason: err && err.name === 'AbortError' ? 'timeout' : 'network', items: [], stats: null };
    }
  }

  async function submitScore(entry, runId) {
    if (!isRankingEnabled()) {
      return { ok: false, reason: 'unconfigured' };
    }
    if (runId && submittedRuns.has(runId)) {
      return { ok: false, reason: 'already_submitted' };
    }

    const callsign = String(entry.callsign || 'COMMANDER').replace(/[\r\n\t]/g, ' ').trim().slice(0, 12) || 'COMMANDER';
    saveCallsign(callsign);

    const body = {
      action: 'submit',
      callsign,
      difficulty: String(entry.difficulty || 'NORMAL').slice(0, 12),
      score: Math.max(0, Math.min(500000, Math.round(Number(entry.score) || 0))),
      sorties: Math.max(1, Math.min(999, Math.round(Number(entry.sorties) || 15))),
      totalStages: Math.max(1, Math.min(50, Math.round(Number(entry.totalStages) || 15))),
      ngPlusCycle: Math.max(1, Math.min(99, Math.round(Number(entry.ngPlusCycle) || 1))),
      date: String(entry.date || '').slice(0, 16),
      clientId: getClientId(),
    };

    try {
      const res = await fetchWithTimeout(ONLINE_CONFIG.RANKING_API_URL.trim(), {
        method: 'POST',
        mode: 'cors',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(body),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!data || data.ok === false) {
        return { ok: false, reason: (data && data.error) || 'api_error' };
      }
      if (runId) submittedRuns.add(runId);
      return {
        ok: true,
        rankPosition: data.rankPosition || null,
        totalPlays: data.totalPlays || null,
      };
    } catch (err) {
      return { ok: false, reason: err && err.name === 'AbortError' ? 'timeout' : 'network' };
    }
  }

  return {
    CONFIG: ONLINE_CONFIG,
    initAnalytics,
    trackEvent,
    isAnalyticsEnabled,
    isRankingEnabled,
    fetchRanking,
    submitScore,
    getSavedCallsign,
    saveCallsign,
  };
})();
