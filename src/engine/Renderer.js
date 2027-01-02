// HTML5 Canvas 戦術マップ中核レンダラー（HiDPI対応・メイン描画ループ・弾道・爆発エフェクト）
// ※地形/霧/範囲は TerrainRenderer.js、部隊/航空機造形は UnitRenderer.js へ責務分割
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.Renderer = class Renderer {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.engine = engine;
    this.animTime = 0;
    this.reduceMotion = typeof window !== 'undefined' && window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // ステージのグリッドサイズに合わせてHiDPI（Retina）解像度でCanvasを初期化
    this.logicalWidth = engine.cols * engine.tileSize;
    this.logicalHeight = engine.rows * engine.tileSize;
    const hi = window.TacticalGame.Utils.setupHiDPICanvas(canvas, this.logicalWidth, this.logicalHeight);
    this.ctx = hi ? hi.ctx : canvas.getContext('2d');
    this.dpr = hi ? hi.dpr : 1;
    this.terrainCache = null;
    this.terrainCacheKey = '';
    // V2.0 Phase 2 カメラ（全体俯瞰 1.0x ↔ 戦術ズーム 1.35x〜1.6x ＆ パン）
    this.camera = { zoom: 1.0, panX: 0, panY: 0 };
  }

  clampCamera() {
    const lw = this.logicalWidth || (this.engine.cols * this.engine.tileSize);
    const lh = this.logicalHeight || (this.engine.rows * this.engine.tileSize);
    const z = Math.max(1.0, Math.min(1.6, this.camera.zoom || 1.0));
    this.camera.zoom = z;
    if (z <= 1.001) {
      this.camera.panX = 0;
      this.camera.panY = 0;
      return;
    }
    const maxPanX = Math.max(0, lw - lw / z);
    const maxPanY = Math.max(0, lh - lh / z);
    this.camera.panX = Math.max(0, Math.min(maxPanX, this.camera.panX));
    this.camera.panY = Math.max(0, Math.min(maxPanY, this.camera.panY));
  }

  setZoom(nextZoom) {
    const lw = this.logicalWidth || (this.engine.cols * this.engine.tileSize);
    const lh = this.logicalHeight || (this.engine.rows * this.engine.tileSize);
    const oldZ = this.camera.zoom || 1.0;
    const newZ = Math.max(1.0, Math.min(1.6, nextZoom));
    if (newZ <= 1.001) {
      this.camera.zoom = 1.0;
      this.camera.panX = 0;
      this.camera.panY = 0;
      return this.camera.zoom;
    }
    // 画面中央を維持するようにパン位置を再計算
    const centerX = this.camera.panX + (lw / oldZ) / 2;
    const centerY = this.camera.panY + (lh / oldZ) / 2;
    this.camera.zoom = newZ;
    this.camera.panX = centerX - (lw / newZ) / 2;
    this.camera.panY = centerY - (lh / newZ) / 2;
    this.clampCamera();
    return this.camera.zoom;
  }

  panBy(dx, dy) {
    if (this.camera.zoom <= 1.001) return;
    this.camera.panX += dx;
    this.camera.panY += dy;
    this.clampCamera();
  }

  // スクリーン空間の論理座標（0〜lw, 0〜lh）をカメラ逆変換してワールド論理座標へ変換
  screenToWorldLogical(lx, ly) {
    const z = this.camera.zoom || 1.0;
    return {
      x: lx / z + this.camera.panX,
      y: ly / z + this.camera.panY,
    };
  }

  render(uiState, dt) {
    this.animTime += dt;
    const eng = this.engine;
    const ts = eng.tileSize;
    const lw = eng.cols * ts;
    const lh = eng.rows * ts;
    this.logicalWidth = lw;
    this.logicalHeight = lh;
    const hi = window.TacticalGame.Utils.setupHiDPICanvas(this.canvas, lw, lh);
    const ctx = hi ? hi.ctx : this.ctx;
    this.ctx = ctx;
    this.dpr = hi ? hi.dpr : 1;

    ctx.clearRect(0, 0, lw, lh);

    // 画面シェイク＆カメラズーム/パン適用（prefers-reduced-motion・ポーズ中・終了時はシェイク無効化）
    const shakeAmt = (!this.reduceMotion && !eng.paused && !eng.gameOver && eng.screenShake > 0.1) ? eng.screenShake : 0;
    this.clampCamera();
    ctx.save();
    if (this.camera.zoom > 1.001) {
      ctx.scale(this.camera.zoom, this.camera.zoom);
      ctx.translate(-this.camera.panX, -this.camera.panY);
    }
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

    // 1.5 展開制限エリア（deployZones矩形リスト または deployMaxCol 左端固定）
    if (eng.stage.deployZones && Array.isArray(eng.stage.deployZones) && eng.stage.deployZones.length > 0) {
      ctx.save();
      eng.stage.deployZones.forEach((z) => {
        const zx = z.minCol * ts;
        const zy = z.minRow * ts;
        const zw = (z.maxCol - z.minCol + 1) * ts;
        const zh = (z.maxRow - z.minRow + 1) * ts;
        ctx.fillStyle = 'rgba(56, 189, 248, 0.06)';
        ctx.fillRect(zx, zy, zw, zh);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
        ctx.lineWidth = 2;
        ctx.setLineDash([8, 6]);
        ctx.strokeRect(zx + 1, zy + 1, zw - 2, zh - 2);
      });
      ctx.setLineDash([]);
      ctx.restore();
    } else if (eng.stage.deployMaxCol !== null && eng.stage.deployMaxCol !== undefined) {
      const zoneW = (eng.stage.deployMaxCol + 1) * ts;
      ctx.save();
      ctx.fillStyle = 'rgba(56, 189, 248, 0.05)';
      ctx.fillRect(0, 0, zoneW, lh);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.75)';
      ctx.lineWidth = 2;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.moveTo(zoneW, 0);
      ctx.lineTo(zoneW, lh);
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
      ctx.fillRect(0, 0, lw, lh);
      ctx.restore();
    } else if (eng.environment === 'STORM') {
      ctx.save();
      ctx.fillStyle = 'rgba(10, 18, 30, 0.26)';
      ctx.fillRect(0, 0, lw, lh);
      ctx.strokeStyle = 'rgba(148, 197, 255, 0.28)';
      ctx.lineWidth = 1.2;
      const w = lw;
      const h = lh;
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
        ctx.fillRect(lw - 196, 8, 188, 22);
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 11px Consolas, Meiryo, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('⛈ NO-FLY (強風出撃不可)', lw - 102, 23);
        ctx.restore();
      }
    }

    // 上部オーバーレイの縦積み（ポーズバー → 緊急バナー → ボスHPバー の順で重なりを物理的に防止）
    let topOffset = 0;

    // 11. 戦術ポーズ表示
    if (eng.paused && !eng.gameOver) {
      ctx.save();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.fillRect(0, topOffset, lw, 32);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 13px Consolas, Meiryo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⏸ TACTICAL PAUSE — ポーズ中（配置・移動指示・航空支援コマンド受付中）', lw / 2, topOffset + 21);
      ctx.restore();
      topOffset += 34;
    }

    // 11.5 緊急通信バナー（支援物資＆敵ヘリ警告など）
    if (eng.bannerTimer > 0 && eng.bannerText && !eng.gameOver) {
      ctx.save();
      ctx.fillStyle = 'rgba(220, 38, 38, 0.88)';
      ctx.fillRect(0, topOffset, lw, 34);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, topOffset + 34);
      ctx.lineTo(lw, topOffset + 34);
      ctx.stroke();
      ctx.fillStyle = '#fefce8';
      ctx.font = 'bold 13px Consolas, Meiryo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(eng.bannerText, lw / 2, topOffset + 22);
      ctx.restore();
      topOffset += 38;
    }

    // 12. 巨大超兵器BOSS専用HPバー（画面上部中央・必ず重ならない位置へ配置）
    const activeBoss = eng.enemies.find((e) => e.def.isBoss && e.hp > 0);
    if (activeBoss && !eng.gameOver) {
      const barW = 420;
      const barX = (lw - barW) / 2;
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
    // 移動先向き指定ドラッグ中の矢印プレビュー描画
    if (uiState.moveDrag) {
      const md = uiState.moveDrag;
      const mx = md.col * ts;
      const my = md.row * ts;
      const mcx = mx + ts / 2;
      const mcy = my + ts / 2;
      ctx.save();
      ctx.fillStyle = 'rgba(250, 204, 21, 0.24)';
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2.2;
      ctx.fillRect(mx, my, ts, ts);
      ctx.strokeRect(mx + 1, my + 1, ts - 2, ts - 2);
      if (typeof md.angle === 'number') {
        const len = ts * 0.9;
        const ex = mcx + Math.cos(md.angle) * len;
        const ey = mcy + Math.sin(md.angle) * len;
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(mcx, mcy);
        ctx.lineTo(ex, ey);
        ctx.stroke();
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(md.angle);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.moveTo(9, 0);
        ctx.lineTo(-4, -5.5);
        ctx.lineTo(-4, 5.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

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

[window.TacticalGame.TerrainRendererMixin, window.TacticalGame.UnitRendererMixin].forEach((Mixin) => {
  if (!Mixin) return;
  Object.getOwnPropertyNames(Mixin.prototype).forEach((name) => {
    if (name !== 'constructor') {
      Object.defineProperty(
        window.TacticalGame.Renderer.prototype,
        name,
        Object.getOwnPropertyDescriptor(Mixin.prototype, name)
      );
    }
  });
});
