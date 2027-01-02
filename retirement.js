// '퇴직 후 할 일 순서표' 작동 코드. index.html에서 plans.js 다음에 불러옵니다.
(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var startButton = $('retirement-start');
  var screen = $('retirement-screen');
  var hero = document.querySelector('.hero');
  var plans = window.RETIREMENT_PLANS || [];
  var groups = window.RETIREMENT_GROUPS || [];
  var notes = window.RETIREMENT_NOTES || [];
  if (!startButton || !screen || !hero || !plans.length) return;

  var DONE_KEY = 'modu-retirement-done';
  var FORCED = '정년·계약 만료·권고사직·해고';
  var QUIT = '스스로 그만둠';
  var UNKNOWN = '잘 모름';
  var SIDO = (window.ModuRegions && window.ModuRegions.sidos) || ['서울', '부산', '대구', '인천', '전남광주통합특별시', '대전', '울산', '세종', '경기', '강원', '충북', '충남', '전북', '경북', '경남', '제주'];
  var QUESTIONS = [
    { id: 'date', title: '언제 퇴직하셨어요?', desc: '회사를 마지막으로 다닌 날을 골라 주세요.' },
    { id: 'reason', title: '왜 퇴직하셨어요?', desc: '이유에 따라 먼저 확인할 일이 달라져요.', options: [FORCED, QUIT, UNKNOWN] },
    { id: 'age', title: '나이를 알려 주세요', desc: '만 나이를 숫자로 입력해 주세요.' },
    { id: 'sido', title: '어디에 사세요?', desc: '사는 지역의 고용센터를 이용하게 돼요.', options: SIDO }
  ];
  var answers = {};
  var step = 0;

  // 질문을 혜택이 말풍선 안에 넣습니다. 모양은 index.html의 ask-row를 같이 씁니다.
  var askRow = document.createElement('div');
  askRow.className = 'ask-row';
  askRow.innerHTML = '<div class="quiz-mascot" aria-hidden="true"><div class="hyetaek"><img src="images/mascot.webp" alt=""></div></div><div class="ask-bubble"></div>';
  $('retirement-question-title').before(askRow);
  askRow.lastElementChild.append($('retirement-question-title'), $('retirement-question-desc'));

  var css = document.createElement('style');
  css.textContent =
    'body #retirement-screen{padding-left:20px;padding-right:20px}#retirement-screen:has(#retirement-quiz:not([hidden])){padding:0 20px;background:none}#retirement-quiz[hidden]{display:none}' +
    '#retirement-screen .retirement-option{display:flex;align-items:center;gap:12px;min-height:56px;margin:0 0 10px;padding:12px 16px;border:1px solid #d7dde6;border-radius:12px;font-weight:700;cursor:pointer}' +
    '#retirement-screen .retirement-option input{width:20px;min-height:20px;height:20px;flex:0 0 auto}' +
    '#retirement-screen .retirement-option:has(input:checked){border-color:#1f59f0;background:#eef2ff}' +
    '#retirement-screen .retirement-footer .primary{width:100%;min-height:56px}' +
    '#retirement-screen .retirement-top p{white-space:nowrap}' +
    '#retirement-screen .retirement-result-head{flex-wrap:wrap}' +
    'body #retirement-screen .retirement-actions{flex-wrap:wrap;justify-content:flex-start}' +
    '#retirement-screen .retirement-actions button{min-height:48px;padding:0 16px;font-size:1rem}' +
    '#retirement-screen .retirement-step,#retirement-screen h2{word-break:keep-all}' +
    '#retirement-screen .retirement-step-head h4{margin:0;color:#191f28;font-size:1.2rem;line-height:1.4}' +
    '#retirement-screen .retirement-group{display:grid;gap:12px;margin-top:20px}#retirement-screen .retirement-group>h3{margin:0;color:#1f59f0;font-size:1.35rem}#retirement-screen .retirement-group>p{margin:-8px 0 0;color:#56616f}' +
    '#retirement-screen .retirement-progress-line{margin:0;padding:12px 16px;border-radius:12px;background:#eef2ff;color:#1746b8;font-weight:700}' +
    '#retirement-screen .retirement-step-foot{display:flex;flex-wrap:wrap;gap:8px 16px;align-items:center;margin-top:12px}#retirement-screen .retirement-step-foot>*{margin:0;min-height:44px}' +
    '#retirement-screen .retirement-date{color:#1f59f0;font-size:1.15rem;font-weight:800}' +
    '#retirement-screen .retirement-caution{margin:12px 0 0;padding:12px 14px;border-radius:12px;background:#fff4d6;color:#7a4b00;font-weight:700}' +
    '#retirement-screen .retirement-step.is-done h4{color:#6b7684;text-decoration:line-through}' +
    '@media print{.topbar,footer,.retirement-save-note{display:none!important}body{background:#fff!important}#retirement-screen .retirement-step{break-inside:avoid}}';
  document.head.appendChild(css);

  function parseDate(text) {
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text || '');
    if (!m) return null;
    var d = new Date(+m[1], +m[2] - 1, +m[3]);
    return d.getMonth() === +m[2] - 1 ? d : null;
  }
  function addDays(d, n) { return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n); }
  function addMonths(d, n) {
    var last = new Date(d.getFullYear(), d.getMonth() + n + 1, 0).getDate();
    return new Date(d.getFullYear(), d.getMonth() + n, Math.min(d.getDate(), last));
  }
  function today() { var n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); }
  function dayGap(d) { return Math.round((d - today()) / 86400000); }
  function dateText(d) { return d.getFullYear() + '년 ' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일'; }
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function loadDone() { try { return JSON.parse(localStorage.getItem(DONE_KEY)) || {}; } catch (e) { return {}; } }
  function saveDone(done) { try { localStorage.setItem(DONE_KEY, JSON.stringify(done)); } catch (e) { /* 저장이 막힌 브라우저 */ } }
  function toTop() { window.scrollTo(0, 0); }

  // 브라우저 뒤로 가기. 화면을 되살리는 일은 index.html의 handlePopState가 맡깁니다.
  function remember(method) {
    try { history[method]({ screen: 'retirement', retirementStep: step, retirementAnswers: Object.assign({}, answers) }, ''); } catch (e) { /* 기록을 못 쓰는 브라우저 */ }
  }
  function restore(entry) {
    answers = Object.assign({}, entry.retirementAnswers || {});
    step = Number(entry.retirementStep) || 0;
    openScreen();
  }
  function openScreen() {
    hero.hidden = true;
    ['quiz-screen', 'result-screen', 'edit-screen'].forEach(function (id) { if ($(id)) $(id).hidden = true; });
    screen.hidden = false;
    if (step >= QUESTIONS.length) { renderResult(); return; }
    $('retirement-result').hidden = true;
    $('retirement-quiz').hidden = false;
    renderQuestion();
  }
  window.ModuRetirement = { restore: restore };

  function goHome() {
    screen.hidden = true;
    hero.hidden = false;
    toTop();
    try { history.pushState({ screen: 'home' }, ''); } catch (e) { /* 기록을 못 쓰는 브라우저 */ }
  }
  function start() {
    answers = {};
    step = 0;
    openScreen();
    remember('pushState');
  }

  function renderQuestion() {
    var q = QUESTIONS[step];
    var value = answers[q.id] || '';
    $('retirement-back').textContent = step ? '← 이전' : '← 처음으로';
    $('retirement-progress').textContent = '질문 ' + (step + 1) + ' / ' + QUESTIONS.length;
    $('retirement-question-title').textContent = q.title;
    $('retirement-question-desc').textContent = q.desc;
    $('retirement-next').textContent = step === QUESTIONS.length - 1 ? '순서표 보기' : '다음';
    $('retirement-error').hidden = true;
    var html;
    if (q.id === 'reason') {
      html = q.options.map(function (o) {
        return '<label class="retirement-option"><input type="radio" name="retirement-answer" value="' + esc(o) + '"' + (o === value ? ' checked' : '') + '>' + esc(o) + '</label>';
      }).join('');
    } else if (q.id === 'sido') {
      html = '<div class="retirement-field"><select name="retirement-answer" aria-label="사는 곳"><option value="">선택해 주세요</option>' + q.options.map(function (o) {
        return '<option' + (o === value ? ' selected' : '') + '>' + esc(o) + '</option>';
      }).join('') + '</select></div>';
    } else if (q.id === 'date') {
      html = '<div class="retirement-field"><input type="date" name="retirement-answer" aria-label="퇴직한 날" value="' + esc(value) + '"></div>';
    } else {
      html = '<div class="retirement-field"><input type="number" inputmode="numeric" name="retirement-answer" aria-label="만 나이" placeholder="예: 58" value="' + esc(value) + '"></div>';
    }
    $('retirement-question-body').innerHTML = html;
    toTop();
  }

  function readAnswer() {
    var body = $('retirement-question-body');
    var el = body.querySelector('input[type=radio]') ? body.querySelector('input:checked') : body.querySelector('[name=retirement-answer]');
    return el ? el.value.trim() : '';
  }
  function problem(id, value) {
    if (id === 'date') {
      var d = parseDate(value);
      if (!d) return '퇴직한 날을 골라 주세요.';
      if (d.getFullYear() < 2000 || dayGap(d) > 366) return '퇴직한 날을 다시 확인해 주세요.';
    }
    if (id === 'reason' && !value) return '하나를 골라 주세요. 모르면 "잘 모름"을 고르면 돼요.';
    if (id === 'age' && !(/^\d+$/.test(value) && +value >= 15 && +value <= 100)) return '만 나이를 15~100 사이 숫자로 입력해 주세요.';
    if (id === 'sido' && !value) return '사는 곳을 골라 주세요.';
    return '';
  }
  function next() {
    var q = QUESTIONS[step];
    var value = readAnswer();
    var message = problem(q.id, value);
    if (message) {
      $('retirement-error').textContent = message;
      $('retirement-error').hidden = false;
      return;
    }
    answers[q.id] = value;
    remember('replaceState');
    step += 1;
    openScreen();
    remember('pushState');
  }
  function back() {
    history.back();
  }

  // 답에 맞게 고르고, 스스로 그만둔 분에게는 국민취업지원제도를 위로 올립니다.
  function visiblePlans() {
    var age = +answers.age;
    var list = plans.filter(function (p) {
      if (p.id === 'unemployment-credit' || p.id === 'pension-pause') return age < 60;
      if (p.id === 'middle-age-center') return age >= 40;
      if (p.id === 'job-support') return age <= 69;
      return true;
    }).map(function (p) {
      return p.id === 'job-support' && answers.reason === QUIT ? Object.assign({}, p, { group: 'now' }) : p;
    });
    return groups.reduce(function (all, g) { return all.concat(list.filter(function (p) { return p.group === g.id; })); }, []);
  }
  function deadlineHtml(p) {
    var from = parseDate(answers.date);
    var d = p.deadline;
    if (typeof d === 'string') return esc(d);
    var end = d.days ? addDays(from, d.days) : d.months ? addMonths(from, d.months) :
      d.nextMonthDay ? new Date(from.getFullYear(), from.getMonth() + 1, d.nextMonthDay) : new Date(from.getFullYear() + 1, 4, 31);
    var gap = dayGap(end);
    var left = gap > 0 ? gap + '일 남았어요' : gap === 0 ? '오늘까지예요' : p.overdue;
    return '<span class="retirement-date">' + (d.nextYearMay ? (from.getFullYear() + 1) + '년 5월 1일 ~ 31일' : dateText(end) + '까지') + '</span> · ' + esc(left) + (p.note ? '<br>' + esc(p.note) : '');
  }
  function stepHtml(p, number, done) {
    var checked = done[p.id] === true;
    var benefit = p.id === 'unemployment-benefit';
    return '<article class="retirement-step' + (checked ? ' is-done' : '') + '">' +
      '<div class="retirement-step-head"><h4>' + number + '. ' + esc(p.title) + '</h4></div>' +
      '<p class="retirement-why">' + esc(p.why) + '</p>' +
      '<p class="retirement-deadline"><strong>기한</strong> ' + deadlineHtml(p) + '</p>' +
      (benefit && answers.reason !== FORCED ? '<p class="retirement-caution">' + (answers.reason === QUIT ? '스스로 그만두면 못 받는 경우가 많아요. 예외도 있으니 고용센터(1350)에 먼저 확인하세요.' : '받을 수 있는지 고용센터(1350)에서 먼저 확인하세요.') + '</p>' : '') +
      (benefit ? '<p class="retirement-meta"><strong>어디서</strong> ' + esc(answers.sido) + ' 지역 고용센터</p>' : '') +
      '<p class="retirement-meta"><strong>문의</strong> ' + esc(p.tel) + '</p>' +
      '<div class="retirement-step-foot"><label class="retirement-done"><input type="checkbox" data-plan="' + esc(p.id) + '"' + (checked ? ' checked' : '') + '>했어요</label>' +
      '<a class="retirement-official" href="' + esc(p.url) + '" target="_blank" rel="noopener">공식 사이트 열기<span class="sr-only"> (새 창)</span></a></div>' +
      '</article>';
  }
  function progressText() {
    var done = loadDone();
    var list = visiblePlans();
    return list.filter(function (p) { return done[p.id] === true; }).length + ' / ' + list.length + '개 했어요';
  }
  function renderResult() {
    var done = loadDone();
    var list = visiblePlans();
    var number = 0;
    $('retirement-quiz').hidden = true;
    $('retirement-result').hidden = false;
    $('retirement-summary').textContent = '위에서부터 하나씩 하면 돼요. 최종 자격과 기한은 공식 기관에서 확인하세요. (내용 확인일 ' + String(window.RETIREMENT_CHECKED_ON || '').replace(/-/g, '.') + ')';
    $('retirement-steps').innerHTML = '<p class="retirement-progress-line" id="retirement-count" aria-live="polite">' + progressText() + '</p>' + groups.map(function (g) {
      var items = list.filter(function (p) { return p.group === g.id; });
      if (!items.length) return '';
      return '<section class="retirement-group"><h3>' + esc(g.title) + '</h3><p>' + esc(g.desc) + '</p>' + items.map(function (p) { number += 1; return stepHtml(p, number, done); }).join('') + '</section>';
    }).join('');
    $('retirement-warning').innerHTML = notes.map(function (n) {
      return '<h3>' + esc(n.title) + '</h3><p>' + esc(n.text) + '</p>';
    }).join('');
    toTop();
  }

  // 나이, 퇴직일, 사는 곳, 계산한 날짜는 넣지 않습니다.
  function shareText() {
    return ['[모두의 내일] 퇴직 후 순서대로 할 일'].concat(visiblePlans().map(function (p, i) {
      return (i + 1) + '. ' + p.title + (p.url ? '\n' + p.url : '');
    }), ['자격과 기한은 공식 기관에서 꼭 확인하세요.']).join('\n\n');
  }
  function flash(message) {
    var button = $('retirement-share');
    button.textContent = message;
    setTimeout(function () { button.textContent = '가족에게 보내기'; }, 2500);
  }
  function oldCopy(text) {
    var area = document.createElement('textarea');
    area.value = text;
    document.body.appendChild(area);
    area.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (e) { /* 복사 불가 */ }
    area.remove();
    flash(ok ? '복사했어요. 붙여넣어 보내세요' : '복사하지 못했어요');
  }
  function copy(text) {
    if (!navigator.clipboard) { oldCopy(text); return; }
    navigator.clipboard.writeText(text).then(function () { flash('복사했어요. 붙여넣어 보내세요'); }, function () { oldCopy(text); });
  }
  function share() {
    var text = shareText();
    if (!navigator.share) { copy(text); return; }
    navigator.share({ title: '퇴직 후 할 일', text: text }).catch(function (e) { if (e.name !== 'AbortError') copy(text); });
  }

  // 다른 메뉴와 같은 모양(mode-button)이라, 기존 질문이 같이 열리지 않게 먼저 처리합니다.
  document.addEventListener('click', function (event) {
    if (!event.target.closest('#retirement-start')) return;
    event.preventDefault();
    event.stopPropagation();
    start();
  }, true);
  $('retirement-next').addEventListener('click', next);
  $('retirement-back').addEventListener('click', back);
  $('retirement-question-body').addEventListener('keydown', function (event) {
    if (event.key === 'Enter') { event.preventDefault(); next(); }
  });
  $('retirement-steps').addEventListener('change', function (event) {
    var id = event.target.dataset.plan;
    if (!id) return;
    var done = loadDone();
    done[id] = event.target.checked;
    saveDone(done);
    event.target.closest('.retirement-step').classList.toggle('is-done', event.target.checked);
    $('retirement-count').textContent = progressText();
  });
  $('retirement-share').addEventListener('click', share);
  $('retirement-print').addEventListener('click', function () { window.print(); });
  var home = document.createElement('button');
  home.type = 'button';
  home.className = 'ghost';
  home.id = 'retirement-home';
  home.textContent = '처음으로';
  home.addEventListener('click', goHome);
  screen.querySelector('.retirement-actions').appendChild(home);
})();
