/* 뽀송별 1.4.0 📅 매일 출석체크 — 7일 스트릭 (2027-01-02)
   ────────────────────────────────────────────────────────────────────────
   · 1~6일차 +1P · 7일차 +3P. 하루 1회(한국 시간 KST), 연속 출석이 끊기면 1일차로 리셋.
   · 포인트 적립은 서버(api/pposong-ad-reward.js kind:'checkin')만 합니다. 서버가 오늘 날짜와
     사용자 문서의 연속 출석(checkinLastDay·checkinStreak)을 직접 세서 적립해요 — 클라이언트는 claimId 만 보냅니다.
   · 앱에서 '광고 보고 2배' 보너스는 기존 kind:'ad'(+2P · 하루 5회 한도 · 흑자 단가)를 그대로 씁니다.
     웹에서는 광고를 띄울 수 없어 안내만 보여 줍니다(adRewardAvailable() === false).
   · 화면: 7일 도장 카드(A안 Forest·토스 미니멀 톤). bag.checkin = { lastDay, streak, doubledDay } 는
     서버 peek 가 오기 전 화면 표시용 사본일 뿐, 적립 판단에는 쓰지 않습니다. */
import { AD_REWARD, adRewardAvailable, claimCheckin, watchAdAndClaim, popReward, getRewardStatus, refreshRewardStatus } from './ad-reward.js?v=10';
import { getLang } from './i18n.js?v=60';

export const CHECKIN_CYCLE = 7;
export const CHECKIN_POINTS = AD_REWARD.checkin.points;          // 1P (1~6일차)
export const CHECKIN_DAY7_POINTS = AD_REWARD.checkin.day7Points; // 3P (7일차)
export const CHECKIN_AS_OF = '2027-01-02';

/* 한국 시간(KST) 날짜 문자열 YYYY-MM-DD */
export function kstDayString(date = new Date()) {
  try { return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' }).format(date); }
  catch (e) { return new Date().toISOString().slice(0, 10); }
}
/* YYYY-MM-DD 의 전날 */
export function prevDayString(day) {
  const [y, m, d] = String(day || '').split('-').map(Number);
  if (!y || !m || !d) return '';
  const t = new Date(Date.UTC(y, m - 1, d)); t.setUTCDate(t.getUTCDate() - 1);
  return t.toISOString().slice(0, 10);
}
export function checkinReward(dayIndex) { return Number(dayIndex) === CHECKIN_CYCLE ? CHECKIN_DAY7_POINTS : CHECKIN_POINTS; }

/* 로컬 사본(bag.checkin)으로 계산한 출석 상태 — 서버 peek 응답이 오기 전 표시용.
   식은 서버의 checkinView 와 같습니다: 하루 건너뛰면 1일차, 이어지면 다음 칸(7 다음은 1). */
export function checkinStateFrom(local, day) {
  const c = local && typeof local === 'object' ? local : {};
  const s = Math.max(0, Math.floor(Number(c.streak) || 0));
  const ld = typeof c.lastDay === 'string' ? c.lastDay : '';
  if (ld === day && s > 0) {
    const idx = ((s - 1) % 7) + 1, next = (idx % 7) + 1;
    return { done: true, day: idx, streak: s, reward: checkinReward(idx), nextDay: next, nextReward: checkinReward(next), local: true };
  }
  if (s > 0 && ld === prevDayString(day)) {
    const idx = (s % 7) + 1;
    return { done: false, day: idx, streak: s, reward: checkinReward(idx), nextDay: idx, nextReward: checkinReward(idx), local: true };
  }
  return { done: false, day: 1, streak: 0, reward: checkinReward(1), nextDay: 1, nextReward: checkinReward(1), local: true };
}

/* 지금 화면에 보여 줄 출석 상태: 서버 peek 응답(rewardStatus)이 있으면 그것, 없으면 로컬 사본 */
export function readCheckinState(bag, day) {
  const st = getRewardStatus();
  if (st && st.known && st.checkin) {
    const c = st.checkin;
    const d = Math.min(CHECKIN_CYCLE, Math.max(1, Math.floor(Number(c.day) || 1)));
    return {
      done: !!c.done, day: d, streak: Math.max(0, Math.floor(Number(c.streak) || 0)),
      reward: Number(c.reward) || checkinReward(d),
      nextDay: Math.min(CHECKIN_CYCLE, Math.max(1, Math.floor(Number(c.nextDay) || 1))),
      nextReward: Number(c.nextReward) || checkinReward(Number(c.nextDay) || 1), local: false,
    };
  }
  return checkinStateFrom(bag && bag.checkin, day);
}

function scrollHostOf(node){let n=node;while(n&&n!==document.body&&n!==document.documentElement){let cs=null;try{cs=typeof getComputedStyle==='function'?getComputedStyle(n):null}catch(e){}const oy=cs&&cs.overflowY;if((oy==='auto'||oy==='scroll'||oy==='overlay')&&n.scrollHeight>n.clientHeight+1)return n;n=n.parentElement}return node&&node.parentElement?node.parentElement:null}
/* 1.7.1(#88155): 구매·착용·교환 버튼으로 다시 그려도 스크롤이 맨 위로 튀지 않게 위치를 지킵니다. */
function withScrollKeep(node,fn){const sp=scrollHostOf(node);const top=sp?sp.scrollTop:0;fn();if(sp&&top)sp.scrollTop=top;}
export function mountCheckinPanel(container, deps = {}) {
  if (!container) return null;
  const d = deps || {};
  const lang = d.lang || getLang();
  const T = (ko, en) => (lang === 'en' ? en : ko);
  const day = d.day || kstDayString(new Date());
  const state = { busy: false, message: '' };
  const wrap = document.createElement('div');
  wrap.className = 'checkin-wrap';

  function bagDoubled() { return !!(d.bag && d.bag.checkin && d.bag.checkin.doubledDay === day); }

  function render() {
    if (!container.isConnected) return;
    withScrollKeep(container, renderBody);
  }

  function renderBody() {
    if (!container.isConnected) return;
    wrap.replaceChildren();
    const st = readCheckinState(d.bag, day);
    const feedback = getRewardStatus();
    const known = !!(feedback && feedback.known);
    const adRemaining = known ? Math.max(0, Number(feedback.remaining) || 0) : AD_REWARD.dailyLimit;
    const doubled = bagDoubled();

    /* 머리말 — 연속 출석과 오늘 보상 */
    const hero = document.createElement('div');
    hero.className = 'checkin-hero';
    const streakBox = document.createElement('div');
    streakBox.className = 'checkin-streak';
    const streakTitle = document.createElement('strong');
    streakTitle.textContent = st.streak > 0
      ? T(`🔥 ${st.streak}일 연속 출석${st.done ? ' 중' : ''}`, `🔥 ${st.streak}-day streak${st.done ? '' : ' so far'}`)
      : T('🌱 오늘부터 1일차', '🌱 Day 1 starts today');
    const streakSub = document.createElement('small');
    streakSub.textContent = st.done
      ? T('오늘 도장을 찍었어요. 내일 또 만나요.', "Today's stamp is in. See you tomorrow.")
      : T(`오늘 ${st.day}일차 도장을 찍어요`, `Stamp day ${st.day} today`);
    streakBox.append(streakTitle, streakSub);
    const ptBox = document.createElement('div');
    ptBox.className = 'checkin-reward';
    const ptBig = document.createElement('strong');
    ptBig.textContent = `+${st.reward}P`;
    const ptSmall = document.createElement('small');
    ptSmall.textContent = st.day === CHECKIN_CYCLE ? T('7일차 보상', 'Day 7 reward') : T('오늘 보상', "Today's reward");
    ptBox.append(ptBig, ptSmall);
    hero.append(streakBox, ptBox);
    wrap.append(hero);

    /* 7일 도장 카드 */
    const card = document.createElement('div');
    card.className = 'checkin-card';
    const head = document.createElement('div');
    head.className = 'checkin-card-head';
    const hStrong = document.createElement('strong');
    hStrong.textContent = T('7일 출석 도장', '7-day stamp card');
    const hSmall = document.createElement('small');
    hSmall.textContent = T('7일차엔 +3P · 하루 1번', 'Day 7 gives +3P · once a day');
    head.append(hStrong, hSmall);
    card.append(head);

    const days = document.createElement('div');
    days.className = 'checkin-days';
    days.setAttribute('role', 'list');
    for (let i = 1; i <= CHECKIN_CYCLE; i++) {
      const past = i < st.day || (i === st.day && st.done);
      const isToday = i === st.day && !st.done;
      const cell = document.createElement('div');
      cell.className = 'checkin-day' + (past ? ' done' : '') + (isToday ? ' today' : '') + (i === CHECKIN_CYCLE ? ' bonus' : '');
      cell.setAttribute('role', 'listitem');
      cell.setAttribute('aria-label', T(`${i}일차 ${past ? '출석 완료' : isToday ? '오늘 출석' : '아직 안 함'} · +${checkinReward(i)}P`, `Day ${i} ${past ? 'done' : isToday ? 'today' : 'upcoming'} · +${checkinReward(i)}P`));
      const num = document.createElement('span');
      num.className = 'checkin-day-num';
      num.textContent = T(`${i}일차`, `D${i}`);
      const stamp = document.createElement('span');
      stamp.className = 'checkin-stamp';
      stamp.textContent = past ? '✓' : (i === CHECKIN_CYCLE ? '★' : String(i));
      const pt = document.createElement('span');
      pt.className = 'checkin-day-pt';
      pt.textContent = `+${checkinReward(i)}P`;
      cell.append(num, stamp, pt);
      days.append(cell);
    }
    card.append(days);

    if (!st.done) {
      const go = document.createElement('button');
      go.type = 'button';
      go.className = 'primary wide checkin-go';
      go.textContent = state.busy ? T('출석 도장 찍는 중…', 'Stamping…') : T(`📅 오늘 출석하기 (+${st.reward}P)`, `📅 Check in today (+${st.reward}P)`);
      go.disabled = state.busy;
      go.addEventListener('click', doClaim);
      card.append(go);
    } else {
      const done = document.createElement('div');
      done.className = 'checkin-done';
      const strong = document.createElement('strong');
      strong.textContent = T(`✅ 오늘 출석 완료 (+${st.reward}P)`, `✅ Checked in today (+${st.reward}P)`);
      const small = document.createElement('small');
      small.textContent = T(`내일은 ${st.nextDay}일차 · +${st.nextReward}P — 잊지 않게 들러 주세요`, `Tomorrow is day ${st.nextDay} · +${st.nextReward}P`);
      done.append(strong, small);
      card.append(done);

      /* 광고 보고 2배 — 기존 광고 보상(kind:'ad', +2P · 하루 5회)을 그대로 씁니다 */
      if (doubled) {
        const gotBox = document.createElement('div');
        gotBox.className = 'checkin-ad-done';
        gotBox.textContent = T(`📺 2배 보너스도 받았어요 (+${AD_REWARD.pointsPerAd}P)`, `📺 Double bonus received (+${AD_REWARD.pointsPerAd}P)`);
        card.append(gotBox);
      } else if (adRewardAvailable() && adRemaining > 0) {
        const adBtn = document.createElement('button');
        adBtn.type = 'button';
        adBtn.className = 'checkin-ad-btn';
        adBtn.textContent = state.busy ? T('광고를 불러오고 있어요…', 'Loading ad…') : T(`📺 광고 보고 2배 보너스 (+${AD_REWARD.pointsPerAd}P)`, `📺 Watch an ad — 2× bonus (+${AD_REWARD.pointsPerAd}P)`);
        adBtn.disabled = state.busy;
        adBtn.addEventListener('click', runAdBonus);
        card.append(adBtn);
      } else if (!adRewardAvailable()) {
        const note = document.createElement('p');
        note.className = 'checkin-ad-note';
        note.textContent = T(`📱 앱에서 광고를 보면 2배 보너스(+${AD_REWARD.pointsPerAd}P)를 더 받을 수 있어요.`, `📱 In the app, watching an ad adds a 2× bonus (+${AD_REWARD.pointsPerAd}P).`);
        card.append(note);
      }
    }
    if (state.message) {
      const msg = document.createElement('p');
      msg.className = 'checkin-msg';
      msg.textContent = state.message;
      card.append(msg);
    }
    wrap.append(card);

    const rule = document.createElement('p');
    rule.className = 'note checkin-rule';
    rule.textContent = T(
      `출석 보상은 서버가 한국 시간 하루 경계로 한 번만 적립해요(1~6일차 +${CHECKIN_POINTS}P · 7일차 +${CHECKIN_DAY7_POINTS}P). 하루를 건너뛰면 1일차부터 다시 시작해요. 광고 2배 보너스는 기존 광고 보상(+${AD_REWARD.pointsPerAd}P · 하루 ${AD_REWARD.dailyLimit}회)을 써요.`,
      `The server credits check-in once per KST day (days 1–6 +${CHECKIN_POINTS}P · day 7 +${CHECKIN_DAY7_POINTS}P). Miss a day and the streak restarts at day 1. The 2× ad bonus uses the existing ad reward (+${AD_REWARD.pointsPerAd}P · ${AD_REWARD.dailyLimit}/day).`
    );
    wrap.append(rule);
  }

  async function doClaim() {
    if (state.busy) return;
    state.busy = true; state.message = ''; render();
    const res = await claimCheckin(d);
    state.busy = false;
    if (res && res.ok) {
      const r = res.result || {};
      const c = r.checkin || {};
      const got = Number(r.granted) || Number(c.reward) || checkinReward(Number(c.day) || 1);
      if (d.bag) {
        d.bag.checkin = { ...(d.bag.checkin && typeof d.bag.checkin === 'object' ? d.bag.checkin : {}), lastDay: day, streak: Math.max(0, Number(c.streak) || 0) };
        try { if (typeof d.storeBag === 'function') d.storeBag(); } catch (e) { /* 무시 */ }
      }
      popReward(`+${got}P! 📅`, Number(c.day) === CHECKIN_CYCLE ? T('7일차 출석 보상', 'Day 7 check-in') : T('오늘 출석 보상', 'Daily check-in'));
      if (typeof d.notify === 'function') d.notify(T(
        `출석 도장을 찍었어요! +${got}P (${Number(c.day) || 1}일차${Number(c.streak) > 1 ? ` · ${Number(c.streak)}일 연속` : ''})`,
        `Checked in! +${got}P (day ${Number(c.day) || 1}${Number(c.streak) > 1 ? ` · ${Number(c.streak)}-day streak` : ''})`
      ));
      render();
      if (typeof d.onClaimed === 'function') { try { d.onClaimed({ day: Number(c.day) || 1, streak: Number(c.streak) || 0, granted: got }); } catch (e) { /* 무시 */ } }
      return;
    }
    if (res && res.reason === 'already') {
      state.message = T('오늘 출석은 이미 받았어요. 내일 다시 만나요.', "Today's check-in reward was already claimed. See you tomorrow.");
      render();
      return;
    }
    state.message = (res && res.message) || T('지금은 확인하지 못했어요. 잠시 뒤 다시 시도해 주세요.', 'Could not check right now. Please try again shortly.');
    render();
  }

  async function runAdBonus() {
    if (state.busy) return;
    state.busy = true; state.message = ''; render();
    const res = await watchAdAndClaim('ad', d);
    state.busy = false;
    if (res && res.ok) {
      const got = Number((res.result || {}).granted) || AD_REWARD.pointsPerAd;
      if (d.bag) {
        d.bag.checkin = { ...(d.bag.checkin && typeof d.bag.checkin === 'object' ? d.bag.checkin : {}), doubledDay: day };
        try { if (typeof d.storeBag === 'function') d.storeBag(); } catch (e) { /* 무시 */ }
      }
      popReward(`+${got}P! 📺 2배 보너스`, T('출석 2배 보너스', 'Check-in 2× bonus'));
      if (typeof d.notify === 'function') d.notify(T(`광고를 봤어요! 출석 2배 보너스 +${got}P를 받았어요.`, `Ad watched — +${got}P check-in bonus!`));
    } else if (res && res.message) {
      state.message = res.message;
    }
    render();
  }

  render();
  container.append(wrap);
  /* 서버 peek(오늘 횟수·출석 현황)를 불러오면 그 값으로 다시 그립니다. 로그인 전이면 로컬 사본으로 보여 줍니다. */
  try {
    const u = d.getSession ? (d.getSession() || {}).user : null;
    if (u && typeof refreshRewardStatus === 'function') {
      refreshRewardStatus(u, d).then(() => { if (container.isConnected) render(); }).catch(() => {});
    }
  } catch (e) { /* 무시 */ }
  return { state, render, claim: doClaim, runAdBonus, day };
}
