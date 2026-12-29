window.RETIREMENT_PLANS = [
  {
    id: 'retirement-pension',
    no: '①',
    title: '퇴직금 확인',
    why: '퇴직일 + 14일. 회사에 이직확인서 처리도 요청해요.',
    deadlineType: 'retirementPlusDays',
    days: 14,
    url: '',
    checkedOn: '2026-12-23',
    review: '검수 필요'
  },
  {
    id: 'unemployment-benefit',
    no: '②',
    title: '실업급여 신청',
    why: '퇴직 다음 날부터 12개월. work24.go.kr에서 확인해요.',
    deadlineType: 'retirementPlusMonths',
    months: 12,
    url: 'https://www.work24.go.kr',
    checkedOn: '2026-12-23',
    review: '검수 필요'
  },
  {
    id: 'unemployment-credit',
    no: '③',
    title: '실업크레딧',
    why: '실업급여 종료일이 속한 달의 다음 달 15일까지. 60세 미만만 해당해요.',
    deadlineType: 'notice',
    url: 'https://www.nps.or.kr',
    checkedOn: '2026-12-23',
    review: '공식 안내 확인'
  },
  {
    id: 'health-insurance',
    no: '④',
    title: '건강보험료 비교',
    why: '첫 지역보험료 고지서의 납부기한 + 2개월.',
    deadlineType: 'notice',
    url: 'https://www.nhis.or.kr',
    checkedOn: '2026-12-23',
    review: '공식 안내 확인'
  },
  {
    id: 'middle-age-center',
    no: '⑤',
    title: '중장년내일센터',
    why: '40세 이상이면 이용할 수 있어요.',
    deadlineType: 'age',
    url: 'https://www.work24.go.kr',
    checkedOn: '2026-12-23',
    review: '공식 안내 확인'
  },
  {
    id: 'training-card',
    no: '⑥',
    title: '국민내일배움카드',
    why: '실업급여 중에는 훈련장려금을 함께 받지 못하는 것이 원칙이에요.',
    deadlineType: 'note',
    url: 'https://www.work24.go.kr',
    checkedOn: '2026-12-23',
    review: '검수 필요'
  }
];

window.RETIREMENT_NOTES = [
  {
    title: '함께 받을 때 주의',
    text: '실업급여를 받는 동안에는 국민취업지원제도에 참여할 수 없어요.',
    review: '검수 필요'
  }
];