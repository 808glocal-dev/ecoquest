/* 점검용 메모리 저장소 — api/tremendous-exchange.js 의 createFirestoreStore 와 같은 규칙(트랜잭션·한도·환불·보류) */
const DEFAULT_CREATED_AT = Date.now() - 60 * 86400000;   // 기본: 가입 60일 지난 계정

export function createMemoryStore({ users = {}, counters = {}, domestic = {}, exchanges = [] } = {}) {
  const uMap = new Map(Object.entries(users).map(([k, v]) => [k, { point: Number(v.point || 0), createdAt: v.createdAt === undefined ? DEFAULT_CREATED_AT : v.createdAt }]));
  const cMap = new Map(Object.entries(counters));
  const dMap = new Map(Object.entries(domestic));
  const exList = [...exchanges];
  const ledger = [];
  const find = (uid, orderId) => exList.find((r) => r.uid === uid && r.orderId === orderId) || null;
  return {
    ledger, exchanges: exList, users: uMap, counters: cMap,
    async loadOverview(uid, { historyLimit }) {
      if (!uMap.has(uid)) return null;
      const u = uMap.get(uid);
      const history = exList.filter((r) => r.uid === uid).slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, historyLimit);
      return { balance: u.point, counter: cMap.get(uid) || {}, domesticMonthPoints: (dMap.get(uid) || {}).monthPoints || 0, createdAt: u.createdAt, history };
    },
    async beginRedeem({ uid, orderId, requestId, offer, payload, day, month, limits, now }) {
      const existing = find(uid, orderId);
      if (existing) return existing.offerId !== offer.id ? { kind: 'mismatch', record: existing } : { kind: 'existing', record: existing };
      if (!uMap.has(uid)) return { kind: 'rejected', code: 'NOT_MEMBER' };
      const u = uMap.get(uid);
      const ageDays = u.createdAt > 0 ? Math.floor((now - u.createdAt) / 86400000) : 0;
      if (limits.minAccountAgeDays > 0 && ageDays < limits.minAccountAgeDays) return { kind: 'rejected', code: 'ACCOUNT_TOO_NEW', ageDays };
      const balance = u.point;
      const c = cMap.get(uid) || {};
      const d = dMap.get(uid) || {};
      const dayCount = c.day === day ? Number(c.dayCount || 0) : 0;
      const monthCount = c.month === month ? Number(c.monthCount || 0) : 0;
      const monthPoints = c.month === month ? Number(c.monthPoints || 0) : 0;
      const domP = d.month === month ? Number(d.monthPoints || 0) : 0;
      if (balance < offer.points) return { kind: 'rejected', code: 'INSUFFICIENT_POINTS', balance };
      if (dayCount >= limits.dailyMax) return { kind: 'rejected', code: 'LIMIT_DAILY' };
      if (monthCount >= limits.monthlyMax) return { kind: 'rejected', code: 'LIMIT_MONTHLY_COUNT' };
      if (monthPoints + domP + offer.points > limits.monthlyMaxPoints) return { kind: 'rejected', code: 'LIMIT_MONTHLY_POINTS', remaining: Math.max(0, limits.monthlyMaxPoints - monthPoints - domP) };
      const rec = {
        uid, orderId, requestId, externalId: orderId, offerId: offer.id, country: offer.country, currency: offer.currency,
        denomination: offer.denomination, points: offer.points, payload, status: 'pending', checks: 0,
        day, month, createdAt: now, updatedAt: now,
      };
      exList.push(rec);
      u.point = balance - offer.points;
      cMap.set(uid, { day, dayCount: dayCount + 1, month, monthCount: monthCount + 1, monthPoints: monthPoints + offer.points });
      ledger.push({ uid, amount: -offer.points, source: 'global_gift_exchange', orderId });
      return { kind: 'started', record: rec, balance: u.point };
    },
    async markIssued(uid, orderId, fields) {
      const rec = find(uid, orderId); if (!rec) return null;
      if (rec.status === 'issued') return rec;
      for (const k of ['tremendousOrderId', 'rewardId', 'link', 'expiresAt', 'feesUsd', 'totalUsd']) if (fields[k] !== undefined && fields[k] !== null) rec[k] = fields[k];
      rec.status = 'issued'; rec.errorCode = ''; rec.errorMessage = '';
      return rec;
    },
    async markPending(uid, orderId, { code, message }) {
      const rec = find(uid, orderId); if (!rec) return null;
      if (rec.status !== 'pending') return rec;
      rec.checks = (rec.checks || 0) + 1; rec.errorCode = code || ''; rec.errorMessage = message || '';
      return rec;
    },
    async markFailed(uid, orderId, { code, message }) {
      const rec = find(uid, orderId); if (!rec) return null;
      if (rec.status !== 'pending') return rec;
      const u = uMap.get(uid);
      if (u) u.point += rec.points;
      rec.status = 'failed'; rec.errorCode = code || ''; rec.errorMessage = message || '';
      const c = cMap.get(uid);
      if (c) {
        if (c.day === rec.day) c.dayCount = Math.max(0, (c.dayCount || 0) - 1);
        if (c.month === rec.month) { c.monthCount = Math.max(0, (c.monthCount || 0) - 1); c.monthPoints = Math.max(0, (c.monthPoints || 0) - rec.points); }
      }
      ledger.push({ uid, amount: rec.points, source: 'global_gift_refund', orderId });
      return rec;
    },
    async listPending(uid, { olderThanMs, now, limit }) {
      return exList.filter((r) => r.uid === uid && r.status === 'pending' && r.createdAt <= now - olderThanMs).slice(0, limit);
    },
  };
}

