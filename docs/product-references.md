# 유사 앱 조사

공개 제품 소개와 오픈소스 저장소에서 확인한 기능을 도토리데이의 설계 질문으로
정리한다. 아래 참고 항목은 구현과 검증에 사용할 기준이다.

| 참고 앱 | 공개 자료에서 확인한 기능 | 도토리데이에서 고려할 점 |
| --- | --- | --- |
| Our Days | 함께한 날짜 계산, 위젯, 자동 기념일, 사진·영상 앨범, 방문 지도, 초대 코드 연결 | 시작일 설정부터 기념일 확인, 기록 추가, 상대 초대까지의 기본 흐름을 정의한다. [App Store](https://apps.apple.com/us/app/our-days-couple-d-day/id6815262751) |
| 러브데이 | D-day 카운트업·카운트다운, 커플 별명과 아바타, 위젯과 기념일 알림 | 홈에서 날짜를 바로 확인하고, 이름·시작일·아바타를 한 번에 편집한다. 홈 위젯과 알림 종류는 플랫폼별로 검증한다. [Google Play](https://play.google.com/store/apps/details?hl=ko&id=com.xteamer.memorywidget) · [App Store](https://apps.apple.com/kr/app/id1542797267) |
| Togetherly | 커플용 공유 추억, 기념일 알림, Android·iOS 위젯, 별도 백엔드와 동기화 구조 | 커플 초대 후 각 기기에서 같은 일정과 앨범을 확인하는 흐름과 재접속 시 동기화를 설계한다. [프로젝트 README](https://github.com/THET1ME-1/Togetherly) |
| Open Love | 관계를 시작한 날짜와 기념일 카운터를 기기 중심으로 관리 | 계정 없이 날짜를 설정하고 데이터를 기기에 유지하는 경로를 둔다. [프로젝트 README](https://github.com/frozdbyte/OpenLove) |
| Ente Photos | 공유 앨범, 구성원별 접근, 공유 파일 처리에 관한 별도 구조 문서 | 사진을 초대한 멤버만 볼 수 있는지, 연결 해제 후 서버 접근과 앱 캐시가 어떻게 처리되는지 명시한다. [공유 기능](https://github.com/ente/ente/blob/main/docs/docs/photos/faq/sharing-and-collaboration.md) · [아키텍처](https://github.com/ente/ente/blob/main/architecture/README.md) |

## 기능 명세에 남길 질문

- 기념일은 시작 당일을 어떻게 표시하며, 윤일과 기기 시간대 변경은 어떤 기준으로 처리하는가?
- 혼자 기록하던 사용자가 초대에 응답할 때 기존 기록 가운데 무엇을 공유할 수 있는가?
- 두 사람이 같은 기록을 수정하거나 업로드 중 연결이 끊기면 각 기기에서 무엇을 보여주는가?
- 공유를 해제하면 더 이상 접근할 수 없는 데이터와 이미 저장된 데이터를 어떻게 안내하는가?
