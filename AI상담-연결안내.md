# AI 상담사 '혜택이' 연결 안내

지금은 준비만 된 상태입니다. AI는 연결되어 있지 않고, 화면에도 보이지 않습니다.

## 구조
```
화면 → assistant.js → 연결 모듈 → 우리 서버 → AI (Claude API 등)
        검색·자격 확인    말 전달      인증키 보관
        출처 검사
```
AI를 바꿀 때는 **연결 모듈과 서버만** 바꿉니다. 검색, 자격 확인, 출처 검사는 그대로 씁니다.

## 이미 되어 있는 것
- 공공데이터 도구 3개: 혜택 검색, 공고 내용 보기, 내 조건으로 자격 확인
- 출처 검사: AI가 인용한 글이 실제 자료에 있는지 확인하고, 없으면 버립니다. 링크도 우리 자료의 것만 씁니다.
- 근거가 하나도 없으면 "공식 자료에서 근거를 찾지 못했어요"라고 표시할 수 있게 알려 줍니다.
- 주민등록번호, 휴대폰 번호, 이메일, 계좌번호처럼 보이는 글은 보내기 전에 가립니다.

## 나중에 할 일
1. **서버 만들기**: 인증키는 서버에만 둡니다. index.html이나 js 파일, GitHub에 넣으면 누구나 볼 수 있습니다.
2. **서버에서 형식 바꾸기**: 아래 요청을 쓰려는 AI의 형식으로 바꾸고, 답을 아래 모양으로 돌려줍니다. Claude API의 모델 이름과 형식은 연결할 때 공식 문서(docs.claude.com)에서 확인합니다.
3. **연결 모듈 등록**
   ```js
   window.ModuAssistant.register({
     name: 'claude',
     send: (request) => fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(request) }).then((r) => r.json()),
     mount: (slot, api) => { /* slot에 대화창을 그리고, 질문은 api.ask('질문')으로 보냅니다 */ }
   });
   ```
4. **이용자 동의**: 질문과 내 조건(나이, 지역, 소득 구간)이 AI 회사로 전달된다고 알리고 동의를 받습니다. 지금 화면의 "입력값은 서버에 저장하지 않아요" 문구도 그에 맞게 고칩니다.
5. **비용 막기**: 서버에 사람당 사용 횟수 제한을 둡니다.

## 주고받는 모양
- 요청: `{ version, rules, context, tools, messages }`
- 답: `{ text, citations: [{ benefitId, field, quote }], questions: ['더 확인할 것'], toolCalls: [{ id, name, input }] }`
- `field`는 name, summary, target, support, deadline, method 중 하나
- `toolCalls`가 있으면 자료를 찾아 다시 보냅니다. 최대 4번까지 반복합니다.

## 한계
출처 검사는 인용한 글이 자료에 있는지만 봅니다. AI의 설명이 그 글과 맞는지까지는 확인하지 못하므로, 공개 전에 실제 질문으로 시험해야 합니다.
