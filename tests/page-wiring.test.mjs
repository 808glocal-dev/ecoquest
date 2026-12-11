/* 화면 뼈대 점검: main.js가 el('...')로 찾는 요소가 game/index.html에 실제로 있는지 확인합니다.
   (2026-12-11) 요소 두 개(#nearTravelerBtn, #travelerChip)가 빠진 채로 배포되어
   main.js 초기화가 중간에 멈추고 모든 메뉴 패널이 열리지 않았던 일을 다시 겪지 않게 합니다.
   node:test + 파일 읽기만 쓰므로 jsdom 없이도 돕니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read=path=>fs.readFileSync(new URL(path,import.meta.url),'utf8');

/* main.js가 런타임에 만들어 쓰는 요소(정적 HTML에 없어도 됨) */
const DYNAMIC=new Set(['starDetail']);

test('main.js가 찾는 모든 요소가 index.html에 있다', () => {
 const js=read('../game/main.js');
 const html=read('../game/index.html');
 const ids=[...new Set([...js.matchAll(/el\('([^']+)'\)/g)].map(m=>m[1]))];
 assert(ids.length>20);
 const missing=ids.filter(id=>!DYNAMIC.has(id)&&!new RegExp(`id="${id}"`).test(html));
 assert.deepEqual(missing,[],'index.html에 없는 요소: '+missing.join(', '));
});

test('여행자·대화에 쓰는 요소가 화면에 있다', () => {
 const html=read('../game/index.html');
 for(const id of ['nearTravelerBtn','travelerChip','panel','panelBody','panelTitle','visitorLabels','toast','actions']) {
  assert(html.includes(`id="${id}"`),'index.html에 #'+id+' 필요');
 }
});

test('페이지가 부르는 스크립트·스타일 파일이 실제로 있다', () => {
 const html=read('../game/index.html');
 const files=[...html.matchAll(/(?:src|href)="\.\/([^"?]+)(\?v=\d+)?"/g)].map(m=>m[1]);
 assert(files.includes('main.js'));
 assert(files.includes('style.css'));
 for(const file of files) {
  assert(fs.existsSync(new URL('../game/'+file,import.meta.url)),'game/'+file+' 없음');
 }
 /* 캐시 무효화용 쿼리 버전이 붙어 있어야 기존 기기에서도 새 파일이 내려옵니다. */
 assert(/main\.js\?v=\d+/.test(html),'main.js에 버전 쿼리 필요');
 assert(/style\.css\?v=\d+/.test(html),'style.css에 버전 쿼리 필요');
});
