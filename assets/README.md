# 앱 리소스

## 코디 파츠

[여자 캐릭터 manifest.json](wardrobe/manifest.json)과 [남자 캐릭터 manifest.json](wardrobe/male/manifest.json)에 11개 카테고리(`앞머리`·`옆머리`·`눈`·`눈썹`·`입`·`볼터치`·`상의`·`하의`·`전신 의상`·`신발`·`악세사리`)의 표시 순서, 고정 ID, 한국어 이름, 얼굴 연동(`face`), 모자 머리 숨김(`hideHair`), 기본 조합을 등록한다.

- 추가하려면 해당 카테고리 아래 새 ID로 폴더를 만들고 `art.png`와 `thumbnail.png`를 넣는다.
- 실제 파츠는 흰 내부 채움이 포함된 투명 배경 1080 × 1337 PNG를 사용한다.
- 수정 뒤 생성·검증 명령을 실행해 카탈로그(`catalog.generated.json`)와 기본 캐릭터 합성본(`design/avatars/default-*.png`)을 함께 갱신하고 고아 파일이 없는지 확인한다.

```sh
npm run assets:wardrobe
npm run assets:wardrobe:check
npm run test:wardrobe
```

## 기본 캐릭터 · 배경 · 글꼴 · 데모 사진

- `design/avatars/`: 코디를 저장하기 전 홈·갤러리에서 사용하는 남녀 기본 캐릭터 합성 PNG (`build-wardrobe-assets.cjs` 자동 생성)
- `design/backgrounds/`: 공식 아바타 스테이지 일러스트 배경 4종(`space.png`, `cat.png`, `apple.png`, `sea.png`)
- `fonts/`: Pretendard(Regular/Bold), IBM Plex Mono(SemiBold)
- `prototype/`: 데모 변형(`EXPO_PUBLIC_APP_VARIANT=demo`) 전용 예시 사진 (프로덕션 번들 미포함)
- 앱의 UI 아이콘은 Lucide(`lucide-react-native`)를 사용한다.
