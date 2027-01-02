/* 뽀송별 1.3.0 🎮 재미 — '내 별' 성장 카드와 상세 화면 (2027-01-01)
   ────────────────────────────────────────────────────────────────────────
   · 별방울 게이지 · 다음 단계까지 남은 방울 · 요정 감성 대사 한 줄(하루 한 번, 오늘 띄운 대사).
   · 별 모습은 단계별 SVG 한 장(씨앗 → 새싹 → 꽃밭 → 숲 → 무지개 별). 이미지 파일·3D 엔진은 건드리지 않습니다.
   · 색만으로 단계를 구분하지 않도록 단계 이름을 글자로 함께 보여 주고, aria-label 로도 읽힙니다.
   · prefers-reduced-motion 에서는 애니메이션 없이 최종 모습만(CSS에서 처리). */
import { STAR_STAGES, STAR_DROPS, STAGE_LINE, STAGE_LINE_EN, stageOf, ensureStar } from './star-growth.js?v=1';
import { todayFaeryLine, faerieOfLine, lineText } from './faery-lines.js?v=1';
import { kstDayString } from './quizzes.js?v=1';
import { getLang } from './i18n.js?v=59';
import { findPet, equippedPetOf } from './pets.js?v=4';   /* 1.4.0: 내 별 카드에 함께 다니는 미니 펫 */

const NS = 'http://www.w3.org/2000/svg';
function sv(tag, attrs = {}) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, String(v));
  return e;
}

/* 단계별 '내 별' 그림 — 작은 카드와 상세 화면이 같은 그림을 씁니다 */
export function starSvg(info, size = 84) {
  const s = size, c = s / 2;
  const svg = sv('svg', { viewBox: `0 0 ${s} ${s}`, width: s, height: s, class: `mystar-art stage-${info.stage}`, role: 'img', 'aria-label': `내 별: ${info.name}` });
  const stage = info.stage;
  /* 바탕 별빛 */
  svg.append(sv('circle', { cx: c, cy: c, r: s * 0.42, fill: '#eaf6ee', opacity: stage === 0 ? 0.22 : 0.34 }));
  if (stage === 4) {
    const cols = ['#f6b26b', '#f6e3ae', '#b6e2a8', '#a8dcea', '#c9c2f0'];
    cols.forEach((col, i) => svg.append(sv('circle', { cx: c, cy: c, r: s * 0.46, fill: 'none', stroke: col, 'stroke-width': s * 0.035, 'stroke-dasharray': `${s * 0.14} ${s * 0.1}`, transform: `rotate(${i * 72} ${c} ${c})`, opacity: 0.9 })));
  }
  if (stage === 0) {
    /* 씨앗: 작은 타원 하나와 깜빡이는 별빛 2개 */
    svg.append(sv('ellipse', { cx: c, cy: c + s * 0.04, rx: s * 0.13, ry: s * 0.17, fill: '#5b6178' }));
    svg.append(sv('circle', { cx: c - s * 0.2, cy: c - s * 0.2, r: s * 0.025, fill: '#fff', class: 'mystar-twinkle' }));
    svg.append(sv('circle', { cx: c + s * 0.22, cy: c - s * 0.12, r: s * 0.02, fill: '#fff', class: 'mystar-twinkle' }));
  } else {
    /* 별 본체 */
    svg.append(sv('circle', { cx: c, cy: c, r: s * 0.28, fill: info.color, opacity: 0.92 }));
    if (stage >= 1) {
      svg.append(sv('ellipse', { cx: c - s * 0.07, cy: c - s * 0.2, rx: s * 0.08, ry: s * 0.05, fill: '#bfe6b4', transform: `rotate(-28 ${c - s * 0.07} ${c - s * 0.2})` }));
      svg.append(sv('ellipse', { cx: c + s * 0.07, cy: c - s * 0.2, rx: s * 0.08, ry: s * 0.05, fill: '#bfe6b4', transform: `rotate(28 ${c + s * 0.07} ${c - s * 0.2})` }));
    }
    if (stage >= 2) {
      const petal = ['#f5b8d0', '#f6e3ae', '#efd8ef', '#f6d3c8', '#f5b8d0'];
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        svg.append(sv('circle', { cx: (c + Math.cos(a) * s * 0.15).toFixed(1), cy: (c + Math.sin(a) * s * 0.13).toFixed(1), r: s * 0.035, fill: petal[i], class: 'mystar-flower' }));
      }
    }
    if (stage >= 3) {
      /* 작은 나무 세 그루 + 요정의 집 불빛 */
      [-0.18, 0, 0.18].forEach((dx, i) => {
        const x = c + dx * s, y = c + s * 0.2 - (i === 1 ? s * 0.03 : 0);
        svg.append(sv('rect', { x: x - s * 0.012, y: y - s * 0.02, width: s * 0.024, height: s * 0.06, fill: '#7a5c3e' }));
        svg.append(sv('circle', { cx: x, cy: y - s * 0.06, r: s * 0.055, fill: '#2f7d57' }));
      });
      svg.append(sv('circle', { cx: c + s * 0.26, cy: c + s * 0.02, r: s * 0.022, fill: '#ffe9a8', class: 'mystar-twinkle' }));
    }
  }
  return svg;
}

/* 내 별 카드가 보여 줄 값(순수 계산 — 테스트용) */
export function starModel(bag, day, lang = 'ko') {
  const d = typeof day === 'string' && day ? day : kstDayString(new Date());
  const star = ensureStar(bag && bag.star);
  const info = stageOf(star);
  const line = todayFaeryLine(bag, d);
  const f = faerieOfLine(line);
  const nextName = info.next ? (lang === 'en' ? info.next.nameEn : info.next.name) : '';
  const stageName = lang === 'en' ? info.nameEn : info.name;
  const petId = bag ? equippedPetOf(bag) : '';
  const pet = petId ? findPet(petId) : null;
  let remainingLabel;
  if (info.rainbowGateOpen) remainingLabel = lang === 'en' ? 'Rainbow gate is open — cross 50,000 team steps to finish the rainbow star' : '무지개 문이 열렸어요 — 팀과 50,000걸음을 넘기면 무지개 별이 완성돼요';
  else if (!info.next) remainingLabel = lang === 'en' ? 'Your star is a rainbow star' : '내 별이 무지개 별이 되었어요';
  else remainingLabel = lang === 'en' ? `${info.remaining} drops to ${nextName}` : `${nextName}까지 ${info.remaining}방울`;
  return {
    day: d, stage: info.stage, stageId: info.id, stageName, stageColor: info.color,
    drops: info.drops, nextName, nextAt: info.nextAt, remaining: info.remaining, progress: info.progress,
    rainbowGateOpen: info.rainbowGateOpen, teamRainbow: info.teamRainbow,
    stageLine: lang === 'en' ? STAGE_LINE_EN[info.stage] : STAGE_LINE[info.stage],
    remainingLabel, gauge: STAR_STAGES.map(s => s.stage <= info.stage),
    line: line ? { id: line.id, text: lineText(line, lang), faeryId: line.faeryId, faeryName: f ? f.name : '', faerySymbol: f ? f.symbol : '✧', faeryColor: f ? f.color : '#bcd4f2' } : null,
    /* 1.4.0: 입양해 함께 다니는 미니 펫(없으면 null) */
    pet: pet ? { id: pet.id, emoji: pet.emoji, name: lang === 'en' ? pet.nameEn : pet.name } : null,
    walked: star.walked, stepsCarry: star.stepsCarry, trashRounds: star.trashRounds, quizCorrect: star.quizCorrect, teamRainbowCount: star.teamRainbow,
  };
}

/* '가방' 화면 맨 위의 작은 내 별 카드 — 누르면 상세(내 별 탭)로 */
export function mountMyStarCard(container, deps = {}) {
  if (!container) return null;
  const d = deps || {};
  const lang = d.lang || getLang();
  const day = d.day || kstDayString(new Date());
  const m = starModel(d.bag, day, lang);
  const card = document.createElement('button');
  card.type = 'button';
  card.className = 'item mystar-card';
  card.setAttribute('aria-label', lang === 'en'
    ? `My star: ${m.stageName}. ${m.remainingLabel}.`
    : `내 별: ${m.stageName}. ${m.remainingLabel}.`);
  const art = document.createElement('div'); art.className = 'mystar-card-art';
  art.append(starSvg({ stage: m.stage, name: m.stageName, color: m.stageColor }, 62));
  const body = document.createElement('div'); body.className = 'mystar-card-body';
  const title = document.createElement('strong'); title.textContent = `🎮 내 별 · ${m.stageName}`;
  const sub = document.createElement('small'); sub.textContent = `${m.remainingLabel} · 💧 ${m.drops}`;
  const bar = document.createElement('div'); bar.className = 'mystar-bar';
  const fill = document.createElement('div'); fill.className = 'mystar-fill';
  fill.style.width = `${Math.round((m.stage === 4 ? 1 : m.progress) * 100)}%`;
  bar.append(fill);
  body.append(title, sub, bar);
  if (m.pet) {
    const petLine = document.createElement('small');
    petLine.className = 'mystar-pet';
    petLine.textContent = lang === 'en' ? `🐾 with ${m.pet.emoji} ${m.pet.name}` : `🐾 ${m.pet.emoji} ${m.pet.name}와 함께`;
    body.append(petLine);
  }
  if (m.line) {
    const line = document.createElement('small'); line.className = 'mystar-line';
    line.textContent = `${m.line.faerySymbol} ${m.line.text}`;
    body.append(line);
  }
  card.append(art, body);
  card.addEventListener('click', () => { if (typeof d.onOpen === 'function') d.onOpen(); });
  container.append(card);
  return m;
}

/* eco-hub '내 별' 탭의 전체 화면 */
export function mountMyStarPanel(container, deps = {}) {
  if (!container) return null;
  const d = deps || {};
  const lang = d.lang || getLang();
  const day = d.day || kstDayString(new Date());
  const m = starModel(d.bag, day, lang);
  const wrap = document.createElement('div'); wrap.className = 'mystar-panel';

  const hero = document.createElement('div'); hero.className = 'mystar-hero';
  const art = document.createElement('div'); art.className = 'mystar-art-box';
  art.append(starSvg({ stage: m.stage, name: m.stageName, color: m.stageColor }, 128));
  const info = document.createElement('div'); info.className = 'mystar-info';
  const badge = document.createElement('span'); badge.className = 'mystar-stage-badge'; badge.textContent = `${lang === 'en' ? 'Stage' : '단계'} ${m.stage + 1}/5 · ${m.stageName}`;
  const drops = document.createElement('div'); drops.className = 'mystar-drops'; drops.textContent = `💧 ${m.drops} ${lang === 'en' ? 'drops' : '별방울'}`;
  const gauge = document.createElement('div'); gauge.className = 'mystar-gauge';
  STAR_STAGES.forEach((st, i) => {
    const dot = document.createElement('span');
    dot.className = 'mystar-dot' + (i <= m.stage ? ' on' : '');
    dot.textContent = i <= m.stage ? '●' : '○';
    gauge.append(dot);
  });
  const bar = document.createElement('div'); bar.className = 'mystar-bar big';
  const fill = document.createElement('div'); fill.className = 'mystar-fill';
  fill.style.width = `${Math.round((m.stage === 4 ? 1 : m.progress) * 100)}%`;
  bar.append(fill);
  const next = document.createElement('small'); next.className = 'mystar-next'; next.textContent = m.remainingLabel;
  info.append(badge, drops, gauge, bar, next);
  if (m.pet) {
    const petTag = document.createElement('small');
    petTag.className = 'mystar-pet';
    petTag.textContent = lang === 'en' ? `🐾 with ${m.pet.emoji} ${m.pet.name}` : `🐾 ${m.pet.emoji} ${m.pet.name}와 함께`;
    info.append(petTag);
  }
  hero.append(art, info);
  wrap.append(hero);

  const desc = document.createElement('p'); desc.className = 'subtext'; desc.textContent = m.stageLine;
  wrap.append(desc);

  if (m.line) {
    const lineCard = document.createElement('div'); lineCard.className = 'mystar-line-card';
    lineCard.style.setProperty('--fc', m.line.faeryColor);
    const sym = document.createElement('span'); sym.className = 'mystar-line-sym'; sym.textContent = m.line.faerySymbol;
    const txt = document.createElement('div');
    const who = document.createElement('strong'); who.textContent = m.line.faeryName;
    const say = document.createElement('p'); say.className = 'mystar-line-text'; say.textContent = m.line.text;
    txt.append(who, say);
    lineCard.append(sym, txt);
    wrap.append(lineCard);
  } else {
    wrap.append(Object.assign(document.createElement('p'), { className: 'note', textContent: lang === 'en' ? 'Faerie lines appear one at a time on the moments you act.' : '요정의 한마디는 오늘 실천한 순간에 하나씩 나타나요.' }));
  }

  /* 별방울이 쌓이는 곳 */
  const how = document.createElement('div'); how.className = 'group mystar-how';
  const howTitle = document.createElement('strong'); howTitle.textContent = lang === 'en' ? 'How drops grow' : '별방울이 쌓이는 곳';
  how.append(howTitle);
  const rows = lang === 'en'
    ? [[`Walking every ${STAR_DROPS.perSteps.toLocaleString()} steps`, `+1 · remaining ${m.stepsCarry} steps`], ['Finishing a plogging round (10 pieces)', `+${STAR_DROPS.trashRound}`], ['Answering today\'s quiz', `+${STAR_DROPS.quiz}`], ['A verified photo mission', `+${STAR_DROPS.mission}`], ['Team walking 50,000 steps rainbow (once a day)', `+${STAR_DROPS.teamRainbow}`]]
    : [[`걸음 ${STAR_DROPS.perSteps.toLocaleString()}걸음마다`, `+1 · 지금까지 ${m.walked.toLocaleString()}걸음(남은 나머지 ${m.stepsCarry}걸음)`], ['줍깅 한 바퀴(10개) 완주', `+${STAR_DROPS.trashRound} · ${m.trashRounds}바퀴`], ['오늘의 퀴즈 정답', `+${STAR_DROPS.quiz} · ${m.quizCorrect}번`], ['미션 사진 인증', `+${STAR_DROPS.mission}`], ['팀 걷기 50,000걸음 무지개 (하루 1회)', `+${STAR_DROPS.teamRainbow} · ${m.teamRainbowCount}번`]];
  rows.forEach(([a, b]) => {
    const row = document.createElement('div'); row.className = 'item mystar-how-row';
    const strong = document.createElement('strong'); strong.textContent = a;
    const small = document.createElement('small'); small.textContent = b;
    row.append(strong, small);
    how.append(row);
  });
  wrap.append(how);

  const stages = document.createElement('div'); stages.className = 'mystar-stages';
  STAR_STAGES.forEach((st, i) => {
    const s = document.createElement('span');
    s.className = 'mystar-stage' + (i === m.stage ? ' on' : '') + (i < m.stage ? ' done' : '');
    const nm = lang === 'en' ? st.nameEn : st.name;
    s.textContent = i === 4 ? `🌈 ${nm}` : `${nm} ${st.at}`;
    stages.append(s);
  });
  wrap.append(stages);

  const note = document.createElement('p'); note.className = 'note';
  note.textContent = lang === 'en'
    ? 'Drops are a display number for how your star grows — no cash or item exchange. Points (1P = 1 won) still accrue on the server, separately.'
    : '별방울은 내 별이 자라는 화면용 숫자예요. 현금·아이템 교환은 없고, 포인트(1P=1원)는 지금처럼 서버가 따로 쌓아요.';
  wrap.append(note);
  container.append(wrap);
  return m;
}
