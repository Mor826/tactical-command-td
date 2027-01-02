// アプリケーションエントリーポイント・入力ハンドリング・メインループ
(function () {
  const canvas = document.getElementById('game-canvas');
  if (window.TacticalGame.Online) {
    window.TacticalGame.Online.initAnalytics();
  }
  const campaign = new window.TacticalGame.CampaignState();
  const soundFx = new window.TacticalGame.SoundFX();
  if (window.TacticalGame.Utils && window.TacticalGame.Utils.bindTermTooltipEvents) {
    window.TacticalGame.Utils.bindTermTooltipEvents();
  }
  let manualModal = null;
  let archiveModal = null;
  const storyScene = new window.TacticalGame.StoryScene();

  // マニュアルモーダルは必要時のみ動的ロード（初回起動の軽量化）
  function openManualLazy(tab) {
    window.TacticalGame.Utils.loadScriptOnce('src/ui/ManualModal.js')
      .then(() => {
        if (!manualModal && window.TacticalGame.ManualModal) {
          manualModal = new window.TacticalGame.ManualModal();
        }
        if (manualModal) manualModal.show(tab || 'simple');
      })
      .catch(() => {
        alert('作戦マニュアルの読み込みに失敗しました。ページを再読み込みしてお試しください。');
      });
  }

  // 114KBのクリア特典アーカイブは白書を開く瞬間だけ動的ロード（初回起動の軽量化）
  function openArchiveLazy() {
    window.TacticalGame.Utils.loadScriptOnce('src/ui/ArchiveModal.js')
      .then(() => {
        if (!archiveModal && window.TacticalGame.ArchiveModal) {
          archiveModal = new window.TacticalGame.ArchiveModal();
        }
        if (archiveModal) archiveModal.show(campaign.getArchiveUnlockState());
      })
      .catch(() => {
        alert('防衛白書モジュールの読み込みに失敗しました。ページを再読み込みしてお試しください。');
      });
  }
  let engine = null;
  let renderer = null;
  let hud = null;
  let debugBar = null;
  let inIntermission = false;

  const uiState = {
    mode: 'IDLE', // IDLE, DEPLOY, AIR_TARGET, MOVE_ORDER
    selectedRosterIndex: null,
    selectedAirSlot: null,
    selectedAllyId: null,
    selectedEnemyId: null,
    hoverTile: null,
    moveDrag: null, // { col, row, angle }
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
      openManualLazy('simple');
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
    if (debugBar) debugBar.syncEngine(engine);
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
      onToggleZoom: () => {
        if (!renderer) return;
        const next = renderer.camera.zoom > 1.05 ? 1.0 : 1.35;
        renderer.setZoom(next);
        hud.update();
      },
      getZoomLevel: () => (renderer ? renderer.camera.zoom : 1.0),
      onUpdateAutoPause: (key, enabled) => {
        if (!engine.autoPauseSettings) engine.autoPauseSettings = { airstrike: true, lowHp: true, outOfAmmo: true };
        engine.autoPauseSettings[key] = Boolean(enabled);
        if (window.TacticalGame.Storage && window.TacticalGame.Storage.saveAutoPauseSettings) {
          window.TacticalGame.Storage.saveAutoPauseSettings(engine.autoPauseSettings);
        }
      },
      onToggleHoldFacing: () => {
        const ally = engine.allies.find((a) => a.id === uiState.selectedAllyId);
        if (ally) {
          engine.toggleUnitHoldFacing(ally);
          hud.update();
        }
      },
      onSetUnitFacing: (angle) => {
        const ally = engine.allies.find((a) => a.id === uiState.selectedAllyId);
        if (ally) {
          engine.setUnitFacing(ally, angle, true);
          hud.update();
        }
      },
      onCycleTargetPriority: () => {
        const ally = engine.allies.find((a) => a.id === uiState.selectedAllyId);
        if (!ally) return;
        const order = ['STANDARD', 'HEAVY', 'SUPPORT', 'LOW_HP'];
        const currIdx = Math.max(0, order.indexOf(ally.targetPriority || 'STANDARD'));
        engine.setUnitTargetPriority(ally, order[(currIdx + 1) % order.length]);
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
        openManualLazy('simple');
      },
      onOpenIntermission: () => {
        // EX-4 初回制圧時：専用ミニエピローグ（DIN-JDS暫定規格妥結＆勇退＆カレー＆ビール乾杯）を再生してから司令部へ戻る
        if (
          engine &&
          engine.victory &&
          engine.stage.id === 'stage_ex4' &&
          storyScene.playEx4Epilogue
        ) {
          if (!Array.isArray(campaign.data.seenInterludes)) campaign.data.seenInterludes = [];
          if (!campaign.data.seenInterludes.includes('stage_ex4_epilogue')) {
            campaign.data.seenInterludes.push('stage_ex4_epilogue');
            campaign.save();
            inIntermission = true;
            document.getElementById('result-overlay').classList.add('hidden');
            if (!soundFx.bgmMuted) {
              soundFx.stopBgm();
              soundFx.startBgm('BRIEFING');
            }
            storyScene.playEx4Epilogue(campaign, () => {
              openIntermission('roster');
            });
            return;
          }
        }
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

  // マウス/タッチ座標からワールド論理座標・グリッド座標を計算（HiDPI＆カメラズーム逆変換対応）
  function getWorldFromClient(clientX, clientY) {
    const logicalW = engine.cols * engine.tileSize;
    const logicalH = engine.rows * engine.tileSize;
    const screenPt = window.TacticalGame.Utils.clientToLogical(canvas, clientX, clientY, logicalW, logicalH);
    return (renderer && renderer.screenToWorldLogical)
      ? renderer.screenToWorldLogical(screenPt.x, screenPt.y)
      : screenPt;
  }

  function getTileFromClient(clientX, clientY) {
    const pt = getWorldFromClient(clientX, clientY);
    const col = Math.floor(pt.x / engine.tileSize);
    const row = Math.floor(pt.y / engine.tileSize);
    if (col < 0 || col >= engine.cols || row < 0 || row >= engine.rows) return null;
    return { col, row, wx: pt.x, wy: pt.y };
  }

  function getTileFromEvent(e) {
    return getTileFromClient(e.clientX, e.clientY);
  }

  // 右ドラッグ（向き指定付き移動命令）＆ 2本指パン（iPadタッチ）状態
  let suppressNextContextMenu = false;
  let lastTwoFingerCenter = null;

  // マウス移動（ドラッグ中は向き指定矢印を更新）
  canvas.addEventListener('mousemove', (e) => {
    if (!engine) return;
    if (uiState.moveDrag) {
      const pt = getWorldFromClient(e.clientX, e.clientY);
      const mcx = (uiState.moveDrag.col + 0.5) * engine.tileSize;
      const mcy = (uiState.moveDrag.row + 0.5) * engine.tileSize;
      if (Math.hypot(pt.x - mcx, pt.y - mcy) >= engine.tileSize * 0.35) {
        uiState.moveDrag.angle = Math.atan2(pt.y - mcy, pt.x - mcx);
      } else {
        uiState.moveDrag.angle = null;
      }
      return;
    }
    uiState.hoverTile = getTileFromEvent(e);
  });

  canvas.addEventListener('mousedown', (e) => {
    if (!engine || engine.gameOver || e.button !== 2) return;
    if (uiState.mode !== 'IDLE' || uiState.selectedAllyId === null) return;
    const tile = getTileFromEvent(e);
    if (tile) {
      uiState.moveDrag = { col: tile.col, row: tile.row, angle: null };
    }
  });

  window.addEventListener('mouseup', (e) => {
    if (e.button !== 2 || !uiState.moveDrag || !engine) return;
    const md = uiState.moveDrag;
    uiState.moveDrag = null;
    suppressNextContextMenu = true;
    const ally = engine.allies.find((a) => a.id === uiState.selectedAllyId);
    if (ally) {
      engine.issueMoveOrder(ally, md.col, md.row, md.angle);
      hud.update();
    }
  });

  // iPad 2本指パン対応
  canvas.addEventListener('touchstart', (e) => {
    if (!renderer || e.touches.length !== 2) return;
    const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
    const cy = (e.touches[0].clientY + e.touches[1].clientY) / 2;
    lastTwoFingerCenter = { x: cx, y: cy };
  }, { passive: true });

  canvas.addEventListener('touchmove', (e) => {
    if (!renderer || e.touches.length !== 2 || !lastTwoFingerCenter || renderer.camera.zoom <= 1.05) return;
    const cx = (e.touches[0].clientX + e.touches[1].clientX) / 2;
    const cy = (e.touches[0].clientY + e.touches[1].clientY) / 2;
    const rect = canvas.getBoundingClientRect();
    const lw = engine.cols * engine.tileSize;
    const lh = engine.rows * engine.tileSize;
    const dx = ((lastTwoFingerCenter.x - cx) * (lw / rect.width)) / renderer.camera.zoom;
    const dy = ((lastTwoFingerCenter.y - cy) * (lh / rect.height)) / renderer.camera.zoom;
    renderer.panBy(dx, dy);
    lastTwoFingerCenter = { x: cx, y: cy };
    e.preventDefault();
  }, { passive: false });

  canvas.addEventListener('touchend', (e) => {
    if (e.touches.length < 2) lastTwoFingerCenter = null;
  }, { passive: true });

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
      const pt = getWorldFromClient(e.clientX, e.clientY);
      const gx = pt.x / engine.tileSize;
      const gy = pt.y / engine.tileSize;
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
    if (suppressNextContextMenu) {
      suppressNextContextMenu = false;
      return;
    }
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

    if (manualModal && manualModal.isOpen()) {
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
    const aarEl = document.getElementById('aar-modal');
    if (aarEl && !aarEl.classList.contains('hidden')) {
      if (e.code === 'Escape') aarEl.classList.add('hidden');
      return;
    }
    const clearModal = document.getElementById('campaign-clear-modal');
    if (clearModal && !clearModal.classList.contains('hidden')) {
      if (e.code === 'Escape') clearModal.classList.add('hidden');
      return;
    }
    const settingsPop = document.getElementById('settings-popover');
    if (settingsPop && !settingsPop.classList.contains('hidden') && e.code === 'Escape') {
      settingsPop.classList.add('hidden');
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
    } else if (e.code === 'KeyZ') {
      if (renderer) {
        renderer.setZoom(renderer.camera.zoom > 1.05 ? 1.0 : 1.35);
        hud.update();
      }
    } else if (e.code === 'KeyH') {
      const ally = engine.allies.find((a) => a.id === uiState.selectedAllyId);
      if (ally) {
        engine.toggleUnitHoldFacing(ally);
        hud.update();
      }
    } else if (e.code === 'KeyT') {
      const ally = engine.allies.find((a) => a.id === uiState.selectedAllyId);
      if (ally) {
        const order = ['STANDARD', 'HEAVY', 'SUPPORT', 'LOW_HP'];
        const nextIdx = (Math.max(0, order.indexOf(ally.targetPriority || 'STANDARD')) + 1) % order.length;
        engine.setUnitTargetPriority(ally, order[nextIdx]);
        hud.update();
      }
    } else if (renderer && renderer.camera.zoom > 1.05 && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW'].includes(e.code)) {
      const panStep = 64;
      if (e.code === 'ArrowUp' || e.code === 'KeyW') renderer.panBy(0, -panStep);
      else if (e.code === 'ArrowDown') renderer.panBy(0, panStep);
      else if (e.code === 'ArrowLeft') renderer.panBy(-panStep, 0);
      else if (e.code === 'ArrowRight') renderer.panBy(panStep, 0);
      e.preventDefault();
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

  // G2デバッグバーの初期化（?debug=1 または Ctrl+Shift+D）
  if (window.TacticalGame.DebugBar) {
    debugBar = new window.TacticalGame.DebugBar({
      getEngine: () => engine,
      getCampaign: () => campaign,
      onJumpStage: (stageIdx) => {
        titleScreen.hide();
        intermission.hide();
        inIntermission = false;
        soundFx.stopBgm();
        initGame(stageIdx);
      },
      onRefreshUI: () => {
        if (inIntermission && !document.getElementById('intermission-screen').classList.contains('hidden')) {
          intermission.render();
        } else if (hud) {
          hud.update();
        }
      },
    });
  }

  // 起動時はタイトル画面を表示（F5で即ステージ開始せず、NEW GAME / LOAD / RANKING を選択）
  initGame();
  inIntermission = true;
  titleScreen.show('MAIN');
  requestAnimationFrame(loop);
})();
