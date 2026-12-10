---
name: daytwo-avatar-assets
description: Import, compose, or verify DayTwo character wardrobe PNG illustrations. Use for new avatar kits, mannequin proportions, visible masking seams, thumbnail fitting, or PNG export regressions.
---

# DayTwo 캐릭터 파츠

1. 사용자 제공 스타일과 기준 좌표를 [구현 스펙](../../../docs/implementation-spec.md)에서 확인한다. 전 파츠에 1080 × 1337 좌표계를 사용한다. 새 등록은 저장된 파츠 ID와의 호환성을 확인한다.
2. 바깥 투명 여백을 최적화하면 원점과 크기를 같이 보존한다. 썸네일에만 칸 안 맞춤을 사용한다. 실제 합성에서는 하나의 좌표계를 공통 배율로 표시하고 파츠마다 독립적으로 확대하지 않는다.
3. 얼굴형, 머리, 상의와 하의의 마스크를 원본 예제와 비교한다. 손·발, 턱선, 머리카락 경계와 상하의 겹침을 특히 확인한다.
4. `npm run test:wardrobe`로 카테고리를 순회한다. Android와 iOS에서 긴 머리, 짧은 머리, 여러 상하의를 조합하고, 전체 비율과 PNG의 투명도, 되돌리기, 저장 후 재열기를 확인한다.
