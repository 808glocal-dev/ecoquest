/* 화면 뼈대 점검: main.js가 el('...')로 찾는 요소가 실제로 배포되는 HTML에 있는지 확인합니다.
   (2026-12-11) 요소 두 개(#nearTravelerBtn, #travelerChip)가 빠진 채로 배포되어
   main.js 초기화가 중간에 멈추고 모든 메뉴 패널이 열리지 않았던 일을 다시 겪지 않게 합니다.
   같은 날 두 번째 사고도 있었습니다: 실제로 서비스되는 화면은 루트 index.html인데
   점검은 game/index.html만 보고 있어서, 루트에만 빠진 #visitorLabels(3D 이름표)를 놓쳤습니다.
   그래서 이제 두 파일을 모두 봅니다.
   node:test + 파일 읽기만 쓰므로 jsdom 없이도 돕니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read=path=>fs.readFileSync(new URL(path,import.meta.url),'utf8');

/* main.js가 런타임에 만들어 쓰는 요소(정적 HTML에 없어도 됨) */
const DYNAMIC=new Set(['starDetail']);

/* 실제로 배포되는 화면 두 가지: eco-quest.kr/ (루트)와 /game/ */
const PAGES=['../index.html','../game/index.html'];

test('main.js가 찾는 모든 요소가 배포되는 HTML 두 곳에 모두 있다', () => {
 const js=read('../game/main.js');
 const ids=[...new Set([...js.matchAll(/el\('([^']+)'\)/g)].map(m=>m[1]))];
 assert(ids.length>20);
 for(const page of PAGES){
  const html=read(page);
  const missing=ids.filter(id=>!DYNAMIC.has(id)&&!new RegExp(`id="${id}"`).test(html));
  assert.deepEqual(missing,[],page+'에 없는 요소: '+missing.join(', '));
 }
});

test('여행자·대화·알림에 쓰는 요소가 화면에 있다', () => {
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
  const base=page==='../index.html'?'../':'../game/';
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

test('모듈 캐시 버전이 페이지·서비스워커와 맞물린다', () => {
 const sw=read('../service-worker.js');
 assert(/pposong-live-v\d+/.test(sw),'서비스워커 캐시 이름에 버전이 있어야 합니다');
 /* main.js가 부르는 모듈 버전이 실제로 붙어 있는지(옛 파일이 캐시에 남지 않게) */
 const main=read('../game/main.js');
 for(const mod of ['travelers.js','data.js']){
  assert(new RegExp(`${mod.replace('.','\\.')}\\?v=\\d+`).test(main),`main.js의 ${mod}에 버전 쿼리 필요`);
 }
});
