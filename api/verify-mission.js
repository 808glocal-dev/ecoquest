// api/verify-mission.js  — 2026-12-29: 너그러운 인증판 (관련 대상이 하나라도 보이면 통과)
export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });

  const { imageBase64, missionName, missionKeywords } = req.body || {};
  if (!imageBase64 || !missionName) {
    return res.status(400).json({ error: 'missing fields' });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: 'API key not set' });

  const prompt = `당신은 뽀송별 환경 미션 인증 사진을 다정하게 확인하는 AI 심사관입니다.
사용자가 "${missionName}" 미션을 실천했다며 사진을 제출했습니다.
이 미션과 관련된 키워드: ${missionKeywords || missionName}

[판정 기준 — 너그럽게]
- 사진에 이 미션과 관련된 대상이 하나라도 보이거나, 미션을 실천한 정황이 짐작되면 passed: true 입니다.
   · "식물 물 주기" 미션 → 화분·식물·새싹·잎·물뿌리개·분무기·물 주는 모습 중 하나만 보여도 통과입니다. 물을 따르는 동작이 꼭 잡혀 있지 않아도, 식물만 보여도 통과입니다.
   · "텀블러 사용하기" 미션 → 텀블러·다회용컵·보온병·머그컵이 보이면 카페·야외·집 어디서 찍었든 통과입니다. 카페 배경이나 음료가 없어도 통과입니다.
   · 그 밖의 미션도 키워드와 관련된 사물·장소·행동 중 하나만 보이면 통과입니다.
- 사진이 조금 흔들리거나 흐려도 관련 사물이 보이면 passed: true 입니다.
- 미션과 완전히 무관한 사진(키보드, 벽, 천장, 사람 얼굴만 등)만 passed: false 입니다.

[점수]
- score는 미션 적합도 0~100 정수. 통과는 65~95, 불통과는 0~40.
- 통과했는데 사진이 조금 흔들리거나 흐려도 65 이상으로 주세요.

[comment]
- 통과면 짧고 다정한 칭찬 한 마디(예: "식물에 물을 줬어요! 참 잘했어요.").
- 불통과면 "아쉬워요 — 미션과 관련된 사물이 조금 더 보이게 한 번 더 찍어 주세요."처럼 부드럽게 다시 찍어 달라고 안내하세요.

반드시 아래 JSON 형식으로만, 다른 텍스트 없이 응답하세요:
{"passed": true 또는 false, "score": 0~100 정수, "title": "결과 한 줄", "comment": "사용자에게 보여줄 1~2문장", "detected": "사진에서 실제로 보인 핵심 사물 한두 개"}`;

  try {
    const r = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              { inline_data: { mime_type: 'image/jpeg', data: imageBase64 } }
            ]
          }],
          generationConfig: { temperature: 0.2, responseMimeType: 'application/json' }
        })
      }
    );

    const data = await r.json();

    // ── Gemini API 자체 에러(키/모델/할당량 등) → 통과 금지, 원인 노출 ──
    if (data.error) {
      console.error('[verify-mission] Gemini API error:', data.error);
      return res.status(200).json({
        passed: false, score: 0,
        title: 'AI 점검이 필요해요',
        comment: 'AI 분석에 일시적인 문제가 있어요. 잠시 후 다시 시도해주세요.',
        _debug: data.error.message || 'api_error'
      });
    }

    let text = data?.candidates?.[0]?.content?.parts?.[0]?.text || '';

    // JSON 파싱 (코드펜스/잡텍스트 섞여도 JSON만 추출)
    let parsed = null;
    try { parsed = JSON.parse(text); }
    catch (e) {
      const m = text.match(/\{[\s\S]*\}/);
      if (m) { try { parsed = JSON.parse(m[0]); } catch (_) {} }
    }

    // ── 파싱 실패 / 빈 응답 → 재촬영을 부드럽게 안내 ──
    if (!parsed || typeof parsed.passed !== 'boolean') {
      console.warn('[verify-mission] parse fail. raw:', String(text).slice(0, 300));
      return res.status(200).json({
        passed: false, score: 0,
        title: '한 번 더 찍어 볼까요?',
        comment: '사진을 잘 읽지 못했어요. 한 번 더 찍어 주시면 바로 확인할게요!',
        _debug: 'parse_fail'
      });
    }

    // ── 정상 결과 ──
    const passed = parsed.passed === true;
    const rawScore = Number.isFinite(parsed.score) ? Math.round(parsed.score) : (passed ? 80 : 20);
    const score = passed ? Math.max(65, Math.min(95, rawScore)) : Math.max(0, Math.min(40, rawScore));
    return res.status(200).json({
      passed,
      score,
      title: parsed.title || (passed ? '인증 완료!' : '한 번 더 찍어 볼까요?'),
      comment: parsed.comment || (passed ? '잘 하셨어요!' : '아쉬워요 — 미션과 관련된 사물이 조금 더 보이게 한 번 더 찍어 주세요!'),
      detected: parsed.detected || ''
    });

  } catch (e) {
    console.error('[verify-mission] fetch error', e);
    return res.status(200).json({
      passed: false, score: 0,
      title: '연결이 잠시 끊겼어요',
      comment: '잠시 후 다시 시도해주세요. 찍어 둔 사진은 그대로 두셔도 돼요.',
      _debug: String(e && e.message || e)
    });
  }
}
