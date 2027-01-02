// 온통청년 자료(youth-benefits.js)를 기존 혜택에 합칩니다. index.html의 본문 코드보다 먼저 불러옵니다.
(function () {
  'use strict';
  var youth = window.YOUTH_BENEFITS;
  if (!Array.isArray(youth) || !youth.length) return;
  var base = Array.isArray(window.BENEFITS) ? window.BENEFITS : [];
  var now = new Date();
  var today = now.getFullYear() + '-' + ('0' + (now.getMonth() + 1)).slice(-2) + '-' + ('0' + now.getDate()).slice(-2);

  // ---------- 온통청년 자료 다듬기 ----------
  // 개인이 신청해서 받는 게 아닌 사업(시설 짓기, 제도 개선, 대학·기업 지원, 행사 등)
  var NOT_PERSONAL = /건립|복합개발|매입약정형|설치\s*[ㆍ·]?\s*운영|지역인재전형|대학지원체계|특성화대학|대학원\s*지원|혁신인재 양성사업|IP-R&D|박람회 운영|네트워크 운영|단지 조성|구축|조성|활성화|제도\s*개선|체계|위원회|위원 확대|보좌역|실태조사|통계|지표|모니터링|토론회|국정대화|홍보|축제|기념행사|컨퍼런스|경연대회|경진대회|청렴|근절|고도화|연구소|특성화\s*대학|중심대학|융합대학|공유대학|단과대학|대학원 지원|계약학과|계약정원|학과개편|혁신센터|혁신파크|얼라이언스|펀드|보조인력|보조 인력|의무제|현실화|확산|내실화|제안소|시스템|협력|휴게소|허브|정주여건|특화구역|세무조사|보육센터|근로환경|고충해소|후속관리|연구역량|여건 개선|농업계대학|교육과정 연계|수시|포인트제|인재DB|규제과학|교환|학생교류|채널|시범 설치|진입장벽|인재채용|채용제도/;
  // 특정 대학 학생만 신청하는 것
  var ONE_SCHOOL = /^\s*[\[(][^\])]*(?:대|대학교|대학)[\])]/;
  var FACILITY = /(센터|공간|시설|마당|아지트|빌리지|카페|라운지|플랫폼|캠퍼스|금강장|금수장|어람)[^]*(운영|확대)/;
  var SIDO = [['서울', '서울'], ['부산', '부산'], ['대구', '대구'], ['인천', '인천'], ['전남광주', '전남광주통합특별시'], ['광주광역시', '전남광주통합특별시'], ['대전', '대전'], ['울산', '울산'], ['세종', '세종'], ['경기', '경기'], ['강원', '강원'], ['충청북도', '충북'], ['충북', '충북'], ['충청남도', '충남'], ['충남', '충남'], ['전북', '전북'], ['전라북도', '전북'], ['전라남도', '전남광주통합특별시'], ['경상북도', '경북'], ['경북', '경북'], ['경상남도', '경남'], ['경남', '경남'], ['제주', '제주']];
  var WRONG = { '대구|대구': 1, '충북|인구': 1, '제주|다가구': 1, '전남광주통합특별시|광주시': 1 };
  var places = {};
  base.concat(window.CHILD_BENEFITS || []).forEach(function (b) { if (b.region && b.sigungu) (places[b.sigungu] = places[b.sigungu] || {})[b.region] = 1; });
  function onlyPlace(text) {
    return Object.keys(places).filter(function (name) {
      return name.length > 2 && Object.keys(places[name]).length === 1 && text.indexOf(name) !== -1;
    })[0];
  }
  function tidy(benefit) {
    benefit.name = String(benefit.name || '').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
    var name = benefit.name;
    var agency = benefit.agency || '';
    if (NOT_PERSONAL.test(name) || ONE_SCHOOL.test(name)) return false;
    if (benefit.sigungu && WRONG[benefit.region + '|' + benefit.sigungu]) benefit.sigungu = null;
    if (!benefit.region || benefit.region === '전국') {
      // 지자체가 하는 일인데 전국이나 '모름'으로 온 것은 기관과 이름을 보고 지역을 바로잡습니다.
      var sido = SIDO.filter(function (pair) { return agency.indexOf(pair[0]) === 0; })[0];
      // 이름을 보고 짐작한 지역이라는 표시입니다. 이것만으로 자격을 정하지 않습니다.
      var place = onlyPlace(agency) || onlyPlace(name) || (/^태안\s/.test(name) ? '태안군' : '');
      if (place) { benefit.region = Object.keys(places[place])[0]; benefit.sigungu = place; benefit.regionInferred = true; }
      else if (sido) {
        benefit.region = sido[1];
        benefit.regionInferred = true;
        var words = agency.split(/\s+/).slice(1).filter(function (w) { return places[w] && places[w][sido[1]]; });
        benefit.sigungu = words[0] || null;
      }
    }
    if (!benefit.region) return false;
    benefit.demote = FACILITY.test(name);
    // 국토교통부 청년월세가 2026-05-29에 마감돼, 지역별 청년월세의 '상시'는 그대로 믿지 않습니다.
    if (/청년\s*월세/.test(name) && benefit.deadline === '상시신청') benefit.deadline = '확인 필요';
    return true;
  }
  youth = youth.filter(tidy);
  // 온통청년은 해가 바뀌면 지난해 정책을 마감합니다. 지난해에 모은 자료의 '상시'는 지금도 열려 있다고 보지 않습니다.
  var stale = String(window.YOUTH_COLLECTED_ON || '').slice(0, 4) < today.slice(0, 4);

  function dayText(iso) { var p = iso.split('-'); return (p[0] === today.slice(0, 4) ? '' : p[0] + '년 ') + Number(p[1]) + '월 ' + Number(p[2]) + '일'; }
  function keyOf(benefit) {
    return String(benefit.name || '').replace(/\(.*?\)|\[.*?\]/g, '').replace(/20\d\d\s*년?(도)?/g, '').replace(/(지원사업|지원|사업|안내|모집|공고|신청)/g, '').replace(/[^가-힣a-z0-9]/gi, '').toLowerCase() +
      '|' + (benefit.region || '') + '|' + (benefit.sigungu || '');
  }
  var index = {};
  base.forEach(function (benefit, i) { if (index[keyOf(benefit)] === undefined) index[keyOf(benefit)] = i; });
  var merged = base.slice();
  youth.forEach(function (benefit) {
    var periods = benefit.periods || [];
    var open = periods.filter(function (p) { return p[0] <= today && p[1] >= today; })[0];
    var soon = periods.filter(function (p) { return p[0] > today; })[0];
    if (open) { benefit.applicationStatus = '신청 중'; benefit.applyLabel = dayText(open[1]) + '까지 신청'; }
    else if (soon) { benefit.applicationStatus = '신청 예정'; benefit.applyLabel = dayText(soon[0]) + '부터 신청'; }
    else if (periods.length) benefit.applicationStatus = '마감';
    if (!open && !soon && (stale || benefit.lastYear)) { benefit.lastYear = true; benefit.applicationStatus = '마감'; benefit.deadline = '지난해 정책이에요. 새해 공고를 확인하세요'; periods = benefit.periods = []; }
    var key = keyOf(benefit);
    var at = index[key];
    if (key.charAt(0) === '|' || at === undefined) { index[key] = merged.push(benefit) - 1; return; }
    // 같은 혜택이면 온통청년의 신청 기간을 쓰고, 나머지는 기존 내용을 지킵니다.
    var same = merged[at];
    if (periods.length || benefit.deadline === '상시신청') {
      merged[at] = Object.assign({}, same, { deadline: benefit.deadline, applicationStatus: benefit.applicationStatus, applyLabel: benefit.applyLabel, checkedOn: benefit.checkedOn, periods: periods });
    }
  });
  window.BENEFITS = merged;
})();
