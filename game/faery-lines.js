/* 뽀송별 1.3.0 🎮 재미 — 요정 감성 대사 20개 (2027-01-01)
   ────────────────────────────────────────────────────────────────────────
   · 요정 16종은 game/faeries.js 의 실제 id·이름·상징을 그대로 씁니다(새 요정을 지어내지 않습니다).
   · 한 화면에 하나만, 같은 대사는 하루 한 번: bag.faeryLines = { day:'YYYY-MM-DD', shown:['L01',...], last:'L01' }
     날이 바뀌면 shown 을 비웁니다. 대사 자리는 '내 별' 카드 한 곳입니다.
   · 대사가 붙는 순간(이벤트): 걸음(1,000·5,000·점심 산책) · 밤 인사 · 분리배출 팁 '해봤어요' ·
     퀴즈 정답(처음·장바구니/개인컵) · 미션 인증(요정별) · 요정 첫 만남·세 번째 만남 · 줍깅 한 바퀴 완주 ·
     팀 걷기 50,000걸음 무지개 · 내 별 단계 상승 · 팀원에게 박수.
   · 모든 대사는 한국어 + English(en) 한 줄씩을 함께 가집니다. */
import { FAERIES } from './faeries.js?v=7';

export const FAERY_LINES = Object.freeze([
  { id: 'L01', faeryId: 'step', when: '오늘 첫 걸음이 1,000걸음을 넘었을 때', text: '천천히 걷는 날도 괜찮아요. 내 별의 바람은 그 속도에 맞춰 불어요.', en: "Slow days are okay too. My star's breeze blows at your pace." },
  { id: 'L02', faeryId: 'step', when: '5,000걸음 목표를 채웠을 때', text: '오늘의 한 걸음이 어제의 별과 오늘의 별을 이어 줬어요.', en: "Today's step joined yesterday's star to today's." },
  { id: 'L03', faeryId: 'lightsout', when: '저녁에 불을 끄고 화면을 닫을 때', text: '불을 끄고 누우면, 내 별에도 작은 별이 하나 켜져요.', en: 'When you switch off the lights and lie down, a little star lights up on your star too.' },
  { id: 'L04', faeryId: 'lightsout', when: '밤 10시 이후 앱을 다시 열었을 때', text: '스위치를 내리는 그 순간, 창밖 하늘에 맑은 별 하나가 보여요.', en: 'The moment you flip the switch off, one clear star shows outside your window.' },
  { id: 'L05', faeryId: 'revive', when: '분리배출 팁을 읽고 해봤어요를 눌렀을 때', text: '버린 것에 다시 이름을 붙여 주면, 별이 반짝이기 시작해요.', en: 'When you give what you threw away a name again, the star begins to shine.' },
  { id: 'L06', faeryId: 'totte', when: '장바구니·개인컵 퀴즈를 맞혔을 때', text: '장바구니 속 세상은 조금 더 가볍고, 마음은 조금 더 넉넉해요.', en: 'The world inside a shopping bag is a little lighter, and your heart a little fuller.' },
  { id: 'L07', faeryId: 'crumb', when: '음식물 관련 미션을 인증했을 때', text: '그릇을 비우는 건 별에게 보내는 가장 조용한 인사예요.', en: 'Clearing your plate is the quietest greeting you can send a star.' },
  { id: 'L08', faeryId: 'tumbler', when: '텀블러 미션(m1·m13·m30)을 인증했을 때', text: '내 컵 하나가 오늘의 바람을 푸르게 데리고 다녀요.', en: 'One cup of your own carries today\u2019s breeze around in blue.' },
  { id: 'L09', faeryId: 'greenbite', when: '채식·초록 식사 미션(m3·m17·m35)을 인증했을 때', text: '초록 한 입, 그 작은 초록이 오늘의 별을 키워요.', en: 'One green bite — that little green grows today\u2019s star.' },
  { id: 'L10', faeryId: 'sprinkle', when: '샤워 5분 미션(m7·m36)을 인증했을 때', text: '틀어 놓은 물을 잠그는 손, 그 손이 바다를 지켜요.', en: 'The hand that turns the water off — that hand guards the sea.' },
  { id: 'L11', faeryId: 'sprout', when: '새싹 요정을 처음 만났을 때(도감 첫 등록)', text: '아직 작아요? 괜찮아요. 저는 기다리는 걸 제일 잘해요.', en: 'Still small? That\u2019s okay. Waiting is what I do best.' },
  { id: 'L12', faeryId: 'shell', when: '빨대 없는 주문·다회용컵 미션(m18·m21)을 인증했을 때', text: '빨대 없이 마신 한 모금, 파도가 조용히 박수를 쳐요.', en: 'One sip without a straw, and the waves clap quietly.' },
  { id: 'L13', faeryId: 'sparkle', when: '같은 요정을 3번째 만났을 때', text: '오랜 친구처럼 아껴 쓴 물건이 내 별에서 제일 반짝여요.', en: 'Things kept with care, like an old friend, shine brightest on my star.' },
  { id: 'L14', faeryId: 'neighbor', when: '팀원에게 박수를 보냈을 때', text: '건넨 마음은 가벼워지고, 별은 그만큼 단단해져요.', en: 'A heart given away grows lighter, and the star grows firmer by as much.' },
  { id: 'L15', faeryId: 'sweep', when: '줍깅 한 바퀴(10/10)를 완주했을 때', text: '길에서 주운 하나, 내 별에 예쁜 길 하나가 생겼어요.', en: 'One thing picked up on the road — one pretty path was made on my star.' },
  { id: 'L16', faeryId: 'sweep', when: '팀 걷기 50,000걸음 무지개를 처음 넘겼을 때', text: '무지개가 별을 걸었어요. 함께 걸어 준 발자국이 이렇게 빛나요.', en: 'A rainbow crossed the star. The footprints we made together shine like this.' },
  { id: 'L17', faeryId: 'starlight', when: '퀴즈를 처음 맞혔을 때', text: '고마워요, 오늘도 애써 줘서. 그 말이 별을 데우는 온기예요.', en: 'Thank you for trying again today. Those words are the warmth that heats the star.' },
  { id: 'L18', faeryId: 'starlight', when: '내 별이 다음 단계로 자랐을 때', text: '내 별이 한 뼘 자랐어요. 이건 오늘까지 놓지 않은 당신의 모양이에요.', en: 'My star grew a hand-span. This is the shape of you, who held on until today.' },
  { id: 'L19', faeryId: 'pocket', when: '안 쓰는 전자 미션(m20·m25)을 인증했을 때', text: '안 쓰는 전자도 잘 넣어 두면, 다시 반짝일 자리를 찾아요.', en: 'Even unused electronics find a place to shine again when put away with care.' },
  { id: 'L20', faeryId: 'noon', when: '낮 12시~오후 3시에 걸음·산책 기록이 들어왔을 때', text: '햇빛과 바람으로 달려요. 그 속도가 세상에서 제일 정확한 계속이에요.', en: "Running on sunlight and wind — that pace is the truest 'keep going' in the world." },
]);

const BY_ID = new Map(FAERY_LINES.map(l => [l.id, l]));
const FAERIE_BY_ID = new Map(FAERIES.map(f => [f.id, f]));
export function lineById(id) { return BY_ID.get(String(id || '')) || null; }
export function faerieOfLine(line) { return line ? FAERIE_BY_ID.get(line.faeryId) || null : null; }

/* 미션 인증 때 요정 id 별로 붙는 대사 (m1·m13·m30 → tumbler → L08 등) */
export const FAERIE_LINE_BY_FAERIE = Object.freeze({
  crumb: 'L07', tumbler: 'L08', greenbite: 'L09', sprinkle: 'L10', shell: 'L12', pocket: 'L19',
});
/* 장바구니·개인컵 이야기 퀴즈면 장바구니 요정 대사 */
const BAG_QUIZ = /장바구니|개인컵|텀블러/;

/* 어떤 순간에 어느 대사를 띄울지 — event 와 detail 로 대사 id 를 고릅니다(없으면 null). */
export function lineForEvent(event, detail = {}) {
  const d = detail || {};
  switch (event) {
    case 'steps:1000': return 'L01';
    case 'steps:5000': return 'L02';
    case 'steps:noon': return 'L20';
    case 'night:evening': return 'L03';
    case 'night:late': return 'L04';
    case 'tip:done': return 'L05';
    case 'clap': return 'L14';
    case 'trash:round': return 'L15';
    case 'team:rainbow': return 'L16';
    case 'stage:up': return 'L18';
    case 'quiz': {
      if (d.firstCorrect) return 'L17';
      if (BAG_QUIZ.test(String(d.question || ''))) return 'L06';
      return null;
    }
    case 'mission': {
      if (d.isNew && d.faeryId === 'sprout') return 'L11';
      if (Number(d.count) === 3) return 'L13';
      return FAERIE_LINE_BY_FAERIE[d.faeryId] || null;
    }
    default: return null;
  }
}

export function readFaeryLines(bag) {
  const v = bag && typeof bag.faeryLines === 'object' && bag.faeryLines ? bag.faeryLines : {};
  return { day: typeof v.day === 'string' ? v.day : '', shown: Array.isArray(v.shown) ? v.shown.filter(x => typeof x === 'string') : [], last: typeof v.last === 'string' ? v.last : '' };
}
/* 대사 하나를 오늘 처음이면 기록합니다. 오늘 이미 띄운 대사면 null (하루 한 번). */
export function noteFaeryLine(bag, lineId, day) {
  const line = lineById(lineId);
  if (!line || !bag) return null;
  const today = typeof day === 'string' && day ? day : '';
  const cur = readFaeryLines(bag);
  const shown = cur.day === today ? cur.shown.slice() : [];
  if (shown.includes(line.id)) { bag.faeryLines = { day: today || cur.day, shown, last: cur.last || line.id }; return null; }
  shown.push(line.id);
  bag.faeryLines = { day: today || cur.day, shown: shown.slice(-40), last: line.id };
  return line;
}
/* 이벤트로 대사 찾기 + 기록을 한 번에 */
export function noteFaeryEvent(bag, event, detail, day) {
  return noteFaeryLine(bag, lineForEvent(event, detail), day);
}
/* 오늘 마지막으로 띄운 대사 — '내 별' 카드에 보여 줍니다(없으면 null → 대사 자리를 비웁니다) */
export function todayFaeryLine(bag, day) {
  const cur = readFaeryLines(bag);
  if (!cur.last) return null;
  if (day && cur.day && cur.day !== day) return null;
  if (cur.day && cur.shown.length && !cur.shown.includes(cur.last)) return null;
  return lineById(cur.last);
}
export function lineText(line, lang = 'ko') {
  if (!line) return '';
  return lang === 'en' && line.en ? line.en : line.text;
}
