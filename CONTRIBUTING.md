# 개발 및 기여 안내

## 개발 환경

Expo 프로젝트가 추가되면 이 문서에 사용 중인 Expo SDK, Node.js와 패키지
매니저, 설치·실행 명령, 환경변수를 기록한다. 버전과 실행 스크립트는
`package.json`과 lockfile을 기준으로 맞춘다. [Expo 환경 설정](https://docs.expo.dev/get-started/set-up-your-environment/)

- Android는 Android SDK를 갖춘 에뮬레이터나 실제 기기에서 먼저 확인한다.
- iOS는 Xcode의 시뮬레이터나 실제 기기에서 확인한다.
- 앱 화면과 공통 로직은 적용 가능한 범위에서 Expo Go로 확인하고, 위젯·네이티브
  설정 등 Expo Go가 제공하지 않는 기능은 해당 플랫폼의 개발 빌드로 확인한다.
  [Expo 개발 빌드](https://docs.expo.dev/develop/development-builds/introduction/)

## 변경 검증

1. 변경한 흐름을 Android에서 실행한다. 공통 코드에 영향이 있으면 iOS에서도 같은 흐름을 확인한다.
2. 영향 범위에 맞춰 저장 후 재실행, 오프라인 복구, 권한 거부, 날짜 경계 등을 확인한다.
3. PR에 검증한 기기나 에뮬레이터, OS 버전, 빌드 종류, 결과를 적는다. 실행하지
   못한 검증은 이유와 함께 기록한다. 화면 변경에는 필요한 캡처를 첨부한다.
   [Mattermost Mobile PR 양식](https://github.com/mattermost/mattermost-mobile/blob/main/PULL_REQUEST_TEMPLATE.md)
4. 기능 단위로 변경을 스테이징하고 커밋 규약을 적용한다. [Git 커밋 컨벤션](docs/git-commit-conventions.md)

## Markdown 작성

- 문서마다 `#` 제목 하나를 쓰고 `##`, `###` 순으로 절을 구성한다.
- 문서 본문은 한국어로 쓰고 명령, 코드 식별자, 파일 이름은 실제 표기를 사용한다.
- 재현 절차는 번호 목록으로, 명령은 언어 표기가 있는 코드 블록으로 작성한다.
- 저장소 안의 문서는 상대 경로로 연결하고, 외부 관행은 원문 링크를 남긴다.
- 실행 명령이 바뀌면 코드와 문서를 함께 갱신한다. 미구현 항목은 계획으로 표시한다.
  [Expo 문서 작성 가이드](https://github.com/expo/expo/blob/main/guides/Expo%20Documentation%20Writing%20Style%20Guide.md)
