/** 새 뽀송별 전용 보안 인증: 미션/CO2 값은 서버 목록만 사용, Firebase Admin 트랜잭션으로 1일 1회 제한
 *  1.0.4(2026-12-27): 미션 인증 기본 포인트 5P 적립 · AI 판독 모델 gemini-2.5-flash-lite(경량) */
import admin from 'firebase-admin';
import catalog from '../lib/mission-catalog.js';
/* 미션 인증 기본 5P — ad-reward.js AD_REWARD.missionBasePoints · pposong-ad-reward.js REWARD.missionBase 같은 값 */
const MISSION_POINT=5;
function loadServiceAccount(){const raw=process.env.FIREBASE_SERVICE_ACCOUNT_JSON;if(!raw)throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is missing'),{code:'config'});let obj;try{obj=JSON.parse(raw)}catch(e){throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON'),{code:'config'})}if(typeof obj==='string'){try{obj=JSON.parse(obj)}catch(e){throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is double encoded'),{code:'config'})}}if(!obj||typeof obj!=='object'||!obj.client_email||!obj.private_key)throw Object.assign(Error('FIREBASE_SERVICE_ACCOUNT_JSON is incomplete'),{code:'config'});obj.private_key=String(obj.private_key).replace(/\\n/g,'\n');return obj}
function bootstrap(){if(admin.apps.length)return admin.app();return admin.initializeApp({credential:admin.credential.cert(loadServiceAccount())})}
/* 앱(번들)은 capacitor://localhost(iOS)·https://localhost(Android) 출처에서 이 API 를 부릅니다.
   Bearer 토큰으로만 인증하므로 쿠키는 쓰지 않고, 앱 출처에만 CORS 를 허용합니다. */
const APP_ORIGINS=new Set(['https://eco-quest.kr','https://www.eco-quest.kr','capacitor://localhost','https://localhost','ionic://localhost']);
function allowCors(req,res){const origin=String((req.headers&&req.headers.origin)||'');if(APP_ORIGINS.has(origin)){res.setHeader('Access-Control-Allow-Origin',origin);res.setHeader('Vary','Origin');res.setHeader('Access-Control-Allow-Headers','Authorization, Content-Type');res.setHeader('Access-Control-Allow-Methods','POST, OPTIONS');res.setHeader('Access-Control-Max-Age','86400')}}
const error=(res,status,message)=>res.status(status).json({error:message});
const KST=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Seoul',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
function parseReply(v){const t=v?.candidates?.[0]?.content?.parts?.[0]?.text||'';try{return JSON.parse(t)}catch{const m=t.match(/\{[\s\S]*?\}/);if(m){try{return JSON.parse(m[0])}catch{}}return null}}
export default async function handler(req,res){
 allowCors(req,res);
 if(req.method==='OPTIONS'){res.status(204).end();return}
 if(req.method!=='POST')return error(res,405,'POST 요청만 가능해요');
 if(!process.env.GEMINI_API_KEY||!process.env.FIREBASE_SERVICE_ACCOUNT_JSON){const missing=[];if(!process.env.GEMINI_API_KEY)missing.push('GEMINI_API_KEY');if(!process.env.FIREBASE_SERVICE_ACCOUNT_JSON)missing.push('FIREBASE_SERVICE_ACCOUNT_JSON');return res.status(503).json({error:'인증 서버 설정이 아직 완료되지 않았어요',missing})}
 const {missionId,imageBase64}=req.body||{},mission=catalog.find(m=>m.id===missionId);
 if(!mission||typeof imageBase64!=='string'||imageBase64.length<128||imageBase64.length>650000||!/^[A-Za-z0-9+/=]+$/.test(imageBase64))return error(res,400,'미션 ID 또는 이미지 형식이 올바르지 않아요');
 const header=req.headers.authorization||'',token=header.startsWith('Bearer ')?header.slice(7):null;if(!token)return error(res,401,'로그인이 필요해요');
 let uid,db,F,day=KST(),userRef,claimRef;
 try{bootstrap();const u=await admin.auth().verifyIdToken(token,true);uid=u.uid;db=admin.firestore();F=admin.firestore.FieldValue;userRef=db.collection('users').doc(uid);claimRef=userRef.collection('dailyClaims').doc(day+'_'+mission.id);
 const [usr,claimed]=await Promise.all([userRef.get(),claimRef.get()]);if(!usr.exists)return error(res,403,'기존 회원 등록이 먼저 필요해요');if(claimed.exists)return error(res,409,'오늘 이 미션은 이미 인증했어요');
 const attempts=userRef.collection('verificationAttempts').doc(day);await db.runTransaction(async tx=>{const doc=await tx.get(attempts),n=doc.exists?Number(doc.get('count')||0):0;if(n>=12)throw Object.assign(new Error('오늘의 인증 요청 횟수를 초과했어요'),{status:429});tx.set(attempts,{count:n+1,updatedAt:F.serverTimestamp()},{merge:true})});
 }catch(e){console.error('auth/quota error',e.code||e.message);if(e.code==='config')return error(res,503,'인증 서버 설정을 읽지 못했어요. FIREBASE_SERVICE_ACCOUNT_JSON 값을 확인해 주세요');return error(res,e.status||401,e.status?e.message:'인증 상태 또는 서버 설정을 확인해 주세요')}
 const prompt=`당신은 실생활 환경 행동 사진을 다정하게 확인하는 AI입니다. 사용자가 ${mission.name} 실천을 했다고 합니다. 관련 단서: ${mission.keywords}.
[판정 기준 — 너그럽게]
- 사진에 미션과 관련된 대상이 하나라도 보이거나, 실천 정황이 짐작되면 passed true 입니다.
- 식물 물 주기 미션 → 화분·식물·새싹·잎·물뿌리개·분무기·물 주는 모습 중 하나만 보여도 true 입니다. 물을 따르는 동작이 꼭 잡혀 있지 않아도, 식물만 보여도 true 입니다.
- 텀블러 사용하기 미션 → 텀블러·다회용컵·보온병·머그컵이 보이면 카페·야외·집 어디서 찍었든 true 입니다. 카페 배경이나 음료가 없어도 true 입니다.
- 그 밖의 미션도 키워드와 관련된 사물·장소·행동 중 하나만 보이면 true 입니다.
- 사진이 조금 흔들리거나 흐려도 관련 사물이 보이면 true 입니다.
- 미션과 완전히 무관한 사진(키보드·벽·천장·사람 얼굴만 등)만 false 입니다.
passed와 별개로, 사진에서 보이는 행동을 12자 이내 한국어 한 문장으로 action에 적습니다(예: "텀블러를 챙겼어요", "식물에 물을 줬어요"). 짐작이 되면 적고, 전혀 모르겠으면 빈 문자열입니다. comment는 통과면 짧고 다정한 칭찬, 불통과면 "아쉬워요 — 미션과 관련된 사물이 조금 더 보이게 한 번 더 찍어 주세요!"처럼 부드럽게 다시 찍어 달라고 안내합니다. 출력은 JSON 객체만: {"passed":false,"comment":"","action":""}`;

 let result;try{const resp=await fetch('https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-lite:generateContent?key='+encodeURIComponent(process.env.GEMINI_API_KEY),{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({contents:[{parts:[{text:prompt},{inline_data:{mime_type:'image/jpeg',data:imageBase64}}]}],generationConfig:{temperature:0.1,responseMimeType:'application/json'}})});if(!resp.ok)throw Error('AI verification '+resp.status);result=parseReply(await resp.json());if(result?.passed!==true)return error(res,422,result?.comment||'아쉬워요 — 미션과 관련된 사물이 조금 더 보이게 한 번 더 찍어 주세요!')}catch(e){console.error(e);return error(res,502,'AI 분석 연결을 확인해 주세요. 기록은 저장되지 않았어요')}
 try{
  const logRef=db.collection('missionLogs').doc(),verifyRef=db.collection('verifications').doc(),globalRef=db.collection('stats').doc('global');
  await db.runTransaction(async tx=>{
   const [claim,userDoc]=await Promise.all([tx.get(claimRef),tx.get(userRef)]);
   if(claim.exists)throw Object.assign(new Error('이미 인증된 미션이에요'),{status:409});if(!userDoc.exists)throw Object.assign(new Error('회원 문서를 찾을 수 없어요'),{status:403});
   const u=userDoc.data(),cnt=Number(u.missionCount||0),co2=Number(u.co2||0),oldDone=Array.isArray(u.doneMissions)?u.doneMissions:[];
   tx.create(claimRef,{missionId:mission.id,date:day,verified:true,createdAt:F.serverTimestamp()});
   // 기존 포인트는 보존하고, 미션 인증 기본 5P를 적립합니다(1.0.4)
   tx.update(userRef,{missionCount:cnt+1,co2:Number((co2+mission.estimatedCo2).toFixed(3)),doneMissions:[...oldDone,mission.id],point:F.increment(MISSION_POINT),lastAt:F.serverTimestamp(),lastMissionDate:day});
   tx.set(logRef,{uid,missionId:mission.id,missionName:mission.name,co2:mission.estimatedCo2,point:MISSION_POINT,source:'pposong',date:day,age:u.age||'',region:u.region||'',createdAt:F.serverTimestamp()});
   tx.set(verifyRef,{uid,missionId:mission.id,missionName:mission.name,missionEmoji:mission.emoji,isPublic:false,comment:'뽀송별에서 인증',thumb:'data:image/jpeg;base64,'+imageBase64,createdAt:F.serverTimestamp()});
   tx.set(globalRef,{totalCo2:F.increment(mission.estimatedCo2)},{merge:true});
  });
  res.status(200).json({ok:true,missionId:mission.id,estimatedCo2:mission.estimatedCo2,point:MISSION_POINT,action:typeof result?.action==='string'?result.action.trim().slice(0,40):'',description:'기존 회원 기록에 저장했어요'});
 }catch(e){console.error('commit rejected',e.message);error(res,e.status||500,e.status?e.message:'저장이 완료되지 않았어요. 다시 확인해 주세요')}
}
