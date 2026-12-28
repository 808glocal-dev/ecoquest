/* 내 정보(계정) 화면의 내용. main.js 가 패널 뼈대(showPanel)를 열어 주고,
   이 파일은 그 안에 들어갈 것만 그립니다. 로그아웃은 바로 나가 지지 않게
   한 번 확인을 받은 뒤에만 실행합니다. (2026-12-17 추가)

   화면에서 쓰는 class(.metric/.note/.status/.row/.group/.item/.quiet/.pill/.wide)는
   game/style.css 에 이미 있는 것을 그대로 씁니다. */
import {renderSocialButtons} from './app-login.js?v=4';

function makeElement(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text !== undefined) e.textContent = text;
  return e;
}

function makeButton(label, onClick, className = 'item') {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = className;
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

/* 로그아웃 단추 묶음: 처음에는 '로그아웃', 누르면 확인 단추 두 개로 바뀝니다. */
function paintLogout(host, confirming, onLogout) {
  host.replaceChildren();
  if (!confirming) {
    host.append(makeElement('p', 'note', '로그아웃은 이 기기에서만 해요. 서버에 쌓인 실천 기록과 이 기기의 가방·꾸미기는 그대로 남아요.'));
    host.append(makeButton('로그아웃', () => paintLogout(host, true, onLogout), 'quiet wide'));
    return;
  }
  host.append(makeElement('p', 'status', '로그아웃할까요? 다시 로그인하면 기록이 그대로 보여요.'));
  const row = makeElement('div', 'row');
  const no = makeButton('그만두기', () => paintLogout(host, false, onLogout), 'pill');
  const yes = makeButton('로그아웃하기', () => {
    /* 두 번 눌리지 않게 잠그고, 실제 처리는 main.js 의 doLogout 이 맡습니다. */
    yes.disabled = true;
    no.disabled = true;
    yes.textContent = '로그아웃하는 중…';
    Promise.resolve(onLogout && onLogout()).catch(() => {});
  }, 'quiet');
  row.append(yes, no);
  host.append(row);
}

/**
 * @param {HTMLElement} box  패널 본문(#panelBody)
 * @param {object} o
 * @param {boolean} o.signedIn     구글·이메일(또는 기존 계정)로 로그인한 상태인지
 * @param {boolean} [o.appShell]   앱 껍데기 안인지(앱은 앱 안 이메일 로그인 화면을 엽니다)
 * @param {string}  o.name         화면에 보여 줄 이름(닉네임)
 * @param {string}  [o.email]      계정 메일
 * @param {number}  [o.missionCount]
 * @param {number}  [o.co2]
 * @param {Function} [o.onLogin]   로그인 화면 열기
 * @param {Function} [o.onRecords] 내 기록 보기
 * @param {Function} [o.onLogout]  로그아웃 실행(확인 뒤에 부릅니다)
 * @param {Function} [o.number]    숫자에 천 단위 쉼표
 */
export function renderAccountBody(box, o = {}) {
  const fmt = typeof o.number === 'function' ? o.number : (n) => String(Number(n) || 0);

  const legalLinks = () => {
    const links = makeElement('div', 'row');
    [['개인정보처리방침', '/privacy'], ['이용약관', '/terms'], ['계정 및 데이터 삭제', '/account-delete']].forEach(([label, href]) => {
      const a = document.createElement('a');
      a.className = 'pill';
      a.href = href;
      a.textContent = label;
      links.append(a);
    });
    return links;
  };

  if (!o.signedIn) {
    /* 1.0.4(2026-12-27): 이메일 없이 익명 계정으로 바로 시작합니다.
       내 정보 화면에는 '기기에만 저장 중' 안내와 작은 이메일 연결 길만 둡니다(로그인 유도 없음). */
    if (o.guest) {
      box.append(makeElement('div', 'metric', String(o.name || '여행자')));
      box.append(makeElement('p', 'status', `이 별에서 남긴 실천 ${fmt(o.missionCount)}회 · 추정 ${(Number(o.co2) || 0).toFixed(2)}kg CO₂`));
      const row = makeElement('div', 'row');
      row.append(makeButton('📖 내 기록 보기', () => { if (o.onRecords) o.onRecords(); }, 'pill'));
      box.append(row);
      /* 2026-12-29: 간편 로그인(구글·카카오·애플) — 누르면 바로 그 계정으로 로그인/가입합니다. */
      if (typeof o.onSocial === 'function') {
        const host = makeElement('div', 'group');
        renderSocialButtons(host, { onSocial: o.onSocial, link: true });
        box.append(host);
      }
      box.append(makeElement('p', 'note', '이 기기에만 저장 중 · 이메일 연결하면 기기를 바꿔도 남아요.'));
      if (typeof o.onLinkEmail === 'function') box.append(makeButton('이메일 연결 (선택)', () => o.onLinkEmail(), 'quiet wide'));
      box.append(legalLinks());
      return box;
    }
    const app = !!o.appShell;
    box.append(makeElement('p', 'subtext', app
      ? '지금은 로그인하지 않은 채로 별을 여행하고 있어요. 이메일로 로그인하면 실천 기록이 서버에 쌓여 다른 기기에서도 이어서 볼 수 있어요.'
      : '지금은 로그인하지 않은 채로 별을 여행하고 있어요. 구글 계정으로 로그인하면 실천 기록이 서버에 쌓여 다른 기기에서도 이어서 볼 수 있어요.'));
    if (typeof o.onSocial === 'function') renderSocialButtons(box, { onSocial: o.onSocial });
    box.append(makeButton(app ? '이메일로 로그인' : 'Google로 로그인', () => { if (o.onLogin) o.onLogin(); }, 'primary'));
    box.append(makeElement('p', 'note', '가방과 꾸미기는 로그인하지 않아도 이 기기에 저장돼요.'));
    return box;
  }

  box.append(makeElement('div', 'metric', String(o.name || '여행자')));
  if (o.email) box.append(makeElement('p', 'note', String(o.email)));
  box.append(makeElement('p', 'status', `이 별에서 남긴 실천 ${fmt(o.missionCount)}회 · 추정 ${(Number(o.co2) || 0).toFixed(2)}kg CO₂`));

  const row = makeElement('div', 'row');
  row.append(makeButton('📖 내 기록 보기', () => { if (o.onRecords) o.onRecords(); }, 'pill'));
  box.append(row);

  box.append(makeElement('div', 'divider'));

  const foot = makeElement('div', 'group');
  box.append(foot);
  paintLogout(foot, false, o.onLogout);

  box.append(legalLinks());
  return box;
}
