// 퇴직 후 할 일 순서표 내용. 기한은 2027-01-02에 공식 안내를 보고 확인했습니다.
// group: now(퇴사 직후) / month(한 달 안에) / later(나중에)
// deadline: { days } 퇴직일 + 며칠, { months } 퇴직일 + 몇 달, { nextMonthDay } 다음 달 며칠, { nextYearMay } 다음 해 5월, 글자면 그대로 보여 줍니다.
window.RETIREMENT_GROUPS = [
  { id: 'now', title: '퇴사 직후', desc: '회사에 부탁할 것과 바로 신청할 것이에요.' },
  { id: 'month', title: '한 달 안에', desc: '보험료와 연금을 정리해요.' },
  { id: 'later', title: '나중에', desc: '때가 되면 챙겨요.' }
];
window.RETIREMENT_PLANS = [
  {
    id: 'papers', group: 'now', title: '회사 서류 챙기기',
    why: '경력증명서와 원천징수영수증을 받아 두세요. 이직확인서도 처리해 달라고 말하세요. 실업급여 신청에 필요해요.',
    deadline: '퇴사 전후로 바로. 이직확인서는 요청받은 날부터 10일 안에 내줘야 해요.',
    tel: '고용노동부 1350', url: 'https://www.work24.go.kr'
  },
  {
    id: 'retirement-pension', group: 'now', title: '퇴직금과 남은 월급 확인',
    why: '퇴직 후 14일 안에 받는 게 원칙이에요. 서로 합의하면 늦춰질 수 있어요.',
    deadline: { days: 14 }, overdue: '아직 못 받았다면 고용노동부(1350)에 물어보세요', tel: '고용노동부 1350', url: 'https://www.moel.go.kr'
  },
  {
    id: 'vacation-pay', group: 'now', title: '남은 연차수당 확인',
    why: '못 쓴 연차가 있으면 수당으로 받을 수 있어요. 마지막 월급명세서에 들어 있는지 보세요.',
    deadline: { days: 14 }, overdue: '아직 못 받았다면 고용노동부(1350)에 물어보세요', tel: '고용노동부 1350', url: 'https://www.moel.go.kr'
  },
  {
    id: 'unemployment-benefit', group: 'now', title: '실업급여 신청',
    why: '늦게 신청하면 받을 날이 남아 있어도 못 받을 수 있어요. 미루지 말고 신청하세요.',
    deadline: { months: 12 }, overdue: '기한이 지났어요. 고용노동부(1350)에 물어보세요', tel: '고용노동부 1350', url: 'https://www.work24.go.kr'
  },
  {
    id: 'job-support', group: 'later', title: '국민취업지원제도',
    why: '실업급여를 못 받을 때 알아보세요. 소득과 재산 기준이 맞으면 취업 상담과 수당을 받을 수 있어요. 실업급여를 받는 동안에는 참여할 수 없어요.',
    deadline: '정해진 기한 없음. 실업급여를 받았다면 끝나고 6개월이 지나야 1유형을 신청할 수 있어요.',
    tel: '고용노동부 1350', url: 'https://www.work24.go.kr'
  },
  {
    id: 'family-insurance', group: 'month', title: '가족 건강보험에 올리기',
    why: '직장에 다니는 가족이 있으면 피부양자로 올릴 수 있는지 보세요. 소득과 재산 기준이 있고, 되면 내 보험료를 따로 내지 않아요.',
    deadline: { days: 90 }, overdue: '지금도 신고할 수 있지만, 신고한 날부터 인정될 수 있어요', note: '이 안에 신고해야 퇴사한 때로 거슬러 인정돼요.', tel: '건강보험공단 1577-1000', url: 'https://www.nhis.or.kr'
  },
  {
    id: 'health-insurance', group: 'month', title: '건강보험료 비교',
    why: '가족 보험에 못 올리면, 지역보험료와 회사 다닐 때 내던 보험료(임의계속가입)를 비교해 보세요. 퇴직 전 18개월 중 1년 넘게 직장 건강보험에 들어 있었다면 신청할 수 있어요.',
    deadline: '첫 지역보험료 고지서의 납부기한부터 2개월 안에 신청해야 해요.', tel: '건강보험공단 1577-1000', url: 'https://www.nhis.or.kr'
  },
  {
    id: 'pension-pause', group: 'month', title: '국민연금 납부 미루기',
    why: '소득이 없으면 보험료를 잠시 안 낼 수 있어요(납부예외). 그동안은 가입 기간에 들어가지 않으니, 실업급여를 받는다면 실업크레딧과 비교하세요.',
    deadline: { nextMonthDay: 15 }, overdue: '날짜가 지났어도 국민연금공단(1355)에 물어보세요', tel: '국민연금공단 1355', url: 'https://www.nps.or.kr'
  },
  {
    id: 'unemployment-credit', group: 'month', title: '실업크레딧 신청',
    why: '실업급여를 받는 동안 국민연금 보험료의 75%를 지원받아 가입 기간을 이어가요. 실업급여를 신청할 때 같이 하면 편해요.',
    deadline: '실업급여가 끝난 달의 다음 달 15일까지', tel: '국민연금공단 1355', url: 'https://www.nps.or.kr'
  },
  {
    id: 'training-card', group: 'later', title: '국민내일배움카드',
    why: '교육비를 지원받을 수 있어요. 실업급여를 받는 동안에는 훈련장려금을 함께 받지 못하는 것이 원칙이에요.',
    deadline: '교육 과정마다 달라요', tel: '고용노동부 1350', url: 'https://www.work24.go.kr'
  },
  {
    id: 'middle-age-center', group: 'later', title: '중장년내일센터',
    why: '40세 이상이면 재취업과 경력 설계 상담을 받을 수 있어요.',
    deadline: '정해진 기한 없음', tel: '고용노동부 1350', url: 'https://www.work24.go.kr'
  },
  {
    id: 'early-job', group: 'later', title: '일찍 취업하면 조기재취업수당',
    why: '실업급여를 받을 날이 절반 넘게 남았을 때 취업하고 12개월 이상 계속 일하면 받을 수 있어요.',
    deadline: '다시 취업하고 12개월이 지난 뒤 신청', tel: '고용노동부 1350', url: 'https://www.work24.go.kr'
  },
  {
    id: 'income-tax', group: 'later', title: '5월 종합소득세 신고',
    why: '퇴사할 때는 의료비·교육비 같은 공제가 빠지기 쉬워요. 그해에 다시 취업하지 않았다면 다음 해 5월에 직접 신고해서 돌려받을 세금이 있는지 보세요.',
    deadline: { nextYearMay: true }, overdue: '신고 기간이 지났어도 바로잡을 수 있어요. 국세상담센터(126)에 물어보세요', tel: '국세상담센터 126', url: 'https://www.hometax.go.kr'
  }
];
window.RETIREMENT_CHECKED_ON = '2027-01-02';
window.RETIREMENT_NOTES = [
  { title: '함께 받을 때 주의', text: '실업급여를 받는 동안에는 국민취업지원제도에 참여할 수 없어요.' }
];
