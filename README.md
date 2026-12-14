# FOUNDRY GOD

**Zero-config real-time pixel-art visualizer for Claude Code, Codex CLI & Gemini CLI.**  
복잡한 설정·API 키·추가 앱 설치 없이 **더블클릭 한 번("딸깍")** 으로 내 PC에서 일하는 AI 에이전트들을 살아 움직이는 천공 군도·2/3분할 시네마 화면으로 시각화합니다.

---

## 🤝 팀 공동 작업 — 주소만 있으면 바로 시작

**A. 브라우저에서 바로 (설치 없음):** 저장소 페이지의 **Code → Codespaces → Create codespace on main** 을 누르면 편집기와 서버가 함께 열리고, `3377` 포트 미리보기에서 `/guild/index.html?demo=one` 을 엽니다.

**B. 내 PC에서:** Node.js 20+ 필요, 설치할 패키지 없음
```bash
git clone https://github.com/kinggunart/foundry-god-custom.git
cd foundry-god-custom
node server.js
# → http://127.0.0.1:3377/guild/index.html  (내 AI 세션이 없으면 ?demo=one)
```

수정 전에 [`AGENTS.md`](AGENTS.md)를 읽어 주세요(실행 중 AI 호출 금지·그림 규칙·맵 재생성·확인 방법). Claude Code / Codex 같은 AI로 작업해도 이 파일을 자동으로 읽습니다.
직접 푸시하려면 저장소 주인에게 Collaborator 초대를 받고, 초대가 없으면 Fork 후 PR을 보내면 됩니다.

---

## ⚡ 1-Click Quick Start (가장 쉬운 실행법)

### 방법 1: Windows 단일 실행 파일 (`FOUNDRY_GOD.exe`) — 추천!
1. 오른쪽 **Releases (`v1.0.0`)** 에서 `FOUNDRY_GOD.exe` 다운로드
2. 더블클릭 → 브라우저에서 `http://127.0.0.1:3377` 자동 실행 (Node.js 설치 불필요!)
3. 평소처럼 **Claude Code**, **Codex CLI**, **Gemini CLI** 로 작업하면 자동으로 실시간 연동됩니다. (셋 중 하나만 있어도 됩니다)

> 첫 실행 시 Windows SmartScreen 경고가 뜨면 **"추가 정보 → 실행"** 을 눌러주세요. 종료할 때는 검은 콘솔 창을 닫으면 됩니다.

### 방법 2: 소스 코드로 바로 실행 (Windows / macOS / Linux)
Node.js **20+** 만 있으면 `npm install` 없이(의존성 0개!) 바로 실행됩니다:

```bash
git clone https://github.com/actorgunmin-cmd/foundry-god.git
cd foundry-god
node server.js
```

브라우저에서 `http://127.0.0.1:3377` 열기!

---

## ✨ 주요 기능

- **Zero-Config 자동 감지 — 로컬 AI를 각각 따로 연결**
  - **Claude Code**: `~/.claude/projects/**/*.jsonl`
  - **Codex CLI**: `~/.codex/sessions/**/*.jsonl`
  - **Gemini CLI**: `~/.gemini/tmp/*/chats/*.json`
  - 설치된 것만 자동으로 잡히며(읽기 전용), 화면의 **🧬 프로필** 창에서 각 소스를 클릭 한 번으로 **켜기/끄기** 할 수 있습니다 (`🟢 연결됨 · 🟡 미설치 · ⚪ 꺼짐`)
- **100% 실시간 작업 연동 자동 연출 (80%+ 자동화)**
  - **0개 작업 중**: `104×104` 천공 부유 군도 (12개 컨셉 섬 + 거대 비행선 + 황금 지평선 + 활성 섬 빛기둥)
  - **블렌더 시네마 하늘 배경**: `public/assets/arch-sky-cinema.mp4` 루프 영상(+ 즉시 표시용 `arch-sky-poster.jpg` 포스터 폴백) — 저장소에 포함되어 클론 즉시 재생됩니다
  - **1개 작업 중**: 해당 작업 전용 공간 풀스크린 자동 전환
  - **2개 동시 작업**: 상황별 **5종 2분할 시네마** (사선 격돌 컷 · 쌍둥이 마법 거울 · 협동 에너지 링크 · 전술 상하 레이더 · 시네마 필름스트립)
  - **3개+ 동시 작업**: **3분할 트리플 싱크** + 세션 완료 시 `✨ MISSION CLEAR!` 퇴장 연출
  - **서브에이전트 부모 공간 통합**: 부모와 서브에이전트를 같은 공간 안에 에너지 링크로 묶어 표현
- **풍부한 작업별 전용 공간 & 166종 마이크로 씬**
  - `🐍 파이썬 스크립트 랩`, `✨ 4DGS 스플랫 랩`, `🎬 VFX 로토 스테이지`, `🎨 G·H 톤 그레이딩실`, `🌊 꼭대기 마을`, `✏️ 연필 마을`, `🐙 깃허브 도크`, `🚗 테슬라 빌드 질주`, `👾 버그 보스 투기장` 등 **24개 전용 월드 + 166종 다각도 세부 씬**
- **실시간 확인 이미지 말풍선 & 스마트 ETA**
  - 에이전트가 실제로 열람 중인 `.png`/`.jpg` 이미지를 말풍선으로 실시간 표시
  - 과거 실행 중앙값 + 현재 단계 기반 **남은 예상 시간 & 완료 예정 시각(ETA)** 표시
- **AI 학습환경 도메인 레벨 연동 (`🧬`)**
  - 기존 로컬 프로젝트·스킬·대화 이력을 자동 스캔해 VFX / 3D·4DGS / 풀스택 / 리서치 / 배포 숙련도에 맞는 시작 레벨과 자동 POD 진화 적용

---

## 🔌 연결 소스 설정 (선택)

UI 대신 환경 변수로도 지정할 수 있습니다:

| 환경 변수 | 설명 |
| --- | --- |
| `FOUNDRY_SOURCES=claude,gemini` | 켤 소스만 나열 (UI 설정보다 우선) |
| `CLAUDE_PROJECTS_DIR` · `CODEX_SESSIONS_DIR` · `GEMINI_TMP_DIR` | 각 세션 로그 폴더 경로 변경 |
| `PORT` · `HOST` | 서버 포트(기본 `3377`) · 바인딩 주소 |

UI에서 바꾼 켜기/끄기 설정은 실행 폴더의 `.foundry-sources.json` 에 저장됩니다.

---

## 🛠️ Windows `.exe` 직접 빌드하기

Node.js Single Executable Application(SEA) 기반이며, [tools/build-exe.mjs](tools/build-exe.mjs) 로 재빌드할 수 있습니다:

```bash
node tools/build-exe.mjs <path-to-node.exe> <path-to-postject/dist/api.js>
```

---

## 🔒 프라이버시 & 안내

- 모든 데이터 읽기는 **100% 로컬 읽기 전용(Read-Only)** 으로 동작하며, 외부 서버로 대화 내용·토큰·파일을 전송하지 않습니다.
- FOUNDRY GOD는 비공식 오픈소스 시각화 도구이며 Anthropic, OpenAI, Google, NVIDIA와 공식 제휴 관계가 아닙니다. 각 AI 서비스의 이용약관 준수는 사용자 본인의 책임입니다.
- Pixel sprite assets attribution: see [LICENSE-pixel-agents.txt](LICENSE-pixel-agents.txt). Project code is licensed under [MIT](LICENSE).
