# 모바일과 API 구조

도토리데이는 모바일 앱과 API를 별도 Git 저장소에서 관리한다. 앱은 Android·iOS
빌드와 스토어 릴리스를, API는 서비스 배포와 데이터 마이그레이션을 각각 관리한다.
릴리스 주기가 다르므로 배포된 앱이 기존 API를 계속 사용할 수 있도록 계약을 유지한다.

| 저장소 | 실행 및 배포 단위 | 책임 |
| --- | --- | --- |
| `도토리데이` | Expo 개발 서버, Android 앱, iOS 앱 | 화면, 날짜 계산, 개인 기록의 로컬 저장, 기기 알림과 위젯, 공유 기록의 캐시 |
| `도토리데이-api` | 독립 HTTP API 서비스 | 로그인 세션, 초대 수락, 공유 공간 권한, 공유 일정·앨범 동기화, 공유 미디어 접근 |

## 기기와 서버의 경계

- 혼자 쓰는 D-day, 기념일, 개인 앨범은 계정이나 API 연결 없이 기기에서 사용할
  수 있도록 설계한다. 개인 기록을 공유 공간에 넣을 때는 사용자가 대상을 선택한다.
  [Open Love](https://github.com/frozdbyte/OpenLove)
- 공유 공간은 API가 멤버십과 기록 버전을 관리한다. 앱은 최근에 받은 데이터를
  기기에 캐시하며, 연결이 끊긴 동안의 변경은 재접속 후 전송을 재시도한다.
  서버가 충돌을 반환하면 미전송 변경을 보존하고 사용자에게 상태를 보여준다.
  [Togetherly](https://github.com/THET1ME-1/Togetherly) · [Immich 구조](https://github.com/immich-app/immich/blob/main/docs/docs/developer/architecture.mdx)
- 날짜 계산과 화면은 React Native에서 공유한다. 위젯처럼 플랫폼 구현 차이가
  큰 기능은 같은 인터페이스에 `.android.ts(x)`와 `.ios.ts(x)` 구현을 둔다.
  [Bluesky 개발 지침](https://github.com/bluesky-social/social-app/blob/main/AGENTS.md) · [React Native 플랫폼별 코드](https://reactnative.dev/docs/platform-specific-code)

## 두 저장소의 API 계약

- 첫 API 엔드포인트를 구현할 때 서버 저장소에 OpenAPI 명세를 추가한다. 그
  명세가 요청·응답·오류 형식의 기준이며, 모바일은 검증한 명세 버전이나 서버
  커밋을 기록한다. [OpenAPI 규격](https://spec.openapis.org/oas/latest.html)
- API 주소는 모바일 빌드 환경에 따라 주입한다. 로컬 저장 기능은 API 주소 없이
  개발할 수 있게 한다. 앱에서 쓰는 주소와 서버에서 보관하는 자격 증명은 실행
  환경별로 설정한다.
- 서버 변경은 기존 클라이언트와 호환되게 배포한다. 필수 필드 변경이나 응답
  형식 교체처럼 호환성이 깨지는 변경에는 새 계약 버전과 전환 계획을 기록한다.

## 구현 순서

1. Android에서 D-day와 로컬 기념일 저장을 실행하고 iOS에서 같은 흐름을 검증한다.
2. 두 테스트 계정의 초대 수락과 공유 일정 동기화를 별도 API에 연결한다.
3. 공유 앨범과 미디어 전송을 붙이고 네트워크 복구, 권한 변경, 기록 충돌을 확인한다.
