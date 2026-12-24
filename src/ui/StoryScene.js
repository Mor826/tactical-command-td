// オープニング＆エンディング シネマティック演出モーダル（スライド送り・SKIP対応）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.StoryScene = class StoryScene {
  constructor() {
    this.elRoot = document.getElementById('story-scene-modal');
    this.slides = [];
    this.index = 0;
    this.onComplete = null;
    this.mode = 'OPENING'; // OPENING | ENDING
    this.finalBtnLabel = '▶ 作戦へ進む';
  }

  isOpen() {
    return this.elRoot && !this.elRoot.classList.contains('hidden');
  }

  // ===== オープニング（キャンペーン新規開始時） =====
  playOpening(onComplete) {
    this.mode = 'OPENING';
    this.onComplete = onComplete || null;
    this.finalBtnLabel = '▶ OPERATION 01 へ出撃';
    this.slides = [
      {
        eyebrow: 'PROLOGUE 01 / WORLDLINE-B [JPN] — REAR GUARD BASE',
        title: '左遷された司令官と、後方警備基地',
        theme: 'blue',
        paragraphs: [
          'あなたは、旧幕府・地方傍流の家系ゆえに中央軍閥から干され、無駄に階級だけ高いまま後方の訓練・警備基地へ左遷されていた司令官である。',
          'この基地の主任務は新兵の訓練と周辺警備。配備されているのも軽装の警備班、野戦支援班、そして武装も心許ない T-4 練習機のみ。',
          '誰もが「ここが戦場になることなどない」と思っていた——その日までは。',
        ],
      },
      {
        eyebrow: 'PROLOGUE 02 / SUDDEN INVASION',
        title: '超兵器による電撃侵略',
        theme: 'red',
        paragraphs: [
          'ある日、近隣国が極秘裏に開発していた「超兵器」を前面に押し立て、周辺国への電撃侵略を開始した。',
          '常識外れの火力と装甲の前に、国境の前線防衛網は次々と突破され、正規軍の指揮系統は深刻な混乱に陥る。',
          '戦火は予想を遥かに超える速度で、内陸部へと迫っていた。',
        ],
      },
      {
        eyebrow: 'PROLOGUE 03 / INFILTRATION',
        title: '基地周辺への浸透と、皮肉な指揮権',
        theme: 'amber',
        paragraphs: [
          'ついに敵の先遣部隊が、あなたの守る後方基地の周辺にまで浸透を開始した。',
          '前線との連絡が途絶える中、この戦区で最も高い階級を持つ将校は——皮肉にも、左遷されていたはずのあなた自身だった。',
          '後退してくる正規軍の戦車隊・航空隊を束ね、反撃の足掛かりを築けるのはあなたしかいない。',
        ],
      },
      {
        eyebrow: 'PROLOGUE 04 / EMERGENCY ORDER',
        title: '緊急防衛命令',
        theme: 'blue',
        paragraphs: [
          '手元にあるのは軽装の警備部隊と練習機だけ。だが、ここを落とされれば後方は総崩れとなる。',
        ],
        dialogues: [
          { cmdId: 'cmd_kurosawa', name: '黒沢 蓮', text: '敵先遣隊が基地外周へ接近中です！ 軽装部隊しかありませんが、司令官、まずは本陣周辺で防衛線を固めましょう！' },
          { cmdId: 'cmd_minase', name: '水瀬 栞', text: '前線から後退中の正規部隊にも救援要請を発信しました。合流すれば司令官の指揮下へ入ります。……ここを耐え抜けば、必ず反撃できます！' },
        ],
      },
    ];
    this.index = 0;
    this.show();
  }

  // ===== Chapter 1 完結 → Chapter 2 開幕 幕間（Stage 9 撃破後） =====
  playChapter1Clear(onComplete) {
    this.mode = 'CH1_CLEAR';
    this.onComplete = onComplete || null;
    this.finalBtnLabel = '▶ CHAPTER 2 司令部へ進む';
    this.slides = [
      {
        eyebrow: 'CHAPTER 1 CLEARED / INTERLUDE 01',
        title: '試作超兵器撃破——だが、国内は混乱の極みに',
        theme: 'blue',
        paragraphs: [
          '試作超兵器「アイアン・リヴァイアサン」の撃破により、敵国の第一次侵攻はいったん食い止められた。',
          'しかし、緒戦で前線が突破された影響は大きく、自国内の指揮系統と兵站網はいまも深刻な混乱状態にある。',
          '辛うじて本土の崩壊は免れたものの、戦局は依然として予断を許さなかった。',
        ],
      },
      {
        eyebrow: 'INTERLUDE 02 / THE SECOND WAVE',
        title: '生産能力を断たねば、2度目は耐えられない',
        theme: 'red',
        paragraphs: [
          '偵察・情報部の分析により、敵国がすでに完成型超兵器の量産体制に入っていることが判明した。',
          '敵の超兵器生産能力を根絶しなければ、次に本格的な侵攻を受けた時、疲弊した自国はもう耐えられない。',
          '守り続けるだけでは未来はない——敵本土への反攻が不可欠だった。',
        ],
      },
      {
        eyebrow: 'INTERLUDE 03 / THE LAST COHESIVE FORCE',
        title: '国内で最も統制の取れた部隊',
        theme: 'amber',
        paragraphs: [
          '国内の残存部隊を見渡したとき、最も統制が取れ、実戦を勝ち抜いて戦力を維持していたのは——皮肉にも、中央から干され左遷されていたあなたが率いる後方基地の部隊だった。',
          '軍令部の辞令には「法の下の平等に基づく実力抜擢」と美辞麗句が並んでいたが、実態は中央軍閥が自派の無傷な精鋭を温存するため、最も危険な敵本土最前線へ傍流のあなたを押し付けたに過ぎない。',
          '軍令部より極秘の特命が下る。「150年前の軍制改革以来の盟友たる同盟国軍が、敵本土への大規模反攻作戦を立案している。貴官の部隊は即座に合流し、これに協力せよ」',
        ],
      },
      {
        eyebrow: 'CHAPTER 2 START / COUNTEROFFENSIVE',
        title: '反攻作戦・同盟国軍との共闘へ',
        theme: 'gold',
        paragraphs: [
          'Tier 3 汎用開発設計書の調達ルートも解放され、部隊はさらなる強化段階へ入る。',
        ],
        dialogues: [
          { cmdId: 'cmd_kurosawa', name: '黒沢 蓮', text: '旧賊軍扱いされてた俺たち後方警備隊が、いまや反攻作戦の切り札か……やってやろうぜ、司令官！' },
          { cmdId: 'cmd_goda', name: '剛田 鉄平', text: '同盟国と連携して敵の超兵器工場を叩き潰すんだな！ 新型兵器の配備も進めて乗り込もうぜ！' },
          { cmdId: 'cmd_minase', name: '水瀬 栞', text: '同盟国軍のクラウス准将と通信接続完了。もし150年前の維新が違う形だったら、こんな硬派な共闘もなかったかもですね……Chapter 2、発令します！' },
        ],
      },
    ];
    this.index = 0;
    this.show();
  }

  // ===== エンディング（キャンペーン完全制圧時） =====
  playEnding(campaignState, onComplete) {
    this.mode = 'ENDING';
    this.onComplete = onComplete || null;
    this.finalBtnLabel = '🏆 総合評価・ランキング登録へ';

    const data = campaignState ? campaignState.data : null;
    const diffCfg = campaignState ? campaignState.getDifficultyConfig() : { label: 'NORMAL', color: '#38bdf8' };
    const sorties = (data && data.sortieCount) || 15;
    const cycle = (data && data.ngPlusCycle) || 1;
    const rareCount = (data && data.ownedItems)
      ? data.ownedItems.filter((it) => {
          const d = window.TacticalGame.ITEMS[it.itemId];
          return d && (d.isRare || d.rare || d.tier === 4);
        }).length
      : 0;

    // 最もレベルが高い指揮官をハイライト選出
    let topCmd = null;
    if (data && data.commanders) {
      Object.values(data.commanders).forEach((c) => {
        if (!topCmd || c.level > topCmd.level || (c.level === topCmd.level && (c.exp || 0) > (topCmd.exp || 0))) {
          topCmd = c;
        }
      });
    }
    const weaponCount = (data && data.weapons) ? data.weapons.length : 0;

    this.slides = [
      {
        eyebrow: 'EPILOGUE 01 / LEVIATHAN SILENCED',
        title: '最後の超兵器・完全沈黙',
        theme: 'gold',
        paragraphs: [
          '同盟国軍が戦力の大半を失いながらも敵の超兵器生産工場を破壊し——そして、残された最後の完成型超兵器「リヴァイアサン Mk.II」を、あなたの部隊がついに打ち倒した。',
          'もはや敵国に新たな超兵器を生み出す力はない。侵略軍の攻勢は各戦線で完全に崩壊し、周辺国・同盟国の全戦線で停戦と撤退が始まった。',
          '長い防衛と反攻の戦争は、ここに終止符を打った。',
        ],
      },
      {
        eyebrow: 'EPILOGUE 02 / VOICES FROM THE FRONT',
        title: '戦友たちからの無線',
        theme: 'blue',
        dialogues: [
          { cmdId: 'cmd_kurosawa', name: '黒沢 蓮', text: '軽装の警備班から始まって、まさか超兵器まで叩き落とすとはな…最高の指揮でした、司令官！' },
          { cmdId: 'cmd_goda', name: '剛田 鉄平', text: 'あんたの下で戦えて光栄だったぜ！ 61式から始まった俺たちの機甲隊も、立派な精鋭になったもんだ。' },
          { cmdId: 'cmd_kisaragi', name: '如月 隼人', text: '制空権は最後まで譲らなかったぜ。また厄介な作戦があったら真っ先に呼んでくれよ、司令官。' },
          { cmdId: 'cmd_kraus', name: 'ヴィクトル・クラウス 准将', text: '150年前の軍制改革以来、我が国と貴国を結ぶ絆は本物だった。出身や派閥にこだわってこれほどの名将を後方へ左遷していた貴国の中央官僚も、実に見る目がなかったな。同盟国を代表して心より礼を言う！' },
          { cmdId: 'cmd_minase', name: '水瀬 栞', text: '全戦線オールクリアを確認！ 司令官、そして皆さん……本当にお疲れ様でした！' },
        ],
      },
      {
        eyebrow: 'EPILOGUE 03 / COMMANDER ARCHIVE',
        title: '後方基地から始まった戦歴',
        theme: 'gold',
        paragraphs: [
          '訓練と警備だけを担っていた小さな後方基地の部隊は、あなたの指揮のもとで戦史に残る精鋭軍団へと成長を遂げた。',
        ],
        recordHtml: `
          <div class="story-record-grid">
            <div class="story-rec-card">
              <div class="story-rec-label">難易度 / 周回</div>
              <div class="story-rec-val" style="color:${diffCfg.color}">${diffCfg.label} ${cycle > 1 ? `(NG+${cycle})` : '(1ST)'}</div>
            </div>
            <div class="story-rec-card">
              <div class="story-rec-label">総出撃回数</div>
              <div class="story-rec-val">${sorties} 回</div>
            </div>
            <div class="story-rec-card">
              <div class="story-rec-label">保有兵器 / Tier4レア装備</div>
              <div class="story-rec-val">${weaponCount} 部隊 / ${rareCount} 個</div>
            </div>
            ${topCmd ? `
              <div class="story-rec-card story-rec-ace">
                ${window.TacticalGame.getCommanderPortraitSvg(topCmd.id, 44)}
                <div>
                  <div class="story-rec-label">最優秀育成指揮官</div>
                  <div class="story-rec-val">${topCmd.name} <small>Lv.${topCmd.level}</small></div>
                </div>
              </div>
            ` : ''}
          </div>
        `,
      },
      {
        eyebrow: 'WORLDLINE-B [JPN] // OPERATION COMPLETED',
        title: 'THANK YOU FOR PLAYING',
        theme: 'gold',
        paragraphs: [
          '中央から干されていたはずの司令官の名は、いまや誰もが知る英雄として語り継がれることになった。',
          'プロイセン流の近代軍制と現場の誇りが守り抜いた、ひとつの歴史の結末——。',
          'さらなる高難易度（HARD / VERY HARD）や未踏の分岐ルート、あるいは150年前に枝分かれした別の世界線が、新たな戦術家としての挑戦を待っている。',
        ],
        isFin: true,
      },
    ];
    this.index = 0;
    this.show();
  }

  show() {
    if (!this.elRoot) {
      if (this.onComplete) this.onComplete();
      return;
    }
    this.elRoot.classList.remove('hidden');
    this.render();
  }

  finish() {
    if (this.elRoot) this.elRoot.classList.add('hidden');
    const cb = this.onComplete;
    this.onComplete = null;
    if (cb) cb();
  }

  next() {
    if (this.index + 1 < this.slides.length) {
      this.index += 1;
      this.render();
    } else {
      this.finish();
    }
  }

  prev() {
    if (this.index > 0) {
      this.index -= 1;
      this.render();
    }
  }

  render() {
    const slide = this.slides[this.index];
    if (!slide) {
      this.finish();
      return;
    }
    const isLast = this.index === this.slides.length - 1;
    const progressDots = this.slides.map((_, i) =>
      `<span class="story-dot ${i === this.index ? 'active' : (i < this.index ? 'done' : '')}"></span>`
    ).join('');

    const paraHtml = (slide.paragraphs || []).map((p) => `<p class="story-para">${p}</p>`).join('');
    const dlgHtml = (slide.dialogues && slide.dialogues.length > 0)
      ? `<div class="story-dialogues">${slide.dialogues.map((d) => `
          <div class="story-dlg-row">
            ${window.TacticalGame.getCommanderPortraitSvg(d.cmdId, 42)}
            <div class="story-dlg-body">
              <div class="story-dlg-name">${d.name}</div>
              <div class="story-dlg-text">「${d.text}」</div>
            </div>
          </div>
        `).join('')}</div>`
      : '';

    this.elRoot.innerHTML = `
      <div class="story-card theme-${slide.theme || 'blue'} ${slide.isFin ? 'is-fin' : ''}">
        <div class="story-top-bar">
          <span class="story-eyebrow">${slide.eyebrow}</span>
          <button class="ctrl-btn story-skip-btn" id="btn-story-skip">⏭ SKIP</button>
        </div>
        <h2 class="story-title">${slide.title}</h2>
        <div class="story-content">
          ${paraHtml}
          ${dlgHtml}
          ${slide.recordHtml || ''}
        </div>
        <div class="story-footer">
          <div class="story-dots">${progressDots}</div>
          <div class="story-nav">
            ${this.index > 0 ? '<button class="ctrl-btn" id="btn-story-prev">← 戻る</button>' : ''}
            <button class="ctrl-btn ${isLast ? 'accent' : 'primary'} large" id="btn-story-next">
              ${isLast ? this.finalBtnLabel : '次へ ▶'}
            </button>
          </div>
        </div>
        <div class="story-key-hint">Space / Enter で次へ・← で戻る・Esc でスキップ</div>
      </div>
    `;

    const btnSkip = document.getElementById('btn-story-skip');
    const btnPrev = document.getElementById('btn-story-prev');
    const btnNext = document.getElementById('btn-story-next');
    if (btnSkip) btnSkip.onclick = (e) => { e.stopPropagation(); this.finish(); };
    if (btnPrev) btnPrev.onclick = (e) => { e.stopPropagation(); this.prev(); };
    if (btnNext) btnNext.onclick = (e) => { e.stopPropagation(); this.next(); };
  }
};
