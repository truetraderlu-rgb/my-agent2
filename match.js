// V2 자격 판정 규칙. 나이·지역·소득 말고 원문에 적힌 '대상 조건'까지 읽습니다.
// 확실하지 않으면 '맞음'이라고 하지 않고 '확인 필요'로 둡니다.
(function () {
  'use strict';
  // re: 원문에서 찾는 말 / ask: 사용자에게 보여 줄 확인할 내용 / has: 이 답을 골랐으면 충족
  var GROUPS = [
    { re: /장애(?!물)|발달재활/, ask: '장애인 등록 여부', has: ['장애인'] },
    { re: /유공자|보훈|참전|상이군경|민주화운동/, ask: '국가유공자·보훈 대상 여부', has: ['국가유공자'] },
    { re: /한부모|미혼모|미혼부|조손/, ask: '한부모 가족 여부', has: ['한부모'] },
    { re: /다문화|결혼이민|이주민|이주여성|외국인|귀화/, ask: '다문화·이민자 여부', has: ['다문화'] },
    { re: /기초생활|기초수급|기초연금|차상위|수급자|수급권자|수급가구|의료급여|생계급여|저소득|취약계층|소외계층/, ask: '기초생활수급·차상위 등 저소득 여부', has: ['기초생활수급·차상위'] },
    { re: /임신|임산부|출산|난임|산모|산후|신생아|출생/, ask: '임신·출산 여부', has: [] },
    { re: /자녀|아동|영유아|양육|보육|어린이|초등학생|부모급여|육아/, ask: '자녀가 있는지와 자녀 나이', has: ['자녀가 있어요'] },
    { re: /신혼|결혼|예비부부|혼인/, ask: '신혼·결혼 예정 여부', has: ['신혼·결혼 예정'] },
    { re: /대학생|대학원|재학|휴학|학생|장학|수료자|졸업|의대생|학자금/, ask: '학생·졸업 여부', has: ['대학생·휴학생'], status: ['학생'] },
    { re: /재직|근로자|직장인|노동자|근무/, ask: '재직 여부와 회사 조건', has: ['직장인'], status: ['재직'] },
    { re: /미취업|구직|실직|실업|취업\s*준비|취업준비|취업애로/, ask: '현재 일을 쉬거나 찾고 있는지', has: ['취업 준비 중'], status: ['취업 준비', '퇴직 후 구직 중'] },
    { re: /퇴직|이직|은퇴/, ask: '퇴직 여부', has: ['퇴직했어요'], status: ['퇴직 후 구직 중'] },
    { re: /창업|스타트업/, ask: '창업 여부나 창업 계획', has: ['창업 준비'] },
    { re: /사업자|기업|법인|소상공인|단체|업체|사업장|기관|조합|센터\s*설치|수출|수입하고자/, ask: '사업자·기업 대상인지' , has: [] },
    { re: /농업|농가|농민|농어|어업|어민|어선|영농|귀농|귀어|귀촌|농촌|어촌|해녀|스마트팜|축산|임업|임가|산림|양식|수산/, ask: '농·어·임업 종사 여부', has: ['농어업인'] },
    { re: /무주택|주택\s*소유/, ask: '무주택 여부', has: [] },
    { re: /월세|전세|임차|보증금/, ask: '월세·전세 계약 조건', has: ['월세·전세 살아요'] },
    { re: /여성|여학생|남성/, ask: '성별 조건', has: [] },
    { re: /단독주택|공동주택|아파트|주택\s*거주/, ask: '사는 집의 종류', has: [] },
    { re: /고양이|반려|동물\(|강아지/, ask: '반려동물이 있는지', has: [] },
    { re: /재산|자산|과세표준|과표/, ask: '재산 기준', has: [] },
    { re: /환자|질환|질병|감염|치료|중독|소견|진단|수술|등록된\s*자|암\s/, ask: '병원 진단이나 치료 여부', has: [] },
    { re: /치매|인지|장기요양|거동|등급|돌봄/, ask: '돌봄·요양 등급이나 건강 상태', has: [] },
    { re: /피해|위기|긴급|재난|화재|폭력|사망|유족/, ask: '위기 상황이나 피해 여부', has: [] },
    { re: /자립준비|보호종료|보호를|퇴소|입소|쉼터|고립|은둔|가족돌봄|학교\s*밖/, ask: '보호시설·자립준비 등 해당 여부', has: [] },
    { re: /군인|장병|전역|제대|병역|입영/, ask: '군 복무·전역 여부', has: [] },
    { re: /혼자|1인\s*가구|독거|홀로/, ask: '혼자 사는지', has: ['혼자 살아요', '혼자 사세요'] },
    { re: /간호사|연구자|연구인력|박사|예술인|예술활동|체육인|선수|전문가|종사자|소유자|운전자|면허|허가/, ask: '직업·자격 조건', has: [] },
    { re: /선정된|선정한|추천|의뢰|인정하는|인정된|등록한\s*자|심의/, ask: '기관의 선정이나 추천 여부', has: [] }
  ];
  var OPEN = /누구나|전\s*국민|모든\s*(?:국민|시민|도민|구민|군민)|일반인|제한\s*없음|대한민국\s*국민\s*$/;
  // 이미 물어봤거나 조건이 아닌 말. 이걸 빼고도 글이 많이 남으면 모르는 조건이 있다고 봅니다.
  var KNOWN = /\(?\s*소득\s*기준\s*(?:없음|무관)\s*\)?|기준\s*중위\s*소득\s*\d+\s*%\s*이하|중위\s*소득\s*\d+\s*%\s*이하|만?\s*\d{1,3}\s*세?\s*[~∼～〜-]\s*만?\s*\d{1,3}\s*세(?:\s*이하)?|만?\s*\d{1,3}\s*세\s*(?:이상|이하|미만|초과|까지|부터)?|청년기본법|청년|중장년|신중년|장년|노인|어르신|노년|고령자|시민|도민|구민|군민|주민등록(?:상|을|이)?|주민|거주(?:하는|자|하고|중인)?|주소(?:지|를)?|관내|전국|개인|국민|성인|남녀|희망(?:하는|자)?|사람|분|자|가구|해당|대상|지원|신청(?:일|자)?|기준|현재|이상|이하|모든|인|두고|둔|있는|으로|에서|에게|에|을|를|이|가|은|는|의|및|또는|등|중|로|과|와|한|된|하는|계속|일/g;

  function norm(text) { return String(text == null ? '' : text).replace(/\s+/g, ' ').trim(); }
  function isBlank(text) { var t = norm(text); return !t || t === '확인 필요' || t === '-'; }

  // 제외·우대 문장은 '대상 조건'이 아니므로 따로 둡니다.
  function splitTarget(target) {
    var lines = String(target || '').split(/\r?\n|(?=신청할 수 없는 사람\s*:)|(?=※)|(?=○)/);
    var out = { need: [], except: [] };
    var inExcept = false;
    lines.forEach(function (line) {
      var t = norm(line);
      if (!t) return;
      if (/제외\s*대상|신청할 수 없는 사람|지원\s*제외|신청\s*제한/.test(t)) inExcept = true;
      else if (/^[○]/.test(t)) inExcept = false;
      if (inExcept) { if (!/신청할 수 없는 사람\s*:\s*-?\s*$/.test(t)) out.except.push(t); return; }
      if (/우대|우선\s*(?:지원|선정|순위|선발)/.test(t) && !/이면서|로서/.test(t)) { t = t.replace(/[(（]?[^()（）]{0,40}(?:우대|우선\s*(?:지원|선정|순위|선발))[^()（）]*[)）]?/g, ' '); }
      if (norm(t)) out.need.push(norm(t));
    });
    return out;
  }

  function met(group, answers) {
    var custom = Array.isArray(answers.custom) ? answers.custom : answers.custom ? [answers.custom] : [];
    return group.has.some(function (item) { return custom.indexOf(item) !== -1; }) ||
      (group.status || []).indexOf(answers.status) !== -1;
  }

  // 대상 조건 판정. asks: 아직 모르는 조건 / oks: 답한 내용으로 충족한 조건
  function judgeTarget(benefit, answers) {
    answers = answers || {};
    var parts = splitTarget(benefit.target);
    var need = parts.need.join(' ');
    var blank = isBlank(need);
    var scan = [benefit.name, benefit.summary, blank ? '' : need].map(norm).join(' ');
    var open = !blank && OPEN.test(need) && !/충족|요건|판단\s*기준|경험자|아래\s*기준|다음/.test(need);
    var asks = [];
    var oks = [];
    if (!open) {
      GROUPS.forEach(function (group) {
        if (!group.re.test(scan)) return;
        if (met(group, answers)) oks.push(group.ask); else asks.push(group.ask);
      });
      if (blank) asks.push('원문에 대상이 자세히 안 적혀 있어요');
      else if (!asks.length && !oks.length) {
        var rest = need.replace(KNOWN, ' ').replace(/[^가-힣A-Za-z0-9]/g, '');
        if (rest.length > 6) asks.push('원문에 적힌 다른 대상 조건');
      }
    }
    return { result: asks.length ? '확인 필요' : '맞음', asks: asks, oks: oks, except: parts.except };
  }

  var RANGE = { '0~50%': [0, 50], '51~75%': [51, 75], '76~100%': [76, 100], '101~200%': [101, 200], '200% 초과': [201, Infinity] };
  var INCOME_WORDS = /소득\s*(?:기준|요건|인정액|하위|금액)|중위\s*소득|도시근로자|월평균\s*소득|기초생활|차상위|수급자|수급권자|의료급여|저소득|만\s*원\s*(?:이하|미만)/;
  function judgeIncome(benefit, selected) {
    var need = splitTarget(benefit.target).need.join(' ');
    var limits = (need.match(/중위\s*소득(?:의)?\s*\d{2,3}\s*(?:%|퍼센트)\s*이하/g) || []).map(function (t) { return Number(/\d{2,3}/.exec(t)[0]); });
    limits = limits.filter(function (n, i) { return limits.indexOf(n) === i; });
    var range = RANGE[selected];
    if (limits.length === 1) {
      if (!range) return { result: '확인 필요', why: '중위소득 ' + limits[0] + '% 이하여야 해요. 내 소득 구간을 확인해 주세요' };
      if (range[1] <= limits[0]) return { result: '맞음', why: '중위소득 ' + limits[0] + '% 이하 조건에 들어요' };
      if (range[0] > limits[0] && !/또는|예외|기초생활|차상위|이거나|누구나/.test(need)) return { result: '안 맞음', why: '중위소득 ' + limits[0] + '% 이하만 받을 수 있어요' };
      return { result: '확인 필요', why: '중위소득 ' + limits[0] + '% 이하인지 정확한 소득을 확인해야 해요' };
    }
    if (limits.length > 1) return { result: '확인 필요', why: '소득 기준이 여러 개라 원문을 확인해야 해요' };
    var cond = benefit.income;
    if (/소득\s*(?:과\s*)?(?:무관|제한\s*없)|소득\s*기준은?\s*없/.test(need)) return { result: '맞음', why: '적힌 소득 제한이 없어요' };
    var words = INCOME_WORDS.test(need + ' ' + norm(benefit.summary));
    if (!cond) return { result: '확인 필요', why: '소득 기준이 자료에 없어요' };
    if (cond.unlimited) return words ? { result: '확인 필요', why: '원문에 소득 관련 조건이 있어요' } : { result: '맞음', why: '적힌 소득 제한이 없어요' };
    var brackets = cond.brackets || [];
    if (!brackets.length || selected === '잘 모름' || !selected) return { result: '확인 필요', why: '소득 구간을 알아야 판단할 수 있어요' };
    var inside = brackets.indexOf(selected) !== -1;
    if (!inside) return cond.partial ? { result: '확인 필요', why: '소득 기준을 원문에서 확인해야 해요' } : { result: '안 맞음', why: '소득 구간이 기준과 달라요' };
    return words ? { result: '확인 필요', why: '소득 구간은 맞지만 원문에 추가 소득 조건이 있어요' } : { result: '맞음', why: '소득 구간이 기준에 들어요' };
  }

  function judgeAge(benefit, age) {
    var cond = benefit.age;
    var need = splitTarget(benefit.target).need.join(' ');
    if (cond && cond.min != null && cond.max != null) {
      var text = cond.min <= 0 && cond.max >= 120 ? '나이 제한이 없어요' : cond.max >= 120 ? '만 ' + cond.min + '세 이상' : '만 ' + cond.min + '~' + cond.max + '세';
      return age >= cond.min && age <= cond.max ? { result: '맞음', why: text } : { result: '안 맞음', why: text };
    }
    var m = /(\d{1,3})\s*세?\s*[~∼～〜]\s*만?\s*(\d{1,3})\s*세/.exec(need);
    if (m) return age >= Number(m[1]) && age <= Number(m[2]) ? { result: '맞음', why: '만 ' + m[1] + '~' + m[2] + '세' } : { result: '안 맞음', why: '만 ' + m[1] + '~' + m[2] + '세' };
    if (/(?:나이|연령)[^.]{0,12}(?:없|무관)|누구나/.test(need)) return { result: '맞음', why: '나이 제한이 없어요' };
    return { result: '확인 필요', why: '나이 기준이 자료에 없어요' };
  }

  window.ModuMatch = { judgeTarget: judgeTarget, judgeIncome: judgeIncome, judgeAge: judgeAge, splitTarget: splitTarget, norm: norm, isBlank: isBlank };
})();
