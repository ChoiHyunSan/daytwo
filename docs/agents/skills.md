# 스킬과 MCP

설치된 스킬과 사용 예는 [개발 및 기여 안내](../../CONTRIBUTING.md#프로젝트-스킬)를 기준으로 삼는다. 작업에 해당하는 스킬의 `SKILL.md`를 읽는다.

## 상황별 사용

| 상황 | 사용할 스킬 |
| --- | --- |
| Expo 작업 시작 | `expo-overview` |
| 화면과 공통 스타일 | `expo-native-ui`, `expo-design-system` |
| 앱 화면과 웹 캔버스 점검 | `daytwo-ui-review` |
| 기능별 스펙 작성 · 갱신 | `daytwo-spec-authoring` |
| 아바타 PNG와 코디 파츠 | `daytwo-avatar-assets` |
| 추후 API 호출·동기화 | `expo-data-fetching` |
| 네이티브 실행과 개발 빌드 | `expo-dev-client` |
| 렌더링과 목록 성능 측정 | `react-native-best-practices` |
| 최소 변경·과잉 설계 방지 코드 퀄리티 | `ponytail` |

Expo 작업은 `.agents/skills`의 `expo-overview`로 시작하고 [package.json](../../package.json)의 `expo` 버전에 해당하는 공식 문서를 확인한다.

## 원본 조회와 도구 사용

- Figma 원본이 필요한 작업은 [UI 규약](ui.md)의 확인 순서를 따른다.
- 웹 UI 스모크는 `npm run test:demo`를 재사용한다. [작업 규약](workflow.md)
