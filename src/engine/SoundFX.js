// Web Audio API による戦術効果音シンセサイザー（外部音声ファイル不要）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.SoundFX = class SoundFX {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.muted = false;     // SEミュート
    this.bgmMuted = false;  // BGMミュート
    this.volume = 0.7;      // マスター音量 (0.0〜1.0)
    try {
      const savedVol = localStorage.getItem('tactical_command_vol_v1');
      if (savedVol !== null && !Number.isNaN(Number(savedVol))) {
        this.volume = Math.max(0, Math.min(1, Number(savedVol)));
      }
    } catch (e) { /* 無視 */ }
    this.lastPlayed = {};
    this.bgmTimer = null;
    this.bgmStep = 0;
    this.bgmMode = 'NORMAL'; // NORMAL | BOSS | BRIEFING
  }

  getOutputNode(ctx) {
    if (!this.masterGain || this.masterGain.context !== ctx) {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume, ctx.currentTime);
      this.masterGain.connect(ctx.destination);
    }
    return this.masterGain;
  }

  setVolume(vol) {
    this.volume = Math.max(0, Math.min(1, vol));
    try {
      localStorage.setItem('tactical_command_vol_v1', String(this.volume));
    } catch (e) { /* 無視 */ }
    if (this.ctx && this.masterGain) {
      this.masterGain.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    }
  }

  // BGM専用AudioContext取得（SEがミュートでもBGM単独再生可能）
  ensureBgmContext() {
    if (this.bgmMuted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  // 戦術シミュレーション風マルチトラックBGMの開始（ドラム＋ベース＋リードメロディ）
  startBgm(mode) {
    if (mode) this.bgmMode = mode;
    if (this.bgmMuted) return;
    this.ensureBgmContext();
    if (this.bgmTimer) return;

    // 32ステップ（8分音符ベース）の戦術テーマ（Am - F - G - Em 進行）
    const bassNormal = [
      110, 110, 0, 110, 110, 0, 130.8, 110,
      87.3, 87.3, 0, 87.3, 87.3, 0, 110, 87.3,
      98.0, 98.0, 0, 98.0, 98.0, 0, 123.5, 98.0,
      82.4, 82.4, 0, 82.4, 98.0, 0, 123.5, 98.0,
    ];
    const leadNormal = [
      440, 0, 523.3, 587.3, 659.3, 0, 587.3, 523.3,
      440, 0, 349.2, 440, 523.3, 0, 440, 0,
      392.0, 0, 493.9, 587.3, 659.3, 0, 784.0, 659.3,
      587.3, 0, 523.3, 493.9, 440, 0, 0, 0,
    ];

    // 超兵器BOSS戦用の緊迫した重厚リフ（Dm進行）
    const bassBoss = [
      73.4, 73.4, 87.3, 73.4, 73.4, 73.4, 110, 98,
      73.4, 73.4, 87.3, 73.4, 65.4, 65.4, 82.4, 98,
      73.4, 73.4, 87.3, 73.4, 73.4, 73.4, 110, 130.8,
      116.5, 116.5, 110, 98, 87.3, 82.4, 73.4, 0,
    ];
    const leadBoss = [
      587.3, 0, 622.3, 587.3, 523.3, 0, 440, 0,
      587.3, 0, 698.5, 659.3, 587.3, 0, 523.3, 0,
      880, 0, 784, 698.5, 659.3, 0, 587.3, 659.3,
      698.5, 0, 659.3, 587.3, 523.3, 587.3, 0, 0,
    ];

    // 司令部・ブリーフィング用の落ち着いた戦術シンセ（Em - C - D - Bm 進行）
    const bassBriefing = [
      82.4, 0, 0, 0, 82.4, 0, 98.0, 0,
      65.4, 0, 0, 0, 65.4, 0, 73.4, 0,
      73.4, 0, 0, 0, 73.4, 0, 82.4, 0,
      61.7, 0, 0, 0, 73.4, 0, 0, 0,
    ];
    const leadBriefing = [
      329.6, 0, 392.0, 0, 493.9, 0, 0, 0,
      261.6, 0, 329.6, 0, 392.0, 0, 0, 0,
      293.7, 0, 370.0, 0, 440.0, 0, 0, 0,
      392.0, 0, 329.6, 0, 293.7, 0, 0, 0,
    ];

    const tickMs = this.bgmMode === 'BOSS' ? 165 : (this.bgmMode === 'BRIEFING' ? 285 : 210);
    this.bgmTimer = setInterval(() => {
      if (this.bgmMuted) return;
      const ctx = this.ensureBgmContext();
      if (!ctx) return;
      const out = this.getOutputNode(ctx);
      const now = ctx.currentTime;
      const step = this.bgmStep % 32;
      const isBoss = this.bgmMode === 'BOSS';
      const isBrief = this.bgmMode === 'BRIEFING';

      const bassSeq = isBoss ? bassBoss : (isBrief ? bassBriefing : bassNormal);
      const leadSeq = isBoss ? leadBoss : (isBrief ? leadBriefing : leadNormal);

      // 1. キックドラム（4拍子マーチ、ブリーフィングは控えめ）
      if ((!isBrief && (step % 4 === 0 || (isBoss && step % 8 === 6))) || (isBrief && step % 8 === 0)) {
        const kOsc = ctx.createOscillator();
        const kGain = ctx.createGain();
        kOsc.type = 'sine';
        kOsc.frequency.setValueAtTime(isBrief ? 88 : 115, now);
        kOsc.frequency.exponentialRampToValueAtTime(34, now + 0.11);
        kGain.gain.setValueAtTime(isBrief ? 0.055 : 0.11, now);
        kGain.gain.exponentialRampToValueAtTime(0.001, now + 0.13);
        kOsc.connect(kGain);
        kGain.connect(out);
        kOsc.start(now);
        kOsc.stop(now + 0.14);
      }

      // 2. スネア＆ハイハット（ブリーフィング時は静かなハイハットのみ）
      if (!isBrief && step % 4 === 2) {
        const sn = ctx.createBufferSource();
        sn.buffer = this.createNoiseBuffer(ctx, 0.08);
        const sf = ctx.createBiquadFilter();
        sf.type = 'highpass';
        sf.frequency.setValueAtTime(1200, now);
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(0.055, now);
        sg.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
        sn.connect(sf);
        sf.connect(sg);
        sg.connect(out);
        sn.start(now);
      } else if (step % 2 === 1 && (!isBrief || step % 4 === 3)) {
        const hh = ctx.createBufferSource();
        hh.buffer = this.createNoiseBuffer(ctx, 0.03);
        const hf = ctx.createBiquadFilter();
        hf.type = 'highpass';
        hf.frequency.setValueAtTime(5500, now);
        const hg = ctx.createGain();
        hg.gain.setValueAtTime(isBrief ? 0.012 : 0.022, now);
        hg.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
        hh.connect(hf);
        hf.connect(hg);
        hg.connect(out);
        hh.start(now);
      }

      // 3. シンセベース
      const bFreq = bassSeq[step];
      if (bFreq > 0) {
        const bOsc = ctx.createOscillator();
        const bFilter = ctx.createBiquadFilter();
        const bGain = ctx.createGain();
        bOsc.type = isBrief ? 'triangle' : 'sawtooth';
        bOsc.frequency.setValueAtTime(bFreq, now);
        bFilter.type = 'lowpass';
        bFilter.frequency.setValueAtTime(isBoss ? 520 : (isBrief ? 280 : 380), now);
        bGain.gain.setValueAtTime(isBrief ? 0.055 : 0.068, now);
        bGain.gain.exponentialRampToValueAtTime(0.001, now + (isBrief ? 0.45 : 0.19));
        bOsc.connect(bFilter);
        bFilter.connect(bGain);
        bGain.connect(out);
        bOsc.start(now);
        bOsc.stop(now + (isBrief ? 0.48 : 0.20));
      }

      // 4. 戦術リードメロディ（ブラス・シンセ風）
      const lFreq = leadSeq[step];
      if (lFreq > 0) {
        const lOsc = ctx.createOscillator();
        const lFilter = ctx.createBiquadFilter();
        const lGain = ctx.createGain();
        lOsc.type = isBoss ? 'sawtooth' : (isBrief ? 'sine' : 'triangle');
        lOsc.frequency.setValueAtTime(lFreq, now);
        lFilter.type = 'lowpass';
        lFilter.frequency.setValueAtTime(isBrief ? 1100 : 1600, now);
        lGain.gain.setValueAtTime(isBoss ? 0.052 : (isBrief ? 0.042 : 0.062), now);
        lGain.gain.exponentialRampToValueAtTime(0.001, now + (isBrief ? 0.48 : 0.28));
        lOsc.connect(lFilter);
        lFilter.connect(lGain);
        lGain.connect(out);
        lOsc.start(now);
        lOsc.stop(now + (isBrief ? 0.50 : 0.30));
      }

      this.bgmStep += 1;
    }, tickMs);
  }

  setBgmMode(mode) {
    if (this.bgmMode === mode) return;
    this.bgmMode = mode;
    if (this.bgmTimer) {
      this.stopBgm();
      this.startBgm(mode);
    }
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  toggleBgmMute() {
    this.bgmMuted = !this.bgmMuted;
    if (this.bgmMuted) this.stopBgm();
    return this.bgmMuted;
  }

  // 最初のユーザー操作時にAudioContextを初期化・再開
  ensureContext() {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  // 短時間の多重発音を抑制（スロットリング）
  canPlay(key, minIntervalMs) {
    const now = performance.now();
    if (this.lastPlayed[key] && now - this.lastPlayed[key] < minIntervalMs) {
      return false;
    }
    this.lastPlayed[key] = now;
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  // ノイズバッファ生成（爆発・砲撃用）
  createNoiseBuffer(ctx, duration) {
    const bufferSize = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  // 射撃音（兵科別）
  playGunshot(kind) {
    if (!this.canPlay(`gun_${kind}`, 75)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    if (kind === 'artillery' || kind === 'cannon') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(kind === 'artillery' ? 110 : 150, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + (kind === 'artillery' ? 0.28 : 0.18));
      gain.gain.setValueAtTime(kind === 'artillery' ? 0.22 : 0.16, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + (kind === 'artillery' ? 0.30 : 0.20));
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.32);
    } else if (kind === 'missile') {
      const noise = ctx.createBufferSource();
      noise.buffer = this.createNoiseBuffer(ctx, 0.18);
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(3200, now + 0.16);
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.09, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      noise.connect(filter);
      filter.connect(gain);
      gain.connect(out);
      noise.start(now);
    } else {
      // 小銃・機関砲
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(420 + Math.random() * 80, now);
      osc.frequency.exponentialRampToValueAtTime(95, now + 0.06);
      gain.gain.setValueAtTime(0.055, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.065);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now);
      osc.stop(now + 0.07);
    }
  }

  // 爆発音
  playExplosion(isBig) {
    if (!this.canPlay('explosion', 85)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);
    const dur = isBig ? 0.42 : 0.22;

    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, dur);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(isBig ? 520 : 800, now);
    filter.frequency.exponentialRampToValueAtTime(70, now + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(isBig ? 0.26 : 0.13, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now);
  }

  // MISS（回避）音
  playMiss() {
    if (!this.canPlay('miss', 90)) return;
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(620, now);
    osc.frequency.exponentialRampToValueAtTime(260, now + 0.09);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    osc.connect(gain);
    gain.connect(out);
    osc.start(now);
    osc.stop(now + 0.1);
  }

  // 通信送信（TX）ビープ
  playCommTx() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);
    [980, 1240].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.06);
      gain.gain.setValueAtTime(0.07, now + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.06 + 0.05);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + i * 0.06);
      osc.stop(now + i * 0.06 + 0.055);
    });
  }

  // 了解（ROGER）音
  playCommRoger() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);
    [880, 1320].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.07);
      gain.gain.setValueAtTime(0.08, now + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.07 + 0.08);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + i * 0.07);
      osc.stop(now + i * 0.07 + 0.085);
    });
  }

  // 航空機スクランブル発進音
  playAirLaunch() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);
    const noise = ctx.createBufferSource();
    noise.buffer = this.createNoiseBuffer(ctx, 0.45);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(300, now);
    filter.frequency.exponentialRampToValueAtTime(1800, now + 0.42);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(out);
    noise.start(now);
  }

  // アクティブスキル発動音
  playSkill() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);
    [523, 659, 784, 1046].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + i * 0.045);
      gain.gain.setValueAtTime(0.11, now + i * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.045 + 0.22);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + i * 0.045);
      osc.stop(now + i * 0.045 + 0.24);
    });
  }

  // レベルアップ・昇進ファンファーレ
  playLevelUp() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);
    [587, 740, 880, 1175].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + i * 0.08);
      gain.gain.setValueAtTime(0.07, now + i * 0.08);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.08 + 0.24);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + i * 0.08);
      osc.stop(now + i * 0.08 + 0.25);
    });
  }

  // 緊急警報音
  playAlert() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);
    [0, 0.22].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(640, now + offset);
      osc.frequency.linearRampToValueAtTime(480, now + offset + 0.16);
      gain.gain.setValueAtTime(0.09, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.18);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + offset);
      osc.stop(now + offset + 0.19);
    });
  }

  // 救出成功チャイム
  playRescue() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);
    [659, 880, 1046, 1318].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0.12, now + i * 0.09);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.26);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.28);
    });
  }

  // 作戦開始・進軍ラッパ（ビューグルコール：ソ-ド-ミ-ソー！ ミ-ソーー！）
  playChargeBugle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    const notes = [
      { f: 392.00, t: 0.00, d: 0.11, v: 0.12 }, // G4
      { f: 523.25, t: 0.11, d: 0.11, v: 0.13 }, // C5
      { f: 659.25, t: 0.22, d: 0.11, v: 0.14 }, // E5
      { f: 783.99, t: 0.33, d: 0.24, v: 0.16 }, // G5
      { f: 659.25, t: 0.59, d: 0.12, v: 0.14 }, // E5
      { f: 783.99, t: 0.72, d: 0.42, v: 0.17 }, // G5 (ロング)
    ];

    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      // 金管ラッパらしい明るい倍音フィルタ
      flt.type = 'bandpass';
      flt.frequency.setValueAtTime(n.f * 2.1, now + n.t);
      flt.Q.setValueAtTime(1.2, now + n.t);

      gain.gain.setValueAtTime(0.001, now + n.t);
      gain.gain.linearRampToValueAtTime(n.v, now + n.t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);

      osc.connect(flt);
      flt.connect(gain);
      gain.connect(out);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.03);
    });
  }

  // マップクリア・作戦成功 勝利ファンファーレ（軍楽ブラス＆和音＆スネアロール）
  playVictoryFanfare() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);

    // リード旋律（タ・タ・タ・ター！ タ・ターーン！！）
    const notes = [
      { f: 523.25, t: 0.00, d: 0.14, v: 0.13 }, // C5
      { f: 659.25, t: 0.14, d: 0.14, v: 0.13 }, // E5
      { f: 783.99, t: 0.28, d: 0.14, v: 0.14 }, // G5
      { f: 1046.5, t: 0.42, d: 0.34, v: 0.16 }, // C6
      { f: 783.99, t: 0.80, d: 0.16, v: 0.13 }, // G5
      { f: 1046.5, t: 0.98, d: 0.95, v: 0.18 }, // C6 (ロング)
    ];

    // 和音ブラスパッド（フィニッシュの C-E-G-C 和音）
    const chord = [261.63, 329.63, 392.0, 523.25, 659.25];

    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(2200, now + n.t);
      gain.gain.setValueAtTime(0.001, now + n.t);
      gain.gain.linearRampToValueAtTime(n.v, now + n.t + 0.025);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(flt);
      flt.connect(gain);
      gain.connect(out);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.03);
    });

    // フィニッシュ和音（0.98秒〜1.95秒）
    chord.forEach((f) => {
      const osc = ctx.createOscillator();
      const flt = ctx.createBiquadFilter();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + 0.98);
      flt.type = 'lowpass';
      flt.frequency.setValueAtTime(1600, now + 0.98);
      gain.gain.setValueAtTime(0.001, now + 0.98);
      gain.gain.linearRampToValueAtTime(0.06, now + 1.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 1.98);
      osc.connect(flt);
      flt.connect(gain);
      gain.connect(out);
      osc.start(now + 0.98);
      osc.stop(now + 2.0);
    });

    // 軍楽スネアアクセント
    [0.0, 0.14, 0.28, 0.42, 0.80, 0.98].forEach((t, idx) => {
      const sn = ctx.createBufferSource();
      sn.buffer = this.createNoiseBuffer(ctx, idx === 5 ? 0.16 : 0.07);
      const sf = ctx.createBiquadFilter();
      sf.type = 'highpass';
      sf.frequency.setValueAtTime(1300, now + t);
      const sg = ctx.createGain();
      sg.gain.setValueAtTime(idx === 5 ? 0.09 : 0.055, now + t);
      sg.gain.exponentialRampToValueAtTime(0.001, now + t + (idx === 5 ? 0.16 : 0.07));
      sn.connect(sf);
      sf.connect(sg);
      sg.connect(out);
      sn.start(now + t);
    });
  }

  // 作戦失敗（本陣陥落）ジングル
  playDefeatJingle() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);
    const notes = [
      { f: 392.0, t: 0.0, d: 0.25 },
      { f: 349.23, t: 0.26, d: 0.25 },
      { f: 311.13, t: 0.52, d: 0.28 },
      { f: 261.63, t: 0.82, d: 0.65 },
    ];
    notes.forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      gain.gain.setValueAtTime(0.11, now + n.t);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.03);
    });
  }

  // ショップ購入・売却・開発時の「チャリン♪」コイン音
  playCashRegister() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const out = this.getOutputNode(ctx);
    // 高音の金属コイン2連響き（B5 → E6）
    [
      { f: 987.77, t: 0.00, d: 0.09, v: 0.13 },
      { f: 1318.51, t: 0.065, d: 0.24, v: 0.15 },
    ].forEach((n) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(n.f, now + n.t);
      gain.gain.setValueAtTime(0.001, now + n.t);
      gain.gain.linearRampToValueAtTime(n.v, now + n.t + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.d);
      osc.connect(gain);
      gain.connect(out);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.d + 0.02);
    });
  }
};
