/* 뽀송별 1.3.0 🧠 오늘의 1줄 환경 퀴즈 — 화면 (2027-01-01)
   ────────────────────────────────────────────────────────────────────────
   · 하루 1문제(quizzes.js dayQuizIndex, KST). 보기 2~3개 → 정답이면 초록 체크 + 해설 + 출처 + '+1P'.
   · 포인트 적립은 서버(api/pposong-ad-reward.js kind:'quiz')만 합니다. 클라이언트는 choiceIndex 만 보내요.
   · 틀리면: '광고 보고 힌트·재도전' — 앱에서는 기존 보상형 광고(kind:'ad', 2P·하루 5회 한도)를 보고 돌아온 뒤에만
     힌트(오답 보기 1개 지우기 + 해설)와 다시 도전 버튼을 엽니다. 웹에서는 안내만 보여요(광고 없음).
   · 정답을 처음 맞히면 deps.onSolved({quiz, firstCorrect, result}) 로 알려 '내 별' 별방울 +1 과 요정 대사를 잇습니다.
   · bag.quiz = { day, solved: { q05: '2027-01-03' }, streak } — 화면 표시·복습용일 뿐 포인트엔 영향 없음. */
import { getTodayQuiz, quizById, quizText, kstDayString, QUIZ_CATEGORY_EN, QUIZ_REWARD } from './quizzes.js?v=1';
import { AD_REWARD, adRewardAvailable, claimQuizAnswer, watchAdAndClaim, popReward } from './ad-reward.js?v=10';
import { getLang } from './i18n.js?v=60';

function readQuizBag(bag) {
  const q = bag && typeof bag.quiz === 'object' && bag.quiz ? bag.quiz : {};
  return { day: typeof q.day === 'string' ? q.day : '', solved: q.solved && typeof q.solved === 'object' ? q.solved : {}, streak: Math.max(0, Number(q.streak) || 0) };
}
function writeQuizSolved(bag, quizId, day) {
  const cur = readQuizBag(bag);
  // 어제까지 이어서 맞혔는지로 연속 일수 계산(표시용)
  let streak = 1;
  if (cur.day && cur.day !== day) {
    const prev = new Date(cur.day + 'T00:00:00Z').getTime();
    const now = new Date(day + 'T00:00:00Z').getTime();
    streak = (now - prev === 86400000) ? cur.streak + 1 : 1;
  } else streak = Math.max(1, cur.streak);
  bag.quiz = { day, solved: { ...cur.solved, [quizId]: day }, streak };
  return bag.quiz;
}
function todayLine(day) {
  const d = new Date();
  const h = Number(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Seoul', hour: '2-digit', hour12: false }).format(d));
  return { date: day, hour: Number.isFinite(h) ? h : 12 };
}

export function mountQuizPanel(container, deps = {}) {
  if (!container) return null;
  const d = deps || {};
  const mk = d.makeElement || ((tag, cls, txt) => { const e = document.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; });
  const mkBtn = d.makeButton || ((label, cb, o = {}) => { const b = document.createElement('button'); b.type = 'button'; b.className = o.className || 'item'; b.textContent = label; b.disabled = !!o.disabled; b.addEventListener('click', cb); return b; });
  const mkP = d.makeParagraph || ((t, cls) => { const p = document.createElement('p'); p.className = cls || 'subtext'; p.textContent = t || ''; return p; });
  const lang = d.lang || getLang();
  const day = d.day || kstDayString(new Date());
  const today = getTodayQuiz(d.date || new Date());
  const saved = readQuizBag(d.bag);
  const state = {
    quiz: today,
    solved: !!(today && saved.solved[today.id] === day) || !!(d.serverSolved && d.serverSolved.id === today.id),
    wrong: false,
    chosen: null,
    hintUnlocked: false,
    eliminated: null,
    busy: false,
    message: '',
  };

  function render() {
    container.replaceChildren();
    const wrap = mk('div', 'quiz-wrap');
    const q = state.quiz;
    const txt = quizText(q, lang);
    const cat = lang === 'en' ? (QUIZ_CATEGORY_EN[q.category] || q.category) : q.category;
    const head = mk('div', 'quiz-head');
    head.append(mk('span', 'quiz-chip', `🧠 ${cat}`));
    head.append(mk('span', 'quiz-asof', lang === 'en' ? 'As of 2027-01-01' : '2027-01-01 기준'));
    wrap.append(head);

    const card = mk('div', 'quiz-card');
    card.append(mk('strong', 'quiz-q', txt.question));
    const list = mk('div', 'quiz-choices');
    txt.choices.forEach((choice, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'quiz-choice';
      const mark = document.createElement('span'); mark.className = 'quiz-mark';
      mark.textContent = `${i + 1}`;
      const label = document.createElement('span'); label.className = 'quiz-choice-text'; label.textContent = choice;
      b.append(mark, label);
      if (state.solved) {
        b.disabled = true;
        if (i === q.answerIndex) b.classList.add('correct');
      } else if (state.wrong && state.eliminated === i) {
        b.disabled = true; b.classList.add('eliminated');
      } else if (state.wrong && state.chosen === i) {
        b.classList.add('wrong');
      }
      if (state.busy) b.disabled = true;
      b.addEventListener('click', () => submit(i));
      list.append(b);
    });
    card.append(list);
    wrap.append(card);

    if (state.solved) {
      const okBox = mk('div', 'quiz-result ok');
      okBox.append(mk('strong', '', `✅ ${lang === 'en' ? 'Today\'s quiz +1P! See you tomorrow.' : '오늘의 퀴즈 +1P! 내일 또 만나요.'}`));
      okBox.append(mk('p', 'quiz-explain', txt.explainShort));
      wrap.append(okBox);
    } else if (state.wrong) {
      const box = mk('div', 'quiz-result wrong');
      box.append(mk('strong', '', state.hintUnlocked
        ? (lang === 'en' ? 'Here is a hint. Try once more.' : '힌트를 열었어요. 한 번 더 해 볼까요?')
        : (lang === 'en' ? 'Not quite yet. Watch an ad to get a hint and try again?' : '아직이에요. 광고를 보고 힌트를 받아 다시 도전해 볼까요?')));
      if (state.hintUnlocked) box.append(mk('p', 'quiz-explain', state.hint || txt.explainShort));
      wrap.append(box);
    } else if (state.message) {
      wrap.append(mkP(state.message, 'status'));
    }

    if (!state.solved && state.wrong && !state.hintUnlocked) {
      if (adRewardAvailable()) {
        const adBtn = mkBtn(`📺 ${lang === 'en' ? 'Watch an ad for a hint & retry' : '광고 보고 힌트·재도전'}`, runHintAd, { className: 'primary wide quiz-ad-btn' });
        adBtn.disabled = state.busy;
        if (state.busy) adBtn.textContent = lang === 'en' ? 'Loading ad…' : '광고를 불러오고 있어요…';
        wrap.append(adBtn);
      } else {
        wrap.append(mkP(lang === 'en'
          ? '📱 In the Puffstar app, watching an ad opens a hint and a retry.'
          : '📱 앱에서 광고를 보면 힌트와 다시 도전이 열려요.', 'note'));
      }
    }
    if (state.solved || state.hintUnlocked) {
      const src = mk('p', 'quiz-source');
      src.append(document.createTextNode(`${lang === 'en' ? 'Source' : '출처'} · `));
      const a = document.createElement('a');
      a.href = q.sourceUrl; a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.textContent = q.sourceNote || q.sourceUrl;
      src.append(a);
      wrap.append(src);
    }
    wrap.append(mkP(lang === 'en'
      ? `Today's 1-line quiz is one a day (KST). A correct answer earns +${QUIZ_REWARD.points}P once a day — the server checks the answer and credits it.`
      : `오늘의 1줄 퀴즈는 하루 1문제예요(한국 시간). 정답이면 +${QUIZ_REWARD.points}P(하루 1회) — 정답 확인과 적립은 서버가 해요.`, 'note'));
    container.append(wrap);
  }

  async function submit(choiceIndex) {
    if (state.busy || state.solved) return;
    const q = state.quiz;
    state.busy = true; state.message = '';
    state.chosen = choiceIndex;
    render();
    /* 허브 deps(rewardDeps 를 펼쳐 받음)를 그대로 넘깁니다 — getSession·ensureGuestSession·fetchProfile·notify 가 모두 들어 있어요. */
    const depsForClaim = (d.rewardDeps && d.rewardDeps.getSession) ? { ...d.rewardDeps, ...d } : d;
    const res = await claimQuizAnswer(q.id, choiceIndex, depsForClaim);
    state.busy = false;
    if (res.ok) {
      state.solved = true; state.wrong = false; state.chosen = null;
      const firstCorrect = !readQuizBag(d.bag).solved[q.id];
      writeQuizSolved(d.bag, q.id, day);
      try { if (typeof d.storeBag === 'function') d.storeBag(); } catch (e) { /* 무시 */ }
      const got = Number((res.result || {}).granted) || AD_REWARD.quiz.points;
      popReward(`+${got}P! 🧠`, lang === 'en' ? 'Today\'s quiz' : '오늘의 1줄 환경 퀴즈');
      if (typeof d.notify === 'function') d.notify(lang === 'en' ? `Correct! +${got}P for today's quiz.` : `정답이에요! 오늘의 퀴즈 +${got}P를 받았어요.`);
      try { if (typeof d.onSolved === 'function') d.onSolved({ quiz: q, firstCorrect, result: res.result || {} }); } catch (e) { console.warn('[quiz] onSolved 오류', e && e.message); }
      render();
      return;
    }
    if (res.reason === 'already') {
      state.solved = true; state.wrong = false; state.chosen = null;
      if (typeof d.notify === 'function') d.notify(lang === 'en' ? 'You already got today\'s quiz reward.' : '오늘의 퀴즈 보상은 이미 받았어요.');
      render();
      return;
    }
    if (res.reason === 'not-today') {
      state.message = lang === 'en' ? 'That is not today\'s quiz. Reopen to see today\'s question.' : '오늘의 퀴즈가 아니에요. 다시 열어 오늘 문제를 확인해 주세요.';
      render();
      return;
    }
    if (res.reason === 'wrong') {
      state.wrong = true; state.message = '';
      if (typeof d.notify === 'function') d.notify(lang === 'en' ? 'Not quite. Try again after a hint.' : '아직 정답이 아니에요.');
      render();
      return;
    }
    state.message = res.message || (lang === 'en' ? 'Could not check right now. Please try again shortly.' : '지금은 확인하지 못했어요. 잠시 뒤 다시 시도해 주세요.');
    render();
  }

  async function runHintAd() {
    if (state.busy || state.hintUnlocked) return;
    state.busy = true; render();
    const adDeps = (d.rewardDeps && d.rewardDeps.getSession) ? { ...d.rewardDeps, ...d } : d;
    const res = await watchAdAndClaim('ad', adDeps);
    state.busy = false;
    if (res && res.ok) {
      const got = Number((res.result || {}).granted) || AD_REWARD.pointsPerAd;
      popReward(`+${got}P! 📺`, lang === 'en' ? 'Ad reward' : '광고 보상');
      state.hintUnlocked = true;
      const txt = quizText(state.quiz, lang);
      state.hint = txt.explainShort;
      const wrongIdx = txt.choices.map((_, i) => i).find(i => i !== state.quiz.answerIndex && i !== state.chosen);
      state.eliminated = typeof wrongIdx === 'number' ? wrongIdx : null;
      state.wrong = true;
      if (typeof d.notify === 'function') d.notify(lang === 'en' ? 'Hint unlocked. One wrong choice was removed — try again.' : '힌트를 열었어요. 틀린 보기 하나를 지웠으니 다시 도전해 보세요.');
    }
    render();
  }

  render();
  return { state, render, submit, runHintAd, quiz: today };
}

export { quizById };
