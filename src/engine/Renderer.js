// HTML5 Canvas 戦術マップレンダラー
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.Renderer = class Renderer {
  constructor(canvas, engine) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.engine = engine;
    this.animTime = 0;
    // ステージのグリッドサイズに合わせてCanvas解像度を動的調整
    this.canvas.width = engine.cols * engine.tileSize;
    this.canvas.height = engine.rows * engine.tileSize;
  }

  render(uiState, dt) {
    this.animTime += dt;
    const ctx = this.ctx;
    const eng = this.engine;
    const ts = eng.tileSize;

    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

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

    // 10.8 巨大超兵器BOSS専用HPバー（画面上部中央）
    const activeBoss = eng.enemies.find((e) => e.def.isBoss && e.hp > 0);
    if (activeBoss && !eng.gameOver) {
      const barW = 420;
      const barX = (this.canvas.width - barW) / 2;
      const barY = eng.bannerTimer > 0 ? 40 : 10;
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

    // 11. 緊急通信バナー（支援物資＆敵ヘリ警告など）
    if (eng.bannerTimer > 0 && eng.bannerText && !eng.gameOver) {
      ctx.save();
      const yPos = eng.paused ? 34 : 0;
      ctx.fillStyle = 'rgba(220, 38, 38, 0.88)';
      ctx.fillRect(0, yPos, this.canvas.width, 34);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, yPos + 34);
      ctx.lineTo(this.canvas.width, yPos + 34);
      ctx.stroke();
      ctx.fillStyle = '#fefce8';
      ctx.font = 'bold 13px Consolas, Meiryo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(eng.bannerText, this.canvas.width / 2, yPos + 22);
      ctx.restore();
    }

    // 12. 戦術ポーズ表示
    if (eng.paused && !eng.gameOver) {
      ctx.save();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
      ctx.fillRect(0, 0, this.canvas.width, 32);
      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 13px Consolas, Meiryo, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('⏸ TACTICAL PAUSE — ポーズ中（配置・移動指示・航空支援コマンド受付中）', this.canvas.width / 2, 21);
      ctx.restore();
    }
  }

  drawTerrain(ctx, eng, ts) {
    for (let r = 0; r < eng.rows; r++) {
      for (let c = 0; c < eng.cols; c++) {
        const t = eng.grid[r][c];
        const x = c * ts;
        const y = r * ts;

        ctx.fillStyle = t.color;
        ctx.fillRect(x, y, ts, ts);

        // 地形ごとのディテール装飾
        if (t.id === 'ROAD') {
          ctx.fillStyle = t.accent;
          ctx.fillRect(x + 6, y + 6, ts - 12, ts - 12);
          ctx.strokeStyle = 'rgba(226, 232, 240, 0.25)';
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(x, y + ts / 2);
          ctx.lineTo(x + ts, y + ts / 2);
          ctx.stroke();
          ctx.setLineDash([]);
        } else if (t.id === 'FOREST') {
          const s = ts / 60;
          ctx.fillStyle = t.accent;
          const pts = [[16, 20], [40, 18], [28, 38], [44, 42], [16, 44]];
          pts.forEach(([ox, oy]) => {
            ctx.beginPath();
            ctx.arc(x + ox * s, y + oy * s, 7 * s, 0, Math.PI * 2);
            ctx.fill();
          });
        } else if (t.id === 'BEACH') {
          // 砂浜の波打ち際・砂紋ディテール
          ctx.fillStyle = 'rgba(255, 243, 205, 0.14)';
          ctx.fillRect(x + 2, y + ts * 0.25, ts - 4, 2);
          ctx.fillRect(x + 4, y + ts * 0.65, ts - 8, 2);
          ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
          ctx.fillRect(x, y + 2, 3, ts - 4);
        } else if (t.id === 'CITY') {
          const s = ts / 60;
          ctx.fillStyle = t.accent;
          ctx.fillRect(x + 8 * s, y + 8 * s, 18 * s, 22 * s);
          ctx.fillRect(x + 32 * s, y + 10 * s, 20 * s, 16 * s);
          ctx.fillRect(x + 12 * s, y + 36 * s, 36 * s, 16 * s);
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
          ctx.strokeRect(x + 8 * s, y + 8 * s, 18 * s, 22 * s);
          ctx.strokeRect(x + 32 * s, y + 10 * s, 20 * s, 16 * s);
        } else if (t.id === 'MOUNTAIN') {
          ctx.fillStyle = t.accent;
          ctx.beginPath();
          ctx.moveTo(x + ts / 2, y + 10);
          ctx.lineTo(x + ts - 8, y + ts - 10);
          ctx.lineTo(x + 8, y + ts - 10);
          ctx.closePath();
          ctx.fill();
          ctx.strokeStyle = '#786655';
          ctx.stroke();
        } else if (t.id === 'RIVER') {
          ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
          ctx.lineWidth = 1.5;
          for (let wy = 14; wy < ts; wy += 16) {
            ctx.beginPath();
            ctx.moveTo(x + 8, y + wy);
            ctx.quadraticCurveTo(x + ts / 2, y + wy - 4, x + ts - 8, y + wy);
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

        // グリッド枠線
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
        ctx.strokeRect(x, y, ts, ts);
      }
    }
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

      // NATO風タクティカルフレーム（タイルサイズに応じて微調整）
      const scale = ts / 60;
      const w = Math.round(36 * scale);
      const h = Math.round(26 * scale);
      ctx.fillStyle = '#0c243b';
      ctx.strokeStyle = isSelected ? '#7dd3fc' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.fillRect(cx - w / 2, cy - h / 2, w, h);
      ctx.strokeRect(cx - w / 2, cy - h / 2, w, h);

      // 正面方向（向き）インジケータ（側面・後方攻撃判定の可視化）
      const dirDist = Math.round(20 * scale);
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

      // 兵科シンボルテキスト
      ctx.fillStyle = '#f8fafc';
      ctx.font = `bold ${Math.max(8, Math.round(10 * scale))}px Consolas, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(ally.def.symbol, cx, cy + Math.round(3.5 * scale));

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
        // 鋼鉄の咆哮風：超巨大多砲塔陸上戦艦「アイアン・リヴァイアサン」
        const bw = 54;
        const bh = 38;
        ctx.fillStyle = '#450a0a';
        ctx.strokeStyle = '#fbbf24';
        ctx.lineWidth = 2.5;
        ctx.fillRect(cx - bw / 2, cy - bh / 2, bw, bh);
        ctx.strokeRect(cx - bw / 2, cy - bh / 2, bw, bh);

        // 履帯（キャタピラ）
        ctx.fillStyle = '#1c1917';
        ctx.fillRect(cx - bw / 2 - 2, cy - bh / 2 - 4, bw + 4, 6);
        ctx.fillRect(cx - bw / 2 - 2, cy + bh / 2 - 2, bw + 4, 6);

        // 主砲身（左向き）＆複数砲塔
        ctx.fillStyle = '#7f1d1d';
        ctx.fillRect(cx - bw / 2 - 14, cy - 6, 18, 4);
        ctx.fillRect(cx - bw / 2 - 14, cy + 2, 18, 4);

        // 脈動する赤いエネルギーコア
        const glow = 0.6 + Math.sin(this.animTime * 7) * 0.35;
        ctx.fillStyle = `rgba(239, 68, 68, ${glow.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(cx + 4, cy, 8, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 9px Consolas, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('LEVIATHAN', cx, cy - bh / 2 - 7);

        // ボス足元HPバー
        const bHp = Math.max(0, enemy.hp / enemy.maxHp);
        ctx.fillStyle = '#09101c';
        ctx.fillRect(cx - 28, cy + bh / 2 + 6, 56, 6);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(cx - 28, cy + bh / 2 + 6, 56 * bHp, 6);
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
        // 敵航空ユニット（逆三角＋ローター表現）
        ctx.beginPath();
        ctx.moveTo(cx, cy - size);
        ctx.lineTo(cx + size, cy + size * 0.7);
        ctx.lineTo(cx - size, cy + size * 0.7);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(cx, cy - size);
        ctx.lineTo(cx + size + 3, cy);
        ctx.lineTo(cx, cy + size);
        ctx.lineTo(cx - size - 3, cy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // 敵陸軍の正面方向（向き）矢印（側面・後方回り込みの目安）
        const ex = cx + Math.cos(enemy.angle || Math.PI) * (size + 6);
        const ey = cy + Math.sin(enemy.angle || Math.PI) * (size + 6);
        ctx.save();
        ctx.translate(ex, ey);
        ctx.rotate(enemy.angle || Math.PI);
        ctx.fillStyle = '#fca5a5';
        ctx.beginPath();
        ctx.moveTo(4.5, 0);
        ctx.lineTo(-2.5, -3);
        ctx.lineTo(-2.5, 3);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 8px Consolas, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(isPartial ? '?' : enemy.def.symbol.replace('E-', ''), cx, cy + 3);

      // HPバー
      const hpRatio = Math.max(0, enemy.hp / enemy.maxHp);
      ctx.fillStyle = '#09101c';
      ctx.fillRect(cx - 16, cy + size + 3, 32, 4);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(cx - 16, cy + size + 3, 32 * hpRatio, 4);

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

        // 高く飛ぶ砲弾本体
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x * ts, p.y * ts - arcY, 4.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      } else {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x * ts, p.y * ts, 2.8, 0, Math.PI * 2);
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
        ctx.fillStyle = fx.color;
        ctx.beginPath();
        ctx.arc(fx.x * ts, fx.y * ts, fx.radius * ts * expand * 0.6, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.5;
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
