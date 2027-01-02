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
  // 어르신이 직접 신청하는 공고만 남깁니다. 합격자 발표, 기관 모집, 직원 채용은 뺍니다.
  var FOR_SENIOR = /노인|어르신|시니어|실버|소일거리|환경지킴이/;
  var NOT_FOR = /합격|선정|수행기관(?!\s*참여자)|위탁|보조금|담당자|직원|전담|사회복지사|생활지원사|수행인력|취업지원센터/;
  function usable(job) {
    var old = String(job.title).match(/20\d\d/);
    return FOR_SENIOR.test(job.title) && !NOT_FOR.test(job.title) && !(old && Number(old[0]) < new Date().getFullYear());
  }
  function card(job) {
    var link = /^https?:\/\//.test(job.url || '') ? job.url : '';
    return '<article class="sjp-card"><div class="sjp-head"><h4 class="sjp-title">' + esc(job.title) + '</h4><span class="sjp-badge">일자리 공고</span></div>' +
      '<p class="sjp-org">' + esc([job.agency, job.sigungu && String(job.agency).indexOf(job.sigungu) === -1 ? job.sigungu : ''].filter(Boolean).join(' · ')) + '</p>' +
      (job.date ? '<p class="sjp-date">올라온 날 ' + esc(job.date.replace(/-/g, '.')) + '</p>' : '') +
      (link ? '<div class="sjp-foot"><a class="sjp-official" href="' + esc(link) + '" target="_blank" rel="noopener">공고 보기</a></div>' : '<p class="sjp-date">' + esc(job.sigungu || job.region) + ' 누리집이나 주민센터에서 이 제목으로 찾아보세요.</p>') + '</article>';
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
      if (!usable(job)) return false;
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
