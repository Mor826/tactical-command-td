// 指揮官16名分のミリタリータクティカル顔グラフィック（SVGポートレート生成）
window.TacticalGame = window.TacticalGame || {};

window.TacticalGame.PORTRAIT_STYLES = {
  cmd_kurosawa:  { bg: '#16283f', skin: '#f1c29b', hair: '#1e293b', uniform: '#3b5249', gear: 'helmet',  eye: '#0f172a', accent: '#38bdf8' },
  cmd_tachibana: { bg: '#2b1936', skin: '#f7d2b4', hair: '#7c2d12', uniform: '#334155', gear: 'headset', eye: '#1e293b', accent: '#f59e0b', longHair: true },
  cmd_goda:      { bg: '#2e1d16', skin: '#dfa67c', hair: '#3f3f46', uniform: '#3f4a3c', gear: 'beret',   eye: '#0f172a', accent: '#ef4444', beard: true },
  cmd_hayami:    { bg: '#132a36', skin: '#f4cba8', hair: '#1e3a5f', uniform: '#2c3e50', gear: 'glasses', eye: '#0f172a', accent: '#38bdf8' },
  cmd_shindo:    { bg: '#162c3b', skin: '#f3c6a2', hair: '#312e81', uniform: '#1e3a5f', gear: 'goggles', eye: '#0f172a', accent: '#60a5fa' },
  cmd_minase:    { bg: '#122c2a', skin: '#f8d6bc', hair: '#0f766e', uniform: '#1f2937', gear: 'headset', eye: '#0f172a', accent: '#22c55e', longHair: true },
  cmd_amamiya:   { bg: '#262818', skin: '#eab990', hair: '#451a03', uniform: '#4d5d42', gear: 'cap',     eye: '#0f172a', accent: '#facc15' },
  cmd_kisaragi:  { bg: '#132440', skin: '#f2c7a2', hair: '#111827', uniform: '#1e293b', gear: 'visor',   eye: '#0f172a', accent: '#38bdf8' },
  cmd_kuroda:    { bg: '#2d1a1a', skin: '#d89b72', hair: '#52525b', uniform: '#292524', gear: 'shades',  eye: '#0f172a', accent: '#f97316', beard: true },
  cmd_sato:      { bg: '#18243a', skin: '#f7d3b7', hair: '#4c1d95', uniform: '#1e293b', gear: 'glasses', eye: '#0f172a', accent: '#a855f7', longHair: true },
  cmd_takami:    { bg: '#14291f', skin: '#e8b58b', hair: '#27272a', uniform: '#2f4538', gear: 'beret',   eye: '#0f172a', accent: '#22c55e' },
  cmd_himuro:    { bg: '#1f2238', skin: '#f9d8c0', hair: '#94a3b8', uniform: '#334155', gear: 'beret',   eye: '#1d4ed8', accent: '#60a5fa', longHair: true },
  cmd_saeki:     { bg: '#1e2a38', skin: '#f0c098', hair: '#78350f', uniform: '#365314', gear: 'goggles', eye: '#0f172a', accent: '#84cc16' },
  cmd_kiryu:     { bg: '#26231c', skin: '#dfa77d', hair: '#1c1917', uniform: '#44403c', gear: 'helmet',  eye: '#0f172a', accent: '#fbbf24' },
  cmd_yuki:      { bg: '#13283d', skin: '#f5ccb0', hair: '#0369a1', uniform: '#1e3a5f', gear: 'visor',   eye: '#0f172a', accent: '#38bdf8' },
  cmd_makabe:    { bg: '#241c35', skin: '#edc09a', hair: '#334155', uniform: '#1f2937', gear: 'glasses', eye: '#0f172a', accent: '#c084fc' },
  cmd_kraus:     { bg: '#1e2418', skin: '#e8bc96', hair: '#e2e8f0', uniform: '#2c3d2f', gear: 'beret',   eye: '#0f172a', accent: '#facc15', beard: true },
};

window.TacticalGame.getCommanderPortraitSvg = function (commanderId, size) {
  const s = size || 40;
  const p = window.TacticalGame.PORTRAIT_STYLES[commanderId] || {
    bg: '#16283f', skin: '#f1c29b', hair: '#1e293b', uniform: '#334155', gear: 'cap', eye: '#0f172a', accent: '#38bdf8',
  };

  let headGear = '';
  if (p.gear === 'helmet') {
    headGear = `<path d="M12 24 C12 10 48 10 48 24 L49 27 L11 27 Z" fill="${p.uniform}" stroke="${p.accent}" stroke-width="1.2"/>`;
  } else if (p.gear === 'beret') {
    headGear = `<path d="M13 21 C14 11 45 10 49 18 C44 22 18 22 13 21 Z" fill="${p.accent}" opacity="0.9"/><circle cx="38" cy="15" r="2" fill="#fef08a"/>`;
  } else if (p.gear === 'cap') {
    headGear = `<path d="M15 21 C15 12 45 12 45 21 Z" fill="${p.uniform}"/><rect x="13" y="20" width="34" height="3.5" rx="1.5" fill="${p.accent}"/>`;
  } else if (p.gear === 'visor') {
    headGear = `<path d="M12 24 C12 9 48 9 48 24 Z" fill="#1e293b" stroke="${p.accent}" stroke-width="1.2"/><rect x="17" y="23" width="26" height="9" rx="3" fill="${p.accent}" opacity="0.72"/>`;
  } else if (p.gear === 'goggles') {
    headGear = `<rect x="15" y="16" width="30" height="6" rx="3" fill="#0f172a"/><rect x="18" y="17" width="10" height="4" rx="1.5" fill="${p.accent}"/><rect x="32" y="17" width="10" height="4" rx="1.5" fill="${p.accent}"/>`;
  }

  let faceAcc = '';
  if (p.gear === 'glasses') {
    faceAcc = `<rect x="19" y="26" width="9" height="6" rx="1.5" fill="none" stroke="#e2e8f0" stroke-width="1.3"/><rect x="32" y="26" width="9" height="6" rx="1.5" fill="none" stroke="#e2e8f0" stroke-width="1.3"/><line x1="28" y1="29" x2="32" y2="29" stroke="#e2e8f0" stroke-width="1.2"/>`;
  } else if (p.gear === 'shades') {
    faceAcc = `<rect x="18" y="26" width="10" height="6" rx="1.5" fill="#0f172a" stroke="${p.accent}" stroke-width="1"/><rect x="32" y="26" width="10" height="6" rx="1.5" fill="#0f172a" stroke="${p.accent}" stroke-width="1"/><line x1="28" y1="28" x2="32" y2="28" stroke="${p.accent}" stroke-width="1.2"/>`;
  } else if (p.gear === 'headset') {
    faceAcc = `<path d="M14 28 C14 14 46 14 46 28" fill="none" stroke="#94a3b8" stroke-width="2"/><rect x="11" y="26" width="4" height="9" rx="2" fill="${p.accent}"/><path d="M14 34 L24 38" stroke="#cbd5e1" stroke-width="1.4"/>`;
  }

  const backHair = p.longHair
    ? `<path d="M13 24 C12 36 13 48 16 52 L44 52 C47 48 48 36 47 24 Z" fill="${p.hair}"/>`
    : '';
  const beard = p.beard
    ? `<path d="M22 38 Q30 44 38 38 L37 42 Q30 46 23 42 Z" fill="${p.hair}" opacity="0.7"/>`
    : '';

  return `<svg width="${s}" height="${s}" viewBox="0 0 60 60" class="cmd-portrait-svg" xmlns="http://www.w3.org/2000/svg">
    <rect width="60" height="60" rx="7" fill="${p.bg}"/>
    <rect x="1" y="1" width="58" height="58" rx="6" fill="none" stroke="${p.accent}" stroke-opacity="0.45" stroke-width="1.5"/>
    ${backHair}
    <path d="M10 60 C12 46 20 43 30 43 C40 43 48 46 50 60 Z" fill="${p.uniform}"/>
    <path d="M25 43 L30 51 L35 43" fill="none" stroke="${p.accent}" stroke-width="1.8"/>
    <rect x="26" y="38" width="8" height="7" rx="2" fill="${p.skin}"/>
    <ellipse cx="30" cy="29" rx="13" ry="14" fill="${p.skin}"/>
    <path d="M17 26 C17 15 43 15 43 26 C40 21 20 21 17 26 Z" fill="${p.hair}"/>
    <circle cx="24" cy="29" r="1.8" fill="${p.eye}"/>
    <circle cx="36" cy="29" r="1.8" fill="${p.eye}"/>
    <path d="M26 36 Q30 38 34 36" fill="none" stroke="#9a6b52" stroke-width="1.3" stroke-linecap="round"/>
    ${beard}
    ${headGear}
    ${faceAcc}
  </svg>`;
};
