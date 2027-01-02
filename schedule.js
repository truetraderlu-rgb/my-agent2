// 신청 기간 읽기. 화면(index.html, child.js)과 자료 수집(collect-benefits.js)이 함께 씁니다.
// 결과: { state: open | upcoming | closed | unknown, start, end, days(마감까지), startsIn(시작까지), always, budget }
// 확실하지 않으면 추측하지 않고 unknown으로 둡니다.
(function (root) {
  'use strict';
  var DAY = 86400000;
  function make(y, m, d) {
    y = Number(y); if (y < 100) y += 2000;
    var date = new Date(y, m - 1, d);
    return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === Number(d) ? date : null;
  }
  function midnight(value) { var n = value ? new Date(value) : new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  function fromIso(text) { var p = String(text).split('-'); return make(p[0], p[1], p[2]); }

  // 연·월·일이 모두 있는 날짜 하나
  var FULL = '(?:(20\\d{2})(\\d{2})(\\d{2})(?!\\d)|(20\\d{2})-(\\d{1,2})-(\\d{1,2})|(20\\d{2}|\\d{2})\\s*[.\\/년]\\s*(\\d{1,2})\\s*[.\\/월]\\s*(\\d{1,2})(?!\\d)\\s*[.일]?)';
  // 끝 날짜에 연도가 빠진 것 (2. 2. ~ 11. 30.)
  var SHORT = '(\\d{1,2})\\s*[.\\/월]\\s*(\\d{1,2})(?!\\d)\\s*[.일]?';
  function pick(m, i) { return m[i] ? make(m[i], m[i + 1], m[i + 2]) : m[i + 3] ? make(m[i + 3], m[i + 4], m[i + 5]) : m[i + 6] ? make(m[i + 6], m[i + 7], m[i + 8]) : null; }

  function rangesIn(text) {
    var list = [];
    var re = new RegExp(FULL + '\\s*[~∼～〜]\\s*(?:' + FULL + '|' + SHORT + ')', 'g');
    var m;
    while ((m = re.exec(text))) {
      var start = pick(m, 1);
      var end = pick(m, 10);
      if (!end && start && m[19]) {
        end = make(start.getFullYear(), m[19], m[20]);
        if (end && end < start) end = make(start.getFullYear() + 1, m[19], m[20]);
      }
      if (start && end && end >= start) list.push([start, end]);
    }
    return list;
  }
  function parse(value, now) {
    var today = midnight(now);
    var text = String(value || '').replace(/\([월화수목금토일]\)/g, '').replace(/(?:오전|오후)?\s*\d{1,2}:\d{2}/g, ' ').replace(/(\d{1,2})월\s*(\d{1,2})일\s*([~∼～〜])\s*(\d{1,2})일/g, '$1월 $2일 $3 $1월 $4일').replace(/\s+/g, ' ').trim();
    var out = { state: 'unknown', start: null, end: null, days: null, startsIn: null, always: /상시|연중\s*(?:신청|접수|가능)|수시\s*(?:신청|접수)/.test(text), budget: /예산[^.]{0,8}소진|선착순/.test(text) };
    return settle(out, rangesIn(text), text, today);
  }
  function settle(out, ranges, text, today) {
    if (ranges.length) {
      var open = ranges.filter(function (r) { return r[0] <= today && r[1] >= today; })[0];
      var next = ranges.filter(function (r) { return r[0] > today; }).sort(function (a, b) { return a[0] - b[0]; })[0];
      var chosen = open || next || ranges[ranges.length - 1];
      out.start = chosen[0]; out.end = chosen[1];
      out.state = open ? 'open' : next ? 'upcoming' : out.always ? 'unknown' : 'closed';
    } else if (text) {
      var re = new RegExp('([~∼～〜]\\s*)?' + FULL + '\\s*(까지|이내|마감|한\\b|부터|이후|[~∼～〜])?', 'g');
      var m;
      while ((m = re.exec(text))) {
        var date = pick(m, 2);
        if (!date) continue;
        var after = m[11] || '';
        // '부터', '~'가 뒤에 오면 시작일입니다. 시작일을 마감일로 읽지 않습니다.
        if (m[1] || /까지|이내|마감|한/.test(after)) out.end = date;
        else if (/부터|이후|[~∼～〜]/.test(after) || out.always) out.start = out.start || date;
      }
      if (out.end && out.end < today) out.state = out.always ? 'unknown' : 'closed';
      else if (out.start && out.start > today) out.state = 'upcoming';
      // 지난해에 시작해 '예산 소진 시까지'인 사업은 해가 바뀌면 열려 있는지 알 수 없습니다.
      else if (!out.end && !out.always && out.start && out.start.getFullYear() < today.getFullYear() && /소진|선착순|인원\s*마감/.test(text)) out.state = 'unknown';
      else if (out.end || out.start || out.always) out.state = 'open';
    }
    if (out.state === 'open' && out.end) out.days = Math.round((out.end - today) / DAY);
    if (out.state === 'upcoming') out.startsIn = Math.round((out.start - today) / DAY);
    return out;
  }
  function read(benefit, now) {
    var periods = (benefit.periods || []).map(function (p) { return [fromIso(p[0]), fromIso(p[1])]; }).filter(function (p) { return p[0] && p[1]; });
    var out = parse(benefit.deadline, now);
    if (periods.length) out = settle({ state: 'unknown', start: null, end: null, days: null, startsIn: null, always: false, budget: out.budget }, periods, '', midnight(now));
    if (benefit.applicationStatus === '마감' || benefit.lastYear) { out.state = 'closed'; out.days = null; out.startsIn = null; }
    return out;
  }
  function dateText(date, now) {
    var thisYear = midnight(now).getFullYear();
    return (date.getFullYear() === thisYear ? '' : date.getFullYear() + '년 ') + (date.getMonth() + 1) + '월 ' + date.getDate() + '일';
  }
  function iso(date) { return date ? date.getFullYear() + '-' + ('0' + (date.getMonth() + 1)).slice(-2) + '-' + ('0' + date.getDate()).slice(-2) : ''; }
  var api = { parse: parse, read: read, dateText: dateText, iso: iso };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ModuSchedule = api;
})(typeof window !== 'undefined' ? window : globalThis);
