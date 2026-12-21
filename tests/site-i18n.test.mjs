/* 회사 홈페이지 한국어/English 전환 점검 (2026-12-18).
   - i18n.js 사전(KO_EN·EN_KO)이 비어 있거나 깨진 값 없이 채워졌는지,
     여섯 페이지가 모두 i18n.js를 싣는지, 언어 버튼으로 ko↔en이 왕복하는지 본다.
   - jsdom이 있으면 페이지를 실제로 그려 ?lang=en 번역과 남은 한국어(사실 정보만 남아야 함)를 확인한다.
     jsdom이 없으면 그 부분은 건너뜁니다(서버·CI에 없어도 나머지는 그대로 돕니다). */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

let JSDOM = null;
try { ({ JSDOM } = await import('jsdom')); } catch (e) {}

const read = path => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const I18N = read('../i18n.js');

const PAGES = [
  ['../index.html', '/'],
  ['../company.html', '/company.html'],
  ['../business.html', '/business.html'],
  ['../program.html', '/program.html'],
  ['../library.html', '/library.html'],
  ['../notice.html', '/notice.html'],
  ['../careers.html', '/careers.html'],
  ['../contact.html', '/contact.html'],
  ['../talent.html', '/talent.html'],
  ['../privacy.html', '/privacy'],
  ['../terms.html', '/terms'],
  ['../account-delete.html', '/account-delete'],
];

/* 영어 화면에 한국어로 남아도 되는 것: 주소·정식 한국어 법인명 같은 사실 정보 */
const HANGUL_OK = [
  /서울특별시 강남구 영동대로 602, 미켈란 107,? 6층 (n)?152호/,
  /에코퀘스트코리아 유한회사/,
];
const hangulLeft = s => {
  let t = s;
  for (const re of HANGUL_OK) t = t.replace(new RegExp(re.source, 'g'), '');
  return /[\uac00-\ud7a3]/.test(t) ? s : null;
};

test('i18n.js: 사이트 전용 저장 키를 쓰고 게임 키와 섞지 않는다', () => {
  const m = I18N.match(/var LANG_KEY\s*=\s*'([^']+)'/);
  assert.ok(m, 'LANG_KEY 선언');
  assert.equal(m[1], 'ecoquest.site.lang.v1');
  assert.notEqual(m[1], 'pposong.lang.v1');
  assert.ok(I18N.includes('?lang=') || I18N.includes("URLSearchParams(location.search).get('lang')"), '?lang= 지원');
});

test('i18n.js: 사전 값이 비었거나 undefined가 아니다', () => {
  const sandbox = { window: {}, document: { readyState: 'loading', addEventListener() {}, documentElement: {}, querySelector() { return null; }, createElement() { return { setAttribute() {}, appendChild() {} }; }, getElementById() { return null; }, head: { appendChild() {} }, body: { insertBefore() {} } }, location: { search: '', pathname: '/' }, navigator: { languages: ['ko'], language: 'ko' }, localStorage: { getItem() { return null; }, setItem() {} }, console: { warn() {} }, URLSearchParams };
  sandbox.window = sandbox;
  vm.runInNewContext(I18N, sandbox);
  const api = sandbox.EcoSiteI18n;
  assert.ok(api, 'EcoSiteI18n 노출');
  const ko2en = api.ko2en, en2ko = api.en2ko;
  assert.ok(Object.keys(ko2en).length > 400, 'KO_EN 항목 수 ' + Object.keys(ko2en).length);
  assert.ok(Object.keys(en2ko).length > 150, 'EN_KO 항목 수 ' + Object.keys(en2ko).length);
  for (const [k, v] of Object.entries(ko2en)) {
    assert.ok(k.trim() && v && typeof v === 'string', '빈 값: ' + k);
    assert.ok(!/undefined|null/.test(v), '깨진 값: ' + k + ' → ' + v);
  }
  for (const [k, v] of Object.entries(en2ko)) {
    assert.ok(k.trim() && v && typeof v === 'string', '빈 값: ' + k);
    assert.ok(!/undefined|null/.test(v), '깨진 값: ' + k + ' → ' + v);
  }
  /* 영어 번역문에 한국어가 남는 경우는 주소·정식 한국어 법인명을 인용한 문장뿐 */
  const withHangul = Object.entries(ko2en).filter(([, v]) => /[\uac00-\ud7a3]/.test(v));
  assert.ok(withHangul.length <= 5, '영어 번역문에 한국어가 남은 항목: ' + withHangul.map(([k]) => k).join(' | '));
  for (const [k, v] of withHangul) assert.equal(hangulLeft(v), null, '허용 밖 한국어: ' + k + ' → ' + v);
});

test('홈페이지 열두 페이지 모두 i18n.js를 싣는다', () => {
  for (const [file] of PAGES) {
    const html = read(file);
    assert.match(html, /<script src="\/i18n\.js" defer><\/script>/, file);
    assert.ok(!/<script src="\/game\/i18n\.js"/.test(html), file + '에 게임용 i18n이 섞임');
  }
});

test('서비스 워커가 루트 i18n.js를 캐시 목록에 넣는다', () => {
  const sw = read('../service-worker.js');
  assert.ok(sw.includes("'/i18n.js'"));
});

/* ── jsdom이 있을 때만: 실제 화면 번역 ───────────────────────────────── */
const run = async (dom) => {
  const doc = dom.window.document;
  const wait = doc.readyState === 'loading'
    ? new Promise(r => doc.addEventListener('DOMContentLoaded', r, { once: true }))
    : Promise.resolve();
  vm.runInContext(I18N, dom.getInternalVMContext());
  await wait;
};

test('영어 화면: 번역·남은 한국어·언어 버튼 왕복', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  for (const [file, urlPath] of PAGES) {
    const html = read(file);
    const dom = new JSDOM(html, { url: 'https://eco-quest.kr' + urlPath + '?lang=en', runScripts: 'outside-only', pretendToBeVisual: true });
    await run(dom);
    const doc = dom.window.document;
    assert.equal(doc.documentElement.getAttribute('lang'), 'en', urlPath + ' html lang');

    /* 보이는 글자에 'undefined'가 없고, 남은 한국어는 허용 목록뿐 */
    const walker = doc.createTreeWalker(doc.body, dom.window.NodeFilter.SHOW_TEXT);
    const bad = [];
    let n;
    while ((n = walker.nextNode())) {
      const el = n.parentElement;
      if (!el || el.closest('script,style,noscript,#langBtn,.i18n-notice')) continue;
      const t = n.nodeValue.trim();
      if (!t) continue;
      if (/undefined|null null/.test(t)) bad.push('깨진 값: ' + t);
      const h = hangulLeft(t);
      if (h) bad.push('남은 한국어: ' + h);
    }
    assert.deepEqual(bad, [], urlPath);
    assert.ok(!/[\uac00-\ud7a3]/.test(doc.title) || hangulLeft(doc.title) === null, urlPath + ' title: ' + doc.title);
    const desc = doc.querySelector('meta[name="description"]')?.getAttribute('content') || '';
    assert.equal(hangulLeft(desc), null, urlPath + ' description: ' + desc);

    /* 법적 문서에는 참고 번역 안내가 붙고, 다른 페이지에는 붙지 않는다 */
    const notice = doc.getElementById('i18n-notice');
    if (/\/(privacy|terms|account-delete)$/.test(urlPath)) {
      assert.ok(notice && /courtesy translation/.test(notice.textContent), urlPath + ' 안내문');
    } else {
      assert.equal(notice, null, urlPath + ' 안내문 없음');
    }

    /* 버튼을 누르면 한국어로 돌아간다 */
    const btn = doc.getElementById('langBtn');
    assert.ok(btn, urlPath + ' 언어 버튼');
    assert.match(btn.textContent, /한국어/);
    const h1en = doc.querySelector('h1')?.textContent;
    btn.click();
    assert.equal(doc.documentElement.getAttribute('lang'), 'ko', urlPath + ' 돌아온 lang');
    const back = doc.body.textContent;
    const h1ko = doc.querySelector('h1')?.textContent;
    assert.ok(h1ko && h1ko !== h1en, urlPath + ' h1 한국어 복원');
    assert.equal(doc.getElementById('i18n-notice'), null, urlPath + ' 안내문 제거');
    assert.match(back, /[\uac00-\ud7a3]/, urlPath + ' 한국어 본문');
    /* 원문으로 정확히 복원되는지: 처음 HTML의 제목과 같아야 한다 */
    const origTitle = (html.match(/<title>([\s\S]*?)<\/title>/) || [])[1];
    assert.equal(doc.title, origTitle, urlPath + ' title 복원');
    dom.window.close();
  }
});

test('한국어 기본: 브라우저 언어가 ko면 ?lang 없이도 한국어 그대로', JSDOM ? {} : { skip: 'jsdom 없음' }, async () => {
  const html = read('../index.html');
  const dom = new JSDOM(html, { url: 'https://eco-quest.kr/', runScripts: 'outside-only', pretendToBeVisual: true });
  Object.defineProperty(dom.window.navigator, 'languages', { get: () => ['ko-KR', 'ko'] });
  Object.defineProperty(dom.window.navigator, 'language', { get: () => 'ko-KR' });
  await run(dom);
  const doc = dom.window.document;
  assert.equal(doc.documentElement.getAttribute('lang'), 'ko');
  assert.equal(doc.querySelector('h1').textContent.replace(/\s+/g, ''), '시민의환경행동을기록하고데이터로바꿉니다');
  assert.equal(doc.getElementById('langBtn').textContent, '🌐 English');
  dom.window.close();
});
