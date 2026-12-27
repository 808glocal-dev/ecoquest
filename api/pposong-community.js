/* 뽀송별 공개 집계·랭킹 (2026-12-27)
   https://eco-quest.kr/api/pposong-community   [GET]  (로그인 없이도 열림)

   내보내는 것
     totals   : 참여자 수(지갑 있는 사람) · 실천을 남긴 여행자 수 · 총 포인트 · 총 추정 CO₂ · 총 실천 횟수
     ranking  : 상위 20명 — 순위 · 닉네임(없으면 '이름 없는 여행자') · 포인트 · 추정 CO₂
     me       : Authorization: Bearer <Firebase ID token> 이 유효하면 그 사람의 순위·누적만 덧붙임
                (uid 대신 내 줄에 isMe:true 만 붙이고, 토큰이 없거나 틀려도 공개 집계는 그대로)

   절대 내보내지 않는 것: 이메일 · uid · 전자영수증 내역 · 위치 · 마지막 활동 시각 · 가입일 · 실천 사진

   같은 숫자를 60초 동안 이 서버 메모리에 기억해 Firestore 읽기를 아낍니다. 화면은 열 때와
   [새로고침]을 누를 때만 부르고 자동으로 다시 부르지 않습니다. 환경변수는 FIREBASE_SERVICE_ACCOUNT_JSON 하나만 씁니다. */
import admin from 'firebase-admin';
import { buildPublicSummary, withMe, cleanNickname } from '../lib/pposong-wallet-stats.js';

function loadServiceAccount() {
  const raw = process.env.FIREBASE_SERVICE_ACCOUNT_JSON;
  if (!raw) throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is missing'), { code: 'config' });
  let obj; try { obj = JSON.parse(raw); } catch (e) { throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON'), { code: 'config' }); }
  if (typeof obj === 'string') { try { obj = JSON.parse(obj); } catch (e) { throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is double encoded'), { code: 'config' }); } }
  if (!obj || typeof obj !== 'object' || !obj.client_email || !obj.private_key) throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is incomplete'), { code: 'config' });
  obj.private_key = String(obj.private_key).replace(/\\n/g, '\n');
  return obj;
}
function bootstrap() { if (admin.apps.length) return admin.app(); return admin.initializeApp({ credential: admin.credential.cert(loadServiceAccount()) }); }

const APP_ORIGINS = new Set(['https://eco-quest.kr', 'https://www.eco-quest.kr', 'capacitor://localhost', 'https://localhost', 'ionic://localhost']);
function allowCors(req, res) {
  const origin = String((req.headers && req.headers.origin) || '');
  if (APP_ORIGINS.has(origin)) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
    res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '86400');
  }
}
const error = (res, status, message) => res.status(status).json({ error: message });
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };

const CACHE_MS = 60 * 1000;

/* 랭킹·합계에 필요한 네 필드만 읽습니다(마지막 활동 시각·이메일 등은 읽지도 않음). */
async function loadWalletRows(db) {
  const snap = await db.collection('users').select('nickname', 'point', 'co2', 'missionCount').get();
  return snap.docs.map((d) => ({
    uid: d.id,
    hasWallet: true,
    nickname: cleanNickname(d.get('nickname') || ''),
    point: num(d.get('point')),
    co2Kg: num(d.get('co2')),
    missionCount: num(d.get('missionCount')),
  }));
}

async function verifyDefault(token) {
  bootstrap();
  const d = await admin.auth().verifyIdToken(token, true);
  return d && d.uid ? d.uid : null;
}
async function loadRowsDefault() {
  bootstrap();
  return loadWalletRows(admin.firestore());
}

/* deps.verifyToken · deps.loadRows · deps.cacheMs · deps.skipConfigCheck 는 테스트에서 바꿔 끼우는 자리입니다. */
export function createCommunityHandler(deps = {}) {
  const verifyToken = deps.verifyToken || verifyDefault;
  const readRows = deps.loadRows || loadRowsDefault;
  const cacheMs = deps.cacheMs ?? CACHE_MS;
  let memo = null;   // { at, rows } — 이 서버 메모리에만 있고 응답에는 uid 가 나가지 않습니다

  return async function handler(req, res) {
    allowCors(req, res);
    if (req.method === 'OPTIONS') { res.status(204).end(); return; }
    if (req.method !== 'GET') return error(res, 405, 'GET 요청만 가능해요');
    res.setHeader('Cache-Control', 'no-store');
    if (!deps.skipConfigCheck && !process.env.FIREBASE_SERVICE_ACCOUNT_JSON) return error(res, 503, '집계 서버 설정이 아직 완료되지 않았어요');

    /* 토큰은 있어도 되고 없어도 됩니다. 틀린 토큰이면 '내 순위'만 빼고 공개 집계를 돌려줍니다. */
    const header = (req.headers && req.headers.authorization) || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    const verify = token
      ? Promise.resolve().then(() => verifyToken(token)).then((uid) => uid || null).catch(() => null)
      : Promise.resolve(null);

    try {
      const now = Date.now();
      let rows;
      if (memo && now - memo.at < cacheMs) {
        rows = memo.rows;
      } else {
        rows = await readRows();
        memo = { at: now, rows };
      }
      const uid = await verify;
      const view = buildPublicSummary(rows, { now: memo.at });
      res.status(200).json(uid ? withMe(view, rows, uid) : view);
    } catch (e) {
      console.error('community read failed', e.code || e.message);
      return error(res, 500, '집계를 불러오지 못했어요. 잠시 뒤 다시 시도해 주세요');
    }
  };
}

export default createCommunityHandler();
