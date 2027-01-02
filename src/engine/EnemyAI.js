// ウェーブ制御・敵スポーン・敵空爆・救出護衛進行・敵戦術行動AI（EnemyAI.js）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.EnemyAIMixin = class EnemyAIMixin {
  // 次のウェーブを即時開始
  triggerNextWaveNow() {
    if (this.allWavesStarted || this.gameOver) return;
    this.wavePrepTimer = 0.01;
  }


  // 救出対象（孤立友軍・民間人）の確保＆低速護衛脱出処理
  updateRescueTargets(dt) {
    if (!this.rescueTargets || this.rescueTargets.length === 0) return;
    for (const rt of this.rescueTargets) {
      if (rt.status === 'WAITING') {
        const rescuer = this.allies.find((a) => a.hp > 0 && Math.hypot(a.x - rt.x, a.y - rt.y) <= 1.85);
        if (rescuer) {
          rt.progress += dt;
          if (rt.progress >= rt.requiredTime) {
            // 合流完了 → 負傷・故障のため超低速で本陣へ向かって護衛脱出開始！
            rt.status = 'ESCORTING';
            const hq = this.hqTiles[0] || { col: 0, row: 5 };
            const found = window.TacticalGame.Pathfinding.findPath(this.grid, rt.col, rt.row, hq.col, hq.row, true);
            rt.path = found ? found.slice(1) : [{ col: hq.col, row: hq.row }];
            this.gainCommanderExp(rescuer.commanderId, 40, rescuer.x, rescuer.y);
            this.spawnFloatingText(rt.x, rt.y - 0.5, '合流完了！本陣へ護衛脱出！', '#38bdf8');
            this.addLog('success', `✅ ${rt.name} と合流！ 負傷・故障のため低速で本陣へ向かいます。本陣まで護衛してください！`);
            if (rt.escortCutIn && this.onCutIn) this.onCutIn(rt.escortCutIn);

            // 護衛開始の瞬間に側面から敵追撃部隊が出現するイベント！
            if (rt.ambushFlankIndex !== undefined && this.stage.flankSpawns && this.stage.flankSpawns[rt.ambushFlankIndex]) {
              if (this.sfx) this.sfx.playAlert();
              this.bannerText = `⚠ 追撃発生！ ${rt.name} の脱出を察知した敵奇襲部隊が側面から出現！ 護衛せよ！`;
              this.bannerTimer = 8.0;
              this.addLog('alert', `⚠ 側面追撃！ ${rt.name} の脱出ルートを狙い側面より敵追撃隊が出現！`);
              this.spawnQueue.push(
                { type: 'enemy_ifv', flankIndex: rt.ambushFlankIndex, timer: 0.4 },
                { type: 'enemy_stealth', flankIndex: rt.ambushFlankIndex, timer: 2.2 },
                { type: 'enemy_ifv', flankIndex: rt.ambushFlankIndex, timer: 4.0 }
              );
            }
          }
        } else if (rt.progress > 0) {
          rt.progress = Math.max(0, rt.progress - dt * 0.4);
        }
      } else if (rt.status === 'ESCORTING') {
        // 超低速で本陣へ向かって移動
        if (rt.path && rt.path.length > 0) {
          const next = rt.path[0];
          const tx = next.col + 0.5;
          const ty = next.row + 0.5;
          const dx = tx - rt.x;
          const dy = ty - rt.y;
          const dist = Math.hypot(dx, dy);
          const step = (rt.escortSpeed || 0.22) * dt;
          if (dist <= step) {
            rt.x = tx;
            rt.y = ty;
            rt.col = next.col;
            rt.row = next.row;
            rt.path.shift();
          } else {
            rt.x += (dx / dist) * step;
            rt.y += (dy / dist) * step;
            rt.col = Math.max(0, Math.min(this.cols - 1, Math.floor(rt.x)));
            rt.row = Math.max(0, Math.min(this.rows - 1, Math.floor(rt.y)));
          }
        }
        const reachedHq = this.hqTiles.some((h) => h.col === rt.col && h.row === rt.row) || !rt.path || rt.path.length === 0;
        if (reachedHq) {
          rt.status = 'RESCUED';
          this.funds += rt.bonusFunds || 250;
          if (rt.bonusCost) {
            this.availableCost = Math.min(this.maxCost, this.availableCost + rt.bonusCost);
          }
          if (this.sfx) this.sfx.playRescue();
          this.spawnFloatingText(rt.x + 0.8, rt.y - 0.4, `護衛脱出成功! +${rt.bonusFunds}CR`, '#22c55e');
          this.addLog('success', `🎉 ${rt.name} が本陣へ無事帰還！ 報酬 +${rt.bonusFunds} CR ＆ コスト +${rt.bonusCost || 0} を獲得！`);
          if (rt.rescuedCutIn && this.onCutIn) this.onCutIn(rt.rescuedCutIn);
        }
      }
    }
  }

  // ウェーブ進行＆敵出現
  updateWaves(dt) {
    if (!this.allWavesStarted) {
      if (this.spawnQueue.length === 0) {
        this.wavePrepTimer -= dt;
        if (this.wavePrepTimer <= 0) {
          this.startNextWave();
        }
      }
    }

    for (let i = this.spawnQueue.length - 1; i >= 0; i--) {
      const item = this.spawnQueue[i];
      item.timer -= dt;
      if (item.timer <= 0) {
        this.spawnEnemy(item.type, item.spawnIndex, item.flankIndex, item.airRoute, item.syncGroupId);
        this.spawnQueue.splice(i, 1);
      }
    }
  }

  // V2.0 Phase 3: 高度ドクトリンAIが有効なステージ＆難易度か（Stage 1〜2 および CASUAL は入門保護）
  isAdvancedAiStage() {
    if (this.stage && (this.stage.id === 'stage_01' || this.stage.id === 'stage_02')) return false;
    if (this.difficultyConfig && this.difficultyConfig.id === 'CASUAL') return false;
    return true;
  }

  // V2.0 Phase 3: 敵の戦術挙動を視認した際に指揮官が1回限り警告カットイン＆ログ通知
  triggerAiAlertCutIn(alertKey, cfg) {
    if (!this._aiAlertShown) this._aiAlertShown = new Set();
    if (this._aiAlertShown.has(alertKey)) return false;
    this._aiAlertShown.add(alertKey);
    if (cfg.logText) this.addLog('warn', cfg.logText);
    if (this.onCutIn) {
      this.onCutIn({
        commanderId: cfg.commanderId,
        badge: cfg.badge || '📡 敵戦術警報',
        unitLabel: cfg.unitLabel || '',
        message: cfg.message,
        hint: cfg.hint || '',
      });
    }
    return true;
  }

  // V2.0 Phase 3/4: 敵側共有視界＆観測手連動判定（森林・市街地の未発砲ユニットは近接観測まで隠蔽・飛行船は広域常時暴露）
  isAllyVisibleToEnemies(ally) {
    if (!ally || ally.hp <= 0) return false;
    // 北ドイツ・ツェッペリン無人観測飛行船が滞空範囲内にいる場合、隠蔽完全無効化！
    const spottedByAirship = this.enemies.some((e) => (
      e.hp > 0 && e.def.isAirship &&
      Math.hypot(e.x - ally.x, e.y - ally.y) <= (e.def.airshipVisionRadius || 9.5)
    ));
    if (spottedByAirship) return true;
    if (!this.isAdvancedAiStage()) return true;
    const t = this.grid[ally.row] && this.grid[ally.row][ally.col];
    const inCover = Boolean(t && (t.id === 'FOREST' || t.id === 'CITY'));
    if (!inCover || ally.firedRevealTimer > 0) return true;
    return this.enemies.some((e) => {
      if (e.hp <= 0 || e.def.isObjective) return false;
      const baseVision = (e.typeId === 'enemy_stealth' || e.typeId === 'enemy_scout_heli' || e.typeId === 'enemy_heli')
        ? 5.2
        : (e.typeId === 'enemy_infantry' ? 3.6 : ((e.typeId === 'enemy_spg' || e.typeId === 'ndf_spg') ? 2.5 : 3.2));
      return Math.hypot(e.x - ally.x, e.y - ally.y) <= baseVision * 0.72;
    });
  }

  startNextWave() {
    this.currentWaveIndex += 1;
    if (this.currentWaveIndex >= this.stage.waves.length) {
      this.allWavesStarted = true;
      return;
    }

    const wave = this.stage.waves[this.currentWaveIndex];
    const waveNum = this.currentWaveIndex + 1;
    this.isNoFlyActive = Boolean(wave.noFly);
    this.addLog('warn', `⚠ ${wave.name} 接近中！ 索敵網を維持し迎撃せよ。`);

    // 指示Wave到達で未公開の破壊目標施設（Stage 13Aの航空管制塔など）の位置を特定！
    let revealedObj = false;
    for (const enemy of this.enemies) {
      if (enemy.def.isObjective && enemy.hiddenUntilWave && waveNum >= enemy.hiddenUntilWave && enemy.detectionState === 'HIDDEN') {
        enemy.hiddenUntilWave = 0;
        enemy.detectionState = 'FULL';
        enemy.effectiveRecon = 100;
        revealedObj = true;
      }
    }
    if (revealedObj) {
      if (this.sfx) this.sfx.playAlert();
      this.bannerText = '📡 偵察本部より座標特定！ 敵重要施設の位置がマップ上へ表示されました！';
      this.bannerTimer = 7.5;
      this.addLog('alert', '📡 重要目標の座標を特定！ 破壊目標施設への攻撃を開始してください！');
    }

    // Stage 12 同盟国NPC部隊：Wave進行時に押されて本陣側へ1〜2マス転進（後退）する動き
    if (this.stage.id === 'stage_12' && waveNum >= 2 && this.npcAllies && this.npcAllies.length > 0) {
      const hq = this.hqTiles[0] || { col: 0, row: 5 };
      for (const npc of this.npcAllies) {
        if (npc.hp <= 0 || (npc.movePath && npc.movePath.length > 0)) continue;
        const targetCol = Math.max(4, npc.col - 2);
        const found = window.TacticalGame.Pathfinding.findPath(this.grid, npc.col, npc.row, targetCol, npc.row, false) ||
          window.TacticalGame.Pathfinding.findPath(this.grid, npc.col, npc.row, hq.col + 3, hq.row, false);
        if (found && found.length > 1) {
          npc.movePath = found.slice(1, 3);
        }
      }
      this.addLog('info', '🤝 同盟国部隊が敵の圧力を受け、後方陣地へ転進移動を開始しました！');
    }

    // イベント出現型の救出対象（指定Waveで初めてSOS信号＆マップ出現！）
    if (this.rescueTargets) {
      for (const rt of this.rescueTargets) {
        if (rt.status === 'HIDDEN' && rt.appearWave === waveNum) {
          rt.status = 'WAITING';
          if (this.sfx) this.sfx.playAlert();
          this.bannerText = `🆘 緊急救難信号！ [${rt.col},${rt.row}] 付近で【${rt.name}】が孤立！ 急行して本陣へ護衛せよ！`;
          this.bannerTimer = 9.0;
          this.spawnFloatingText(rt.x, rt.y - 0.4, `SOS! ${rt.name}`, '#4ade80');
          this.addLog('alert', `🆘 救難信号受信！ [${rt.col},${rt.row}] に【${rt.name}】を確認！ 味方を急行させ本陣へ護衛脱出させてください！`);
          if (rt.appearCutIn && this.onCutIn) this.onCutIn(rt.appearCutIn);
        }
      }
    }

    // ウェーブ固有イベント（支援物資によるコスト上限拡張＆側面奇襲・対空警告など）
    if (wave.event) {
      if (wave.event.bonusCost) {
        this.maxCost += wave.event.bonusCost;
        if (this.progressiveCost) {
          this.availableCost = Math.min(this.maxCost, this.availableCost + wave.event.bonusCost);
        } else {
          this.availableCost = this.maxCost;
        }
        const hq = this.hqTiles[0] || { col: 0, row: 4 };
        this.spawnFloatingText(hq.col + 1.2, hq.row + 0.2, `支援物資! コスト上限 +${wave.event.bonusCost}`, '#22c55e');
      }
      if (wave.event.logAlert) {
        this.addLog('alert', wave.event.logAlert);
        if (this.sfx) this.sfx.playAlert();
      }
      if (wave.event.logSupply) this.addLog('success', wave.event.logSupply);

      // 味方陸軍増援イベント（ストーリー序盤のピンチに駆けつける！）
      if (wave.event.allyReinforcement) {
        const rf = wave.event.allyReinforcement;
        const missing = !rf.ifMissingUnitIds || !this.allies.some((a) => rf.ifMissingUnitIds.includes(a.unitId));
        if (missing) {
          this.spawnAllyReinforcement(rf);
        }
      }

      // 味方航空基地増援イベント（下部デッキへ戦闘機を即座に緊急配備！）
      if (wave.event.airReinforcement) {
        const af = wave.event.airReinforcement;
        const missingAir = !af.ifMissingUnitIds || !this.airSlots.some((s) => af.ifMissingUnitIds.includes(s.unitId));
        if (missingAir) {
          this.spawnAirReinforcement(af);
        }
      }

      // 敵航空爆撃イベント（密集地点を狙い、着弾予告カウントダウンで散開を強制！）
      if (wave.event.enemyAirstrike) {
        this.scheduleEnemyAirstrike(wave.event.enemyAirstrike);
      }

      if (wave.event.bannerText) {
        this.bannerText = wave.event.bannerText;
        this.bannerTimer = 9.0;
      }

      // ウェーブ固有の通信カットイン（Stage 12 同盟国救援など）
      if (wave.event.cutIn && this.onCutIn) {
        this.onCutIn(wave.event.cutIn);
      }
    }

    const useSyncStaging = this.isAdvancedAiStage() && wave.groups && wave.groups.length >= 2;
    const waveSyncId = useSyncStaging ? `wave_${waveNum}` : null;
    wave.groups.forEach((group) => {
      for (let i = 0; i < group.count; i++) {
        // EX-4 訓令戦術：AUTO_WEAK指定時は味方配置が手薄な北/南の駅へ自動でスイッチ投射！
        let effFlank = group.flankIndex;
        if (effFlank === 'AUTO_WEAK' && this.stage.flankSpawns && this.stage.flankSpawns.length >= 2) {
          const midRow = this.rows / 2;
          const northAllies = this.allies.filter((a) => a.row < midRow).length;
          const southAllies = this.allies.filter((a) => a.row >= midRow).length;
          effFlank = northAllies <= southAllies ? 0 : 1;
        }
        this.spawnQueue.push({
          type: group.type,
          spawnIndex: group.spawnIndex,
          flankIndex: effFlank,
          airRoute: group.airRoute,
          syncGroupId: (waveSyncId && effFlank === undefined && !['enemy_heli', 'enemy_scout_heli', 'ndf_airship', 'ndf_railgun'].includes(group.type)) ? waveSyncId : null,
          timer: group.delay + i * group.interval,
        });
      }
    });

    if (this.currentWaveIndex + 1 < this.stage.waves.length) {
      this.wavePrepTimer = this.stage.waves[this.currentWaveIndex + 1].prepTime;
    } else {
      this.allWavesStarted = true;
    }
  }

  // ストーリーイベントによる味方陸軍増援（コスト消費0で即戦場へ合流）
  spawnAllyReinforcement(rf) {
    const unitDef = window.TacticalGame.ARMY_UNITS[rf.unitId];
    const commander = this.commanders[rf.commanderId];
    if (!unitDef || !commander) return;

    // 指定マスが埋まっていれば近傍の空きマスを探す
    let col = rf.col;
    let row = rf.row;
    const isFree = (c, r) =>
      c >= 0 && c < this.cols && r >= 0 && r < this.rows &&
      this.grid[r][c].passableVehicle &&
      !this.allies.some((a) => a.col === c && a.row === r);
    if (!isFree(col, row)) {
      outer: for (let dr = -2; dr <= 2; dr++) {
        for (let dc = -2; dc <= 2; dc++) {
          if (isFree(col + dc, row + dr)) {
            col += dc;
            row += dr;
            break outer;
          }
        }
      }
    }

    const upgrades = { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 };
    const initStats = this.getUnitStats(unitDef, commander, col, row, upgrades, 0);
    const unit = {
      id: this.nextEntityId++,
      rosterInstanceId: `reinforce_${rf.unitId}_${rf.commanderId}`,
      unitId: unitDef.id,
      def: unitDef,
      commanderId: commander.id,
      upgrades,
      fieldRank: 0,
      baseDeployCost: unitDef.cost,
      investedCost: 0, // 増援枠なのでコスト消費0
      col,
      row,
      x: col + 0.5,
      y: row + 0.5,
      hp: initStats.maxHp,
      maxHp: initStats.maxHp,
      ammo: initStats.maxAmmo,
      maxAmmo: initStats.maxAmmo,
      fireCooldown: 0,
      angle: 0,
      pendingOrder: null,
      movePath: [],
      setupRemaining: 0,
      setupTotal: 0,
      skillCooldown: 0,
      activeSkillId: null,
      activeSkillTimer: 0,
      blitzBuffTimer: 0,
      supportExpTimer: 0,
      holdFacing: false,
      pendingFacingAngle: null,
      targetPriority: 'STANDARD',
      lowHpAutoPaused: false,
      outOfAmmoAutoPaused: false,
    };

    this.allies.push(unit);
    this.updateReconGrid(1.0);
    if (this.sfx) this.sfx.playRescue();
    this.spawnFloatingText(unit.x, unit.y - 0.5, `味方増援! ${unitDef.shortName}`, '#38bdf8');
    if (rf.bannerText) {
      this.bannerText = rf.bannerText;
      this.bannerTimer = 8.5;
    }
    if (rf.logText) this.addLog('levelup', rf.logText);
    if (rf.cutIn && this.onCutIn) this.onCutIn(rf.cutIn);
  }

  // ストーリーイベントによる味方航空基地増援（下部デッキに即座に追加＆出撃可能に！）
  spawnAirReinforcement(af) {
    const def = window.TacticalGame.AIR_UNITS[af.unitId];
    const cmd = this.commanders[af.commanderId];
    if (!def || !cmd) return;
    this.airSlots.push({
      index: this.airSlots.length,
      instanceId: `reinforce_air_${af.unitId}`,
      unitId: af.unitId,
      commanderId: af.commanderId,
      upgrades: { attack: 0, defense: 0, mobility: 0, comm: 0, recon: 0 },
      state: 'READY',
      commRemaining: 0,
      commTotal: 0,
      cooldownRemaining: 0,
      pendingTarget: null,
    });
    if (this.sfx) this.sfx.playAirLaunch();
    if (af.logText) this.addLog('levelup', af.logText);
    if (this.onAirDeckChanged) this.onAirDeckChanged();
    if (af.cutIn && this.onCutIn) this.onCutIn(af.cutIn);
  }

  // 敵航空爆撃を予約（味方が最も密集している地点をAIが自動選定！ 13A制圧済みなら威力40%減！）
  scheduleEnemyAirstrike(cfg) {
    const dmgScale = this.hasRoute13ABonus ? 0.6 : 1.0;
    this.enemyAirstrikes.push({
      phase: 'DELAY', // DELAY -> WARNING -> DONE
      delayRemaining: cfg.delay || 3.0,
      warningRemaining: cfg.warningTime || 6.5,
      warningTotal: cfg.warningTime || 6.5,
      radius: cfg.radius || 2.3,
      damage: Math.round((cfg.damage || 115) * dmgScale),
      tx: this.cols * 0.45,
      ty: this.rows * 0.5,
    });
  }

  updateEnemyAirstrikes(dt) {
    for (let i = this.enemyAirstrikes.length - 1; i >= 0; i--) {
      const st = this.enemyAirstrikes[i];
      if (st.phase === 'DELAY') {
        st.delayRemaining -= dt;
        if (st.delayRemaining <= 0) {
          // 味方が最も密集しているユニットの座標を爆撃中心にロックオン！
          if (this.allies.length > 0) {
            let bestAlly = this.allies[0];
            let bestCount = -1;
            for (const a of this.allies) {
              const cnt = this.allies.filter((o) => Math.hypot(o.x - a.x, o.y - a.y) <= st.radius).length;
              if (cnt > bestCount) {
                bestCount = cnt;
                bestAlly = a;
              }
            }
            st.tx = bestAlly.x;
            st.ty = bestAlly.y;
          }
          st.phase = 'WARNING';
          if (this.sfx) this.sfx.playAlert();
          this.bannerText = `💣 敵航空爆撃警報！ 赤い着弾予告エリアから ${st.warningRemaining.toFixed(0)}秒以内に部隊を散開・退避させよ！`;
          this.bannerTimer = 6.5;
          this.addLog('alert', `💣 敵戦術爆撃機が接近！ [${Math.floor(st.tx)},${Math.floor(st.ty)}] 周辺へ ${st.warningRemaining.toFixed(1)}秒後に着弾！ 散開せよ！`);
          this.triggerAutoPause('airstrike', '敵航空爆撃の着弾予告を検知！散開または戦闘機で迎撃せよ！');
        }
      } else if (st.phase === 'WARNING') {
        // 対抗策：爆撃予告中に味方戦闘機(targetType==='air')が着弾予定エリア付近へ飛来すると敵爆撃機を迎撃＆大幅弱体化！
        if (!st.intercepted && this.activeAircraft && this.activeAircraft.length > 0) {
          const interceptor = this.activeAircraft.find(
            (pl) => pl.def.targetType === 'air' && Math.hypot(pl.x - st.tx, pl.y - st.ty) <= st.radius + 2.4
          );
          if (interceptor) {
            st.intercepted = true;
            if (this.sfx) this.sfx.playSkill();
            this.spawnFloatingText(st.tx, st.ty - 0.8, '✈️ 爆撃機迎撃! 威力-60%!', '#38bdf8');
            this.addLog('success', '✈️ 味方戦闘機が敵戦術爆撃機の迎撃に成功！ 着弾威力と構造損傷を 60% 軽減しました！');
          }
        }
        st.warningRemaining -= dt;
        if (st.warningRemaining <= 0) {
          // 敵爆撃着弾！範囲内の味方に大ダメージ＋最大HP恒久削り（構造損傷！戦闘機迎撃時は大幅軽減）
          const interceptMult = st.intercepted ? 0.4 : 1.0;
          const maxHpCutRatio = st.intercepted ? 0.08 : 0.22;
          if (this.sfx) this.sfx.playExplosion(true);
          this.spawnExplosion(st.tx, st.ty, st.radius, st.intercepted ? '#fbbf24' : '#ef4444');
          this.spawnFloatingText(st.tx, st.ty - 0.5, st.intercepted ? '敵爆撃(迎撃弱体化)!' : '敵航空爆撃着弾!!', '#ef4444');
          for (const ally of [...this.allies]) {
            if (ally.hp <= 0) continue;
            const d = Math.hypot(ally.x - st.tx, ally.y - st.ty);
            if (d <= st.radius) {
              const cmd = this.commanders[ally.commanderId];
              const stats = this.getUnitStats(ally.def, cmd, ally.col, ally.row, ally.upgrades, ally.fieldRank);
              const ironWallMult = (ally.activeSkillTimer > 0 && ally.activeSkillId === 'iron_wall') ? 0.5 : 1.0;
              let guardianMult = 1.0;
              if (cmd && cmd.skillId === 'guardian_bastion') {
                const tId = this.grid[ally.row][ally.col].id;
                const inFort = tId === 'FOREST' || tId === 'CITY' || tId === 'MOUNTAIN';
                guardianMult = inFort ? 0.57 : 0.72;
              }
              const falloff = 1 - (d / (st.radius + 0.4)) * 0.35;
              const dmg = Math.max(10, (st.damage * interceptMult * falloff - stats.armor * 0.4) * (1 - stats.defenseBonus / 100) * ironWallMult * guardianMult);
              // 最大HPを構造損傷で恒久的に削る（補給車で戻せないダメージ！）
              const newMaxHp = Math.max(40, Math.round(ally.maxHp * (1 - maxHpCutRatio * falloff)));
              ally.maxHp = newMaxHp;
              ally.hp = Math.min(ally.maxHp, ally.hp - dmg);
              this.spawnFloatingText(ally.x, ally.y - 0.4, `構造損傷! MaxHP↓`, '#fb923c');
              if (ally.hp <= 0) {
                this.handleAllyDestroyed(ally, '敵航空爆撃により大破！');
              }
            }
          }
          // 同盟国NPC部隊は爆撃に特に弱い（×1.4倍ダメージ）
          for (const npc of (this.npcAllies || [])) {
            if (npc.hp <= 0) continue;
            const d = Math.hypot(npc.x - st.tx, npc.y - st.ty);
            if (d <= st.radius) {
              npc.hp -= Math.round(st.damage * interceptMult * 1.4);
              if (npc.hp <= 0) {
                npc.hp = 0;
                this.spawnExplosion(npc.x, npc.y, 0.9, '#ef4444');
                this.addLog('alert', `⚠ 同盟国軍【${npc.name}】が敵航空爆撃により壊滅…！`);
              }
            }
          }
          this.enemyAirstrikes.splice(i, 1);
        }
      }
    }
  }

  spawnEnemy(typeId, spawnIndex, flankIndex, airRoute, syncGroupId) {
    // 13B電子戦破壊の恩恵：最終決戦後半で敵ジャマー車の出現を無力化！
    if (this.hasRoute13BBonus && typeId === 'enemy_jammer') {
      return;
    }
    const def = window.TacticalGame.ENEMY_UNITS[typeId];
    let spawn;
    if (flankIndex !== undefined && this.stage.flankSpawns && this.stage.flankSpawns[flankIndex]) {
      spawn = this.stage.flankSpawns[flankIndex];
      this.revealedFlankIndices.add(flankIndex); // 出現の瞬間に初めてマップ上へ表示！
      this.spawnFloatingText(spawn.col + 0.5, spawn.row + 0.5, '奇襲降下!', '#ef4444');
    } else {
      spawn = this.spawnTiles[(spawnIndex || 0) % this.spawnTiles.length] || { col: this.cols - 1, row: 2 };
    }
    const hq = this.hqTiles[Math.floor(Math.random() * this.hqTiles.length)] || { col: 0, row: 4 };

    let path = [];
    if (def.domain === 'ground') {
      const preferCover = this.isAdvancedAiStage() && (def.id === 'enemy_infantry' || def.id === 'enemy_stealth');
      const found = window.TacticalGame.Pathfinding.findPath(
        this.grid,
        spawn.col,
        spawn.row,
        hq.col,
        hq.row,
        def.id === 'enemy_infantry' || def.id === 'enemy_militia',
        false,
        1.0,
        preferCover ? { preferCover: true } : undefined
      );
      path = found ? found.slice(1) : [{ col: hq.col, row: hq.row }];
    } else {
      // 敵航空ユニット（攻撃ヘリ）：迂回ルート指定時は上辺/下辺沿いに大きく回り込んで本陣へ！
      if (airRoute === 'NORTH_FLANK') {
        path = [
          { col: Math.max(2, spawn.col - 4), row: 1 },
          { col: 2, row: 1 },
          { col: 1, row: hq.row },
          { col: hq.col, row: hq.row },
        ];
      } else if (airRoute === 'SOUTH_FLANK') {
        path = [
          { col: Math.max(2, spawn.col - 4), row: this.rows - 2 },
          { col: 2, row: this.rows - 2 },
          { col: 1, row: hq.row },
          { col: hq.col, row: hq.row },
        ];
      } else {
        path = [{ col: hq.col, row: hq.row }];
      }
    }

    // 難易度補正を敵ステータスへ適用
    const dc = this.difficultyConfig || window.TacticalGame.DIFFICULTIES.NORMAL;
    const scaledDef = {
      ...def,
      maxHp: Math.round(def.maxHp * (dc.enemyHpMult || 1.0)),
      attack: Math.round((def.attack || 0) * (dc.enemyAtkMult || 1.0)),
      speed: Number(((def.speed || 0) * (dc.enemySpeedMult || 1.0)).toFixed(3)),
    };

    // BOSS出現フラグ（Stage 15 のボス撃破即クリア判定用）
    if (scaledDef.isBoss) {
      this.bossSpawned = true;
    }

    this.enemies.push({
      id: this.nextEntityId++,
      typeId,
      def: scaledDef,
      x: spawn.col + 0.5,
      y: spawn.row + 0.5,
      col: spawn.col,
      row: spawn.row,
      hp: scaledDef.maxHp,
      maxHp: scaledDef.maxHp,
      fireCooldown: 0,
      engagedTimer: 0, // 交戦中（足止め減速）タイマー
      path,
      angle: Math.PI,
      detectionState: 'HIDDEN', // HIDDEN, PARTIAL, FULL
      effectiveRecon: 0,
      // V2.0.1 Phase 3 敵戦術ドクトリンAIステート（2.2マス前進後の中継点で集結待機→全員集結で一斉突撃）
      aiState: (syncGroupId && def.domain === 'ground') ? 'STAGING_APPROACH' : 'ADVANCE',
      syncGroupId: syncGroupId || null,
      spawnX: spawn.col + 0.5,
      spawnY: spawn.row + 0.5,
      stagingTimer: (syncGroupId && def.domain === 'ground') ? 8.5 : 0,
      standoffTimer: 0,
      standoffCooldown: 0,
      flankedOnce: false,
      smokeUsed: false,
      smokeTimer: 0,
    });
  }

  // 敵ユニットの更新（偵察捕捉判定・進軍・味方への反撃）
  updateEnemies(dt) {
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const enemy = this.enemies[i];
      if (enemy.hp <= 0) {
        this.enemies.splice(i, 1);
        continue;
      }

      // 1. 偵察レベルによる捕捉状態判定（試作超兵器は常時FULLだが、完成型Mk.IIはステルス迷彩持ちで偵察網が必要！）
      if ((enemy.def.isBoss && !enemy.def.isFinalBoss) || (enemy.def.isObjective && !enemy.hiddenUntilWave)) {
        enemy.effectiveRecon = 100;
        enemy.detectionState = 'FULL';
      } else {
        const tileRecon = this.reconGrid[enemy.row][enemy.col];
        const effRecon = Math.max(0, tileRecon - enemy.def.stealth);
        enemy.effectiveRecon = effRecon;
        if (effRecon >= 65) {
          enemy.detectionState = 'FULL';
          if (enemy.def.isObjective && enemy.hiddenUntilWave) enemy.hiddenUntilWave = 0;
        } else if (effRecon >= 35) {
          enemy.detectionState = 'PARTIAL';
        } else {
          enemy.detectionState = 'HIDDEN';
        }
      }

      // 1.2 完成型超兵器 Mk.II の特殊アビリティ（電子デコイ散布 ＆ 上下待ち伏せエリアへの定期支援砲撃）
      if (enemy.def.isFinalBoss) {
        if (enemy.decoyTimer === undefined) enemy.decoyTimer = 9.0;
        if (enemy.barrageTimer === undefined) enemy.barrageTimer = 14.0;
        enemy.decoyTimer -= dt;
        if (enemy.decoyTimer <= 0) {
          enemy.decoyTimer = 15.0;
          const findPassableNear = (tc, tr) => {
            const cc = Math.max(1, Math.min(this.cols - 2, tc));
            const rr = Math.max(1, Math.min(this.rows - 2, tr));
            if (this.grid[rr] && this.grid[rr][cc] && this.grid[rr][cc].passableVehicle) return { c: cc, r: rr };
            for (let rad = 1; rad <= 3; rad++) {
              for (let dr = -rad; dr <= rad; dr++) {
                for (let dc = -rad; dc <= rad; dc++) {
                  const nr = rr + dr;
                  const nc = cc + dc;
                  if (nr >= 1 && nr < this.rows - 1 && nc >= 1 && nc < this.cols - 1 && this.grid[nr][nc].passableVehicle) {
                    return { c: nc, r: nr };
                  }
                }
              }
            }
            return { c: enemy.col, r: enemy.row };
          };
          const d1 = findPassableNear(enemy.col - 1, enemy.row - 2);
          const d2 = findPassableNear(enemy.col - 1, enemy.row + 2);
          this.spawnEnemyFromTile('enemy_decoy', d1.c, d1.r);
          this.spawnEnemyFromTile('enemy_decoy', d2.c, d2.r);
          this.spawnFloatingText(enemy.x, enemy.y - 0.7, '📡 電子デコイ散布!', '#c084fc');
          this.addLog('warn', '📡 リヴァイアサン Mk.II が周囲へ電子デコイを散布！ 味方の照準が吸い寄せられています！');
        }
        enemy.barrageTimer -= dt;
        if (enemy.barrageTimer <= 0) {
          enemy.barrageTimer = 17.5;
          // メイン通り上下（待ち伏せエリア：row 2 or row 9）を狙い撃ちする支援砲撃！
          const ambushRow = Math.random() < 0.5 ? 2.5 : 9.5;
          const ambushCol = Math.max(5, Math.min(14, enemy.col - 2));
          this.enemyAirstrikes.push({
            phase: 'WARNING',
            delayRemaining: 0,
            warningRemaining: 6.5,
            warningTotal: 6.5,
            radius: 2.5,
            damage: Math.round(125 * (this.hasRoute13ABonus ? 0.6 : 1.0)),
            tx: ambushCol,
            ty: ambushRow,
          });
          if (this.sfx) this.sfx.playAlert();
          this.addLog('alert', `💣 Mk.II がメイン通り${ambushRow < 5 ? '北側' : '南側'}の待ち伏せエリアへ支援砲撃を要請！ 散開または戦闘機で迎撃せよ！`);
          this.triggerAutoPause('airstrike', `Mk.IIの支援砲撃予告（${ambushRow < 5 ? '北側' : '南側'}）！散開または戦闘機で迎撃せよ！`);
        }
      }

      // 1.5 破壊目標施設からの定期増援スポーン（未公開の隠し施設は発見後から稼働！）
      if (enemy.def.isObjective && enemy.spawnInterval && !(enemy.hiddenUntilWave && enemy.detectionState === 'HIDDEN')) {
        enemy.spawnTimer -= dt;
        if (enemy.spawnTimer <= 0) {
          enemy.spawnTimer = enemy.spawnInterval;
          this.spawnEnemyFromTile(enemy.spawnType, enemy.col, enemy.row);
          this.spawnFloatingText(enemy.x, enemy.y - 0.5, '拠点増援出撃!', '#f87171');
        }
      }

      // 2. 戦術ドクトリンAI＆進軍移動（固定施設は移動しない。交戦中の敵陸軍は足止め減速）
      if (enemy.engagedTimer > 0) enemy.engagedTimer = Math.max(0, enemy.engagedTimer - dt);
      if (enemy.smokeTimer > 0) enemy.smokeTimer = Math.max(0, enemy.smokeTimer - dt);
      if (enemy.standoffCooldown > 0) enemy.standoffCooldown = Math.max(0, enemy.standoffCooldown - dt);

      const advAi = this.isAdvancedAiStage();
      // 案C：敵主力戦車（Ch.2またはHARD以上）がHP50%未満で1回だけ発煙弾スモーク展開
      if (advAi && enemy.typeId === 'enemy_tank' && !enemy.smokeUsed && enemy.hp <= enemy.maxHp * 0.5) {
        const allowSmoke = (this.stage && (this.stage.chapter || 1) >= 2) ||
          (this.difficultyConfig && (this.difficultyConfig.id === 'HARD' || this.difficultyConfig.id === 'VERY_HARD'));
        if (allowSmoke) {
          enemy.smokeUsed = true;
          enemy.smokeTimer = 6.0;
          this.spawnFloatingText(enemy.x, enemy.y - 0.55, '💨 煙幕展開!', '#cbd5e1');
          if (enemy.detectionState !== 'HIDDEN') {
            this.triggerAiAlertCutIn('TANK_SMOKE', {
              commanderId: 'cmd_kurosawa',
              badge: '💨 敵戦術警報',
              unitLabel: '敵主力戦車・発煙弾',
              message: '敵戦車が発煙弾（スモーク）を展開した！ 視界が遮られ回避が上がっている、レーダー照射で捕捉を維持しろ！',
              hint: '💡 広域データリンク照射・偵察機・必中(FCS精密射撃統制)が有効です',
              logText: '💨 敵戦車が発煙弾を展開！ 周囲の偵察レベルが一時低下し回避率上昇。',
            });
          }
        }
      }

      let holdPosition = false;
      let speedAiMult = 1.0;

      // 中継点へ前進（STAGING_APPROACH）→ 2.2マス前進で集結待機（STAGING）→ 全員集結 or タイムアウト or 被弾で一斉突撃（ADVANCE）
      if (advAi && enemy.aiState === 'STAGING_APPROACH') {
        const movedDist = Math.hypot(enemy.x - (enemy.spawnX || enemy.x), enemy.y - (enemy.spawnY || enemy.y));
        if (movedDist >= 2.2) {
          enemy.aiState = 'STAGING';
          enemy.stagingTimer = 8.5;
        }
      }
      if (advAi && enemy.aiState === 'STAGING') {
        enemy.stagingTimer -= dt;
        if (enemy.detectionState !== 'HIDDEN') {
          this.triggerAiAlertCutIn('STAGING_ASSAULT', {
            commanderId: 'cmd_minase',
            badge: '📡 敵集結検知',
            unitLabel: '複数ルート同時突撃警戒',
            message: '敵部隊が射程外で集結待機しています！ 陣形が揃う前に爆撃や砲撃で出鼻を挫く好機です！',
            hint: '💡 待機中の敵は被弾・全員集結・数秒経過で一斉に突撃を開始します',
            logText: '📡 敵部隊が射程外で集結待機中。先制砲爆撃のチャンス！',
          });
        }
        const gId = enemy.syncGroupId;
        let allGroupReady = false;
        if (gId) {
          const queuedSame = (this.spawnQueue || []).some((q) => q.syncGroupId === gId);
          const peers = this.enemies.filter((e) => e.hp > 0 && e.syncGroupId === gId);
          allGroupReady = !queuedSame && peers.length > 0 && peers.every((e) => e.aiState === 'STAGING');
        }
        if (allGroupReady || enemy.stagingTimer <= 0) {
          if (gId) {
            for (const other of this.enemies) {
              if (other.syncGroupId === gId && (other.aiState === 'STAGING' || other.aiState === 'STAGING_APPROACH')) {
                other.aiState = 'ADVANCE';
                other.stagingTimer = 0;
              }
            }
            if (allGroupReady) {
              this.spawnFloatingText(enemy.x, enemy.y - 0.65, '一斉突撃開始!', '#f97316');
            }
          } else {
            enemy.aiState = 'ADVANCE';
          }
        } else {
          holdPosition = true;
        }
      }

      // 敵側・北ドイツ全力AI（TD禁じ手全解禁）：①野戦補給車 ②損傷後退→修理復帰 ③無人観測飛行船 ④クルップ列車砲
      if (enemy.def.isEnemySupport) {
        // 敵陣後方（col >= cols - 5）で停止展開し、周囲の北ドイツ部隊を継続修理！
        if (enemy.col <= this.cols - 5) {
          holdPosition = true;
          enemy.aiState = 'SUPPLY';
        }
        const sRad = enemy.def.enemySupplyRadius || 3.4;
        const heal = (enemy.def.enemyHealPerSec || 24) * dt;
        let healedAny = false;
        for (const other of this.enemies) {
          if (other.id === enemy.id || other.hp <= 0 || other.hp >= other.maxHp) continue;
          if (Math.hypot(other.x - enemy.x, other.y - enemy.y) <= sRad) {
            other.hp = Math.min(other.maxHp, other.hp + heal);
            healedAny = true;
          }
        }
        if (healedAny && enemy.detectionState !== 'HIDDEN') {
          this.triggerAiAlertCutIn('NDF_SUPPLY', {
            commanderId: 'cmd_amamiya',
            badge: '🔧 北独兵站警報',
            unitLabel: 'DIN規格・野戦整備車',
            message: '北ドイツ軍が後方で野戦整備車を展開し、損傷戦車を修理しています！ 放置すると倒しきれません！',
            hint: '💡 上下迂回路からの強襲・航空爆撃・優先目標「支援・砲兵」で先に潰しましょう',
            logText: '🔧 北ドイツ軍のDIN野戦整備車が稼働中！ 周囲の敵HPを継続修理しています。',
          });
        }
      }

      if (enemy.def.canRetreatRefit && enemy.hp > 0) {
        const repairBase = this.enemies.find((e) => e.hp > 0 && e.def.isEnemySupport) || null;
        if (enemy.aiState !== 'RETREAT_REFIT' && enemy.hp <= enemy.maxHp * 0.38) {
          enemy.aiState = 'RETREAT_REFIT';
          enemy.smokeTimer = Math.max(enemy.smokeTimer || 0, 4.0);
          const backCol = repairBase ? repairBase.col : Math.min(this.cols - 2, enemy.col + 5);
          const backRow = repairBase ? repairBase.row : enemy.row;
          const rp = window.TacticalGame.Pathfinding.findPath(this.grid, enemy.col, enemy.row, backCol, backRow, false);
          if (rp && rp.length > 1) enemy.path = rp.slice(1);
          this.spawnFloatingText(enemy.x, enemy.y - 0.55, '煙幕後退→修理!', '#38bdf8');
          if (enemy.detectionState !== 'HIDDEN') {
            this.triggerAiAlertCutIn('NDF_RETREAT', {
              commanderId: 'cmd_kurosawa',
              badge: '💨 戦術後退警報',
              unitLabel: '北独機甲・修理ローテーション',
              message: '敵戦車が煙幕を焚いて後方補給車へ後退している！ 削り残しは全快して戻ってくるぞ、確殺するか整備車を叩け！',
              hint: '💡 急速効力射や優先目標「低HPトドメ」で後退前に仕留めましょう',
              logText: '💨 北独レオパルト改が損傷により煙幕後退→修理復帰へ移行！',
            });
          }
        } else if (enemy.aiState === 'RETREAT_REFIT') {
          if (enemy.hp >= enemy.maxHp * 0.85 || (!repairBase && enemy.path.length === 0)) {
            enemy.aiState = 'ADVANCE';
            const hq = this.hqTiles[0] || { col: 0, row: 5 };
            const ap = window.TacticalGame.Pathfinding.findPath(this.grid, enemy.col, enemy.row, hq.col, hq.row, false);
            if (ap && ap.length > 1) enemy.path = ap.slice(1);
            this.spawnFloatingText(enemy.x, enemy.y - 0.55, '修理完了・再出撃!', '#f87171');
          } else if (enemy.path.length === 0) {
            holdPosition = true;
          }
        }
      }

      if (enemy.def.isAirship) {
        // ツェッペリン無人観測飛行船：敵陣寄り上空を南北往復滞空しながら常時広域索敵
        const patrolCol = Math.max(4, this.cols - 6);
        if (enemy.patrolDir === undefined) enemy.patrolDir = 1;
        const targetRow = enemy.patrolDir > 0 ? this.rows - 3 : 2;
        if (Math.abs(enemy.y - (targetRow + 0.5)) < 0.6) enemy.patrolDir *= -1;
        enemy.path = [{ col: patrolCol, row: targetRow }];
        if (enemy.detectionState !== 'HIDDEN') {
          this.triggerAiAlertCutIn('NDF_AIRSHIP', {
            commanderId: 'cmd_kisaragi',
            badge: '🎈 無人観測飛行船',
            unitLabel: 'ツェッペリン系・常時索敵',
            message: '敵の無人観測飛行船が上空に滞空し、こちらの森林潜伏を丸裸にしている！ 戦闘機で撃墜すれば列車砲の目が潰れるぞ！',
            hint: '💡 飛行船を落とすと列車砲の射程が大幅短縮＆発射速度低下します',
            logText: '🎈 ツェッペリン無人観測飛行船が滞空索敵中！ 撃墜で重砲・列車砲を弱体化可。',
          });
        }
      }

      if (enemy.def.isRailgunBoss) {
        // クルップ大口径列車砲：本陣へ突っ込まず後方鉄道軌道を南北往復しながら超長距離観測砲撃
        const railCol = Math.max(4, this.cols - 3);
        if (enemy.patrolDir === undefined) enemy.patrolDir = 1;
        const targetRow = enemy.patrolDir > 0 ? this.rows - 3 : 2;
        if (Math.abs(enemy.y - (targetRow + 0.5)) < 0.7) enemy.patrolDir *= -1;
        enemy.path = [{ col: railCol, row: targetRow }];

        // 味方部隊が鉄道駅（STATION）付近を占拠していれば移動速度0.25倍で釘付け！
        const stationBlocked = this.allies.some((a) => (
          this.stationTiles && this.stationTiles.some((st) => Math.hypot(a.x - (st.col + 0.5), a.y - (st.row + 0.5)) <= 1.6 && st.col >= Math.floor(this.cols * 0.55))
        ));
        if (stationBlocked) {
          speedAiMult *= 0.25;
          enemy.aiState = 'RAIL_BLOCKED';
        } else {
          enemy.aiState = 'RAIL_PATROL';
        }

        // 無人観測飛行船が全滅している場合、観測リンク断絶で射程・連射力を大幅弱体化
        const hasAirshipLink = this.enemies.some((e) => e.hp > 0 && e.def.isAirship);
        enemy.effRailRange = hasAirshipLink ? enemy.def.range : 6.5;
        enemy.effRailRateMult = hasAirshipLink ? 1.0 : 0.55;

        if (enemy.detectionState !== 'HIDDEN') {
          this.triggerAiAlertCutIn('NDF_RAILGUN', {
            commanderId: 'cmd_hayami',
            badge: '🚂 列車砲警報',
            unitLabel: 'クルップ大口径データリンク列車砲',
            message: '北ドイツ軍の真打ち、大口径列車砲が軌道上を遊撃している！ 飛行船で観測リンクを切り、上下の駅を制圧して足止めせよ！',
            hint: '💡 ①飛行船撃墜で射程激減 ②敵側STATION付近へ部隊進出で軌道封鎖・減速 ③★パーツ総動員で集中撃破',
            logText: '🚂 クルップ大口径列車砲が鉄道軌道から観測砲撃中！ 飛行船撃墜と駅封鎖が攻略の鍵。',
          });
        }
      }

      // 自走砲（enemy_spg / ndf_spg）のスタンドオフ停止（射程ギリギリで放列展開・最大20秒で陣地変換前進）
      if (!holdPosition && advAi && (enemy.typeId === 'enemy_spg' || enemy.typeId === 'ndf_spg') && enemy.standoffCooldown <= 0) {
        const hasStandoffTarget = this.allies.some(
          (a) => this.isAllyVisibleToEnemies(a) && Math.hypot(a.x - enemy.x, a.y - enemy.y) <= enemy.def.range * 0.90
        );
        if (hasStandoffTarget) {
          enemy.aiState = 'STANDOFF';
          enemy.standoffTimer += dt;
          holdPosition = true;
          if (enemy.detectionState !== 'HIDDEN') {
            this.triggerAiAlertCutIn('SPG_STANDOFF', {
              commanderId: 'cmd_hayami',
              badge: '🎯 対砲兵警報',
              unitLabel: '敵自走榴弾砲・放列展開',
              message: '敵自走砲が射程ギリギリで放列展開した！ 待っていては削られるぞ、対砲兵戦か航空打撃で潰せ！',
              hint: '💡 味方砲兵・航空爆撃・優先目標「支援・砲兵」で排除しましょう',
              logText: '🎯 敵自走砲がアウトレンジ位置で放列展開（スタンドオフ砲撃）。',
            });
          }
          if (enemy.standoffTimer >= 20.0) {
            enemy.standoffTimer = 0;
            enemy.standoffCooldown = 6.0;
            enemy.aiState = 'ADVANCE';
            holdPosition = false;
          }
        } else if (enemy.aiState === 'STANDOFF') {
          enemy.aiState = 'ADVANCE';
          enemy.standoffTimer = 0;
        }
      }

      // ジャマー/SAMの前衛主力後方随伴（ESCORT）
      if (!holdPosition && advAi && (enemy.typeId === 'enemy_jammer' || enemy.typeId === 'enemy_sam')) {
        const vanguard = this.enemies.find((e) => (
          e.id !== enemy.id && e.hp > 0 &&
          (e.typeId === 'enemy_tank' || e.typeId === 'enemy_ifv' || e.def.isBoss) &&
          e.x < enemy.x && Math.hypot(e.x - enemy.x, e.y - enemy.y) <= 4.0
        ));
        if (vanguard) {
          const dVan = Math.hypot(vanguard.x - enemy.x, vanguard.y - enemy.y);
          enemy.aiState = 'ESCORT';
          if (dVan < 1.8) speedAiMult = 0.25;
        } else if (enemy.aiState === 'ESCORT') {
          enemy.aiState = 'ADVANCE';
        }
      }

      // 案B：IFV・特殊偵察車の動的フランキング（前方に交戦停止中の敵戦車がいれば交戦マスを迂回）
      if (!holdPosition && advAi && !enemy.flankedOnce && (enemy.typeId === 'enemy_ifv' || enemy.typeId === 'enemy_stealth')) {
        const blockingTank = this.enemies.find((e) => (
          e.id !== enemy.id && e.hp > 0 &&
          (e.typeId === 'enemy_tank' || e.typeId === 'enemy_old_tank') &&
          e.engagedTimer > 0.2 && e.x < enemy.x &&
          Math.hypot(e.x - enemy.x, e.y - enemy.y) <= 3.6
        ));
        if (blockingTank) {
          enemy.flankedOnce = true;
          const avoid = new Set([`${blockingTank.col},${blockingTank.row}`]);
          const hq = this.hqTiles[0] || { col: 0, row: 5 };
          const rePath = window.TacticalGame.Pathfinding.findPath(
            this.grid, enemy.col, enemy.row, hq.col, hq.row,
            false, false, 1.0, { avoidTiles: avoid, avoidPenalty: 5.5 }
          );
          if (rePath && rePath.length > 1) {
            enemy.path = rePath.slice(1);
            if (enemy.detectionState !== 'HIDDEN') {
              this.triggerAiAlertCutIn('FLANK_MANEUVER', {
                commanderId: 'cmd_tachibana',
                badge: '⚠ 側面機動警報',
                unitLabel: '敵軽装甲部隊・迂回機動',
                message: '敵の軽装甲部隊が正面を避けて側面へ回り込んでいるわ！ 射界ホールド(H)と側面迎撃に注意して！',
                hint: '💡 側面(+25%)・後方(+45%)を突かれる前に迎撃隊を配置しましょう',
                logText: '⚠ 敵IFV/偵察車が正面交戦を避け側面迂回（フランキング）を開始！',
              });
            }
          }
        }
      }

      if (!holdPosition && !enemy.def.isObjective && enemy.path.length > 0) {
        const next = enemy.path[0];
        const tx = next.col + 0.5;
        const ty = next.row + 0.5;
        let dx = tx - enemy.x;
        let dy = ty - enemy.y;
        const dist = Math.hypot(dx, dy);

        // 案D：敵攻撃ヘリの対空網回避＆後方支援狙い操舵
        if (advAi && enemy.typeId === 'enemy_heli' && dist > 0.05) {
          let steerX = dx / dist;
          let steerY = dy / dist;
          let evadedAa = false;
          for (const ally of this.allies) {
            const isAa = ally.def.id === 'aa_vehicle' || ally.def.id === 'sam_system' || ally.def.baseClass === 'aa_vehicle';
            const dAa = Math.hypot(enemy.x - ally.x, enemy.y - ally.y);
            if (isAa && dAa < 3.8 && dAa > 0.1) {
              steerX += ((enemy.x - ally.x) / dAa) * 0.55;
              steerY += ((enemy.y - ally.y) / dAa) * 0.55;
              evadedAa = true;
            }
          }
          if (evadedAa && enemy.detectionState !== 'HIDDEN') {
            this.triggerAiAlertCutIn('HELI_EVADE', {
              commanderId: 'cmd_shindo',
              badge: '🚁 対空回避警報',
              unitLabel: '敵攻撃ヘリ・迂回侵入',
              message: '敵攻撃ヘリが対空網を避けて後方支援部隊へ回り込もうとしています！ 迎撃機か後衛対空で対処を！',
              hint: '💡 制空戦闘機の迎撃や携帯対空ミサイル装備で後方陣地を守りましょう',
              logText: '🚁 敵攻撃ヘリが対空網を回避し後方支援部隊へ迂回中！',
            });
          }
          const supTarget = this.allies.find((a) => (
            (a.unitId === 'radar' || a.unitId === 'supply' || a.unitId === 'artillery' || a.unitId === 'mlrs') &&
            Math.hypot(a.x - enemy.x, a.y - enemy.y) <= 5.5
          ));
          if (supTarget) {
            const ds = Math.hypot(supTarget.x - enemy.x, supTarget.y - enemy.y);
            if (ds > 0.5) {
              steerX += ((supTarget.x - enemy.x) / ds) * 0.30;
              steerY += ((supTarget.y - enemy.y) / ds) * 0.30;
            }
          }
          const sn = Math.hypot(steerX, steerY) || 1;
          dx = (steerX / sn) * dist;
          dy = (steerY / sn) * dist;
        }

        const terrain = this.grid[enemy.row][enemy.col];
        const terrainMult = enemy.def.domain === 'air' ? 1.0 : Math.max(0.45, terrain.moveMult);
        const engageMult = (enemy.def.domain === 'ground' && enemy.engagedTimer > 0) ? 0.55 : 1.0;
        const step = enemy.def.speed * terrainMult * engageMult * speedAiMult * dt;
        enemy.angle = Math.atan2(dy, dx);

        if (dist <= step) {
          enemy.x = Math.max(0.5, Math.min(this.cols - 0.5, tx));
          enemy.y = Math.max(0.5, Math.min(this.rows - 0.5, ty));
          enemy.col = next.col;
          enemy.row = next.row;
          enemy.path.shift();
        } else {
          enemy.x = Math.max(0.5, Math.min(this.cols - 0.5, enemy.x + (dx / dist) * step));
          enemy.y = Math.max(0.5, Math.min(this.rows - 0.5, enemy.y + (dy / dist) * step));
          enemy.col = Math.max(0, Math.min(this.cols - 1, Math.floor(enemy.x)));
          enemy.row = Math.max(0, Math.min(this.rows - 1, Math.floor(enemy.y)));
        }
      }

      // 本陣到達チェック（固定施設・支援・飛行船・列車砲・後退修理中は除外）
      const skipHqBreach = enemy.def.isObjective || enemy.def.isEnemySupport || enemy.def.isAirship || enemy.def.isRailgunBoss || enemy.aiState === 'RETREAT_REFIT';
      const reachedHq = !skipHqBreach && (this.hqTiles.some((h) => h.col === enemy.col && h.row === enemy.row) || enemy.path.length === 0);
      if (reachedHq) {
        this.hqHp = Math.max(0, this.hqHp - enemy.def.hqDamage);
        this.spawnExplosion(enemy.x, enemy.y, 1.0, '#ef4444');
        this.addLog('alert', `警告！ ${enemy.def.name} が本陣に突入！（耐久 -${enemy.def.hqDamage}）`);
        this.enemies.splice(i, 1);
        continue;
      }

      // 3. 射程内の味方陸軍または同盟NPCへ攻撃（Mk.II は最大3部隊へマルチターゲット同時攻撃！）
      if (enemy.fireCooldown > 0) enemy.fireCooldown -= dt;
      if (enemy.fireCooldown <= 0 && enemy.def.attack > 0 && enemy.def.fireRate > 0) {
        const prio = enemy.def.aiTargetPriority || 'NEAREST';
        const maxTargets = enemy.def.multiTargetCount || 1;
        const scoredTargets = [];

        const effRange = enemy.def.isRailgunBoss ? (enemy.effRailRange || enemy.def.range) : enemy.def.range;
        for (const ally of this.allies) {
          const d = Math.hypot(ally.x - enemy.x, ally.y - enemy.y);
          if (d > effRange) continue;
          // 敵自走砲・列車砲は敵側観測網（飛行船含む）で視認できている味方のみ砲撃可能
          if ((enemy.typeId === 'enemy_spg' || enemy.typeId === 'ndf_spg' || enemy.def.isRailgunBoss) && !this.isAllyVisibleToEnemies(ally)) continue;
          let score = 100 - d * 10;
          if (prio === 'SUPPORT_FIRST') {
            if (ally.unitId === 'radar' || ally.unitId === 'supply' || ally.unitId === 'recruit_support' || ally.def.baseClass === 'radar' || ally.def.baseClass === 'supply') score += 300;
            else if (ally.unitId === 'artillery' || ally.unitId === 'mlrs' || ally.def.baseClass === 'artillery') score += 180;
          } else if (prio === 'LOW_HP_FIRST') {
            score += (1 - ally.hp / ally.maxHp) * 250;
          } else if (prio === 'HEAVY_FIRST') {
            score += ally.maxHp * 0.4;
          }
          scoredTargets.push({ unit: ally, score });
        }
        for (const npc of (this.npcAllies || [])) {
          if (npc.hp <= 0) continue;
          const d = Math.hypot(npc.x - enemy.x, npc.y - enemy.y);
          if (d > enemy.def.range) continue;
          scoredTargets.push({ unit: npc, score: 95 - d * 10 });
        }

        scoredTargets.sort((a, b) => b.score - a.score);
        const chosenTargets = scoredTargets.slice(0, maxTargets).map((s) => s.unit);

        let targetRescue = null;
        if (chosenTargets.length === 0 && this.rescueTargets) {
          let minRescueDist = Infinity;
          for (const rt of this.rescueTargets) {
            if (rt.status !== 'WAITING' && rt.status !== 'ESCORTING') continue;
            const d = Math.hypot(rt.x - enemy.x, rt.y - enemy.y);
            if (d <= enemy.def.range + 0.6 && d < minRescueDist) {
              minRescueDist = d;
              targetRescue = rt;
            }
          }
        }
        if (chosenTargets.length > 0) {
          const rateMult = enemy.def.isRailgunBoss ? (enemy.effRailRateMult || 1.0) : 1.0;
          enemy.fireCooldown = 1 / (enemy.def.fireRate * rateMult);
          enemy.engagedTimer = enemy.def.isBoss ? 0.5 : 1.6;
          const isEnemyArty = enemy.typeId === 'enemy_spg' || enemy.typeId === 'ndf_spg' || enemy.def.isBoss;
          if (isEnemyArty && this.sfx) this.sfx.playGunshot('artillery');
          chosenTargets.forEach((tUnit, idx) => {
            this.projectiles.push({
              fromTeam: 'enemy',
              sourceUnitId: enemy.typeId,
              startX: enemy.x,
              startY: enemy.y,
              x: enemy.x,
              y: enemy.y,
              tx: tUnit.x,
              ty: tUnit.y,
              targetId: tUnit.id,
              speed: isEnemyArty ? 6.8 : 10.5,
              damage: idx === 0 ? enemy.def.attack : Math.round(enemy.def.attack * 0.72), // 2・3発目は副砲斉射
              splashRadius: idx === 0 ? (enemy.def.splashRadius || 0) : (enemy.def.isBoss ? 0.8 : 0),
              color: isEnemyArty ? '#fb923c' : '#f87171',
              isArtillery: isEnemyArty,
            });
          });
        } else if (targetRescue) {
          enemy.fireCooldown = 1 / enemy.def.fireRate;
          enemy.engagedTimer = 1.0;
          targetRescue.hp -= Math.max(3, Math.round(enemy.def.attack * 0.55));
          this.spawnExplosion(targetRescue.x, targetRescue.y, 0.35, '#f87171');
          if (targetRescue.hp <= 0) {
            targetRescue.hp = 0;
            targetRescue.status = 'LOST';
            if (this.sfx) this.sfx.playAlert();
            this.spawnExplosion(targetRescue.x, targetRescue.y, 1.0, '#ef4444');
            this.addLog('alert', `⚠ 痛恨！ ${targetRescue.name} が敵の攻撃により撃破されました！`);
          }
        }
      }
    }
  }


  // 敵施設など指定座標から直接敵ユニットを出撃させる
  spawnEnemyFromTile(typeId, col, row) {
    const def = window.TacticalGame.ENEMY_UNITS[typeId];
    if (!def) return;
    const dc = this.difficultyConfig || window.TacticalGame.DIFFICULTIES.NORMAL;
    const scaledDef = {
      ...def,
      maxHp: Math.round(def.maxHp * (dc.enemyHpMult || 1.0)),
      attack: Math.round((def.attack || 0) * (dc.enemyAtkMult || 1.0)),
      speed: Number(((def.speed || 0) * (dc.enemySpeedMult || 1.0)).toFixed(3)),
    };
    const hq = this.hqTiles[Math.floor(Math.random() * this.hqTiles.length)] || { col: 0, row: 5 };
    let path;
    if (def.domain === 'air') {
      // 航空敵（管制塔から出撃する敵ヘリ等）は地形を無視して本陣へ直線飛行
      path = [{ col: hq.col, row: hq.row }];
    } else {
      const found = window.TacticalGame.Pathfinding.findPath(this.grid, col, row, hq.col, hq.row, def.id === 'enemy_infantry');
      path = found ? found.slice(1) : [{ col: hq.col, row: hq.row }];
    }
    // BOSS出現フラグ（Stage 15 のボス撃破即クリア判定用）
    if (scaledDef.isBoss) {
      this.bossSpawned = true;
    }

    this.enemies.push({
      id: this.nextEntityId++,
      typeId,
      def: scaledDef,
      x: col + 0.5,
      y: row + 0.5,
      col,
      row,
      hp: scaledDef.maxHp,
      maxHp: scaledDef.maxHp,
      fireCooldown: 0,
      engagedTimer: 0,
      path,
      angle: Math.PI,
      detectionState: 'HIDDEN',
      effectiveRecon: 0,
    });
  }
};
