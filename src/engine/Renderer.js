// HTML5 Canvas 戦術マップレンダラー
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.Renderer = class Renderer {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.engine = engine;
    this.animTime = 0;
    this.reduceMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // ステージのグリッドサイズに合わせてCanvas解像度を動的調整
    this.canvas.width = engine.cols * engine.tileSize;
    this.canvas.height = engine.rows * engine.tileSize;
    this.terrainCache = null;
  }

  render(uiState, dt) {
    this.animTime += dt;
    const ctx = this.ctx;
    const eng = this.engine;
    const ts = eng.tileSize;

    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

    // 画面シェイク適用（prefers-reduced-motion・ポーズ中・終了時は無効化）
    const shakeAmt = (!this.reduceMotion && !eng.paused && !eng.gameOver && eng.screenShake > 0.1) ? eng.screenShake : 0;
    ctx.save();
    if (shakeAmt > 0) {
      ctx.translate((Math.random() - 0.5) * shakeAmt * 2, (Math.random() - 0.5) * shakeAmt * 2);
    }

    // 1. 地形タイル描画
    this.drawTerrain(ctx, eng, ts);

    // 1.2 側面増援ポイント（実際に増援が出現した瞬間からマップ上へ表示！）
    if (eng.stage.flankSpawns && eng.stage.flankSpawns.length > 0 && eng.revealedFlankIndices.size > 0) {
      const pulse = 0.45 + Math.sin(this.animTime * 4) * 0.25;
      eng.stage.flankSpawns.forEach((fs, idx) => {
        if (!eng.revealedFlankIndices.has(idx)) return;
        const fx = fs.col * ts;
        const fy = fs.row * ts;
        ctx.save();
        ctx.fillStyle = `rgba(239, 68, 68, ${(pulse * 0.35).toFixed(2)})`;
        ctx.fillRect(fx, fy, ts, ts);
        ctx.strokeStyle = `rgba(248, 113, 113, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(fx + 2, fy + 2, ts - 4, ts - 4);
        ctx.fillStyle = '#fecaca';
        ctx.font = 'bold 9px Consolas, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('FLANK', fx + ts / 2, fy + ts / 2 + 3);
        ctx.restore();
      });
    }

    // 1.5 展開制限エリア（ステージ2以降の本陣手前展開ゾーン）
    if (eng.stage.deployMaxCol !== null && eng.stage.deployMaxCol !== undefined) {
      const zoneW = (eng.stage.deployMaxCol + 1) * ts;
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.05)';
      ctx.fillRect(0, 0, zoneW, this.canvas.height);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(zoneW, 0);
      ctx.lineTo(zoneW, this.canvas.height);
      ctx.stroke();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.9)';
      ctx.font = 'bold 10px Consolas, Meiryo, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('展開エリア境界 ◀', zoneW - 6, 16);
      ctx.restore();
    }

    // 2. 戦場の霧（偵察レベル）オーバーレイ
    this.drawReconFog(ctx, eng, ts);

    // 3. レーダー走査・補給エリア・選択ユニット射程
    this.drawTacticalOverlays(ctx, eng, ts, uiState);

    // 3.5 Stage 1 初回布陣チュートリアルの推奨マス＆移動誘導ガイド
    this.drawStage1TutorialHints(ctx, eng, ts);

    // 4. 通信ライン＆移動予定ルート
    this.drawCommsAndPaths(ctx, eng, ts);

    // 5. 味方陸軍ユニット ＆ 同盟国NPC部隊
    this.drawAllies(ctx, eng, ts, uiState);
    this.drawNpcAllies(ctx, eng, ts);

    // 5.5 救出対象（孤立友軍・民間人避難車）
    this.drawRescueTargets(ctx, eng, ts);

    // 6. 敵ユニット（偵察レベルに応じて表示切替）
    this.drawEnemies(ctx, eng, ts);

    // 7. 弾丸・ミサイル
    this.drawProjectiles(ctx, eng, ts);

    // 8. 飛行中の味方航空機
    this.drawAircraft(ctx, eng, ts);

    // 9. 爆発・フローティングテキスト
    this.drawEffects(ctx, eng, ts);

    // 9.5 敵航空爆撃の着弾予告エリア（赤い脈動サークル＋カウントダウン）
    if (eng.enemyAirstrikes && eng.enemyAirstrikes.length > 0) {
      for (const st of eng.enemyAirstrikes) {
        if (st.phase !== 'WARNING') continue;
        const cx = st.tx * ts;
        const cy = st.ty * ts;
        const rPx = st.radius * ts;
        const pulse = 0.45 + Math.sin(this.animTime * 10) * 0.3;
        const prog = 1 - st.warningRemaining / st.warningTotal;
        ctx.save();
        ctx.fillStyle = `rgba(239, 68, 68, ${(0.12 + pulse * 0.14).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(248, 113, 113, ${pulse.toFixed(2)})`;
        ctx.lineWidth = 2.5;
        ctx.setLineDash([8, 5]);
        ctx.beginPath();
        ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        // 内側へ収束するカウントダウン円
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, cy, rPx * Math.max(0.05, 1 - prog), 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = st.intercepted ? '#7dd3fc' : '#fef08a';
        ctx.font = 'bold 12px Consolas, Meiryo, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(st.intercepted ? `✈️ 迎撃済 ${st.warningRemaining.toFixed(1)}s` : `💣 敵爆撃 ${st.warningRemaining.toFixed(1)}s`, cx, cy - 4);
        ctx.fillStyle = st.intercepted ? '#bae6fd' : '#fecaca';
        ctx.font = 'bold 10px Consolas, Meiryo, sans-serif';
        ctx.fillText(st.intercepted ? '威力大幅減!' : '散開・戦闘機迎撃!', cx, cy + 12);
        ctx.restore();
      }
    }

    // 10. ホバー＆配置/空爆プレビュー
    this.drawCursorPreview(ctx, eng, ts, uiState);

    // 画面シェイク変換の終了（UIバナーやボスHPバーはブレさせない）
    ctx.restore();

    // 10.5 環境エフェクト（夜間フィルター／暴風雨の雨粒演出）
    if (eng.environment === 'NIGHT') {
      ctx.save();
      ctx.fillStyle = 'rgba(6, 14, 38, 0.28)';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.restore();
    } else if (eng.environment === 'STORM') {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 18, 30, 0.26)';
      ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      ctx.strokeStyle = 'rgba(148, 197, 255, 0.28)';
      ctx.lineWidth = 1.2;
      const w = this.canvas.width;
      const h = this.canvas.height;
      for (let i = 0; i < 65; i++) {
        const rx = ((i * 97 + this.animTime * 220) % (w + 100)) - 50;
        const ry = ((i * 61 + this.animTime * 460) % (h + 60)) - 30;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 9, ry + 18);
        ctx.stroke();
      }
      ctx.restore();
      // 暴風雨の航空機出撃不可（NO-FLY）常時バッジ
      if (eng.isNoFlyActive) {
        ctx.save();
        ctx.fillStyle = 'rgba(220, 38, 38, 0.85)';
        ctx.fillRect(this.canvas.width - 196, 8, 188, 22);
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 11px Consolas, Meiryo, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⛈ NO-FLY (強風出撃不可)', this.canvas.width - 102, 23);
        ctx.restore();
      }
    }

    // 上部オーバーレイの縦積み（ポーズバー → 緊急バナー → ボスHPバー の順で重なりを物理的に防止）
    let topOffset = 0;

    // 11. 戦術ポーズ表示
    if (eng.paused && !eng.gameOver) {
      ctx.save();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.fillRect(0, topOffset, this.canvas.width, 32);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 13px Consolas, Meiryo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⏸ TACTICAL PAUSE — ポーズ中（配置・移動指示・航空支援コマンド受付中）', this.canvas.width / 2, topOffset + 21);
      ctx.restore();
      topOffset += 34;
    }

    // 11.5 緊急通信バナー（支援物資＆敵ヘリ警告など）
    if (eng.bannerTimer > 0 && eng.bannerText && !eng.gameOver) {
      ctx.save();
      ctx.fillStyle = 'rgba(220, 38, 38, 0.88)';
      ctx.fillRect(0, topOffset, this.canvas.width, 34);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, topOffset + 34);
      ctx.lineTo(this.canvas.width, topOffset + 34);
      ctx.stroke();
      ctx.fillStyle = '#fefce8';
      ctx.font = 'bold 13px Consolas, Meiryo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(eng.bannerText, this.canvas.width / 2, topOffset + 22);
      ctx.restore();
      topOffset += 38;
    }

    // 12. 巨大超兵器BOSS専用HPバー（画面上部中央・必ず重ならない位置へ配置）
    const activeBoss = eng.enemies.find((e) => e.def.isBoss && e.hp > 0);
    if (activeBoss && !eng.gameOver) {
      const barW = 420;
      const barX = (this.canvas.width - barW) / 2;
      const barY = topOffset + 8;
      const ratio = Math.max(0, activeBoss.hp / activeBoss.maxHp);
      ctx.save();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(barX - 10, barY, barW + 20, 34);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(barX - 10, barY, barW + 20, 34);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 11px Consolas, Meiryo, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`🚨 ${activeBoss.def.name}`, barX, barY + 13);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#fecaca';
      ctx.fillText(`${Math.ceil(activeBoss.hp)} / ${activeBoss.maxHp}`, barX + barW, barY + 13);
      ctx.fillStyle = '#1e293b';
      ctx.fillRect(barX, barY + 18, barW, 10);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(barX, barY + 18, barW * ratio, 10);
      ctx.restore();
    }
  }

  // 地形レイヤーをオフスクリーンCanvasへ1回だけ焼き込んで高速＆高精細に描画
  buildTerrainCache(eng, ts) {
    const off = document.createElement('canvas');
    off.width = eng.cols * ts;
    off.height = eng.rows * ts;
    const ctx = off.getContext('2d');

    const tileHash = (r, c, salt) => {
      const n = Math.sin(r * 127.1 + c * 311.7 + salt * 74.7) * 43758.5453;
      return n - Math.floor(n);
    };

    for (let r = 0; r < eng.rows; r++) {
      for (let c = 0; c < eng.cols; c++) {
        const t = eng.grid[r][c];
        const x = c * ts;
        const y = r * ts;
        const s = ts / 60;

        // ベース塗り＋わずかな明暗揺らぎで単調なベタ塗りを解消
        ctx.fillStyle = t.color;
        ctx.fillRect(x, y, ts, ts);
        const shade = tileHash(r, c, 1);
        if (shade > 0.55) {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.025)';
          ctx.fillRect(x, y, ts, ts);
        } else if (shade < 0.35) {
          ctx.fillStyle = 'rgba(0, 0, 0, 0.04)';
          ctx.fillRect(x, y, ts, ts);
        }

        if (t.id === 'PLAIN') {
          // 軍事地形図風の微細テクスチャ（草地・起伏のドット）
          ctx.fillStyle = 'rgba(148, 163, 184, 0.07)';
          for (let k = 0; k < 4; k++) {
            const dx = tileHash(r, c, k + 2) * (ts - 8) + 4;
            const dy = tileHash(r, c, k + 9) * (ts - 8) + 4;
            ctx.fillRect(x + dx, y + dy, 2, 1.5);
          }
        } else if (t.id === 'ROAD') {
          const isRoadLike = (rr, cc) => {
            if (rr < 0 || rr >= eng.rows || cc < 0 || cc >= eng.cols) return false;
            const nid = eng.grid[rr][cc].id;
            return nid === 'ROAD' || nid === 'HQ' || nid === 'SPAWN';
          };
          const up = isRoadLike(r - 1, c);
          const dn = isRoadLike(r + 1, c);
          const lt = isRoadLike(r, c - 1);
          const rt = isRoadLike(r, c + 1);
          const pad = Math.round(ts * 0.14);
          // 路肩の暗い縁取り
          ctx.fillStyle = 'rgba(15, 23, 42, 0.42)';
          ctx.fillRect(x + pad - 2, y + pad - 2, ts - pad * 2 + 4, ts - pad * 2 + 4);
          if (up) ctx.fillRect(x + pad - 2, y, ts - pad * 2 + 4, pad);
          if (dn) ctx.fillRect(x + pad - 2, y + ts - pad, ts - pad * 2 + 4, pad);
          if (lt) ctx.fillRect(x, y + pad - 2, pad, ts - pad * 2 + 4);
          if (rt) ctx.fillRect(x + ts - pad, y + pad - 2, pad, ts - pad * 2 + 4);

          ctx.fillStyle = t.accent;
          ctx.fillRect(x + pad, y + pad, ts - pad * 2, ts - pad * 2);
          if (up) ctx.fillRect(x + pad, y, ts - pad * 2, pad);
          if (dn) ctx.fillRect(x + pad, y + ts - pad, ts - pad * 2, pad);
          if (lt) ctx.fillRect(x, y + pad, pad, ts - pad * 2);
          if (rt) ctx.fillRect(x + ts - pad, y + pad, pad, ts - pad * 2);

          ctx.strokeStyle = 'rgba(226, 232, 240, 0.30)';
          ctx.lineWidth = 1.4;
          ctx.setLineDash([5, 5]);
          const cxT = x + ts / 2;
          const cyT = y + ts / 2;
          ctx.beginPath();
          if (lt || rt || (!up && !dn)) {
            ctx.moveTo(lt ? x : cxT, cyT);
            ctx.lineTo(rt ? x + ts : cxT, cyT);
          }
          if (up || dn) {
            ctx.moveTo(cxT, up ? y : cyT);
            ctx.lineTo(cxT, dn ? y + ts : cyT);
          }
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (t.id === 'FOREST') {
          // 樹冠の落ち影＋2トーン重なり描画で立体的な森を表現
          const pts = [[14, 18, 8.5], [38, 16, 9], [26, 33, 10], [45, 40, 8.5], [15, 43, 8]];
          ctx.fillStyle = 'rgba(5, 18, 12, 0.45)';
          pts.forEach(([ox, oy, rad]) => {
            ctx.beginPath();
            ctx.arc(x + (ox + 3) * s, y + (oy + 4) * s, rad * s, 0, Math.PI * 2);
            ctx.fill();
          });
          pts.forEach(([ox, oy, rad]) => {
            ctx.fillStyle = t.accent;
            ctx.beginPath();
            ctx.arc(x + ox * s, y + oy * s, rad * s, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'rgba(74, 222, 128, 0.16)';
            ctx.beginPath();
            ctx.arc(x + (ox - 2) * s, y + (oy - 2) * s, rad * 0.55 * s, 0, Math.PI * 2);
            ctx.fill();
          });
        } else if (t.id === 'BEACH') {
          ctx.fillStyle = 'rgba(255, 243, 205, 0.16)';
          ctx.fillRect(x + 2, y + ts * 0.25, ts - 4, 2);
          ctx.fillRect(x + 4, y + ts * 0.65, ts - 8, 2);
          ctx.fillStyle = 'rgba(186, 230, 253, 0.24)';
          ctx.fillRect(x, y + 2, 4, ts - 4);
        } else if (t.id === 'CITY') {
          // 建物のドロップシャドウ＋明暗屋根＋屋上ディテール
          const bldgs = [
            [7, 7, 18, 22],
            [31, 9, 21, 17],
            [11, 35, 38, 17],
          ];
          bldgs.forEach(([bx, by, bw, bh]) => {
            ctx.fillStyle = 'rgba(2, 6, 18, 0.45)';
            ctx.fillRect(x + (bx + 3) * s, y + (by + 3) * s, bw * s, bh * s);
            ctx.fillStyle = t.accent;
            ctx.fillRect(x + bx * s, y + by * s, bw * s, bh * s);
            ctx.fillStyle = 'rgba(226, 232, 240, 0.12)';
            ctx.fillRect(x + bx * s, y + by * s, bw * s, 3 * s);
            ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
            ctx.lineWidth = 1;
            ctx.strokeRect(x + bx * s, y + by * s, bw * s, bh * s);
          });
        } else if (t.id === 'MOUNTAIN') {
          // プロイセン軍事地形図風の等高線ベース＋明暗2面稜線シェーディング
          ctx.strokeStyle = 'rgba(180, 155, 125, 0.22)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(x + ts / 2, y + ts * 0.62, ts * 0.44, ts * 0.28, 0, 0, Math.PI * 2);
          ctx.stroke();
          // 左（明面）
          ctx.fillStyle = '#6b5b4b';
          ctx.beginPath();
          ctx.moveTo(x + ts / 2, y + 7 * s);
          ctx.lineTo(x + ts / 2, y + ts - 8 * s);
          ctx.lineTo(x + 7 * s, y + ts - 8 * s);
          ctx.closePath();
          ctx.fill();
          // 右（暗面）
          ctx.fillStyle = '#3f342a';
          ctx.beginPath();
          ctx.moveTo(x + ts / 2, y + 7 * s);
          ctx.lineTo(x + ts - 7 * s, y + ts - 8 * s);
          ctx.lineTo(x + ts / 2, y + ts - 8 * s);
          ctx.closePath();
          ctx.fill();
          // 山頂ハイライト＆稜線
          ctx.fillStyle = 'rgba(226, 232, 240, 0.25)';
          ctx.beginPath();
          ctx.moveTo(x + ts / 2, y + 7 * s);
          ctx.lineTo(x + ts / 2 + 5 * s, y + 19 * s);
          ctx.lineTo(x + ts / 2 - 5 * s, y + 19 * s);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = 'rgba(214, 195, 175, 0.35)';
          ctx.beginPath();
          ctx.moveTo(x + 7 * s, y + ts - 8 * s);
          ctx.lineTo(x + ts / 2, y + 7 * s);
          ctx.lineTo(x + ts - 7 * s, y + ts - 8 * s);
          ctx.stroke();
        } else if (t.id === 'RIVER') {
          // 河川の4方向オートタイル接続＋岸辺縁取り＋水面ハイライト
          const isRiver = (rr, cc) => rr >= 0 && rr < eng.rows && cc >= 0 && cc < eng.cols && eng.grid[rr][cc].id === 'RIVER';
          const up = isRiver(r - 1, c);
          const dn = isRiver(r + 1, c);
          const lt = isRiver(r, c - 1);
          const rt = isRiver(r, c + 1);
          // 岸辺の暗い縁（接続していない辺のみ）
          ctx.fillStyle = 'rgba(12, 34, 56, 0.65)';
          if (!up) ctx.fillRect(x, y, ts, 4);
          if (!dn) ctx.fillRect(x, y + ts - 4, ts, 4);
          if (!lt) ctx.fillRect(x, y, 4, ts);
          if (!rt) ctx.fillRect(x + ts - 4, y, 4, ts);
          // 中央の深い水流グラデーション風
          ctx.fillStyle = 'rgba(14, 165, 233, 0.14)';
          ctx.fillRect(x + (lt ? 0 : 6), y + (up ? 0 : 6), ts - (lt ? 0 : 6) - (rt ? 0 : 6), ts - (up ? 0 : 6) - (dn ? 0 : 6));
          ctx.strokeStyle = 'rgba(125, 211, 252, 0.32)';
          ctx.lineWidth = 1.4;
          for (let wy = 14; wy < ts; wy += 16) {
            ctx.beginPath();
            ctx.moveTo(x + 6, y + wy);
            ctx.quadraticCurveTo(x + ts / 2, y + wy - 4, x + ts - 6, y + wy);
            ctx.stroke();
          }
          ctx.lineWidth = 1;
        } else if (t.id === 'HQ') {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 4, y + 4, ts - 8, ts - 8);
          ctx.lineWidth = 1;
          ctx.fillStyle = '#38bdf8';
          ctx.font = 'bold 13px Consolas, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('HQ', x + ts / 2, y + ts / 2 + 5);
        } else if (t.id === 'AIRBASE') {
          ctx.strokeStyle = 'rgba(245, 158, 11, 0.65)';
          ctx.strokeRect(x + 4, y + 4, ts - 8, ts - 8);
          ctx.fillStyle = '#f59e0b';
          ctx.font = 'bold 10px Consolas, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('AIR', x + ts / 2, y + ts / 2 + 4);
        } else if (t.id === 'SPAWN') {
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.7)';
          ctx.strokeRect(x + 4, y + 4, ts - 8, ts - 8);
          ctx.fillStyle = '#f87171';
          ctx.font = 'bold 11px Consolas, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('IN', x + ts / 2, y + ts / 2 + 4);
        }

        // 控えめな戦術グリッド枠線
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
        ctx.strokeRect(x, y, ts, ts);
      }
    }
    return off;
  }

  drawTerrain(ctx, eng, ts) {
    if (!this.terrainCache || this.terrainCache.width !== eng.cols * ts || this.terrainCache.height !== eng.rows * ts) {
      this.terrainCache = this.buildTerrainCache(eng, ts);
    }
    ctx.drawImage(this.terrainCache, 0, 0);
  }

  drawReconFog(ctx, eng, ts) {
    for (let r = 0; r < eng.rows; r++) {
      for (let c = 0; c < eng.cols; c++) {
        const level = eng.reconGrid[r][c];
        const x = c * ts;
        const y = r * ts;

        // 偵察レベルが低いほど暗い戦術フォグを重ねる
        if (level < 75) {
          const fogAlpha = Math.min(0.68, Math.max(0, (75 - level) / 85));
          ctx.fillStyle = `rgba(4, 10, 20, ${fogAlpha.toFixed(2)})`;
          ctx.fillRect(x, y, ts, ts);
        }

        // 偵察レベル数値表示モード
        if (eng.showReconNumbers) {
          ctx.fillStyle = level >= 65 ? 'rgba(34, 197, 94, 0.85)' : (level >= 35 ? 'rgba(245, 158, 11, 0.85)' : 'rgba(148, 163, 184, 0.55)');
          ctx.font = '10px Consolas, monospace';
          ctx.textAlign = 'right';
          ctx.fillText(Math.round(level), x + ts - 4, y + 12);
        }
      }
    }
  }

  // Stage 1 初回向け：推奨布陣マス（SPT後衛・GRD前衛）の点滅枠＆移動誘導矢印
  drawStage1TutorialHints(ctx, eng, ts) {
    if (!eng.getStage1TutorialState) return;
    const tut = eng.getStage1TutorialState();
    if (!tut.visible || tut.step >= 4) return;

    const pulse = 0.55 + Math.sin(this.animTime * 6.5) * 0.35;
    const drawSlot = (t, label, rgb, emphasize) => {
      const x = t.col * ts;
      const y = t.row * ts;
      ctx.save();
      if (t.filled) {
        ctx.fillStyle = 'rgba(34, 197, 94, 0.16)';
        ctx.strokeStyle = 'rgba(74, 222, 128, 0.85)';
        ctx.lineWidth = 2;
        ctx.fillRect(x + 3, y + 3, ts - 6, ts - 6);
        ctx.strokeRect(x + 3, y + 3, ts - 6, ts - 6);
        ctx.fillStyle = '#86efac';
        ctx.font = 'bold 10px Consolas, Meiryo, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('✓ OK', x + ts / 2, y + 13);
      } else {
        const alpha = emphasize ? pulse : 0.28;
        ctx.fillStyle = `rgba(${rgb}, ${(alpha * 0.25).toFixed(2)})`;
        ctx.strokeStyle = `rgba(${rgb}, ${Math.min(1, alpha + 0.15).toFixed(2)})`;
        ctx.lineWidth = emphasize ? 2.8 : 1.5;
        ctx.setLineDash([6, 4]);
        ctx.fillRect(x + 3, y + 3, ts - 6, ts - 6);
        ctx.strokeRect(x + 3, y + 3, ts - 6, ts - 6);
        ctx.setLineDash([]);
        ctx.fillStyle = `rgba(${rgb}, ${emphasize ? 1 : 0.65})`;
        ctx.font = 'bold 10px Consolas, Meiryo, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(label, x + ts / 2, y + ts / 2 + 4);
      }
      ctx.restore();
    };

    tut.sptTargets.forEach((t) => drawSlot(t, 'SPT後衛', '56, 189, 248', tut.step === 1));
    tut.grdTargets.forEach((t) => drawSlot(t, 'GRD前衛', '250, 204, 21', tut.step === 2));

    // 初期配置ユニットから未達成の推奨マスへの移動ガイド破線矢印
    const drawMoveGuideArrow = (fromUnit, toTarget, color) => {
      if (!fromUnit || !toTarget) return;
      const sx = fromUnit.x * ts;
      const sy = fromUnit.y * ts;
      const tx = (toTarget.col + 0.5) * ts;
      const ty = (toTarget.row + 0.5) * ts;
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([7, 5]);
      ctx.lineDashOffset = -this.animTime * 28;
      ctx.beginPath();
      ctx.moveTo(sx, sy);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);
      const ang = Math.atan2(ty - sy, tx - sx);
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(tx - Math.cos(ang - 0.45) * 11, ty - Math.sin(ang - 0.45) * 11);
      ctx.lineTo(tx - Math.cos(ang + 0.45) * 11, ty - Math.sin(ang + 0.45) * 11);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    };

    if (tut.step === 1) {
      const emptySpt = tut.sptTargets.find((t) => !t.filled);
      const straySpt = eng.allies.find((u) => {
        const isSpt = u.def.id === 'recruit_support' || u.def.baseClass === 'supply' || u.def.baseClass === 'radar';
        if (!isSpt || u.pendingOrder || (u.movePath && u.movePath.length > 0)) return false;
        return !tut.sptTargets.some((t) => t.col === u.col && t.row === u.row);
      });
      if (straySpt && emptySpt) drawMoveGuideArrow(straySpt, emptySpt, 'rgba(56, 189, 248, 0.92)');
    } else if (tut.step === 2) {
      const emptyGrd = tut.grdTargets.find((t) => !t.filled);
      const strayGrd = eng.allies.find((u) => {
        const isSpt = u.def.id === 'recruit_support' || u.def.baseClass === 'supply' || u.def.baseClass === 'radar';
        if (isSpt || u.pendingOrder || (u.movePath && u.movePath.length > 0)) return false;
        return !tut.grdTargets.some((t) => t.col === u.col && t.row === u.row);
      });
      if (strayGrd && emptyGrd) drawMoveGuideArrow(strayGrd, emptyGrd, 'rgba(250, 204, 21, 0.92)');
    }
  }

  drawTacticalOverlays(ctx, eng, ts, uiState) {
    // 本陣近接防御(CIWS)の迎撃射程リング
    const hqDefLv = (eng.hqUpgrades && eng.hqUpgrades.hqDefense) || 0;
    if (hqDefLv > 0 && eng.hqTiles.length > 0) {
      const hqR = (2.2 + hqDefLv * 0.35) * ts;
      const hqCenter = eng.hqTiles[0];
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.arc((hqCenter.col + 0.5) * ts, (hqCenter.row + 1.0) * ts, hqR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // レーダー車のスイープ波紋 & 補給課の範囲リング
    for (const ally of eng.allies) {
      const cx = ally.x * ts;
      const cy = ally.y * ts;
      const cmd = eng.commanders[ally.commanderId];
      const stats = eng.getUnitStats(ally.def, cmd, ally.col, ally.row, ally.upgrades, ally.fieldRank);

      const operational = eng.isEquipmentOperational(ally);
      const allyRank = eng.getCommanderRankInfo(ally.commanderId);
      // 中佐の指揮官オーラリング（淡いゴールド）
      if (allyRank.auraRadius > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(251, 191, 36, 0.32)';
        ctx.fillStyle = 'rgba(251, 191, 36, 0.04)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(cx, cy, allyRank.auraRadius * ts, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      if (ally.def.id === 'radar' || ally.def.baseClass === 'radar') {
        const rPx = stats.reconRadius * ts;
        ctx.save();
        if (operational) {
          ctx.strokeStyle = 'rgba(34, 197, 94, 0.25)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
          ctx.stroke();

          // 回転するレーダースイープ線
          const sweepAngle = (this.animTime * 1.4 + ally.id) % (Math.PI * 2);
          ctx.strokeStyle = 'rgba(34, 197, 94, 0.5)';
          ctx.beginPath();
          ctx.moveTo(cx, cy);
          ctx.lineTo(cx + Math.cos(sweepAngle) * rPx, cy + Math.sin(sweepAngle) * rPx);
          ctx.stroke();
        } else {
          // 移動中・展開中は停止リング表示
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.25)';
          ctx.setLineDash([4, 6]);
          ctx.beginPath();
          ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      } else if (ally.def.supplyRadius) {
        const rPx = stats.supplyRadius * ts;
        ctx.save();
        ctx.strokeStyle = operational ? 'rgba(250, 204, 21, 0.34)' : 'rgba(148, 163, 184, 0.25)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(cx, cy, rPx, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 自軍本陣(HQ)の常時近接補給・修理エリア（半径2.2マス）をうっすら表示
    if (eng.hqTiles && eng.hqTiles.length > 0) {
      const hqCenterY = eng.hqTiles.reduce((s, t) => s + t.row + 0.5, 0) / eng.hqTiles.length;
      const hqCenterX = eng.hqTiles[0].col + 0.5;
      ctx.save();
      ctx.strokeStyle = 'rgba(74, 222, 128, 0.24)';
      ctx.lineWidth = 1.2;
      ctx.setLineDash([5, 5]);
      ctx.beginPath();
      ctx.arc(hqCenterX * ts, hqCenterY * ts, 2.2 * ts, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 選択中敵ユニットの射程プレビュー＆選択リング
    if (uiState.selectedEnemyId) {
      const selE = eng.enemies.find((e) => e.id === uiState.selectedEnemyId && e.hp > 0 && e.detectionState !== 'HIDDEN');
      if (selE) {
        const cx = selE.x * ts;
        const cy = selE.y * ts;
        ctx.save();
        if (selE.def.range > 0) {
          ctx.fillStyle = 'rgba(239, 68, 68, 0.09)';
          ctx.strokeStyle = 'rgba(248, 113, 113, 0.65)';
          ctx.lineWidth = 1.6;
          ctx.setLineDash([6, 4]);
          ctx.beginPath();
          ctx.arc(cx, cy, selE.def.range * ts, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
        }
        ctx.setLineDash([]);
        ctx.strokeStyle = '#f87171';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 選択中ユニットの射程円＆偵察円
    if (uiState.selectedAllyId) {
      const sel = eng.allies.find((a) => a.id === uiState.selectedAllyId);
      if (sel) {
        const cmd = eng.commanders[sel.commanderId];
        const stats = eng.getUnitStats(sel.def, cmd, sel.col, sel.row, sel.upgrades, sel.fieldRank);
        const cx = sel.x * ts;
        const cy = sel.y * ts;

        ctx.save();
        // 最大射程（または効果範囲）
        ctx.fillStyle = 'rgba(56, 189, 248, 0.08)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.55)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(cx, cy, stats.rangeMax * ts, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 最小射程（自走砲など）
        if (stats.rangeMin > 0) {
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.5)';
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(cx, cy, stats.rangeMin * ts, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }
  }

  drawCommsAndPaths(ctx, eng, ts) {
    const hq = eng.hqTiles[0] || { col: 0, row: 4 };
    const hqX = (hq.col + 0.5) * ts;
    const hqY = (hq.row + 0.5) * ts;

    for (const ally of eng.allies) {
      // 通信送信中の演出（本陣→ユニットへのパルス通信線＋移動予定点線）
      if (ally.pendingOrder) {
        const ux = ally.x * ts;
        const uy = ally.y * ts;

        ctx.save();
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = 1.5;
        ctx.setLineDash([6, 6]);
        ctx.lineDashOffset = -this.animTime * 45;
        ctx.beginPath();
        ctx.moveTo(hqX, hqY);
        ctx.lineTo(ux, uy);
        ctx.stroke();

        // 移動予定経路（アンバー点線）
        ctx.strokeStyle = 'rgba(245, 158, 11, 0.75)';
        ctx.lineDashOffset = 0;
        ctx.beginPath();
        ctx.moveTo(ux, uy);
        ally.pendingOrder.path.forEach((pt) => {
          ctx.lineTo((pt.col + 0.5) * ts, (pt.row + 0.5) * ts);
        });
        ctx.stroke();
        ctx.restore();
      }

      // 実際に移動中の経路（グリーン実線）
      if (ally.movePath.length > 0) {
        ctx.save();
        ctx.strokeStyle = 'rgba(34, 197, 94, 0.7)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(ally.x * ts, ally.y * ts);
        ally.movePath.forEach((pt) => {
          ctx.lineTo((pt.col + 0.5) * ts, (pt.row + 0.5) * ts);
        });
        ctx.stroke();
        ctx.restore();
      }
    }

    // 空軍の通信送信中ターゲットマーカー
    for (const slot of eng.airSlots) {
      if (slot.state === 'TRANSMITTING' && slot.pendingTarget) {
        const tx = slot.pendingTarget.x * ts;
        const ty = slot.pendingTarget.y * ts;
        ctx.save();
        ctx.strokeStyle = '#f59e0b';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.arc(tx, ty, 24, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 10px Consolas, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`TX ${slot.commRemaining.toFixed(1)}s`, tx, ty - 28);
        ctx.restore();
      }
    }
  }

  drawAllies(ctx, eng, ts, uiState) {
    for (const ally of eng.allies) {
      const cx = ally.x * ts;
      const cy = ally.y * ts;
      const isSelected = uiState.selectedAllyId === ally.id;
      const cmd = eng.commanders[ally.commanderId];

      ctx.save();
      // 選択ハイライト
      if (isSelected) {
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 24, 0, Math.PI * 2);
        ctx.stroke();
      }
      // アクティブスキル発動中のオーラ演出
      if (ally.activeSkillTimer > 0) {
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, 20 + Math.sin(this.animTime * 10) * 3, 0, Math.PI * 2);
        ctx.stroke();
      }

      // NATO風タクティカルフレーム＋兵科別ベクターシルエット
      const scale = ts / 60;
      const w = Math.round(38 * scale);
      const h = Math.round(28 * scale);
      ctx.fillStyle = 'rgba(12, 36, 59, 0.92)';
      ctx.strokeStyle = isSelected ? '#7dd3fc' : '#38bdf8';
      ctx.lineWidth = isSelected ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.roundRect(cx - w / 2, cy - h / 2, w, h, 4);
      ctx.fill();
      ctx.stroke();

      // 兵科シルエットを上部中央に描画
      this.drawAllySilhouette(ctx, ally, cx, cy - Math.round(3 * scale), scale);

      // 正面方向（向き）インジケータ（側面・後方攻撃判定の可視化）
      const dirDist = Math.round(21 * scale);
      const fx = cx + Math.cos(ally.angle || 0) * dirDist;
      const fy = cy + Math.sin(ally.angle || 0) * dirDist;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(ally.angle || 0);
      ctx.fillStyle = '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(5, 0);
      ctx.lineTo(-3, -3.5);
      ctx.lineTo(-3, 3.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 兵科シンボルテキスト（フレーム下部へコンパクト配置）
      ctx.fillStyle = '#e0f2fe';
      ctx.font = `bold ${Math.max(7.5, Math.round(8.5 * scale))}px Consolas, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(ally.def.symbol, cx, cy + Math.round(11 * scale));

      // 指揮官レベルバッジ（右上）
      ctx.fillStyle = '#7e22ce';
      ctx.fillRect(cx + Math.round(6 * scale), cy - Math.round(19 * scale), 17, 10);
      ctx.fillStyle = '#f3e8ff';
      ctx.font = 'bold 8px Consolas, sans-serif';
      ctx.fillText(`L${cmd.level}`, cx + Math.round(6 * scale) + 8.5, cy - Math.round(19 * scale) + 8);

      // 現地増強ランクバッジ（左上）
      if (ally.fieldRank > 0) {
        ctx.fillStyle = '#fbbf24';
        ctx.font = 'bold 10px Consolas, sans-serif';
        ctx.textAlign = 'left';
        ctx.fillText('★'.repeat(ally.fieldRank), cx - w / 2 - 2, cy - h / 2 - 2);
        ctx.textAlign = 'center';
      }

      // HPバー（下側）
      const barW = Math.round(36 * scale);
      const hpRatio = Math.max(0, ally.hp / ally.maxHp);
      ctx.fillStyle = '#09101c';
      ctx.fillRect(cx - barW / 2, cy + h / 2 + 2, barW, 4);
      ctx.fillStyle = hpRatio > 0.5 ? '#22c55e' : (hpRatio > 0.25 ? '#f59e0b' : '#ef4444');
      ctx.fillRect(cx - barW / 2, cy + h / 2 + 2, barW * hpRatio, 4);

      // 弾薬バー（攻撃ユニットのみ）
      if (ally.maxAmmo > 0) {
        const ammoRatio = Math.max(0, ally.ammo / ally.maxAmmo);
        ctx.fillStyle = '#09101c';
        ctx.fillRect(cx - barW / 2, cy + h / 2 + 7, barW, 3);
        ctx.fillStyle = ammoRatio > 0.2 ? '#f59e0b' : '#ef4444';
        ctx.fillRect(cx - barW / 2, cy + h / 2 + 7, barW * ammoRatio, 3);
      }

      // 通信送信プログレスバー（頭上）
      if (ally.pendingOrder) {
        const ratio = 1 - ally.pendingOrder.commRemaining / ally.pendingOrder.commTotal;
        ctx.fillStyle = '#09101c';
        ctx.fillRect(cx - 20, cy - h / 2 - 14, 40, 6);
        ctx.fillStyle = '#38bdf8';
        ctx.fillRect(cx - 20, cy - h / 2 - 14, 40 * Math.max(0, Math.min(1, ratio)), 6);
        ctx.fillStyle = '#bae6fd';
        ctx.font = 'bold 9px Consolas, monospace';
        ctx.fillText(`TX ${ally.pendingOrder.commRemaining.toFixed(1)}s`, cx, cy - h / 2 - 17);
      } else if (ally.def.setupTime && !eng.isEquipmentOperational(ally)) {
        // レーダー車・補給課の移動中／展開中インジケータ
        if (ally.movePath.length > 0) {
          ctx.fillStyle = '#fbbf24';
          ctx.font = 'bold 9px Consolas, Meiryo, sans-serif';
          ctx.fillText('撤収移動中', cx, cy - h / 2 - 8);
        } else if (ally.setupRemaining > 0) {
          const ratio = 1 - ally.setupRemaining / (ally.setupTotal || ally.def.setupTime);
          ctx.fillStyle = '#09101c';
          ctx.fillRect(cx - 20, cy - h / 2 - 14, 40, 6);
          ctx.fillStyle = '#f59e0b';
          ctx.fillRect(cx - 20, cy - h / 2 - 14, 40 * Math.max(0, Math.min(1, ratio)), 6);
          ctx.fillStyle = '#fde68a';
          ctx.font = 'bold 9px Consolas, Meiryo, sans-serif';
          ctx.fillText(`展開 ${ally.setupRemaining.toFixed(1)}s`, cx, cy - h / 2 - 17);
        }
      }

      ctx.restore();
    }
  }

  // 味方陸軍の兵科別ベクターシルエット描画
  drawAllySilhouette(ctx, ally, cx, cy, scale) {
    const id = ally.def.id;
    const base = ally.def.baseClass || id;
    const s = scale;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#7dd3fc';
    ctx.strokeStyle = '#bae6fd';
    ctx.lineWidth = 1.2;

    if (ally.def.category === 'infantry') {
      // 歩兵分隊（3人ヘルメット＋肩シルエット）
      [-6.5, 0, 6.5].forEach((ox, i) => {
        const oy = i === 1 ? -1.5 : 0.5;
        ctx.beginPath();
        ctx.arc(ox * s, (oy - 3.2) * s, 2.2 * s, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.roundRect((ox - 2.3) * s, (oy - 0.5) * s, 4.6 * s, 4.2 * s, 1.5);
        ctx.fill();
      });
    } else if (base === 'tank' || id === 'type61_tank' || id === 'mbt_mk2' || id === 'type16_mcv') {
      // 主力戦車／機動戦闘車（履帯車体＋旋回砲塔＋砲身）
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-9 * s, -4.5 * s, 18 * s, 9 * s);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(-10 * s, -5.5 * s, 20 * s, 2 * s);
      ctx.fillRect(-10 * s, 3.5 * s, 20 * s, 2 * s);
      ctx.rotate(ally.angle || 0);
      ctx.fillStyle = '#bae6fd';
      ctx.beginPath();
      ctx.roundRect(-4.5 * s, -3.2 * s, 8.5 * s, 6.4 * s, 2);
      ctx.fill();
      ctx.fillRect(3.5 * s, -1 * s, 9.5 * s, 2 * s);
    } else if (base === 'artillery' || id === 'fh70_howitzer' || id === 'mlrs') {
      // 自走砲／MLRS（車体＋長砲身 or ロケットポッド）
      ctx.fillStyle = '#fbbf24';
      ctx.fillRect(-8.5 * s, -3.5 * s, 15 * s, 7.5 * s);
      ctx.strokeStyle = '#fef08a';
      ctx.lineWidth = id === 'mlrs' ? 3 * s : 2 * s;
      ctx.beginPath();
      ctx.moveTo(-2 * s, -1 * s);
      ctx.lineTo(10.5 * s, -5.5 * s);
      ctx.stroke();
    } else if (base === 'aa_vehicle' || id === 'sam_system') {
      // 対空自走砲／SAM（車体＋仰角連装砲/ミサイル＋レーダー）
      ctx.fillStyle = '#38bdf8';
      ctx.fillRect(-8 * s, -2 * s, 16 * s, 6 * s);
      ctx.strokeStyle = '#e0f2fe';
      ctx.lineWidth = 1.6 * s;
      ctx.beginPath();
      ctx.moveTo(-1 * s, -2 * s);
      ctx.lineTo(7 * s, -7.5 * s);
      ctx.moveTo(2 * s, -2 * s);
      ctx.lineTo(10 * s, -6.5 * s);
      ctx.stroke();
    } else if (base === 'radar' || id === 'c4isr_hq_veh') {
      // レーダー車／C4ISR（車体＋回転パラボラ）
      ctx.fillStyle = '#4ade80';
      ctx.fillRect(-7.5 * s, -1 * s, 15 * s, 5.5 * s);
      ctx.strokeStyle = '#bbf7d0';
      ctx.lineWidth = 1.8 * s;
      ctx.beginPath();
      ctx.arc(0, -4.5 * s, 4.5 * s, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, -1 * s);
      ctx.lineTo(0, -5 * s);
      ctx.stroke();
    } else if (base === 'supply' || id === 'type90_arv' || id === 'integrated_logi' || id === 'recruit_support') {
      // 補給・整備車両（車体＋十字マーク）
      ctx.fillStyle = '#facc15';
      ctx.fillRect(-8 * s, -3.5 * s, 16 * s, 7.5 * s);
      ctx.fillStyle = '#0c243b';
      ctx.fillRect(-1.4 * s, -2.5 * s, 2.8 * s, 5.5 * s);
      ctx.fillRect(-3.2 * s, -0.8 * s, 6.4 * s, 2.2 * s);
    } else {
      // IFV／装甲偵察車
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(-9 * s, 4 * s);
      ctx.lineTo(-7 * s, -3.5 * s);
      ctx.lineTo(7 * s, -3.5 * s);
      ctx.lineTo(9.5 * s, 1 * s);
      ctx.lineTo(8 * s, 4 * s);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(2 * s, -5 * s, 8 * s, 1.8 * s);
    }
    ctx.restore();
  }

  // 同盟国NPC友軍ユニット（エメラルドグリーン枠＋同盟軍バッジ＋HPバー）
  drawNpcAllies(ctx, eng, ts) {
    if (!eng.npcAllies || eng.npcAllies.length === 0) return;
    for (const npc of eng.npcAllies) {
      if (npc.hp <= 0) continue;
      const cx = npc.x * ts;
      const cy = npc.y * ts;
      const r = ts * 0.36;

      ctx.save();
      ctx.fillStyle = '#064e3b';
      ctx.strokeStyle = '#10b981';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.roundRect(cx - r, cy - r, r * 2, r * 2, 6);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#a7f3d0';
      ctx.font = 'bold 9.5px Consolas, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(npc.symbol || 'ALLY', cx, cy + 3);

      ctx.fillStyle = '#34d399';
      ctx.font = 'bold 8px Meiryo, sans-serif';
      ctx.fillText('同盟軍', cx, cy - r - 8);

      const bw = ts * 0.72;
      const bh = 4;
      const bx = cx - bw / 2;
      const by = cy - r - 6;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(bx, by, bw, bh);
      const ratio = Math.max(0, Math.min(1, npc.hp / npc.maxHp));
      ctx.fillStyle = ratio > 0.45 ? '#10b981' : '#f59e0b';
      ctx.fillRect(bx, by, bw * ratio, bh);
      ctx.restore();
    }
  }

  drawRescueTargets(ctx, eng, ts) {
    if (!eng.rescueTargets || eng.rescueTargets.length === 0) return;
    for (const rt of eng.rescueTargets) {
      if (rt.status !== 'WAITING' && rt.status !== 'ESCORTING') continue;
      const cx = rt.x * ts;
      const cy = rt.y * ts;
      const isEscort = rt.status === 'ESCORTING';
      const pulse = 0.55 + Math.sin(this.animTime * 5) * 0.3;

      ctx.save();
      if (!isEscort) {
        // 救出確保範囲（周囲1.85マス）
        ctx.strokeStyle = `rgba(34, 197, 94, ${(pulse * 0.65).toFixed(2)})`;
        ctx.lineWidth = 1.5;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(cx, cy, 1.85 * ts, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      } else if (rt.path && rt.path.length > 0) {
        // 本陣への脱出ルートをシアン点線で表示
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.7)';
        ctx.lineWidth = 2;
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        rt.path.forEach((pt) => ctx.lineTo((pt.col + 0.5) * ts, (pt.row + 0.5) * ts));
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 救出対象マーカー
      ctx.fillStyle = isEscort ? '#0c4a6e' : '#064e3b';
      ctx.strokeStyle = isEscort ? '#38bdf8' : '#4ade80';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#f0fdf4';
      ctx.font = 'bold 9px Consolas, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(rt.symbol, cx, cy + 3);

      // HPバー
      const hpRatio = Math.max(0, rt.hp / rt.maxHp);
      ctx.fillStyle = '#09101c';
      ctx.fillRect(cx - 16, cy + 17, 32, 4);
      ctx.fillStyle = isEscort ? '#38bdf8' : '#4ade80';
      ctx.fillRect(cx - 16, cy + 17, 32 * hpRatio, 4);

      if (isEscort) {
        ctx.fillStyle = '#7dd3fc';
        ctx.font = 'bold 9px Consolas, Meiryo, sans-serif';
        ctx.fillText('護衛脱出中', cx, cy - 19);
      } else if (rt.progress > 0) {
        const pct = Math.min(1, rt.progress / rt.requiredTime);
        ctx.fillStyle = '#09101c';
        ctx.fillRect(cx - 20, cy - 26, 40, 6);
        ctx.fillStyle = '#22c55e';
        ctx.fillRect(cx - 20, cy - 26, 40 * pct, 6);
        ctx.fillStyle = '#bbf7d0';
        ctx.font = 'bold 9px Consolas, Meiryo, sans-serif';
        ctx.fillText(`合流中 ${Math.round(pct * 100)}%`, cx, cy - 29);
      } else {
        ctx.fillStyle = '#86efac';
        ctx.font = 'bold 9px Consolas, Meiryo, sans-serif';
        ctx.fillText('SOS 救出', cx, cy - 19);
      }
      ctx.restore();
    }
  }

  drawEnemies(ctx, eng, ts) {
    for (const enemy of eng.enemies) {
      const cx = enemy.x * ts;
      const cy = enemy.y * ts;

      // 偵察レベル不足で未捕捉
      if (enemy.detectionState === 'HIDDEN') {
        // ギリギリ気配がある帯(22〜34)なら薄い不確定シグナルのみ表示
        if (enemy.effectiveRecon >= 22) {
          ctx.save();
          ctx.strokeStyle = 'rgba(239, 68, 68, 0.35)';
          ctx.beginPath();
          ctx.arc(cx, cy, 10 + Math.sin(this.animTime * 6) * 2, 0, Math.PI * 2);
          ctx.stroke();
          ctx.fillStyle = 'rgba(248, 113, 113, 0.55)';
          ctx.font = 'bold 11px Consolas, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('?', cx, cy + 4);
          ctx.restore();
        }
        continue;
      }

      ctx.save();
      const isPartial = enemy.detectionState === 'PARTIAL';
      ctx.globalAlpha = isPartial ? 0.58 : 1.0;

      // 敵ジャマー車の妨害リング＆敵防空車の防空リング
      if (enemy.def.jamRadius) {
        const pulse = 0.25 + Math.sin(this.animTime * 4) * 0.12;
        ctx.strokeStyle = `rgba(168, 85, 247, ${pulse.toFixed(2)})`;
        ctx.fillStyle = 'rgba(168, 85, 247, 0.05)';
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(cx, cy, enemy.def.jamRadius * ts, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.setLineDash([]);
      }
      if (enemy.def.antiAirRadius) {
        ctx.strokeStyle = 'rgba(14, 165, 233, 0.28)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(cx, cy, enemy.def.antiAirRadius * ts, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // 敵ユニット形状（超兵器BOSS / 固定破壊目標 / 通常敵）
      const size = enemy.typeId === 'enemy_tank' ? 18 : 14;
      ctx.fillStyle = enemy.def.color;
      ctx.strokeStyle = '#fef2f2';
      ctx.lineWidth = 1.6;

      if (enemy.def.isBoss) {
        // 鋼鉄の咆哮風：超巨大多砲塔陸上戦艦「アイアン・リヴァイアサン」（試作型／Mk.II描き分け）
        const isMk2 = enemy.typeId === 'enemy_superweapon_mk2';
        const bw = isMk2 ? 64 : 58;
        const bh = isMk2 ? 42 : 38;
        const glow = 0.6 + Math.sin(this.animTime * 7) * 0.35;

        // 巨大船体の落ち影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.45)';
        ctx.fillRect(cx - bw / 2 + 4, cy - bh / 2 + 6, bw, bh);

        // Mk.II 専用：青白い電子戦オーラリング
        if (isMk2) {
          ctx.strokeStyle = `rgba(56, 189, 248, ${(glow * 0.55).toFixed(2)})`;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, bw * 0.68, 0, Math.PI * 2);
          ctx.stroke();
        }

        // 双胴の超大型履帯（キャタピラ＋転輪ディテール）
        ctx.fillStyle = '#18181b';
        ctx.fillRect(cx - bw / 2 - 3, cy - bh / 2 - 5, bw + 6, 8);
        ctx.fillRect(cx - bw / 2 - 3, cy + bh / 2 - 3, bw + 6, 8);
        ctx.fillStyle = '#52525b';
        for (let wx = -bw / 2; wx <= bw / 2 - 6; wx += 9) {
          ctx.fillRect(cx + wx, cy - bh / 2 - 3, 5, 4);
          ctx.fillRect(cx + wx, cy + bh / 2 - 1, 5, 4);
        }

        // 傾斜装甲の多面体メイン船体
        ctx.fillStyle = isMk2 ? '#1e1b2e' : '#450a0a';
        ctx.strokeStyle = isMk2 ? '#38bdf8' : '#fbbf24';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.moveTo(cx - bw / 2 - 5, cy - bh * 0.32);
        ctx.lineTo(cx - bw * 0.25, cy - bh / 2);
        ctx.lineTo(cx + bw / 2, cy - bh / 2);
        ctx.lineTo(cx + bw / 2 + 4, cy - bh * 0.3);
        ctx.lineTo(cx + bw / 2 + 4, cy + bh * 0.3);
        ctx.lineTo(cx + bw / 2, cy + bh / 2);
        ctx.lineTo(cx - bw * 0.25, cy + bh / 2);
        ctx.lineTo(cx - bw / 2 - 5, cy + bh * 0.32);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 甲板の装甲パネル線＆後部排熱ダクト
        ctx.strokeStyle = isMk2 ? 'rgba(56, 189, 248, 0.35)' : 'rgba(251, 191, 36, 0.3)';
        ctx.lineWidth = 1;
        ctx.strokeRect(cx - bw * 0.32, cy - bh * 0.36, bw * 0.64, bh * 0.72);
        ctx.fillStyle = isMk2 ? `rgba(56, 189, 248, ${glow.toFixed(2)})` : `rgba(249, 115, 22, ${glow.toFixed(2)})`;
        ctx.fillRect(cx + bw / 2 - 2, cy - 8, 5, 5);
        ctx.fillRect(cx + bw / 2 - 2, cy + 3, 5, 5);

        // 前部・後部の大型多砲塔（3連装主砲身＋砲塔基部）
        const turretColor = isMk2 ? '#312e81' : '#7f1d1d';
        const barrelColor = isMk2 ? '#93c5fd' : '#fca5a5';
        ctx.fillStyle = turretColor;
        ctx.strokeStyle = isMk2 ? '#7dd3fc' : '#fde047';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(cx - 16, cy - 11, 20, 22, 4);
        ctx.fill();
        ctx.stroke();
        // 3連装主砲身（左向き）
        ctx.fillStyle = barrelColor;
        ctx.fillRect(cx - bw / 2 - 16, cy - 7, 24, 3);
        ctx.fillRect(cx - bw / 2 - 18, cy - 1.5, 26, 3);
        ctx.fillRect(cx - bw / 2 - 16, cy + 4, 24, 3);
        // 副砲塔（後部）
        ctx.fillStyle = turretColor;
        ctx.beginPath();
        ctx.arc(cx + 12, cy, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // 脈動するコアリアクター
        ctx.fillStyle = isMk2 ? `rgba(56, 189, 248, ${glow.toFixed(2)})` : `rgba(239, 68, 68, ${glow.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx + 12, cy, 4.5, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = isMk2 ? '#7dd3fc' : '#fef08a';
        ctx.font = 'bold 9px Consolas, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(isMk2 ? 'LEVIATHAN Mk.II' : 'LEVIATHAN', cx, cy - bh / 2 - 8);

        // ボス足元HPバー
        const bHp = Math.max(0, enemy.hp / enemy.maxHp);
        ctx.fillStyle = '#09101c';
        ctx.fillRect(cx - 32, cy + bh / 2 + 7, 64, 6);
        ctx.fillStyle = isMk2 ? '#38bdf8' : '#ef4444';
        ctx.fillRect(cx - 32, cy + bh / 2 + 7, 64 * bHp, 6);
        ctx.restore();
        continue;
      } else if (enemy.def.isObjective) {
        // 敵重要施設（バンカー＋ターゲットレティクル）
        const os = 20;
        ctx.fillStyle = '#7f1d1d';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2;
        ctx.fillRect(cx - os, cy - os, os * 2, os * 2);
        ctx.strokeRect(cx - os, cy - os, os * 2, os * 2);

        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 9px Consolas, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(enemy.def.symbol, cx, cy + 3);
        ctx.fillStyle = '#fca5a5';
        ctx.font = 'bold 8px Consolas, sans-serif';
        ctx.fillText('TARGET', cx, cy - os - 4);

        const oHp = Math.max(0, enemy.hp / enemy.maxHp);
        ctx.fillStyle = '#09101c';
        ctx.fillRect(cx - 20, cy + os + 3, 40, 5);
        ctx.fillStyle = '#f59e0b';
        ctx.fillRect(cx - 20, cy + os + 3, 40 * oHp, 5);
        ctx.restore();
        continue;
      } else if (enemy.def.domain === 'air') {
        // 敵攻撃ヘリ（ガンシップ胴体＋高速回転ローター）
        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = enemy.def.color;
        ctx.strokeStyle = '#fef2f2';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.ellipse(0, 0, size * 0.9, size * 0.45, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        // テールブーム
        ctx.beginPath();
        ctx.moveTo(size * 0.7, 0);
        ctx.lineTo(size * 1.35, -3);
        ctx.lineTo(size * 1.35, 3);
        ctx.closePath();
        ctx.fill();
        // 回転メインローター
        ctx.rotate(this.animTime * 18 + enemy.id);
        ctx.strokeStyle = 'rgba(254, 226, 226, 0.85)';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.moveTo(-size * 1.15, 0);
        ctx.lineTo(size * 1.15, 0);
        ctx.moveTo(0, -size * 1.15);
        ctx.lineTo(0, size * 1.15);
        ctx.stroke();
        ctx.restore();
      } else {
        // 敵陸軍の兵科別ベクターシルエット（戦車・歩兵・自走砲・ジャマー/SAM・IFV）
        ctx.save();
        ctx.translate(cx, cy);
        ctx.fillStyle = enemy.def.color;
        ctx.strokeStyle = '#fef2f2';
        ctx.lineWidth = 1.5;

        if (enemy.def.isDecoy) {
          ctx.setLineDash([4, 3]);
          ctx.beginPath();
          ctx.arc(0, 0, size * 0.9, 0, Math.PI * 2);
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (enemy.typeId === 'enemy_tank' || enemy.typeId === 'enemy_old_tank') {
          ctx.beginPath();
          ctx.roundRect(-size * 0.95, -size * 0.65, size * 1.9, size * 1.3, 3);
          ctx.fill();
          ctx.stroke();
          const tankAng = enemy.angle !== undefined ? enemy.angle : Math.PI;
          ctx.rotate(tankAng);
          ctx.fillStyle = '#fecaca';
          ctx.beginPath();
          ctx.arc(0, 0, size * 0.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillRect(size * 0.2, -1.6, size * 0.95, 3.2);
        } else if (enemy.typeId === 'enemy_infantry' || enemy.typeId === 'enemy_militia' || enemy.typeId === 'enemy_stealth') {
          if (enemy.typeId === 'enemy_stealth') ctx.setLineDash([3, 2]);
          ctx.beginPath();
          ctx.moveTo(0, -size * 0.9);
          ctx.lineTo(size * 0.95, size * 0.75);
          ctx.lineTo(-size * 0.95, size * 0.75);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (enemy.typeId === 'enemy_spg') {
          ctx.fillRect(-size * 0.9, -size * 0.6, size * 1.8, size * 1.2);
          ctx.strokeRect(-size * 0.9, -size * 0.6, size * 1.8, size * 1.2);
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 2.4;
          ctx.beginPath();
          ctx.moveTo(2, 0);
          ctx.lineTo(-size * 1.25, -size * 0.55);
          ctx.stroke();
        } else {
          // IFV・テクニカル・ジャマー・SAM（六角装甲シルエット）
          ctx.beginPath();
          ctx.moveTo(-size, 0);
          ctx.lineTo(-size * 0.55, -size * 0.75);
          ctx.lineTo(size * 0.65, -size * 0.75);
          ctx.lineTo(size, 0);
          ctx.lineTo(size * 0.65, size * 0.75);
          ctx.lineTo(-size * 0.55, size * 0.75);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
        ctx.restore();

        // 敵陸軍の正面方向（向き）矢印（側面・後方回り込みの目安）
        const faceAng = enemy.angle !== undefined ? enemy.angle : Math.PI;
        const ex = cx + Math.cos(faceAng) * (size + 6);
        const ey = cy + Math.sin(faceAng) * (size + 6);
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(faceAng);
        ctx.fillStyle = '#fca5a5';
        ctx.beginPath();
        ctx.moveTo(4.5, 0);
        ctx.lineTo(-2.5, -3);
        ctx.lineTo(-2.5, 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      // 敵シンボルラベル（シルエット本体と重ねず下部ダークピルへ分離表示）
      const symText = isPartial ? '?' : enemy.def.symbol.replace('E-', '');
      ctx.font = 'bold 8px Consolas, sans-serif';
      const tw = Math.max(18, ctx.measureText(symText).width + 6);
      const pillY = cy + size + 1;
      ctx.fillStyle = 'rgba(9, 16, 28, 0.85)';
      ctx.fillRect(cx - tw / 2, pillY, tw, 10);
      ctx.fillStyle = isPartial ? '#fde047' : '#f8fafc';
      ctx.textAlign = 'center';
      ctx.fillText(symText, cx, pillY + 8);

      // HPバー（ラベルの下にすっきり配置）
      const hpRatio = Math.max(0, enemy.hp / enemy.maxHp);
      ctx.fillStyle = '#09101c';
      ctx.fillRect(cx - 16, pillY + 11, 32, 4);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(cx - 16, pillY + 11, 32 * hpRatio, 4);

      ctx.restore();
    }
  }

  drawAircraft(ctx, eng, ts) {
    for (const plane of eng.activeAircraft) {
      const cx = plane.x * ts;
      const cy = plane.y * ts;

      // 偵察機・UAV・爆撃機・戦闘機の効果範囲表示
      if (plane.phase === 'ACTION') {
        ctx.save();
        ctx.strokeStyle = plane.def.targetType === 'recon'
          ? 'rgba(56, 189, 248, 0.5)'
          : 'rgba(245, 158, 11, 0.45)';
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        ctx.arc(plane.targetX * ts, plane.targetY * ts, plane.def.effectRadius * ts, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 機体と影の描画
      ctx.save();
      ctx.translate(cx + 8, cy + 12);
      ctx.rotate(plane.angle);
      ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-12, -12);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-12, 12);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(plane.angle);
      ctx.fillStyle = plane.def.targetType === 'recon' ? '#38bdf8' : '#fbbf24';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-12, -14);
      ctx.lineTo(-6, 0);
      ctx.lineTo(-12, 14);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }
  }

  drawProjectiles(ctx, eng, ts) {
    for (const p of eng.projectiles) {
      ctx.save();
      if (p.isArtillery && p.startX !== undefined) {
        // 自走砲・MLRSの放物線弾道（弧を描く高さ＋影＋着弾予定円）
        const totalD = Math.max(0.1, Math.hypot(p.tx - p.startX, p.ty - p.startY));
        const currD = Math.hypot(p.x - p.startX, p.y - p.startY);
        const progress = Math.max(0, Math.min(1, currD / totalD));
        const arcY = Math.sin(progress * Math.PI) * 34;

        // 着弾予定マーカー
        ctx.strokeStyle = p.fromTeam === 'ally' ? 'rgba(245, 158, 11, 0.35)' : 'rgba(239, 68, 68, 0.45)';
        ctx.setLineDash([3, 3]);
        ctx.beginPath();
        ctx.arc(p.tx * ts, p.ty * ts, (p.splashRadius || 0.8) * ts * 0.5, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        // 地面の影
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.beginPath();
        ctx.arc(p.x * ts, p.y * ts, 3.5, 0, Math.PI * 2);
        ctx.fill();

        // 高く飛ぶ砲弾本体＋炎の軌跡テール
        const prevProg = Math.max(0, progress - 0.08);
        const prevX = (p.startX + (p.tx - p.startX) * prevProg) * ts;
        const prevY = (p.startY + (p.ty - p.startY) * prevProg) * ts - Math.sin(prevProg * Math.PI) * 34;
        ctx.strokeStyle = 'rgba(251, 146, 60, 0.55)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(prevX, prevY);
        ctx.lineTo(p.x * ts, p.y * ts - arcY);
        ctx.stroke();

        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x * ts, p.y * ts - arcY, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        // 曳光弾（トレーサー）ライン描画：進行方向へ尾を引く発光軌跡
        const ang = Math.atan2(p.ty - p.y, p.tx - p.x);
        const isHeavy = Boolean(p.splashRadius) || p.speed <= 12;
        const tailLen = isHeavy ? 18 : 13;
        const px = p.x * ts;
        const py = p.y * ts;
        const txTail = px - Math.cos(ang) * tailLen;
        const tyTail = py - Math.sin(ang) * tailLen;

        const grad = ctx.createLinearGradient(txTail, tyTail, px, py);
        grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
        grad.addColorStop(0.55, p.color || '#fde047');
        grad.addColorStop(1, '#ffffff');

        ctx.strokeStyle = grad;
        ctx.lineWidth = isHeavy ? 3.2 : 2.1;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(txTail, tyTail);
        ctx.lineTo(px, py);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(px, py, isHeavy ? 2.2 : 1.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawEffects(ctx, eng, ts) {
    for (const fx of eng.effects) {
      const alpha = Math.max(0, fx.life / fx.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      if (fx.type === 'muzzle') {
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.arc(fx.x * ts, fx.y * ts, 6 * alpha + 2, 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.type === 'explosion') {
        const expand = 1 - alpha * 0.5;
        const r = fx.radius * ts * expand * 0.65;
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.arc(fx.x * ts, fx.y * ts, r, 0, Math.PI * 2);
        ctx.fill();
        // 内側の白熱コアフラッシュ
        ctx.fillStyle = '#fef9c3';
        ctx.beginPath();
        ctx.arc(fx.x * ts, fx.y * ts, r * 0.45 * alpha, 0, Math.PI * 2);
        ctx.fill();
        // 外側衝撃波リング
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(fx.x * ts, fx.y * ts, r * 1.15, 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.type === 'spark') {
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(fx.x * ts, fx.y * ts);
        ctx.lineTo((fx.x - fx.vx * 0.045) * ts, (fx.y - fx.vy * 0.045) * ts);
        ctx.stroke();
      } else if (fx.type === 'smoke') {
        ctx.globalAlpha = alpha * 0.35;
        ctx.fillStyle = '#1e293b';
        ctx.beginPath();
        ctx.arc(fx.x * ts, fx.y * ts, fx.radius * ts, 0, Math.PI * 2);
        ctx.fill();
      } else if (fx.type === 'skill_ring') {
        const prog = 1 - alpha;
        const r = (0.3 + prog * fx.radius) * ts;
        ctx.strokeStyle = fx.color;
        ctx.lineWidth = 3 * alpha + 1;
        ctx.beginPath();
        ctx.arc(fx.x * ts, fx.y * ts, r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = '#fef08a';
        ctx.lineWidth = 1.5 * alpha;
        ctx.beginPath();
        ctx.arc(fx.x * ts, fx.y * ts, r * 0.72, 0, Math.PI * 2);
        ctx.stroke();
      } else if (fx.type === 'text') {
        ctx.fillStyle = fx.color;
        ctx.font = 'bold 12px Consolas, Meiryo, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(fx.text, fx.x * ts, fx.y * ts);
      }
      ctx.restore();
    }
  }

  drawCursorPreview(ctx, eng, ts, uiState) {
    if (!uiState.hoverTile) return;
    const { col, row } = uiState.hoverTile;
    const x = col * ts;
    const y = row * ts;
    const cx = x + ts / 2;
    const cy = y + ts / 2;

    ctx.save();
    if (uiState.mode === 'DEPLOY' && uiState.selectedRosterIndex !== null) {
      const entry = eng.armyRoster[uiState.selectedRosterIndex];
      const check = eng.canDeployArmy(entry.unitId, col, row, entry);
      const unitDef = window.TacticalGame.ARMY_UNITS[entry.unitId];

      ctx.fillStyle = check.ok ? 'rgba(34, 197, 94, 0.28)' : 'rgba(239, 68, 68, 0.32)';
      ctx.fillRect(x, y, ts, ts);
      ctx.strokeStyle = check.ok ? '#22c55e' : '#ef4444';
      ctx.lineWidth = 2;
      ctx.strokeRect(x + 1, y + 1, ts - 2, ts - 2);

      if (check.ok) {
        const cmd = eng.commanders[entry.commanderId];
        const stats = eng.getUnitStats(unitDef, cmd, col, row, entry.upgrades);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.5)';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(cx, cy, stats.rangeMax * ts, 0, Math.PI * 2);
        ctx.stroke();
      }
    } else if (uiState.mode === 'AIR_TARGET' && uiState.selectedAirSlot !== null) {
      const slot = eng.airSlots[uiState.selectedAirSlot];
      const def = window.TacticalGame.AIR_UNITS[slot.unitId];
      ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.strokeStyle = '#f59e0b';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, def.effectRadius * ts, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // 照準クロスヘア
      ctx.beginPath();
      ctx.moveTo(cx - 14, cy);
      ctx.lineTo(cx + 14, cy);
      ctx.moveTo(cx, cy - 14);
      ctx.lineTo(cx, cy + 14);
      ctx.stroke();
    } else if (uiState.mode === 'MOVE_ORDER') {
      ctx.fillStyle = 'rgba(34, 197, 94, 0.22)';
      ctx.strokeStyle = '#22c55e';
      ctx.lineWidth = 2;
      ctx.fillRect(x, y, ts, ts);
      ctx.strokeRect(x + 1, y + 1, ts - 2, ts - 2);
    } else {
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x + 1, y + 1, ts - 2, ts - 2);
    }
    ctx.restore();
  }
};
