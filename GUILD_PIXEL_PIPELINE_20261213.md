# 모험가 길드 도트 제작 파이프라인 (2026-12-13)

일러스트를 줄이거나 색을 줄여서 쓰지 않는다. 맵, 소품, 캐릭터 전부 원본 해상도에서 도트를 직접 찍어 만든다.

## 원본 (tools/pixel/)
| 파일 | 내용 |
|---|---|
| `px.mjs` | 캔버스, 문자 그리드를 그림으로 바꾸기, PNG 저장, 정수 배율 미리보기 |
| `iso.mjs` | 2:1 아이소 상자(구멍 없는 면 채우기), 재질 램프, 외곽선, 면 데칼 |
| `floors.mjs` | 바닥 재질 8종(원목, 판석, 체크, 모자이크, 카펫 등) |
| `props-src.mjs` | 소품 27종 |
| `chars-src.mjs`, `build-chars.mjs` | 캐릭터 3종족 × 3직업 = 9종, 프레임 10개 |
| `build-map.mjs` | 24×20칸 길드 맵 조립: 방 6개, 칸막이 벽과 문, 외벽 장식, 길찾기 격자, 자리 |
| `sheet-props.mjs`, `test-scene.mjs` | 검수용 미리보기 |

## 다시 만들기
```
node tools/pixel/build-chars.mjs
node tools/pixel/build-map.mjs --preview 미리보기.png 1
```

## 출력 (public/assets/guild/px/)
- `chars/{직업}.png`: 400×46 시트, 프레임 40×46, 발 위치 (20,44)
- `chars/chars.json`
- `map/bg.png`: 바닥, 외벽, 단상, 온천탕
- `map/{소품|wallN}.png`
- `map/map.json`: 정렬된 정적 스프라이트, 바닥 칸(fp), 길찾기(block/e/s), 자리(seats/stands)

## 화면 (public/guild/)
- `tileworld.js`: map.json 읽기, 좌표 변환, A* 길찾기(벽 가장자리를 막고, 대각선은 모서리를 지나지 않음)
- `guild.js`: 정적 스프라이트 사이에 길드원을 끼워 그림. 바닥 칸 앞뒤로 판정하고, 앉은 길드원은 자기 의자 바로 다음에 그림. 확대는 정수 배율만.
- 기본 주소 `/`가 길드 화면이다. 이전 사무실 화면은 `/office.html`로 옮겼다.

## 백업
- `backup/guild_illustrated_20261213/`: 일러스트 맵 버전 클라이언트
- `backup/root_index_20261213/index.html`: 이전 첫 화면
- 이전 축소 방식 에셋(`public/assets/guild/map.png`, `chars/`, `manifest.json`)은 지우지 않고 그대로 두었다.

## 도트 검사 (pixel-art-studio 스킬 도구)
파이썬 3.12와 Pillow를 사용자 계정에 설치했다(`%LOCALAPPDATA%\Programs\Python\Python312\python.exe`).
```
python ~/.claude/skills/pixel-art-studio/scripts/pixel_art.py inspect 파일.png --binary-alpha --max-colors 40
```
2026-12-13 결과:
- 캐릭터 9종과 소품·벽 41개는 모두 통과했다. 반투명 픽셀이 없고, 파일 하나당 6~28색이다.
- `bg.png`는 방 6개의 바닥·벽을 합친 그림이라 87색이 나왔다. 정상이다.
- 3배 미리보기의 확대 칸 크기도 모두 고르다.
