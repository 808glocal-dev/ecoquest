/* 뽀송별 1.3.0 📚 오늘의 퀴즈 · 팁 — 허브 화면 (2027-01-01)
   ────────────────────────────────────────────────────────────────────────
   · 미션 패널 맨 위 '📚 오늘의 퀴즈 · 팁' 카드를 누르면 열립니다(하단 탭바는 5개 그대로).
   · 세 갈래를 탭으로 오갑니다: 🧠 오늘의 퀴즈(quiz.js) · 💡 혜택·분리배출(tips-panel.js) · 🎮 내 별(my-star-panel.js).
   · 정적 콘텐츠 모듈만 씁니다 — 새 api 함수 없음(Vercel 12함수 유지). */
import { mountQuizPanel } from './quiz.js?v=4';
import { mountTipsPanel } from './tips-panel.js?v=3';
import { mountMyStarPanel } from './my-star-panel.js?v=4';
import { getLang } from './i18n.js?v=59';
import { getRewardStatus } from './ad-reward.js?v=10';

export const HUB_TABS = Object.freeze([
  { id: 'quiz', label: '🧠 오늘의 퀴즈', labelEn: "🧠 Today's quiz" },
  { id: 'tips', label: '💡 혜택·분리배출', labelEn: '💡 Benefits · recycling' },
  { id: 'star', label: '🎮 내 별', labelEn: '🎮 My star' },
]);

export function mountEcoHub(container, deps = {}) {
  if (!container) return null;
  const d = deps || {};
  const lang = d.lang || getLang();
  let tab = ['quiz', 'tips', 'star'].includes(d.tab) ? d.tab : 'quiz';
  const wrap = document.createElement('div');
  wrap.className = 'hub-wrap';

  function draw() {
    wrap.replaceChildren();
    const tabs = document.createElement('div');
    tabs.className = 'tabs hub-tabs';
    tabs.setAttribute('role', 'tablist');
    HUB_TABS.forEach(t => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pill' + (tab === t.id ? ' on' : '');
      b.setAttribute('role', 'tab');
      b.setAttribute('aria-selected', tab === t.id ? 'true' : 'false');
      b.textContent = lang === 'en' ? t.labelEn : t.label;
      b.addEventListener('click', () => {
        tab = t.id;
        if (typeof d.openTab === 'function') d.openTab(tab);
        else draw();
      });
      tabs.append(b);
    });
    wrap.append(tabs);
    const body = document.createElement('div');
    body.className = 'hub-body';
    wrap.append(body);
    const shared = { ...d, lang };
    if (tab === 'quiz') {
      const st = getRewardStatus();
      const solved = st && st.quiz && st.quiz.solved && st.quiz.quizSolved ? { id: st.quiz.quizSolved } : null;
      mountQuizPanel(body, { ...shared, serverSolved: solved });
    } else if (tab === 'tips') mountTipsPanel(body, shared);
    else mountMyStarPanel(body, shared);
  }

  draw();
  container.append(wrap);
  return { get tab() { return tab; }, draw };
}
