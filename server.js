#!/usr/bin/env node
'use strict';
// 혜택이(AI 상담)를 켜는 작은 서버. 실행: 혜택이-시작.bat을 더블클릭하거나 node server.js
// 이 컴퓨터에서만 열립니다. 인증키는 .env에만 두고 화면이나 기록에 보여 주지 않습니다.
const http = require('http');
const fs = require('fs');
const path = require('path');
const readline = require('readline');
const { spawn } = require('child_process');

process.chdir(__dirname);
loadEnv();
const ai = require('./ai-claude.js');
const PORT = Number(process.env.PORT) || 5757;
const DAILY = Number(process.env.AI_DAILY_LIMIT) || 300;
const PER_MINUTE = 30;
const ORIGIN = `http://localhost:${PORT}`;
let key = String(process.env[ai.keyName] || '').trim();

// 화면에 필요한 파일만 내줍니다. .env, 백업, 수집 코드는 이름을 알아도 열리지 않습니다.
const FILES = new Set(['index.html', 'topic.html', 'result.css', 'chat.css', 'schedule.js', 'agency.js', 'benefits.js', 'extra-benefits.js', 'filters.js', 'match.js', 'prepare.js', 'my-benefits.js', 'assistant-rules.js', 'assistant.js', 'chat.js', 'youth-benefits.js', 'youth-merge.js', 'benefit-costs.js', 'benefit-status.js', 'plans.js', 'retirement.js', 'senior-jobs.js', 'senior-life.js', 'child-benefits.js', 'child.js']);
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.ico': 'image/x-icon' };

function loadEnv() {
  if (!fs.existsSync('.env')) return;
  fs.readFileSync('.env', 'utf8').split(/\r?\n/).forEach((line) => {
    const m = /^\s*([A-Za-z0-9_]+)\s*=\s*(.*)$/.exec(line);
    if (m && process.env[m[1]] === undefined) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, '');
  });
}
function askKey() {
  return new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    console.log(`${ai.name} 인증키가 아직 없어요. https://platform.claude.com 에서 만들 수 있어요.`);
    rl.question('인증키를 붙여넣고 Enter를 눌러 주세요 (화면에는 안 보여요): ', (answer) => { rl.close(); console.log(''); resolve(answer.trim()); });
    rl._writeToOutput = () => {};
  });
}
function saveKey(value) {
  const before = fs.existsSync('.env') ? fs.readFileSync('.env', 'utf8') : '';
  const kept = before.split(/\r?\n/).filter((line) => line && !new RegExp(`^\\s*${ai.keyName}\\s*=`).test(line));
  fs.writeFileSync('.env', [...kept, `${ai.keyName}=${value}`, ''].join('\n'), 'utf8');
}

// ── 사용량. 하루 한도를 넘으면 멈춥니다. 질문 내용은 저장하지 않습니다.
const USAGE_FILE = 'ai-usage.json';
let usage = { day: '', calls: 0, input: 0, output: 0 };
try { usage = { ...usage, ...JSON.parse(fs.readFileSync(USAGE_FILE, 'utf8')) }; } catch (error) { /* 처음 */ }
let recent = [];
function allow() {
  const day = new Date().toLocaleDateString('sv-SE');
  if (usage.day !== day) usage = { day, calls: 0, input: 0, output: 0 };
  recent = recent.filter((t) => t > Date.now() - 60000);
  if (usage.calls >= DAILY) return '오늘 쓸 수 있는 횟수를 다 썼어요. 내일 다시 물어봐 주세요.';
  if (recent.length >= PER_MINUTE) return '질문이 너무 빨라요. 1분 뒤에 다시 물어봐 주세요.';
  usage.calls += 1;
  recent.push(Date.now());
  return '';
}
function record(used) {
  usage.input += used.input;
  usage.output += used.output;
  try { fs.writeFileSync(USAGE_FILE, JSON.stringify(usage)); } catch (error) { /* 기록 실패는 넘어갑니다 */ }
}

function send(res, status, body, type = 'application/json') {
  const headers = { 'Content-Type': `${type}; charset=utf-8`, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'no-cache' };
  res.writeHead(status, headers);
  res.end(type === 'application/json' ? JSON.stringify(body) : body);
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    const parts = [];
    let size = 0;
    req.on('data', (chunk) => { size += chunk.length; if (size > 300000) { reject(Object.assign(new Error('글이 너무 길어요.'), { status: 413 })); req.destroy(); } else parts.push(chunk); });
    req.on('end', () => { try { resolve(JSON.parse(Buffer.concat(parts).toString('utf8'))); } catch (error) { reject(Object.assign(new Error('글을 읽지 못했어요.'), { status: 400 })); } });
    req.on('error', reject);
  });
}
function validMessages(list) {
  return Array.isArray(list) && list.length > 0 && list.length <= 24 && list.every((m) => m && ['user', 'assistant', 'tool'].includes(m.role) && (m.role !== 'tool' || Array.isArray(m.results))) && list[list.length - 1].role !== 'assistant';
}
async function chat(req, res) {
  // 다른 웹사이트가 몰래 부르지 못하게 우리 화면에서 온 것만 받습니다.
  if (req.headers.origin !== ORIGIN || !/^application\/json/.test(req.headers['content-type'] || '')) return send(res, 403, { error: '허용되지 않은 요청이에요.' });
  if (!key) return send(res, 503, { error: '인증키가 없어요.' });
  try {
    const body = await readBody(req);
    if (!validMessages(body.messages)) return send(res, 400, { error: '글을 읽지 못했어요.' });
    const stop = allow();
    if (stop) return send(res, 429, { error: stop });
    const result = await ai.call({ key, context: body.context, messages: body.messages, final: body.final === true });
    record(result.usage);
    return send(res, 200, result.reply);
  } catch (error) {
    console.log(`- 답하지 못함 (${error.status || error.name})`);
    return send(res, error.status === 413 || error.status === 400 ? error.status : 502, { error: error.status ? error.message : 'AI와 연결하지 못했어요. 인터넷을 확인해 주세요.' });
  }
}
function file(req, res, name) {
  const ok = FILES.has(name) || /^images\/[\w.-]+\.(png|webp|svg|jpg|ico)$/.test(name);
  if (!ok || name.includes('..')) return send(res, 404, '없는 파일이에요', 'text/plain');
  return fs.readFile(path.join(__dirname, name), (error, data) => (error ? send(res, 404, '없는 파일이에요', 'text/plain') : send(res, 200, data, TYPES[path.extname(name)])));
}
const server = http.createServer((req, res) => {
  if (req.headers.host !== `localhost:${PORT}`) return send(res, 403, '허용되지 않은 주소예요', 'text/plain');
  const url = new URL(req.url, ORIGIN);
  if (req.method === 'POST' && url.pathname === '/api/chat') return chat(req, res);
  if (req.method !== 'GET') return send(res, 405, '허용되지 않은 요청이에요', 'text/plain');
  if (url.pathname === '/api/status') return send(res, 200, { ready: !!key, name: ai.name, company: ai.company });
  let name = '';
  try { name = decodeURIComponent(url.pathname).slice(1) || 'index.html'; } catch (error) { name = '?'; }
  return file(req, res, name);
});

async function main() {
  if (!key && process.stdin.isTTY) {
    const typed = await askKey();
    if (typed) {
      try {
        await ai.test(typed);
        key = typed;
        saveKey(typed);
        console.log('인증키가 맞아요. .env에 저장했어요.');
      } catch (error) { console.log(`${error.status ? error.message : '인터넷을 확인해 주세요.'} 혜택이 없이 사이트만 열게요.`); }
    } else console.log('인증키 없이 사이트만 열게요.');
  }
  server.on('error', (error) => { console.log(error.code === 'EADDRINUSE' ? '이미 켜져 있어요. 먼저 켠 창을 닫고 다시 해 주세요.' : `서버를 켜지 못했어요 (${error.code})`); process.exitCode = 1; });
  server.listen(PORT, 'localhost', () => {
    console.log(`\n모두의 내일이 켜졌어요: ${ORIGIN}`);
    console.log(key ? `혜택이 상담을 쓸 수 있어요. (하루 ${DAILY}번까지 AI를 불러요)` : '혜택이 상담은 꺼져 있어요.');
    console.log('끄려면 이 창을 닫으세요.');
    if (process.platform === 'win32' && !process.env.NO_OPEN) spawn('cmd', ['/c', 'start', '', ORIGIN], { stdio: 'ignore', detached: true }).unref();
  });
}
main();
