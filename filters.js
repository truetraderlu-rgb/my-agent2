// 어른용, 우리 아이 화면이 함께 쓰는 거르기 규칙
(function () {
  'use strict';
  var thisYear = new Date().getFullYear();
  function years(text) { return (String(text || '').match(/20[0-3]\d/g) || []).map(Number); }
  function newest(list) { return list.length ? Math.max.apply(null, list) : 0; }
  window.ModuFilter = {
    // 내용이 지난해 기준으로 적힌 것. 빼지는 않고 '올해 내용 확인'으로 알려 줍니다.
    isOldInfo: function (benefit) {
      var all = [benefit.name, benefit.summary, benefit.support, benefit.target, benefit.deadline].join(' ');
      return !(benefit.periods || []).length && newest(years(all)) < thisYear && /20[0-3]\d\s*년도?\s*(?:기준|현재)|\(20[0-3]\d\s*년도?\)/.test(all);
    },
    // 상담·컨설팅은 목록과 추천에서 빼고, 검색하면 나오게 둡니다. 상담비를 지원하는 바우처나 검진은 남깁니다.
    isCounsel: function (benefit) {
      var name = benefit.name || '';
      return /상담|컨설팅|콜센터|상담소/.test(name) && !/바우처|검진|지원금|비용/.test(name);
    },
    // 지난해까지만 하던 사업. '2025년 1월 1일 이후 전입자'처럼 지금도 신청되는 자격 날짜는 지난 사업으로 보지 않습니다.
    isPastYear: function (benefit) {
      if ((benefit.periods || []).length) return false;
      var name = String(benefit.name || '');
      var short = name.match(/(?:^|[^\d.])['’]?(2\d)\s*년(?!\s*(?:이상|차|간|제))/);
      var named = newest(years(name).concat(short ? [2000 + Number(short[1])] : []));
      if (named && named < thisYear) return true;
      var deadline = String(benefit.deadline || '');
      var last = newest(years(deadline));
      if (last && last < thisYear && !/[~∼～]\s*$|부터|이후|이상|상시|매년/.test(deadline.trim())) return true;
      var all = [name, benefit.summary, benefit.support, benefit.target, deadline].join(' ');
      if (newest(years(all)) >= thisYear) return false;
      var notice = all.match(/20[0-3]\d\s*년?도?[^\n]{0,14}(?:모집\s*마감|모집\s*공고|모집\s*완료|사업\s*종료|선착순|신청\s*마감)/);
      return !!notice;
    }
  };
})();
