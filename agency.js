// 전국 어디서나 일하는 기관인지 이름으로 봅니다. 화면과 자료 수집이 함께 씁니다.
// '공단', '공사'라는 글자만 보고 전국으로 정하지 않습니다. (예: 울산시설공단, 동대문구시설관리공단은 지역 기관)
(function (root) {
  'use strict';
  var LIST = /^(국민건강보험공단|국민연금공단|근로복지공단|대한법률구조공단|서울올림픽기념국민체육진흥공단|중소벤처기업진흥공단|소상공인시장진흥공단|국립공원공단|공무원연금공단|건설근로자공제회|서민금융진흥원|국가평생교육진흥원|북한이탈주민지원재단|독립기념관|국립중앙의료원|노사발전재단|국방전직교육원|학교법인한국폴리텍)/;
  function isNational(name) {
    var text = String(name || '').replace(/\s+/g, '').replace(/^(재단법인|\(재\)|사단법인|\(사\))/, '');
    return LIST.test(text) || (/^한국[가-힣]+(공단|공사|재단|정보원|진흥원|개발원|연구원|교육원|마사회|잡월드)/.test(text) && !/발전/.test(text.slice(0, 8)));
  }
  var api = { isNational: isNational };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.ModuAgency = api;
})(typeof window !== 'undefined' ? window : globalThis);
