# 도토리 디데이 (DotorI D-Day)

두 사람이 만난 날부터의 D-day와 기념일을 확인하고, 사진과 방문 장소를
기록하는 모바일 앱을 개발한다. Expo와 React Native를 사용해 Android를 먼저
검증하고 iOS도 지원한다.

이 저장소는 모바일 앱을 담당한다. 커플 연결과 동기화를 제공할 API는
별도 Git 저장소인 `도토리데이-api`에서 실행한다. 두 저장소 모두 로컬에서 개발하고 검증할 수 있다.

## 로컬 실행

API 저장소에서 먼저 `npm ci`와 `npm start`를 실행한다. 모바일 저장소에서는
`npm ci` 다음 `npx expo start --go`를 실행하고 Android 또는 iOS 시뮬레이터로
연결한다. 로그인 없이 홈, 개인 일기, 캘린더와 나무부터 사용할 수 있다.

```sh
npm ci
npx expo start --go
npm run typecheck
npm run test:coverage
```

개발 빌드와 OAuth 제공자 설정은 [개발 및 기여 안내](CONTRIBUTING.md)를 참고한다.

## 개발 문서

- [구현 스펙과 디자인 원본](docs/implementation-spec.md)에서 도안과 기능 규칙을 확인한다.
- [개발 및 기여 안내](CONTRIBUTING.md)에서 환경 설정과 변경 검증 방법을 확인한다.
- [모바일과 API 구조](docs/architecture.md)에서 실행 단위와 데이터 흐름을 확인한다.
- [유사 앱 조사](docs/product-references.md)에서 기능과 설계의 근거를 확인한다.
- [Git 커밋 컨벤션](docs/git-commit-conventions.md)에서 커밋 작성법을 확인한다.
