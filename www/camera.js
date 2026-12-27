/* =====================================================
   뽀송별 – camera.js  (인앱 사진 촬영)
   camera_force_patch.js (사진 전용판 v3)의 모달 로직을
   게임 화면(/game/) 모듈로 옮긴 것입니다.
   ─────────────────────────────────────────────────────
   • getUserMedia 는 video 만 요청 (audio 요청 없음 → iOS 마이크 팝업 없음)
   • playsinline + muted, 자동재생이 막히면 화면 탭으로 재생 유도
   • 권한 거부·실패 시 안내 모달 (아이폰 설정 경로 + 기본 카메라 열기)
   • 모달을 닫거나 촬영하면 스트림 트랙을 모두 정리
   • 촬영 결과는 File 로 넘겨 기존 인증 경로(#photo change → preparePhoto →
     submitVerifiedMission)를 그대로 사용합니다. 서버 검증은 건드리지 않습니다.
   ===================================================== */
let stream = null;
let modal = null;
let onPageHide = null;
let keyHandler = null;

export function cameraSupported() {
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia) && (window.isSecureContext !== false);
}

function stopStream() {
  if (stream) {
    stream.getTracks().forEach(t => { try { t.stop(); } catch (e) { } });
    stream = null;
  }
}

function closeModal() {
  stopStream();
  if (onPageHide) { window.removeEventListener('pagehide', onPageHide); onPageHide = null; }
  if (keyHandler) { document.removeEventListener('keydown', keyHandler); keyHandler = null; }
  if (modal) { modal.remove(); modal = null; }
}

/* ── 촬영 모달 ──
   opts.onFile(File)  : 촬영 결과
   opts.nativeInputId : 카메라를 열 수 없을 때 대신 열 기본 파일 입력 id */
export function openCameraCapture(opts = {}) {
  if (modal) return;
  if (!cameraSupported()) { fallbackToNative(opts); return; }

  const now = new Date();
  const ts = `${now.getFullYear()}.${String(now.getMonth() + 1).padStart(2, '0')}.${String(now.getDate()).padStart(2, '0')} `
    + `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const code = Math.random().toString(36).slice(2, 6).toUpperCase();
  const wmText = `${ts} · ${code}`;

  modal = document.createElement('div');
  modal.id = 'ovCamera';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-label', '사진 인증 촬영');
  modal.style.cssText = 'position:fixed;inset:0;background:#0a1122;z-index:12000;display:flex;flex-direction:column;font-family:inherit';
  modal.innerHTML = `
    <div style="display:flex;align-items:center;justify-content:space-between;padding:calc(12px + env(safe-area-inset-top)) 16px 12px;color:#eaf4ff">
      <div style="font-size:14px;font-weight:800;letter-spacing:-.02em">📷 지금 이 자리를 찍어 주세요</div>
      <button id="camClose" type="button" aria-label="촬영 닫기" style="background:rgba(255,255,255,.16);border:1px solid rgba(222,239,255,.28);color:#fff;width:36px;height:36px;border-radius:50%;font-size:17px;cursor:pointer;font-family:inherit">✕</button>
    </div>
    <div style="flex:1;position:relative;overflow:hidden;display:flex;align-items:center;justify-content:center;background:#05080f">
      <video id="camVideo" autoplay playsinline muted style="width:100%;height:100%;object-fit:cover;background:#05080f"></video>
      <div id="camWm" style="position:absolute;bottom:16px;left:50%;transform:translateX(-50%);color:rgba(255,255,255,.62);font-size:11px;letter-spacing:.4px;text-shadow:0 1px 3px rgba(0,0,0,.7);pointer-events:none;white-space:nowrap"></div>
      <div id="camLoading" style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#eaf4ff;background:#0a1122">
        <div style="width:36px;height:36px;border:3px solid rgba(234,244,255,.22);border-top-color:#c9ecd8;border-radius:50%;animation:camSpin .9s linear infinite"></div>
        <div style="font-size:13px;margin-top:14px;opacity:.8">카메라를 켜는 중이에요…</div>
      </div>
      <div id="camTapStart" style="display:none;position:absolute;inset:0;flex-direction:column;align-items:center;justify-content:center;color:#eaf4ff;background:rgba(6,10,20,.86);cursor:pointer;text-align:center;padding:24px">
        <div style="font-size:38px">👆</div>
        <div style="font-size:15px;font-weight:800;margin-top:10px">화면을 한 번 눌러 주세요</div>
        <div style="font-size:12px;opacity:.72;margin-top:6px;line-height:1.6">화면이 까맣게 보이면 한 번 눌러 주세요.<br>카메라가 이어서 켜져요.</div>
      </div>
    </div>
    <div style="padding:8px 20px 2px;text-align:center;color:#c8dcee;font-size:11px;line-height:1.6;opacity:.85">지금 이 자리에서 찍은 사진만 인증에 쓰여요</div>
    <div style="display:flex;align-items:center;justify-content:center;gap:34px;padding:8px 20px calc(26px + env(safe-area-inset-bottom))">
      <button id="camFlip" type="button" aria-label="카메라 앞뒤 바꾸기" style="background:rgba(255,255,255,.13);border:1px solid rgba(222,239,255,.24);color:#fff;width:50px;height:50px;border-radius:50%;font-size:19px;cursor:pointer;font-family:inherit">🔄</button>
      <button id="camShoot" type="button" aria-label="사진 찍기" style="background:#fdfcf7;border:5px solid rgba(255,255,255,.34);width:74px;height:74px;border-radius:50%;cursor:pointer;touch-action:manipulation;box-shadow:0 10px 26px rgba(0,0,0,.35)"></button>
      <div style="width:50px"></div>
    </div>
    <canvas id="camCanvas" style="display:none"></canvas>`;
  document.body.appendChild(modal);

  if (!document.getElementById('camSpinStyle')) {
    const st = document.createElement('style');
    st.id = 'camSpinStyle';
    st.textContent = '@keyframes camSpin{to{transform:rotate(360deg)}}';
    document.head.appendChild(st);
  }

  const video = document.getElementById('camVideo');
  video.playsInline = true;
  video.muted = true;
  video.setAttribute('playsinline', '');
  document.getElementById('camWm').textContent = wmText;

  let facing = 'environment';
  const show = (id, on) => { const e = document.getElementById(id); if (e) e.style.display = on ? 'flex' : 'none'; };

  async function playVideo() {
    try { await video.play(); return true; }
    catch (e) { show('camLoading', false); show('camTapStart', true); return false; }
  }

  async function start() {
    show('camTapStart', false);
    show('camLoading', true);
    stopStream();
    try {
      const constraints = { video: { facingMode: { ideal: facing } }, audio: false };
      try {
        stream = await navigator.mediaDevices.getUserMedia(constraints);
      } catch (e) {
        if (e && (e.name === 'OverconstrainedError' || e.name === 'NotFoundError')) stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
        else throw e;
      }
      video.srcObject = stream;
      const ready = async () => {
        const ok = await playVideo();
        if (!ok) return;
        if (video.videoWidth > 0) show('camLoading', false);
        else setTimeout(() => { show('camLoading', false); if (!(video.videoWidth > 0)) show('camTapStart', true); }, 700);
      };
      if (video.readyState >= 1) ready(); else video.onloadedmetadata = ready;
      setTimeout(() => { if (stream && video.videoWidth === 0) { show('camLoading', false); show('camTapStart', true); } }, 1800);
    } catch (e) {
      closeModal();
      showPermissionGuide(opts, e);
    }
  }

  function capture(cb) {
    const w = video.videoWidth, h = video.videoHeight;
    if (!w || !h) { return; }
    const canvas = document.getElementById('camCanvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (facing === 'user') { ctx.translate(w, 0); ctx.scale(-1, 1); }
    ctx.drawImage(video, 0, 0, w, h);
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const fontSize = Math.max(12, Math.round(w * 0.019));
    ctx.font = `500 ${fontSize}px sans-serif`;
    ctx.textBaseline = 'bottom'; ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 3;
    ctx.fillStyle = 'rgba(255,255,255,.55)';
    ctx.fillText(wmText, w / 2, h - Math.round(h * 0.028));
    ctx.shadowBlur = 0; ctx.textAlign = 'left';
    canvas.toBlob(blob => { if (blob) cb(blob); }, 'image/jpeg', 0.9);
  }

  document.getElementById('camShoot').addEventListener('click', e => {
    e.preventDefault();
    capture(blob => {
      const file = new File([blob], `pposong_${code}.jpg`, { type: 'image/jpeg', lastModified: Date.now() });
      closeModal();
      opts.onFile && opts.onFile(file);
    });
  });
  document.getElementById('camClose').addEventListener('click', closeModal);
  document.getElementById('camFlip').addEventListener('click', () => { facing = facing === 'environment' ? 'user' : 'environment'; start(); });
  document.getElementById('camTapStart').addEventListener('click', async () => {
    show('camTapStart', false);
    show('camLoading', true);
    if (stream && video.srcObject) {
      const ok = await playVideo();
      if (ok && video.videoWidth > 0) show('camLoading', false); else start();
    } else start();
  });
  keyHandler = e => { if (e.key === 'Escape') closeModal(); };
  document.addEventListener('keydown', keyHandler);

  onPageHide = () => { stopStream(); };
  window.addEventListener('pagehide', onPageHide);

  start();
}

/* 카메라를 쓸 수 없을 때: 기존 파일 입력(capture=environment)으로 넘깁니다. */
function fallbackToNative(opts) {
  const input = document.getElementById(opts.nativeInputId || 'photo');
  if (input) { input.click(); return; }
  showPermissionGuide(opts, null);
}

/* ── 권한·연결 실패 안내 ── */
export function showPermissionGuide(opts = {}, err = null) {
  stopStream();
  if (modal) { modal.remove(); modal = null; }
  document.getElementById('ovCamPerm')?.remove();
  const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
  const isNative = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
  const denied = err && (err.name === 'NotAllowedError' || err.name === 'SecurityError');
  const ov = document.createElement('div');
  ov.id = 'ovCamPerm';
  ov.setAttribute('role', 'dialog');
  ov.setAttribute('aria-label', '카메라 안내');
  ov.style.cssText = 'position:fixed;inset:0;background:rgba(6,10,20,.6);z-index:13000;display:flex;align-items:center;justify-content:center;padding:22px;font-family:inherit';
  ov.innerHTML = `<div style="background:#fdfcf7;border-radius:22px;padding:24px 20px;max-width:340px;width:100%;text-align:center;box-shadow:0 20px 50px rgba(0,0,0,.34);color:#22443c">
      <div style="font-size:38px">🎥</div>
      <div style="font-size:17px;font-weight:800;margin-top:6px;letter-spacing:-.02em">${denied ? '카메라 허용이 필요해요' : '카메라를 열지 못했어요'}</div>
      <div style="font-size:13px;color:#5d6b66;margin-top:8px;line-height:1.7">지금 이 자리에서 찍은 사진으로만 인증할 수 있어요.<br>아래 방법으로 카메라를 켜 주세요.</div>
      <div style="background:#eef6ef;border-radius:14px;padding:14px;margin-top:14px;text-align:left;font-size:12px;color:#2f4a40;line-height:1.9">
        <div style="font-weight:700">${isNative ? (isIOS ? '📱 아이폰 앱' : '📱 안드로이드 앱') : (isIOS ? '📱 아이폰 (사파리)' : '🔒 권한 허용')}</div>
        ${isNative
      ? (isIOS
        ? `<div>① 설정 앱 → 뽀송별 → 카메라 → 허용</div>
        <div>② 앱으로 돌아와 다시 눌러요</div>`
        : `<div>① 설정 앱 → 애플리케이션 → 뽀송별 → 권한 → 카메라</div>
        <div>② 허용으로 바꾸고 앱으로 돌아와 다시 눌러요</div>`)
      : (isIOS
        ? `<div>① 주소창 왼쪽 aA → 웹사이트 설정 → 카메라 허용</div>
        <div>② 또는 설정 앱 → Safari → 카메라 → 허용</div>`
        : `<div>① 주소창 왼쪽 자물쇠 아이콘을 눌러요</div>
        <div>② 카메라를 허용으로 바꾸고 새로고침해요</div>`)}
      </div>
      ${isIOS && !isNative ? `<div style="background:#fdf6e3;border-radius:14px;padding:12px;margin-top:10px;text-align:left;font-size:12px;color:#7a6224;line-height:1.75"><div style="font-weight:700">💡 매번 묻지 않게 하려면</div><div>사파리 공유(□↑) → 홈 화면에 추가 후 그 아이콘으로 열면 권한이 유지돼요.</div></div>` : ''}
      ${isNative ? '' : `<button id="camPermNative" type="button" style="width:100%;margin-top:16px;background:#ecf6e4;border:1px solid #cfe3d2;color:#254840;border-radius:14px;padding:13px;font-size:14px;font-weight:800;cursor:pointer;font-family:inherit">기본 카메라로 열기</button>`}
      <button id="camPermClose" type="button" style="width:100%;margin-top:8px;background:transparent;border:1px solid #d8e2da;color:#5d6b66;border-radius:14px;padding:12px;font-size:13px;cursor:pointer;font-family:inherit">닫기</button>
    </div>`;
  document.body.appendChild(ov);
  ov.querySelector('#camPermClose').addEventListener('click', () => ov.remove());
  ov.querySelector('#camPermNative')?.addEventListener('click', () => {
    ov.remove();
    const input = document.getElementById(opts.nativeInputId || 'photo');
    if (input) input.click();
  });
}
