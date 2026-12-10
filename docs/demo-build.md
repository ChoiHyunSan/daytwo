# 데모 빌드와 검증

## 데모 변형

데모는 `EXPO_PUBLIC_APP_VARIANT=demo`로 실행하며 패키지 ID `app.daytwo.mobile.demo`, 스킴 `daytwo-demo`, 별도 로컬 저장소 키(`daytwo.demo.v1`)를 사용한다. 첫 실행 시 Figma 예시 기반의 커플(`현산`, `기연`), 디데이, 메모·체크리스트, 캘린더 일정, 데이로그 4건이 채워진다.

## 로컬 빌드

| 대상 | 명령 | 산출물 |
| --- | --- | --- |
| Android 데모 APK | `npm run build:demo:android` | `artifacts/demo/android/daytwo-demo.apk.zip` |
| iOS 시뮬레이터 `.app` | `npm run build:demo:ios` | `artifacts/demo/daytwo-demo-ios-simulator.zip` |
| 웹 데모 정적 번들 | `npm run export:demo:web` | `artifacts/demo/web/` |

에뮬레이터 아키텍처 지정 시 `DAYTWO_ANDROID_ABIS=x86_64 npm run build:demo:android` 또는 `DAYTWO_IOS_SIMULATOR_ARCHS='arm64 x86_64' npm run build:demo:ios`를 사용한다.

## 웹 스모크 테스트

```sh
npm run export:demo:web
python3 -m http.server 4784 --bind 127.0.0.1 --directory artifacts/demo/web
npm run test:demo
```
