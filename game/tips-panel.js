/* 뽀송별 1.3.0 💡 정보 — 돈 되는 환경 혜택 10선 & 헷갈리는 분리배출 20선 화면 (2027-01-01)
   ────────────────────────────────────────────────────────────────────────
   · 검색어 입력 + 갈래 칩(전체 · 혜택 · 종량제 · 재활용 · 전용 수거함 · 경우에 따라)으로 거릅니다.
   · 혜택 카드: 이름 → headline → howMuch → 접힌 상세(howTo·period·caveats) → 확인 배지 + 출처.
     '공식 확인'이 아니거나 괄호에 확인 안 된 부분이 있으면 노란 '확인 필요' 배지를 솔직하게 답니다.
     카드마다 '2027-01-01 기준'을 붙입니다.
   · 분리배출 카드: 품목 → 큰 결론(verdict, 글자 배지) → answer → '흔한 오해' 한 줄 → 접힌 상세 + 출처.
     '🌱 해봤어요'를 누르면 deps.onDidIt(tip) 로 알려 요정 대사(되살이 요정)를 잇습니다.
   · '우리 동네 기준이 우선' 안내를 아래에 항상 둡니다. */
import { MONEY_BENEFITS, RECYCLING_TIPS, TIP_FILTERS, BIN_LABELS, TIPS_LABEL_AS_OF, checkNote, isOfficial, binOf, benefitText, tipText, filterTips } from './eco-tips.js?v=1';
import { getLang } from './i18n.js?v=54';

export function mountTipsPanel(container, deps = {}) {
  if (!container) return null;
  const d = deps || {};
  const mk = d.makeElement || ((tag, cls, txt) => { const e = document.createElement(tag); e.className = cls || ''; e.textContent = txt || ''; return e; });
  const lang = d.lang || getLang();
  const view = { q: '', filter: 'all' };

  function badge(text, cls) { const s = document.createElement('span'); s.className = 'tips-badge ' + (cls || ''); s.textContent = text; return s; }

  function cardShell(cls) { const c = document.createElement('div'); c.className = 'item tips-card ' + (cls || ''); return c; }

  function detailsBlock(rows) {
    const det = document.createElement('details');
    det.className = 'tips-more';
    const sum = document.createElement('summary'); sum.textContent = lang === 'en' ? 'More details' : '자세히 보기';
    det.append(sum);
    rows.forEach(([label, value]) => {
      if (!value) return;
      const row = document.createElement('p'); row.className = 'tips-row';
      const b = document.createElement('b'); b.textContent = label + ' ';
      row.append(b, document.createTextNode(String(value)));
      det.append(row);
    });
    return det;
  }

  function sourceLink(url, note) {
    if (!url) return null;
    const p = document.createElement('p'); p.className = 'tips-source';
    p.append(document.createTextNode(`${lang === 'en' ? 'Source' : '출처'} · `));
    const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
    a.textContent = note || url;
    p.append(a);
    return p;
  }

  function benefitCard(b) {
    const t = benefitText(b, lang);
    const card = cardShell('benefit');
    const head = mk('div', 'tips-head');
    head.append(badge(`💰 #${b.rank}`, 'rank'));
    head.append(mk('strong', 'tips-title', t.name));
    card.append(head);
    card.append(mk('p', 'tips-headline', t.headline));
    card.append(mk('p', 'tips-howmuch', t.howMuch));
    card.append(detailsBlock(lang === 'en'
      ? [['How to', t.howTo], ['Period', t.period], ['Caveats', t.caveats]]
      : [['이용 방법', t.howTo], ['기간', t.period], ['주의', t.caveats]]));
    const foot = mk('div', 'tips-foot');
    const note = checkNote(b.verification);
    if (isOfficial(b.verification) && !note) foot.append(badge(lang === 'en' ? 'Official' : '공식 확인', 'ok'));
    else if (isOfficial(b.verification)) { foot.append(badge(lang === 'en' ? 'Official' : '공식 확인', 'ok')); foot.append(badge(`${lang === 'en' ? 'Check needed' : '확인 필요'} · ${note}`, 'warn')); }
    else foot.append(badge(`${lang === 'en' ? 'Check needed' : '확인 필요'} · ${note || b.verification}`, 'warn'));
    foot.append(badge(lang === 'en' ? 'As of 2027-01-01' : TIPS_LABEL_AS_OF, 'asof'));
    card.append(foot);
    const src = sourceLink(b.sourceUrl, b.sourceNote);
    if (src) card.append(src);
    return card;
  }

  function tipCard(tip) {
    const t = tipText(tip, lang);
    const card = cardShell('recycle');
    const bin = binOf(tip);
    const binLabel = lang === 'en' ? BIN_LABELS[bin].labelEn : BIN_LABELS[bin].label;
    card.append(mk('strong', 'tips-title', t.item));
    const verdictRow = mk('div', 'tips-verdict');
    verdictRow.append(badge(binLabel, 'bin ' + bin));
    verdictRow.append(mk('span', 'tips-verdict-text', t.verdict));
    card.append(verdictRow);
    card.append(mk('p', 'tips-answer', t.answer));
    card.append(mk('p', 'tips-mistake', `✗ ${lang === 'en' ? 'Common mistake' : '흔한 오해'} · ${t.commonMistake}`));
    card.append(detailsBlock([[lang === 'en' ? 'Detail' : '더 알아보기', t.detail]]));
    const foot = mk('div', 'tips-foot');
    foot.append(badge(lang === 'en' ? 'As of 2027-01-01' : TIPS_LABEL_AS_OF, 'asof'));
    const did = document.createElement('button');
    did.type = 'button'; did.className = 'pill tips-did';
    const done = !!(d.didTips && d.didTips.includes(tip.id));
    did.textContent = done ? (lang === 'en' ? '🌱 Done today' : '🌱 해봤어요 ✓') : (lang === 'en' ? '🌱 I did this' : '🌱 해봤어요');
    did.disabled = done;
    did.addEventListener('click', () => { if (typeof d.onDidIt === 'function') d.onDidIt(tip); });
    foot.append(did);
    card.append(foot);
    const src = sourceLink(tip.sourceUrl, tip.sourceNote);
    if (src) card.append(src);
    return card;
  }

  function render() {
    container.replaceChildren();
    const wrap = mk('div', 'tips-wrap');
    const search = document.createElement('input');
    search.type = 'search'; search.className = 'tips-search'; search.value = view.q;
    search.placeholder = lang === 'en' ? 'Search — e.g. paper cup, cashback' : '검색 — 예: 종이컵, 캐시백';
    search.setAttribute('aria-label', lang === 'en' ? 'Search tips' : '혜택·분리배출 검색');
    search.addEventListener('input', () => { view.q = search.value; renderList(); });
    wrap.append(search);

    const chips = mk('div', 'tabs tips-filters');
    TIP_FILTERS.forEach(f => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pill' + (view.filter === f.id ? ' on' : '');
      b.textContent = lang === 'en' ? f.labelEn : f.label;
      b.addEventListener('click', () => { view.filter = f.id; render(); });
      chips.append(b);
    });
    wrap.append(chips);

    const list = mk('div', 'tips-list');
    wrap.append(list);
    container.append(wrap);

    function renderList() {
      list.replaceChildren();
      const { benefits, tips } = filterTips({ query: view.q, filter: view.filter });
      const count = mk('p', 'note tips-count', lang === 'en'
        ? `Showing ${benefits.length + tips.length} of ${MONEY_BENEFITS.length + RECYCLING_TIPS.length} · money benefits ${MONEY_BENEFITS.length} · recycling ${RECYCLING_TIPS.length}`
        : `전체 ${MONEY_BENEFITS.length + RECYCLING_TIPS.length}개 중 ${benefits.length + tips.length}개 · 돈 되는 혜택 ${MONEY_BENEFITS.length} · 분리배출 ${RECYCLING_TIPS.length}`);
      list.append(count);
      if (!benefits.length && !tips.length) {
        list.append(mk('p', 'status', lang === 'en' ? 'No results. Try another word.' : '찾는 항목이 없어요. 다른 말로 검색해 보세요.'));
        return;
      }
      if (benefits.length) {
        list.append(mk('div', 'tips-section', lang === 'en' ? '💰 Money benefits' : '💰 돈 되는 환경 혜택 10선'));
        benefits.forEach(b => list.append(benefitCard(b)));
      }
      if (tips.length) {
        list.append(mk('div', 'tips-section', lang === 'en' ? '♻️ Confusing recycling 20' : '♻️ 헷갈리는 분리배출 20선'));
        tips.forEach(t => list.append(tipCard(t)));
      }
    }
    renderList();
  }

  render();
  return { render, view };
}
