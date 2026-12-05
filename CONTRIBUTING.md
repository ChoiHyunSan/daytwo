# 개발 및 기여 안내

## 개발 환경

Expo SDK 57과 Node.js 24를 사용한다. 설치 버전은 `package-lock.json`을
따르고, 설치는 `npm ci`를 사용한다. `npx expo start --go`로 개발 서버를
열고 `a` 또는 `i`로 시뮬레이터를 연결한다.
[Expo 환경 설정](https://docs.expo.dev/get-started/set-up-your-environment/)

- Android는 Android SDK를 갖춘 에뮬레이터나 실제 기기에서 먼저 확인한다.
- iOS는 Xcode의 시뮬레이터나 실제 기기에서 확인한다.
- 앱 화면과 공통 로직은 적용 가능한 범위에서 Expo Go로 확인하고, 위젯·네이티브
  설정 등 Expo Go가 제공하지 않는 기능은 해당 플랫폼의 개발 빌드로 확인한다.
  [Expo 개발 빌드](https://docs.expo.dev/develop/development-builds/introduction/)

## API와 OAuth 설정

Android 에뮬레이터는 `10.0.2.2:4781`, iOS 시뮬레이터와 웹은
`127.0.0.1:4781`의 로컬 API를 사용한다. 실기기 테스트 주소는
[.env.example](.env.example)의 `EXPO_PUBLIC_API_URL`로 지정한다.

OAuth를 사용하려면 지원하는 OpenID Connect 제공자에 공개 클라이언트를
만들고 Authorization Code와 PKCE를 켠다. 앱에 플랫폼별 클라이언트 ID를,
API에 동일한 발급자와 허용 클라이언트 ID를 설정한다. 네이티브 리디렉션은
`dotoriday://oauth`, 웹 리디렉션은 앱에서 생성한 현재 주소의 `/oauth`다.
실제 리디렉션을 제공자 콘솔에 등록하고 네이티브 개발 빌드에서 검증한다.
[Expo OAuth 가이드](https://docs.expo.dev/guides/authentication/)

## 프로젝트 스킬

공식 Expo 스킬 6종을 `.agents/skills`에 설치했다. Expo 작업은
`expo-overview`로 시작하고, 파일 배치는 `expo-project-structure`, 화면과
컴포넌트는 `expo-native-ui`와 `expo-design-system`, API와 동기화는
`expo-data-fetching`, 네이티브 실행은 `expo-dev-client`를 참고한다.
이 스냅샷은 공식 저장소 커밋 `1223b9b2e3e2081f6728369472601990515d9c58`에
기반한다. [Expo 공식 스킬](https://github.com/expo/skills)

## 변경 검증

1. 변경한 흐름을 Android에서 실행한다. 공통 코드에 영향이 있으면 iOS에서도 같은 흐름을 확인한다.
2. 영향 범위에 맞춰 저장 후 재실행, 오프라인 복구, 권한 거부, 날짜 경계 등을 확인한다.
3. PR에 검증한 기기나 에뮬레이터, OS 버전, 빌드 종류, 결과를 적는다. 실행하지
   못한 검증은 이유와 함께 기록한다. 화면 변경에는 필요한 캡처를 첨부한다.
   [Mattermost Mobile PR 양식](https://github.com/mattermost/mattermost-mobile/blob/main/PULL_REQUEST_TEMPLATE.md)
4. 기능 단위로 변경을 스테이징하고 커밋 규약을 적용한다. [Git 커밋 컨벤션](docs/git-commit-conventions.md)

## UI 스모크 테스트

웹 번들을 별도 폴더로 내보내고 로컬 정적 서버로 연다. 앱의 날짜 저장, 일기
작성, 도토리 추첨과 재시작 후 저장 확인, 소원의 약속 전환과 완료 일기 연결을
브라우저로 실행한다.

```sh
npx playwright install chromium
npx expo export --platform web
python3 -m http.server 4783 --bind 127.0.0.1 --directory dist
```

다른 터미널에서 `npm run test:e2e`를 실행한다. 서버 주소를 바꾸면
`APP_TEST_URL`을 지정한다. `npm run test:coverage`는 날짜·도토리·파일 타입의
도메인 코드를 측정한다. 브라우저 스모크 테스트 결과는 이 수치에 포함되지 않는다.

## Markdown 작성

- 문서마다 `#` 제목 하나를 쓰고 `##`, `###` 순으로 절을 구성한다.
- 문서 본문은 한국어로 쓰고 명령, 코드 식별자, 파일 이름은 실제 표기를 사용한다.
- 재현 절차는 번호 목록으로, 명령은 언어 표기가 있는 코드 블록으로 작성한다.
- 저장소 안의 문서는 상대 경로로 연결하고, 외부 관행은 원문 링크를 남긴다.
- 실행 명령이 바뀌면 코드와 문서를 함께 갱신한다. 미구현 항목은 계획으로 표시한다.
  [Expo 문서 작성 가이드](https://github.com/expo/expo/blob/main/guides/Expo%20Documentation%20Writing%20Style%20Guide.md)
