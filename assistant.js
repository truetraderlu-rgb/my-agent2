// 혜택이(AI 상담)의 화면 쪽 기능: 공공데이터 검색, 자격 확인, 개인정보 가리기, 출처 검사.
// 어떤 AI를 쓰는지는 모릅니다. 대화창은 chat.js, AI 연결은 server.js와 ai-claude.js가 맡습니다.
(function () {
  'use strict';
  var SHARED = window.ModuAssistantRules;
  var VERSION = SHARED.version;
  var FIELDS = SHARED.fields;
  var provider = null;
  var site = { check: null, answers: null };

  // ── 공공데이터 도구
  function all() { return (window.BENEFITS || []).concat(window.CHILD_BENEFITS || []); }
  function find(id) { return all().filter(function (b) { return String(b.id) === String(id); })[0] || null; }
  function clean(v) { return v && v !== '확인 필요' ? String(v) : ''; }
  function source(b) {
    return { id: String(b.id), name: b.name, agency: clean(b.agency), url: /^https?:\/\//.test(b.officialUrl || '') ? b.officialUrl : '', checkedOn: clean(b.checkedOn) || window.BENEFITS_COLLECTED_ON || '' };
  }
  function search(input) {
    var words = String(input.query || '').toLowerCase().split(/\s+/).filter(function (w) { return w.length > 1; }).slice(0, 8);
    if (!words.length) return { results: [] };
    var a = (site.answers && site.answers()) || {};
    var place = String(input.region || [a.sido, a.sigungu].filter(Boolean).join(' ')).split(/\s+/).filter(Boolean);
    var nearby = function (b) {
      if (!place.length || !b.region || b.region === '전국') return true;
      if (b.region.indexOf(place[0].slice(0, 2)) === -1 && place[0].indexOf(b.region) === -1) return false;
      return !b.sigungu || !place[1] || b.sigungu === place[1];
    };
    var seen = {};
    var list = all().filter(nearby).map(function (b) {
      var name = String(b.name || '').toLowerCase();
      var body = [b.summary, b.target, b.support].join(' ').toLowerCase();
      var score = words.reduce(function (sum, w) { return sum + (name.indexOf(w) !== -1 ? 5 : 0) + (body.indexOf(w) !== -1 ? 1 : 0); }, 0);
      var when = score ? window.ModuSchedule.read(b) : null;
      return { b: b, when: when, score: score && when.state === 'closed' ? score - 4 : score };
    }).filter(function (r) { return r.when && !window.ModuFilter.isPastYear(r.b); }).sort(function (a, b) { return b.score - a.score; }).filter(function (r) { var k = String(r.b.id); if (seen[k]) return false; seen[k] = 1; return true; });
    return { results: list.slice(0, Math.min(10, Math.max(1, Number(input.limit) || 5))).map(function (r) { return Object.assign(source(r.b), { summary: clean(r.b.summary).slice(0, 160), status: r.when.state, region: [r.b.region, r.b.sigungu].filter(Boolean).join(' ') || '확인 필요' }); }) };
  }
  function detail(input) {
    var b = find(input.id);
    if (!b) return { error: '자료에서 찾지 못했어요' };
    var out = { source: source(b), status: window.ModuSchedule.read(b).state, fields: {} };
    Object.keys(FIELDS).forEach(function (k) { out.fields[k] = (clean(b[k]) || '확인 필요').slice(0, 1500); });
    return out;
  }
  function analysis(result) {
    return { checks: result.checks.map(function (c) { return { label: c.label, result: c.result, why: c.why || '' }; }), toCheck: (result.target.asks || []).slice(), except: (result.target.except || []).slice() };
  }
  function check(input) {
    var b = find(input.id);
    if (!b) return { error: '자료에서 찾지 못했어요' };
    var result = site.check ? site.check(b) : null;
    return result ? Object.assign({ source: source(b) }, analysis(result)) : { error: '내 조건을 먼저 골라야 확인할 수 있어요' };
  }
  function runTool(name, input) {
    try {
      if (name === 'search_benefits') return search(input || {});
      if (name === 'get_benefit') return detail(input || {});
      if (name === 'check_eligibility') return check(input || {});
    } catch (error) { return { error: '자료를 읽지 못했어요' }; }
    return { error: '없는 도구예요: ' + name };
  }

  // ── 개인정보 가리기. AI에 보내기 전에 꼭 거칩니다.
  function mask(text) {
    return String(text || '').slice(0, 1000)
      .replace(/\d{6}\s*[-–]?\s*[1-8]\d{6}/g, '[가림]')
      .replace(/01[016-9][-.\s]?\d{3,4}[-.\s]?\d{4}/g, '[가림]')
      .replace(/[\w.+-]+@[\w-]+\.[\w.]+/g, '[가림]')
      .replace(/\d{2,6}[-\s]\d{2,6}[-\s]\d{4,8}/g, '[가림]');
  }
  function context(result) {
    var a = (site.answers && site.answers()) || {};
    return {
      version: VERSION,
      benefit: result ? detail({ id: result.benefit.id }) : null,
      answers: { age: a.age || '', region: [a.sido, a.sigungu].filter(Boolean).join(' '), income: a.income || '', status: a.status || '', interest: [].concat(a.interest || []), situation: [].concat(a.custom || []), children: a.children || [] },
      analysis: result ? analysis(result) : null
    };
  }

  // ── 출처 검사. 인용한 글이 실제 자료에 있는 것만 남기고, 링크는 AI가 쓴 것이 아니라 우리 자료의 것을 씁니다.
  function squash(v) { return String(v || '').replace(/\s+/g, ''); }
  function verify(list) {
    return (Array.isArray(list) ? list : []).map(function (c) {
      var b = c && find(c.benefitId);
      if (!b || !FIELDS[c.field] || squash(c.quote).length < 4 || squash(b[c.field]).indexOf(squash(c.quote)) === -1) return null;
      return Object.assign(source(b), { field: FIELDS[c.field], quote: String(c.quote) });
    }).filter(Boolean);
  }
  function finish(reply) {
    var citations = verify(reply.citations);
    return {
      text: String(reply.text || ''), citations: citations, grounded: citations.length > 0,
      questions: (Array.isArray(reply.questions) ? reply.questions : []).map(String).slice(0, 3),
      notice: citations.length ? '공공데이터를 바탕으로 한 안내예요. 최종 자격은 담당 기관에서 확인하세요.' : '공식 자료에서 근거를 찾지 못했어요. 담당 기관에 확인하세요.'
    };
  }
  // 질문 하나에 답하기. AI가 도구를 부르면 자료를 찾아 돌려주고, 최대 maxRounds번까지 반복합니다.
  async function ask(question, options) {
    options = options || {};
    if (!provider || !provider.send) throw new Error('연결된 AI가 없어요');
    var messages = (options.history || []).slice(-8).map(function (m) { return { role: m.role === 'assistant' ? 'assistant' : 'user', text: mask(m.text) }; });
    messages.push({ role: 'user', text: mask(question) });
    for (var round = 0; round < SHARED.maxRounds; round += 1) {
      var reply = await provider.send({ version: VERSION, context: context(options.result), final: round === SHARED.maxRounds - 1, messages: messages.slice(), signal: options.signal });
      if (!reply || !Array.isArray(reply.toolCalls) || !reply.toolCalls.length) return finish(reply || {});
      messages.push({ role: 'assistant', text: String(reply.text || ''), toolCalls: reply.toolCalls, raw: reply.raw });
      messages.push({ role: 'tool', results: reply.toolCalls.map(function (call) { return { id: call.id, name: call.name, output: runTool(call.name, call.input) }; }) });
    }
    return finish({});
  }

  window.ModuAssistant = {
    version: VERSION,
    // 연결 모듈: { name, send(request) → Promise<{ text, citations, questions, toolCalls }>, mount(slot, api) }
    register: function (value) { provider = value && (typeof value.send === 'function' || typeof value.mount === 'function') ? value : null; return !!provider; },
    ready: function () { return !!provider; },
    // index.html이 자격 판단 기능과 내 조건을 알려 줍니다.
    connect: function (value) { site = value; },
    runTool: runTool, mask: mask, context: context, ask: ask,
    // 상세 화면이 열릴 때 부릅니다. 화면(mount)이 없는 연결이면 자리를 열지 않습니다.
    show: function (slot, result) {
      if (!slot) return;
      slot.innerHTML = '';
      slot.hidden = !(provider && provider.mount);
      if (!slot.hidden) try { provider.mount(slot, { result: result, context: context(result), ask: function (question, options) { return ask(question, Object.assign({}, options, { result: result })); } }); } catch (error) { slot.hidden = true; }
    }
  };
})();
