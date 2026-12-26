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
    this.noiseBufferCache = {};
    this.bgmBus = null;
    this.bgmTimer = null;
    this.bgmNextTime = 0;
    this.bgmStep = 0;
    this.bgmMode = 'NORMAL'; // NORMAL | PREP | NIGHT_STEALTH | CLIMAX | BOSS | BRIEFING
  }

  getOutputNode(ctx) {
    if (!this.masterGain || this.masterGain.context !== ctx) {
      this.masterGain = ctx.createGain();
      this.masterGain.gain.setValueAtTime(this.volume, ctx.currentTime);
      // 同時発音時の音割れ・音圧暴れを抑えるダイナミクスコンプレッサー
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.setValueAtTime(-16, ctx.currentTime);
      comp.knee.setValueAtTime(18, ctx.currentTime);
      comp.ratio.setValueAtTime(4, ctx.currentTime);
      comp.attack.setValueAtTime(0.005, ctx.currentTime);
      comp.release.setValueAtTime(0.15, ctx.currentTime);
      this.masterGain.connect(comp);
      comp.connect(ctx.destination);
    }
    return this.masterGain;
  }

  // BGM専用エフェクトバス（耳に刺さる高域を丸めるローパス＋薄い空間ディレイ残響＋SEより控えめな音量バランス）
  getBgmOutputNode(ctx) {
    const master = this.getOutputNode(ctx);
    if (!this.bgmBus || this.bgmBus.context !== ctx) {
      const input = ctx.createGain();
      input.gain.setValueAtTime(0.72, ctx.currentTime);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(2500, ctx.currentTime);
      lp.Q.setValueAtTime(0.6, ctx.currentTime);

      // 薄いディレイ残響（ドライ音＋広がりのあるウェット音）
      const delay = ctx.createDelay(0.6);
      delay.delayTime.setValueAtTime(0.28, ctx.currentTime);
      const fb = ctx.createGain();
      fb.gain.setValueAtTime(0.22, ctx.currentTime);
      const wet = ctx.createGain();
      wet.gain.setValueAtTime(0.20, ctx.currentTime);

      input.connect(lp);
      lp.connect(master);
      lp.connect(delay);
      delay.connect(fb);
      fb.connect(delay);
      delay.connect(wet);
      wet.connect(master);

      this.bgmBus = input;
    }
    return this.bgmBus;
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

  // 戦況連動・6モード対応 64ステップBGM（Aメロ→Bメロ＋持続コードパッド＋薄ディレイで聴き疲れ軽減）
  startBgm(mode) {
    if (mode) this.bgmMode = mode;
    if (this.bgmMuted) return;
    this.ensureBgmContext();
    if (this.bgmTimer) return;

    // 64ステップ楽曲ライブラリ（Aメロ32＋Bメロ/展開32＋8ステップごとのパッド和音）
    const SONGS = {
      NORMAL: {
        stepSec: 0.215,
        bass: [
          // Aメロ: Am - F - G - Em
          110, 0, 110, 0, 110, 0, 130.8, 0,   87.3, 0, 87.3, 0, 87.3, 0, 110, 0,
          98.0, 0, 98.0, 0, 98.0, 0, 123.5, 0, 82.4, 0, 82.4, 0, 98.0, 0, 110, 0,
          // Bメロ: F - G - Am - E7（解放感＋小休止ブレイク）
          87.3, 0, 87.3, 110, 87.3, 0, 110, 0, 98.0, 0, 98.0, 123.5, 98.0, 0, 123.5, 0,
          110, 0, 130.8, 0, 110, 0, 98.0, 0,   82.4, 0, 0, 0, 98.0, 0, 0, 0,
        ],
        lead: [
          440, 0, 523.3, 0, 587.3, 0, 523.3, 0,  440, 0, 349.2, 0, 440, 0, 0, 0,
          392.0, 0, 493.9, 0, 587.3, 0, 659.3, 0, 587.3, 0, 523.3, 0, 440, 0, 0, 0,
          349.2, 0, 440, 523.3, 659.3, 0, 587.3, 0, 392.0, 0, 493.9, 587.3, 784.0, 0, 659.3, 0,
          523.3, 0, 0, 0, 493.9, 0, 0, 0,        440, 0, 0, 0, 0, 0, 0, 0,
        ],
        pads: [[220, 329.6], [174.6, 261.6], [196, 293.7], [164.8, 246.9], [174.6, 261.6], [196, 293.7], [220, 329.6], [164.8, 246.9]],
        leadType: 'triangle',
        drums: 'march',
      },
      PREP: {
        stepSec: 0.275,
        bass: [
          110, 0, 0, 0, 0, 0, 110, 0,   98.0, 0, 0, 0, 0, 0, 0, 0,
          87.3, 0, 0, 0, 0, 0, 87.3, 0, 82.4, 0, 0, 0, 0, 0, 0, 0,
          110, 0, 0, 0, 0, 0, 130.8, 0, 98.0, 0, 0, 0, 0, 0, 0, 0,
          87.3, 0, 0, 0, 98.0, 0, 0, 0, 110, 0, 0, 0, 0, 0, 0, 0,
        ],
        lead: [
          659.3, 0, 0, 0, 0, 0, 0, 0,   0, 0, 0, 0, 587.3, 0, 0, 0,
          523.3, 0, 0, 0, 0, 0, 0, 0,   0, 0, 0, 0, 493.9, 0, 0, 0,
          659.3, 0, 0, 0, 784.0, 0, 0, 0, 0, 0, 0, 0, 587.3, 0, 0, 0,
          523.3, 0, 0, 0, 0, 0, 0, 0,   440, 0, 0, 0, 0, 0, 0, 0,
        ],
        pads: [[110, 220], [98, 196], [87.3, 174.6], [82.4, 164.8], [110, 220], [98, 196], [87.3, 174.6], [110, 220]],
        leadType: 'sine',
        drums: 'minimal',
      },
      NIGHT_STEALTH: {
        stepSec: 0.23,
        bass: [
          // Cm - Ab - Bb - Gm（クールな夜間電子戦シンセウェーブ）
          65.4, 0, 65.4, 0, 77.8, 0, 65.4, 0,  51.9, 0, 51.9, 0, 65.4, 0, 51.9, 0,
          58.3, 0, 58.3, 0, 65.4, 0, 58.3, 0,  49.0, 0, 49.0, 0, 58.3, 0, 0, 0,
          65.4, 0, 77.8, 0, 98.0, 0, 77.8, 0,  51.9, 0, 65.4, 0, 77.8, 0, 65.4, 0,
          58.3, 0, 65.4, 0, 77.8, 0, 58.3, 0,  49.0, 0, 0, 0, 58.3, 0, 0, 0,
        ],
        lead: [
          392.0, 0, 0, 466.2, 523.3, 0, 0, 0,  311.1, 0, 0, 392.0, 466.2, 0, 0, 0,
          349.2, 0, 0, 392.0, 466.2, 0, 392.0, 0, 293.7, 0, 0, 0, 0, 0, 0, 0,
          523.3, 0, 466.2, 0, 392.0, 0, 311.1, 0, 415.3, 0, 392.0, 0, 311.1, 0, 0, 0,
          466.2, 0, 392.0, 0, 349.2, 0, 0, 0,  392.0, 0, 0, 0, 0, 0, 0, 0,
        ],
        pads: [[130.8, 196], [103.8, 155.6], [116.5, 174.6], [98, 146.8], [130.8, 196], [103.8, 155.6], [116.5, 174.6], [98, 146.8]],
        leadType: 'sine',
        drums: 'stealth',
      },
      CLIMAX: {
        stepSec: 0.175,
        bass: [
          // Dm - Bb - C - A7 → Gm - A7 - Dm - F（最終Wave・反撃の高揚感！）
          73.4, 73.4, 0, 73.4, 87.3, 0, 110, 0,   58.3, 58.3, 0, 58.3, 73.4, 0, 87.3, 0,
          65.4, 65.4, 0, 65.4, 82.4, 0, 98.0, 0,  55.0, 55.0, 0, 65.4, 73.4, 0, 82.4, 0,
          98.0, 98.0, 0, 98.0, 116.5, 0, 98.0, 0, 110, 110, 0, 110, 130.8, 0, 110, 0,
          73.4, 73.4, 87.3, 110, 146.8, 0, 110, 0, 87.3, 0, 98.0, 0, 110, 0, 0, 0,
        ],
        lead: [
          587.3, 0, 659.3, 698.5, 880, 0, 698.5, 0, 587.3, 0, 523.3, 587.3, 698.5, 0, 0, 0,
          523.3, 0, 587.3, 659.3, 784.0, 0, 659.3, 0, 554.4, 0, 659.3, 0, 880, 0, 0, 0,
          784.0, 0, 698.5, 659.3, 587.3, 0, 698.5, 0, 880, 0, 784.0, 698.5, 659.3, 0, 554.4, 0,
          587.3, 0, 698.5, 0, 880, 0, 1046.5, 0, 880, 0, 0, 0, 0, 0, 0, 0,
        ],
        pads: [[146.8, 220], [116.5, 174.6], [130.8, 196], [110, 164.8], [196, 293.7], [220, 329.6], [146.8, 220], [174.6, 261.6]],
        leadType: 'triangle',
        drums: 'intense',
      },
      BOSS: {
        stepSec: 0.165,
        bass: [
          73.4, 73.4, 87.3, 73.4, 73.4, 73.4, 110, 98,   73.4, 73.4, 87.3, 73.4, 65.4, 65.4, 82.4, 98,
          73.4, 73.4, 87.3, 73.4, 73.4, 73.4, 110, 130.8, 116.5, 116.5, 110, 98, 87.3, 82.4, 73.4, 0,
          58.3, 58.3, 73.4, 58.3, 58.3, 58.3, 87.3, 73.4, 65.4, 65.4, 82.4, 65.4, 65.4, 65.4, 98.0, 82.4,
          73.4, 73.4, 87.3, 110, 116.5, 110, 98.0, 87.3,  82.4, 82.4, 73.4, 0, 65.4, 0, 73.4, 0,
        ],
        lead: [
          587.3, 0, 622.3, 587.3, 523.3, 0, 440, 0,    587.3, 0, 698.5, 659.3, 587.3, 0, 523.3, 0,
          880, 0, 784, 698.5, 659.3, 0, 587.3, 659.3,  698.5, 0, 659.3, 587.3, 523.3, 587.3, 0, 0,
          466.2, 0, 523.3, 587.3, 698.5, 0, 587.3, 0,  523.3, 0, 587.3, 659.3, 784.0, 0, 659.3, 0,
          880, 0, 932.3, 880, 784.0, 0, 698.5, 0,      659.3, 0, 587.3, 0, 0, 0, 0, 0,
        ],
        pads: [[146.8, 220], [130.8, 196], [146.8, 220], [116.5, 174.6], [116.5, 174.6], [130.8, 196], [146.8, 220], [164.8, 220]],
        leadType: 'sawtooth',
        drums: 'intense',
      },
      BRIEFING: {
        stepSec: 0.285,
        bass: [
          82.4, 0, 0, 0, 82.4, 0, 98.0, 0,  65.4, 0, 0, 0, 65.4, 0, 73.4, 0,
          73.4, 0, 0, 0, 73.4, 0, 82.4, 0,  61.7, 0, 0, 0, 73.4, 0, 0, 0,
          65.4, 0, 0, 0, 65.4, 0, 73.4, 0,  98.0, 0, 0, 0, 98.0, 0, 82.4, 0,
          110, 0, 0, 0, 98.0, 0, 0, 0,      82.4, 0, 0, 0, 0, 0, 0, 0,
        ],
        lead: [
          329.6, 0, 392.0, 0, 493.9, 0, 0, 0, 261.6, 0, 329.6, 0, 392.0, 0, 0, 0,
          293.7, 0, 370.0, 0, 440.0, 0, 0, 0, 392.0, 0, 329.6, 0, 293.7, 0, 0, 0,
          261.6, 0, 329.6, 0, 392.0, 0, 493.9, 0, 392.0, 0, 329.6, 0, 293.7, 0, 0, 0,
          329.6, 0, 0, 0, 293.7, 0, 0, 0,     246.9, 0, 0, 0, 0, 0, 0, 0,
        ],
        pads: [[164.8, 246.9], [130.8, 196], [146.8, 220], [123.5, 185], [130.8, 196], [196, 246.9], [220, 261.6], [164.8, 246.9]],
        leadType: 'sine',
        drums: 'minimal',
      },
    };

    const songInit = SONGS[this.bgmMode] || SONGS.NORMAL;
    const stepSec = songInit.stepSec;
    const ctxInit = this.ensureBgmContext();
    this.bgmNextTime = ctxInit ? ctxInit.currentTime + 0.04 : 0;

    const scheduleStep = (ctx, out, time) => {
      const song = SONGS[this.bgmMode] || SONGS.NORMAL;
      const step = this.bgmStep % 64;
      const isMinimal = song.drums === 'minimal';
      const isIntense = song.drums === 'intense';
      const isStealth = song.drums === 'stealth';

      // 0. 持続コードパッド（8ステップごとに温かい2音和音を鳴らし、空間の厚みと聴きやすさを付与）
      if (step % 8 === 0 && song.pads) {
        const chord = song.pads[Math.floor(step / 8) % song.pads.length];
        const padDur = song.stepSec * 7.8;
        chord.forEach((freq) => {
          const pOsc = ctx.createOscillator();
          const pGain = ctx.createGain();
          pOsc.type = 'sine';
          pOsc.frequency.setValueAtTime(freq, time);
          pGain.gain.setValueAtTime(0.001, time);
          pGain.gain.linearRampToValueAtTime(isMinimal ? 0.028 : 0.022, time + 0.25);
          pGain.gain.exponentialRampToValueAtTime(0.001, time + padDur);
          pOsc.connect(pGain);
          pGain.connect(out);
          pOsc.start(time);
          pOsc.stop(time + padDur + 0.04);
        });
      }

      // 1. キックドラム
      if ((!isMinimal && (step % 4 === 0 || (isIntense && step % 8 === 6))) || (isMinimal && step % 8 === 0)) {
        const kOsc = ctx.createOscillator();
        const kGain = ctx.createGain();
        kOsc.type = 'sine';
        kOsc.frequency.setValueAtTime(isMinimal ? 82 : (isStealth ? 95 : 112), time);
        kOsc.frequency.exponentialRampToValueAtTime(34, time + 0.11);
        kGain.gain.setValueAtTime(isMinimal ? 0.045 : (isIntense ? 0.10 : 0.085), time);
        kGain.gain.exponentialRampToValueAtTime(0.001, time + 0.13);
        kOsc.connect(kGain);
        kGain.connect(out);
        kOsc.start(time);
        kOsc.stop(time + 0.14);
      }

      // 2. スネア＆ハイハット（キャッシュ済みノイズバッファ再利用）
      if (!isMinimal && !isStealth && step % 4 === 2) {
        const sn = ctx.createBufferSource();
        sn.buffer = this.createNoiseBuffer(ctx, 0.08);
        const sf = ctx.createBiquadFilter();
        sf.type = 'bandpass';
        sf.frequency.setValueAtTime(1600, time);
        const sg = ctx.createGain();
        sg.gain.setValueAtTime(isIntense ? 0.05 : 0.04, time);
        sg.gain.exponentialRampToValueAtTime(0.001, time + 0.08);
        sn.connect(sf);
        sf.connect(sg);
        sg.connect(out);
        sn.start(time);
      } else if (step % 2 === 1 && (!isMinimal || step % 4 === 3)) {
        const hh = ctx.createBufferSource();
        hh.buffer = this.createNoiseBuffer(ctx, 0.03);
        const hf = ctx.createBiquadFilter();
        hf.type = 'highpass';
        hf.frequency.setValueAtTime(5800, time);
        const hg = ctx.createGain();
        hg.gain.setValueAtTime(isMinimal ? 0.010 : (isStealth ? 0.018 : 0.016), time);
        hg.gain.exponentialRampToValueAtTime(0.001, time + 0.03);
        hh.connect(hf);
        hf.connect(hg);
        hg.connect(out);
        hh.start(time);
      }

      // 3. シンセベース（低域中心の丸いフィルタリング）
      const bFreq = song.bass[step];
      if (bFreq > 0) {
        const bOsc = ctx.createOscillator();
        const bFilter = ctx.createBiquadFilter();
        const bGain = ctx.createGain();
        bOsc.type = (isMinimal || isStealth) ? 'triangle' : 'sawtooth';
        bOsc.frequency.setValueAtTime(bFreq, time);
        bFilter.type = 'lowpass';
        bFilter.frequency.setValueAtTime(isIntense ? 440 : (isMinimal ? 240 : 320), time);
        bGain.gain.setValueAtTime(isMinimal ? 0.048 : 0.056, time);
        bGain.gain.exponentialRampToValueAtTime(0.001, time + (isMinimal ? 0.42 : 0.19));
        bOsc.connect(bFilter);
        bFilter.connect(bGain);
        bGain.connect(out);
        bOsc.start(time);
        bOsc.stop(time + (isMinimal ? 0.45 : 0.21));
      }

      // 4. 戦術リードメロディ（アタックを少し柔らかくして耳への刺さりを防止）
      const lFreq = song.lead[step];
      if (lFreq > 0) {
        const lOsc = ctx.createOscillator();
        const lFilter = ctx.createBiquadFilter();
        const lGain = ctx.createGain();
        lOsc.type = song.leadType || 'triangle';
        lOsc.frequency.setValueAtTime(lFreq, time);
        lFilter.type = 'lowpass';
        lFilter.frequency.setValueAtTime(song.leadType === 'sawtooth' ? 1250 : 1450, time);
        const peak = song.leadType === 'sawtooth' ? 0.040 : (isMinimal ? 0.036 : 0.048);
        const dur = isMinimal ? 0.46 : 0.28;
        lGain.gain.setValueAtTime(0.001, time);
        lGain.gain.linearRampToValueAtTime(peak, time + 0.02);
        lGain.gain.exponentialRampToValueAtTime(0.001, time + dur);
        lOsc.connect(lFilter);
        lFilter.connect(lGain);
        lGain.connect(out);
        lOsc.start(time);
        lOsc.stop(time + dur + 0.03);
      }

      this.bgmStep += 1;
    };

    // Web Audio currentTime ベースのルックアヘッドスケジューリング（タブ復帰時のリズム崩れ防止）
    this.bgmTimer = setInterval(() => {
      if (this.bgmMuted) return;
      const ctx = this.ensureBgmContext();
      if (!ctx || ctx.state !== 'running') return;
      const out = this.getBgmOutputNode(ctx);
      if (this.bgmNextTime < ctx.currentTime - 0.15) {
        this.bgmNextTime = ctx.currentTime + 0.03;
      }
      while (this.bgmNextTime < ctx.currentTime + 0.12) {
        const curSong = SONGS[this.bgmMode] || SONGS.NORMAL;
        scheduleStep(ctx, out, this.bgmNextTime);
        this.bgmNextTime += curSong.stepSec;
      }
    }, 30);
  }

  setBgmMode(mode) {
    if (this.bgmMode === mode && !this.pendingBgmMode) return;
    if (this.pendingBgmMode === mode) return;
    if (!this.bgmTimer) {
      this.bgmMode = mode;
      this.pendingBgmMode = null;
      return;
    }
    // ブツ切りを防ぐため、BGMバスを短くフェードアウト→モード切替→フェードイン
    this.pendingBgmMode = mode;
    const ctx = this.ctx;
    if (ctx && this.bgmBus && ctx.state === 'running') {
      const now = ctx.currentTime;
      const g = this.bgmBus.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(Math.max(0.001, g.value), now);
      g.linearRampToValueAtTime(0.05, now + 0.14);
      clearTimeout(this.bgmSwitchTimer);
      this.bgmSwitchTimer = setTimeout(() => {
        this.bgmMode = mode;
        this.pendingBgmMode = null;
        this.bgmStep = 0;
        if (this.ctx && this.bgmBus) {
          const t = this.ctx.currentTime;
          this.bgmBus.gain.cancelScheduledValues(t);
          this.bgmBus.gain.setValueAtTime(0.05, t);
          this.bgmBus.gain.linearRampToValueAtTime(0.72, t + 0.22);
        }
      }, 145);
    } else {
      this.bgmMode = mode;
      this.pendingBgmMode = null;
      this.bgmStep = 0;
    }
  }

  stopBgm() {
    clearTimeout(this.bgmSwitchTimer);
    this.pendingBgmMode = null;
    if (this.ctx && this.bgmBus) {
      const t = this.ctx.currentTime;
      this.bgmBus.gain.cancelScheduledValues(t);
      this.bgmBus.gain.setValueAtTime(0.72, t);
    }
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

  // ノイズバッファ生成（キャッシュ再利用でGC負荷を削減）
  createNoiseBuffer(ctx, duration) {
    const key = `${ctx.sampleRate}_${Math.round(duration * 100)}`;
    if (this.noiseBufferCache && this.noiseBufferCache[key]) {
      return this.noiseBufferCache[key];
    }
    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    if (!this.noiseBufferCache) this.noiseBufferCache = {};
    this.noiseBufferCache[key] = buffer;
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
