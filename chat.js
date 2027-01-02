// 혜택이 대화창. 서버(혜택이-시작.bat)로 열었고 인증키가 있을 때만 나타납니다. 파일을 그냥 열면 예전과 똑같습니다.
(function () {
  'use strict';
  if (!/^https?:$/.test(location.protocol) || !window.ModuAssistant || !window.HTMLDialogElement) return;
  var agreed = false;
  var history = [];
  var about = null;      // 지금 물어보는 혜택 (자격 판단 결과)
  var waiting = null;
  var ai = { name: 'AI', company: '' };
  var panel = null;
  var opener = null;

  function esc(v) { return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function $(s) { return panel.querySelector(s); }

  async function sendToServer(request) {
    var response = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, signal: request.signal, body: JSON.stringify({ context: request.context, messages: request.messages, final: request.final }) });
    var json = await response.json().catch(function () { return {}; });
    if (!response.ok) { var error = new Error(json.error || '답을 받지 못했어요. 잠시 뒤에 다시 물어봐 주세요.'); error.friendly = true; throw error; }
    return json;
  }

  function build() {
    panel = document.createElement('dialog');
    panel.className = 'chat';
    panel.setAttribute('aria-labelledby', 'chat-title');
    panel.innerHTML = '<div class="chat-head"><img src="images/mascot.webp" alt=""><div><h2 id="chat-title">혜택이 상담</h2><p>AI가 공공데이터를 찾아 답해요</p></div><button type="button" class="chat-close" aria-label="상담 닫기">×</button></div>' +
      '<p class="chat-about" hidden></p><div class="chat-log" role="log" aria-live="polite" tabindex="0" aria-label="대화 내용"></div>' +
      '<div class="chat-consent"><h3>시작하기 전에 확인해 주세요</h3><ul><li>혜택이는 사람이 아니라 <b>AI</b>예요. 틀릴 수 있으니 신청 전에 담당 기관에서 꼭 확인하세요.</li><li>질문과 내 조건(나이, 지역, 소득 구간, 관심사, 상황)이 답을 만들기 위해 <b class="chat-company"></b>로 전달돼요.</li><li>이름, 주민등록번호, 전화번호, 계좌번호는 적지 마세요.</li></ul><button type="button" class="primary" data-chat-agree>동의하고 시작하기</button></div>' +
      '<form class="chat-form" hidden><label for="chat-input" class="sr-only">혜택이에게 물어보기</label><textarea id="chat-input" rows="1" maxlength="500" placeholder="예: 월세 지원 받을 수 있어요?"></textarea><button type="submit" class="primary">보내기</button></form>' +
      '<p class="chat-foot" hidden>이 사이트는 대화를 저장하지 않아요. <button type="button" data-chat-clear>대화 지우기</button></p>';
    document.body.appendChild(panel);
    $('.chat-company').textContent = ai.company + '의 ' + ai.name;
    panel.addEventListener('keydown', function (event) { event.stopPropagation(); });
    panel.addEventListener('click', onClick);
    panel.addEventListener('close', function () { if (opener && document.contains(opener)) opener.focus(); });
    $('.chat-form').addEventListener('submit', function (event) { event.preventDefault(); question($('#chat-input').value); });
    $('#chat-input').addEventListener('keydown', function (event) {
      // 한글을 조합하는 중의 Enter는 보내지 않습니다.
      if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) { event.preventDefault(); question(event.target.value); }
    });
  }
  function onClick(event) {
    var t = event.target;
    if (t.closest('.chat-close')) { panel.close(); return; }
    if (t.closest('[data-chat-agree]')) { agreed = true; show(); $('#chat-input').focus(); return; }
    if (t.closest('[data-chat-clear]')) { stop(); history = []; $('.chat-log').innerHTML = ''; show(); $('#chat-input').focus(); return; }
    if (t.closest('[data-chat-stop]')) { stop(); return; }
    if (t.closest('[data-chat-about]')) { about = null; show(); return; }
    var ready = t.closest('[data-chat-ask]');
    if (ready) question(ready.dataset.chatAsk);
  }
  function show() {
    $('.chat-consent').hidden = agreed;
    $('.chat-log').hidden = !agreed;
    $('.chat-form').hidden = !agreed;
    $('.chat-foot').hidden = !agreed;
    var line = $('.chat-about');
    line.hidden = !about || !agreed;
    line.innerHTML = about ? '<b>' + esc(about.benefit.name) + '</b>에 대해 물어보는 중 <button type="button" data-chat-about>다른 것 묻기</button>' : '';
    if (agreed && !history.length && !$('.chat-log').children.length) {
      var chips = about ? ['쉽게 설명해 주세요', '제가 받을 수 있어요?', '어떻게 신청해요?'] : ['제가 받을 만한 혜택 알려 주세요', '퇴사했는데 뭐부터 해야 해요?', '월세 지원이 있어요?'];
      add('bot', '<p>안녕하세요, 혜택이예요! 궁금한 걸 편하게 물어보세요.</p><div class="chat-chips">' + chips.map(function (c) { return '<button type="button" data-chat-ask="' + esc(c) + '">' + esc(c) + '</button>'; }).join('') + '</div>');
    }
  }
  function add(who, html) {
    var item = document.createElement('div');
    item.className = 'chat-msg ' + who;
    item.innerHTML = html;
    $('.chat-log').appendChild(item);
    $('.chat-log').scrollTop = $('.chat-log').scrollHeight;
    return item;
  }
  function stop() { if (waiting) { waiting.abort(); waiting = null; } }
  function answerHtml(a) {
    var seen = {};
    return '<p class="chat-text">' + esc(a.text) + '</p>' +
      (a.citations.length ? '<div class="chat-source"><b>출처</b><ul>' + a.citations.map(function (c) {
        var head = seen[c.id] ? '' : '<strong>' + esc(c.name) + '</strong><small>' + esc([c.agency, c.checkedOn ? '자료 ' + c.checkedOn.replace(/-/g, '.') : ''].filter(Boolean).join(' · ')) + '</small>' + (c.url ? '<a href="' + esc(c.url) + '" target="_blank" rel="noopener">공식 페이지 열기<span class="sr-only"> (새 창)</span></a>' : '');
        seen[c.id] = 1;
        return '<li>' + head + '<q>' + esc(c.field) + ': ' + esc(c.quote.length > 120 ? c.quote.slice(0, 120) + '…' : c.quote) + '</q></li>';
      }).join('') + '</ul></div>' : '') +
      '<p class="chat-notice' + (a.grounded ? '' : ' warn') + '">' + esc(a.notice) + '</p>' +
      (a.questions[0] ? '<p class="chat-next">' + esc(a.questions[0]) + '</p>' : '');
  }
  async function question(raw) {
    var text = String(raw || '').trim();
    if (!text || waiting) return;
    var input = $('#chat-input');
    input.value = '';
    add('me', '<p>' + esc(text) + '</p>');
    var box = add('bot wait', '<p>자료를 찾고 있어요<span class="chat-dots" aria-hidden="true">...</span></p><button type="button" data-chat-stop>그만두기</button>');
    var control = new AbortController();
    waiting = control;
    $('.chat-form .primary').disabled = true;
    try {
      var a = await window.ModuAssistant.ask(text, { history: history, result: about, signal: control.signal });
      if (control.signal.aborted) return;
      history.push({ role: 'user', text: text }, { role: 'assistant', text: a.text + (a.questions[0] ? '\n' + a.questions[0] : '') });
      box.className = 'chat-msg bot';
      box.innerHTML = answerHtml(a);
      box.scrollIntoView({ block: 'nearest' });
    } catch (error) {
      box.className = 'chat-msg bot';
      box.innerHTML = '<p>' + (control.signal.aborted ? '그만뒀어요.' : esc(error.friendly ? error.message : '연결이 끊겼어요. 까만 창(혜택이-시작)이 켜져 있는지 확인해 주세요.')) + '</p>' + (control.signal.aborted ? '' : '<button type="button" data-chat-ask="' + esc(text) + '">다시 물어보기</button>');
    } finally {
      if (waiting === control) waiting = null;
      $('.chat-form .primary').disabled = false;
      if (panel.open) input.focus();
    }
  }
  function open(result, button) {
    if (!panel) build();
    opener = button;
    if (result && (!about || about.benefit !== result.benefit)) { stop(); history = []; $('.chat-log').innerHTML = ''; }
    about = result || about;
    show();
    panel.showModal();
    if (agreed) $('#chat-input').focus();
  }

  fetch('/api/status').then(function (r) { return r.ok ? r.json() : null; }).then(function (status) {
    if (!status || !status.ready) return;
    ai = status;
    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'chat-open';
    button.innerHTML = '<img src="images/mascot.webp" alt=""><span>혜택이에게 물어보기</span>';
    button.addEventListener('click', function () { about = null; open(null, button); });
    document.body.appendChild(button);
    document.body.classList.add('has-chat');
    var note = document.querySelector('footer p');
    if (note) note.textContent += ' 혜택이 상담을 쓸 때만, 동의한 뒤에 질문과 내 조건이 ' + ai.company + '로 전달돼요.';
    window.ModuAssistant.register({
      name: ai.name, send: sendToServer,
      mount: function (slot, api) {
        slot.innerHTML = '<button type="button" class="chat-slot"><img src="images/mascot.webp" alt=""><span><b>이 혜택, 혜택이에게 물어보기</b><small>어려운 조건을 쉽게 풀어 드려요</small></span></button>';
        slot.firstChild.addEventListener('click', function (event) { open(api.result, event.currentTarget); });
      }
    });
  }).catch(function () { /* 서버 없이 연 경우: 상담 없이 그대로 씁니다 */ });
})();
