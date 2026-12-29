// 우리 지역 노인일자리 공고. 미리 받아 둔 senior-jobs.js를 보여 줍니다. 인증키는 여기에 넣지 않습니다.
(function () {
  'use strict';
  var box = null;
  var shown = 5;
  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function card(job) {
    var link = /^https?:\/\//.test(job.url || '') ? job.url : '';
    return '<article class="sjp-card"><div class="sjp-head"><h4 class="sjp-title">' + esc(job.title) + '</h4><span class="sjp-badge">일자리 공고</span></div>' +
      '<p class="sjp-org">' + esc([job.agency, job.sigungu && String(job.agency).indexOf(job.sigungu) === -1 ? job.sigungu : ''].filter(Boolean).join(' · ')) + '</p>' +
      (job.date ? '<p class="sjp-date">올라온 날 ' + esc(job.date.replace(/-/g, '.')) + '</p>' : '') +
      (link ? '<div class="sjp-foot"><a class="sjp-official" href="' + esc(link) + '" target="_blank" rel="noopener">공고 보기</a></div>' : '') + '</article>';
  }
  function show(mode, answers) {
    if (box) box.hidden = true;
    var data = window.SENIOR_JOBS;
    var age = Number(answers && answers.age);
    if (!data || !Array.isArray(data.jobs) || !(mode === 'parents' || (mode === '5060' && age >= 60))) return;
    var limit = new Date();
    limit.setDate(limit.getDate() - 90);
    var since = limit.getFullYear() + '-' + ('0' + (limit.getMonth() + 1)).slice(-2) + '-' + ('0' + limit.getDate()).slice(-2);
    var jobs = data.jobs.filter(function (job) {
      return job.region === answers.sido && (!job.sigungu || job.sigungu === answers.sigungu) && (!job.date || job.date >= since);
    }).sort(function (a, b) {
      return (b.sigungu ? 1 : 0) - (a.sigungu ? 1 : 0) || String(b.date).localeCompare(String(a.date));
    });
    if (!jobs.length) return;
    if (!box) {
      box = document.createElement('section');
      box.id = 'senior-jobs-section';
      box.className = 'senior-jobs';
      document.getElementById('browse-title').before(box);
      box.addEventListener('click', function (event) {
        if (event.target.closest('.more-button')) { shown += 5; box.redraw(); }
      });
    }
    shown = 5;
    function draw() {
      box.innerHTML = '<h3 class="senior-section-title">우리 지역 노인일자리 공고 ' + jobs.length + '개</h3>' +
        '<p class="senior-section-desc">최근 90일 안에 올라온 공고예요. 이미 마감됐을 수 있으니 공고에서 접수 기간을 확인하세요. (자료 받은 날 ' + esc(String(data.checkedOn).replace(/-/g, '.')) + ')</p>' +
        '<div class="sjp-list">' + jobs.slice(0, shown).map(card).join('') + '</div>' +
        (jobs.length > shown ? '<button type="button" class="more-button">공고 더 보기</button>' : '');
    }
    box.redraw = draw;
    draw();
    box.hidden = false;
  }
  window.ModuSenior = { show: show };
})();
