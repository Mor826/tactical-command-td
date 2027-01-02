// 地形オフスクリーンキャッシュ・戦場の霧・戦術範囲・通信経路レンダラー（TerrainRenderer.js）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.TerrainRendererMixin = class TerrainRendererMixin {
  // 地形レイヤーをHiDPIオフスクリーンCanvasへ1回だけ焼き込んで高速＆高精細に描画
  buildTerrainCache(eng, ts, dpr) {
    const scale = dpr || 1;
    const off = document.createElement('canvas');
    off.width = Math.floor(eng.cols * ts * scale);
    off.height = Math.floor(eng.rows * ts * scale);
    const ctx = off.getContext('2d');
    ctx.setTransform(scale, 0, 0, scale, 0, 0);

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
        } else if (t.id === 'RAIL') {
          // 軍用鉄道軌道（枕木＋複線レール・4方向オート接続）
          const isRailLike = (rr, cc) => rr >= 0 && rr < eng.rows && cc >= 0 && cc < eng.cols && (eng.grid[rr][cc].id === 'RAIL' || eng.grid[rr][cc].id === 'STATION');
          const up = isRailLike(r - 1, c);
          const dn = isRailLike(r + 1, c);
          const lt = isRailLike(r, c - 1);
          const rt = isRailLike(r, c + 1);
          const cxT = x + ts / 2;
          const cyT = y + ts / 2;
          ctx.fillStyle = '#1e242d';
          ctx.fillRect(x, y, ts, ts);
          ctx.strokeStyle = '#78716c';
          ctx.lineWidth = 2;
          if (up || dn) {
            for (let sy = y + 4; sy < y + ts; sy += 8) {
              ctx.beginPath();
              ctx.moveTo(cxT - 9, sy);
              ctx.lineTo(cxT + 9, sy);
              ctx.stroke();
            }
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(cxT - 5, up ? y : cyT);
            ctx.lineTo(cxT - 5, dn ? y + ts : cyT);
            ctx.moveTo(cxT + 5, up ? y : cyT);
            ctx.lineTo(cxT + 5, dn ? y + ts : cyT);
            ctx.stroke();
          }
          if (lt || rt || (!up && !dn)) {
            ctx.strokeStyle = '#78716c';
            ctx.lineWidth = 2;
            for (let sx = x + 4; sx < x + ts; sx += 8) {
              ctx.beginPath();
              ctx.moveTo(sx, cyT - 9);
              ctx.lineTo(sx, cyT + 9);
              ctx.stroke();
            }
            ctx.strokeStyle = '#cbd5e1';
            ctx.lineWidth = 1.6;
            ctx.beginPath();
            ctx.moveTo(lt ? x : cxT, cyT - 5);
            ctx.lineTo(rt ? x + ts : cxT, cyT - 5);
            ctx.moveTo(lt ? x : cxT, cyT + 5);
            ctx.lineTo(rt ? x + ts : cxT, cyT + 5);
            ctx.stroke();
          }
          ctx.lineWidth = 1;
        } else if (t.id === 'STATION') {
          ctx.fillStyle = '#334155';
          ctx.fillRect(x + 2, y + 2, ts - 4, ts - 4);
          ctx.strokeStyle = '#f59e0b';
          ctx.lineWidth = 2;
          ctx.strokeRect(x + 3, y + 3, ts - 6, ts - 6);
          ctx.fillStyle = '#fde68a';
          ctx.font = `bold ${Math.max(8, Math.round(ts * 0.25))}px Consolas, sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillText('STN', x + ts / 2, y + ts / 2 + 3);
          ctx.lineWidth = 1;
        }

        // 控えめな戦術グリッド枠線
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.11)';
        ctx.strokeRect(x, y, ts, ts);
      }
    }
    return off;
  }

  drawTerrain(ctx, eng, ts) {
    const dpr = this.dpr || 1;
    const lw = eng.cols * ts;
    const lh = eng.rows * ts;
    const key = `${eng.stage.id}_${lw}x${lh}@${dpr}`;
    if (!this.terrainCache || this.terrainCacheKey !== key) {
      this.terrainCache = this.buildTerrainCache(eng, ts, dpr);
      this.terrainCacheKey = key;
    }
    ctx.drawImage(this.terrainCache, 0, 0, lw, lh);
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
};
