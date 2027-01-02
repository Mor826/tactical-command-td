/**
 * 『TACTICAL COMMAND (TD)』オンライン司令官番付 API（Google Apps Script）
 *
 * 【セットアップ方法】
 * 1. 新規 Google スプレッドシートを作成
 * 2. メニュー「拡張機能」→「Apps Script」を開く
 * 3. デフォルトのコードを全削除し、このファイルの中身を丸ごと貼り付けて保存
 * 4. 右上「デプロイ」→「新しいデプロイ」→ 種類「ウェブアプリ」
 *    - 次のユーザーとして実行：自分
 *    - アクセスできるユーザー：全員
 * 5. 発行された「ウェブアプリ URL（.../exec）」を src/engine/Online.js 内の
 *    RANKING_API_URL に貼り付ければ完了！
 */

const SHEET_NAME = 'ranking_td';
const MAX_SCORE = 500000;
const RATE_LIMIT_SECONDS = 30; // 同一クライアントからの連続登録防止（秒）

function getOrCreateSheet_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(SHEET_NAME);
    sheet.appendRow([
      'timestamp',
      'callsign',
      'difficulty',
      'score',
      'sorties',
      'totalStages',
      'ngPlusCycle',
      'date',
      'clientId'
    ]);
    sheet.setFrozenRows(1);
  }
  return sheet;
}

// スプレッドシート数式インジェクション・HTMLタグ除去・文字数制限
function sanitizeCell_(val, maxLen) {
  let s = String(val === undefined || val === null ? '' : val)
    .replace(/[\r\n\t\x00-\x1f]/g, ' ')
    .replace(/[<>&"']/g, '')
    .trim()
    .slice(0, maxLen);
  if (/^[=+\-@]/.test(s)) {
    s = "'" + s;
  }
  return s;
}

function jsonOutput_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}

function loadAllRows_(sheet) {
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  const values = sheet.getRange(2, 1, lastRow - 1, 9).getValues();
  const rows = [];
  for (let i = 0; i < values.length; i++) {
    const r = values[i];
    const score = Number(r[3]);
    if (Number.isNaN(score)) continue;
    rows.push({
      timestamp: r[0] instanceof Date ? r[0].toISOString() : String(r[0] || ''),
      callsign: String(r[1] || 'COMMANDER'),
      difficulty: String(r[2] || 'NORMAL'),
      score: score,
      sorties: Number(r[4]) || 15,
      totalStages: Number(r[5]) || 15,
      ngPlusCycle: Number(r[6]) || 1,
      date: String(r[7] || ''),
      clientId: String(r[8] || '')
    });
  }
  rows.sort(function (a, b) {
    if (b.score !== a.score) return b.score - a.score;
    return String(a.timestamp).localeCompare(String(b.timestamp));
  });
  return rows;
}

function doGet(e) {
  try {
    const limitParam = e && e.parameter && e.parameter.limit ? Number(e.parameter.limit) : 20;
    const limit = Math.max(1, Math.min(50, Number.isNaN(limitParam) ? 20 : limitParam));
    const sheet = getOrCreateSheet_();
    const rows = loadAllRows_(sheet);

    const reqCid = e && e.parameter && e.parameter.cid ? String(e.parameter.cid) : '';
    const publicItems = rows.slice(0, limit).map(function (r) {
      return {
        timestamp: r.timestamp,
        callsign: r.callsign,
        difficulty: r.difficulty,
        score: r.score,
        sorties: r.sorties,
        totalStages: r.totalStages,
        ngPlusCycle: r.ngPlusCycle,
        date: r.date,
        isSelf: Boolean(reqCid && r.clientId && r.clientId === reqCid)
      };
    });

    return jsonOutput_({
      ok: true,
      items: publicItems,
      stats: {
        totalPlays: rows.length
      }
    });
  } catch (err) {
    return jsonOutput_({ ok: false, error: 'server_error' });
  }
}

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(8000);

    const raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    const data = JSON.parse(raw);

    const clientId = sanitizeCell_(data.clientId || 'anon', 32) || 'anon';
    const cache = CacheService.getScriptCache();
    const rateKey = 'rl_td_' + clientId;
    if (cache.get(rateKey)) {
      return jsonOutput_({ ok: false, error: 'rate_limit' });
    }

    const score = Math.round(Number(data.score));
    if (Number.isNaN(score) || score < 0 || score > MAX_SCORE) {
      return jsonOutput_({ ok: false, error: 'invalid_score' });
    }

    const callsign = sanitizeCell_(data.callsign || 'COMMANDER', 12) || 'COMMANDER';
    const difficulty = sanitizeCell_(data.difficulty || 'NORMAL', 12) || 'NORMAL';
    const sorties = Math.max(1, Math.min(999, Math.round(Number(data.sorties) || 15)));
    const totalStages = Math.max(1, Math.min(50, Math.round(Number(data.totalStages) || 15)));
    const ngPlusCycle = Math.max(1, Math.min(99, Math.round(Number(data.ngPlusCycle) || 1)));
    const now = new Date();
    const dateStr = sanitizeCell_(data.date || Utilities.formatDate(now, 'Asia/Tokyo', 'yyyy/MM/dd'), 16);

    const sheet = getOrCreateSheet_();
    sheet.appendRow([now, callsign, difficulty, score, sorties, totalStages, ngPlusCycle, dateStr, clientId]);
    cache.put(rateKey, '1', RATE_LIMIT_SECONDS);

    const rows = loadAllRows_(sheet);
    let rankPosition = rows.length;
    for (let i = 0; i < rows.length; i++) {
      if (rows[i].clientId === clientId && rows[i].score === score && rows[i].callsign === callsign) {
        rankPosition = i + 1;
        break;
      }
    }

    return jsonOutput_({
      ok: true,
      rankPosition: rankPosition,
      totalPlays: rows.length
    });
  } catch (err) {
    return jsonOutput_({ ok: false, error: 'server_error' });
  } finally {
    lock.releaseLock();
  }
}
