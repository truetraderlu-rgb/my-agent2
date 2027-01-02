#!/usr/bin/env node
'use strict';
// 온통청년 청년정책을 모아 youth-benefits.js로 저장합니다. 실행: node collect-youth.js
const fs = require('fs');
const readline = require('readline');

const API_URL = 'https://www.youthcenter.go.kr/go/ythip/getPlcy';
const DETAIL_URL = 'https://www.youthcenter.go.kr/youthPolicy/ythPlcyTotalSearch/ythPlcyDetail/';
const PAGE_SIZE = 100;
const MAX_CALLS = 120;
const OUT = 'youth-benefits.js';
let key = '';

function readKey() {
  if (process.env.YOUTH_API_KEY) return process.env.YOUTH_API_KEY.trim();
  if (!fs.existsSync('.env')) return '';
  const line = fs.readFileSync('.env', 'utf8').split(/\r?\n/).find((item) => /^\s*YOUTH_API_KEY\s*=/.test(item));
  return line ? line.replace(/^\s*YOUTH_API_KEY\s*=\s*/, '').trim().replace(/^["']|["']$/g, '') : '';
}
function askKey() {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    console.log('온통청년 인증키가 아직 없어요.');
    rl.question('인증키를 붙여넣고 Enter를 눌러 주세요 (화면에는 안 보여요): ', (answer) => {
      rl.close();
      console.log('');
      resolve(answer.trim());
    });
    rl._writeToOutput = () => {};
  });
}
function saveKey(value) {
  const before = fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : '';
  const gap = before && !before.endsWith('\n') ? '\n' : '';
  fs.appendFileSync('.env', `${gap}YOUTH_API_KEY=${value}\n`, 'utf8');
}
const redact = (value) => (key ? String(value).split(key).join('[숨김]').split(encodeURIComponent(key)).join('[숨김]') : String(value));

// ---------- 자료 정리 ----------
const clean = (value) => String(value == null ? '' : value).replace(/\r\n/g, '\n').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
const short = (value, max) => (value.length > max ? `${value.slice(0, max)}…` : value);
const SIDO_CODE = { 11: '서울', 12: '전남광주통합특별시', 26: '부산', 27: '대구', 28: '인천', 29: '전남광주통합특별시', 30: '대전', 31: '울산', 36: '세종', 41: '경기', 42: '강원', 51: '강원', 43: '충북', 44: '충남', 45: '전북', 52: '전북', 46: '전남광주통합특별시', 47: '경북', 48: '경남', 50: '제주' };
const SIDO_NAME = [['서울', '서울'], ['부산', '부산'], ['대구', '대구'], ['인천', '인천'], ['광주광역시', '전남광주통합특별시'], ['전남광주', '전남광주통합특별시'], ['대전', '대전'], ['울산', '울산'], ['세종', '세종'], ['경기도', '경기'], ['강원', '강원'], ['충청북도', '충북'], ['충청남도', '충남'], ['전북', '전북'], ['전라북도', '전북'], ['전라남도', '전남광주통합특별시'], ['경상북도', '경북'], ['경상남도', '경남'], ['제주', '제주']];

function sigunguIn(text) {
  const rest = text.replace(/특별자치시|특별자치도|특별시|광역시|세종시/g, ' ');
  const match = rest.match(/(?:^|[\s(\[])([가-힣]{1,4}(?:시|군|구))(?=$|[\s)\]청장]|[가-힣]*(?:청|보건소))/);
  return match ? match[1] : null;
}
function regionOf(policy) {
  const agency = [policy.sprvsnInstCdNm, policy.operInstCdNm, policy.rgtrInstCdNm].map(clean).join(' ');
  const codes = [...new Set((clean(policy.zipCd).match(/\d{5}/g) || []))];
  const sidos = [...new Set(codes.map((code) => SIDO_CODE[code.slice(0, 2)]).filter(Boolean))];
  if (sidos.length >= 10) return { region: '전국', sigungu: null };
  const byAgency = SIDO_NAME.find(([word]) => clean(policy.rgtrInstCdNm).startsWith(word) || clean(policy.sprvsnInstCdNm).startsWith(word));
  if (!sidos.length && !byAgency) return { region: codes.length ? null : '전국', sigungu: null };
  const region = sidos.length === 1 ? sidos[0] : sidos.length > 1 ? null : byAgency[1];
  if (!region) return { region: null, sigungu: null };
  if (codes.length > 4 || (!codes.length && !sigunguIn(agency))) return { region, sigungu: null };
  const sigungu = region === '세종' ? '세종' : sigunguIn(clean(policy.rgtrInstCdNm)) || sigunguIn(agency) || sigunguIn(clean(policy.plcyNm));
  return sigungu ? { region, sigungu } : { region: codes.length ? null : region, sigungu: null };
}

const iso = (value) => `${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}`;
function periodsOf(policy) {
  const found = clean(policy.aplyYmd).match(/\d{8}\s*~\s*\d{8}/g) || [];
  return found.map((item) => item.match(/\d{8}/g).map(iso)).sort((a, b) => a[0].localeCompare(b[0]));
}
function toBenefit(policy, today) {
  const code = clean(policy.aplyPrdSeCd);
  const periods = periodsOf(policy);
  let deadline = '확인 필요';
  if (/0057003/.test(code)) return { skip: '마감' };
  if (periods.length) {
    const left = periods.filter((period) => period[1] >= today);
    if (!left.length) return { skip: '신청 기간 지남' };
    deadline = left.map((period) => period.join(' ~ ')).join('\n');
    periods.splice(0, periods.length, ...left);
  } else if (/0057002/.test(code)) deadline = '상시신청';

  const min = Number(clean(policy.sprtTrgtMinAge)) || 0;
  const max = Number(clean(policy.sprtTrgtMaxAge)) || 0;
  const earn = clean(policy.earnEtcCn);
  const earnMax = Number(clean(policy.earnMaxAmt)) || 0;
  const kind = `${clean(policy.lclsfNm)} ${clean(policy.mclsfNm)}`;
  const categories = [];
  if (/일자리|취업|창업/.test(kind)) categories.push('일자리');
  if (/교육|훈련/.test(kind)) categories.push('교육');
  if (/문화활동|예술|문화생활/.test(kind)) categories.push('문화');
  const target = [
    max ? `만 ${min}~${max}세` : '', clean(policy.addAplyQlfcCndCn), earnMax ? `소득 기준 있음 (최대 ${earnMax.toLocaleString('ko-KR')}만원)` : '', earn ? `소득: ${earn}` : '',
    clean(policy.ptcpPrpTrgtCn) ? `신청할 수 없는 사람: ${clean(policy.ptcpPrpTrgtCn)}` : ''
  ].filter((item) => item && item !== '-').join('\n');
  const url = [policy.aplyUrlAddr, policy.refUrlAddr1, policy.refUrlAddr2].map(clean).find((item) => /^https?:\/\//.test(item));
  const no = clean(policy.plcyNo);
  return {
    benefit: {
      id: `youth-${no}`, name: clean(policy.plcyNm), summary: short(clean(policy.plcyExplnCn) || '확인 필요', 400), support: short(clean(policy.plcySprtCn) || '확인 필요', 900),
      target: short(target || '확인 필요', 700), deadline, method: short(clean(policy.plcyAplyMthdCn) || '확인 필요', 300),
      agency: clean(policy.sprvsnInstCdNm) || clean(policy.operInstCdNm) || clean(policy.rgtrInstCdNm) || '확인 필요',
      officialUrl: url || DETAIL_URL + encodeURIComponent(no), checkedOn: today, age: max ? { min, max } : null, ...regionOf(policy), regionCheck: false,
      income: /0043001/.test(clean(policy.earnCndSeCd)) && !earnMax && !earn ? { unlimited: true } : null,
      categories: categories.length ? categories : ['혜택'], specialTarget: [], periods, source: '온통청년'
    }
  };
}

// ---------- 받아오기 ----------
function findList(value, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 4) return null;
  if (Array.isArray(value)) return value.length && value[0] && value[0].plcyNo !== undefined ? value : null;
  for (const item of Object.values(value)) {
    const found = findList(item, depth + 1);
    if (found) return found;
  }
  return null;
}
async function fetchPage(pageNum) {
  const url = new URL(API_URL);
  const params = { apiKeyNm: key, pageNum, pageSize: PAGE_SIZE, pageType: 1, rtnType: 'json' };
  Object.entries(params).forEach(([name, value]) => url.searchParams.set(name, value));
  const response = await fetch(url, { headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(60000) });
  const body = await response.text();
  if (!response.ok) throw new Error(`온통청년 응답 오류 (${response.status}): ${body.slice(0, 200)}`);
  let json;
  try { json = JSON.parse(body); } catch (error) { throw new Error(`온통청년이 자료 대신 다른 화면을 보냈어요: ${body.replace(/\s+/g, ' ').slice(0, 200)}`); }
  const list = findList(json);
  if (!list && pageNum === 1) throw new Error(`정책 목록이 없어요. 인증키가 맞는지 확인해 주세요. 받은 내용: ${body.slice(0, 200)}`);
  return list || [];
}

function pastPolicies(newIds, today) {
  if (!fs.existsSync(OUT)) return [];
  const window = {};
  try { require('vm').runInNewContext(fs.readFileSync(OUT, 'utf8'), { window }); } catch (error) { return []; }
  const lastYear = String(Number(today.slice(0, 4)) - 1);
  return (window.YOUTH_BENEFITS || []).filter((b) => !newIds.has(b.id) && String(b.checkedOn).slice(0, 4) === lastYear)
    .map((b) => ({ ...b, lastYear: true, periods: [], deadline: '지난해 정책이에요. 새해 공고를 확인하세요' }));
}

async function main() {
  key = readKey();
  let isNew = false;
  if (!key) {
    key = await askKey();
    if (!key) throw new Error('인증키가 비어 있어요.');
    isNew = true;
  }
  console.log('청년정책을 모으고 있어요. 1~3분 걸릴 수 있어요.');
  const policies = new Map();
  let calls = 0;
  for (let page = 1; calls < MAX_CALLS; page += 1) {
    const list = await fetchPage(page);
    calls += 1;
    if (page === 1 && isNew) {
      saveKey(key);
      console.log('인증키가 맞아요. .env에 저장했어요.');
    }
    const before = policies.size;
    list.forEach((policy) => policies.set(String(policy.plcyNo), policy));
    if (list.length < PAGE_SIZE || policies.size === before) break;
    if (page % 10 === 0) console.log(`- ${policies.size}개 받는 중`);
  }

  const now = new Date();
  const today = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  const benefits = [];
  const skipped = {};
  for (const policy of policies.values()) {
    const result = toBenefit(policy, today);
    if (result.skip) skipped[result.skip] = (skipped[result.skip] || 0) + 1;
    else if (result.benefit.name) benefits.push(result.benefit);
  }
  if (benefits.length < 20) throw new Error(`쓸 수 있는 정책이 ${benefits.length}개뿐이라 저장하지 않았어요. 기존 파일은 그대로예요.`);
  // 지난해에 있던 정책은 지우지 않고 '지난해 정책'으로 남깁니다. 올해 다시 열릴 때가 많아서예요.
  const past = pastPolicies(new Set(benefits.map((b) => b.id)), today);
  fs.writeFileSync(`${OUT}.tmp`, `window.YOUTH_COLLECTED_ON = '${today}';\nwindow.YOUTH_BENEFITS = ${JSON.stringify([...benefits, ...past], null, 1)};\n`, 'utf8');
  fs.renameSync(`${OUT}.tmp`, OUT);

  const count = (test) => benefits.filter(test).length;
  console.log(`전체 ${policies.size}개 중 ${benefits.length}개를 ${OUT}에 저장했습니다.`);
  console.log(`- 지금 신청 중: ${count((b) => b.periods.some((p) => p[0] <= today && p[1] >= today))}개`);
  console.log(`- 곧 신청 시작: ${count((b) => b.periods.length && b.periods.every((p) => p[0] > today))}개`);
  console.log(`- 상시 신청: ${count((b) => b.deadline === '상시신청')}개 / 기간 확인 필요: ${count((b) => b.deadline === '확인 필요')}개`);
  console.log(`- 지난해 정책으로 남긴 것: ${past.length}개`);
  console.log(`- 뺀 것: ${Object.entries(skipped).map(([name, n]) => `${name} ${n}개`).join(', ') || '없음'}`);
  console.log(`- 전국 ${count((b) => b.region === '전국')}개, 지역을 모르는 것 ${count((b) => !b.region)}개, 나이를 모르는 것 ${count((b) => !b.age)}개`);
  console.log(`API 호출: ${calls}회`);
}

main().catch((error) => {
  console.error(`수집 실패: ${redact(error.message)}`);
  process.exitCode = 1;
});
