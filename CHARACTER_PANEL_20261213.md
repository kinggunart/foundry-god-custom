# 캐릭터 우측 패널 변경 (2026-12-13)

- public/index.html, simulation.css: 하단 스쿼드를 우측 340px 세로 패널로 이동. 700px 이하에서는 세로 화면에 맞춰 하단 카드 목록으로 전환.
- public/simulation.js, character-growth.js: 캐릭터마다 실제 프로젝트·작업명·상태·분야별 스킬·레벨·경험치 표시.
- 게임 숙련도는 이 브라우저에서 관측한 고유 liveStepId 동작 2 XP, completed 상태 20 XP. 실패 완료 보상 없음. 스킬은 activity 동작 분류. 설치된 스킬 개수나 모델 성능 점수가 아님.
- localStorage foundry_character_growth_v1 저장. 데모 기록은 foundry_demo_growth_v1로 분리. 과거 전체 로그 재집계는 구현하지 않음.
- 원본 백업: backup/20261213-character-panel. 기존 simulation-state.js 수정 및 미추적 maps/props_hq 에셋은 보존.
- 검증: JS 문법, simulation-check, 경험치 중복/저장복원/실패/완료/캐릭터 분리 테스트 통과. 1280x800 실제 화면 우측 배치, 가로 넘침 없음, 전체 기록 17개 세로 스크롤 확인.
- 실연동 화면 http://localhost:3377/ . 3378은 건민킴 원본 별도 실행본이며 이번 수정 적용 대상이 아님.
