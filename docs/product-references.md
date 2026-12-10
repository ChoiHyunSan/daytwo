# 유사 앱 조사

공개 제품 소개와 오픈소스 저장소에서 확인한 기능을 DayTwo의 설계 질문으로
정리한다. 아래 참고 항목은 구현과 검증에 사용할 기준이다.

| 참고 앱 | 공개 자료에서 확인한 기능 | DayTwo에서 고려할 점 |
| --- | --- | --- |
| Our Days | 함께한 날짜 계산, 위젯, 자동 기념일, 사진·영상 앨범, 방문 지도, 초대 코드 연결 | 시작일 설정부터 기념일 확인, 기록 추가, 상대 초대까지의 기본 흐름을 정의한다. [App Store](https://apps.apple.com/us/app/our-days-couple-d-day/id6815262751) |
| 러브데이 | D-day 카운트업·카운트다운, 커플 별명과 아바타, 위젯과 기념일 알림 | 홈에서 날짜를 바로 확인하고, 이름·시작일·아바타를 한 번에 편집한다. 홈 위젯과 알림 종류는 플랫폼별로 검증한다. [Google Play](https://play.google.com/store/apps/details?hl=ko&id=com.xteamer.memorywidget) · [App Store](https://apps.apple.com/kr/app/id1542797267) |
| Togetherly | 커플용 공유 추억, 기념일 알림, Android·iOS 위젯, 별도 백엔드와 동기화 구조 | 커플 초대 후 각 기기에서 같은 일정과 앨범을 확인하는 흐름과 재접속 시 동기화를 설계한다. [프로젝트 README](https://github.com/THET1ME-1/Togetherly) |
| Open Love | 관계를 시작한 날짜와 기념일 카운터를 기기 중심으로 관리 | 계정 없이 날짜를 설정하고 데이터를 기기에 유지하는 경로를 둔다. [프로젝트 README](https://github.com/frozdbyte/OpenLove) |
| Ente Photos | 공유 앨범, 구성원별 접근, 공유 파일 처리에 관한 별도 구조 문서 | 사진을 초대한 멤버만 볼 수 있는지, 연결 해제 후 서버 접근과 앱 캐시가 어떻게 처리되는지 명시한다. [공유 기능](https://github.com/ente/ente/blob/main/docs/docs/photos/faq/sharing-and-collaboration.md) · [아키텍처](https://github.com/ente/ente/blob/main/architecture/README.md) |
| Between | 둘만의 날짜와 사진 기록을 공유하는 캘린더 | 커플 범위 전환을 메모·캘린더·데이로그 가까이에 놓고, 홈에서 핵심 연결만 보여 준다. [App Store](https://apps.apple.com/us/app/between-couples-love-tracker/id458035189) |
| Day One | 날짜별 기록 목록과 달력에서 선택한 날짜의 기록 확인 | 다이어리를 날짜별로 묶고, 캘린더의 날짜 세부 영역에서 일기를 열거나 추가한다. [기록 보기](https://dayoneapp.com/guides/day-one-ios/journal-views-in-day-one-for-ios/) · [캘린더](https://dayoneapp.com/guides/tips-and-tutorials/calendar-view-in-day-one/) |
| Finch | 꾸미기 아이템과 캐릭터를 중심으로 한 개인화 | 코디를 선택하면서 캐릭터를 계속 볼 수 있도록 미리보기와 탭을 고정하고 옵션 목록만 스크롤한다. [Finch 도움말](https://help.finchcare.com/hc/en-us/articles/42149821015693-New-User-Guide) |

## 화면 공통 기준

- 기본 버튼의 탭 영역은 iOS에서 44pt, Android에서 48dp를 확보한다. 배경과 아이콘은 탭 영역 안에서 작게 그린다. 보조 조작에는 배경 없이 텍스트나 선 아이콘을 사용한다. [Apple 버튼](https://developer.apple.com/design/human-interface-guidelines/buttons) · [Android 터치 영역](https://developer.android.com/develop/ui/compose/accessibility/api-defaults)
- 작은 화면에서 긴 라벨은 뜻을 유지하면서 짧은 문구를 사용한다. 조작이 한 행에 들어가지 않으면 조작 단위로 줄을 바꾸고 글자 확대에서도 접근 가능하게 둔다. 320 CSS px 세로 화면과 짧은 가로 화면을 함께 확인한다. [W3C Reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow)
- 전체 화면 편집은 단색 바탕으로 열고, 손잡이와 닫기 버튼을 제공한다. 작성한 내용이 있으면 닫기 전에 작성 내용을 버릴지 확인한다. [Apple 시트](https://developer.apple.com/design/human-interface-guidelines/sheets) · [Apple 모달](https://developer.apple.com/design/human-interface-guidelines/modality)

## 기능 명세에 남길 질문

- 기념일은 시작 당일을 어떻게 표시하며, 윤일과 기기 시간대 변경은 어떤 기준으로 처리하는가?
- 혼자 기록하던 사용자가 초대에 응답할 때 기존 기록 가운데 무엇을 공유할 수 있는가?
- 두 사람이 같은 기록을 수정하거나 업로드 중 연결이 끊기면 각 기기에서 무엇을 보여주는가?
- 공유를 해제하면 더 이상 접근할 수 없는 데이터와 이미 저장된 데이터를 어떻게 안내하는가?
