#!/usr/bin/env node
'use strict';
// 혜택 자료 네 가지를 한 번에 새로 받습니다. 실행: 자료-새로받기.bat을 더블클릭하거나 node update-all.js
// 받기 전에 지금 파일을 data-backup 폴더에 복사하고, 실패하거나 개수가 반 넘게 줄면 원래 파일로 되돌립니다.
// 인증키는 각 수집 코드가 .env에서 읽습니다. 이 파일은 키를 읽거나 보여 주지 않습니다.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { spawnSync } = require('child_process');

process.chdir(__dirname);
const now = new Date();
const stamp = `${now.toLocaleDateString('sv-SE')}-${String(now.getHours()).padStart(2, '0')}${String(now.getMinutes()).padStart(2, '0')}${String(now.getSeconds()).padStart(2, '0')}`;
const backupDir = path.join('data-backup', stamp);
const JOBS = [
  { title: '정부 혜택', file: 'benefits.js', args: ['collect-benefits.js', '--limit', '2000'], list: (w) => w.BENEFITS },
  { title: '우리 아이 혜택', file: 'child-benefits.js', args: ['collect-benefits.js', '--child'], list: (w) => w.CHILD_BENEFITS },
  { title: '청년정책', file: 'youth-benefits.js', args: ['collect-youth.js'], list: (w) => w.YOUTH_BENEFITS },
  { title: '노인일자리 공고', file: 'senior-jobs.js', args: ['collect-senior.js'], list: (w) => (w.SENIOR_JOBS ? w.SENIOR_JOBS.jobs : []), mayShrink: true }
];

// 자료 파일을 읽어 개수를 셉니다. 깨진 파일이면 -1
function count(job, file = job.file) {
  if (!fs.existsSync(file)) return 0;
  try {
    const window = {};
    vm.runInNewContext(fs.readFileSync(file, 'utf8'), { window }, { timeout: 20000 });
    const list = job.list(window);
    return Array.isArray(list) ? list.length : -1;
  } catch (error) {
    return -1;
  }
}

fs.mkdirSync(backupDir, { recursive: true });
JOBS.forEach((job) => { if (fs.existsSync(job.file)) fs.copyFileSync(job.file, path.join(backupDir, job.file)); });
console.log(`지금 자료를 ${backupDir} 폴더에 복사해 뒀어요.`);

const results = JOBS.map((job, index) => {
  console.log(`\n[${index + 1}/${JOBS.length}] ${job.title} 받는 중`);
  const saved = path.join(backupDir, job.file);
  const before = count(job);
  const run = spawnSync(process.execPath, job.args, { stdio: 'inherit' });
  const after = count(job);
  let problem = '';
  if (run.status !== 0) problem = '받지 못했어요';
  else if (after < 1) problem = '받은 파일이 비었거나 깨졌어요';
  else if (!job.mayShrink && before > 0 && after < before / 2) problem = `개수가 ${before}개에서 ${after}개로 너무 많이 줄었어요`;
  if (problem && fs.existsSync(saved)) fs.copyFileSync(saved, job.file);
  return { job, before, after, problem };
});

console.log('\n===== 결과 =====');
results.forEach(({ job, before, after, problem }) => {
  console.log(problem ? `✗ ${job.title}: ${problem}. 예전 자료를 그대로 써요.` : `✓ ${job.title}: ${Math.max(before, 0)}개 → ${after}개`);
});
console.log(results.some((r) => r.problem) ? '\n✗가 있으면 이 화면을 캡처해서 보여 주세요. 사이트는 그대로 잘 열려요.' : '\n모두 새 자료예요. index.html을 새로 고치면 보여요.');
process.exitCode = results.some((r) => r.problem) ? 1 : 0;
