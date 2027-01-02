// V2 신청 자격 분석과 신청 준비 체크리스트. 체크한 내용은 이 브라우저에만 저장합니다.
(function () {
  'use strict';
  var KEY = 'modu-prepare-v2';
  // 자료를 모은 날. 혜택별 확인일이 없을 때 대신 알려 줍니다. 자료를 새로 받으면 benefits.js에 적힌 날짜를 씁니다.
  var COLLECTED_ON = window.BENEFITS_COLLECTED_ON || '2026-12-23';
  var boxCount = 0;
  var store = {};
  try { store = JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (error) { store = {}; }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; });
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(store)); return true; } catch (error) { return false; } }
  function dots(date) { return String(date).replace(/-/g, '.'); }

  // ── 자격 분석 ──
  function analysisHtml(result) {
    var b = result.benefit;
    var ok = result.checks.filter(function (c) { return c.result === '맞음'; });
    var wait = result.checks.filter(function (c) { return c.result === '확인 필요'; });
    var no = result.checks.filter(function (c) { return c.result === '안 맞음'; });
    var line = function (c, kind, mark) {
      return '<li class="' + kind + '"><span class="an-mark" aria-hidden="true">' + mark + '</span><span><b>' + esc(c.label) + '</b><span class="an-why">' + esc(c.why || c.result) + '</span></span></li>';
    };
    var okHtml = ok.map(function (c) { return line(c, 'ok', '✓'); }).join('') +
      (result.target.oks || []).map(function (t) { return line({ label: '내가 고른 상황', why: t }, 'ok', '✓'); }).join('');
    var waitHtml = wait.map(function (c) {
      if (c.label !== '대상') return line(c, 'wait', '?');
      return result.target.asks.map(function (t) { return line({ label: '대상', why: t }, 'wait', '?'); }).join('');
    }).join('');
    var except = (result.target.except || []).join(' ');
    var count = wait.length - (result.target.asks.length ? 1 : 0) + result.target.asks.length;
    var titleId = 'an-title-' + (boxCount += 1);
    var box = function (name, title, body) { return '<section class="an-box" aria-labelledby="' + titleId + name + '"><h3 id="' + titleId + name + '">' + title + '</h3>' + body + '</section>'; };
    return box('a', '신청 자격', '<p class="an-sum">' + (no.length ? '맞지 않는 조건이 있어요.' : result.allMatch ? '확인한 기본 조건에 모두 맞아요.' : okHtml ? '지금까지 맞는 조건이에요.' : '맞는지 확인된 조건이 아직 없어요.') + '</p>' +
      (okHtml ? '<ul class="an-list">' + okHtml + '</ul>' : '') + (no.length ? '<ul class="an-list">' + no.map(function (c) { return line(c, 'no', '×'); }).join('') + '</ul>' : '') +
      (!result.hideRaw && b.target && b.target !== '확인 필요' ? '<details class="an-raw"><summary>공고에 적힌 대상 그대로 보기</summary><p>' + esc(b.target) + '</p></details>' : '')) +
      box('b', '확인할 조건', '<p class="an-sum">' + (waitHtml ? '<b>' + count + '가지</b>를 확인해야 신청할 수 있는지 알 수 있어요.' : '자료에서 더 확인할 조건을 찾지 못했어요.') + '</p>' + (waitHtml ? '<ul class="an-list">' + waitHtml + '</ul>' : '') +
      (except ? '<div class="an-note"><b>이런 분은 제외될 수 있어요</b>' + foldHtml(except) + '</div>' : '') +
      '<p class="an-tip">공고 글을 자동으로 읽은 결과예요. 최종 자격은 담당 기관이 정해요.</p>');
  }
  // 긴 글은 몇 줄만 보여 주고 접어 둡니다.
  function foldHtml(text) {
    text = String(text || '').trim();
    var long = text.length > 150 || text.split('\n').length > 5;
    return '<div class="fold' + (long ? ' is-folded' : '') + '"><p class="fold-text">' + esc(text) + '</p>' + (long ? '<button type="button" class="fold-button" aria-expanded="false">전체 내용 펼치기</button>' : '') + '</div>';
  }
  function factsHtml(result, more) {
    var b = result.benefit;
    var checked = b.checkedOn && b.checkedOn !== '확인 필요' ? dots(b.checkedOn) : '혜택별 확인일 기록 없음 (자료 받은 날 ' + dots(result.collectedOn || COLLECTED_ON) + ')';
    return (more || []).concat([['공식 출처', (b.agency || '확인 필요') + ' · ' + (b.source || '정부 공공서비스 정보')], ['정보 확인일', checked]]).map(function (row) {
      return '<div><dt>' + row[0] + '</dt><dd>' + esc(row[1]) + '</dd></div>';
    }).join('');
  }
  document.addEventListener('click', function (event) {
    var button = event.target.closest('.fold-button');
    if (!button) return;
    var folded = button.parentNode.classList.toggle('is-folded');
    button.setAttribute('aria-expanded', folded ? 'false' : 'true');
    button.textContent = folded ? '전체 내용 펼치기' : '접기';
  });

  // ── 준비 체크리스트 ──
  var DOCS = [
    [/장애/, '장애인증명서'], [/수급|차상위|저소득/, '수급자·차상위 증명서'], [/한부모/, '한부모가족증명서'], [/임신|출산/, '임신확인서나 출생증명서'],
    [/자녀|신혼|다문화/, '가족관계증명서'], [/학생/, '재학·졸업증명서'], [/재직/, '재직증명서'], [/퇴직|일을 쉬거나/, '고용보험 가입 이력이나 퇴직 증빙'],
    [/사업자|창업/, '사업자등록증'], [/농·어/, '농어업경영체 등록확인서'], [/월세|무주택/, '임대차계약서'], [/유공자/, '국가유공자증 등 보훈 증빙'], [/병원|등급/, '진단서나 등급 인정서']
  ];
  function textOf(b) { return [b.target, b.support, b.method].join(' '); }
  function items(b, result) {
    var list = [];
    var asks = result ? result.target.asks.slice() : [];
    if (result) result.checks.forEach(function (c) { if (c.result === '확인 필요' && c.label !== '대상') asks.unshift(c.label + ': ' + c.why); });
    asks.forEach(function (t) { list.push({ group: '신청 자격', id: 'ask:' + t, text: t }); });
    list.push({ group: '신청 자격', id: 'target', text: '공식 공고에서 지원 대상과 제외 대상을 읽었어요' });
    var docs = ['신분증'];
    if (!b.region || b.region !== '전국') docs.push('주민등록등본(사는 곳 확인)');
    if (result && result.checks.some(function (c) { return c.label === '소득' && !/제한이 없어요/.test(c.why || ''); })) docs.push('소득 확인 서류(건강보험료 납부확인서 등)');
    DOCS.forEach(function (d) { if (result && d[0].test(result.target.asks.concat(result.target.oks).join(' ')) && docs.indexOf(d[1]) === -1) docs.push(d[1]); });
    docs.slice(0, 6).forEach(function (t) { list.push({ group: '제출 서류', id: 'doc:' + t, text: t }); });
    list.push({ group: '제출 서류', id: 'docs', text: '공식 공고에서 제출 서류를 다시 확인했어요' });
    list.push({ group: '신청 기간', id: 'period', text: '신청 기간을 확인했어요', hint: b.deadline && b.deadline !== '확인 필요' ? b.deadline : '자료에 기간이 없어요. 담당 기관에 확인하세요' });
    list.push({ group: '신청 방법', id: 'method', text: '신청 방법을 확인했어요', hint: b.method && b.method !== '확인 필요' ? String(b.method).split('||').join(', ') : '자료에 방법이 없어요. 담당 기관에 확인하세요' });
    return list;
  }
  function percent(key) {
    var s = store[key];
    return s && s.total ? Math.round(Object.keys(s.done || {}).length / s.total * 100) : 0;
  }
  function bar(done, total) {
    var p = Math.round(done / total * 100);
    return '<div class="prep-head"><strong class="prep-text">' + (p === 100 ? '준비 끝! 공식 페이지에서 신청하세요' : '준비 ' + p + '%') + '</strong><span class="prep-count">' + done + ' / ' + total + '</span></div>' +
      '<div class="prep-bar" role="progressbar" aria-label="신청 준비 진행률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '"><span style="width:' + p + '%"></span></div>';
  }
  function checklistHtml(b, key, result) {
    var list = items(b, result);
    var s = store[key] || { done: {} };
    var count = list.filter(function (i) { return s.done[i.id]; }).length;
    var html = '<section class="prep" data-prep="' + esc(key) + '"><h3>신청 준비 체크리스트</h3><div class="prep-progress" aria-live="polite">' + bar(count, list.length) + '</div>';
    var last = '';
    list.forEach(function (i) {
      if (i.group !== last) { html += (last ? '</fieldset>' : '') + '<fieldset><legend>' + i.group + '</legend>' + (i.group === '제출 서류' ? '<p class="prep-hint">보통 쓰이는 서류예요. 혜택마다 달라요.</p>' : ''); last = i.group; }
      html += '<label><input type="checkbox" data-prep-item="' + esc(i.id) + '"' + (s.done[i.id] ? ' checked' : '') + '><span>' + esc(i.text) + (i.hint ? '<small>' + esc(i.hint) + '</small>' : '') + '</span></label>';
    });
    return html + '</fieldset><div class="prep-foot"><span>이 브라우저에만 저장돼요.</span><button type="button" class="prep-reset">체크 모두 지우기</button></div></section>';
  }
  function chipText(key) { var p = percent(key); return p === 100 ? '준비 끝' : p ? '준비 ' + p + '%' : ''; }
  function chipHtml(key) { var t = chipText(key); return '<span class="prep-chip" data-prep-chip="' + esc(key) + '"' + (t ? '' : ' hidden') + '>' + t + '</span>'; }
  function refresh(box) {
    var key = box.dataset.prep;
    var boxes = box.querySelectorAll('input[data-prep-item]');
    var done = {};
    Array.prototype.forEach.call(boxes, function (i) { if (i.checked) done[i.dataset.prepItem] = 1; });
    if (Object.keys(done).length) store[key] = { done: done, total: boxes.length }; else delete store[key];
    var saved = save();
    // 같은 혜택이 화면에 두 번 나오면 함께 맞춥니다.
    Array.prototype.forEach.call(document.querySelectorAll('.prep'), function (other) {
      if (other.dataset.prep !== key) return;
      Array.prototype.forEach.call(other.querySelectorAll('input[data-prep-item]'), function (i) { i.checked = !!done[i.dataset.prepItem]; });
      other.querySelector('.prep-progress').innerHTML = bar(Object.keys(done).length, boxes.length);
      other.querySelector('.prep-foot span').textContent = saved ? '이 브라우저에만 저장돼요.' : '이 브라우저에서는 저장할 수 없어요. 창을 닫으면 지워져요.';
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-prep-chip]'), function (chip) {
      if (chip.dataset.prepChip !== key) return;
      chip.textContent = chipText(key); chip.hidden = !chip.textContent;
    });
    document.dispatchEvent(new CustomEvent('modu-prepare', { detail: { key: key } }));
  }
  document.addEventListener('change', function (event) {
    if (event.target.matches('input[data-prep-item]')) refresh(event.target.closest('.prep'));
  });
  document.addEventListener('click', function (event) {
    var button = event.target.closest('.prep-reset');
    if (!button) return;
    var box = button.closest('.prep');
    Array.prototype.forEach.call(box.querySelectorAll('input[data-prep-item]'), function (i) { i.checked = false; });
    refresh(box);
  });

  var css = document.createElement('style');
  css.textContent =
    '.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}' +
    '.an-box,.prep{margin:20px 0 0;padding:20px;border:1px solid #e4e8ed;border-radius:16px;background:#fff;color:#191f28;word-break:keep-all;overflow-wrap:anywhere}' +
    '.an-box h3,.prep h3{margin:0 0 8px;font-size:1.15rem;line-height:1.4}.an-sum{margin:0 0 6px;font-size:1.02rem;line-height:1.6}.an-sum b{color:#1f59f0}' +
    '.an-group{margin:16px 0 8px;font-weight:700}.an-list{display:grid;gap:8px;margin:0;padding:0;list-style:none}' +
    '.an-list li{display:flex;gap:10px;align-items:flex-start;padding:11px 13px;border-radius:12px;line-height:1.5;background:#f4f7fb}.an-list li.ok{background:#e9f7ee}.an-list li.wait{background:#fff6df}.an-list li.no{background:#fdecec}' +
    '.an-mark{flex:0 0 24px;height:24px;border-radius:50%;display:grid;place-items:center;font-weight:800;color:#fff;background:#14713c}.wait .an-mark{background:#8a5a00}.no .an-mark{background:#b42318}' +
    '.an-list b{display:block}.an-why{color:#374151}.an-note{margin:14px 0 0;padding:12px 14px;border-radius:12px;background:#f4f7fb;line-height:1.6;color:#374151}.an-note b{display:block;color:#191f28}' +
    '.an-facts{margin:16px 0 0;display:grid;gap:10px}.an-facts div{display:grid;grid-template-columns:6.2em 1fr;gap:8px;line-height:1.55}.an-facts dt{color:#56616f;font-weight:600}.an-facts dd{margin:0}.an-facts a{display:inline-block;padding:6px 0;color:#1f59f0;font-weight:700}' +
    '.fold-text{margin:0;white-space:pre-line;line-height:1.65;color:#374151}.is-folded .fold-text{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:4;overflow:hidden}.fold-button{min-height:44px;padding:0;border:0;background:none;color:#1f59f0;font:inherit;font-weight:700;cursor:pointer}.fold-button:focus-visible{outline:3px solid #1f59f0;outline-offset:2px}' +
    '.an-raw{margin-top:12px}.an-raw summary{padding:10px 0;cursor:pointer;font-weight:700;color:#1f59f0}.an-raw p{margin:0;white-space:pre-line;line-height:1.65;color:#374151}.an-tip{margin:12px 0 0;color:#56616f;font-size:.92rem;line-height:1.55}' +
    '.prep-head{display:flex;justify-content:space-between;gap:10px;align-items:baseline}.prep-text{color:#1f59f0;font-size:1.05rem}.prep-count{color:#56616f}.prep-bar{height:12px;margin:8px 0 4px;border-radius:99px;background:#e4e8ed;overflow:hidden}.prep-bar span{display:block;height:100%;border-radius:99px;background:#1f59f0;transition:width .25s}' +
    '.prep fieldset{margin:16px 0 0;padding:0;border:0;min-width:0}.prep legend{padding:0;margin:0 0 6px;font-weight:700}.prep-hint{margin:0 0 6px;color:#56616f;font-size:.92rem}' +
    '.prep label{display:flex;gap:12px;align-items:flex-start;min-height:48px;padding:11px 12px;margin:0 0 6px;border:1px solid #e4e8ed;border-radius:12px;cursor:pointer;line-height:1.5;font-weight:400}.prep label:has(input:checked){background:#eaf1ff;border-color:#9dbcff}' +
    '.prep input{flex:0 0 24px;width:24px;height:24px;min-height:24px;margin:0;padding:0;accent-color:#1f59f0}.prep small{display:block;margin-top:2px;color:#56616f;font-size:.9rem;white-space:pre-line}' +
    '.prep-foot{display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center;margin-top:12px;color:#56616f;font-size:.92rem}.prep-reset{min-height:44px;padding:0 14px;border:1px solid #cfd6df;border-radius:10px;background:#fff;color:#374151;font:inherit;cursor:pointer}' +
    '.prep input:focus-visible,.prep-reset:focus-visible,.an-raw summary:focus-visible,.an-facts a:focus-visible{outline:3px solid #1f59f0;outline-offset:2px}' +
    '.prep-chip{display:inline-block;padding:3px 10px;border-radius:99px;background:#eaf1ff;color:#1746b8;font-weight:700}.prep-chip[hidden]{display:none}' +
    '@media(max-width:560px){.an-box,.prep{padding:16px 14px}.an-facts div{grid-template-columns:1fr;gap:0}}@media(prefers-reduced-motion:reduce){.prep-bar span{transition:none}}';
  document.head.appendChild(css);

  window.ModuPrepare = { analysisHtml: analysisHtml, factsHtml: factsHtml, foldHtml: foldHtml, checklistHtml: checklistHtml, chipHtml: chipHtml, percent: percent, collectedOn: COLLECTED_ON };
})();
