/* 화면 뼈대 점검: main.js가 el('...')로 찾는 요소가 실제로 배포되는 HTML에 있는지 확인합니다.
   (2026-12-11) 요소 두 개(#nearTravelerBtn, #travelerChip)가 빠진 채로 배포되어
   main.js 초기화가 중간에 멈추고 모든 메뉴 패널이 열리지 않았던 일을 다시 겪지 않게 합니다.
   같은 날 두 번째 사고도 있었습니다: 실제로 서비스되는 화면은 루트 index.html인데
   점검은 game/index.html만 보고 있어서, 루트에만 빠진 #visitorLabels(3D 이름표)를 놓쳤습니다.
   (2026-12-16) 사이트 첫 화면이 회사 홈페이지로 바뀌면서 게임 화면은 /game/ 한 곳에서만
   서비스됩니다. 루트 index.html은 게임 요소를 더 이상 갖지 않으므로 점검 대상에서 빼고,
   대신 홈페이지가 게임으로 가는 길과 스토어 심사용 주소를 제대로 들고 있는지 확인합니다.
   node:test + 파일 읽기만 쓰므로 jsdom 없이도 돕니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read=path=>fs.readFileSync(new URL(path,import.meta.url),'utf8');

/* main.js가 런타임에 만들어 쓰는 요소(정적 HTML에 없어도 됨) */
const DYNAMIC=new Set(['starDetail']);

/* 게임 화면이 실제로 서비스되는 곳: eco-quest.kr/game/ */
const PAGES=['../game/index.html'];

test('main.js가 찾는 모든 요소가 게임 화면 HTML에 있다', () => {
 const js=read('../game/main.js');
 const ids=[...new Set([...js.matchAll(/el\('([^']+)'\)/g)].map(m=>m[1]))];
 assert(ids.length>20);
 for(const page of PAGES){
  const html=read(page);
  const missing=ids.filter(id=>!DYNAMIC.has(id)&&!new RegExp(`id="${id}"`).test(html));
  assert.deepEqual(missing,[],page+'에 없는 요소: '+missing.join(', '));
 }
});

test('여행자·대화·알림에 쓰는 요소가 게임 화면에 있다', () => {
 for(const page of PAGES){
  const html=read(page);
  for(const id of ['nearTravelerBtn','travelerChip','panel','panelBody','panelTitle','visitorLabels','toast','actions']) {
   assert(html.includes(`id="${id}"`),page+'에 #'+id+' 필요');
  }
 }
});

test('페이지가 부르는 스크립트·스타일 파일이 실제로 있다', () => {
 for(const page of PAGES){
  const html=read(page);
  const base='../game/';
  const refs=[...html.matchAll(/(?:src|href)="([^"]+?\.(?:js|css))(?:\?v=\d+)?"/g)].map(m=>m[1]);
  const names=refs.map(ref=>ref.split('/').pop());
  assert(names.includes('main.js'),page+'이 main.js를 불러야 합니다');
  assert(names.includes('style.css'),page+'이 style.css를 불러야 합니다');
  for(const ref of refs){
   /* '/game/...'는 저장소 루트 기준, './...'는 그 페이지 폴더 기준 */
   const target=ref.startsWith('/')?'..'+ref:base+ref.replace(/^\.\//,'');
   assert(fs.existsSync(new URL(target,import.meta.url)),target+' 없음 ('+page+')');
  }
  /* 캐시 무효화용 쿼리 버전이 붙어 있어야 기존 기기에서도 새 파일이 내려옵니다. */
  assert(/main\.js\?v=\d+/.test(html),page+'의 main.js에 버전 쿼리 필요');
  assert(/style\.css\?v=\d+/.test(html),page+'의 style.css에 버전 쿼리 필요');
 }
});

test('루트 index.html은 회사 홈페이지이고 게임으로 가는 길이 있다', () => {
 const home=read('../index.html');
 /* 게임 화면을 홈에 다시 넣지 않았는지(첫 화면은 회사 소개) */
 assert(!home.includes('game/main.js'),'홈페이지는 게임 모듈을 불러오지 않습니다');
 assert(!home.includes('id="world"'),'홈페이지에 게임 화면(#world)이 없어야 합니다');
 /* 게임으로 가는 버튼·메뉴 */
 assert(home.includes('href="/game/"'),'홈에서 /game/ 으로 가는 링크 필요');
 /* 스토어 심사에 쓰는 주소는 홈에서도 그대로 닿아야 합니다 */
 for(const href of ['/privacy','/terms','/account-delete']) {
  assert(home.includes(`href="${href}"`),'홈 하단에 '+href+' 링크 필요');
 }
 assert(home.includes('mailto:info@eco-quest.kr'),'홈에 문의 메일 필요');
});

test('옛 게임 주소로 들어오던 링크는 /game/ 으로 이어진다', () => {
 const home=read('../index.html');
 /* 2026-12-16 이전의 / 는 게임이었습니다. ?source=pwa·로그인 복귀(?code=·#access_token=)를 들고 오면
    홈페이지 스크립트가 /game/ 으로 넘깁니다. */
 assert(/location\.replace\('\/game\/'\+search\+hash\)/.test(home),'홈에서 /game/ 으로 넘기는 처리 필요');
});

test('모듈 캐시 버전이 페이지·서비스워커와 맞물린다', () => {
 const sw=read('../service-worker.js');
 assert(/pposong-live-v\d+/.test(sw),'서비스워커 캐시 이름에 버전이 있어야 합니다');
 /* main.js가 부르는 모듈 버전이 실제로 붙어 있는지(옛 파일이 캐시에 남지 않게) */
 const main=read('../game/main.js');
 for(const mod of ['travelers.js','data.js']){
  assert(new RegExp(`${mod.replace('.','\\.')}\\?v=\\d+`).test(main),`main.js의 ${mod}에 버전 쿼리 필요`);
 }
});
