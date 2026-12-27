/* 뽀송별 1.0.4(2026-12-27) — 이메일 없이 익명 계정으로 바로 시작 점검.
   · 앱을 열면 로그인 창 없이 익명 세션을 자동으로 만든다.
   · 익명 계정에도 users/{uid} 문서와 기본 닉네임이 자동으로 생긴다.
   · 미션·상점·광고 보상이 익명 계정을 거절하지 않는다.
   · 이메일은 '기록 지키기(선택)'로만 남기고 linkWithCredential 로 익명 계정을 그대로 연결한다.
   · ☰ 메뉴에 '함께 쌓은 것'(/rank) 항목이 있다.
   jsdom 없이 파일 읽기만 씁니다. */
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const read = (p) => fs.readFileSync(new URL(p, import.meta.url), 'utf8');

test('앱을 열면 익명 세션을 자동으로 만들고 회원 문서(닉네임 자동)를 준비한다', () => {
  const data = read('../game/data.js');
  const main = read('../game/main.js');
  const fn = data.slice(data.indexOf('export async function ensureGuestSession()'), data.indexOf('export async function linkEmailWithAnonymous'));
  assert(fn.includes('A.signInAnonymously(auth)'), '익명 로그인');
  assert(fn.includes('ensureProfileDocumentOnce(user,\'\')'), '익명 계정에도 users/{uid} 문서를 준비');
  assert(data.includes("let nick=cleanNickname(nickname||u.displayName||'')"), '닉네임 기본값 처리');
  assert(data.includes('defaultNickname()'), '기본 닉네임 자동 생성');
  assert(data.includes("if(taken!==true)return cand"), '닉네임이 겹치면 다시 뽑기');
  assert(/initializeSession\(\)\.then\(\(\)=>\{[^}]*ensureGuestSession\(\)/.test(main), '앱 시작 시 익명 세션 자동 시작');
});

test('이메일 연결(기록 지키기)은 linkWithCredential 로 익명 계정을 그대로 유지한다', () => {
  const data = read('../game/data.js');
  const fn = data.slice(data.indexOf('export async function linkEmailWithAnonymous'));
  assert(fn.includes('A.linkWithCredential(cur,A.EmailAuthProvider.credential(mail,pw))'), '익명 계정에 이메일·비밀번호 연결');
  assert(fn.includes('auth/email-already-in-use'), '이미 쓰는 이메일이면 안내');
  assert(fn.includes('옮겨지지 않아요'), '기록이 옮겨지지 않는다는 한 줄 안내');
  const appLogin = read('../game/app-login.js');
  assert(appLogin.includes("mode === 'link'"), '연결(link) 화면');
  assert(appLogin.includes('기존 계정으로 로그인하기'), '연결이 안 되면 기존 로그인으로 안내');
  assert(appLogin.includes('linkEmailWithAnonymous'), '연결은 linkEmailWithAnonymous 를 씁니다');
});

test('미션·상점·광고 보상 흐름이 익명 계정을 거절하지 않는다', () => {
  const main = read('../game/main.js');
  const ad = read('../game/ad-reward.js');
  const api = read('../api/pposong-ad-reward.js');
  assert(!main.includes("&&!s.user.isAnonymous?s.user:null"), '상점이 익명 사용자를 걸러내지 않습니다');
  assert(!ad.includes('!u.isAnonymous'), '광고 보상이 익명 사용자를 걸러내지 않습니다');
  assert(!api.includes("sign_in_provider === 'anonymous'"), '광고 보상 API 가 익명 토큰을 거절하지 않습니다');
  assert(api.includes('count >= REWARD.dailyLimit'), '익명 uid 도 하루 한도를 그대로 겁니다');
  const verify = read('../api/pposong-verify.js');
  assert(verify.includes("if(!usr.exists)return error(res,403,'기존 회원 등록이 먼저 필요해요')"), '미션 인증은 users/{uid} 문서가 있으면 익명도 통과');
  assert(!/email_verified|u\.email\b/.test(verify + api), '토큰의 email·email_verified 를 요구하지 않습니다');
});

test('로그인 창을 띄우는 흐름을 막고 이메일 연결은 내 정보 안에만 둔다', () => {
  const main = read('../game/main.js');
  assert(!main.includes('await login()'), '진행 흐름에서 login() 을 부르지 않습니다');
  assert(main.includes("onLinkEmail:()=>{appLoginMode='link';renderAppLogin()}"), '내 정보에서만 연결 화면 열기');
  assert(main.includes("window.addEventListener('pposong-app-login',()=>openAppLogin())"), '옛 이벤트도 로그인 창 대신 계정 화면으로');
  const account = read('../game/account.js');
  assert(account.includes('/account-delete'), '계정 및 데이터 삭제 통로를 익명 계정에도 연결');
  const del = read('../account-delete.html');
  assert(del.includes('익명'), '계정 삭제 안내에 익명 계정 경우를 적습니다');
});

test('☰ 메뉴에 함께 쌓은 것(/rank) 항목이 있다', () => {
  const main = read('../game/main.js');
  assert(main.includes("['rank','🌍','함께 쌓은 것']"), '메뉴 항목');
  assert(main.includes('rank:()=>openRankPage()'), '메뉴 동작');
  assert(main.includes("function openRankPage(){try{closePanel()}catch(e){}openSitePath('/rank')}"), 'openSitePath 로 /rank 열기');
});
