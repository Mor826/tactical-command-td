// 指揮官ポートレート描画（美麗イラスト ⇔ 高密度ベクターSVG 切替対応）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.PORTRAIT_MODE_KEY = 'tactical_command_portrait_mode_v1';
window.TacticalGame.PORTRAIT_ILLUST_IDS = new Set([
  'cmd_minase',
  'cmd_kraus',
  'cmd_kurosawa',
  'cmd_tachibana',
  'cmd_goda',
  'cmd_hayami',
  'cmd_shindo',
  'cmd_amamiya',
  'cmd_kisaragi',
  'cmd_kuroda',
  'cmd_sato',
  'cmd_takami',
  'cmd_himuro',
  'cmd_saeki',
  'cmd_kiryu',
  'cmd_yuki',
  'cmd_makabe',
  'enemy_gen_chen',
]);

window.TacticalGame.getPortraitMode = function () {
  try {
    const v = localStorage.getItem(window.TacticalGame.PORTRAIT_MODE_KEY);
    if (v === 'svg' || v === 'illust') return v;
  } catch (e) { /* 無視 */ }
  return 'illust';
};

window.TacticalGame.setPortraitMode = function (mode) {
  const m = mode === 'svg' ? 'svg' : 'illust';
  try {
    localStorage.setItem(window.TacticalGame.PORTRAIT_MODE_KEY, m);
  } catch (e) { /* 無視 */ }
  return m;
};

window.TacticalGame.togglePortraitMode = function () {
  const next = window.TacticalGame.getPortraitMode() === 'illust' ? 'svg' : 'illust';
  return window.TacticalGame.setPortraitMode(next);
};

// 全18名の高密度ベクターSVGプロファイル（輪郭・目眉・表情・軍服・装備を個別設計）
window.TacticalGame.PORTRAIT_STYLES = {
  cmd_kurosawa:  { bg: '#111e30', skin: '#ecc09a', skinShadow: '#cfa07a', hair: '#18202c', uniform: '#1f2d3d', collar: '#d4af37', gear: 'none',        eyeStyle: 'sharp',   face: 'male',    mouth: 'firm',  accent: '#38bdf8' },
  cmd_tachibana: { bg: '#1a162b', skin: '#f5d2b5', skinShadow: '#d9b193', hair: '#3b2018', uniform: '#1b2738', collar: '#dc2626', gear: 'none',        eyeStyle: 'female',  face: 'female',  mouth: 'firm',  accent: '#f59e0b', ponytail: true },
  cmd_goda:      { bg: '#211915', skin: '#dca37b', skinShadow: '#ba815b', hair: '#3f3f46', uniform: '#2d3538', collar: '#ef4444', gear: 'beret',       eyeStyle: 'veteran', face: 'veteran', mouth: 'smirk', accent: '#ef4444', beard: true },
  cmd_hayami:    { bg: '#10212e', skin: '#f1c9a7', skinShadow: '#d1a785', hair: '#162436', uniform: '#1a2736', collar: '#e11d48', gear: 'none',        eyeStyle: 'calm',    face: 'male',    mouth: 'firm',  accent: '#38bdf8' },
  cmd_shindo:    { bg: '#112233', skin: '#efc4a0', skinShadow: '#cfa17d', hair: '#1e2438', uniform: '#192a40', collar: '#60a5fa', gear: 'headset',     eyeStyle: 'sharp',   face: 'male',    mouth: 'firm',  accent: '#60a5fa' },
  cmd_minase:    { bg: '#0e2226', skin: '#f7d6bc', skinShadow: '#dab598', hair: '#18222d', uniform: '#1d2b3a', collar: '#d4af37', gear: 'glasses_hs',  eyeStyle: 'female',  face: 'female',  mouth: 'smile', accent: '#22c55e', bobHair: true },
  cmd_amamiya:   { bg: '#1e2216', skin: '#e8b991', skinShadow: '#c79770', hair: '#331e12', uniform: '#27332a', collar: '#eab308', gear: 'none',        eyeStyle: 'calm',    face: 'male',    mouth: 'smile', accent: '#facc15' },
  cmd_kisaragi:  { bg: '#101d33', skin: '#f0c6a2', skinShadow: '#cfa27e', hair: '#111827', uniform: '#1c2636', collar: '#f8fafc', gear: 'scarf',       eyeStyle: 'sharp',   face: 'male',    mouth: 'smirk', accent: '#38bdf8' },
  cmd_kuroda:    { bg: '#231616', skin: '#d49870', skinShadow: '#b07652', hair: '#52525b', uniform: '#22262e', collar: '#f97316', gear: 'shades',      eyeStyle: 'veteran', face: 'veteran', mouth: 'firm',  accent: '#f97316', beard: true },
  cmd_sato:      { bg: '#131d30', skin: '#f6d2b6', skinShadow: '#d8b295', hair: '#27243a', uniform: '#1f2b3d', collar: '#a855f7', gear: 'headset',     eyeStyle: 'female',  face: 'female',  mouth: 'firm',  accent: '#a855f7', shortFemale: true },
  cmd_takami:    { bg: '#112119', skin: '#e5b389', skinShadow: '#c39068', hair: '#222226', uniform: '#26362c', collar: '#22c55e', gear: 'beret',       eyeStyle: 'sharp',   face: 'male',    mouth: 'smirk', accent: '#22c55e' },
  cmd_himuro:    { bg: '#17192c', skin: '#f8d8c0', skinShadow: '#dab89f', hair: '#1e2430', uniform: '#161b24', collar: '#dc2626', gear: 'none',        eyeStyle: 'female',  face: 'female',  mouth: 'firm',  accent: '#60a5fa', longHair: true },
  cmd_saeki:     { bg: '#152230', skin: '#eec098', skinShadow: '#ce9e78', hair: '#5c341d', uniform: '#233329', collar: '#84cc16', gear: 'none',        eyeStyle: 'calm',    face: 'male',    mouth: 'smile', accent: '#84cc16' },
  cmd_kiryu:     { bg: '#201e18', skin: '#dea67c', skinShadow: '#bc845c', hair: '#1c1917', uniform: '#36332f', collar: '#fbbf24', gear: 'helmet',      eyeStyle: 'sharp',   face: 'veteran', mouth: 'firm',  accent: '#fbbf24' },
  cmd_yuki:      { bg: '#0f2033', skin: '#f3cbb0', skinShadow: '#d2a88d', hair: '#172538', uniform: '#1b2b40', collar: '#d6d3d1', gear: 'fur_collar',  eyeStyle: 'sharp',   face: 'male',    mouth: 'firm',  accent: '#38bdf8' },
  cmd_makabe:    { bg: '#1b1629', skin: '#ecbf9a', skinShadow: '#cb9e79', hair: '#1f2937', uniform: '#182232', collar: '#d4af37', gear: 'glasses',     eyeStyle: 'calm',    face: 'male',    mouth: 'firm',  accent: '#c084fc', aiguillette: true },
  cmd_kraus:     { bg: '#19201c', skin: '#e6ba94', skinShadow: '#c49672', hair: '#e2e8f0', uniform: '#3a423e', collar: '#b91c1c', gear: 'officer_cap', eyeStyle: 'veteran', face: 'veteran', mouth: 'stern', accent: '#facc15', beard: true, german: true },
  enemy_gen_chen:{ bg: '#240c10', skin: '#e3b690', skinShadow: '#c0936e', hair: '#27272a', uniform: '#2d3629', collar: '#dc2626', gear: 'officer_cap', eyeStyle: 'veteran', face: 'veteran', mouth: 'stern', accent: '#ef4444', enemy: true },
};

// 高密度ベクターSVGを生成（フォールバック＆SVGモード両用）
window.TacticalGame.buildCommanderVectorSvg = function (commanderId, size) {
  const s = size || 40;
  const p = window.TacticalGame.PORTRAIT_STYLES[commanderId] || {
    bg: '#111e30', skin: '#ecc09a', skinShadow: '#cfa07a', hair: '#1e293b', uniform: '#1f2d3d', collar: '#d4af37', gear: 'none', eyeStyle: 'sharp', face: 'male', mouth: 'firm', accent: '#38bdf8',
  };

  // 背景の戦術レーダーグリッド
  const bgGrid = `
    <g stroke="${p.accent}" stroke-opacity="0.14" stroke-width="0.6">
      <line x1="0" y1="20" x2="60" y2="20"/><line x1="0" y1="40" x2="60" y2="40"/>
      <line x1="20" y1="0" x2="20" y2="60"/><line x1="40" y1="0" x2="40" y2="60"/>
      <circle cx="30" cy="28" r="22" fill="none" stroke-dasharray="3 2"/>
    </g>`;

  // 輪郭3種（精悍男性／角顔ベテラン／シャープ女性）
  const facePath = p.face === 'female'
    ? 'M19 23 C19 15 41 15 41 23 C41 33 35 41 30 41.5 C25 41 19 33 19 23 Z'
    : (p.face === 'veteran'
      ? 'M17 22 C17 14 43 14 43 22 L42 35 L35 42 L25 42 L18 35 Z'
      : 'M18 22 C18 14 42 14 42 22 L41 34 C39 39 34 42 30 42 C26 42 21 39 19 34 Z');

  // 後ろ髪
  let backHair = '';
  if (p.longHair) {
    backHair = `<path d="M14 22 C12 36 12 49 16 54 L44 54 C48 49 48 36 46 22 Z" fill="${p.hair}"/>`;
  } else if (p.bobHair) {
    backHair = `<path d="M14 22 C13 33 15 41 19 43 L41 43 C45 41 47 33 46 22 Z" fill="${p.hair}"/>`;
  } else if (p.ponytail) {
    backHair = `<path d="M39 19 C48 22 50 35 45 44 C42 40 42 32 39 27 Z" fill="${p.hair}"/>`;
  } else if (p.shortFemale) {
    backHair = `<path d="M15 22 C15 31 17 37 20 39 L40 39 C43 37 45 31 45 22 Z" fill="${p.hair}"/>`;
  }

  // 目＆眉の描き分け
  let eyes = '';
  if (p.eyeStyle === 'female') {
    eyes = `
      <path d="M20.5 25.5 Q24 23.8 27.5 25.2" fill="none" stroke="${p.hair}" stroke-width="1.2" stroke-linecap="round"/>
      <path d="M32.5 25.2 Q36 23.8 39.5 25.5" fill="none" stroke="${p.hair}" stroke-width="1.2" stroke-linecap="round"/>
      <ellipse cx="24" cy="28.5" rx="2.6" ry="1.8" fill="#ffffff"/>
      <ellipse cx="36" cy="28.5" rx="2.6" ry="1.8" fill="#ffffff"/>
      <circle cx="24.2" cy="28.5" r="1.4" fill="#1e293b"/>
      <circle cx="35.8" cy="28.5" r="1.4" fill="#1e293b"/>
      <circle cx="24.7" cy="28" r="0.5" fill="#ffffff"/>
      <circle cx="36.3" cy="28" r="0.5" fill="#ffffff"/>
      <path d="M21 27.3 Q24 26 27 27.5" fill="none" stroke="#0f172a" stroke-width="1.1"/>
      <path d="M33 27.5 Q36 26 39 27.3" fill="none" stroke="#0f172a" stroke-width="1.1"/>`;
  } else if (p.eyeStyle === 'veteran') {
    eyes = `
      <path d="M20 25 L27.5 26" stroke="${p.hair}" stroke-width="1.8" stroke-linecap="round"/>
      <path d="M32.5 26 L40 25" stroke="${p.hair}" stroke-width="1.8" stroke-linecap="round"/>
      <rect x="21.5" y="27.2" width="5" height="2.4" rx="1" fill="#ffffff"/>
      <rect x="33.5" y="27.2" width="5" height="2.4" rx="1" fill="#ffffff"/>
      <circle cx="24" cy="28.4" r="1.2" fill="#0f172a"/>
      <circle cx="36" cy="28.4" r="1.2" fill="#0f172a"/>
      <path d="M21 31.2 Q24 32 26.5 31.2" fill="none" stroke="${p.skinShadow}" stroke-width="0.9"/>
      <path d="M33.5 31.2 Q36 32 39 31.2" fill="none" stroke="${p.skinShadow}" stroke-width="0.9"/>`;
  } else if (p.eyeStyle === 'calm') {
    eyes = `
      <path d="M20.5 25.4 Q24 24.4 27.5 25.4" fill="none" stroke="${p.hair}" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M32.5 25.4 Q36 24.4 39.5 25.4" fill="none" stroke="${p.hair}" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M21.2 28.5 Q24 27.1 26.8 28.5 Q24 29.7 21.2 28.5 Z" fill="#ffffff"/>
      <path d="M33.2 28.5 Q36 27.1 38.8 28.5 Q36 29.7 33.2 28.5 Z" fill="#ffffff"/>
      <circle cx="24" cy="28.5" r="1.2" fill="#0f172a"/>
      <circle cx="36" cy="28.5" r="1.2" fill="#0f172a"/>`;
  } else {
    eyes = `
      <path d="M20 24.8 L27.5 26" stroke="${p.hair}" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M32.5 26 L40 24.8" stroke="${p.hair}" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M21 28.2 L27 28.8 L26.5 29.8 L21.5 29.5 Z" fill="#ffffff"/>
      <path d="M33 28.8 L39 28.2 L38.5 29.5 L33.5 29.8 Z" fill="#ffffff"/>
      <circle cx="24.2" cy="28.8" r="1.25" fill="#0f172a"/>
      <circle cx="35.8" cy="28.8" r="1.25" fill="#0f172a"/>`;
  }

  // 口・表情
  const mouth = p.mouth === 'smile'
    ? '<path d="M26 36.2 Q30 38.4 34 36.2" fill="none" stroke="#8c5a44" stroke-width="1.3" stroke-linecap="round"/>'
    : (p.mouth === 'smirk'
      ? '<path d="M26.5 36.8 Q31 37.5 34.8 35.4" fill="none" stroke="#8c5a44" stroke-width="1.4" stroke-linecap="round"/>'
      : (p.mouth === 'stern'
        ? '<path d="M26 37 Q30 35.8 34 37" fill="none" stroke="#7c4e3a" stroke-width="1.4" stroke-linecap="round"/>'
        : '<path d="M26.5 36.6 L33.5 36.6" fill="none" stroke="#8c5a44" stroke-width="1.3" stroke-linecap="round"/>'));

  // 髭（剛田・黒田・クラウス）
  const beard = p.beard
    ? (p.german
      ? `<path d="M21 35 Q30 33 39 35 Q38 43 30 44 Q22 43 21 35 Z" fill="${p.hair}" opacity="0.92"/><path d="M25 35.5 Q30 34 35 35.5" stroke="#cbd5e1" stroke-width="1.2" fill="none"/>`
      : `<path d="M21 37 Q30 43.5 39 37 L38 41.5 Q30 45 22 41.5 Z" fill="${p.hair}" opacity="0.72"/>`)
    : '';

  // 帽子・装備
  let headGear = '';
  if (p.gear === 'officer_cap') {
    const band = p.enemy ? '#dc2626' : '#0f172a';
    const badge = p.enemy
      ? '<polygon points="30,11 31.3,14 34.4,14.2 32,16 32.8,19 30,17.2 27.2,19 28,16 25.6,14.2 28.7,14" fill="#fbbf24"/>'
      : '<circle cx="30" cy="14.5" r="2.6" fill="#e2e8f0"/><circle cx="30" cy="14.5" r="1.2" fill="#dc2626"/>';
    headGear = `<path d="M11 19 L16 8.5 L44 8.5 L49 19 Z" fill="${p.uniform}" stroke="${p.collar}" stroke-width="1"/><rect x="13" y="17.5" width="34" height="3.5" fill="${band}"/><path d="M13 21 Q30 24.5 47 21 L45 22.8 Q30 25.5 15 22.8 Z" fill="#090d14"/>${badge}`;
  } else if (p.gear === 'beret') {
    headGear = `<path d="M13 21 C14 10 45 9 49 17.5 C44 21.5 19 21.5 13 21 Z" fill="${p.uniform}" stroke="${p.accent}" stroke-width="1"/><circle cx="38" cy="15" r="2" fill="#fbbf24"/>`;
  } else if (p.gear === 'helmet') {
    headGear = `<path d="M12 23 C12 9 48 9 48 23 L49 26 L11 26 Z" fill="${p.uniform}" stroke="${p.accent}" stroke-width="1.1"/>`;
  }

  let faceAcc = '';
  if (p.gear === 'glasses' || p.gear === 'glasses_hs') {
    faceAcc += `<rect x="19.5" y="26" width="8.8" height="5.4" rx="1.4" fill="rgba(186,230,253,0.12)" stroke="#e2e8f0" stroke-width="1.1"/><rect x="31.7" y="26" width="8.8" height="5.4" rx="1.4" fill="rgba(186,230,253,0.12)" stroke="#e2e8f0" stroke-width="1.1"/><line x1="28.3" y1="28.4" x2="31.7" y2="28.4" stroke="#e2e8f0" stroke-width="1"/>`;
  }
  if (p.gear === 'headset' || p.gear === 'glasses_hs') {
    faceAcc += `<rect x="41.5" y="25.5" width="3.6" height="8" rx="1.6" fill="#0f172a" stroke="${p.accent}" stroke-width="0.9"/><path d="M43 33 L35 37.5" stroke="#94a3b8" stroke-width="1.2" stroke-linecap="round"/><circle cx="34.5" cy="37.6" r="1.2" fill="#334155"/>`;
  }
  if (p.gear === 'shades') {
    faceAcc += `<rect x="19" y="26" width="9.5" height="5.5" rx="1.4" fill="#0f172a" stroke="${p.accent}" stroke-width="1"/><rect x="31.5" y="26" width="9.5" height="5.5" rx="1.4" fill="#0f172a" stroke="${p.accent}" stroke-width="1"/><line x1="28.5" y1="28.2" x2="31.5" y2="28.2" stroke="${p.accent}" stroke-width="1.1"/>`;
  }

  // 軍服・立襟・肩章・飾緒
  const extraUniform = p.gear === 'scarf'
    ? '<path d="M23 44 Q30 49 37 44 L34 52 L26 52 Z" fill="#f1f5f9"/>'
    : (p.gear === 'fur_collar'
      ? '<path d="M18 45 Q30 50 42 45 L44 50 Q30 54 16 50 Z" fill="#cbd5e1"/>'
      : (p.aiguillette ? '<path d="M36 45 Q42 52 38 59" fill="none" stroke="#e2e8f0" stroke-width="1.5" stroke-dasharray="2 1"/>' : ''));

  return `<svg width="${s}" height="${s}" viewBox="0 0 60 60" class="cmd-portrait-svg" xmlns="http://www.w3.org/2000/svg">
    <rect width="60" height="60" rx="7" fill="${p.bg}"/>
    ${bgGrid}
    ${backHair}
    <path d="M7 60 C9 46 18 43 30 43 C42 43 51 46 53 60 Z" fill="${p.uniform}"/>
    <rect x="11" y="46.5" width="9" height="2.6" rx="1" transform="rotate(-12 15 47)" fill="${p.collar}"/>
    <rect x="40" y="46.5" width="9" height="2.6" rx="1" transform="rotate(12 45 47)" fill="${p.collar}"/>
    <path d="M23 43 L24 49 L30 51 L36 49 L37 43 Z" fill="${p.uniform}" stroke="${p.collar}" stroke-width="1.1"/>
    <rect x="34" y="53" width="8" height="2.2" rx="0.5" fill="${p.collar}" opacity="0.85"/>
    ${extraUniform}
    <rect x="25.5" y="38.5" width="9" height="7" rx="2" fill="${p.skinShadow}"/>
    <path d="${facePath}" fill="${p.skin}"/>
    <path d="M30 29 L29.2 33.4 L31.2 33.6" fill="none" stroke="${p.skinShadow}" stroke-width="1" stroke-linecap="round"/>
    <path d="M17.5 25 C17.5 14 42.5 14 42.5 25 C39 19.5 32 19 28 21 C24 19.5 20 21.5 17.5 25 Z" fill="${p.hair}"/>
    ${eyes}
    ${mouth}
    ${beard}
    ${headGear}
    ${faceAcc}
    <rect x="0.8" y="0.8" width="58.4" height="58.4" rx="6.2" fill="none" stroke="${p.accent}" stroke-opacity="0.5" stroke-width="1.4"/>
  </svg>`;
};

window.TacticalGame.getCommanderPortraitSvg = function (commanderId, size) {
  const s = size || 40;
  const mode = window.TacticalGame.getPortraitMode();
  if (mode === 'illust' && window.TacticalGame.PORTRAIT_ILLUST_IDS.has(commanderId)) {
    const fallbackSvg = window.TacticalGame.buildCommanderVectorSvg(commanderId, s);
    const fallbackUri = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(fallbackSvg).replace(/'/g, '%27')}`;
    const zoomClass = s <= 38 ? 'is-face-tight' : (s <= 58 ? 'is-face-med' : 'is-bust');
    return `<span class="cmd-portrait-frame ${zoomClass}" style="width:${s}px;height:${s}px;"><img src="assets/portraits/${commanderId}.jpg?v=20261226v152" alt="${commanderId}" class="cmd-portrait-img" onerror="this.onerror=null;this.parentElement.classList.add('is-fallback');this.src='${fallbackUri}';" /></span>`;
  }
  return window.TacticalGame.buildCommanderVectorSvg(commanderId, s);
};
