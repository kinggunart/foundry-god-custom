# 모바일 게임 UI · 배경색 · 맵 1차 디벨롭 (2026-12-13)

- 원본 백업: backup/20261213-mobile-ui (index.html, simulation.css, simulation.js, pixelArt.js)
- UI: public/index.html, simulation.css 전면 교체. HUD를 맵 위 플로팅으로, 우측 세로 메뉴(꾸미기·AI 연결·전체화면·침공), 크림 종이 패널, 캔디 버튼, 경험치 게이지. 이모지 대신 public/ui-icons.js 10x10 도트 아이콘.
- 캔버스 object-fit: cover로 변경. simulation.js pixelPoint와 드래그 스케일을 Math.max로 함께 수정.
- 배경색: 보라 → 세이지 그린 외벽, 샌드스톤 로비, 하늘색 휴게실 카펫, 밝은 슬레이트 블루 회의실, 딥 틸 바깥 배경, 코랄 소파, 월넛 리셉션.
- 맵 외부: public/exteriorArt.js (잔디·보도·진입로·광장 타일, 나무 3종·덤불·가로등·벤치·간판·화단·우체통, 러그 타일 빌더). simulation.js EXTERIOR_PROPS, RUGS, exteriorTileAt.
- 실내: 회의실 소파·카페 테이블·정수기·책장, 로비 소파·화분·정수기 추가 (STATIC_OCCUPIED 갱신).
- 방 이름표: UI와 같은 리본 스타일.
- 검증: JS 문법, simulation-check PASS, 1910/1600/1501/1280/1120 HUD 겹침 없음, 420px 모바일 배치, 실연동 화면 로딩 확인.
- 다음 할 일: DEVELOPMENT_ROADMAP.md 참고.
