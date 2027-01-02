// 司令部インタラクティブ・チュートリアル（Stage 1・Stage 2クリア直後の編成＆開発ガイド）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.ImTutorialMixin = class ImTutorialMixin {
  // Stage 1 クリア直後向け：水瀬 栞の会話調 8ステップ司令部チュートリアル
  // 1:黒沢→普通科(チケット1) / 2:水瀬→レーダー車(チケット2) / 3:橘(未換装警備班)へ底上げ教導ギア
  // 4:指揮官一覧で速水の得意兵科(砲兵系)確認＋大ポップアップ / 5:FH70開発 / 6:FH70購入 / 7:速水搭乗＆出撃切替 / 8:Stage 2出撃
  renderHqInteractiveTutorial(isCamp, data, ticketCount) {
    // 既存の会話ポップアップがあれば除去
    const oldPopup = document.getElementById('im-tut-big-popup');
    if (oldPopup) oldPopup.remove();

    if (!isCamp || (data.ngPlusCycle || 1) > 1) return;
    const clearedLen = (data.clearedStageIds || []).length;

    // Stage 2クリア後：新規着任＆Tier 1警告＋昇進・兵器改造（補給車/レーダー範囲拡大）の実演ガイド
    if (clearedLen === 2) {
      this.renderStage2HqTutorial(data);
      return;
    }

    if (clearedLen !== 1 || this.hqTutDismissed) return;

    const weapons = data.weapons || [];
    const ownedItems = data.ownedItems || [];

    // ステップ達成状態の判定
    const hasInfantry = weapons.some((w) => w.unitId === 'infantry' || w.unitId === 'ranger_airborne' || w.unitId === 'special_forces');
    const step1Done = hasInfantry || ticketCount <= 1;
    const hasRadar = weapons.some((w) => w.unitId === 'radar' || w.unitId === 'jtps_p18' || w.unitId === 'c4isr_hq_veh');
    const step2Done = hasRadar || ticketCount <= 0;

    const boosterInst = ownedItems.find((it) => it.itemId === 'training_booster');
    const step3Done = Boolean(boosterInst && boosterInst.assignedCommanderId) || ownedItems.some((it) => Boolean(it.assignedCommanderId));

    const hasArtilleryDeveloped = this.campaign.isUnitDeveloped('fh70_howitzer') || this.campaign.isUnitDeveloped('artillery');
    const artilleryWeapon = weapons.find((w) => w.unitId === 'fh70_howitzer' || w.unitId === 'artillery' || w.unitId === 'mlrs');
    const hayamiWeapon = weapons.find((w) => w.assignedCommanderId === 'cmd_hayami');
    const step4Done = this.hqTutHayamiChecked || hasArtilleryDeveloped || Boolean(hayamiWeapon);
    const step5Done = hasArtilleryDeveloped || Boolean(artilleryWeapon) || Boolean(hayamiWeapon);
    const step6Done = Boolean(artilleryWeapon) || Boolean(hayamiWeapon);
    const step7Done = Boolean(hayamiWeapon && hayamiWeapon.active);

    // 未換装の警備班（2部隊目の橘を最優先で特定）
    const unupgradedGuards = weapons.filter((w) => w.unitId === 'recruit_guard' && w.assignedCommanderId);
    const tachibanaGuard = unupgradedGuards.find((w) => w.assignedCommanderId === 'cmd_tachibana') || unupgradedGuards[0] || null;
    const targetCmdId = tachibanaGuard ? tachibanaGuard.assignedCommanderId : 'cmd_tachibana';
    const targetCmd = data.commanders[targetCmdId];
    const targetCmdName = targetCmd ? targetCmd.name.split(' ')[0] : '橘';

    let step = 1;
    if (!step1Done) step = 1;
    else if (!step2Done) step = 2;
    else if (!step3Done) step = 3;
    else if (!step4Done) step = 4;
    else if (!step5Done) step = 5;
    else if (!step6Done) step = 6;
    else if (!step7Done) step = 7;
    else step = 8;

    const pulseTab = (tabId) => {
      const grp = (tabId === 'roster' || tabId === 'commanders') ? 'army'
        : ((tabId === 'techtree' || tabId === 'shop') ? 'develop'
          : ((tabId === 'upgrade' || tabId === 'items') ? 'enhance' : tabId));
      this.tabButtons.forEach((b) => {
        if ((b.dataset.group || b.dataset.tab) === grp) b.classList.add('im-tut-pulse');
      });
      const subBtn = this.elBody.querySelector(`[data-subtab="${tabId}"]`);
      if (subBtn) subBtn.classList.add('im-tut-pulse');
    };

    const minaseSvg = window.TacticalGame.getCommanderPortraitSvg('cmd_minase', 46);
    let badge = `📡 水瀬 栞の司令部ガイド STEP ${step} / 8`;
    let title = '';
    let desc = '';
    let actionHtml = '';

    if (step === 1) {
      title = '「まずはチケット1枚目で、黒沢さんの警備班を『普通科』へ換装しましょう！」';
      desc = '「Stage 1クリア報酬で <strong>🎫 Tier 2 特別換装チケットが2枚</strong> 届いています！『🧬 兵器開発ツリー』で <strong>普通科（歩兵）</strong> の <code>🎫 チケット特例換装</code> を押して、前線を強化しましょう！」';
      if (this.activeTab !== 'techtree') {
        pulseTab('techtree');
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" data-hqtut-go="techtree" style="padding:4px 10px;font-size:12px;">🧬 兵器開発ツリーを開く</button>';
      } else {
        const infBtn = this.elBody.querySelector('[data-t2ticket-target="infantry"]') || this.elBody.querySelector('[data-t2ticket-wpn]');
        if (infBtn) {
          infBtn.classList.add('im-tut-pulse');
          infBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    } else if (step === 2) {
      title = '「続いてチケット2枚目で、私（水瀬）の支援班を『82式レーダー車』へ更新してください！」';
      desc = '「次の Stage 2 からはステルス敵やジャマーが出てきます！ 残り1枚のチケットで <strong>82式指揮通信車（レーダー）</strong> へ換装しておけば、広域索敵も通信ラグ短縮もバッチリですよ！」';
      if (this.activeTab !== 'techtree') {
        pulseTab('techtree');
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" data-hqtut-go="techtree" style="padding:4px 10px;font-size:12px;">🧬 兵器開発ツリーを開く</button>';
      } else {
        const radarBtn = this.elBody.querySelector('[data-t2ticket-target="radar"]') || this.elBody.querySelector('[data-t2ticket-wpn]');
        if (radarBtn) {
          radarBtn.classList.add('im-tut-pulse');
          radarBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    } else if (step === 3) {
      title = `「未換装の警備班（2部隊目の${targetCmdName}さん）に『🔰 新兵教導ギア』を装備しましょう！」`;
      desc = `「<strong>🔰 新兵教導ギア（底上げ装備）</strong>は、火力・HP・装甲をDランク相当まで一気に引き上げる初期救済装備です！ まだTier 1のまま残っている <strong>${targetCmdName}さんの警備班</strong> に持たせれば即戦力になりますよ！」`;
      if (this.activeTab === 'roster') {
        const sel = this.elBody.querySelector(`select[data-equip-cmd="${targetCmdId}"]`) || this.elBody.querySelector('.im-item-select');
        if (sel) {
          sel.classList.add('im-tut-pulse');
          sel.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } else if (this.activeTab === 'items') {
        if (boosterInst && this.selectedItemInstId !== boosterInst.itemInstId) {
          const itemCard = this.elBody.querySelector(`[data-select-item="${boosterInst.itemInstId}"]`);
          if (itemCard) itemCard.classList.add('im-tut-pulse');
        } else {
          const eqSel = document.getElementById('sel-item-assign-cmd');
          if (eqSel) eqSel.classList.add('im-tut-pulse');
        }
      } else {
        pulseTab('roster');
        pulseTab('items');
        actionHtml = `
          <button class="ctrl-btn accent im-tut-pulse" data-hqtut-go="roster" style="padding:4px 10px;font-size:12px;">📋 出撃編成で${targetCmdName}に装備</button>
          <button class="ctrl-btn primary" data-hqtut-go="items" data-hqtut-item="${boosterInst ? boosterInst.itemInstId : ''}" style="padding:4px 10px;font-size:12px;">🎒 装備管理で付ける</button>
        `;
      }
    } else if (step === 4) {
      title = '「新着任の『速水 少尉』の指揮官データを確認しましょう！」';
      desc = '「剛田さんの61式戦車と如月さんのF-4EJ改に加えて、<strong>速水 蒼士 少尉</strong>が司令部へ着任しています！ まずは『🎖️ 指揮官一覧』タブで、速水少尉の得意兵科を確認してみましょう！」';
      if (this.activeTab !== 'commanders') {
        pulseTab('commanders');
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" data-hqtut-go="commanders" style="padding:4px 10px;font-size:12px;">🎖️ 指揮官一覧を開く</button>';
      } else {
        // 速水のカードと「得意兵科：砲兵系」を強調ハイライト＆大きな会話ポップアップを表示！
        const hayamiCard = this.elBody.querySelector('[data-cmd-card="cmd_hayami"]');
        const hayamiPref = this.elBody.querySelector('[data-cmd-pref="cmd_hayami"]');
        if (hayamiCard) {
          hayamiCard.classList.add('im-tut-card-focus');
          setTimeout(() => hayamiCard.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
        }
        if (hayamiPref) hayamiPref.classList.add('im-tut-pulse');

        const popup = document.createElement('div');
        popup.id = 'im-tut-big-popup';
        popup.className = 'im-tut-big-popup';
        popup.innerHTML = `
          <div class="im-tut-big-inner">
            <div class="im-tut-big-portrait">${window.TacticalGame.getCommanderPortraitSvg('cmd_minase', 72)}</div>
            <div class="im-tut-big-content">
              <div class="im-tut-big-speaker">📡 水瀬 栞（作戦参謀補佐）</div>
              <div class="im-tut-big-text">
                「司令官、光っている部分をご覧ください！<br>
                <strong>速水 少尉は『砲兵系（牽引砲・自走砲）』が得意兵科（火力＋15％・通信ラグ−20％）</strong>なようですね！<br>
                今の自軍には火砲がまだ配備されていません。さっそく開発ツリーで <strong>💣 FH70 155mm牽引榴弾砲</strong> を開発・購入して、速水少尉に任せてみましょう！」
              </div>
              <div class="im-tut-big-actions">
                <button class="ctrl-btn accent large im-tut-pulse" id="btn-hqtut-hayami-ok">🧬 了解！ 兵器開発ツリーで火砲を開発する ▶</button>
                <button class="ctrl-btn" id="btn-hqtut-big-skip" style="font-size:11px;">✕ ガイドをスキップ</button>
              </div>
            </div>
          </div>
        `;
        this.elRoot.appendChild(popup);
        const btnOk = document.getElementById('btn-hqtut-hayami-ok');
        if (btnOk) {
          btnOk.onclick = () => {
            this.hqTutHayamiChecked = true;
            this.saveTutFlags();
            this.activeTab = 'techtree';
            this.render();
          };
        }
        const btnBigSkip = document.getElementById('btn-hqtut-big-skip');
        if (btnBigSkip) {
          btnBigSkip.onclick = () => {
            this.hqTutDismissed = true;
            this.saveTutFlags();
            this.render();
          };
        }
      }
    } else if (step === 5) {
      title = '「開発ツリーで速水少尉用の火砲『💣 FH70 155mm牽引榴弾砲』を開発しましょう！」';
      desc = '「『🧬 兵器開発ツリー』の火砲系統にある <strong>FH70 155mm牽引榴弾砲</strong> の <code>🧬 開発 (130 CR)</code> をクリックしてください！ これでショップから購入できるようになります！」';
      if (data.funds < 130) {
        desc = '「現在資金が 130 CR 未満のため、開発は次回以降に進めましょう！ ガイドをスキップして自由編成へ進めます。」';
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" id="btn-hqtut-lowfunds-skip" style="padding:4px 10px;font-size:12px;">✅ 了解（自由準備へ）</button>';
      } else if (this.activeTab !== 'techtree') {
        pulseTab('techtree');
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" data-hqtut-go="techtree" style="padding:4px 10px;font-size:12px;">🧬 兵器開発ツリーを開く</button>';
      } else {
        const devBtn = this.elBody.querySelector('[data-dev-id="fh70_howitzer"]');
        if (devBtn) {
          devBtn.classList.add('im-tut-pulse');
          devBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    } else if (step === 6) {
      title = '「開発完了！ そのまま『💣 FH70 155mm牽引榴弾砲』を1門購入しましょう！」';
      desc = '「開発ツリー上の <code>🛒 即購入 (200 CR)</code>（または『🛒 兵器購入・売却』タブ）から <strong>FH70 155mm牽引榴弾砲</strong> を1門購入してください！」';
      if (data.funds < 200) {
        desc = '「現在資金が 200 CR 未満のため、購入は次回以降に進めましょう！ ガイドをスキップして自由編成へ進めます。」';
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" id="btn-hqtut-lowfunds-skip" style="padding:4px 10px;font-size:12px;">✅ 了解（自由準備へ）</button>';
      } else if (this.activeTab === 'techtree') {
        const ttBuyBtn = this.elBody.querySelector('[data-tt-buy-id="fh70_howitzer"]');
        if (ttBuyBtn) {
          ttBuyBtn.classList.add('im-tut-pulse');
          ttBuyBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } else if (this.activeTab === 'shop') {
        const buyBtn = this.elBody.querySelector('[data-buy-id="fh70_howitzer"]');
        if (buyBtn) {
          buyBtn.classList.add('im-tut-pulse');
          buyBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } else {
        pulseTab('techtree');
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" data-hqtut-go="techtree" style="padding:4px 10px;font-size:12px;">🧬 開発ツリーで即購入する</button>';
      }
    } else if (step === 7) {
      const needAssign = !hayamiWeapon;
      title = needAssign
        ? '「購入できました！ 『📋 出撃編成』で無人FH70に速水少尉を搭乗させましょう！」'
        : '「ナイス乗り換えです！ 最後に『待機中』ボタンをクリックして『✓ 出撃中』へ切り替えましょう！」';
      desc = needAssign
        ? '「買ったばかりの兵器は無人状態です。『📋 出撃編成』で <strong>FH70牽引砲</strong> の指揮官プルダウンから <strong>速水 蒼士 少尉</strong> を選んで搭乗させてください！」'
        : '「指揮官が乗っただけではまだ待機状態です！ 速水少尉の <strong>待機中</strong> ボタンをクリックして <strong>✓ 出撃中</strong> に切り替えれば、次の作戦から戦場へ出せますよ！」';
      if (this.activeTab !== 'roster') {
        pulseTab('roster');
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" data-hqtut-go="roster" style="padding:4px 10px;font-size:12px;">📋 出撃編成を開く</button>';
      } else if (needAssign) {
        const targetWpn = artilleryWeapon || weapons.find((w) => !w.assignedCommanderId);
        const sel = targetWpn ? this.elBody.querySelector(`select[data-weapon-id="${targetWpn.instanceId}"]`) : this.elBody.querySelector('.im-roster-row.is-reserve .im-cmd-select');
        if (sel) {
          sel.classList.add('im-tut-pulse');
          sel.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      } else {
        const toggleBtn = this.elBody.querySelector(`[data-toggle-active="${hayamiWeapon.instanceId}"]`);
        if (toggleBtn) {
          toggleBtn.classList.add('im-tut-pulse');
          toggleBtn.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }
    } else {
      badge = '✅ 司令部チュートリアル完了 — 自由準備＆出撃OK！';
      title = '「最低限の準備は整いました！ あとは司令官のご判断で準備を整え、Stage 2 へ出撃しましょう！」';
      desc = '「残った資金でさらなる開発・兵器改造・装備購入を行うのも自由です。準備が整ったら右上の <strong>▶ 作戦へ出撃</strong> ボタンから次の作戦へ進みましょう！」';
      const sortieBtn = document.getElementById('btn-im-sortie');
      if (sortieBtn) sortieBtn.classList.add('im-tut-pulse');

      if (!this.hqTutFinalNoteDone) {
        const popup = document.createElement('div');
        popup.id = 'im-tut-big-popup';
        popup.className = 'im-tut-big-popup';
        popup.innerHTML = `
          <div class="im-tut-big-inner">
            <div class="im-tut-big-portrait">${window.TacticalGame.getCommanderPortraitSvg('cmd_minase', 72)}</div>
            <div class="im-tut-big-content">
              <div class="im-tut-big-speaker">📡 水瀬 栞（作戦参謀補佐） — 基礎編成完了！</div>
              <div class="im-tut-big-text">
                「司令官、お疲れさまでした！ これで <strong>最低限の準備は整いましたね</strong>。<br>
                残った作戦資金で <strong>さらなる兵器開発を進めるか、装備の購入や兵器改造・本部強化を行うかは司令官のご判断</strong> です。<br>
                準備ができたら、右上の <strong>『▶ 作戦へ出撃』</strong> ボタンから Stage 2 へ進撃しましょう！」
              </div>
              <div class="im-tut-big-actions">
                <button class="ctrl-btn accent large im-tut-pulse" id="btn-hqtut-final-note-ok">✅ 了解！（自由に準備して出撃する）</button>
              </div>
            </div>
          </div>
        `;
        this.elRoot.appendChild(popup);
        const btnOk = document.getElementById('btn-hqtut-final-note-ok');
        if (btnOk) {
          btnOk.onclick = () => {
            this.hqTutFinalNoteDone = true;
            this.saveTutFlags();
            this.render();
          };
        }
      }
    }

    // STEP 2 完了直後（チケット使い切り直後）に「チケット特例換装は使い切り・追加購入やTier 3発展には開発が必要」の大ポップアップを表示
    if (step === 3 && !this.hqTutTicketNoteDone) {
      const popup = document.createElement('div');
      popup.id = 'im-tut-big-popup';
      popup.className = 'im-tut-big-popup';
      popup.innerHTML = `
        <div class="im-tut-big-inner">
          <div class="im-tut-big-portrait">${window.TacticalGame.getCommanderPortraitSvg('cmd_minase', 72)}</div>
          <div class="im-tut-big-content">
            <div class="im-tut-big-speaker">📡 水瀬 栞（作戦参謀補佐） — 特別換装チケットの注意点</div>
            <div class="im-tut-big-text">
              「司令官、特別換装チケットを2枚とも使い切りましたね！<br>
              ここで大事な注意点です。<strong>特別換装チケットはあくまで1機限定の使い切り特例</strong>です。<br>
              今回換装した兵科も、<strong>ショップで新しく購入したり、さらに上位の Tier 3 へ発展させるには、別途『🧬 開発』が必要</strong>になりますよ！<br>
              では次は、チケットが足りず Tier 1 警備班のまま残った <strong>${targetCmdName}さん</strong> を『底上げ装備』で即戦力化しましょう！」
            </div>
            <div class="im-tut-big-actions">
              <button class="ctrl-btn accent large im-tut-pulse" id="btn-hqtut-ticket-note-ok">📋 了解！ ${targetCmdName}さんに底上げ装備を付ける ▶</button>
              <button class="ctrl-btn" id="btn-hqtut-big-skip" style="font-size:11px;">✕ ガイドをスキップ</button>
            </div>
          </div>
        </div>
      `;
      this.elRoot.appendChild(popup);
      const btnOk = document.getElementById('btn-hqtut-ticket-note-ok');
      if (btnOk) {
        btnOk.onclick = () => {
          this.hqTutTicketNoteDone = true;
          this.saveTutFlags();
          this.activeTab = 'roster';
          this.render();
        };
      }
      const btnBigSkip = document.getElementById('btn-hqtut-big-skip');
      if (btnBigSkip) {
        btnBigSkip.onclick = () => {
          this.hqTutDismissed = true;
          this.saveTutFlags();
          this.render();
        };
      }
    }

    const card = document.createElement('div');
    card.className = 'im-tut-card';
    card.innerHTML = `
      <div class="im-tut-top">
        <span class="im-tut-badge">${badge}</span>
        <div class="im-tut-steps">
          <span class="${step1Done ? 'done' : (step === 1 ? 'curr' : '')}">${step1Done ? '✓' : '1'} 普通科</span>
          <span class="${step2Done ? 'done' : (step === 2 ? 'curr' : '')}">${step2Done ? '✓' : '2'} レーダー</span>
          <span class="${step3Done ? 'done' : (step === 3 ? 'curr' : '')}">${step3Done ? '✓' : '3'} 底上げ装備</span>
          <span class="${step4Done ? 'done' : (step === 4 ? 'curr' : '')}">${step4Done ? '✓' : '4'} 速水確認</span>
          <span class="${step5Done ? 'done' : (step === 5 ? 'curr' : '')}">${step5Done ? '✓' : '5'} 砲兵開発</span>
          <span class="${step6Done ? 'done' : (step === 6 ? 'curr' : '')}">${step6Done ? '✓' : '6'} 購入</span>
          <span class="${step7Done ? 'done' : (step === 7 ? 'curr' : '')}">${step7Done ? '✓' : '7'} 搭乗＆出撃</span>
          <span class="${step === 8 ? 'curr' : ''}">8 開戦</span>
        </div>
        <button class="ctrl-btn" id="btn-hqtut-close" style="padding:2px 8px;font-size:11px;">✕ スキップ</button>
      </div>
      <div class="im-tut-body">
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="flex-shrink:0;">${minaseSvg}</div>
          <div>
            <div class="im-tut-title">${title}</div>
            <div class="im-tut-desc">${desc}</div>
          </div>
        </div>
        ${actionHtml ? `<div class="im-tut-actions">${actionHtml}</div>` : ''}
      </div>
    `;
    this.elBody.insertBefore(card, this.elBody.firstChild);

    const btnSkip = document.getElementById('btn-hqtut-close');
    if (btnSkip) {
      btnSkip.onclick = () => {
        this.hqTutDismissed = true;
        this.saveTutFlags();
        this.render();
      };
    }
    const btnLowFundsSkip = document.getElementById('btn-hqtut-lowfunds-skip');
    if (btnLowFundsSkip) {
      btnLowFundsSkip.onclick = () => {
        this.hqTutDismissed = true;
        this.saveTutFlags();
        this.render();
      };
    }
    card.querySelectorAll('[data-hqtut-go]').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.hqtutItem) {
          this.selectedItemInstId = b.dataset.hqtutItem;
        }
        this.activeTab = b.dataset.hqtutGo;
        this.render();
      };
    });
  }

  // Stage 2 クリア直後向け：水瀬 栞の戦力強化ガイド（新着任＆Tier 1警告 ＋ 昇進＆兵器改造の実演指導）
  renderStage2HqTutorial(data) {
    if (this.hqTut2Dismissed) return;

    const weapons = data.weapons || [];
    const commanders = Object.values(data.commanders || {}).filter((c) => this.campaign.isCommanderUnlocked(c.id));
    const order = window.TacticalGame.RANK_ORDER;

    // 残存している Tier 1 見習い兵科の数を集計
    const tier1Count = weapons.filter((w) => {
      const def = this.campaign.getWeaponDef(w);
      return def && (def.tier || 1) === 1;
    }).length;

    // 昇進済み・昇進可能指揮官の判定
    const hasPromoted = commanders.some((c) => !c.allySpecial && c.rank && c.rank !== 'second_lt');
    const promotableCmds = commanders.filter((c) => {
      if (c.allySpecial || c.rank === 'brigadier') return false;
      const idx = order.indexOf(c.rank || 'second_lt');
      if (idx === -1 || idx >= order.length - 1) return false;
      const reqLv = window.TacticalGame.PROMOTE_REQ_LEVEL[c.rank] || 2;
      return c.level >= reqLv && (data.promotionSeals || 0) > 0;
    });
    const step1Done = hasPromoted || this.hqTut2PromoteSkipped;

    // 兵器改造の完了判定＆優先対象（レーダー車／補給車の Tier 2 以上を最優先）
    const totalUpgradeCount = weapons.reduce((sum, w) => {
      return sum + Object.values(w.upgrades || {}).reduce((a, b) => a + b, 0);
    }, 0);
    const supportUpgCandidates = weapons.filter((w) => {
      const d = this.campaign.getWeaponDef(w);
      return d && this.campaign.getUnitMaxUpgradeLevel(d) > 0 &&
        (d.id === 'radar' || d.baseClass === 'radar' || d.id === 'supply' || d.baseClass === 'supply');
    });
    const anyUpgCandidate = weapons.find((w) => {
      const d = this.campaign.getWeaponDef(w);
      return d && this.campaign.getUnitMaxUpgradeLevel(d) > 0;
    }) || null;
    const targetUpgWpn = supportUpgCandidates[0] || anyUpgCandidate;
    const targetUpgDef = targetUpgWpn ? this.campaign.getWeaponDef(targetUpgWpn) : null;
    const targetIsRadar = Boolean(targetUpgDef && (targetUpgDef.id === 'radar' || targetUpgDef.baseClass === 'radar'));
    const targetIsSupply = Boolean(targetUpgDef && (targetUpgDef.id === 'supply' || targetUpgDef.baseClass === 'supply'));
    const minUpgCost = window.TacticalGame.UPGRADE_COSTS ? window.TacticalGame.UPGRADE_COSTS[0] : 120;
    const step2Done = totalUpgradeCount > 0 || this.hqTut2UpgradeSkipped;

    let step = 1;
    if (!step1Done) step = 1;
    else if (!step2Done) step = 2;
    else step = 3;

    const pulseTab = (tabId) => {
      const grp = (tabId === 'roster' || tabId === 'commanders') ? 'army'
        : ((tabId === 'techtree' || tabId === 'shop') ? 'develop'
          : ((tabId === 'upgrade' || tabId === 'items') ? 'enhance' : tabId));
      this.tabButtons.forEach((b) => {
        if ((b.dataset.group || b.dataset.tab) === grp) b.classList.add('im-tut-pulse');
      });
      const subBtn = this.elBody.querySelector(`[data-subtab="${tabId}"]`);
      if (subBtn) subBtn.classList.add('im-tut-pulse');
    };

    const showBigPopup = (speakerTitle, bodyHtml, okLabel, onOk, showSkip = true) => {
      const popup = document.createElement('div');
      popup.id = 'im-tut-big-popup';
      popup.className = 'im-tut-big-popup';
      popup.innerHTML = `
        <div class="im-tut-big-inner">
          <div class="im-tut-big-portrait">${window.TacticalGame.getCommanderPortraitSvg('cmd_minase', 72)}</div>
          <div class="im-tut-big-content">
            <div class="im-tut-big-speaker">${speakerTitle}</div>
            <div class="im-tut-big-text">${bodyHtml}</div>
            <div class="im-tut-big-actions">
              <button class="ctrl-btn accent large im-tut-pulse" id="btn-hqtut2-big-ok">${okLabel}</button>
              ${showSkip ? '<button class="ctrl-btn" id="btn-hqtut2-big-skip" style="font-size:11px;">✕ ガイドをスキップ</button>' : ''}
            </div>
          </div>
        </div>
      `;
      this.elRoot.appendChild(popup);
      const btnOk = document.getElementById('btn-hqtut2-big-ok');
      if (btnOk) btnOk.onclick = onOk;
      const btnSkip = document.getElementById('btn-hqtut2-big-skip');
      if (btnSkip) {
        btnSkip.onclick = () => {
          this.hqTut2Dismissed = true;
          this.saveTutFlags();
          this.render();
        };
      }
    };

    // 開幕大型ポップアップ：新規3名着任報告 ＋ Tier 1 前線投入の危険警告 ＋ 昇進＆改造の実演導入
    if (!this.hqTut2IntroDone) {
      const tier1Warn = tier1Count > 0
        ? `現在まだ <strong>Tier 1 見習い兵科が ${tier1Count} 部隊</strong> 残っていますが、`
        : '';
      const godaSvg = window.TacticalGame.getCommanderPortraitSvg('cmd_goda', 42);
      const kurodaSvg = window.TacticalGame.getCommanderPortraitSvg('cmd_kuroda', 42);
      showBigPopup(
        '📡 水瀬 栞（作戦参謀補佐） — 戦力増強＆Tier 1警告',
        `「司令官、河川市街戦の勝利おめでとうございます！<br>
        新たに <strong>鷹見 少尉（伏兵歩兵）・佐伯 少尉（高速遊撃）・黒田 少尉（対地爆撃）</strong> の3名が着任しました。開発・購入・部隊配備の手順は前回と同じですので、戦術に合わせて編成してあげてくださいね！<br><br>
        ⚠ <strong>重要なお知らせ：</strong>次の Stage 3（北見山地・山岳要塞）からは敵の正規戦車やジャマー車・自走砲が本格投入されます。${tier1Warn}<strong>Tier 1 の見習い兵科は前線では力不足で非常に危険</strong>（兵器改造も不可）ですので、余裕を見て Tier 2 以上へ換装・更新しておきましょう！」
        <div style="display:flex;align-items:center;gap:10px;margin:10px 0 6px;padding:8px 10px;background:rgba(15,23,42,0.75);border-left:3px solid #f59e0b;border-radius:6px;">
          <div style="flex-shrink:0;">${godaSvg}</div>
          <div style="font-size:12px;line-height:1.5;color:#fde68a;">
            <strong style="color:#fbbf24;">🪖 剛田 鉄平：</strong>「……おい水瀬、そうは言っても俺の61式戦車だって50年前の設計だぞ。中央の連中、最新鋭の10式や主力の90式は引っ込めたままだしな……ま、だからこそ『昇進』と『兵器改造』で旧式を化けさせてやるしかねえんだが！」
          </div>
        </div>
        <div style="display:flex;align-items:center;gap:10px;margin:0 0 10px;padding:8px 10px;background:rgba(15,23,42,0.75);border-left:3px solid #38bdf8;border-radius:6px;">
          <div style="flex-shrink:0;">${kurodaSvg}</div>
          <div style="font-size:12px;line-height:1.5;color:#bae6fd;">
            <strong style="color:#38bdf8;">✈️ 黒田 巌（新着任）：</strong>「ははっ、気にするな剛田。航空支援——特に対地爆撃は旧式機だろうと致命的な差にはなりませんよ。空からの支援は俺に任せてください、司令官！」
          </div>
        </div>
        「ふふっ、心強いですね！ というわけで今回は、部隊を一段階引き上げる <strong>${step1Done ? '『🔧 兵器改造（範囲拡大）』' : '『🎖️ 指揮官昇進』と『🔧 兵器改造』'}</strong> を実演でご案内します！」`,
        step1Done ? '🔧 了解！ 「兵器改造」を確認する ▶' : '🎖️ 了解！ まずは「指揮官昇進」を試してみる ▶',
        () => {
          this.hqTut2IntroDone = true;
          this.saveTutFlags();
          this.activeTab = step1Done ? 'upgrade' : 'commanders';
          this.render();
        }
      );
    } else if (step === 2 && !this.hqTut2UpgradeIntroDone) {
      // 昇進完了直後の大型ポップアップ：兵器改造、特に補給車とレーダー車の範囲拡大の重要性を詳細解説
      showBigPopup(
        '📡 水瀬 栞（作戦参謀補佐） — 兵器改造と「支援範囲拡大」の極意',
        `「昇進お疲れさまでした！ 次は <strong>『🔧 兵器改造』</strong> を実演してみましょう。<br>
        Tier 2 以上の兵器は、資金を使って性能を段階的に底上げできます。<br><br>
        💡 <strong>ここが最重要ポイントです！</strong><br>
        火力強化も大事ですが、特に <strong>📡 レーダー車</strong> と <strong>🚚 補給車</strong> の <strong>範囲拡大改造</strong> は戦場全体の勝率を劇的に変えます！<br>
        ・<strong>📡 レーダー車：</strong><code>データリンク出力強化</code> で <strong>通信中継範囲 +0.5マス</strong>＆ラグ緩和強化、<code>索敵センサー強化</code> で <strong>偵察半径 +0.25マス</strong>！<br>
        ・<strong>🚚 補給車：</strong><code>野戦補給能力強化</code> で <strong>補給半径 +0.25マス</strong>＆修理・弾薬補給速度 +20％！（※野戦支援班のままなら Tier 2 補給車へ換装すると改造可能になります）<br><br>
        さっそく『🔧 兵器改造』で、支援兵器（または主力兵器）を1回改造してみましょう！」`,
        '🔧 了解！ 兵器改造タブで範囲拡大を試す ▶',
        () => {
          this.hqTut2UpgradeIntroDone = true;
          this.saveTutFlags();
          if (targetUpgWpn) this.selectedUpgradeWeaponId = targetUpgWpn.instanceId;
          this.activeTab = 'upgrade';
          this.render();
        }
      );
    } else if (step === 3 && !this.hqTut2FinalDone) {
      // 昇進・改造の実演完了ポップアップ
      showBigPopup(
        '📡 水瀬 栞（作戦参謀補佐） — 戦力強化ガイド完了！',
        `「素晴らしい手際です、司令官！ これで <strong>指揮官昇進</strong> と <strong>兵器改造（特にレーダー・補給の範囲拡大）</strong> の要領はバッチリですね！<br><br>
        あとは <strong>新着任の鷹見・佐伯・黒田の3名</strong> への部隊配備や、残っている <strong>Tier 1 部隊（特に雨宮さんの野戦支援班→補給車など）の Tier 2 更新</strong> を司令官のご判断で進めてください。<br>
        準備が整ったら、右上の <strong>『▶ 作戦へ出撃』</strong> から Stage 3 へ進撃しましょう！」`,
        '✅ 了解！（自由に編成・換装して出撃する）',
        () => {
          this.hqTut2FinalDone = true;
          this.saveTutFlags();
          this.render();
        },
        false
      );
    }

    const minaseSvg = window.TacticalGame.getCommanderPortraitSvg('cmd_minase', 46);
    let badge = `📡 水瀬 栞の戦力強化ガイド STEP ${step} / 3`;
    let title = '';
    let desc = '';
    let actionHtml = '';

    if (step === 1) {
      title = '「『🎖️ 指揮官一覧』で Lv.2 以上の指揮官を1名『昇進』させてみましょう！」';
      desc = '「<strong>🎖️ 昇進辞令書</strong> を使うと階級が上がり、<strong>火力・防御・通信の統率ボーナス</strong>・<strong>大隊規模上限</strong>・<strong>上位装備枠</strong> が解放されます！ 光っている指揮官の <code>🎖️ 中尉へ昇進</code> を押してみてください！」';
      if (this.activeTab !== 'commanders') {
        pulseTab('commanders');
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" data-hqtut2-go="commanders" style="padding:4px 10px;font-size:12px;">🎖️ 指揮官一覧を開く</button>';
      } else if (promotableCmds.length > 0) {
        const firstPromo = promotableCmds[0];
        const promoBtn = this.elBody.querySelector(`[data-promote-cmd="${firstPromo.id}"]`);
        if (promoBtn) {
          promoBtn.classList.add('im-tut-pulse');
          if (this.hqTut2IntroDone) {
            setTimeout(() => promoBtn.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
          }
        }
      } else {
        desc = '「現在昇進可能な指揮官（Lv.2以上＆辞令書あり）がいないため、このまま次の『兵器改造』ガイドへ進みましょう！」';
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" id="btn-hqtut2-skip-promote" style="padding:4px 10px;font-size:12px;">🔧 次へ（兵器改造ガイド）▶</button>';
      }
    } else if (step === 2) {
      const targetName = targetUpgDef ? targetUpgDef.name : 'Tier 2以上の兵器';
      const recStatLabel = targetIsRadar
        ? '『データリンク出力強化（通信中継範囲+0.5）』または『索敵センサー強化（偵察半径+0.25）』'
        : (targetIsSupply ? '『野戦補給能力強化（補給半径+0.25・補給速度+20%）』' : 'お好みの強化項目');
      title = `「『🔧 兵器改造』で ${targetName} を1回改造してみましょう！」`;
      desc = `「特に <strong>レーダー車</strong> と <strong>補給車</strong> の範囲拡大は最優先です！ ${recStatLabel} の <code>改造 (${minUpgCost} CR)</code> をクリックして効果を体感してみましょう！」`;
      if (this.activeTab !== 'upgrade') {
        pulseTab('upgrade');
        actionHtml = `<button class="ctrl-btn accent im-tut-pulse" data-hqtut2-go="upgrade" data-hqtut2-wpn="${targetUpgWpn ? targetUpgWpn.instanceId : ''}" style="padding:4px 10px;font-size:12px;">🔧 兵器改造を開く</button>`;
      } else if (!targetUpgWpn || data.funds < minUpgCost) {
        desc = !targetUpgWpn
          ? '「改造可能な Tier 2 以上の兵器がまだありません。先に開発ツリーで Tier 2 兵科へ換装するか、次へ進んでください！」'
          : `「改造資金（${minUpgCost} CR）が不足しています。このままガイドを完了して自由編成へ進みましょう！」`;
        actionHtml = '<button class="ctrl-btn accent im-tut-pulse" id="btn-hqtut2-skip-upgrade" style="padding:4px 10px;font-size:12px;">✅ 確認して次へ進む ▶</button>';
      } else if (this.selectedUpgradeWeaponId !== targetUpgWpn.instanceId) {
        const listEl = this.elBody.querySelector(`[data-select-upg="${targetUpgWpn.instanceId}"]`);
        if (listEl) listEl.classList.add('im-tut-pulse');
        actionHtml = `<button class="ctrl-btn accent im-tut-pulse" data-hqtut2-go="upgrade" data-hqtut2-wpn="${targetUpgWpn.instanceId}" style="padding:4px 10px;font-size:12px;">🎯 ${targetName} を選択する</button>`;
      } else {
        const atkBtn = this.elBody.querySelector('[data-do-upgrade="attack"]');
        if (atkBtn && !atkBtn.disabled) {
          atkBtn.classList.add('im-tut-pulse');
          if (this.hqTut2UpgradeIntroDone) {
            setTimeout(() => atkBtn.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
          }
        }
        if (targetIsRadar) {
          const recBtn = this.elBody.querySelector('[data-do-upgrade="recon"]');
          if (recBtn && !recBtn.disabled) recBtn.classList.add('im-tut-pulse');
        }
      }
    } else {
      badge = '✅ 戦力強化ガイド完了 — 新着任配備・Tier 2換装＆出撃OK！';
      title = '「昇進と兵器改造をマスターしました！ 鷹見・佐伯・黒田の配備や Tier 1 の換装を整えて Stage 3 へ出撃しましょう！」';
      desc = '「Tier 1 見習い兵科は前線では危険です。余裕があれば補給車などへの Tier 2 換装も進め、右上の <strong>▶ 作戦へ出撃</strong> から出撃してください！」';
      const sortieBtn = document.getElementById('btn-im-sortie');
      if (sortieBtn) sortieBtn.classList.add('im-tut-pulse');
    }

    const card = document.createElement('div');
    card.className = 'im-tut-card';
    card.innerHTML = `
      <div class="im-tut-top">
        <span class="im-tut-badge">${badge}</span>
        <div class="im-tut-steps">
          <span class="${step1Done ? 'done' : (step === 1 ? 'curr' : '')}">${step1Done ? '✓' : '1'} 指揮官昇進</span>
          <span class="${step2Done ? 'done' : (step === 2 ? 'curr' : '')}">${step2Done ? '✓' : '2'} 兵器改造（範囲拡大）</span>
          <span class="${step === 3 ? 'curr' : ''}">3 編成＆出撃</span>
        </div>
        <button class="ctrl-btn" id="btn-hqtut2-close" style="padding:2px 8px;font-size:11px;">✕ スキップ</button>
      </div>
      <div class="im-tut-body">
        <div style="display:flex;align-items:center;gap:10px;">
          <div style="flex-shrink:0;">${minaseSvg}</div>
          <div>
            <div class="im-tut-title">${title}</div>
            <div class="im-tut-desc">${desc}</div>
          </div>
        </div>
        ${actionHtml ? `<div class="im-tut-actions">${actionHtml}</div>` : ''}
      </div>
    `;
    this.elBody.insertBefore(card, this.elBody.firstChild);

    const btnSkip = document.getElementById('btn-hqtut2-close');
    if (btnSkip) {
      btnSkip.onclick = () => {
        this.hqTut2Dismissed = true;
        this.saveTutFlags();
        this.render();
      };
    }
    const btnSkipPromo = document.getElementById('btn-hqtut2-skip-promote');
    if (btnSkipPromo) {
      btnSkipPromo.onclick = () => {
        this.hqTut2PromoteSkipped = true;
        this.saveTutFlags();
        this.render();
      };
    }
    const btnSkipUpg = document.getElementById('btn-hqtut2-skip-upgrade');
    if (btnSkipUpg) {
      btnSkipUpg.onclick = () => {
        this.hqTut2UpgradeSkipped = true;
        this.saveTutFlags();
        this.render();
      };
    }
    card.querySelectorAll('[data-hqtut2-go]').forEach((b) => {
      b.onclick = () => {
        if (b.dataset.hqtut2Wpn) {
          this.selectedUpgradeWeaponId = b.dataset.hqtut2Wpn;
        }
        this.activeTab = b.dataset.hqtut2Go;
        this.render();
      };
    });
  }

};
