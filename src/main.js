// アプリケーションエントリーポイント・入力ハンドリング・メインループ
(function () {
  const canvas = document.getElementById('game-canvas');
  if (window.TacticalGame.Online) {
    window.TacticalGame.Online.initAnalytics();
  }
  const campaign = new window.TacticalGame.CampaignState();
  const soundFx = new window.TacticalGame.SoundFX();
  const manualModal = new window.TacticalGame.ManualModal();
  let archiveModal = null;
  let archiveLoading = false;
  const storyScene = new window.TacticalGame.StoryScene();

  // 114KBのクリア特典アーカイブは白書を開く瞬間だけ動的ロード（初回起動の軽量化）
  function openArchiveLazy() {
    const showNow = () => {
      if (!archiveModal && window.TacticalGame.ArchiveModal) {
        archiveModal = new window.TacticalGame.ArchiveModal();
      }
      if (archiveModal) {
        archiveModal.show(campaign.getArchiveUnlockState());
      }
    };
    if (window.TacticalGame.ArchiveModal) {
      showNow();
      return;
    }
    if (archiveLoading) return;
    archiveLoading = true;
    const sc = document.createElement('script');
    sc.src = 'src/ui/ArchiveModal.js?v=20261226v151';
    sc.onload = () => {
      archiveLoading = false;
      showNow();
    };
    sc.onerror = () => {
      archiveLoading = false;
      alert('防衛白書モジュールの読み込みに失敗しました。ページを再読み込みしてお試しください。');
    };
    document.body.appendChild(sc);
  }
  let engine = null;
  let renderer = null;
  let hud = null;
  let inIntermission = false;

  const uiState = {
    mode: 'IDLE', // IDLE, DEPLOY, AIR_TARGET, MOVE_ORDER
    selectedRosterIndex: null,
    selectedAirSlot: null,
    selectedAllyId: null,
    selectedEnemyId: null,
    hoverTile: null,
  };

  function resetUiMode() {
    uiState.mode = 'IDLE';
    uiState.selectedRosterIndex = null;
    uiState.selectedAirSlot = null;
  }

  const intermission = new window.TacticalGame.IntermissionUI(campaign, {
    onStartStage: (stageIdx) => {
      inIntermission = false;
      intermission.hide();
      initGame(stageIdx);
    },
    onPlayLevelUp: () => {
      soundFx.playLevelUp();
    },
    onPlayCash: () => {
      soundFx.playCashRegister();
    },
    onReturnToTitle: () => {
      returnToTitle('MAIN');
    },
    onOpenCampaignClear: () => {
      titleScreen.showCampaignClearModal();
    },
  });

  const titleScreen = new window.TacticalGame.TitleScreen(campaign, {
    onEnterGame: (dest) => {
      if (dest === 'hq') {
        initGame(campaign.data.currentStageIndex);
        openIntermission('stages');
      } else if (dest === 'opening') {
        inIntermission = true;
        intermission.hide();
        if (!soundFx.bgmMuted) {
          soundFx.stopBgm();
          soundFx.startBgm('BRIEFING');
        }
        storyScene.playOpening(() => {
          inIntermission = false;
          soundFx.stopBgm();
          initGame(campaign.data.currentStageIndex);
        });
      } else {
        inIntermission = false;
        intermission.hide();
        initGame(campaign.data.currentStageIndex);
      }
    },
    onPlayOpening: () => {
      if (!soundFx.bgmMuted) {
        soundFx.stopBgm();
        soundFx.startBgm('BRIEFING');
      }
      storyScene.playOpening(() => {
        soundFx.stopBgm();
      });
    },
    onPlayChapter1Interlude: () => {
      if (!soundFx.bgmMuted) {
        soundFx.stopBgm();
        soundFx.startBgm('BRIEFING');
      }
      storyScene.playChapter1Clear(() => {
        soundFx.stopBgm();
      });
    },
    onPlayEnding: () => {
      if (!soundFx.bgmMuted) {
        soundFx.stopBgm();
        soundFx.startBgm('BRIEFING');
      }
      storyScene.playEnding(campaign, () => {
        titleScreen.showCampaignClearModal();
      });
    },
    onOpenManual: () => {
      manualModal.show('simple');
    },
    onOpenArchive: () => {
      openArchiveLazy();
    },
    onReturnToTitle: (view, highlightRankId) => {
      returnToTitle(view, highlightRankId);
    },
  });

  function returnToTitle(view, highlightRankId) {
    soundFx.stopBgm();
    if (engine) engine.paused = true;
    inIntermission = true;
    intermission.hide();
    document.getElementById('result-overlay').classList.add('hidden');
    titleScreen.show(view || 'MAIN', highlightRankId);
  }

  function openIntermission(tab) {
    inIntermission = true;
    if (!soundFx.bgmMuted) {
      soundFx.stopBgm();
      soundFx.startBgm('BRIEFING');
    }
    if (engine) engine.paused = true;
    document.getElementById('result-overlay').classList.add('hidden');
    intermission.show(tab || 'roster');
  }

  // マスター音量スライダーの初期化
  const volSlider = document.getElementById('bgm-volume-slider');
  if (volSlider) {
    volSlider.value = Math.round(soundFx.volume * 100);
    volSlider.oninput = () => {
      soundFx.setVolume(Number(volSlider.value) / 100);
    };
  }

  function initGame(stageIdx, carryOverState) {
    const idx = stageIdx !== undefined ? stageIdx : campaign.data.currentStageIndex;
    const stage = window.TacticalGame.STAGES[idx] || window.TacticalGame.STAGES[0];
    document.getElementById('result-overlay').classList.add('hidden');
    resetUiMode();
    uiState.selectedAllyId = null;
    uiState.selectedEnemyId = null;

    // Stage 14→15 の連続突入引き継ぎが保存されていれば、司令部経由やリトライ時も抜け道なく適用する
    const savedCarry = campaign.data.pendingContinuousCarryOver;
    const effectiveCarry = carryOverState || (
      (savedCarry && savedCarry.targetStageId === stage.id && !campaign.data.clearedStageIds.includes(stage.id))
        ? savedCarry
        : null
    );
    engine = new window.TacticalGame.GameEngine(stage, campaign, soundFx, effectiveCarry || null);
    renderer = new window.TacticalGame.Renderer(canvas, engine);
    hud = new window.TacticalGame.HUD(engine, uiState, {
      onTogglePause: () => {
        if (!engine.missionStarted || engine.gameOver) return;
        engine.paused = !engine.paused;
        hud.update();
      },
      onToggleSpeed: () => {
        engine.speedMultiplier = engine.speedMultiplier === 1 ? 2 : 1;
        hud.update();
      },
      onToggleMute: () => {
        soundFx.toggleMute();
        hud.update();
      },
      onToggleBgm: () => {
        soundFx.toggleBgmMute();
        if (!soundFx.bgmMuted && engine.missionStarted && !engine.gameOver && !inIntermission) {
          soundFx.startBgm();
        }
        hud.update();
      },
      onToggleReconOverlay: () => {
        engine.showReconNumbers = !engine.showReconNumbers;
        hud.update();
      },
      onOpenManual: () => {
        if (engine && engine.missionStarted && !engine.gameOver) {
          engine.paused = true;
          hud.update();
        }
        manualModal.show('simple');
      },
      onOpenIntermission: () => {
        // Stage 9 初勝利直後に司令部へ戻る際、Chapter 1 完結 → Chapter 2 開幕の幕間ストーリーを再生！
        if (engine && engine.victory && engine.stage.id === 'stage_09' && !engine._ch1InterludePlayed) {
          engine._ch1InterludePlayed = true;
          inIntermission = true;
          document.getElementById('result-overlay').classList.add('hidden');
          if (!soundFx.bgmMuted) {
            soundFx.stopBgm();
            soundFx.startBgm('BRIEFING');
          }
          storyScene.playChapter1Clear(() => {
            openIntermission('stages');
          });
          return;
        }
        // その他各ステージの初回クリア時：干され感・縦割り稟議・幕府傍流の流れを描く1枚ミニ幕間を再生！
        if (
          engine &&
          engine.victory &&
          campaign.data &&
          campaign.data.gameMode === 'campaign' &&
          storyScene.hasStageInterlude &&
          storyScene.hasStageInterlude(engine.stage.id)
        ) {
          if (!Array.isArray(campaign.data.seenInterludes)) campaign.data.seenInterludes = [];
          if (!campaign.data.seenInterludes.includes(engine.stage.id)) {
            campaign.data.seenInterludes.push(engine.stage.id);
            campaign.save();
            inIntermission = true;
            document.getElementById('result-overlay').classList.add('hidden');
            if (!soundFx.bgmMuted) {
              soundFx.stopBgm();
              soundFx.startBgm('BRIEFING');
            }
            storyScene.playStageInterlude(engine.stage.id, () => {
              openIntermission('roster');
            });
            return;
          }
        }
        openIntermission('roster');
      },
      onOpenCampaignClear: () => {
        // 初回エンディング未再生ならエンディング演出を再生してから総合評価＆ランキング登録へ！
        if (campaign.data && campaign.data.gameMode === 'campaign' && !campaign.data.campaignResultRegistered) {
          if (!soundFx.bgmMuted) {
            soundFx.stopBgm();
            soundFx.startBgm('BRIEFING');
          }
          storyScene.playEnding(campaign, () => {
            titleScreen.showCampaignClearModal();
          });
        } else {
          titleScreen.showCampaignClearModal();
        }
      },
      onContinueFinalPart2: () => {
        if (!engine || !engine.stage.nextContinuousStageId) return;
        const nextIdx = window.TacticalGame.STAGES.findIndex((s) => s.id === engine.stage.nextContinuousStageId);
        if (nextIdx === -1) return;
        // 前半戦の残存本陣HP・生存展開中ユニット・配備済み空軍スロットを引き継いで後半戦へ連続突入！
        const carryOver = {
          targetStageId: engine.stage.nextContinuousStageId,
          hqHp: engine.hqHp,
          deployedAirIds: (engine.airSlots || []).filter((s) => s.state !== 'UNDEPLOYED').map((s) => s.instanceId),
          allies: engine.allies.filter((a) => a.hp > 0).map((a) => ({
            rosterInstanceId: a.rosterInstanceId,
            col: a.col,
            row: a.row,
            hp: a.hp,
            ammo: a.ammo,
            fieldRank: a.fieldRank,
            investedCost: a.investedCost,
          })),
        };
        soundFx.stopBgm();
        campaign.data.currentStageIndex = nextIdx;
        campaign.data.pendingContinuousCarryOver = carryOver;
        campaign.save();
        initGame(nextIdx, carryOver);
      },
      onStartMission: () => {
        engine.startMission();
        soundFx.stopBgm();
        soundFx.playChargeBugle();
        // 進軍ラッパが鳴り終えるタイミングで戦況に応じたBGM（準備→通常/夜間）を開始
        setTimeout(() => {
          if (engine && engine.missionStarted && !engine.gameOver && !inIntermission) {
            const initMode = engine.currentWaveIndex < 0
              ? 'PREP'
              : ((engine.environment === 'NIGHT' || engine.environment === 'STORM') ? 'NIGHT_STEALTH' : 'NORMAL');
            soundFx.startBgm(initMode);
          }
        }, 950);
        hud.update();
      },
      onRestart: () => {
        if (engine && engine.missionStarted && !engine.gameOver) {
          if (!confirm('現在の作戦を中断して最初からやり直しますか？')) return;
        }
        soundFx.stopBgm();
        initGame(idx, carryOverState || null);
      },
      onSelectArmyRoster: (idx) => {
        const entry = engine.armyRoster[idx];
        // 既に展開中の部隊ならマップ上のそのユニットを選択フォーカス
        const existing = engine.allies.find((a) => a.rosterInstanceId === entry.instanceId);
        if (existing) {
          resetUiMode();
          uiState.selectedAllyId = existing.id;
          hud.update();
          return;
        }
        const def = window.TacticalGame.ARMY_UNITS[entry.unitId];
        if (engine.isUnitBanned(def)) {
          engine.addLog('alert', `⚓ 重量制限により【${def.name}】はこの作戦へ出撃できません！`);
          return;
        }
        const cdRem = engine.rosterCooldowns ? (engine.rosterCooldowns[entry.instanceId] || 0) : 0;
        if (cdRem > 0) {
          engine.addLog('warn', `⏳ 【${def.name}】は撤退後の再編成中です（あと ${Math.ceil(cdRem)} 秒）。`);
          return;
        }
        const effCost = engine.getEffectiveDeployCost(def, entry.commanderId);
        if (engine.usedCost + effCost > Math.floor(engine.availableCost)) return;
        if (uiState.mode === 'DEPLOY' && uiState.selectedRosterIndex === idx) {
          resetUiMode();
        } else {
          uiState.mode = 'DEPLOY';
          uiState.selectedRosterIndex = idx;
          uiState.selectedAirSlot = null;
          uiState.selectedAllyId = null;
          uiState.selectedEnemyId = null;
        }
        hud.update();
      },
      onSelectAirSlot: (idx) => {
        const slot = engine.airSlots[idx];
        // Stage 4以降：未配備の空軍機体はクリックで基地配備（コスト消費）
        if (slot.state === 'UNDEPLOYED') {
          engine.deployAirSlot(idx);
          hud.update();
          return;
        }
        if (engine.isNoFlyActive) {
          engine.addLog('alert', '⛈ 暴風警報(NO-FLY)発令中のため、航空機は出撃できません！');
          return;
        }
        if (slot.state !== 'READY') return;
        if (uiState.mode === 'AIR_TARGET' && uiState.selectedAirSlot === idx) {
          resetUiMode();
        } else {
          uiState.mode = 'AIR_TARGET';
          uiState.selectedAirSlot = idx;
          uiState.selectedRosterIndex = null;
          uiState.selectedAllyId = null;
        }
        hud.update();
      },
      onStartMoveOrder: () => {
        if (!uiState.selectedAllyId) return;
        uiState.mode = 'MOVE_ORDER';
        hud.update();
      },
      onFieldUpgradeSelected: () => {
        if (!uiState.selectedAllyId) return;
        const ally = engine.allies.find((a) => a.id === uiState.selectedAllyId);
        if (ally) {
          engine.upgradeUnitInField(ally);
          hud.update();
        }
      },
      onActivateSkillSelected: () => {
        if (!uiState.selectedAllyId) return;
        const ally = engine.allies.find((a) => a.id === uiState.selectedAllyId);
        if (ally) {
          engine.activateUnitSkill(ally);
          hud.update();
        }
      },
      onRetreatSelected: () => {
        if (!uiState.selectedAllyId) return;
        engine.retreatArmy(uiState.selectedAllyId);
        uiState.selectedAllyId = null;
        resetUiMode();
        hud.update();
      },
    });

    // 入門ステージ(Stage 1)のみ初期配置のサンプルを2部隊展開（ステージ2以降は展開制限エリア内へプレイヤーが自由に展開）
    if (stage.id === 'stage_01' && engine.armyRoster.length > 0) {
      engine.deployArmy(0, 4, 2);
      const radarIdx = engine.armyRoster.findIndex((r) => r.unitId === 'radar' || r.unitId === 'recruit_support');
      if (radarIdx !== -1) engine.deployArmy(radarIdx, 3, 5);
    }
    hud.update();
  }

  // マウス座標からグリッド座標を計算
  function getTileFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;
    const col = Math.floor(mx / engine.tileSize);
    const row = Math.floor(my / engine.tileSize);
    if (col < 0 || col >= engine.cols || row < 0 || row >= engine.rows) return null;
    return { col, row };
  }

  // マウス移動
  canvas.addEventListener('mousemove', (e) => {
    if (!engine) return;
    uiState.hoverTile = getTileFromEvent(e);
  });

  canvas.addEventListener('mouseleave', () => {
    uiState.hoverTile = null;
  });

  // 左クリック処理
  canvas.addEventListener('click', (e) => {
    if (!engine || engine.gameOver) return;
    const tile = getTileFromEvent(e);
    if (!tile) return;

    if (uiState.mode === 'DEPLOY' && uiState.selectedRosterIndex !== null) {
      const deployed = engine.deployArmy(uiState.selectedRosterIndex, tile.col, tile.row);
      if (deployed) {
        uiState.selectedAllyId = deployed.id;
        resetUiMode();
      }
      hud.update();
      return;
    }

    if (uiState.mode === 'AIR_TARGET' && uiState.selectedAirSlot !== null) {
      const ok = engine.issueAirStrike(uiState.selectedAirSlot, tile.col, tile.row);
      if (ok) resetUiMode();
      hud.update();
      return;
    }

    if (uiState.mode === 'MOVE_ORDER' && uiState.selectedAllyId !== null) {
      const ally = engine.allies.find((a) => a.id === uiState.selectedAllyId);
      if (ally) {
        engine.issueMoveOrder(ally, tile.col, tile.row);
      }
      uiState.mode = 'IDLE';
      hud.update();
      return;
    }

    // 通常クリック：そのマスの味方ユニット、いなければ発見済み敵ユニットを選択
    const clickedAlly = engine.allies.find((a) => a.col === tile.col && a.row === tile.row);
    if (clickedAlly) {
      uiState.selectedAllyId = clickedAlly.id;
      uiState.selectedEnemyId = null;
    } else {
      const rect = canvas.getBoundingClientRect();
      const gx = ((e.clientX - rect.left) * (canvas.width / rect.width)) / engine.tileSize;
      const gy = ((e.clientY - rect.top) * (canvas.height / rect.height)) / engine.tileSize;
      let nearestEnemy = null;
      let bestDist = 0.72;
      for (const en of engine.enemies) {
        if (en.hp <= 0 || en.detectionState === 'HIDDEN') continue;
        const d = Math.hypot(en.x - gx, en.y - gy);
        if (d < bestDist) {
          bestDist = d;
          nearestEnemy = en;
        }
      }
      uiState.selectedAllyId = null;
      uiState.selectedEnemyId = nearestEnemy ? nearestEnemy.id : null;
    }
    hud.update();
  });

  // 右クリック処理（キャンセル、または選択中ユニットへの直接移動命令）
  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (!engine || engine.gameOver) return;

    if (uiState.mode !== 'IDLE') {
      resetUiMode();
      hud.update();
      return;
    }

    if (uiState.selectedAllyId !== null) {
      const tile = getTileFromEvent(e);
      const ally = engine.allies.find((a) => a.id === uiState.selectedAllyId);
      if (tile && ally) {
        engine.issueMoveOrder(ally, tile.col, tile.row);
        hud.update();
      }
    }
  });

  // キーボードショートカット
  window.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName ? e.target.tagName.toUpperCase() : '';
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;

    if (storyScene.isOpen()) {
      if (e.code === 'Space' || e.code === 'Enter') {
        e.preventDefault();
        storyScene.next();
      } else if (e.code === 'Escape') {
        storyScene.finish();
      } else if (e.code === 'ArrowLeft') {
        storyScene.prev();
      }
      return;
    }

    if (manualModal.isOpen()) {
      if (e.code === 'Escape') manualModal.hide();
      return;
    }
    const archiveEl = document.getElementById('archive-modal');
    if (archiveEl && !archiveEl.classList.contains('hidden')) {
      if (e.code === 'Escape') {
        if (archiveModal && archiveModal.hide) archiveModal.hide();
        else archiveEl.classList.add('hidden');
      }
      return;
    }
    const clearModal = document.getElementById('campaign-clear-modal');
    if (clearModal && !clearModal.classList.contains('hidden')) {
      if (e.code === 'Escape') clearModal.classList.add('hidden');
      return;
    }
    if (!engine || inIntermission) return;
    if (e.code === 'Space') {
      e.preventDefault();
      if (!engine.missionStarted || engine.gameOver) return;
      engine.paused = !engine.paused;
      hud.update();
    } else if (e.code === 'Escape') {
      resetUiMode();
      uiState.selectedAllyId = null;
      uiState.selectedEnemyId = null;
      hud.update();
    } else if (e.code === 'KeyR') {
      engine.showReconNumbers = !engine.showReconNumbers;
      hud.update();
    } else if (e.code === 'KeyX') {
      if (e.shiftKey) {
        engine.speedMultiplier = engine.speedMultiplier === 0.5 ? 1 : 0.5;
      } else {
        engine.speedMultiplier = engine.speedMultiplier === 1 ? 2 : 1;
      }
      hud.update();
    } else if (/^Digit([1-9])$/.test(e.code)) {
      if (!engine.missionStarted || engine.gameOver) return;
      const idx = Number(e.code.replace('Digit', '')) - 1;
      const entry = engine.armyRoster[idx];
      if (entry) {
        const existing = engine.allies.find((a) => a.rosterInstanceId === entry.instanceId);
        if (existing) {
          resetUiMode();
          uiState.selectedAllyId = existing.id;
          uiState.selectedEnemyId = null;
          hud.update();
        } else if (hud && hud.callbacks && hud.callbacks.onSelectArmyRoster) {
          hud.callbacks.onSelectArmyRoster(idx);
        }
      }
    } else if (e.code === 'KeyQ') {
      if (!engine.missionStarted || engine.gameOver) return;
      const ally = engine.allies.find((a) => a.id === uiState.selectedAllyId);
      if (ally) {
        engine.activateUnitSkill(ally);
        hud.update();
      }
    } else if (e.code === 'KeyA' || e.code === 'KeyS' || e.code === 'KeyD') {
      if (!engine.missionStarted || engine.gameOver) return;
      const airIdx = e.code === 'KeyA' ? 0 : (e.code === 'KeyS' ? 1 : 2);
      const slot = engine.airSlots[airIdx];
      if (slot) {
        if (slot.state === 'UNDEPLOYED') {
          engine.deployAirSlot(airIdx);
        } else if (engine.isNoFlyActive) {
          engine.addLog('alert', '⛈ 暴風警報(NO-FLY)発令中のため、航空機は出撃できません！');
        } else if (slot.state === 'READY') {
          if (uiState.mode === 'AIR_TARGET' && uiState.selectedAirSlot === airIdx) {
            resetUiMode();
          } else {
            resetUiMode();
            uiState.mode = 'AIR_TARGET';
            uiState.selectedAirSlot = airIdx;
          }
        }
        hud.update();
      }
    }
  });

  // 狭い画面向け推奨環境バナーの閉じるボタン
  const btnMobileClose = document.getElementById('btn-mobile-notice-close');
  if (btnMobileClose) {
    btnMobileClose.onclick = () => {
      const bar = document.getElementById('mobile-notice');
      if (bar) bar.style.display = 'none';
    };
  }

  // メインゲームループ
  let lastTime = performance.now();
  let hudAccum = 0;

  function loop(now) {
    const dt = (now - lastTime) / 1000;
    lastTime = now;

    if (engine && renderer && !inIntermission) {
      engine.update(dt);
      renderer.render(uiState, dt);

      hudAccum += dt;
      if (hudAccum >= 0.16) {
        hudAccum = 0;
        // 戦況・イベント連動BGM自動切替（準備PREP / 通常NORMAL / 夜間暴風NIGHT_STEALTH / 最終Wave・空爆警報・本陣危機CLIMAX / 超兵器BOSS）
        if (engine.gameOver) {
          soundFx.stopBgm();
        } else if (engine.missionStarted) {
          const hasBoss = engine.enemies.some((e) => e.def.isBoss && e.hp > 0);
          const isLastWave = Boolean(engine.stage && engine.stage.waves && engine.currentWaveIndex >= engine.stage.waves.length - 1);
          const hasAirWarning = Boolean(engine.enemyAirstrikes && engine.enemyAirstrikes.some((s) => s.phase === 'WARNING'));
          const isCrisis = engine.hqHp <= engine.hqMaxHp * 0.5;
          const isPrep = engine.currentWaveIndex < 0;
          const isNightOrStorm = engine.environment === 'NIGHT' || engine.environment === 'STORM';
          let desiredBgm = 'NORMAL';
          if (hasBoss) desiredBgm = 'BOSS';
          else if (isLastWave || hasAirWarning || isCrisis) desiredBgm = 'CLIMAX';
          else if (isPrep) desiredBgm = 'PREP';
          else if (isNightOrStorm) desiredBgm = 'NIGHT_STEALTH';
          soundFx.setBgmMode(desiredBgm);
        }
        hud.update();
      }
    }

    requestAnimationFrame(loop);
  }

  // 起動時はタイトル画面を表示（F5で即ステージ開始せず、NEW GAME / LOAD / RANKING を選択）
  initGame();
  inIntermission = true;
  titleScreen.show('MAIN');
  requestAnimationFrame(loop);
})();
