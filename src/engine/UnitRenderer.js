// 味方部隊シルエット・同盟NPC・救出対象・敵部隊＆超兵器・航空機レンダラー（UnitRenderer.js）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.UnitRendererMixin = class UnitRendererMixin {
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

      // 正面方向（向き）インジケータ（射界ホールド時は金色扇形＋固定マーカーで可視化）
      const unitAngle = ally.angle || 0;
      if (ally.holdFacing) {
        ctx.save();
        const arcRad = Math.round((isSelected ? 48 : 34) * scale);
        ctx.fillStyle = isSelected ? 'rgba(250, 204, 21, 0.16)' : 'rgba(250, 204, 21, 0.09)';
        ctx.strokeStyle = isSelected ? 'rgba(250, 204, 21, 0.65)' : 'rgba(250, 204, 21, 0.38)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(cx, cy);
        ctx.arc(cx, cy, arcRad, unitAngle - Math.PI / 3, unitAngle + Math.PI / 3);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      const dirDist = Math.round(21 * scale);
      const fx = cx + Math.cos(unitAngle) * dirDist;
      const fy = cy + Math.sin(unitAngle) * dirDist;
      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(unitAngle);
      ctx.fillStyle = ally.holdFacing ? '#fbbf24' : '#7dd3fc';
      ctx.beginPath();
      ctx.moveTo(ally.holdFacing ? 6 : 5, 0);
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

      // 射界ホールド固定バッジ（左下）＆ ターゲット優先度バッジ（標準以外）
      if (ally.holdFacing) {
        ctx.fillStyle = '#b45309';
        ctx.fillRect(cx - w / 2 - 2, cy - h / 2 - 1, 11, 10);
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 7.5px Consolas, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('L', cx - w / 2 + 3.5, cy - h / 2 + 7);
      }
      if (ally.targetPriority && ally.targetPriority !== 'STANDARD') {
        const prioBadge = {
          HEAVY: { label: '重', bg: '#7c2d12', fg: '#fed7aa' },
          SUPPORT: { label: '支', bg: '#1e3a8a', fg: '#bae6fd' },
          LOW_HP: { label: '低', bg: '#4c1d95', fg: '#e9d5ff' },
        }[ally.targetPriority];
        if (prioBadge) {
          ctx.fillStyle = prioBadge.bg;
          ctx.fillRect(cx - w / 2 - 2, cy + h / 2 - 10, 12, 10);
          ctx.fillStyle = prioBadge.fg;
          ctx.font = 'bold 8px Meiryo, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText(prioBadge.label, cx - w / 2 + 4, cy + h / 2 - 2);
        }
      }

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
        // 敵AIステート（煙幕・放列展開・集結待機）の視認ラベル描画
        if (enemy.smokeTimer > 0) {
          ctx.save();
          ctx.fillStyle = 'rgba(203, 213, 225, 0.32)';
          ctx.beginPath();
          ctx.arc(cx, cy, ts * 0.68, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = 'rgba(241, 245, 249, 0.55)';
          ctx.lineWidth = 1;
          ctx.stroke();
          ctx.fillStyle = '#f8fafc';
          ctx.font = 'bold 8px Consolas, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('SMOKE', cx, cy - ts * 0.42);
          ctx.restore();
        } else if (enemy.aiState === 'STANDOFF') {
          ctx.save();
          ctx.fillStyle = '#fed7aa';
          ctx.font = 'bold 8px Meiryo, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('放列展開', cx, cy - ts * 0.42);
          ctx.restore();
        } else if (enemy.aiState === 'STAGING') {
          ctx.save();
          ctx.fillStyle = '#fde047';
          ctx.font = 'bold 8px Meiryo, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('集結待機', cx, cy - ts * 0.42);
          ctx.restore();
        } else if (enemy.aiState === 'RETREAT_REFIT') {
          ctx.save();
          ctx.fillStyle = '#7dd3fc';
          ctx.font = 'bold 8px Meiryo, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('後退修理', cx, cy - ts * 0.42);
          ctx.restore();
        } else if (enemy.aiState === 'RAIL_BLOCKED') {
          ctx.save();
          ctx.fillStyle = '#fca5a5';
          ctx.font = 'bold 8px Meiryo, sans-serif';
          ctx.textAlign = 'center';
          ctx.fillText('軌道封鎖!', cx, cy - ts * 0.42);
          ctx.restore();
        }
        if (enemy.def.isEnemySupport) {
          ctx.save();
          ctx.strokeStyle = 'rgba(45, 212, 191, 0.45)';
          ctx.setLineDash([4, 4]);
          ctx.beginPath();
          ctx.arc(cx, cy, (enemy.def.enemySupplyRadius || 3.4) * ts, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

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
};
