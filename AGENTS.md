# 작업 지침 (사람·AI 공통)

이 저장소는 AI 에이전트 세션(Claude Code·Codex CLI·Gemini CLI)을 픽셀아트 **모험가 길드** 길드원으로 보여 주는 관전형 시뮬레이션입니다.
Claude·Codex·Gemini 등 어떤 AI로 작업하든 이 문서를 먼저 읽고 따릅니다. 보고와 대사는 한국어로 씁니다.

## 실행
- Node.js 20+ 만 있으면 됩니다(의존성 0개, `npm install` 불필요).
- `node server.js` → `http://127.0.0.1:3377/guild/index.html`
- 내 PC에 AI 세션이 없으면 데모로 봅니다: `/guild/index.html?demo=one` (또는 `?demo=three`)
- 시험용 주소 옵션: `?events=fast`(이벤트 빨리) · `?guests=fast` · `?daynight=night|day|fast`
- 브라우저 콘솔에서 `GUILD` 객체로 기능을 직접 불러 볼 수 있습니다(예: `GUILD.play.event('pigeons')`, `GUILD.staff.list`, `GUILD.traits.of(m)`).

## 꼭 지킬 것
1. **게임·서버는 실행 중 LLM/외부 API/네트워크를 절대 부르지 않습니다.** 크레딧이 들면 안 됩니다. 대사·말풍선은 전부 코드에 적힌 고정 문장(템플릿)으로만 만듭니다.
2. **보는 재미가 먼저(관전형).** 기능마다 화면에서 바로 보이는 표현(동작·이펙트·말풍선·팝업)이 있어야 합니다. 숫자만 바뀌는 기능은 만들지 않습니다. 이벤트는 짧고 티 나게(5~10초).
3. **그림 규칙:** 도트는 손으로 찍은 정수 픽셀(흐림·비정수 배율 금지), 이모지 아이콘 금지, 보라색 금지, 나무 액자 UI 금지, 흔한 "AI 게임" 느낌 금지.
4. 요청한 범위만 고칩니다. 되돌리라고 하면 정확히 되돌립니다.
5. 고치기 전 원본을 `backup/YYYYMMDD-작업명/`에 복사해 둡니다(이 폴더는 git에 올라가지 않음).

## 구조
- `server.js` — 로컬 세션을 읽어 `/api/state`로 내보내는 서버
- `public/simulation-state.js` — 세션 → 길드원 명단(`currentRoster`: 최근 세션 + 종족별 상주 길드원)
- `public/guild/` — 길드 화면. `guild.js`(본체·그리기·자리 선택)에 플러그인을 붙이는 구조
  - `play.js` / `play-events.js` 습격·이벤트 · `feed.js` 활동 로그·자동 카메라 · `staff.js` 방 담당자 · `butler.js` 집사
  - `traits.js` 성격·나이·성별 · `train.js` 대장간 · `spar.js` 대련 · `quest.js` 의뢰 · `guests.js` 손님 · `daynight.js` 낮밤
- `tools/pixel/` — 도트 원본 생성 스크립트(맵·소품·캐릭터)

## 맵을 고칠 때
- 맵 그림(`public/assets/guild/px/map_v3/` 의 `bg.png`, `outer_*.png`, `map.json`)은 **직접 고치지 말고** `tools/pixel/build-map3.mjs`(+ `map3-*.mjs`)를 고친 뒤 다시 만듭니다:
  `node tools/pixel/build-map3.mjs` → 끝에 **"모든 자리 도달 가능"** 이 나와야 합니다.
- 생성된 그림 파일은 git에서 합칠 수 없습니다. 충돌이 나면 스크립트만 합치고 다시 생성하세요. 맵은 한 번에 한 사람이 맡습니다.

## 확인
- `node tools/simulation-check.mjs` → PASS
- 바꾼 JS는 `node --check 파일` 로 문법 확인
- 화면은 직접 띄워서 확인(오류 없음 + 실제로 보이는지). 결과는 스크린샷이나 실제 화면으로 검증합니다.

## 같이 작업하기
- `main`에서 자기 브랜치를 따서 작업하고(`feat/짧은-설명`) PR로 합칩니다.
- `public/guild/guild.js`는 큰 파일이라, 누가 어느 부분을 고치는지 미리 말해 두면 충돌이 줄어듭니다.
- 비밀값(`.access-token`, `.env`)은 절대 커밋하지 않습니다.
