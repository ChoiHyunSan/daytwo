---
name: daytwo-ui-review
description: Review and polish DayTwo Expo app screens and the web design canvas. Use for visual consistency, layout at different screen sizes, accessibility, sheets and swipes, interactive smoke tests, or demo release review.
---

# DayTwo 화면 검수

1. [구현 스펙](../../../docs/implementation-spec.md)과 피그마 도안을 먼저 확인한다. 화면의 목적과 주 동작을 정하고 색상, 간격, 글꼴, 입력 UI에는 기존 토큰과 컴포넌트를 사용한다.
2. 수정한 화면을 좁은 세로, 일반 세로, 짧은 가로에서 직접 실행한다. 길어진 텍스트의 말줄임(`...`), 자간, 리스트 좌우 균형, 큰 시스템 글자, 안전 영역, 키보드가 적용된 상태를 확인한다.
3. 팝업의 스크롤과 손잡이 스와이프를 각각 실행한다. 키보드 표시, 버튼 닫기, Android 뒤로 가기, 미저장 닫기 확인을 검증한다.
4. 선택 항목, 오류, 로딩은 색 외에 텍스트나 접근성 상태로 구별한다. 아이콘 전용 버튼은 이름을 제공하고, 조작 영역은 네이티브 플랫폼 크기 기준에 맞춘다.
5. Android에서 먼저 해당 흐름을 실행한다. 공통 UI는 iOS에서도 확인한다. 웹 시나리오는 `npm run test:demo`를 활용하고 콘솔과 이미지 로딩 오류를 확인한다.
