# 도토리데이 작업 지침

커밋할 때 [Git 커밋 컨벤션](docs/git-commit-conventions.md)을 적용한다.
변경을 기능이나 수정 의도 단위로 나누고, 커밋 전에 스테이징된 변경과 해당
변경에 필요한 검증 결과를 확인한다.

Android에서 먼저 확인하고, 공통 동작에 영향이 있으면 iOS 검증도 기록한다.
실행과 문서 작성은 [개발 및 기여 안내](CONTRIBUTING.md)를 따른다.

Expo 작업에서는 `package.json`의 `expo` 의존성에 맞는 버전별
공식 문서를 참조한다. API 작업은 별도 `도토리데이-api` 저장소에서 진행한다.
[모바일과 API 구조](docs/architecture.md) · [Expo 에이전트 안내](https://docs.expo.dev/agents/)

사용자 제공 도안과 기능 규칙은 [구현 스펙](docs/implementation-spec.md)을
먼저 확인한다. 공식 Expo 스킬은 `.agents/skills`에 있으며, 적용할 스킬은
[개발 및 기여 안내](CONTRIBUTING.md#프로젝트-스킬)를 참고한다.
