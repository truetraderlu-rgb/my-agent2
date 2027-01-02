#!/usr/bin/env node
'use strict';

const fs = require('fs');

const API_BASE = 'https://api.odcloud.kr/api/gov24/v3';
const MAX_CALLS = 300;
const MAX_LIMIT = 2000;
const AGE_QUOTAS = new Map([
  ['청년', 700],
  ['5060', 700],
  ['70대 이상', 600]
]);
const TOTAL_LIMIT = 2000;
const NATIONAL_TARGET = 500;
const MAX_PER_SIDO = 40;
const MAX_PER_SIGUNGU = 5;
let callCount = 0;

function loadEnv(file = '.env') {
  if (!fs.existsSync(file)) return;
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const match = trimmed.match(/^([A-Za-z0-9_]+)\s*=\s*(.*)$/);
    if (!match) continue;
    const key = match[1];
    let value = match[2].trim();
    if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
      value = value.slice(1, -1);
    }
    if (process.env[key] === undefined) process.env[key] = value;
  }
}

loadEnv();

const RAW_API_KEY = process.env.GOV24_API_KEY;

function normalizeApiKey(key) {
  if (!key || !key.includes('%')) return key;
  try {
    return decodeURIComponent(key);
  } catch (error) {
    return key;
  }
}

const API_KEY = normalizeApiKey(RAW_API_KEY);

function arg(name, fallback) {
  const index = process.argv.indexOf(name);
  if (index === -1) return fallback;
  return process.argv[index + 1] || fallback;
}

const requestedLimit = Number(arg('--limit', '100'));
const limit = requestedLimit;
const CHILD_MODE = process.argv.includes('--child');
const outPath = arg('--out', CHILD_MODE ? 'child-benefits.js' : 'benefits.js');

if (process.argv.includes('--help')) {
  console.log('사용법: node collect-benefits.js [--limit 2000] [--out benefits.js]');
  console.log('아이 혜택만 모으기: node collect-benefits.js --child  (child-benefits.js에 저장)');
  console.log('GOV24_API_KEY는 .env 또는 환경변수에 넣으세요.');
  process.exit(0);
}

if (!Number.isInteger(requestedLimit) || requestedLimit < 1 || requestedLimit > MAX_LIMIT) {
  console.error(`--limit은 1 이상 ${MAX_LIMIT} 이하의 정수여야 합니다.`);
  process.exit(1);
}

if (!API_KEY) {
  console.error('GOV24_API_KEY가 .env 또는 환경변수에 없습니다. .env 파일에 GOV24_API_KEY=키를 넣어 주세요.');
  process.exit(1);
}

function redact(value) {
  let text = String(value);
  if (RAW_API_KEY) text = text.split(RAW_API_KEY).join('[REDACTED]');
  if (API_KEY && API_KEY !== RAW_API_KEY) text = text.split(API_KEY).join('[REDACTED]');
  return text;
}

async function request(path, params) {
  if (callCount >= MAX_CALLS) {
    throw new Error(`API 호출 한도 ${MAX_CALLS}회를 넘어섰습니다. 수집을 중단합니다.`);
  }
  callCount += 1;

  const url = new URL(API_BASE + path);
  url.searchParams.set('returnType', 'JSON');
  url.searchParams.set('serviceKey', API_KEY);
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null) url.searchParams.set(key, value);
  }

  const response = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!response.ok) {
    const body = await response.text();
    throw new Error(`${path} 요청 실패 (${response.status}): ${redact(body.slice(0, 300))}`);
  }

  const json = await response.json();
  if (json.response?.status && json.response.status !== 'OK') {
    throw new Error(`${path} 응답 오류: ${redact(JSON.stringify(json.response).slice(0, 300))}`);
  }
  return json;
}

async function fetchAllServices() {
  const services = [];
  let page = 1;
  while (true) {
    const json = await request('/serviceList', { page, perPage: 500 });
    const items = json.data || [];
    services.push(...items);
    if (items.length < 500) break;
    page += 1;
    if (page > 1000) break;
  }
  return services;
}

async function fetchAllConditions() {
  const conditions = new Map();
  let page = 1;
  while (true) {
    const json = await request('/supportConditions', { page, perPage: 500 });
    const items = json.data || [];
    for (const item of items) {
      const id = String(item['서비스ID'] || '').trim();
      if (id && !conditions.has(id)) conditions.set(id, item);
    }
    if (items.length < 500) break;
    page += 1;
    if (page > 1000) break;
  }
  return conditions;
}

async function fetchDetail(serviceId) {
  const json = await request('/serviceDetail', {
    page: 1,
    perPage: 10,
    'cond[서비스ID::EQ]': serviceId
  });
  return (json.data || [])[0] || null;
}

function text(value) {
  return typeof value === 'string' && value.trim() ? value.trim() : '확인 필요';
}

function parseAge(conditions) {
  if (!conditions) return null;
  const rawMin = conditions.JA0110;
  const rawMax = conditions.JA0111;
  const hasMin = rawMin !== null && rawMin !== undefined && String(rawMin).trim() !== '';
  const hasMax = rawMax !== null && rawMax !== undefined && String(rawMax).trim() !== '';
  if (!hasMin && !hasMax) return null;
  const min = hasMin ? Number(rawMin) : 0;
  const max = hasMax ? Number(rawMax) : 120;
  if (!Number.isFinite(min) || !Number.isFinite(max)) return null;
  return {
    min: Math.min(Math.max(min, 0), 120),
    max: Math.min(Math.max(max, 0), 120)
  };
}

function parseIncome(conditions) {
  if (!conditions) return null;
  const codes = [
    ['JA0201', '0~50%'],
    ['JA0202', '51~75%'],
    ['JA0203', '76~100%'],
    ['JA0204', '101~200%'],
    ['JA0205', '200% 초과']
  ];
  const isYes = (value) => value === 'Y' || value === 'y' || value === true;
  const brackets = codes.filter(([code]) => isYes(conditions[code])).map(([, label]) => label);
  if (brackets.length === 0) return null;
  if (brackets.length === codes.length) return { unlimited: true };
  return { brackets, partial: true };
}

function parseCategories(service) {
  const text = `${service['서비스분야'] || ''} ${service['지원유형'] || ''} ${service['서비스명'] || ''}`.toLowerCase();
  const categories = [];
  if (/(교육|훈련|강좌|학자금)/.test(text)) categories.push('교육');
  if (/(일자리|고용|취업|재취업|직업)/.test(text)) categories.push('일자리');
  if (/(문화|예술|공연|전시|체육)/.test(text)) categories.push('문화');
  return categories.length ? categories : ['혜택'];
}

function primaryCategory(categories) {
  return categories.find((category) => category !== '혜택') || '혜택';
}

function ageGroups(age) {
  if (!age) return [];
  const groups = [];
  if (age.max >= 19 && age.min <= 39) groups.push('청년');
  if (age.max >= 40 && age.min <= 69) groups.push('5060');
  if (age.max >= 70 && age.min <= 120) groups.push('70대 이상');
  return groups;
}

function isBroadAge(age) {
  if (!age) return false;
  if (ageGroups(age).length >= 3) return true;
  return age.min <= 19 && age.max >= 64;
}

const PERSON_TARGET_RE = /개인|가구/;
const BUSINESS_TARGET_RE = /사업주|법인|기업|단체|소상공인|생산자|수출업체|사업자|사업체|회사|협회|조합/;
const FORCED_BENEFITS = [
  { name: '기초연금', keywords: ['기초연금'] },
  { name: '실업급여(구직급여)', keywords: ['실업급여', '구직급여'] },
  { name: '국민내일배움카드', keywords: ['국민내일배움카드'] },
  { name: '국민취업지원제도', keywords: ['국민취업지원제도'] },
  { name: '노인일자리', keywords: ['노인일자리', '노인 일자리'] },
  { name: '중장년내일센터', keywords: ['중장년내일센터', '중장년 내일센터'] },
  { name: '문화누리카드', keywords: ['문화누리카드'] },
  { name: '평생교육이용권(평생교육바우처)', keywords: ['평생교육이용권', '평생교육바우처'] },
  { name: '임플란트', keywords: ['임플란트'] },
  { name: '틀니', keywords: ['틀니'] },
  { name: '노인 무릎인공관절', keywords: ['무릎인공관절', '무릎 인공관절'] },
  { name: '청년월세', keywords: ['청년월세', '청년 월세'] },
  { name: '청년도전지원사업', keywords: ['청년도전지원사업', '청년 도전지원사업'] }
];
const SPECIAL_CASH_KEYWORDS = ['장수축하금', '효도수당', '효행장려금'];

function isIndividual(service) {
  const text = `${service['사용자구분'] || ''} ${service['지원대상'] || ''}`;
  if (PERSON_TARGET_RE.test(text)) return true;
  if (BUSINESS_TARGET_RE.test(text)) return false;
  return false;
}

function specialTargets(service) {
  const text = `${service['서비스명'] || ''} ${service['지원대상'] || ''} ${service['서비스분야'] || ''}`;
  const targets = [];
  if (/선원/.test(text)) targets.push('선원');
  if (/산재/.test(text)) targets.push('산재근로자');
  if (/북한이탈/.test(text)) targets.push('북한이탈주민');
  if (/장애/.test(text)) targets.push('장애인');
  if (/국가유공/.test(text)) targets.push('국가유공자');
  if (/다문화/.test(text)) targets.push('다문화가족');
  if (/농어업/.test(text)) targets.push('농어업인');
  if (/임산부|임신/.test(text)) targets.push('임산부');
  if (/의료급여/.test(text)) targets.push('의료급여 수급자');
  return targets;
}

// index.html의 parseDeadline과 같은 규칙입니다. 한쪽을 고치면 다른 쪽도 고쳐 주세요.
function parseDeadline(value) {
  const text = String(value || '').trim();
  const pattern = /\b(20\d{2})(\d{2})(\d{2})\b|(\d{4}|\d{2})\s*[.\/년]\s*(\d{1,2})\s*[.\/월]\s*(\d{1,2})|(20\d{2})-(\d{1,2})-(\d{1,2})|[~∼～]\s*(\d{1,2})\s*[.\/월]\s*(\d{1,2})(?!\s*[.\/]?\s*\d)/g;
  let last = null;
  let match;
  while ((match = pattern.exec(text)) !== null) {
    let year = Number(match[1] || match[4] || match[7] || 0);
    const month = Number(match[2] || match[5] || match[8] || match[10]);
    const day = Number(match[3] || match[6] || match[9] || match[11]);
    if (!year) {
      if (!last) continue;
      year = last.getFullYear();
      if (new Date(year, month - 1, day) < last) year += 1;
    } else if (year < 100) year += 2000;
    const date = new Date(year, month - 1, day);
    if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) continue;
    last = date;
  }
  return last;
}

function exclusionReason(service, conditions) {
  if (!isIndividual(service)) return '대상(비개인/가구)';
  if (/테스트|시연/.test(service['서비스명'] || '')) return '이름(테스트/시연)';
  const deadline = parseDeadline(service['신청기한']);
  // 오늘이 마감일인 혜택은 남깁니다.
  if (deadline && deadline < new Date(new Date().setHours(0, 0, 0, 0))) return '기간 만료';
  const age = parseAge(conditions);
  if (age && age.max <= 24 && age.min < 18) return '나이(18세 미만~24세 이하)';
  return null;
}

const SIDO_NAMES = [
  '서울', '부산', '대구', '인천', '대전', '울산', '세종',
  '경기', '강원', '충북', '충남', '전북', '전남', '경북', '경남', '제주',
  '전남광주통합특별시'
];

const FULL_SIDO_NAMES = [
  '서울특별시', '부산광역시', '대구광역시', '인천광역시', '광주광역시', '대전광역시',
  '울산광역시', '세종특별자치시', '경기도', '강원특별자치도', '충청북도', '충청남도',
  '전북특별자치도', '전라남도', '경상북도', '경상남도', '제주특별자치도',
  '전남광주통합특별시'
];

const CENTRAL_AGENCIES = [
  '보건복지부', '교육부', '고용노동부', '국토교통부', '여성가족부', '농림축산식품부',
  '문화체육관광부', '행정안전부', '법무부', '국방부', '환경부', '해양수산부',
  '과학기술정보통신부', '중소벤처기업부', '기획재정부', '외교부', '통일부', '법제처',
  '국세청', '관세청', '병무청', '경찰청', '소방청', '산림청', '특허청', '기상청',
  '통계청', '검찰청', '국가보훈부', '식품의약품안전처', '질병관리청', '산업통상자원부',
  '방송통신위원회', '공정거래위원회', '금융위원회', '원자력안전위원회', '헌법재판소',
  '대법원', '방위사업청', '성평등가족부', '기후에너지환경부', '재정경제부', '기획예산처', '지식재산처'
];

const SIGUNGU_BY_SIDO = {
  '서울': ['종로구','중구','용산구','성동구','광진구','동대문구','중랑구','성북구','강북구','도봉구','노원구','은평구','서대문구','마포구','양천구','강서구','구로구','금천구','영등포구','동작구','관악구','서초구','강남구','송파구','강동구'],
  '부산': ['중구','서구','동구','영도구','부산진구','동래구','남구','북구','해운대구','사하구','금정구','강서구','연제구','수영구','사상구','기장군'],
  '대구': ['중구','동구','서구','남구','북구','수성구','달서구','달성군','군위군'],
  '인천': ['제물포구','영종구','미추홀구','연수구','남동구','부평구','계양구','서해구','검단구','강화군','옹진군'],
  '대전': ['동구','중구','서구','유성구','대덕구'],
  '울산': ['중구','남구','동구','북구','울주군'],
  '세종': ['세종'],
  '경기': ['수원시','성남시','고양시','용인시','부천시','안산시','안양시','남양주시','화성시','평택시','의정부시','시흥시','파주시','김포시','광명시','군포시','광주시','이천시','양주시','구리시','안성시','포천시','의왕시','하남시','여주시','동두천시','과천시','가평군','연천군','양평군'],
  '강원': ['춘천시','원주시','강릉시','동해시','태백시','속초시','삼척시','홍천군','횡성군','영월군','평창군','정선군','철원군','화천군','양구군','인제군','고성군','양양군'],
  '충북': ['청주시','충주시','제천시','보은군','옥천군','영동군','증평군','진천군','괴산군','음성군','단양군'],
  '충남': ['천안시','공주시','보령시','아산시','서산시','논산시','계룡시','당진시','금산군','부여군','서천군','청양군','홍성군','예산군','태안군'],
  '전북': ['전주시','군산시','익산시','정읍시','남원시','김제시','완주군','진안군','무주군','장수군','임실군','순창군','고창군','부안군'],
  '전남광주통합특별시': ['동구','서구','남구','북구','광산구','목포시','여수시','순천시','나주시','광양시','담양군','곡성군','구례군','고흥군','보성군','화순군','장흥군','강진군','해남군','영암군','무안군','함평군','영광군','장성군','완도군','진도군','신안군'],
  '경북': ['포항시','경주시','김천시','안동시','구미시','영주시','영천시','상주시','문경시','경산시','의성군','청송군','영양군','영덕군','청도군','고령군','성주군','칠곡군','예천군','봉화군','울진군','울릉군'],
  '경남': ['창원시','진주시','통영시','사천시','김해시','밀양시','거제시','양산시','의령군','함안군','창녕군','고성군','남해군','하동군','산청군','함양군','거창군','합천군'],
  '제주': ['제주시','서귀포시']
};

const OLD_SIGUNGU = {
  '중구': '제물포구',
  '동구': '제물포구',
  '서구': '서해구',
  '검단': '검단구',
  '영종': '영종구'
};

const SIDO_ALIASES = {
  '서울특별시': '서울',
  '부산광역시': '부산',
  '대구광역시': '대구',
  '인천광역시': '인천',
  '대전광역시': '대전',
  '울산광역시': '울산',
  '세종특별자치시': '세종',
  '경기도': '경기',
  '강원특별자치도': '강원',
  '강원도': '강원',
  '충청북도': '충북',
  '충청남도': '충남',
  '전북특별자치도': '전북',
  '전라북도': '전북',
  '전라남도': '전남광주통합특별시',
  '광주광역시': '전남광주통합특별시',
  '경상북도': '경북',
  '경상남도': '경남',
  '제주특별자치도': '제주',
  '전남광주통합특별시': '전남광주통합특별시'
};

function normalizeSidoName(value) {
  const text = String(value || '').trim();
  if (!text) return '';
  if (text.includes('전남광주통합특별시')) return '전남광주통합특별시';
  if (text === '광주' || text === '광주광역시' || text.includes('광주광역시')) return '전남광주통합특별시';
  if (text === '전남' || text === '전라남도' || text.includes('전라남도')) return '전남광주통합특별시';
  if (SIDO_ALIASES[text]) return SIDO_ALIASES[text];
  for (const [full, short] of Object.entries(SIDO_ALIASES)) {
    if (text === full || text.startsWith(`${full} `)) return short;
  }
  for (const name of SIDO_NAMES) if (text === name || text.startsWith(`${name} `)) return name;
  return '';
}

function normalizeSigunguName(value) {
  return String(value || '').trim();
}

function inferRegion(agency) {
  const text = String(agency || '').trim();
  if (!text) return { region: null, sigungu: null };

  if (CENTRAL_AGENCIES.some((name) => text.includes(name))) {
    return { region: '전국', sigungu: null };
  }

  if (text.includes('군위군') && (text.includes('경북') || text.includes('경상북도'))) {
    return { region: '대구', sigungu: '군위군' };
  }

  const sido = normalizeSidoName(text);
  if (sido) {
    const list = SIGUNGU_BY_SIDO[sido] || [];
    let sigungu = list.find((name) => text.includes(name));
    let regionCheck = false;
    if (!sigungu && sido === '인천') {
      if (text.includes('동구')) sigungu = '제물포구';
      else if (text.includes('검단')) sigungu = '검단구';
      else if (text.includes('영종')) sigungu = '영종구';
      else if (text.includes('중구') || text.includes('서구')) {
        return { region: '인천', sigungu: null, regionCheck: true };
      }
    }
    return { region: sido, sigungu: sigungu || null, regionCheck };
  }

  const reverse = [];
  const sigunguCounts = new Map();
  for (const [sido, names] of Object.entries(SIGUNGU_BY_SIDO)) {
    for (const name of names) {
      reverse.push([name, sido]);
      sigunguCounts.set(name, (sigunguCounts.get(name) || 0) + 1);
    }
  }
  const sigunguHit = reverse.find(([name]) => sigunguCounts.get(name) === 1 && text.includes(name));
  if (sigunguHit) {
    return { region: sigunguHit[1], sigungu: sigunguHit[0] };
  }

  return { region: null, sigungu: null };
}

function cleanUrl(value) {
  const raw = text(value);
  if (raw === '확인 필요') return '';
  try {
    const url = new URL(raw);
    return url.protocol === 'http:' || url.protocol === 'https:' ? raw : '';
  } catch (error) {
    return '';
  }
}

function buildBenefit(service, detail, conditions, regionInfo) {
  const id = text(service['서비스ID'] || detail?.['서비스ID'] || '');
  const name = text(service['서비스명'] || detail?.['서비스명'] || '확인 필요');
  const summary = text(service['서비스목적요약'] || detail?.['서비스목적'] || '확인 필요');
  const support = text(service['지원내용'] || detail?.['지원내용'] || '확인 필요');
  const target = text(service['지원대상'] || detail?.['지원대상'] || '확인 필요');
  const deadline = text(service['신청기한'] || detail?.['신청기한'] || '확인 필요');
  const method = text(service['신청방법'] || detail?.['신청방법'] || '확인 필요');
  const agency = text(service['소관기관명'] || detail?.['접수기관명'] || detail?.['소관기관명'] || '확인 필요');
  const officialUrl = cleanUrl(detail?.['온라인신청사이트URL'] || service['상세조회URL'] || '');

  return {
    id,
    name,
    summary,
    support,
    target,
    deadline,
    method,
    agency,
    officialUrl,
    checkedOn: '확인 필요',
    age: parseAge(conditions),
    region: regionInfo.region,
    sigungu: regionInfo.sigungu,
    regionCheck: regionInfo.regionCheck || false,
    income: parseIncome(conditions),
    categories: parseCategories(service),
    specialTarget: specialTargets(service)
  };
}

function printStats(benefits, excluded, outPath) {
  const ageCounts = new Map();
  const categoryCounts = new Map();
  const sidoCounts = new Map();
  for (const benefit of benefits) {
    const groups = ageGroups(benefit.age);
    if (groups.length === 0) {
      ageCounts.set('나이 정보 없음', (ageCounts.get('나이 정보 없음') || 0) + 1);
    } else {
      for (const age of groups) ageCounts.set(age, (ageCounts.get(age) || 0) + 1);
    }
    for (const category of benefit.categories) {
      categoryCounts.set(category, (categoryCounts.get(category) || 0) + 1);
    }
    const region = benefit.region || '정보 없음';
    sidoCounts.set(region, (sidoCounts.get(region) || 0) + 1);
  }
  const reasonCounts = new Map();
  for (const reason of excluded.values()) {
    reasonCounts.set(reason, (reasonCounts.get(reason) || 0) + 1);
  }
  console.log('연령대별(중복 포함):');
  for (const age of ['청년', '5060', '70대 이상', '나이 정보 없음']) {
    console.log(`- ${age}: ${ageCounts.get(age) || 0}`);
  }
  console.log('시/도별:');
  const regions = [...sidoCounts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ko'));
  if (regions.length === 0) console.log('- 없음');
  for (const [region, count] of regions) console.log(`- ${region}: ${count}`);
  console.log('분야별(중복 포함):');
  for (const category of ['혜택', '교육', '일자리', '문화']) {
    console.log(`- ${category}: ${categoryCounts.get(category) || 0}`);
  }
  console.log('제외 이유별:');
  const reasons = [...reasonCounts.entries()].sort((a, b) => b[1] - a[1]);
  if (reasons.length === 0) console.log('- 없음');
  for (const [reason, count] of reasons) console.log(`- ${reason}: ${count}`);
  const size = fs.statSync(outPath).size;
  console.log(`파일 크기: ${size.toLocaleString('ko-KR')} bytes (${(size / 1024).toFixed(1)} KB)`);
}

function makeCandidate(service, conditions) {
  const id = String(service['서비스ID'] || '').trim();
  if (!id) return null;
  const conditionsItem = conditions.get(id) || null;
  const age = parseAge(conditionsItem);
  const groups = ageGroups(age);
  const categories = parseCategories(service);
  const agency = service['소관기관명'] || service['접수기관명'] || '';
  const regionInfo = inferRegion(agency);
  const text = `${service['서비스명'] || ''} ${service['지원대상'] || ''} ${service['지원내용'] || ''} ${service['서비스분야'] || ''}`;
  return {
    service,
    conditions: conditionsItem,
    age,
    groups,
    ageGroups: groups,
    categories,
    specialTarget: specialTargets(service),
    broad: isBroadAge(age),
    region: regionInfo.region,
    sigungu: regionInfo.sigungu,
    regionCheck: regionInfo.regionCheck || false,
    central: CENTRAL_AGENCIES.some((name) => agency.includes(name)),
    priority: {
      '5060': /재취업|직업훈련|자격증|상담/.test(text),
      '70대 이상': /건강|돌봄|생활비|일자리/.test(text)
    }
  };
}

function makeCandidates(services, conditions) {
  const candidates = [];
  const excluded = new Map();

  for (const service of services) {
    const id = String(service['서비스ID'] || '').trim();
    if (!id) continue;

    const conditionsItem = conditions.get(id);
    const reason = exclusionReason(service, conditionsItem);
    if (reason) {
      excluded.set(id, reason);
      continue;
    }

    const candidate = makeCandidate(service, conditions);
    if (candidate) candidates.push(candidate);
  }

  return { candidates, excluded };
}

function regionKeyFor(candidate) {
  if (candidate.region === '전국') return '전국';
  return candidate.sigungu ? `${candidate.region}|${candidate.sigungu}` : candidate.region;
}

function createSelection() {
  return {
    selected: [],
    selectedIds: new Set(),
    ageCounts: new Map([['청년', 0], ['5060', 0], ['70대 이상', 0]]),
    nationalCount: 0,
    sidoWideCounts: new Map(),
    sigunguCounts: new Map(),
    sidoCounts: new Map(),
    categoryCounts: new Map(),
    regionCategoryCounts: new Map(),
    specialCashBySigungu: new Set()
  };
}

function addSelected(selection, candidate) {
  if (selection.selectedIds.has(candidate.service['서비스ID'])) return false;
  let target = null;
  let bestNeed = -1;
  for (const age of candidate.ageGroups) {
    const need = AGE_QUOTAS.get(age) - (selection.ageCounts.get(age) || 0);
    if (need > bestNeed) {
      target = age;
      bestNeed = need;
    }
  }
  if (!target && candidate.ageGroups.length > 0) target = candidate.ageGroups[0];
  if (target) selection.ageCounts.set(target, (selection.ageCounts.get(target) || 0) + 1);

  if (candidate.region === '전국') {
    selection.nationalCount += 1;
  } else {
    selection.sidoCounts.set(candidate.region, (selection.sidoCounts.get(candidate.region) || 0) + 1);
    if (candidate.sigungu) {
      const key = `${candidate.region}|${candidate.sigungu}`;
      selection.sigunguCounts.set(key, (selection.sigunguCounts.get(key) || 0) + 1);
      if (SPECIAL_CASH_KEYWORDS.some((keyword) => (candidate.service['서비스명'] || '').includes(keyword))) {
        selection.specialCashBySigungu.add(key);
      }
    } else {
      selection.sidoWideCounts.set(candidate.region, (selection.sidoWideCounts.get(candidate.region) || 0) + 1);
    }
  }

  const category = primaryCategory(candidate.categories);
  selection.categoryCounts.set(category, (selection.categoryCounts.get(category) || 0) + 1);
  const regionKey = regionKeyFor(candidate);
  if (!selection.regionCategoryCounts.has(regionKey)) selection.regionCategoryCounts.set(regionKey, new Map());
  selection.regionCategoryCounts.get(regionKey).set(category, (selection.regionCategoryCounts.get(regionKey).get(category) || 0) + 1);

  selection.selected.push(candidate);
  selection.selectedIds.add(candidate.service['서비스ID']);
  return true;
}

function selectForced(allCandidates, selection) {
  const missing = [];
  for (const item of FORCED_BENEFITS) {
    const matches = allCandidates.filter((candidate) =>
      isIndividual(candidate.service) &&
      item.keywords.some((keyword) => (candidate.service['서비스명'] || '').includes(keyword))
    );
    if (matches.length === 0) {
      missing.push(item.name);
      continue;
    }
    matches.sort((a, b) => Number(b.central) - Number(a.central));
    for (const candidate of matches.slice(0, 2)) {
      addSelected(selection, candidate);
    }
  }
  return missing;
}

function specialCashKey(candidate) {
  if (candidate.sigungu) return `${candidate.region}|${candidate.sigungu}`;
  return candidate.region === '전국' ? '전국' : `sido:${candidate.region}`;
}

function selectSpecialCash(allCandidates, selection) {
  const used = new Set();
  for (const candidate of allCandidates) {
    if (!isIndividual(candidate.service)) continue;
    if (selection.selectedIds.has(candidate.service['서비스ID'])) continue;
    if (!SPECIAL_CASH_KEYWORDS.some((keyword) => (candidate.service['서비스명'] || '').includes(keyword))) continue;
    const key = specialCashKey(candidate);
    if (used.has(key)) continue;
    addSelected(selection, candidate);
    used.add(key);
  }
}

function pickBestNormal(tier, selection, candidates, blocked) {
  let best = null;
  let bestScore = -1;
  for (const candidate of candidates) {
    if (selection.selectedIds.has(candidate.service['서비스ID'])) continue;
    if (blocked.has(candidate.service['서비스ID'])) continue;
    if ((candidate.specialTarget.length > 0) !== tier.special) continue;
    if (candidate.broad !== tier.broad) continue;
    if (candidate.ageGroups.length === 0) continue;

    const isNational = candidate.region === '전국';
    const isSigungu = !!candidate.sigungu;
    const isSidoWide = !candidate.sigungu && !isNational;
    if (tier.region === 'sigungu' && !isSigungu) continue;
    if (tier.region === 'sido' && !isSidoWide) continue;
    if (tier.region === 'national' && !isNational) continue;

    if (isNational) {
      if (selection.nationalCount >= NATIONAL_TARGET) continue;
    } else if (isSigungu) {
      const key = `${candidate.region}|${candidate.sigungu}`;
      if (selection.sigunguCounts.get(key) >= MAX_PER_SIGUNGU) continue;
      if (SPECIAL_CASH_KEYWORDS.some((keyword) => (candidate.service['서비스명'] || '').includes(keyword)) &&
        selection.specialCashBySigungu.has(key)) continue;
    } else if (selection.sidoWideCounts.get(candidate.region) >= MAX_PER_SIDO) {
      continue;
    }

    let target = null;
    let targetNeed = 0;
    for (const age of candidate.ageGroups) {
      const need = AGE_QUOTAS.get(age) - (selection.ageCounts.get(age) || 0);
      if (need > targetNeed) {
        target = age;
        targetNeed = need;
      }
    }
    if (!target) continue;

    let score = targetNeed * 1000;
    if (selection.nationalCount < NATIONAL_TARGET) {
      if (isNational) score += 1000000;
      else score -= 1000;
    }
    if (candidate.priority[target]) score += 100;
    if (candidate.ageGroups.length === 1) score += 50;

    const category = primaryCategory(candidate.categories);
    const regionCategories = selection.regionCategoryCounts.get(regionKeyFor(candidate)) || new Map();
    const categoryCount = regionCategories.get(category) || 0;
    score += Math.max(0, 3 - categoryCount) * 100;

    if (score > bestScore) {
      best = candidate;
      bestScore = score;
      best.target = target;
    }
  }
  return best;
}

function collect(limit, candidates, allCandidates) {
  const selection = createSelection();
  const missing = selectForced(allCandidates, selection);
  selectSpecialCash(allCandidates, selection);
  const blocked = new Set();
  for (const item of FORCED_BENEFITS) {
    const matches = allCandidates.filter((candidate) =>
      isIndividual(candidate.service) &&
      item.keywords.some((keyword) => (candidate.service['서비스명'] || '').includes(keyword))
    );
    if (matches.length > 2) {
      for (const candidate of matches) {
        if (!selection.selectedIds.has(candidate.service['서비스ID'])) blocked.add(candidate.service['서비스ID']);
      }
    }
  }
  const tiers = [
    { special: false, broad: false, region: 'sigungu' },
    { special: false, broad: true, region: 'sigungu' },
    { special: true, broad: false, region: 'sigungu' },
    { special: true, broad: true, region: 'sigungu' },
    { special: false, broad: false, region: 'sido' },
    { special: false, broad: true, region: 'sido' },
    { special: true, broad: false, region: 'sido' },
    { special: true, broad: true, region: 'sido' },
    { special: false, broad: false, region: 'national' },
    { special: false, broad: true, region: 'national' },
    { special: true, broad: false, region: 'national' },
    { special: true, broad: true, region: 'national' }
  ];
  const totalLimit = Math.min(TOTAL_LIMIT, limit);

  function hasAgeQuota() {
    for (const [age, quota] of AGE_QUOTAS) {
      if ((selection.ageCounts.get(age) || 0) < quota) return true;
    }
    return false;
  }

  while (selection.selected.length < totalLimit) {
    if (!hasAgeQuota() && selection.nationalCount >= NATIONAL_TARGET) break;
    let progressed = false;
    for (const tier of tiers) {
      const best = pickBestNormal(tier, selection, candidates, blocked);
      if (!best) continue;
      addSelected(selection, best);
      progressed = true;
      break;
    }
    if (!progressed) break;
  }

  if (missing.length) console.log(`못 찾은 강제 혜택: ${missing.join(', ')}`);
  return { selected: selection.selected, missing };
}

function backupExisting(outPath) {
  if (!fs.existsSync(outPath)) return null;
  const backupPath = `${outPath}.bak`;
  fs.copyFileSync(outPath, backupPath);
  return backupPath;
}

async function main() {
  const services = await fetchAllServices();
  const conditions = await fetchAllConditions();
  const allCandidates = services.map((service) => makeCandidate(service, conditions)).filter(Boolean);
  const { candidates, excluded } = makeCandidates(services, conditions);
  const { selected } = collect(limit, candidates, allCandidates);
  const detailIds = new Set(
    selected.filter((candidate) => candidate.region === '전국')
      .slice(0, 150)
      .map((candidate) => String(candidate.service['서비스ID']))
  );
  const benefits = [];

  for (const candidate of selected) {
    const detail = detailIds.has(String(candidate.service['서비스ID']))
      ? await fetchDetail(candidate.service['서비스ID'])
      : null;
    const agency = text(candidate.service['소관기관명'] || detail?.['접수기관명'] || detail?.['소관기관명'] || '확인 필요');
    const regionInfo = inferRegion(agency);
    benefits.push(buildBenefit(candidate.service, detail, candidate.conditions, regionInfo));
  }

  if (benefits.length < limit) {
    console.warn(`요청한 ${limit}개를 채우지 못했습니다. ${benefits.length}개만 저장합니다.`);
  }

  if (benefits.length < 100) throw new Error(`혜택이 ${benefits.length}개뿐이라 저장하지 않았습니다. 기존 파일은 그대로예요.`);
  const collectedOn = new Date().toLocaleDateString('sv-SE');
  const output = `window.BENEFITS_COLLECTED_ON = '${collectedOn}';\nwindow.BENEFITS = ${JSON.stringify(benefits, null, 2)};\n`;
  const temporaryPath = `${outPath}.tmp`;
  fs.writeFileSync(temporaryPath, output, 'utf8');

  let backupPath = null;
  try {
    backupPath = backupExisting(outPath);
    fs.renameSync(temporaryPath, outPath);
  } catch (error) {
    if (fs.existsSync(temporaryPath)) fs.unlinkSync(temporaryPath);
    throw error;
  }

  console.log(`전체 ${services.length}개 중 선택 ${benefits.length}개, 제외 ${excluded.size}개`);
  printStats(benefits, excluded, outPath);
  console.log(`${benefits.length}개 혜택을 ${outPath}에 저장했습니다.`);
  console.log(`API 호출: ${callCount}회 / 한도 ${MAX_CALLS}회`);
  if (backupPath) console.log(`기존 파일은 ${backupPath}으로 백업했습니다.`);
}

// ---------- 우리 아이 혜택 (--child) ----------
const CHILD_NAME_RE = /아동|영유아|영아|유아|어린이|아이|보육|양육|육아|출산|출생|임신|임산부|산모|난임|신생아|기저귀|분유|초등|중학생|고등학생|중고생|중·고|청소년|학생|교복|입학|방과후|늘봄|다자녀|둘째|셋째|한부모|첫만남|부모급여|교육급여|유치원|학교/;
const CHILD_FIELD_RE = /보육|임신|출산/;
const CHILD_TARGET_RE = /아동|영유아|영아|유아|어린이|신생아|출생|출산|임신|임산부|산모|난임|자녀|초등|중학|고등|청소년|학생/;
const CHILD_SKIP_NAME_RE = /종사자|교직원|보육교사|교사|운영비|운영 지원|인건비|환경개선|기능보강|시설 지원|시설비|기관 지원|단체|대학|퇴소|보호종료|자립준비|자립정착|유학|창업|일자리|학점|만학도|효행|노인|어르신|지킴이|전문교육|흡연예방|마감\]/;
const CHILD_MUST = ['아동수당', '부모급여', '첫만남이용권', '보육료', '양육수당', '아이돌봄', '임신', '난임', '산모', '교육급여', '육아휴직'];

function childRegion(agency) {
  const region = inferRegion(agency);
  if (region.region) return region;
  const name = String(agency || '').trim();
  for (const [full, short] of Object.entries(SIDO_ALIASES)) {
    if (name.startsWith(full)) return { region: short, sigungu: null };
  }
  if (/공단|한국사회보장정보원|한국[가-힣]*(원|공사|재단)/.test(name)) return { region: '전국', sigungu: null };
  return region;
}

function childReason(service, conditions) {
  const name = service['서비스명'] || '';
  if (!CHILD_NAME_RE.test(name) && !CHILD_FIELD_RE.test(service['서비스분야'] || '')) return '아이 혜택 아님';
  if (/테스트|시연/.test(name)) return '이름(테스트/시연)';
  if (CHILD_SKIP_NAME_RE.test(name)) return '기관·종사자·성인 대상';
  if (!isIndividual(service)) return '대상(비개인/가구)';
  if (!CHILD_TARGET_RE.test(`${name} ${service['지원대상'] || ''} ${service['선정기준'] || ''}`)) return '아이 혜택 아님';
  const deadline = parseDeadline(service['신청기한']);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  if (deadline && deadline < today) return '기간 만료';
  const age = parseAge(conditions);
  if (age && age.min >= 50) return '기관·종사자·성인 대상';
  return null;
}

function shorten(value, max) {
  const value2 = String(value).replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n');
  return value2.length > max ? `${value2.slice(0, max)}…` : value2;
}

async function childMain() {
  console.log('아이 혜택을 모으고 있어요. 1~3분 걸릴 수 있어요.');
  const services = await fetchAllServices();
  const conditions = await fetchAllConditions();
  const reasons = new Map();
  const seen = new Set();
  const benefits = [];
  for (const service of services) {
    const id = String(service['서비스ID'] || '').trim();
    if (!id || seen.has(id)) continue;
    seen.add(id);
    const conditionsItem = conditions.get(id) || null;
    const reason = childReason(service, conditionsItem);
    if (reason) {
      reasons.set(reason, (reasons.get(reason) || 0) + 1);
      continue;
    }
    const benefit = buildBenefit(service, null, conditionsItem, childRegion(service['소관기관명']));
    const criteria = text(service['선정기준']);
    if (criteria !== '확인 필요' && criteria !== benefit.target) benefit.target = benefit.target === '확인 필요' ? criteria : `${benefit.target}\n${criteria}`;
    benefit.target = shorten(benefit.target, 700);
    benefit.support = shorten(benefit.support, 900);
    benefit.field = service['서비스분야'] || '';
    benefits.push(benefit);
  }
  if (benefits.length < 20) throw new Error(`아이 혜택이 ${benefits.length}개뿐이라 저장하지 않았습니다. 기존 파일은 그대로예요.`);

  const collectedOn = new Date().toLocaleDateString('sv-SE');
  const temporaryPath = `${outPath}.tmp`;
  fs.writeFileSync(temporaryPath, `window.CHILD_COLLECTED_ON = '${collectedOn}';\nwindow.CHILD_BENEFITS = ${JSON.stringify(benefits, null, 1)};\n`, 'utf8');
  fs.renameSync(temporaryPath, outPath);

  console.log(`전체 ${services.length}개 중 아이 혜택 ${benefits.length}개를 ${outPath}에 저장했습니다.`);
  console.log('꼭 있어야 할 혜택:');
  for (const word of CHILD_MUST) {
    const national = benefits.filter((benefit) => benefit.region === '전국' && benefit.name.includes(word));
    const all = benefits.filter((benefit) => benefit.name.includes(word));
    console.log(`- ${word}: ${all.length}개 (전국 ${national.length}개${national.length ? `, ${national.slice(0, 2).map((benefit) => benefit.name).join(' / ')}` : ''})`);
  }
  const noRegion = benefits.filter((benefit) => !benefit.region);
  console.log(`지역을 모르는 혜택: ${noRegion.length}개${noRegion.length ? ` (${[...new Set(noRegion.map((benefit) => benefit.agency))].slice(0, 5).join(', ')})` : ''}`);
  console.log('제외 이유별:');
  for (const [reason, count] of [...reasons.entries()].sort((a, b) => b[1] - a[1])) console.log(`- ${reason}: ${count}`);
  console.log(`파일 크기: ${(fs.statSync(outPath).size / 1024 / 1024).toFixed(1)}MB`);
  console.log(`API 호출: ${callCount}회 / 한도 ${MAX_CALLS}회`);
}

(CHILD_MODE ? childMain() : main()).catch((error) => {
  console.error(`수집 실패: ${redact(error.message)}`);
  process.exit(1);
});
