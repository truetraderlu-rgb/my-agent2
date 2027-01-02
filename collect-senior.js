#!/usr/bin/env node
'use strict';
// 지자체 노인일자리 공고를 모아 senior-jobs.js로 저장합니다. 실행: node collect-senior.js
// 인증키는 .env의 GOV24_API_KEY(공공데이터포털 키)를 씁니다.
const fs = require('fs');
const API_URL = 'https://apis.data.go.kr/B551982/sls/sjp_info';
const PAGE_SIZE = 100;
const MAX_CALLS = 80;
const KEEP_DAYS = 120;
const OUT = 'senior-jobs.js';
const SIDO_CODE = { 11: '서울', 12: '전남광주통합특별시', 26: '부산', 27: '대구', 28: '인천', 29: '전남광주통합특별시', 30: '대전', 31: '울산', 36: '세종', 41: '경기', 42: '강원', 51: '강원', 43: '충북', 44: '충남', 45: '전북', 52: '전북', 46: '전남광주통합특별시', 47: '경북', 48: '경남', 50: '제주' };
const SIDO_NAME = [['서울', '서울'], ['부산', '부산'], ['대구', '대구'], ['인천', '인천'], ['전남광주', '전남광주통합특별시'], ['광주광역시', '전남광주통합특별시'], ['대전', '대전'], ['울산', '울산'], ['세종', '세종'], ['경기', '경기'], ['강원', '강원'], ['충청북도', '충북'], ['충북', '충북'], ['충청남도', '충남'], ['충남', '충남'], ['전북', '전북'], ['전라북도', '전북'], ['전라남도', '전남광주통합특별시'], ['경상북도', '경북'], ['경북', '경북'], ['경상남도', '경남'], ['경남', '경남'], ['제주', '제주']];

function readKey() {
  let value = process.env.GOV24_API_KEY || '';
  if (!value && fs.existsSync('.env')) {
    const line = fs.readFileSync('.env', 'utf8').split(/\r?\n/).find((item) => /^\s*GOV24_API_KEY\s*=/.test(item));
    if (line) value = line.replace(/^\s*GOV24_API_KEY\s*=\s*/, '').trim().replace(/^["']|["']$/g, '');
  }
  try { return value.includes('%') ? decodeURIComponent(value) : value; } catch (error) { return value; }
}
const key = readKey();
const hide = (text) => (key ? String(text).split(key).join('[숨김]').split(encodeURIComponent(key)).join('[숨김]') : String(text));
const clean = (value) => String(value == null ? '' : value).replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ').trim();

function findItems(value, depth = 0) {
  if (!value || typeof value !== 'object' || depth > 6) return null;
  if (Array.isArray(value)) return value.length && typeof value[0] === 'object' ? value : null;
  if (value.item && !Array.isArray(value.item) && typeof value.item === 'object') return [value.item];
  for (const child of Object.values(value)) {
    const found = findItems(child, depth + 1);
    if (found) return found;
  }
  return null;
}
async function fetchPage(pageNo) {
  const url = new URL(API_URL);
  Object.entries({ serviceKey: key, pageNo, numOfRows: PAGE_SIZE, type: 'JSON' }).forEach(([name, value]) => url.searchParams.set(name, value));
  const response = await fetch(url, { signal: AbortSignal.timeout(60000) });
  const body = await response.text();
  let json = null;
  try { json = JSON.parse(body); } catch (error) { /* 오류 화면은 JSON이 아님 */ }
  const items = json ? findItems(json) : null;
  if (!items && pageNo === 1) throw new Error(`공고를 받지 못했어요 (${response.status}). 활용신청이 승인됐는지 확인해 주세요. 받은 내용: ${body.replace(/\s+/g, ' ').slice(0, 200)}`);
  if (!response.ok) throw new Error(`응답 오류 (${response.status})`);
  return items || [];
}

// 설명서에 응답 항목 이름이 없어서, 이름과 값의 모양을 함께 보고 찾습니다.
function pick(item, names) {
  for (const name of names) {
    const field = Object.keys(item).find((k) => name.test(k) && clean(item[k]));
    if (field) return clean(item[field]);
  }
  return '';
}
function dateOf(text) {
  const m = /(20\d{2})[-./]?(\d{2})[-./]?(\d{2})/.exec(text);
  return m ? `${m[1]}-${m[2]}-${m[3]}` : '';
}
function toJob(item) {
  const title = pick(item, [/^pbancTtl$/i, /pbanc.*(ttl|nm)$/i, /ttl$|title$/i]);
  if (!title) return null;
  const agency = pick(item, [/^pbancInst.*nm$/i, /inst.*nm$/i, /org.*nm$/i, /inst|org/i]);
  const code = pick(item, [/^stdgCd$/i, /stdg.*cd$/i, /lclgv.*cd$/i]);
  const place = [pick(item, [/ctpv.*nm$/i, /sido.*nm$/i]), pick(item, [/sgg.*nm$/i, /sigungu.*nm$/i]), pick(item, [/stdg.*nm$/i, /lclgv.*nm$/i]), agency].join(' ');
  const named = SIDO_NAME.find(([word]) => place.includes(word));
  const region = SIDO_CODE[code.slice(0, 2)] || (named ? named[1] : '');
  const sigungu = (place.replace(/특별자치시|특별자치도|특별시|광역시|세종시/g, ' ').match(/(?:^|\s)([가-힣]{1,4}(?:시|군|구))(?=\s|청|$)/) || [])[1] || '';
  const area = /^(대구)$/.test(sigungu) ? '' : sigungu;
  const link = Object.values(item).map((v) => String(v == null ? '' : v)).map((v) => (v.match(/https?:\/\/[^\s"'<>|,]+/) || [])[0]).filter(Boolean);
  const named2 = pick(item, [/dtl.*url/i, /^url$/i, /hmpg|link/i, /url|href/i]);
  return {
    title: title.slice(0, 120), agency, region, sigungu: area,
    date: dateOf(pick(item, [/^reg.*(ymd|dt)$/i, /pbanc.*(ymd|dt)$/i, /reg/i, /(ymd|dt)$/i])),
    url: /^https?:\/\//.test(named2) ? (named2.match(/https?:\/\/[^\s"'<>|,]+/) || [''])[0] : link[0] || ''
  };
}

async function main() {
  if (!key) throw new Error('.env에 GOV24_API_KEY가 없어요.');
  console.log('노인일자리 공고를 모으고 있어요. 1~3분 걸릴 수 있어요.');
  const raw = [];
  const seen = new Set();
  let stopped = false;
  for (let page = 1; page <= MAX_CALLS; page += 1) {
    const items = await fetchPage(page);
    if (page === 1) console.log('받은 항목 이름:', Object.keys(items[0]).join(', '));
    const before = seen.size;
    items.forEach((item) => {
      const id = JSON.stringify(item);
      if (!seen.has(id)) { seen.add(id); raw.push(item); }
    });
    if (!items.length || seen.size === before || items.length < PAGE_SIZE) break;
    if (page === MAX_CALLS) stopped = true;
  }
  const from = new Date(Date.now() - KEEP_DAYS * 86400000).toISOString().slice(0, 10);
  const all = raw.map(toJob).filter(Boolean);
  const unique = new Map();
  all.filter((job) => job.region && job.date >= from).forEach((job) => unique.set([job.title, job.agency, job.date].join('|'), job));
  const jobs = [...unique.values()].sort((a, b) => b.date.localeCompare(a.date));
  console.log(`받은 공고 ${raw.length}개 → 제목 있음 ${all.length}개, 지역 있음 ${all.filter((j) => j.region).length}개, 날짜 있음 ${all.filter((j) => j.date).length}개, 링크 있음 ${all.filter((j) => j.url).length}개`);
  if (stopped) console.log('공고가 더 있지만 호출 한도 때문에 여기까지 받았어요.');
  if (!jobs.length) throw new Error('최근 공고를 찾지 못했어요. 이 화면을 캡처해 주세요.');
  const text = `window.SENIOR_JOBS = ${JSON.stringify({ checkedOn: new Date().toISOString().slice(0, 10), jobs }, null, 1)};\n`;
  if (text.includes(key)) throw new Error('결과에 인증키가 들어 있어서 저장하지 않았어요.');
  fs.writeFileSync(OUT, text, 'utf8');
  console.log(`완료! 최근 ${KEEP_DAYS}일 공고 ${jobs.length}개를 ${OUT}에 저장했어요.`);
}
main().catch((error) => { console.error('실패:', hide(error.message)); process.exitCode = 1; });
