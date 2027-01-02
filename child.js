// '우리 아이 혜택 찾기' 화면. child-benefits.js 다음에 불러옵니다.
// 자료는 node collect-benefits.js --child 로 모읍니다. 자료가 없으면 버튼이 보이지 않습니다.
(function () {
  'use strict';
  var data = window.CHILD_BENEFITS;
  var regions = window.ModuRegions;
  var startButton = document.getElementById('child-start');
  var hero = document.querySelector('.hero');
  if (!startButton || !hero || !regions || !Array.isArray(data) || !data.length) return;

  // 부모가 직접 신청하는 혜택이 아니거나 대학생·기관용인 것
  var SKIP = /보육시설 지방세|기관 안내|시설운영|시설등지원|기관 운영|전담기관|모니터링|강사매칭|지도인력|인력 양성|인력양성|행정가|학자금대출|근로장학금|후학습자|국가장학금|인문100년|희망사다리|전문기술인재|예술체육비전|글로벌 현장학습|방송통신|농업교육|취업지원|현장실습|비즈쿨|지식재산|기후변화 미래|지자체사업|국립부설학교/;

  // 정부 자료에 빠졌거나 옛날 내용인 혜택을 공식 안내로 바로잡은 것 (2027-01-02 확인)
  var allowanceAge = Math.min(13, 9 + Math.max(0, new Date().getFullYear() - 2026));
  var NEW_BABY = '2027년 1월 1일 이후 태어난 아이는 7월부터 새 제도로 바뀔 예정이에요. 그 전까지는 이 혜택을 먼저 받고, 7월 이후 차액을 받아요.';
  var WHEN_APPLY = '2027년 1월 20일까지 태어난 아이는 출생 후 60일 안에 신청하세요. 그래야 태어난 달부터 받아요.\n1월 21일부터 태어난 아이는 신청서 없이 계좌 확인 동의만 하면 태어난 달부터 받을 예정이에요.';
  var CHECKED = [
    {
      id: 'checked-parent-pay', name: '부모급여', agency: '보건복지부', region: '전국', sigungu: null, income: { unlimited: true },
      summary: '만 2세 미만 아이를 키우는 가정에 매달 지급해요.',
      target: '만 2세 미만(0~23개월) 모든 아동. 소득 기준 없음',
      support: '0세 월 100만 원, 1세 월 50만 원\n어린이집을 이용하면 보육료를 뺀 차액을 지급\n' + NEW_BABY,
      deadline: WHEN_APPLY, method: '복지로 온라인신청||주민센터 방문신청', checkedOn: '2027-01-02',
      officialUrl: 'https://www.bokjiro.go.kr'
    },
    {
      id: 'checked-child-pay', name: '아동수당', agency: '보건복지부', region: '전국', sigungu: null, income: { unlimited: true },
      summary: '아이를 키우는 가정에 매달 지급해요.',
      target: '만 ' + allowanceAge + '세 미만 모든 아동. 소득 기준 없음\n대상 나이가 2027년 10세 미만에서 2030년 13세 미만까지 해마다 한 살씩 늘어나요.',
      support: '아동 1인당 월 10만 원 (사는 곳에 따라 조금 더 받을 수 있어요)\n' + NEW_BABY,
      deadline: WHEN_APPLY, method: '복지로 온라인신청||주민센터 방문신청', checkedOn: '2027-01-02',
      officialUrl: 'https://www.bokjiro.go.kr'
    },
    {
      id: 'checked-welcome', name: '아이맞이지원금 (2027년 7월 시행 예정)', agency: '보건복지부', region: '전국', sigungu: null, income: { unlimited: true }, kidRange: [0, 11], ask: '2027년 1월 1일 이후 태어났는지 확인하세요',
      summary: '첫만남이용권과 부모급여를 합친 새 지원금이에요. 7월부터 줄 예정이에요.',
      target: '2027년 1월 1일 이후 태어난 아이. 2026년까지 태어난 아이는 기존 제도를 그대로 받아요.',
      support: '첫째 1,000만 원, 둘째 1,200만 원, 셋째 이상 1,500만 원 (우대지역은 500만 원 더)\n태어나고 1년 동안 네 번에 나눠 받을 예정\n1~6월에 태어난 아이는 먼저 받은 첫만남이용권·부모급여를 빼고 차액을 받아요.\n아동수당도 7월부터 월 20만~30만 원인 아동기본수당으로 바뀔 예정이에요.',
      deadline: '예산은 정해졌지만 법 개정과 신청 방법은 아직 발표 전이에요.', method: '아직 신청할 수 없어요||보건복지상담센터(129)에 문의', checkedOn: '2027-01-02',
      officialUrl: 'https://www.mohw.go.kr'
    }
  ];
  data = CHECKED.concat(data.filter(function (b) {
    return !(b.region === '전국' && CHECKED.some(function (c) { return c.name === b.name; })) && !SKIP.test(b.name) && !window.ModuFilter.isPastYear(b) && !window.ModuFilter.isCounsel(b);
  }));

  // 나이는 개월 수로 비교합니다. -1은 임신 중, -2는 임신 준비 중.
  var STAGES = [
    { label: '임신 준비 중', from: -2, to: -2 },
    { label: '임신 중', from: -1, to: -1 },
    { label: '돌 전 (0세)', from: 0, to: 11 },
    { label: '1세', from: 12, to: 23 },
    { label: '2~3세', from: 24, to: 47 },
    { label: '4~6세', from: 48, to: 83 },
    { label: '초등학생', from: 84, to: 155 },
    { label: '중학생', from: 156, to: 191 },
    { label: '고등학생', from: 192, to: 227 }
  ];
  // 이름에 이런 말이 있으면, 해당하는 상황을 고른 분에게만 보여 줍니다.
  var SITUATIONS = [
    { label: '아이가 둘 이상이에요', name: /다자녀|다둥이|둘째|셋째|넷째|[2-9]자녀|초 다자녀/ },
    { label: '한부모 가정이에요', name: /한부모|미혼모|미혼부|미혼 한부모|조손/ },
    { label: '맞벌이예요', boost: /돌봄|돌보미|시간제|방과후|늘봄/ },
    { label: '장애가 있는 가족이 있어요', name: /장애|특수교육|발달재활|언어발달/ },
    { label: '다문화 가정이에요', name: /다문화|결혼이민|이주여성|이주배경|외국인|한국어교실|통번역|이중언어/ },
    { label: '기초생활수급·차상위예요', name: /저소득|기초생활|차상위|수급자|수급권자|의료급여|교육급여|취약계층|결식|아동급식|드림스타트|해산급여|자유수강권|교육복지우선|급식카드|디딤씨앗|꿈사다리/ },
    { label: '입양·위탁 가정이에요', name: /입양|위탁|시설아동|복지시설|보호아동|양육시설|그룹홈|공동생활가정|보호대상아동|전문아동보호/ },
    { label: '농어업에 종사해요', name: /농업|어업|농어|농촌/ },
    { label: '북한이탈·보훈 가족이에요', name: /북한이탈|북향민|탈북|보훈|유공자|참전/ },
    { label: '학교 밖이거나 도움이 급해요', name: /학교\s*밖|가정\s*밖|위기|피해|학대|고립|은둔|쉼터|두드림|학업중단|양육비 이행|양육비 선지급|실종|보호출산|입양숙려|청소년\s*산모|청소년\s*부모|청소년\s*한부모|회복지원/ }
  ];
  var MAJOR = ['임신·출산 진료비', '임신출산 진료비', '첫만남이용권', '부모급여', '아동수당', '아이맞이지원금', '영유아보육료', '가정양육수당', '시간제보육', '아이돌봄 서비스', '아이돌봄서비스', '산모·신생아 건강관리', '육아휴직', '늘봄', '교육급여', '난임부부 시술비'];
  var KINDS = [
    { label: '돌봄', test: /돌봄|돌보미|보육|어린이집|시간제|방과후|늘봄/ },
    { label: '건강', test: /건강|의료|검진|접종|진료|난임|산모|치료|약제비|안경|치과|산후|위생|영양/ },
    { label: '교육', test: /교육|학습|입학|교복|학비|장학|유치원|수학여행|학자금|학교|참고서/ },
    { label: '지원금', test: /수당|급여|장려금|축하금|지원금|이용권|바우처|양육비|출산비|육아/ }
  ];

  // 임신 준비 중·임신 중이면, 앞으로 받을 수 있는 혜택도 미리 보여 줍니다.
  var BIRTH = /아이맞이|출산|출생|첫만남|산후|신생아|산모|부모급여|아동수당|영아|아기|탄생|백일|첫돌|육아/;
  var GROWING = /천사지원금|돌맞이|키움수당|성장지원금|성장양육지원금|통장개설축하금|^양육지원금|행복꾸러미|영유아 양육비/;
  var WHEN = { now: '지금', pregnant: '임신하면', born: '태어나면' };
  function isBirthCash(benefit) {
    if (/20\d\d년[^\n]{0,10}까지\s*출생/.test(benefit.target || '')) return false;
    if (GROWING.test(benefit.name)) return true;
    return /출산|출생|양육|육아|산후|아기|탄생/.test(benefit.name) &&
      !/건강관리|검사|접종|교육|대출|용품|교통|요금|급여|휴가|휴직|장례|보험|첫만남|돌봄|이용료|영양|다태아|쌍둥이|농가|영농|대여|인프라|무료|상담|프로그램/.test(benefit.name) &&
      !/취약계층|수급자|장애인|저소득|한부모/.test(String(benefit.target || '').slice(0, 90)) &&
      (/장려/.test(benefit.name) || /\d[\d,.]*\s*(만\s*원|천\s*원|원)/.test(benefit.support || ''));
  }

  var $ = function (id) { return document.getElementById(id); };
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; });
  }

  // ---------- 아이 나이 읽기 ----------
  function agesFrom(text) {
    var ranges = [];
    var m;
    var add = function (from, to) { if (from <= to) ranges.push([from, Math.min(to, 227)]); };
    var re = /(\d{1,3})\s*(?:개월)?\s*[~∼～-]\s*(\d{1,3})\s*개월\s*(미만)?/g;
    while ((m = re.exec(text))) add(+m[1], +m[2] - (m[3] ? 1 : 0));
    var rest = text.replace(re, ' ');
    re = /(?:만\s*)?(\d{1,2})\s*세?\s*(?:이상)?\s*[~∼～-]\s*(?:만\s*)?(\d{1,2})\s*세\s*(미만)?/g;
    while ((m = re.exec(rest))) if (+m[2] <= 19) add(+m[1] * 12, +m[2] * 12 + (m[3] ? -1 : 11));
    rest = rest.replace(re, ' ');
    re = /(\d{1,3})\s*개월\s*(미만|이하|까지|이내)/g;
    while ((m = re.exec(rest))) if (/영아|아동|아기|유아|자녀|생후/.test(rest.slice(Math.max(0, m.index - 25), m.index + 25))) add(0, +m[1] - (m[2] === '미만' ? 1 : 0));
    re = /(\d{1,2})\s*세\s*(미만|이하|까지)/g;
    while ((m = re.exec(rest))) if (+m[1] <= 19) add(0, +m[1] * 12 + (m[2] === '미만' ? -1 : 11));
    return ranges;
  }
  function wordsFrom(text) {
    var ranges = [];
    var add = function (pattern, from, to) { if (pattern.test(text)) ranges.push([from, to]); };
    add(/난임/, -2, -2);
    add(/임신|임산부|산전|예비맘/, -1, -1);
    add(/임산부|산모|산후|신생아|출산|출생|첫만남|첫돌/, 0, 11);
    add(/부모급여/, 0, 23);
    add(/육아휴직/, 0, 107);
    add(/영유아|어린이집|보육료/, 0, 83);
    add(/영아(?!유)/, 0, 35);
    add(/유치원|(^|[^영])유아(?!휴)/, 36, 83);
    add(/초등|초·중|초중고|학교급식/, 84, 155);
    add(/중학|중·고|중고생|초중고|초·중·고/, 156, 191);
    add(/고등|고교|중·고|중고생|초중고|초·중·고/, 192, 227);
    if (/교복/.test(text) && !/초등|중학|고등|중·고/.test(text)) ranges.push([156, 227]);
    add(/청소년/, 108, 227);
    return ranges;
  }
  function childAges(benefit) {
    if (benefit.kidRange) return { ranges: [benefit.kidRange], sure: true };
    var major = MAJOR.some(function (word) { return benefit.name.indexOf(word) !== -1; });
    var byName = wordsFrom(benefit.name);
    var exact = agesFrom(benefit.name + ' ' + benefit.target);
    if (/난임/.test(benefit.name)) return { ranges: [[-2, -2]], sure: true };
    // 출산·임신 혜택의 '만 19세' 같은 숫자는 부모 나이일 때가 많아 이름을 먼저 믿습니다.
    if (/임신|임산부|출산|출생|산모|산후|신생아|첫만남/.test(benefit.name)) return { ranges: byName, sure: true };
    if (/가정양육수당/.test(benefit.name)) return { ranges: [[24, 85]], sure: true };
    if (/보육료|영유아/.test(benefit.name)) return { ranges: byName, sure: true };
    if (exact.length && (major || /아동|자녀|영유아|유아|영아|어린이|청소년|학생/.test(benefit.name + benefit.target))) return { ranges: exact, sure: true };
    if (byName.length) return { ranges: byName, sure: true };
    if (benefit.age && benefit.age.max < 19) return { ranges: [[benefit.age.min * 12, benefit.age.max * 12 + 11]], sure: true };
    var byTarget = wordsFrom(benefit.target);
    if (byTarget.length) return { ranges: byTarget, sure: true };
    return { ranges: [[0, 227]], sure: false };
  }

  var items = data.map(function (benefit, index) {
    var ages = childAges(benefit);
    var major = -1;
    MAJOR.some(function (word, i) { if (benefit.name.indexOf(word) === -1) return false; major = i; return true; });
    var kind = KINDS.filter(function (k) { return k.test.test(benefit.name); })[0] ||
      KINDS.filter(function (k) { return k.test.test(benefit.summary || ''); })[0];
    return { id: index, benefit: benefit, ranges: ages.ranges, sure: ages.sure, major: major, kind: kind ? kind.label : '생활' };
  });

  // ---------- 화면 ----------
  var css = document.createElement('style');
  css.textContent =
    '#child-screen{padding:0 0 60px}' +
    '#child-screen .kid-card{max-width:720px;margin:40px auto 0;padding:28px 40px 40px;border-radius:24px;background:#fff;box-shadow:0 12px 32px rgba(15,23,42,.07)}' +
    '#child-screen .kid-bar{height:8px;border-radius:999px;background:#e4e8ed;overflow:hidden}' +
    '#child-screen .kid-bar i{display:block;height:100%;border-radius:999px;background:#1f59f0;transition:width .2s}' +
    '#child-screen .kid-top{display:flex;justify-content:space-between;align-items:center;padding:16px 0 10px;font-weight:700}' +
    '#child-screen .kid-top span{font-size:.95rem}' +
    '#child-screen .kid-back{min-height:44px;padding:0 4px;border:0;background:none;color:#6b7684;font:inherit;font-weight:700;cursor:pointer}' +
    '#child-screen .ask-row .quiz-mascot{position:static;flex:0 0 auto;width:132px;max-width:132px;height:auto;margin:0}' +
    '#child-screen .ask-bubble h2{position:relative;margin:0;color:#191f28;font-size:1.6rem;line-height:1.35;word-break:keep-all}' +
    '#child-screen .ask-bubble p{position:relative;margin:6px 0 0;color:#4b5a6e;font-size:1.05rem;line-height:1.5;word-break:keep-all}' +
    '#child-screen .kid-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}' +
    '#child-screen .kid-options label{display:flex;align-items:center;gap:12px;min-height:56px;padding:12px 16px;border:1px solid #d7dde6;border-radius:12px;background:#fff;line-height:1.4;cursor:pointer;word-break:keep-all}' +
    '#child-screen .kid-options label:has(input:checked){border-color:#1f59f0;background:#eaf1ff}' +
    '#child-screen .kid-options input{width:22px;min-height:22px;height:22px;flex:0 0 auto;accent-color:#1f59f0}' +
    '#child-screen .kid-select{display:grid;gap:14px}' +
    '#child-screen .kid-select label{font-weight:700}' +
    '#child-screen .kid-select select{margin-top:6px;min-height:56px}' +
    '#child-screen .kid-next{position:sticky;bottom:0;margin-top:18px;padding:10px 0;background:#fff}' +
    '#child-screen .kid-next .primary{width:100%;min-height:56px}' +
    '#child-screen .kid-result{max-width:860px;margin:0 auto;padding-top:32px}' +
    '#child-screen .kid-head{display:flex;align-items:center;justify-content:space-between;gap:16px}' +
    '#child-screen .kid-head h2{margin:6px 0;color:#191f28;font-size:1.9rem;line-height:1.35;word-break:keep-all}' +
    '#child-screen .kid-head .eyebrow{margin:0;color:#1f59f0;font-weight:700}' +
    '#child-screen .kid-head img{width:104px;flex:0 0 auto}' +
    '#child-screen .kid-chips{display:flex;flex-wrap:wrap;gap:8px;margin:14px 0 0}' +
    '#child-screen .kid-chips span{padding:6px 12px;border-radius:999px;background:#fff;border:1px solid #e4e8ed;font-size:.9rem;font-weight:700}' +
    '#child-screen h3.kid-title{margin:36px 0 14px;color:#191f28;font-size:1.4rem}' +
    '#child-screen .kid-title.line{margin-top:44px;padding-top:36px;border-top:1px solid #dfe5ee}' +
    '#child-screen .kid-tools{display:grid;gap:16px;margin-bottom:14px;padding:20px 22px;border:1px solid #e4e8ed;border-radius:18px;background:#fff}' +
    '#child-screen .kid-tools b{display:block;margin-bottom:8px}' +
    '#child-screen .kid-filter{display:flex;flex-wrap:wrap;gap:8px}' +
    '#child-screen .kid-filter button{min-height:42px;padding:0 14px;border:1px solid #d7dde6;border-radius:999px;background:#fff;color:#374151;font:inherit;font-size:.95rem;cursor:pointer}' +
    '#child-screen .kid-filter button[aria-pressed=true]{border-color:#1f59f0;background:#1f59f0;color:#fff}' +
    '#child-screen .kid-list{display:grid;gap:12px}' +
    '#child-screen details{border:1px solid #e4e8ed;border-radius:18px;background:#fff;box-shadow:0 4px 14px rgba(15,23,42,.04)}' +
    '#child-screen .kid-top-list details{border-color:#c9dafd;background:#f5f8ff}' +
    '#child-screen summary{display:block;position:relative;padding:20px 52px 20px 22px;cursor:pointer;list-style:none}' +
    '#child-screen summary::-webkit-details-marker{display:none}' +
    '#child-screen summary::after{content:"";position:absolute;right:26px;top:50%;width:9px;height:9px;border:solid #8a96a6;border-width:0 2px 2px 0;transform:translateY(-70%) rotate(45deg)}' +
    '#child-screen details[open] summary::after{transform:translateY(-30%) rotate(225deg)}' +
    '#child-screen .kid-name{display:block;color:#191f28;font-size:1.15rem;font-weight:800;line-height:1.4;word-break:keep-all}' +
    '#child-screen .kid-sum{display:-webkit-box;margin-top:4px;overflow:hidden;color:#4b5563;font-size:.98rem;line-height:1.5;-webkit-box-orient:vertical;-webkit-line-clamp:2}' +
    '#child-screen .kid-foot{display:flex;flex-wrap:wrap;align-items:center;gap:6px 8px;margin-top:12px;color:#6b7684;font-size:.88rem}' +
    '#child-screen .kid-tag{padding:3px 10px;border-radius:999px;background:#eef2f7;color:#374151;font-weight:700}' +
    '#child-screen .kid-tag.when{background:#e4edff;color:#1746b8}' +
    '#child-screen .kid-lead{margin:-6px 0 14px;color:#4b5a6e;line-height:1.6;word-break:keep-all}' +
    '#child-screen .kid-tag.open{background:#e3f5e9;color:#14532d}' +
    '#child-screen .kid-tag.check{background:#fff4d6;color:#7a4b00}' +
    '#child-screen .kid-body{padding:0 22px 22px;color:#191f28;line-height:1.6}' +
    '#child-screen .kid-body>dl dt{margin-top:14px;color:#6b7684;font-weight:700}' +
    '#child-screen .kid-body>dl dd{margin:2px 0 0;white-space:pre-line;overflow-wrap:anywhere}' +
    '#child-screen .kid-body .official{width:100%;min-height:52px;margin-top:18px}' +
    '#child-screen .kid-hidden{margin:14px 0 0;color:#6b7684}' +
    '#child-screen .kid-note{margin:30px 0 0;color:#6b7684;font-size:.92rem;line-height:1.6}' +
    '#child-screen .kid-empty{padding:26px;border:1px dashed #cfd7e2;border-radius:18px;background:#fff;text-align:center}' +
    '#child-screen .kid-plan{margin:24px 0 0;border-color:#c9dafd}#child-screen .kid-plan h4{margin:22px 0 10px;color:#1f59f0;font-size:1.1rem}#child-screen .kid-plan ol{display:grid;gap:10px;margin:0;padding:0;list-style:none}' +
    '#child-screen .kid-plan li{padding:16px;border:1px solid #e4e8ed;border-radius:14px;background:#fff;word-break:keep-all}#child-screen .kid-plan li p{margin:6px 0 0;color:#374151}#child-screen .kid-plan li.is-done>b{color:#6b7684;text-decoration:line-through}' +
    '#child-screen .kid-when span{color:#56616f;font-weight:700}#child-screen .kid-when strong{display:block;color:#1f59f0;font-size:1.08rem}' +
    '#child-screen .kid-step-foot{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;margin-top:8px}#child-screen .kid-step-foot label{display:flex;align-items:center;gap:10px;min-height:44px;font-weight:700;cursor:pointer}#child-screen .kid-step-foot input{width:22px;height:22px;min-height:22px;accent-color:#1f59f0}#child-screen .kid-step-foot a{display:inline-flex;align-items:center;min-height:44px;color:#1f59f0;font-weight:700}' +
    '#child-screen .kid-due{display:block;font-weight:700}#child-screen .kid-due input{display:block;width:100%;max-width:320px;min-height:52px;margin-top:6px;padding:10px 14px;border:1px solid #d7dde6;border-radius:12px;background:#fff;color:#191f28;font:inherit}#child-screen .kid-due-note{margin:6px 0 0;color:#56616f;font-size:.92rem}' +
    '@media(max-width:760px){#child-screen .kid-card{margin-top:16px;padding:20px 18px 24px;border-radius:20px}#child-screen .ask-row .quiz-mascot{width:84px;max-width:84px}#child-screen .ask-bubble h2{font-size:1.25rem}#child-screen .ask-bubble p{font-size:.95rem}#child-screen .kid-options{gap:8px}#child-screen .kid-options label{padding:10px 12px;gap:9px;font-size:.95rem}#child-screen .kid-head h2{font-size:1.45rem}#child-screen .kid-head img{width:78px}#child-screen .kid-result{padding-top:20px}#child-screen summary{padding:18px 44px 18px 16px}#child-screen .kid-tools{padding:18px 16px}}';
  document.head.appendChild(css);

  var screen = document.createElement('section');
  screen.id = 'child-screen';
  screen.hidden = true;
  (document.querySelector('main') || document.body).appendChild(screen);
  startButton.hidden = false;

  var answers = {};
  var step = 0;
  var view = {};
  var LAST = 3;

  function remember(method) {
    try { history[method]({ screen: 'child', childStep: step, childAnswers: Object.assign({}, answers) }, ''); } catch (e) { /* 기록을 못 쓰는 브라우저 */ }
  }
  function open() {
    hero.hidden = true;
    ['quiz-screen', 'result-screen', 'edit-screen', 'retirement-screen'].forEach(function (id) { if ($(id)) $(id).hidden = true; });
    screen.hidden = false;
    if (step >= LAST) showResult(); else showQuestion();
    window.scrollTo(0, 0);
  }
  window.ModuChild = {
    restore: function (entry) {
      answers = Object.assign({}, entry.childAnswers || {});
      step = Number(entry.childStep) || 0;
      open();
    },
    hide: function () { screen.hidden = true; },
    answers: function () { return screen.hidden ? null : { sido: answers.sido, sigungu: answers.sigungu, custom: answers.situations || [], children: answers.stages || [] }; }
  };

  function optionList(list, chosen) {
    return '<div class="kid-options">' + list.map(function (label) {
      return '<label><input type="checkbox" value="' + esc(label) + '"' + (chosen.indexOf(label) !== -1 ? ' checked' : '') + '>' + esc(label) + '</label>';
    }).join('') + '</div>';
  }
  function selectHtml(id, label, list, value) {
    return '<label>' + label + '<select id="' + id + '"><option value="">선택해 주세요</option>' + list.map(function (name) {
      return '<option' + (name === value ? ' selected' : '') + '>' + esc(name) + '</option>';
    }).join('') + '</select></label>';
  }
  function showQuestion() {
    var q = [
      { title: '우리 아이는 몇 살이에요?', desc: '아이가 여럿이면 모두 골라 주세요. 이름이나 생년월일은 묻지 않아요.' },
      { title: '어디에 사세요?', desc: '사는 곳마다 받을 수 있는 혜택이 달라요.' },
      { title: '해당하는 게 있나요?', desc: '있으면 모두 골라 주세요. 없으면 그냥 넘어가도 돼요.' }
    ][step];
    var body = step === 0 ? optionList(STAGES.map(function (s) { return s.label; }), answers.stages || [])
      : step === 1 ? '<div class="kid-select">' + selectHtml('kid-sido', '시/도', regions.sidos, answers.sido) + selectHtml('kid-sigungu', '시/군/구', regions.sigungu[answers.sido] || [], answers.sigungu) + '</div>'
        : optionList(SITUATIONS.map(function (s) { return s.label; }), answers.situations || []);
    screen.innerHTML = '<div class="kid-card">' +
      '<div class="kid-bar" aria-hidden="true"><i style="width:' + Math.round((step + 1) / LAST * 100) + '%"></i></div>' +
      '<div class="kid-top"><button type="button" class="kid-back">← ' + (step ? '이전' : '처음으로') + '</button><span>우리 아이 편 · 질문 ' + (step + 1) + ' / ' + LAST + '</span></div>' +
      '<div class="ask-row"><div class="quiz-mascot" aria-hidden="true"><div class="hyetaek"><img src="images/mascot.webp" alt=""></div></div>' +
      '<div class="ask-bubble"><h2>' + q.title + '</h2><p>' + q.desc + '</p></div></div>' +
      '<div class="kid-form">' + body + '</div><p class="error" id="kid-error" role="alert" hidden></p>' +
      '<div class="kid-next"><button type="button" class="primary" id="kid-next">' + (step === LAST - 1 ? '혜택 보기' : '다음') + '</button></div></div>';
  }
  function next() {
    var checked = Array.prototype.map.call(screen.querySelectorAll('.kid-options input:checked'), function (el) { return el.value; });
    var message = '';
    if (step === 0) { answers.stages = checked; if (!checked.length) message = '아이 나이를 하나 이상 골라 주세요.'; }
    if (step === 1) {
      answers.sido = $('kid-sido').value;
      answers.sigungu = $('kid-sigungu').value;
      if (!answers.sido || !answers.sigungu) message = '시/도와 시/군/구를 모두 골라 주세요.';
    }
    if (step === 2) answers.situations = checked;
    if (message) { $('kid-error').textContent = message; $('kid-error').hidden = false; return; }
    remember('replaceState');
    step += 1;
    open();
    remember('pushState');
  }

  // ---------- 고르기 ----------
  // 중앙부처나 전국 기관이 아닌데 '전국'으로 적힌 것, 지역이 비어 있는 것은 이름으로 짐작만 하고 '확인 필요'로 보여 줍니다.
  function guessed(benefit) {
    return !benefit.region || benefit.regionInferred || (benefit.region === '전국' && /공단|공사|재단/.test(benefit.agency || '') && !window.ModuAgency.isNational(benefit.agency));
  }
  function regionKind(benefit) {
    if (guessed(benefit)) {
      var guess = regions.infer(benefit);
      if (!guess.known) return 'maybe';
      if (guess.region !== '전국' && (guess.region !== answers.sido || (guess.sigungu && guess.sigungu !== answers.sigungu))) return 'faraway';
      return 'maybe';
    }
    if (benefit.region === '전국') return 'national';
    if (benefit.region !== answers.sido) return 'other';
    if (!benefit.sigungu) return 'sido';
    return benefit.sigungu === answers.sigungu ? 'local' : 'other';
  }
  function matchAll() {
    var stages = STAGES.filter(function (s) { return answers.stages.indexOf(s.label) !== -1; });
    var chosen = SITUATIONS.filter(function (s) { return (answers.situations || []).indexOf(s.label) !== -1; });
    var preparing = answers.stages.indexOf('임신 준비 중') !== -1;
    var expecting = answers.stages.indexOf('임신 중') !== -1;
    var hiddenCount = 0;
    var list = [];
    items.forEach(function (item) {
      var where = regionKind(item.benefit);
      if (where === 'other' || where === 'faraway') return;
      var fits = function (s) { return item.ranges.some(function (r) { return Math.min(r[1], s.to) - Math.max(r[0], s.from) >= (s.from < 0 ? 0 : 3); }); };
      var ageOk = item.sure ? stages.some(fits) : stages.some(function (s) { return s.from >= 0; });
      var when = ageOk ? 'now' : '';
      if (!when && item.sure && preparing && fits(STAGES[1])) when = 'pregnant';
      if (!when && item.sure && (preparing || expecting) && fits(STAGES[2]) && BIRTH.test(item.benefit.name)) when = 'born';
      if (!when && (preparing || expecting) && where !== 'national' && where !== 'maybe' && GROWING.test(item.benefit.name)) when = 'born';
      if (!when || (when !== 'now' && /군\s*지역/.test(item.benefit.name) && !/군$/.test(answers.sigungu))) return;
      var needs = SITUATIONS.filter(function (s) { return s.name && s.name.test(item.benefit.name.replace(/출산\s*[·ㆍ,]?\s*입양/g, '출산').replace(/^(출산장려금 및) 셋째.*/, '$1')); });
      if (needs.some(function (s) { return chosen.indexOf(s) === -1; })) { hiddenCount += 1; return; }
      var pregnant = answers.stages.indexOf('임신 중') !== -1;
      var major = item.major >= 0 && where === 'national' && (pregnant || when !== 'now' || !/진료비/.test(item.benefit.name));
      var score = (major ? 1000 - item.major * 10 : 0) + { local: 300, sido: 200, national: 100, maybe: -200 }[where] + (item.sure ? 50 : 0) + (needs.length ? 400 : 0) + (item.benefit.id === 'checked-parent-pay' ? 30 : 0) +
        (chosen.some(function (s) { return s.boost && s.boost.test(item.benefit.name); }) ? 15 : 0);
      score -= { now: 0, pregnant: 5000, born: 10000 }[when];
      list.push({ item: item, where: where, when: when, score: score, cash: where !== 'national' && where !== 'maybe' && isBirthCash(item.benefit) });
    });
    list.sort(function (a, b) { return b.score - a.score; });
    return { list: list, hidden: hiddenCount };
  }

  function clean(line) { return line.replace(/^[\s\-–○●◦•·ㆍ□■▶*※❍]+/, '').trim(); }
  function shortSupport(benefit) {
    var lines = String(benefit.support || '').split(/\n/).map(clean).filter(Boolean);
    return lines.filter(function (l) { return /\d[\d,.]*\s*(만\s*원|천\s*원|원|%)/.test(l) && !/예산/.test(l); })[0] ||
      (benefit.summary && benefit.summary !== '확인 필요' ? benefit.summary : lines[0]) || '지원 내용은 공식 사이트에서 확인하세요';
  }
  function deadlineTag(benefit) {
    var text = clean(String(benefit.deadline || '')).replace(/\s+/g, ' ');
    if (/법 개정|발표 전/.test(text)) return '<span class="kid-tag check">아직 신청 전이에요</span>';
    if (/60일 안에/.test(text)) return '<span class="kid-tag check">출생 후 60일 안에 신청하세요</span>';
    var when = window.ModuSchedule.read(benefit);
    if (when.state === 'open' && when.days !== null && when.days <= 365) return '<span class="kid-tag check">' + window.ModuSchedule.dateText(when.end) + '까지 · ' + (when.days ? 'D-' + when.days : '오늘 마감') + '</span>';
    if (when.state === 'upcoming') return '<span class="kid-tag check">' + window.ModuSchedule.dateText(when.start) + '부터 신청</span>';
    if (when.state === 'open' && when.always) return '<span class="kid-tag open">상시 신청</span>';
    if (!text || text === '확인 필요' || text.length > 26) return '<span class="kid-tag check">신청 기간 확인 필요</span>';
    return '<span class="kid-tag check">' + esc(text) + '</span>';
  }
  // 대상 글에서 이 말들을 지우고도 글자가 많이 남으면, 우리가 모르는 조건이 더 있다고 봅니다.
  var KNOWN = /\d+|개월|미만|이하|이상|까지|부터|이후|영유아|유아|영아|신생아|아동|어린이|자녀|아이|학생|초등|중학|고등|청소년|임산부|임신부|임신|산모|출산|출생|부모|보호자|가정|가구|모든|소득|재산|기준|없음|무관|상관|제한|지원|대상|해당|신청|확인된|또는|으로|에게|하는|있는|태어난|키우는|생후|연령|만|세|명|의|은|는|이|가|을|를|및|등|중|인|과|와|도/g;
  // 카드를 펼쳤을 때 보여 줄 '신청 자격 분석'. 판단은 어른용과 같은 규칙(match.js)을 씁니다.
  function judge(entry) {
    var b = entry.item.benefit;
    var place = answers.sido + (answers.sigungu !== answers.sido ? ' ' + answers.sigungu : '');
    var stage = answers.stages.join(', ');
    var age = !entry.item.sure ? ['확인 필요', '자료에 아이 나이가 안 적혀 있어요'] :
      entry.when === 'pregnant' ? ['확인 필요', '임신을 확인한 뒤 신청할 수 있어요'] :
        entry.when === 'born' ? ['확인 필요', '아이가 태어난 뒤 신청할 수 있어요'] : ['맞음', '고른 시기(' + stage + ')에 해당하는 혜택이에요'];
    if (entry.when === 'born' && answers.stages.indexOf('임신 중') !== -1 && /산모.{0,4}신생아\s*건강관리/.test(b.name)) age[1] = '출산 예정일 40일 전부터 신청할 수 있어요';
    var income = window.ModuMatch.judgeIncome(b, '');
    var parts = window.ModuMatch.splitTarget(b.target);
    var need = parts.need.join(' ');
    var asks = [];
    var oks = [];
    SITUATIONS.forEach(function (s) {
      if (!s.name) return;
      var picked = (answers.situations || []).indexOf(s.label) !== -1;
      if (picked && s.name.test(b.name + ' ' + need)) oks.push(s.label);
      else if (!picked && s.name.test(need)) asks.push("원문에 '" + need.match(s.name)[0] + "' 이야기가 있어요. 꼭 맞아야 하는 조건인지 확인하세요");
    });
    var stay = need.match(/\d+\s*(?:개월|년|일)\s*(?:이상|전부터)[^\n.]{0,14}(?:거주|주민등록|주소)|(?:거주|주민등록|주소)[^\n.]{0,22}\d+\s*(?:개월|년|일)\s*(?:이상|전부터)/);
    if (stay) asks.push('얼마나 살았는지 확인하세요: ' + stay[0].replace(/\s+/g, ' '));
    if (/(?:어린이집|유치원)[^\n]{0,12}(?:이용|재원|다니는)/.test(need)) asks.push('어린이집이나 유치원을 다니는지 확인하세요');
    if (/고용보험|피보험|육아휴직|근로자/.test(b.name + need)) asks.push('고용보험에 들어 있는 직장인인지 확인하세요');
    if (window.ModuMatch.isBlank(need)) asks.push('원문에 대상이 자세히 안 적혀 있어요');
    else if (b.ask) asks.push(b.ask);
    else if (!asks.length && need.replace(KNOWN, '').replace(/[^가-힣A-Za-z]/g, '').length > 6) asks.push('원문에 적힌 다른 대상 조건을 읽어 보세요');
    var checks = [
      { label: '시기·나이', result: age[0], why: age[1] },
      entry.where === 'maybe' ? { label: '사는 곳', result: '확인 필요', why: b.agency + '의 혜택이에요. 사는 곳 조건을 확인하세요' } : { label: '사는 곳', result: '맞음', why: entry.where === 'national' ? '전국 어디서나 신청할 수 있어요' : (entry.where === 'sido' ? answers.sido : place) + ' 혜택이에요' },
      { label: '소득', result: income.result, why: income.why }
    ];
    if (asks.length || !oks.length) checks.push({ label: '대상', result: asks.length ? '확인 필요' : '맞음', why: asks.length ? '' : '따로 적힌 조건을 찾지 못했어요' });
    return { benefit: b, checks: checks, target: { asks: asks, oks: oks, except: parts.except }, allMatch: checks.every(function (c) { return c.result === '맞음'; }), collectedOn: window.CHILD_COLLECTED_ON, hideRaw: true };
  }
  function whyText(entry) {
    var where = entry.where === 'maybe' ? entry.item.benefit.agency + '의' : entry.where === 'national' ? '전국 어디서나 받을 수 있는' : (entry.where === 'sido' ? answers.sido : answers.sigungu) + '에서 주는';
    return where + ' 혜택이고, ' + (entry.when === 'pregnant' ? '임신하면 바로 챙길 수 있어요.' : entry.when === 'born' ? '아이가 태어나면 챙길 수 있어요.' : entry.item.sure ? '고른 아이 나이에 해당해요.' : '아이 나이는 확인이 필요해요.');
  }
  function cardHtml(entry) {
    var b = entry.item.benefit;
    var result = judge(entry);
    var when = window.ModuSchedule.read(b);
    var myKey = window.ModuMy.know(String(b.id || b.name), { name: b.name, agency: b.agency, url: b.officialUrl || '', end: when.state === 'open' ? window.ModuSchedule.iso(when.end) : '', from: 'child' });
    return '<details><summary><span class="kid-name">' + esc(b.name) + '</span><span class="kid-sum">' + esc(shortSupport(b)) + '</span>' +
      '<span class="kid-foot">' + (entry.when === 'now' ? '' : '<span class="kid-tag when">' + (entry.when === 'born' && entry.item.sure && entry.item.ranges.every(function (r) { return r[0] >= 12; }) ? '돌 지나면' : WHEN[entry.when]) + '</span>') + deadlineTag(b) + (b.checkedOn === '확인 필요' || !b.checkedOn ? '' : '<span class="kid-tag open">금액·나이 확인함</span>') + (entry.item.sure ? '' : '<span class="kid-tag check">아이 나이 확인 필요</span>') +
      '<span class="kid-tag">' + entry.item.kind + '</span>' + window.ModuMy.chipHtml(myKey) + '<span>' + esc(b.agency) + '</span></span></summary>' +
      '<div class="kid-body"><dl><dt>무엇을 받나요</dt><dd>' + esc(b.support) + '</dd><dt>누가 받나요</dt><dd>' + esc(b.target) + '</dd><dt>언제 신청하나요</dt><dd>' + esc(b.deadline) + '</dd><dt>어떻게 신청하나요</dt><dd>' + esc(String(b.method || '').split('||').join(', ')) + '</dd></dl>' +
      window.ModuPrepare.analysisHtml(result) + window.ModuPrepare.checklistHtml(b, String(b.id || b.name), result) + '<dl class="an-facts">' + window.ModuPrepare.factsHtml(result, [['추천 이유', whyText(entry)]]) + '</dl>' +
      (/^https?:\/\//.test(b.officialUrl || '') ? '<a class="official" href="' + esc(b.officialUrl) + '" target="_blank" rel="noopener">공식 사이트에서 확인하기</a>' : '') + window.ModuMy.controlHtml(myKey) + '</div></details>';
  }
  function filterButtons(name, list, current) {
    return '<div class="kid-filter" data-filter="' + name + '">' + list.map(function (o) {
      return '<button type="button" data-value="' + esc(o[0]) + '" aria-pressed="' + (o[0] === current) + '">' + esc(o[1]) + ' ' + o[2] + '</button>';
    }).join('') + '</div>';
  }
  // '임신하면', '아이가 태어나면' 묶음
  function laterHtml(list) {
    var pick = function (key) { return list.filter(function (e) { return e.when === key; }); };
    var section = function (title, lead, entries) {
      return entries.length ? '<h3 class="kid-title line">' + title + '</h3><p class="kid-lead">' + lead + '</p><div class="kid-list">' + entries.map(cardHtml).join('') + '</div>' : '';
    };
    var pregnant = pick('pregnant');
    var born = pick('born');
    if (!pregnant.length && !born.length) return '';
    var cash = born.filter(function (e) { return e.cash; }).sort(function (a, b) { return b.score - a.score; }).slice(0, 3);
    var basic = born.filter(function (e) { return e.where === 'national' && /^(첫만남이용권|부모급여|아동수당|아이맞이지원금)/.test(e.item.benefit.name); });
    var place = answers.sido + (answers.sigungu !== answers.sido ? ' ' + answers.sigungu : '');
    return section('임신하면 받을 수 있어요', '임신을 확인한 뒤 신청하는 혜택이에요.', pregnant.slice(0, 4)) +
      section('아이가 태어나면 받을 수 있어요', cash.length ? esc(place) + '에서 주는 돈과 전국 공통 혜택이에요. 몇째 아이인지, 얼마나 살았는지에 따라 금액이 달라질 수 있어요.'
        : '전국 공통 혜택이에요. ' + esc(place) + '에서 따로 주는 출산지원금은 우리 자료에서 못 찾았어요. 빠졌을 수도 있으니 주민센터에 꼭 물어보세요.', cash.concat(basic));
  }
  // ---------- 임신·출산 순서표 ----------
  var BIRTH_KEY = 'modu-birth-done';
  var dueDate = '';
  var BIRTH_STEPS = [
    { title: '임신을 확인하면', items: [
      { id: 'voucher', name: '임신·출산 진료비 신청하기', text: '임신 1회에 100만 원, 쌍둥이 이상은 태아 한 명당 100만 원이에요. 국민행복카드로 받아요.', when: '확인하면 바로', url: 'https://www.gov.kr', site: '정부24' },
      { id: 'onestop', name: '맘편한임신으로 한 번에 신청하기', text: '엽산·철분제, 산모 건강관리 같은 지원을 한 번에 신청해요. 보건소나 주민센터에서도 돼요.', when: '확인하면 바로', url: 'https://www.gov.kr', site: '정부24' }
    ] },
    { title: '임신 중에', items: [
      { id: 'leave', name: '회사와 휴가 일정 정하기', text: '출산전후휴가는 90일(쌍둥이 이상 120일)이고, 출산 뒤에 45일(쌍둥이 이상 60일)은 남겨야 해요.', when: '출산 전', url: 'https://www.work24.go.kr', site: '고용24' },
      { id: 'partner', name: '배우자 출산전후휴가 20일 정하기', text: '직장에 다니는 배우자가 쓸 수 있어요. 유급이고 나눠 쓸 수 있어요.', when: '예정일 50일 전부터 출산 후 120일까지', from: -50, to: 120, url: 'https://www.work24.go.kr', site: '고용24' },
      { id: 'helper', name: '산모·신생아 건강관리 신청하기', text: '건강관리사가 집으로 와서 산모와 아기를 돌봐 줘요. 소득 기준이 있지만 지역마다 더 넓게 지원하기도 해요.', when: '예정일 40일 전부터 출산 후 60일까지', from: -40, to: 60, url: 'https://www.bokjiro.go.kr', site: '복지로' }
    ] },
    { title: '아이가 태어나면', items: [
      { id: 'register', name: '출생신고 하기', text: '주민센터에 가거나 온라인으로 신고해요.', when: '태어나고 1개월 안에', month: 1, url: 'https://www.gov.kr', site: '정부24' },
      { id: 'birth-onestop', name: '행복출산으로 한 번에 신청하기', text: '첫만남이용권, 부모급여, 아동수당, 지역 출산지원금을 출생신고할 때 같이 신청해요. 2027년 1월 21일부터 태어난 아이는 아동수당·부모급여·첫만남이용권 신청이 간단해질 예정이에요.', when: '태어난 날을 포함해 60일 안에', to: 59, url: 'https://www.gov.kr', site: '정부24' },
      { id: 'leave-pay', name: '출산전후휴가·육아휴직 급여 신청하기', text: '고용보험에 들어 있는 직장인이 받아요. 회사가 확인서를 먼저 내야 해요.', when: '휴가를 시작하고 1개월 뒤부터, 끝난 뒤 12개월 안에', url: 'https://www.work24.go.kr', site: '고용24' }
    ] }
  ];
  function loadBirth() { try { return JSON.parse(localStorage.getItem(BIRTH_KEY)) || {}; } catch (e) { return {}; } }
  function dayText(base, add, month) {
    var d = month ? new Date(base.getFullYear(), base.getMonth() + month, base.getDate()) : new Date(base.getFullYear(), base.getMonth(), base.getDate() + add);
    if (month && d.getDate() !== base.getDate()) d = new Date(base.getFullYear(), base.getMonth() + month + 1, 0);
    return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일';
  }
  function birthListHtml() {
    var done = loadBirth();
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dueDate);
    var base = m ? new Date(+m[1], +m[2] - 1, +m[3]) : null;
    var number = 0;
    return BIRTH_STEPS.map(function (group) {
      return '<h4>' + group.title + '</h4><ol>' + group.items.map(function (i) {
        number += 1;
        var date = !base ? '' : i.month ? dayText(base, 0, i.month) + '까지' : i.from !== undefined ? dayText(base, i.from) + ' ~ ' + dayText(base, i.to) : i.to !== undefined ? dayText(base, i.to) + '까지' : '';
        return '<li class="' + (done[i.id] ? 'is-done' : '') + '"><b>' + number + '. ' + i.name + '</b><p>' + i.text + '</p><p class="kid-when"><span>기한</span> ' + i.when + (date ? '<strong>' + date + '</strong>' : '') + '</p>' +
          '<div class="kid-step-foot"><label><input type="checkbox" data-birth="' + i.id + '"' + (done[i.id] ? ' checked' : '') + '>했어요</label><a href="' + i.url + '" target="_blank" rel="noopener">' + i.site + ' 열기<span class="sr-only"> (새 창)</span></a></div></li>';
      }).join('') + '</ol>';
    }).join('');
  }
  function birthHtml() {
    var picked = ['임신 준비 중', '임신 중', '돌 전 (0세)'].filter(function (s) { return answers.stages.indexOf(s) !== -1; });
    if (!picked.length) return '';
    return '<details class="kid-plan"' + (picked.indexOf('임신 중') !== -1 ? ' open' : '') + '><summary><span class="kid-name">임신부터 출산까지 할 일 순서표</span><span class="kid-sum">놓치기 쉬운 기한을 순서대로 모았어요</span></summary><div class="kid-body">' +
      '<label class="kid-due">출산 예정일이나 태어난 날 (선택)<input type="date" id="kid-due" value="' + esc(dueDate) + '"></label><p class="kid-due-note">넣으면 날짜를 계산해 드려요. 이 날짜는 저장하지 않아요.</p>' +
      '<div id="kid-plan-list">' + birthListHtml() + '</div><p class="kid-due-note">기한은 2027년 1월 2일에 공식 안내로 확인했어요. 신청 전에 한 번 더 확인하세요.</p></div></details>';
  }
  function showResult() {
    var result = matchAll();
    view = { all: result.list, where: 'all', kind: 'all', when: 'all', query: '', count: 10 };
    var top = result.list.filter(function (e) { return e.item.sure && e.when === 'now' && e.where !== 'maybe'; }).slice(0, 5);
    var countWhen = function (key) { return result.list.filter(function (e) { return e.when === key; }).length; };
    var later = countWhen('pregnant') + countWhen('born');
    screen.innerHTML = '<div class="kid-result"><div class="kid-head"><div><p class="eyebrow">우리 아이 편 결과</p><h2>' +
      (result.list.length ? (later ? '지금부터 출산 후까지, ' : '우리 아이 ') + '혜택 ' + result.list.length + '개를 찾았어요' : '조건에 맞는 혜택을 못 찾았어요') + '</h2></div><img src="images/mascot.webp" alt=""></div>' +
      '<div class="kid-chips">' + answers.stages.concat([answers.sido + (answers.sigungu !== answers.sido ? ' ' + answers.sigungu : '')], answers.situations || []).map(function (t) { return '<span>' + esc(t) + '</span>'; }).join('') + '</div>' +
      (result.hidden ? '<p class="kid-hidden">한부모·장애·저소득처럼 조건이 있는 혜택 ' + result.hidden + '개는 뺐어요. 해당하면 이전 질문에서 골라 주세요.</p>' : '') +
      birthHtml() +
      (top.length ? '<h3 class="kid-title">먼저 확인할 혜택 ' + top.length + '개</h3><div class="kid-list kid-top-list">' + top.map(cardHtml).join('') + '</div>' : '') +
      laterHtml(result.list) +
      '<h3 class="kid-title line">전체 혜택 둘러보기</h3><div class="kid-tools"><label><b>혜택 검색</b><input type="search" id="kid-search" placeholder="예: 출산, 돌봄, 교복"></label>' + (later ? '<div><b>시기</b><div id="kid-when"></div></div>' : '') + '<div><b>지역</b><div id="kid-where"></div></div><div><b>종류</b><div id="kid-kind"></div></div></div>' +
      '<div class="kid-list" id="kid-list"></div><button type="button" class="more-button" id="kid-more" hidden>더 보기</button>' +
      '<h3 class="kid-title line">나의 혜택</h3><div data-my-list>' + window.ModuMy.listHtml() + '</div>' +
      '<p class="kid-note">최종 자격과 금액, 신청 기간은 공식 기관에서 꼭 확인하세요. 공공데이터를 모아 안내하는 민간 서비스예요.' + (window.CHILD_COLLECTED_ON ? ' 자료를 모은 날: ' + esc(window.CHILD_COLLECTED_ON) : '') + '</p>' +
      '<div class="result-actions"><button type="button" class="ghost" id="kid-restart">처음으로</button></div></div>';
    renderList();
  }
  function renderList() {
    var found = view.all.filter(function (e) {
      var b = e.item.benefit;
      return !view.query || [b.name, b.summary, b.support, b.target, b.agency].join(' ').toLowerCase().indexOf(view.query) !== -1;
    });
    var searched = found.filter(function (e) { return view.when === 'all' || e.when === view.when; });
    if ($('kid-when')) {
      $('kid-when').innerHTML = filterButtons('when', [['all', '전체', found.length]].concat(['now', 'pregnant', 'born'].map(function (key) {
        return [key, WHEN[key], found.filter(function (e) { return e.when === key; }).length];
      }).filter(function (o) { return o[2] || o[0] === view.when; })), view.when);
    }
    var inWhere = searched.filter(function (e) { return view.where === 'all' || e.where === view.where || (view.where === 'sido' && e.where === 'local'); });
    var shown = inWhere.filter(function (e) { return view.kind === 'all' || e.item.kind === view.kind; });
    var countWhere = function (keys) { return searched.filter(function (e) { return keys.indexOf(e.where) !== -1; }).length; };
    var wheres = [['all', '전체 지역', searched.length], ['local', answers.sigungu, countWhere(['local'])], ['sido', answers.sido + ' 전체', countWhere(['local', 'sido'])]];
    if (answers.sido === answers.sigungu) wheres.splice(1, 1);
    if (countWhere(['maybe'])) wheres.push(['maybe', '지역 확인 필요', countWhere(['maybe'])]);
    $('kid-where').innerHTML = filterButtons('where', wheres, view.where);
    $('kid-kind').innerHTML = filterButtons('kind', [['all', '전체', inWhere.length]].concat(['지원금', '돌봄', '건강', '교육', '생활'].map(function (k) {
      return [k, k, inWhere.filter(function (e) { return e.item.kind === k; }).length];
    })), view.kind);
    $('kid-list').innerHTML = shown.length ? shown.slice(0, view.count).map(cardHtml).join('') : '<div class="kid-empty">여기에는 맞는 혜택이 없어요.<br>지역이나 종류를 바꿔 보세요.</div>';
    $('kid-more').hidden = shown.length <= view.count;
  }

  screen.addEventListener('click', function (event) {
    var t = event.target;
    if (t.closest('.kid-back')) { history.back(); return; }
    if (t.closest('#kid-next')) { next(); return; }
    if (t.closest('#kid-more')) { view.count += 10; renderList(); return; }
    if (t.closest('#kid-restart')) {
      screen.hidden = true;
      hero.hidden = false;
      window.scrollTo(0, 0);
      try { history.pushState({ screen: 'home' }, ''); } catch (e) { /* 기록을 못 쓰는 브라우저 */ }
      return;
    }
    var button = t.closest('.kid-filter button');
    if (!button) return;
    var name = button.parentNode.dataset.filter;
    view[name] = button.dataset.value;
    view.count = 10;
    renderList();
    var again = screen.querySelector('[data-filter="' + name + '"] [aria-pressed=true]');
    if (again) again.focus({ preventScroll: true });
  });
  screen.addEventListener('change', function (event) {
    var birth = event.target.dataset.birth;
    if (birth) {
      var done = loadBirth();
      if (event.target.checked) done[birth] = 1; else delete done[birth];
      try { localStorage.setItem(BIRTH_KEY, JSON.stringify(done)); } catch (e) { /* 저장이 막힌 브라우저 */ }
      event.target.closest('li').classList.toggle('is-done', event.target.checked);
      return;
    }
    if (event.target.id === 'kid-due') {
      dueDate = event.target.value;
      $('kid-plan-list').innerHTML = birthListHtml();
      return;
    }
    if (event.target.id !== 'kid-sido') return;
    var list = regions.sigungu[event.target.value] || [];
    $('kid-sigungu').innerHTML = '<option value="">선택해 주세요</option>' + list.map(function (n) { return '<option' + (list.length === 1 ? ' selected' : '') + '>' + esc(n) + '</option>'; }).join('');
  });
  screen.addEventListener('input', function (event) {
    if (event.target.id !== 'kid-search') return;
    view.query = event.target.value.trim().toLowerCase();
    view.count = 10;
    renderList();
  });
  // 다른 메뉴와 같은 모양(mode-button)이라, 기존 질문이 같이 열리지 않게 먼저 처리합니다.
  document.addEventListener('click', function (event) {
    if (!event.target.closest('#child-start')) return;
    event.preventDefault();
    event.stopPropagation();
    answers = {};
    dueDate = '';
    step = 0;
    open();
    remember('pushState');
  }, true);
})();
