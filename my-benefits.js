// 나의 혜택 관리. 상태는 사용자가 직접 적는 메모이고, 이 브라우저에만 저장합니다. 기관의 실제 결과와는 상관없습니다.
(function () {
  'use strict';
  var KEY = 'modu-my-v1';
  var STATUS = [
    { id: 'interest', name: '관심 혜택' },
    { id: 'prepare', name: '신청 준비 중' },
    { id: 'applied', name: '신청 완료' },
    { id: 'selected', name: '선정 완료' },
    { id: 'rejected', name: '미선정' }
  ];
  var NOTE = '이 상태는 내가 직접 적는 메모예요. 실제 신청·선정 결과는 담당 기관에서 확인하세요.';
  var known = {};
  var filter = 'all';
  var canSave = true;
  var store = read();

  function read() {
    try {
      var data = JSON.parse(localStorage.getItem(KEY) || 'null');
      return data && data.items ? data : { items: {} };
    } catch (error) { return { items: {} }; }
  }
  function write() { try { localStorage.setItem(KEY, JSON.stringify(store)); canSave = true; } catch (error) { canSave = false; } }
  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function has(key) { return Object.prototype.hasOwnProperty.call(store.items, key); }
  function get(key) { return has(key) ? store.items[key].status : ''; }
  function nameOf(id) { return (STATUS.filter(function (s) { return s.id === id; })[0] || { name: '' }).name; }
  function today() { return window.ModuSchedule.iso(new Date()); }
  function know(key, info) { known[key] = info; return key; }

  function set(key, status) {
    if (!status) delete store.items[key];
    else if (nameOf(status)) {
      var before = has(key) ? store.items[key] : {};
      var info = known[key] || before;
      store.items[key] = { status: status, changed: today(), name: info.name || before.name || '', agency: info.agency || before.agency || '', url: info.url || before.url || '', end: info.end || '', from: info.from || before.from || 'adult' };
    }
    write();
    refresh();
    document.dispatchEvent(new CustomEvent('modu-my', { detail: { key: key } }));
  }
  // 예전 버전에서 저장한 혜택과 체크리스트를 한 번만 옮겨 옵니다.
  function adopt(savedKeys) {
    if (store.adopted) return;
    (savedKeys || []).forEach(function (key) { if (!has(key) && known[key]) { store.items[key] = Object.assign({ status: 'interest', changed: today() }, known[key]); } });
    Object.keys(known).forEach(function (key) {
      if (window.ModuPrepare.percent(key) > 0 && (!has(key) || get(key) === 'interest')) store.items[key] = Object.assign({ status: 'prepare', changed: today() }, known[key]);
    });
    store.adopted = true;
    write();
  }

  function controlHtml(key) {
    var now = get(key);
    return '<section class="my-control" data-my-control="' + esc(key) + '" aria-label="나의 진행 상태"><h3>나의 진행 상태</h3><div class="my-steps" role="group">' + STATUS.map(function (s) {
      return '<button type="button" data-my-set="' + s.id + '" data-my-key="' + esc(key) + '" aria-pressed="' + (s.id === now) + '">' + s.name + '</button>';
    }).join('') + '</div><p class="my-note">' + NOTE + (now ? ' <button type="button" class="my-clear" data-my-set="" data-my-key="' + esc(key) + '">기록 지우기</button>' : '') + '</p></section>';
  }
  function chipHtml(key) {
    var now = get(key);
    var p = window.ModuPrepare.percent(key);
    return '<span class="my-chip ' + now + '" data-my-chip="' + esc(key) + '"' + (now && now !== 'interest' ? '' : ' hidden') + '>' + esc(nameOf(now)) + (now === 'prepare' && p ? ' ' + p + '%' : '') + '</span>';
  }
  function itemHtml(key) {
    var item = store.items[key];
    var p = window.ModuPrepare.percent(key);
    var end = item.end ? item.end.split('-') : null;
    var left = end ? Math.round((new Date(+end[0], end[1] - 1, +end[2]) - new Date(new Date().setHours(0, 0, 0, 0))) / 86400000) : null;
    var waiting = item.status === 'interest' || item.status === 'prepare';
    var link = /^https?:\/\//.test(item.url) ? item.url : '';
    return '<li class="my-item"><div class="my-item-head"><strong>' + esc(item.name || '이름을 찾지 못한 혜택') + '</strong>' +
      (waiting && left !== null && left >= 0 && left <= 365 ? '<span class="rc-day' + (left <= 7 ? ' soon' : '') + '">' + (left ? 'D-' + left : '오늘 마감') + '</span>' : '') + '</div>' +
      '<p class="my-item-sub">' + esc(item.agency) + ' · ' + esc(item.changed.replace(/-/g, '.')) + '에 바꿈</p>' +
      (waiting ? '<div class="my-progress"><span class="my-bar" role="progressbar" aria-label="신청 준비 진행률" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + p + '"><i style="width:' + p + '%"></i></span><b>준비 ' + p + '%</b></div>' : '') +
      '<div class="my-item-foot"><label><span>내 상태</span><select data-my-select="' + esc(key) + '">' + STATUS.map(function (s) { return '<option value="' + s.id + '"' + (s.id === item.status ? ' selected' : '') + '>' + s.name + '</option>'; }).join('') + '<option value="">목록에서 빼기</option></select></label>' +
      (waiting && known[key] && known[key].open ? '<button type="button" class="primary" data-my-open="' + esc(key) + '">' + (p === 100 ? '신청하러 가기' : p ? '이어서 준비' : '신청 준비하기') + '</button>' :
        link ? '<a class="my-link" href="' + esc(link) + '" target="_blank" rel="noopener">' + (waiting ? '공식 페이지 보기' : '기관에서 결과 확인') + '<span class="sr-only"> (새 창)</span></a>' : '') + '</div></li>';
  }
  function listHtml() {
    var keys = Object.keys(store.items);
    var order = STATUS.map(function (s) { return s.id; });
    var count = function (id) { return keys.filter(function (k) { return get(k) === id; }).length; };
    if (filter !== 'all' && !count(filter)) filter = 'all';
    if (!keys.length) return '<div class="my-empty"><p><b>아직 담은 혜택이 없어요.</b><br>마음에 드는 혜택에서 ‘신청 준비하기’나 ‘관심’을 눌러 보세요.</p></div>';
    var shown = keys.filter(function (k) { return filter === 'all' || get(k) === filter; }).sort(function (a, b) {
      var rank = { prepare: 0, interest: 1, applied: 2, selected: 3, rejected: 4 };
      return rank[get(a)] - rank[get(b)] || String(store.items[a].end || '9').localeCompare(String(store.items[b].end || '9'));
    });
    return '<div class="my-tabs" role="group" aria-label="상태별로 보기"><button type="button" data-my-filter="all" aria-pressed="' + (filter === 'all') + '">전체 ' + keys.length + '</button>' + order.map(function (id) {
      var n = count(id);
      return '<button type="button" data-my-filter="' + id + '" aria-pressed="' + (filter === id) + '"' + (n ? '' : ' disabled') + '>' + nameOf(id) + ' ' + n + '</button>';
    }).join('') + '</div><ul class="my-list">' + shown.map(itemHtml).join('') + '</ul><p class="my-note">' + NOTE + ' ' + (canSave ? '이 브라우저에만 저장돼요.' : '이 브라우저에서는 저장할 수 없어서 창을 닫으면 지워져요.') + '</p>';
  }
  function each(selector, fn) { Array.prototype.forEach.call(document.querySelectorAll(selector), fn); }
  function refresh() {
    each('[data-my-list]', function (box) {
      var active = document.activeElement;
      var back = box.contains(active) ? active.dataset.mySelect ? '[data-my-select="' + CSS.escape(active.dataset.mySelect) + '"]' : active.dataset.myFilter ? '[data-my-filter="' + active.dataset.myFilter + '"]' : '' : '';
      box.innerHTML = listHtml();
      var target = back && box.querySelector(back);
      if (target) target.focus({ preventScroll: true });
    });
    each('[data-my-control]', function (box) {
      var key = box.dataset.myControl;
      var focused = box.contains(document.activeElement) ? document.activeElement.dataset.mySet : null;
      box.outerHTML = controlHtml(key);
      if (focused !== null) {
        var button = document.querySelector('[data-my-control="' + CSS.escape(key) + '"] [data-my-set="' + (focused || 'interest') + '"]');
        if (button) button.focus({ preventScroll: true });
      }
    });
    each('[data-my-chip]', function (chip) { chip.outerHTML = chipHtml(chip.dataset.myChip); });
  }

  document.addEventListener('click', function (event) {
    var button = event.target.closest('[data-my-set]');
    if (button) { set(button.dataset.myKey, button.dataset.mySet); return; }
    button = event.target.closest('[data-my-filter]');
    if (button) { filter = button.dataset.myFilter; refresh(); return; }
    button = event.target.closest('[data-my-open]');
    if (button && known[button.dataset.myOpen] && known[button.dataset.myOpen].open) known[button.dataset.myOpen].open(button);
  });
  document.addEventListener('change', function (event) {
    if (event.target.matches('[data-my-select]')) set(event.target.dataset.mySelect, event.target.value);
  });
  // 체크리스트를 시작하면 '신청 준비 중'으로 바꿉니다. 이미 신청했다고 적은 것은 건드리지 않습니다.
  document.addEventListener('modu-prepare', function (event) {
    var key = event.detail && event.detail.key;
    if (key && window.ModuPrepare.percent(key) > 0 && (!get(key) || get(key) === 'interest')) set(key, 'prepare');
    else refresh();
  });
  window.ModuMy = { STATUS: STATUS, get: get, set: set, count: function () { return Object.keys(store.items).length; }, know: know, adopt: adopt, nameOf: nameOf, controlHtml: controlHtml, chipHtml: chipHtml, listHtml: listHtml, refresh: refresh };
})();
