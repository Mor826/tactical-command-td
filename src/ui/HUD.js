// HUD・UIコントロール管理クラス
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.HUD = class HUD {
  constructor(engine, uiState, callbacks) {
    this.engine = engine;
    this.uiState = uiState;
    this.callbacks = callbacks;

    // DOM参照キャッシュ
    this.elWave = document.getElementById('hud-wave');
    this.elHqHp = document.getElementById('hud-hq-hp');
    this.elCost = document.getElementById('hud-cost');
    this.elFunds = document.getElementById('hud-funds');
    this.elStageName = document.getElementById('stage-name');
    this.elMode = document.getElementById('mode-indicator');
    this.elTileInfo = document.getElementById('tile-info');
    this.elInspector = document.getElementById('inspector-content');
    this.elLog = document.getElementById('tactical-log');
    this.elArmyCards = document.getElementById('army-cards');
    this.elAirCards = document.getElementById('air-cards');

    this.btnPause = document.getElementById('btn-pause');
    this.btnSpeed = document.getElementById('btn-speed');
    this.btnZoom = document.getElementById('btn-zoom');
    this.btnSettingsToggle = document.getElementById('btn-settings-toggle');
    this.elSettingsPopover = document.getElementById('settings-popover');
    this.chkApAirstrike = document.getElementById('chk-ap-airstrike');
    this.chkApLowHp = document.getElementById('chk-ap-lowhp');
    this.chkApAmmo = document.getElementById('chk-ap-ammo');
    this.btnMute = document.getElementById('btn-mute');
    this.btnBgm = document.getElementById('btn-bgm');
    this.btnReconOverlay = document.getElementById('btn-recon-overlay');
    this.btnNextWave = document.getElementById('btn-next-wave');
    this.btnManual = document.getElementById('btn-manual');
    this.btnHqMenu = document.getElementById('btn-hq-menu');
    this.btnRestart = document.getElementById('btn-restart');

    this.elResultOverlay = document.getElementById('result-overlay');
    this.elResultBadge = document.getElementById('result-badge');
    this.elResultTitle = document.getElementById('result-title');
    this.elResultDesc = document.getElementById('result-desc');
    this.elResultStats = document.getElementById('result-stats');
    this.btnResultHq = document.getElementById('btn-result-hq');
    this.btnResultRetry = document.getElementById('btn-result-retry');
    this.btnResultContinueFinal = document.getElementById('btn-result-continue-final');
    this.btnResultCampaignClear = document.getElementById('btn-result-campaign-clear');

    // 作戦開始前ブリーフィングオーバーレイ
    this.elStartOverlay = document.getElementById('start-overlay');
    this.elStartEnvBadge = document.getElementById('start-env-badge');
    this.elStartTitle = document.getElementById('start-stage-title');
    this.elStartDesc = document.getElementById('start-stage-desc');
    this.elStartRules = document.getElementById('start-stage-rules');
    this.btnStartMission = document.getElementById('btn-start-mission');
    this.btnStartHq = document.getElementById('btn-start-hq');
    this.btnStartManual = document.getElementById('btn-start-manual');
    this.elCutIn = document.getElementById('reinforce-cutin');
    this.cutInTimer = null;
    this.elStage1Tut = document.getElementById('stage1-tutorial-popup');
    this.lastTutKey = '';

    this.elStageName.textContent = engine.stage.name;
    this.resultShown = false;

    this.bindControls();
    this.setupStartOverlay();
    this.buildArmyCards();
    this.buildAirCards();
    this.renderLogs();
    this.hideCutIn();

    this.engine.onLogUpdate = () => this.renderLogs();
    this.engine.onCutIn = (cfg) => this.showCutIn(cfg);
    this.engine.onAirDeckChanged = () => {
      this.buildAirCards();
      this.update();
    };
  }

  setupStartOverlay() {
    const st = this.engine.stage;
    const envMap = {
      CLEAR: { badge: 'MISSION BRIEFING — 晴天', text: '晴天（天候制約なし）' },
      NIGHT: { badge: 'NIGHT OPERATION — 夜間作戦', text: '夜間（全エリア索敵-18 / 空軍再出撃+35%・通信+20%）' },
      STORM: { badge: 'STORM OPERATION — 暴風雨作戦', text: '暴風雨（空軍再出撃+60%・速度低下・範囲縮小 / 索敵-12）' },
    };
    const env = envMap[this.engine.environment] || envMap.CLEAR;
    this.elStartEnvBadge.textContent = env.badge;
    this.elStartTitle.textContent = st.name;
    const dec = (t) => (window.TacticalGame.Utils && window.TacticalGame.Utils.decorateTerms)
      ? window.TacticalGame.Utils.decorateTerms(t)
      : t;
    this.elStartDesc.innerHTML = dec(st.briefing || '敵軍の侵攻を阻止し、自軍本陣を防衛せよ。');
    const dialogueHtml = (st.dialogue && st.dialogue.length > 0)
      ? `<div class="briefing-dialogue">${st.dialogue.map((line) => {
          const c = this.engine.commanders[line.cmdId] || window.TacticalGame.COMMANDERS[line.cmdId];
          const cname = c ? c.name : '';
          return `<div class="dialogue-row">${window.TacticalGame.getCommanderPortraitSvg(line.cmdId, 34)}<div><div class="dialogue-name">${cname}</div><div class="dialogue-text">「${dec(line.text)}」</div></div></div>`;
        }).join('')}</div>`
      : '';

    const rulesHtml = `
      <div class="briefing-rules">
        <div class="briefing-col-title">📋 作戦環境・展開ルール</div>
        <div>天候・環境: <strong>${env.text}</strong></div>
        <div>出撃コスト: <strong>${this.engine.progressiveCost ? `初期 ${Math.floor(this.engine.availableCost)} → 時間経過で最大 ${this.engine.maxCost}` : `最初から最大 ${this.engine.maxCost}`}</strong></div>
        <div>空軍運用: <strong>${this.engine.progressiveCost ? '航空基地へコスト消費して配備後に使用可' : '初期配備済み（即時出撃可）'}</strong></div>
        <div>初期配置範囲: <strong>${st.deployZones && st.deployZones.length > 0 ? '指定防衛ゾーン（水色枠内）' : (st.deployMaxCol !== null && st.deployMaxCol !== undefined ? `本陣手前（列0〜${st.deployMaxCol}の青枠内）のみ` : 'マップ全域に配置可')}</strong></div>
        ${st.bannedUnitClasses && st.bannedUnitClasses.length > 0 ? '<div style="color:#f87171">⚓ 重量制限：戦車系・重自走砲は出撃不可（軽装・IFV・空軍・FH70牽引砲のみ出撃可）</div>' : ''}
        ${st.noFlyWaves && st.noFlyWaves.length > 0 ? `<div style="color:#fbbf24">⛈ 暴風飛行禁止予告: Wave ${st.noFlyWaves.join('・')} は強風のため航空機出撃不可(NO-FLY)</div>` : ''}
        ${st.flankSpawns ? '<div style="color:#f87171">⚠ 側面増援警報: 上下サイドからも敵奇襲部隊が出現します（出現まで位置不明）</div>' : ''}
      </div>
    `;

    const beginnerGuideHtml = st.id === 'stage_01'
      ? `<div class="beginner-guide-box">
          <strong>🔰 初回作戦クイックガイド（まずはこの4つだけ！）</strong>
          <div>① <strong>本陣近くで防衛線を固める</strong>：初期部隊は戦力が低いため前に出すぎず、<strong>本陣付近（自動修理・補給エリア）で戦闘部隊を前衛・支援部隊を後衛</strong>に布陣して迎撃しましょう。</div>
          <div>② <strong>T-4練習機を敵陣方面へ飛ばす</strong>：防御を固めたら下部右の航空デッキから<strong>T-4練習機</strong>を敵侵攻ルートへ飛ばし、<strong>事前の偵察と敵の削り</strong>を行うと迎撃が格段に楽になります！</div>
          <div>③ <strong>Spaceキー（戦術ポーズ）</strong>で時間を止めたまま配置・移動・空爆をじっくり指示できます。</div>
          <div>④ <strong>暗いマス（偵察不足）の敵は攻撃不可</strong>＆<strong>移動命令には通信タイムラグ</strong>があります（ユニット選択→右クリックまたは右パネル「📍移動」）。</div>
        </div>`
      : '';

    this.elStartRules.innerHTML = (dialogueHtml
      ? `<div class="briefing-grid"><div><div class="briefing-col-title">📡 作戦前ブリーフィング無線</div>${dialogueHtml}</div>${rulesHtml}</div>`
      : rulesHtml) + beginnerGuideHtml;
    this.elStartOverlay.classList.remove('hidden');
  }

  // 増援・イベント時の北側（マップ上部）通信カットイン演出（指揮官・NPC双方対応）
  showCutIn(cfg) {
    if (!this.elCutIn || !cfg) return;
    const cmd = cfg.commanderId
      ? (this.engine.commanders[cfg.commanderId] || window.TacticalGame.COMMANDERS[cfg.commanderId])
      : null;
    const cmdName = cfg.speakerName || (cmd ? cmd.name : '');
    const portrait = cfg.commanderId
      ? window.TacticalGame.getCommanderPortraitSvg(cfg.commanderId, 58)
      : `<div class="cutin-npc-icon">${cfg.speakerIcon || '📡'}</div>`;

    this.elCutIn.innerHTML = `
      <div class="cutin-portrait">${portrait}</div>
      <div class="cutin-body">
        <div class="cutin-top">
          <span class="cutin-badge">${cfg.badge || '📡 REINFORCEMENT'}</span>
          <span class="cutin-unit-tag">${cfg.unitLabel || ''}</span>
        </div>
        <div class="cutin-name">${cmdName}</div>
        <div class="cutin-msg">「${window.TacticalGame.Utils ? window.TacticalGame.Utils.decorateTerms(cfg.message || '') : (cfg.message || '')}」</div>
        ${cfg.hint ? `<div class="cutin-hint">${window.TacticalGame.Utils ? window.TacticalGame.Utils.decorateTerms(cfg.hint) : cfg.hint}</div>` : ''}
      </div>
      <button class="cutin-close" title="閉じる">✕</button>
    `;
    this.elCutIn.classList.remove('hidden', 'cutin-show');
    // リフローさせてスライドインアニメーションを毎回確実に発火
    void this.elCutIn.offsetWidth;
    this.elCutIn.classList.add('cutin-show');

    this.elCutIn.onclick = () => this.hideCutIn();
    clearTimeout(this.cutInTimer);
    this.cutInTimer = setTimeout(() => this.hideCutIn(), 8500);
  }

  hideCutIn() {
    clearTimeout(this.cutInTimer);
    if (this.elCutIn) {
      this.elCutIn.classList.remove('cutin-show');
      this.elCutIn.classList.add('hidden');
    }
  }

  bindControls() {
    this.btnPause.onclick = () => { this.btnPause.blur(); this.callbacks.onTogglePause(); };
    this.btnSpeed.onclick = () => { this.btnSpeed.blur(); this.callbacks.onToggleSpeed(); };
    if (this.btnZoom) {
      this.btnZoom.onclick = () => {
        this.btnZoom.blur();
        if (this.callbacks.onToggleZoom) this.callbacks.onToggleZoom();
      };
    }
    if (this.btnSettingsToggle && this.elSettingsPopover) {
      this.btnSettingsToggle.onclick = (e) => {
        e.stopPropagation();
        this.elSettingsPopover.classList.toggle('hidden');
      };
      this.elSettingsPopover.onclick = (e) => e.stopPropagation();
      if (!this._settingsOutsideBound && typeof document !== 'undefined') {
        this._settingsOutsideBound = true;
        document.addEventListener('click', () => {
          const pop = document.getElementById('settings-popover');
          if (pop) pop.classList.add('hidden');
        });
      }
    }
    const apCfg = this.engine.autoPauseSettings || { airstrike: true, lowHp: true, outOfAmmo: true };
    const bindAp = (el, key) => {
      if (!el) return;
      el.checked = Boolean(apCfg[key]);
      el.onchange = () => {
        if (this.callbacks.onUpdateAutoPause) this.callbacks.onUpdateAutoPause(key, el.checked);
      };
    };
    bindAp(this.chkApAirstrike, 'airstrike');
    bindAp(this.chkApLowHp, 'lowHp');
    bindAp(this.chkApAmmo, 'outOfAmmo');
    this.btnMute.onclick = () => { this.btnMute.blur(); this.callbacks.onToggleMute(); };
    this.btnBgm.onclick = () => { this.btnBgm.blur(); this.callbacks.onToggleBgm(); };
    this.btnReconOverlay.onclick = () => { this.btnReconOverlay.blur(); this.callbacks.onToggleReconOverlay(); };
    this.btnNextWave.onclick = () => { this.btnNextWave.blur(); this.engine.triggerNextWaveNow(); };
    this.btnManual.onclick = () => { this.btnManual.blur(); this.callbacks.onOpenManual(); };
    this.btnHqMenu.onclick = () => { this.btnHqMenu.blur(); this.callbacks.onOpenIntermission(); };
    this.btnRestart.onclick = () => { this.btnRestart.blur(); this.callbacks.onRestart(); };
    this.btnResultHq.onclick = () => this.callbacks.onOpenIntermission();
    this.btnResultRetry.onclick = () => this.callbacks.onRestart();
    if (this.btnResultContinueFinal) {
      this.btnResultContinueFinal.onclick = () => {
        if (this.callbacks.onContinueFinalPart2) this.callbacks.onContinueFinalPart2();
      };
    }
    if (this.btnResultCampaignClear) {
      this.btnResultCampaignClear.onclick = () => {
        if (this.callbacks.onOpenCampaignClear) this.callbacks.onOpenCampaignClear();
      };
    }
    this.btnStartMission.onclick = () => {
      this.elStartOverlay.classList.add('hidden');
      this.callbacks.onStartMission();
    };
    this.btnStartHq.onclick = () => this.callbacks.onOpenIntermission();
    if (this.btnStartManual) {
      this.btnStartManual.onclick = () => this.callbacks.onOpenManual();
    }
  }

  // 陸軍出撃カードを生成（装備アイテム補正込みの実効コスト＆1編成1部隊管理）
  buildArmyCards() {
    this.elArmyCards.innerHTML = '';
    this.engine.armyRoster.forEach((entry, idx) => {
      const def = window.TacticalGame.ARMY_UNITS[entry.unitId];
      const cmd = this.engine.commanders[entry.commanderId];
      const item = this.engine.getCommanderItem(cmd.id);
      const effCost = this.engine.getEffectiveDeployCost(def, cmd.id);

      const card = document.createElement('div');
      card.className = 'unit-card';
      card.dataset.rosterIndex = idx;
      const portraitMini = window.TacticalGame.getCommanderPortraitSvg(cmd.id, 20);
      const hotkeyBadge = idx < 9 ? `<span style="font-size:10px;color:#94a3b8;font-weight:700;margin-right:2px;">[${idx + 1}]</span>` : '';
      card.innerHTML = `
        <div class="card-top">
          <span class="card-icon">${hotkeyBadge}${def.icon}${item ? `<small title="${item.name}">${item.icon}</small>` : ''}</span>
          <span class="card-cost" data-army-cost="${idx}">COST ${effCost}</span>
        </div>
        <div class="card-title-row">
          <span class="card-title">${def.shortName}</span>
          <span class="role-tag ${def.roleTagType || ''}">${def.roleTag || ''}</span>
        </div>
        <div class="card-sub-row">
          ${portraitMini}
          <span class="card-sub" data-cmd-sub="${cmd.id}">${cmd.name.split(' ')[0]} Lv.${cmd.level}</span>
        </div>
      `;
      card.title = `${def.name}（実効コスト:${effCost}）\n指揮官: ${cmd.name}（${cmd.skillName}）${item ? `\n装備: ${item.name}（${item.desc}）` : ''}\n${def.roleDesc}`;
      card.onclick = () => this.callbacks.onSelectArmyRoster(idx);
      this.elArmyCards.appendChild(card);
    });
  }

  // 空軍支援カードを生成
  buildAirCards() {
    this.elAirCards.innerHTML = '';
    this.engine.airSlots.forEach((slot, idx) => {
      const def = window.TacticalGame.AIR_UNITS[slot.unitId];
      const cmd = this.engine.commanders[slot.commanderId];

      const card = document.createElement('div');
      card.className = 'unit-card';
      card.dataset.airSlot = idx;
      const portraitMini = window.TacticalGame.getCommanderPortraitSvg(cmd.id, 20);
      card.innerHTML = `
        <div class="card-top">
          <span class="card-icon">${def.icon}</span>
          <span class="card-cost" data-air-status="${idx}">出撃可</span>
        </div>
        <div class="card-title-row">
          <span class="card-title">${def.shortName}</span>
          <span class="role-tag ${def.roleTagType || ''}">${def.roleTag || ''}</span>
        </div>
        <div class="card-sub-row">
          ${portraitMini}
          <span class="card-sub" data-cmd-sub="${cmd.id}">${cmd.name.split(' ')[0]} Lv.${cmd.level}</span>
        </div>
        <div class="card-cd-bar"><div class="card-cd-fill" data-air-bar="${idx}" style="width:100%"></div></div>
      `;
      card.title = `${def.name}（再出撃CD:${def.cooldown}秒）\nパイロット: ${cmd.name}（${cmd.skillName}）\n${def.roleDesc}`;
      card.onclick = () => this.callbacks.onSelectAirSlot(idx);
      this.elAirCards.appendChild(card);
    });
  }

  // 毎フレーム（または定期）のHUD更新
  update() {
    const eng = this.engine;
    const waveNum = Math.max(1, eng.currentWaveIndex + 1);
    const prepStr = (!eng.allWavesStarted && eng.spawnQueue.length === 0)
      ? ` (次:${Math.ceil(eng.wavePrepTimer)}s)`
      : '';
    this.elWave.textContent = `${waveNum} / ${eng.stage.waves.length}${prepStr}`;
    this.elHqHp.textContent = `${Math.ceil(eng.hqHp)} / ${eng.hqMaxHp}`;
    this.elCost.textContent = eng.progressiveCost
      ? `${eng.usedCost} / ${Math.floor(eng.availableCost)} (上限${eng.maxCost})`
      : `${eng.usedCost} / ${eng.maxCost}`;
    this.elFunds.textContent = `${eng.funds} CR`;

    // ボタン表示更新
    this.btnPause.textContent = eng.paused ? '▶ 再開' : '⏸ ポーズ';
    this.btnPause.classList.toggle('paused', eng.paused);
    this.btnSpeed.textContent = `▶ ${eng.speedMultiplier.toFixed(1)}x`;
    if (this.btnZoom && this.callbacks.getZoomLevel) {
      const z = this.callbacks.getZoomLevel();
      this.btnZoom.textContent = `🔍 ${z.toFixed(1)}x`;
      this.btnZoom.classList.toggle('active', z > 1.05);
    }
    if (this.btnMute && eng.sfx) {
      this.btnMute.textContent = eng.sfx.muted ? '🔇 SE: OFF' : '🔊 SE: ON';
    }
    if (this.btnBgm && eng.sfx) {
      this.btnBgm.textContent = eng.sfx.bgmMuted ? '🔇 BGM: OFF' : '🎵 BGM: ON';
    }
    this.btnReconOverlay.textContent = `📡 偵察数値: ${eng.showReconNumbers ? 'ON' : 'OFF'}`;
    this.btnReconOverlay.classList.toggle('active', eng.showReconNumbers);
    this.btnNextWave.disabled = eng.allWavesStarted || eng.spawnQueue.length > 0 || eng.gameOver;

    // モードインジケータ更新
    this.updateModeIndicator();

    // ホバー中マスの地形・偵察レベル情報
    this.updateTileInfo();

    // 下部カードの状態更新
    this.updateDeckCards();

    // 右パネル：選択ユニット詳細更新
    this.updateInspector();

    // Stage 1 初回布陣チュートリアルポップアップ更新
    this.updateStage1TutorialPopup();

    // 勝敗オーバーレイ表示
    if (eng.gameOver && !this.resultShown) {
      this.showResultOverlay();
    }
  }

  updateStage1TutorialPopup() {
    if (!this.elStage1Tut) return;
    // Stage 2 開幕ミニガイド（配置制限エリア・ステルス・ジャマーの要点を1パネル案内）
    if (this.engine.stage && this.engine.stage.id === 'stage_02') {
      if (!this.engine.missionStarted || this.engine.gameOver || this._stage2HintDismissed) {
        if (!this.elStage1Tut.classList.contains('hidden')) {
          this.elStage1Tut.classList.add('hidden');
          this.lastTutKey = '';
        }
        return;
      }
      if (this.lastTutKey !== 'STAGE2_HINT') {
        this.lastTutKey = 'STAGE2_HINT';
        this.elStage1Tut.innerHTML = `
          <div class="tut-head">
            <span class="tut-badge">📘 STAGE 2 戦術ミニガイド</span>
            <button class="tut-close" id="btn-tut-close" title="ガイドを閉じる">✕ 了解</button>
          </div>
          <div class="tut-title">ここから本格戦術ルールが解禁されます！</div>
          <div class="tut-desc">
            ① <strong>水色点線（展開エリア境界）</strong>：初期配置は境界の左側のみ。配置後に右クリックで前線へ進軍させましょう。<br>
            ② <strong>隠密ステルス敵</strong>：索敵レベルが低いと攻撃できません。<strong>82式レーダー車・歩兵・偵察機</strong>で視界を確保しましょう！<br>
            ③ <strong>戦術ポーズ (Space)</strong> をこまめに使い、落ち着いて移動・スキル指示を出すのが勝利のコツです。
          </div>
        `;
        this.elStage1Tut.classList.remove('hidden');
        const btnClose = document.getElementById('btn-tut-close');
        if (btnClose) {
          btnClose.onclick = () => {
            this._stage2HintDismissed = true;
            this.elStage1Tut.classList.add('hidden');
          };
        }
      }
      return;
    }

    if (!this.engine.getStage1TutorialState) return;
    const tut = this.engine.getStage1TutorialState();
    if (!tut.visible) {
      if (!this.elStage1Tut.classList.contains('hidden')) {
        this.elStage1Tut.classList.add('hidden');
        this.lastTutKey = '';
      }
      return;
    }
    const key = `${tut.step}_${tut.sptDone}_${tut.grdDone}_${tut.paused ? 1 : 0}_${tut.airIssued ? 1 : 0}`;
    if (key === this.lastTutKey && !this.elStage1Tut.classList.contains('hidden')) return;
    this.lastTutKey = key;

    let badge = '🔰 布陣ガイド STEP 1 / 3';
    let title = '後衛：支援班(SPT)をHQすぐ隣へ配置・移動しよう';
    let desc = '初期部隊は弱いため、<strong>本陣(HQ)の回復範囲と支援班(SPT)の回復範囲を重ねて</strong>戦うのが鉄則です。<br>① マップ上の <strong>SPT</strong> をクリック → <strong>水色枠を右クリック</strong>で移動指示<br>② 下部デッキのもう1隊の <strong>支援班</strong> をクリック → 残りの <strong>水色枠</strong> へ配置';
    let actionBtn = '';
    if (tut.step === 2) {
      badge = '🔰 布陣ガイド STEP 2 / 3';
      title = '前衛：警備班(GRD)を並べて防衛線を固めよう';
      desc = '後衛OK！ 次に前衛を固めます。<br>① 北側にいる <strong>GRD</strong> をクリック → <strong>黄色枠を右クリック</strong>で引き戻し指示<br>② 下部デッキの残り2隊の <strong>警備班</strong> をクリック → 残りの <strong>黄色枠</strong> へ配置';
    } else if (tut.step === 3) {
      badge = '🔰 布陣ガイド STEP 3 / 3';
      title = '布陣完了！ 戦術ポーズを解除して迎撃開始！';
      desc = 'すべての移動・配置指示が完了しました！<br><strong>Spaceキー</strong>（または下のボタン）でポーズを解除すると、移動指示した部隊が通信ラグ後に移動し、戦闘が始まります。';
      actionBtn = '<button class="ctrl-btn accent" id="btn-tut-resume" style="margin-top:8px;width:100%;">▶ ポーズ解除して開戦する（Space）</button>';
    } else if (tut.step === 4) {
      badge = '✈️ 偵察ガイド（仕上げ）';
      title = 'T-4練習機を敵陣方面へ飛ばそう！';
      desc = '開戦しました！ 防衛線が固まったら、右下デッキの <strong>T-4練習機</strong> をクリック → <strong>マップ右側の敵侵攻ルート</strong> をクリックして偵察と削りを行いましょう！';
    } else if (tut.step === 5) {
      badge = '✅ 基本操作ガイド完了';
      title = '見事な布陣です！ この調子で防衛戦を指揮してください';
      desc = '本陣と支援班の回復が重なる理想の陣形＋航空偵察の準備が整いました。Wave 3・4では強力な増援も駆けつけます！';
    }

    this.elStage1Tut.innerHTML = `
      <div class="tut-head">
        <span class="tut-badge">${badge}</span>
        <button class="tut-close" id="btn-tut-close" title="ガイドを閉じる">✕ 閉じる</button>
      </div>
      <div class="tut-title">${title}</div>
      <div class="tut-desc">${desc}</div>
      <div class="tut-progress">
        <span class="${tut.sptDone >= tut.sptTotal ? 'done' : ''}">${tut.sptDone >= tut.sptTotal ? '✓' : '○'} 後衛SPT (${tut.sptDone}/${tut.sptTotal})</span>
        <span class="${tut.grdDone >= tut.grdTotal ? 'done' : ''}">${tut.grdDone >= tut.grdTotal ? '✓' : '○'} 前衛GRD (${tut.grdDone}/${tut.grdTotal})</span>
        <span class="${!tut.paused ? 'done' : ''}">${!tut.paused ? '✓' : '○'} 開戦</span>
      </div>
      ${actionBtn}
    `;
    this.elStage1Tut.classList.remove('hidden');

    const btnClose = document.getElementById('btn-tut-close');
    if (btnClose) {
      btnClose.onclick = () => {
        this.engine.dismissStage1Tutorial();
        this.elStage1Tut.classList.add('hidden');
      };
    }
    const btnResume = document.getElementById('btn-tut-resume');
    if (btnResume) {
      btnResume.onclick = () => {
        if (this.engine.paused) this.callbacks.onTogglePause();
      };
    }
  }

  updateModeIndicator() {
    const ui = this.uiState;
    this.elMode.className = 'mode-indicator';
    if (ui.mode === 'DEPLOY' && ui.selectedRosterIndex !== null) {
      const entry = this.engine.armyRoster[ui.selectedRosterIndex];
      const def = window.TacticalGame.ARMY_UNITS[entry.unitId];
      const effCost = this.engine.getEffectiveDeployCost(def, entry.commanderId);
      this.elMode.textContent = `【配置モード】${def.name}（コスト${effCost}）を配置するマスをクリック（右クリックでキャンセル）`;
    } else if (ui.mode === 'AIR_TARGET' && ui.selectedAirSlot !== null) {
      const slot = this.engine.airSlots[ui.selectedAirSlot];
      const def = window.TacticalGame.AIR_UNITS[slot.unitId];
      this.elMode.classList.add('air-mode');
      this.elMode.textContent = `【航空支援モード】${def.name} の目標地点をマップ上でクリック（右クリックでキャンセル）`;
    } else if (ui.mode === 'MOVE_ORDER') {
      this.elMode.classList.add('move-mode');
      this.elMode.textContent = '【移動指示モード】移動先マスをクリックしてください（通信タイムラグ後に移動開始）';
    } else if (ui.selectedAllyId) {
      this.elMode.textContent = '味方ユニット選択中：マップ上を右クリックで移動命令を送信できます';
    } else if (ui.selectedEnemyId) {
      this.elMode.textContent = '敵ユニット照会中：右パネルで装甲・火力・弱点、マップ上で赤点線の射程を確認できます';
    } else {
      this.elMode.textContent = '待機中：マップ上の味方／発見済みの敵を選択、または下部ドッグから出撃を実行';
    }
  }

  updateTileInfo() {
    if (!this.uiState.hoverTile) {
      this.elTileInfo.textContent = 'マス情報: マップにカーソルを合わせてください';
      return;
    }
    const { col, row } = this.uiState.hoverTile;
    const t = this.engine.grid[row][col];
    const recon = Math.round(this.engine.reconGrid[row][col]);
    const defText = t.defenseBonus >= 0 ? `+${t.defenseBonus}%` : `${t.defenseBonus}%`;
    this.elTileInfo.textContent =
      `[${col},${row}] ${t.name} | 防御:${defText} | 移動:${Math.round(t.moveMult * 100)}% | 隠蔽:${t.concealment} | 偵察Lv:${recon}`;
  }

  updateDeckCards() {
    const eng = this.engine;
    const ui = this.uiState;

    // 陸軍カード（1編成1部隊：展開中は緑枠でフォーカス可能に）
    const availCost = Math.floor(eng.availableCost);
    this.elArmyCards.querySelectorAll('.unit-card').forEach((card) => {
      const idx = Number(card.dataset.rosterIndex);
      const entry = eng.armyRoster[idx];
      const def = window.TacticalGame.ARMY_UNITS[entry.unitId];
      const cmd = eng.commanders[entry.commanderId];
      const effCost = eng.getEffectiveDeployCost(def, cmd.id);
      const deployed = eng.isRosterDeployed(entry.instanceId);
      const cdRem = eng.rosterCooldowns ? (eng.rosterCooldowns[entry.instanceId] || 0) : 0;
      const onCd = !deployed && cdRem > 0;
      const banned = eng.isUnitBanned(def);
      const affordable = !banned && !onCd && (eng.usedCost + effCost <= availCost);
      const costEl = card.querySelector(`[data-army-cost="${idx}"]`);

      card.classList.toggle('deployed', deployed);
      card.classList.toggle('disabled', banned || onCd || (!deployed && !affordable));
      card.classList.toggle('selected', ui.mode === 'DEPLOY' && ui.selectedRosterIndex === idx);
      if (costEl) {
        costEl.textContent = banned
          ? '⚓ 重量不可'
          : (deployed ? '✓ 展開中' : (onCd ? `⏳ 再編成 ${Math.ceil(cdRem)}s` : `COST ${effCost}`));
      }
      const sub = card.querySelector(`[data-cmd-sub="${cmd.id}"]`);
      if (sub) sub.textContent = `${cmd.name.split(' ')[0]} Lv.${cmd.level}`;
    });

    // 空軍カード
    this.elAirCards.querySelectorAll('.unit-card').forEach((card) => {
      const idx = Number(card.dataset.airSlot);
      const slot = eng.airSlots[idx];
      const def = window.TacticalGame.AIR_UNITS[slot.unitId];
      const cmd = eng.commanders[slot.commanderId];
      const statusEl = card.querySelector(`[data-air-status="${idx}"]`);
      const barEl = card.querySelector(`[data-air-bar="${idx}"]`);
      const sub = card.querySelector(`[data-cmd-sub="${cmd.id}"]`);

      if (sub) sub.textContent = `${cmd.name.split(' ')[0]} Lv.${cmd.level}`;

      if (slot.state === 'UNDEPLOYED') {
        const dCost = def.deployCost || 25;
        const canDeployAir = eng.usedCost + dCost <= availCost;
        card.classList.toggle('disabled', !canDeployAir);
        card.classList.remove('selected');
        statusEl.textContent = `配備 COST ${dCost}`;
        barEl.style.width = '0%';
        barEl.style.background = '#f59e0b';
        return;
      }

      if (eng.isNoFlyActive && slot.state === 'READY') {
        card.classList.add('disabled');
        card.classList.remove('selected');
        statusEl.textContent = '⛈ 出撃不可';
        barEl.style.width = '100%';
        barEl.style.background = '#ef4444';
        return;
      }

      card.classList.toggle('disabled', slot.state !== 'READY');
      card.classList.toggle('selected', ui.mode === 'AIR_TARGET' && ui.selectedAirSlot === idx);

      if (slot.state === 'READY') {
        statusEl.textContent = '出撃可';
        barEl.style.width = '100%';
        barEl.style.background = '#22c55e';
      } else if (slot.state === 'TRANSMITTING') {
        statusEl.textContent = `通信 ${slot.commRemaining.toFixed(1)}s`;
        const pct = (1 - slot.commRemaining / slot.commTotal) * 100;
        barEl.style.width = `${pct}%`;
        barEl.style.background = '#38bdf8';
      } else if (slot.state === 'ACTIVE') {
        statusEl.textContent = '作戦中';
        barEl.style.width = '100%';
        barEl.style.background = '#f59e0b';
      } else if (slot.state === 'COOLDOWN') {
        statusEl.textContent = `補給 ${Math.ceil(slot.cooldownRemaining)}s`;
        const totalCd = slot.cooldownTotal || def.cooldown;
        const pct = Math.max(0, Math.min(100, (1 - slot.cooldownRemaining / totalCd) * 100));
        barEl.style.width = `${pct}%`;
        barEl.style.background = '#94a3b8';
      }
    });
  }

  updateInspector() {
    const eng = this.engine;
    const ally = eng.allies.find((a) => a.id === this.uiState.selectedAllyId);

    // 敵ユニットが選択されている場合：敵インスペクタを表示
    if (!ally && this.uiState.selectedEnemyId) {
      const enemy = eng.enemies.find((e) => e.id === this.uiState.selectedEnemyId && e.hp > 0 && e.detectionState !== 'HIDDEN');
      if (enemy) {
        this.renderEnemyInspector(enemy);
        return;
      }
      this.uiState.selectedEnemyId = null;
    }

    if (!ally) {
      if (this.lastInspectedKey !== 'EMPTY') {
        this.lastInspectedKey = 'EMPTY';
        this.lastInspectedHeaderKey = null;
        this.elInspector.innerHTML = `
          <div class="empty-hint">
            <p>マップ上の<strong>味方ユニット</strong>をクリックすると指揮官情報・移動指示、<strong>発見済みの敵</strong>をクリックすると装甲・射程・弱点を確認できます。</p>
            <ul>
              <li><strong>戦術ポーズ (Space)</strong> 中でも配置・移動指示・航空支援が可能です。</li>
              <li>陸軍への移動命令には<strong>通信タイムラグ</strong>が発生します。レーダー車や指揮官スキルで短縮できます。</li>
              <li><strong>偵察レベル</strong>が低い場所の敵は捕捉・攻撃できません。レーダー車や偵察機を活用してください。</li>
              <li>ユニット選択中に<strong>マップを右クリック</strong>すると直接移動命令を出せます。</li>
            </ul>
          </div>
        `;
      }
      return;
    }

    const cmd = eng.commanders[ally.commanderId];
    const stats = eng.getUnitStats(ally.def, cmd, ally.col, ally.row, ally.upgrades, ally.fieldRank);
    const totalUpg = ally.upgrades ? Object.values(ally.upgrades).reduce((a, b) => a + b, 0) : 0;
    const terrain = eng.grid[ally.row][ally.col];
    const expNeeded = cmd.level * 100;
    const hpPct = Math.round((ally.hp / ally.maxHp) * 100);
    const ammoPct = ally.maxAmmo > 0 ? Math.round((ally.ammo / ally.maxAmmo) * 100) : 100;
    const expPct = Math.round((cmd.exp / expNeeded) * 100);
    const rankInfo = eng.getCommanderRankInfo(ally.commanderId);
    const echelonName = eng.getUnitEchelonName(ally);
    const nextEchelonName = window.TacticalGame.ECHELON_NAMES[ally.fieldRank + 1] || '';
    const fieldUpgCost = eng.getFieldUpgradeCost(ally);
    const canFieldUpg = fieldUpgCost !== null && (eng.usedCost + fieldUpgCost <= Math.floor(eng.availableCost));
    const starsStr = ally.fieldRank > 0 ? ` <span style="color:#fbbf24">${'★'.repeat(ally.fieldRank)}</span>` : '';
    const refundCost = ally.investedCost !== undefined ? ally.investedCost : ally.def.cost;
    const extras = eng.getCommanderExtras(cmd.id);
    const activeSk = extras ? window.TacticalGame.ACTIVE_SKILLS[extras.activeSkillId] : null;
    const canUseSkill = Boolean(activeSk && ally.skillCooldown <= 0);
    const skillBtnLabel = !activeSk
      ? ''
      : (ally.activeSkillTimer > 0
        ? `${activeSk.icon} 発動中 (${ally.activeSkillTimer.toFixed(1)}s)`
        : (ally.skillCooldown > 0 ? `${activeSk.icon} CD ${Math.ceil(ally.skillCooldown)}s` : `${activeSk.icon} ${activeSk.name} 発動`));

    // 選択ユニットが変わった時だけボタン骨格DOMを生成（定期更新でのクリック握りつぶしを完全防止！）
    const inspectKey = `ALLY:${ally.id}`;
    if (this.lastInspectedKey !== inspectKey) {
      this.lastInspectedKey = inspectKey;
      this.elInspector.innerHTML = `
        <div id="insp-header-slot"></div>
        ${activeSk ? `<button id="btn-unit-skill" class="ctrl-btn" style="width:100%" title="${activeSk.desc}"></button>` : ''}
        <div class="insp-tactical-box">
          <div class="insp-tactical-row">
            <button id="btn-unit-hold" class="ctrl-btn" style="flex:1;padding:3px 6px;font-size:11px;" title="正面方向を固定し射撃で横を向かないようにする (H)"></button>
            <button class="insp-dir-btn" data-face-angle="${-Math.PI / 2}" title="北向きに固定">↑</button>
            <button class="insp-dir-btn" data-face-angle="${Math.PI / 2}" title="南向きに固定">↓</button>
            <button class="insp-dir-btn" data-face-angle="${Math.PI}" title="西向きに固定">←</button>
            <button class="insp-dir-btn" data-face-angle="0" title="東向きに固定">→</button>
          </div>
          <div class="insp-tactical-row">
            <button id="btn-unit-prio" class="ctrl-btn" style="width:100%;padding:3px 6px;font-size:11px;" title="交戦ターゲットの優先順位を切替 (T)"></button>
          </div>
        </div>
        <div id="insp-dynamic-slot"></div>
        <div class="inspector-actions">
          <button id="btn-unit-move" class="ctrl-btn primary">📍 移動</button>
          <button id="btn-unit-field-upg" class="ctrl-btn accent"></button>
          <button id="btn-unit-retreat" class="ctrl-btn danger"></button>
        </div>
      `;
      const btnSkill = document.getElementById('btn-unit-skill');
      if (btnSkill) btnSkill.onclick = () => this.callbacks.onActivateSkillSelected();
      const btnHold = document.getElementById('btn-unit-hold');
      if (btnHold) btnHold.onclick = () => this.callbacks.onToggleHoldFacing && this.callbacks.onToggleHoldFacing();
      const btnPrio = document.getElementById('btn-unit-prio');
      if (btnPrio) btnPrio.onclick = () => this.callbacks.onCycleTargetPriority && this.callbacks.onCycleTargetPriority();
      this.elInspector.querySelectorAll('.insp-dir-btn').forEach((b) => {
        b.onclick = () => {
          if (this.callbacks.onSetUnitFacing) this.callbacks.onSetUnitFacing(Number(b.dataset.faceAngle));
        };
      });
      document.getElementById('btn-unit-move').onclick = () => this.callbacks.onStartMoveOrder();
      document.getElementById('btn-unit-field-upg').onclick = () => this.callbacks.onFieldUpgradeSelected();
      document.getElementById('btn-unit-retreat').onclick = () => this.callbacks.onRetreatSelected();
    }

    const commBarHtml = ally.pendingOrder
      ? `
        <div class="bar-row">
          <div class="bar-label"><span>通信送信中 (TX)</span><span>残 ${ally.pendingOrder.commRemaining.toFixed(1)}秒</span></div>
          <div class="bar-track"><div class="bar-fill comm" style="width:${Math.round((1 - ally.pendingOrder.commRemaining / ally.pendingOrder.commTotal) * 100)}%"></div></div>
        </div>
      `
      : '';

    const equipStatusHtml = ally.def.setupTime
      ? `<div class="stat-cell"><span>設備状態</span><span>${
          eng.isEquipmentOperational(ally)
            ? '<strong style="color:#22c55e">稼働中</strong>'
            : (ally.movePath.length > 0 ? '<strong style="color:#f59e0b">撤収移動中</strong>' : `<strong style="color:#f59e0b">展開中 ${ally.setupRemaining.toFixed(1)}s</strong>`)
        }</span></div>`
      : '';

    const dec = (t) => (window.TacticalGame.Utils && window.TacticalGame.Utils.decorateTerms)
      ? window.TacticalGame.Utils.decorateTerms(t)
      : t;
    const headerSlot = document.getElementById('insp-header-slot');
    const pMode = window.TacticalGame.getPortraitMode ? window.TacticalGame.getPortraitMode() : 'illust';
    const headerKey = `${ally.id}:${ally.fieldRank}:${refundCost}:${cmd.id}:${cmd.level}:${stats.hasCommanderAura ? stats.auraSourceRank : 'none'}:${pMode}`;
    if (headerSlot && this.lastInspectedHeaderKey !== headerKey) {
      this.lastInspectedHeaderKey = headerKey;
      headerSlot.innerHTML = `
        <div class="unit-title-row">
          <span class="unit-name">${ally.def.icon} ${ally.def.name}${starsStr} ${totalUpg > 0 ? `<small style="color:#c084fc">+${totalUpg}</small>` : ''}</span>
          <span class="unit-badge">${echelonName} (投資${refundCost})</span>
        </div>
        <div class="commander-box">
          <div class="commander-head">
            <div style="display:flex;align-items:center;gap:8px;">
              ${window.TacticalGame.getCommanderPortraitSvg(cmd.id, 34)}
              <span class="commander-name">${cmd.name} (Lv.${cmd.level})</span>
            </div>
            ${stats.isPreferred ? '<span class="match-badge">得意兵科 +15%</span>' : ''}
          </div>
          <div class="skill-line"><span class="skill-name">★ ${cmd.skillName}</span>: ${dec(cmd.skillDesc)}</div>
          ${stats.passive2 ? `<div class="skill-line"><span style="color:#c084fc">◆ ${stats.passive2.name}</span>: ${dec(stats.passive2.desc)}</div>` : ''}
          ${rankInfo.bonusDesc ? `<div class="skill-line"><span style="color:#fde68a">🎖️ ${rankInfo.label}</span>: ${dec(rankInfo.bonusDesc)}</div>` : ''}
          ${stats.hasCommanderAura ? `<div class="skill-line"><span style="color:#fbbf24">⭐ ${stats.auraSourceRank === 'brigadier' ? '准将指揮官オーラ適用中</span>: 火力+10% / 防御+10%' : '中佐指揮官オーラ適用中</span>: 火力+8% / 防御+8%'}</div>` : ''}
          ${stats.item ? `<div class="skill-line"><span style="color:#38bdf8">${stats.item.icon} ${stats.item.name}</span>: ${dec(stats.item.desc)}</div>` : ''}
        </div>
      `;
    }

    const dynSlot = document.getElementById('insp-dynamic-slot');
    if (dynSlot) {
      dynSlot.innerHTML = `
        <div class="bar-group">
          <div class="bar-row">
            <div class="bar-label"><span>耐久力 (HP)</span><span>${Math.ceil(ally.hp)} / ${ally.maxHp}</span></div>
            <div class="bar-track"><div class="bar-fill hp" style="width:${hpPct}%"></div></div>
          </div>
          ${ally.maxAmmo > 0 ? `
          <div class="bar-row">
            <div class="bar-label"><span>残弾薬 (AMMO)</span><span>${Math.floor(ally.ammo)} / ${ally.maxAmmo}</span></div>
            <div class="bar-track"><div class="bar-fill ammo" style="width:${ammoPct}%"></div></div>
          </div>` : ''}
          <div class="bar-row">
            <div class="bar-label"><span>指揮官 EXP</span><span>${cmd.exp} / ${expNeeded}</span></div>
            <div class="bar-track"><div class="bar-fill exp" style="width:${expPct}%"></div></div>
          </div>
          ${commBarHtml}
        </div>
        <div class="stat-grid">
          <div class="stat-cell"><span>実効火力</span><span>${stats.attack > 0 ? stats.attack : '非武装'}</span></div>
          <div class="stat-cell"><span>射程 / 範囲</span><span>${stats.rangeMin > 0 ? `${stats.rangeMin}-` : ''}${stats.rangeMax.toFixed(1)}</span></div>
          <div class="stat-cell"><span>防御補正</span><span>+${stats.defenseBonus}% (${terrain.name})</span></div>
          <div class="stat-cell"><span>移動速度</span><span>${stats.moveSpeed.toFixed(2)} /s</span></div>
          <div class="stat-cell"><span>通信ラグ</span><span>${stats.commDelay.toFixed(2)}秒${stats.radarLinked ? ' 📡' : ''}${stats.isJammed ? ' <strong style="color:#c084fc">⚡妨害</strong>' : ''}</span></div>
          <div class="stat-cell"><span>偵察力/半径</span><span>${stats.reconPower} / ${stats.reconRadius.toFixed(1)}</span></div>
          <div class="stat-cell"><span>命中/回避</span><span>${stats.accuracy}% / ${stats.evasion}%</span></div>
          <div class="stat-cell"><span>クリティカル</span><span>${stats.critChance}%</span></div>
          ${equipStatusHtml}
        </div>
      `;
    }

    // ボタンはDOMを壊さずテキストと活性状態だけ更新
    const btnHold = document.getElementById('btn-unit-hold');
    if (btnHold) {
      btnHold.textContent = ally.holdFacing ? '🔒 射界固定: ON' : '🔓 射界固定: OFF';
      btnHold.classList.toggle('active', Boolean(ally.holdFacing));
    }
    const btnPrio = document.getElementById('btn-unit-prio');
    if (btnPrio) {
      const prioLabels = {
        STANDARD: '🎯 優先目標：標準（最近接）',
        HEAVY: '🛡️ 優先目標：重装甲・BOSS',
        SUPPORT: '📡 優先目標：支援・砲兵（デコイ無視）',
        LOW_HP: '⚡ 優先目標：低HPトドメ',
      };
      btnPrio.textContent = prioLabels[ally.targetPriority || 'STANDARD'] || prioLabels.STANDARD;
      btnPrio.classList.toggle('active', Boolean(ally.targetPriority && ally.targetPriority !== 'STANDARD'));
    }
    const btnSkill = document.getElementById('btn-unit-skill');
    if (btnSkill && activeSk) {
      btnSkill.textContent = skillBtnLabel;
      btnSkill.disabled = !canUseSkill;
      btnSkill.classList.toggle('primary', canUseSkill);
    }
    const btnUpg = document.getElementById('btn-unit-field-upg');
    if (btnUpg) {
      btnUpg.disabled = !canFieldUpg;
      btnUpg.textContent = fieldUpgCost !== null ? `⬆ ${nextEchelonName}(${fieldUpgCost})` : `上限:${rankInfo.maxEchelon}`;
    }
    const btnRet = document.getElementById('btn-unit-retreat');
    if (btnRet) {
      btnRet.textContent = `↩ 撤退(+${refundCost} / CD25s)`;
    }
  }

  // 発見済み敵ユニットの戦術インスペクタ表示
  renderEnemyInspector(enemy) {
    this.lastInspectedKey = `ENEMY:${enemy.id}`;
    const def = enemy.def;
    const hpPct = Math.max(0, Math.round((enemy.hp / def.maxHp) * 100));
    const detLabel = enemy.detectionState === 'FULL'
      ? '<span style="color:#4ade80">完全捕捉 (100%発揮)</span>'
      : '<span style="color:#fbbf24">不完全捕捉 (火力×0.78/命中-20%)</span>';

    let weakHint = '側面(FLANK! +25%)・後方(BACK! +45%)からの包囲が有効';
    if (def.domain === 'air') weakHint = '対空車両・SAM・戦闘機（または携帯対空ミサイル装備）が有効';
    else if (def.isObjective) weakHint = '歩兵攻撃に高耐性(×0.35)！ 牽引砲・自走砲・MLRSが特攻(×1.85)';
    else if (def.isBoss) weakHint = '超兵器BOSS！ 電磁レール弾・重ATGM・側面/後方包囲＋偵察維持が鍵';
    else if (enemy.typeId === 'enemy_tank' || enemy.typeId === 'enemy_old_tank') weakHint = '3すくみ弱点：歩兵系（＋対戦車装備・戦車砲・空爆）が有効';
    else if (enemy.typeId === 'enemy_ifv' || enemy.typeId === 'enemy_technical') weakHint = '3すくみ弱点：戦車系（61式・90式・10式・16式MCV）が有利';
    else if (enemy.typeId === 'enemy_infantry' || enemy.typeId === 'enemy_militia') weakHint = '3すくみ弱点：装甲車/IFV系・榴弾砲が有利';
    else if (enemy.typeId === 'enemy_jammer') weakHint = '周囲の偵察低下＆通信妨害！ 優先撃破推奨';
    else if (enemy.typeId === 'enemy_sam') weakHint = '周囲の味方空爆を-35%軽減！ 地上部隊で先に排除推奨';

    this.elInspector.innerHTML = `
      <div class="unit-title-row">
        <span class="unit-name" style="color:#fca5a5;">🎯 ${def.name}</span>
        <span class="unit-badge" style="border-color:#ef4444;color:#fca5a5;">${def.symbol} / ${def.domain === 'air' ? '航空' : (def.isObjective ? '拠点施設' : '地上')}</span>
      </div>
      <div class="bar-group">
        <div class="bar-row">
          <div class="bar-label"><span>敵耐久力 (HP)</span><span>${Math.ceil(enemy.hp)} / ${def.maxHp}</span></div>
          <div class="bar-track"><div class="bar-fill" style="width:${hpPct}%;background:#ef4444;"></div></div>
        </div>
      </div>
      <div class="stat-grid">
        <div class="stat-cell"><span>捕捉状態</span><span>${detLabel}</span></div>
        <div class="stat-cell"><span>火力 / 射程</span><span>${def.attack || 0} / ${def.range ? def.range.toFixed(1) : '—'}</span></div>
        <div class="stat-cell"><span>装甲値</span><span>${def.armor || 0}</span></div>
        <div class="stat-cell"><span>移動速度</span><span>${def.speed ? def.speed.toFixed(2) : '0.00'} /s</span></div>
        <div class="stat-cell"><span>隠密(ステルス)</span><span>${def.stealth || 0}</span></div>
        <div class="stat-cell"><span>本陣突入ダメ</span><span>${def.hqDamage || 0}</span></div>
      </div>
      <div class="commander-box" style="margin-top:8px;border-color:rgba(248,113,113,0.45);">
        <div class="skill-line"><strong style="color:#fca5a5;">💡 戦術弱点・対策</strong>：${weakHint}</div>
      </div>
    `;
  }

  renderLogs() {
    this.elLog.innerHTML = this.engine.logs
      .map((l) => `<div class="log-entry ${l.type}">[${l.time}] ${l.text}</div>`)
      .join('');
  }

  showResultOverlay() {
    this.resultShown = true;
    const eng = this.engine;
    this.elResultOverlay.classList.remove('hidden');
    const card = this.elResultOverlay.querySelector('.result-card');
    card.classList.toggle('defeat', !eng.victory);

    if (eng.victory) {
      this.elResultBadge.textContent = 'MISSION ACCOMPLISHED';
      this.elResultTitle.textContent = '防衛作戦 成功！';
      this.elResultDesc.textContent = 'すべての敵侵攻部隊を撃破し、自軍本陣を守り抜きました。';
    } else {
      this.elResultBadge.textContent = 'MISSION FAILED';
      this.elResultTitle.textContent = '本陣陥落…';
      this.elResultDesc.textContent = '敵軍の突破を許しました。索敵網と部隊配置を見直して再挑戦してください。';
    }

    // この戦闘に参加した指揮官（出撃編成・空軍・増援）の中から、今戦の獲得EXPが最も多いMVPを選出！
    const participantIds = new Set([
      ...eng.armyRoster.map((r) => r.commanderId),
      ...eng.airSlots.map((s) => s.commanderId),
      ...eng.allies.map((a) => a.commanderId),
      ...Object.keys(eng.battleExpGained || {}),
    ].filter(Boolean));
    const candidates = Array.from(participantIds)
      .map((id) => eng.commanders[id])
      .filter(Boolean);
    const pool = candidates.length > 0 ? candidates : Object.values(eng.commanders);
    const gained = eng.battleExpGained || {};
    const topCmd = pool.sort((a, b) => {
      const diff = (gained[b.id] || 0) - (gained[a.id] || 0);
      if (diff !== 0) return diff;
      return (b.level * 1000 + b.exp) - (a.level * 1000 + a.exp);
    })[0];
    const bonus = eng.clearBonusEarned || 0;
    const sc = eng.scoreResult;
    const scoreHtml = sc
      ? `
        <div class="score-summary">
          <span class="rank-badge rank-${sc.rank} large-rank">RANK ${sc.rank}</span>
          <div>
            <div style="font-size:15px;font-weight:800;color:#f8fafc;">SCORE: ${sc.totalScore.toLocaleString()} pt ${sc.isNewRecord ? '<span style="color:#fbbf24;font-size:11px;">★ NEW RECORD!</span>' : ''}</div>
            <div style="font-size:10px;color:#94a3b8;">本陣:${sc.hqScore} / 無損害:${sc.lossScore} / 撃破:${sc.killScore}${sc.rescueScore > 0 ? ` / 救出:${sc.rescueScore}` : ''}</div>
          </div>
        </div>
      `
      : '';

    const showCont = Boolean(eng.victory && eng.stage.isFinalPart1 && eng.stage.nextContinuousStageId);
    if (this.btnResultContinueFinal) {
      this.btnResultContinueFinal.classList.toggle('hidden', !showCont);
    }
    // 最終2連戦の前半勝利時は司令部へ寄り道できないよう制御（連続突入を徹底）
    if (this.btnResultHq) {
      this.btnResultHq.classList.toggle('hidden', showCont);
    }
    if (this.btnResultCampaignClear) {
      const showClearBtn = Boolean(
        eng.victory &&
        eng.campaignState &&
        eng.campaignState.data.gameMode === 'campaign' &&
        eng.campaignState.data.campaignCleared
      );
      this.btnResultCampaignClear.classList.toggle('hidden', !showClearBtn);
    }

    // Chapter 1 完結（Stage 9 撃破）時の短いエピローグ無線演出
    const ch1EpilogueHtml = (eng.victory && eng.stage.id === 'stage_09')
      ? `
        <div class="briefing-dialogue" style="margin-top:8px;margin-bottom:4px;">
          <div style="font-size:11px;font-weight:800;color:#fde047;margin-bottom:2px;">📡 CHAPTER 1 完結 — 勝利無線</div>
          <div class="dialogue-row">${window.TacticalGame.getCommanderPortraitSvg('cmd_goda', 30)}<div><div class="dialogue-name">剛田 鉄平</div><div class="dialogue-text">「やったぞ！ 試作超兵器を撃破した！ だが敵本土にはまだ“完成型”が建造中のはずだ…」</div></div></div>
          <div class="dialogue-row">${window.TacticalGame.getCommanderPortraitSvg('cmd_kurosawa', 30)}<div><div class="dialogue-name">黒沢 蓮</div><div class="dialogue-text">「ここからは我々の反攻だ！ Chapter 2・敵本土侵攻作戦（Stage 10〜）へ移行する！」</div></div></div>
        </div>
      `
      : '';

    this.elResultStats.innerHTML = `
      ${scoreHtml}
      ${ch1EpilogueHtml}
      <div>撃破敵部隊数: <strong>${eng.kills} 部隊</strong> / 自軍損失: <strong>${eng.allyLosses || 0} 部隊</strong></div>
      <div>残存本陣耐久: <strong>${Math.ceil(eng.hqHp)} / ${eng.hqMaxHp}</strong></div>
      <div>戦闘獲得資金: <strong>+${eng.funds} CR</strong>${bonus > 0 ? ` / クリア報酬: <strong style="color:#22c55e">+${bonus} CR</strong>` : ''}${eng.sealEarned ? ' / <strong style="color:#fbbf24">🎖️昇進辞令書 +1</strong>' : ''}${eng.tier2TicketsEarned ? ` / <strong style="color:#4ade80">🎫Tier2特別換装チケット +${eng.tier2TicketsEarned}枚</strong>` : ''}${eng.tier3BpEarned ? ` / <strong style="color:#38bdf8">📘Tier3設計書 +${eng.tier3BpEarned}</strong>` : ''}</div>
      <div>最優秀指揮官: <strong>${topCmd.name} (Lv.${topCmd.level})</strong></div>
      ${eng.tier2TicketsEarned ? `<div style="color:#86efac;background:rgba(34,197,94,0.12);border:1px solid #22c55e;border-radius:6px;padding:6px 8px;margin-top:6px;font-weight:700;">🎫 Tier 2 特別換装チケットを ${eng.tier2TicketsEarned} 枚獲得！<br><small style="font-weight:400;color:#dcfce7;">司令部の「🧬 兵器開発ツリー」で、手持ちの見習い部隊を未開発でも好きな Tier 2 兵科へ特例換装できます（※増産・Tier 3発展には別途開発が必要）</small></div>` : ''}
      ${eng.stageItemsEarned && eng.stageItemsEarned.length > 0 ? `<div style="color:#fde68a;background:rgba(245,158,11,0.12);border:1px solid #f59e0b;border-radius:6px;padding:6px 8px;margin-top:6px;font-weight:700;">🎒 Tier 1 戦術装備を獲得！ ${eng.stageItemsEarned.map((i) => `${i.icon}${i.shortName}`).join(' / ')}<br><small style="font-weight:400;color:#fef3c7;">司令部の「🎒 装備管理」または「出撃編成」で少尉から装備できます！</small></div>` : ''}
      ${eng.tier4BpEarned && eng.tier4BpEarned.length > 0 ? `<div style="color:#7dd3fc;background:rgba(56,189,248,0.12);border:1px solid #38bdf8;border-radius:6px;padding:6px 8px;margin-top:6px;font-weight:700;">🧬 Tier 4 専用設計書を獲得！ ${eng.tier4BpEarned.map((b) => `【${b.icon} ${b.name}】`).join(' ')}<br><small style="font-weight:400;color:#e0f2fe;">司令部の「兵器開発ツリー」で最上位兵器を開発・換装できます</small></div>` : ''}
      ${eng.alliedSurvivorsCount !== null && eng.alliedSurvivorsCount !== undefined ? `<div style="color:#6ee7b7;background:rgba(16,185,129,0.14);border:1px solid #10b981;border-radius:6px;padding:6px 8px;margin-top:6px;font-weight:700;">🤝 同盟国軍 生存部隊数：${eng.alliedSurvivorsCount} / 4 部隊（最終決戦前半 Stage 14 に援軍参戦！）${eng.krausJoined ? '<br>🎖️ 老将「ヴィクトル・クラウス 准将」（専用装備：守護神の老将勲章）が正式加入しました！' : ''}</div>` : ''}
      ${eng.rareItemEarned ? `<div style="color:#fde047;background:rgba(250,204,21,0.12);border:1px solid #facc15;border-radius:6px;padding:6px 8px;margin-top:6px;font-weight:700;">🎁 非売品レア装備を獲得！ 【${eng.rareItemEarned.icon} ${eng.rareItemEarned.name}】<br><small style="font-weight:400;color:#fef9c3;">${eng.rareItemEarned.desc}</small></div>` : ''}
      ${eng.unlockMessage ? `<div style="color:#fde047;margin-top:6px;font-weight:700;">${eng.unlockMessage}</div>` : ''}
      <div style="color:#38bdf8;margin-top:4px;">✓ 資金・ハイスコア・指揮官の成長は司令部へ自動保存されました</div>
    `;
  }
};
