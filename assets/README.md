# 앱 리소스

## 코디 파츠

[여자 캐릭터 manifest.json](wardrobe/manifest.json)과 [남자 캐릭터 manifest.json](wardrobe/male/manifest.json)에 카테고리별 표시 순서, 고정 ID, 한국어 이름과 기본 조합을 등록한다.

- 추가하려면 해당 카테고리 아래 새 ID로 폴더를 만들고 `art.png`와 `thumbnail.png`를 넣는다. 아래 선을 가리는 파츠에는 `mask.png`를 함께 둔다.
- 실제 파츠와 마스크는 투명 배경의 1080 × 1337 PNG를 사용한다. 비율과 좌표를 유지하고, 썸네일은 카드 크기에 맞게 별도 제작한다.
- 수정 뒤 생성·검증 명령을 실행해 원본과 생성 파일을 함께 반영한다.

```sh
npm run assets:wardrobe
npm run assets:wardrobe:check
npm run test:wardrobe
```

## 기본 캐릭터 · 글꼴 · 데모 사진

- `design/pink-home/`: 코디를 저장하기 전 홈·갤러리에서 사용하는 남녀 기본 캐릭터 일러스트
- `fonts/`: Pretendard(Regular/Bold), IBM Plex Mono(SemiBold)
- `prototype/`: 데모 변형(`EXPO_PUBLIC_APP_VARIANT=demo`) 전용 예시 사진
- 앱의 UI 아이콘은 Lucide(`lucide-react-native`)를 사용한다.
