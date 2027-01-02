(function () {
  'use strict';

  var costs = [
    {
      name: '기초연금',
      agency: '보건복지부',
      type: 'amount',
      title: '단독가구 월 최대 349,700원 / 부부가구 월 최대 559,520원 (2026년)',
      yearNote: false,
      note: '가구 유형/소득 인정액에 따라 감액될 수 있어요. 2027년 금액은 아직 정해지지 않았어요 (2027.1.2 확인).'
    },
    {
      name: '구직급여',
      agency: '고용노동부',
      type: 'amount',
      title: '이직 전 평균임금의 60%, 120~270일',
      note: '피보험기간/연령에 따라 지급일수/금액이 달라요.'
    },
    {
      name: '국민내일배움카드',
      agency: '고용노동부',
      type: 'amount',
      title: '5년간 300~500만원 한도',
      note: '훈련과정/훈련비에 따라 지원 범위가 달라요.'
    },
    {
      name: '국민취업지원제도',
      agency: '고용노동부',
      type: 'amount',
      title: 'Ⅰ유형 월 65~105만원, 6개월 (2027년)',
      note: '유형/구직활동 이행 등에 따라 달라요.'
    },
    {
      name: '통합문화이용권(문화누리카드)',
      agency: '문화체육관광부',
      type: 'amount',
      title: '1인당 연 15만원 (2026년)',
      yearNote: true
    },
    {
      name: '평생교육이용권 지원',
      agency: '교육부',
      type: 'amount',
      title: '1인당 연 35만원'
    },
    {
      name: '청년월세 지원',
      agency: '국토교통부',
      type: 'amount',
      title: '월 최대 20만원, 최대 24개월'
    },
    {
      name: '노인 무릎인공관절 수술 지원',
      agency: '보건복지부',
      type: 'amount',
      title: '한쪽 무릎당 최대 120만원'
    },
    {
      name: '치매 치료관리비 지원',
      agency: '보건복지부',
      type: 'amount',
      title: '월 최대 3만원'
    },
    {
      name: '청년 국가기술자격시험 응시료 지원',
      agency: '고용노동부',
      type: 'ratio',
      bars: [
        { label: '지원', value: 50 },
        { label: '내 부담', value: 50 }
      ],
      note: '1인당 총 3회'
    },
    {
      name: '거제시 중장년 재취업 자격증 응시료 지원사업',
      agency: '경상남도 거제시',
      type: 'ratio',
      bars: [
        { label: '지원', value: 90 },
        { label: '내 부담', value: 10 }
      ],
      note: '연 최대 10만원'
    },
    {
      name: '의료급여 틀니·치과임플란트 지원',
      agency: '보건복지부',
      type: 'ratio',
      rows: [
        { label: '틀니 1종', support: 95, self: 5 },
        { label: '틀니 2종', support: 85, self: 15 },
        { label: '임플란트 1종', support: 90, self: 10 },
        { label: '임플란트 2종', support: 80, self: 20 }
      ],
      note: '유형/질환에 따라 본인부담이 달라요.'
    },
    {
      name: '천원의 아침밥',
      agency: '농림축산식품부',
      type: 'flat',
      text: '학생 부담 1,000원'
    }
  ];

  var targetLabels = [
    { name: '청년도전지원사업 안내', agency: '고용노동부', label: '구직단념청년 등 대상' },
    { name: '청년도전지원사업', agency: '충청남도 당진시', label: '구직단념청년 등 대상' }
  ];

  var restrictedTargetKeywords = ['군인', '농어업인', '국가보훈대상자', '결혼이민자', '자립준비청년', '폭력·사건 피해자', '폭력 피해', '보호시설', '이주여성', '보훈', '피해자'];

  window.BENEFIT_COSTS = costs;
  window.BENEFIT_TARGET_LABELS = targetLabels;
  window.BENEFIT_RESTRICTED_TARGET_KEYWORDS = restrictedTargetKeywords;
})();
