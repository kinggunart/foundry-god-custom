# 길드 아이템·장신구 아이콘 2차 (16×16 손도트). 팔레트는 build-chars5.py와 같은 문자를 쓴다.
# 사용: python build-items2.py OUT_DIR   → items2.png(가로 띠), 아이템별 PNG, items2.json
import sys, os, json
from PIL import Image, ImageColor

PAL = {
 'o': '#120d14', '1': '#f0922e', '2': '#b8621c', '3': '#ff8a3d', '4': '#ffe08a', '5': '#f4f1e8', '6': '#c9c3b5', '=': '#a39d8f',
 'Y': '#f6c650', 'y': '#b07a24', 'R': '#4a2c22', 'r': '#6b4330', 'Q': '#6e4424', 'X': '#d6453c', 'x': '#9c2b2f',
 'M': '#d3dbe6', 'm': '#8f9aab', 'k': '#58617a', 'W': '#ffffff', 'V': '#16222f', 'L': '#7cf2ff', 'U': '#8cc2f5',
 'B': '#3f72d6', 'b': '#2a4c9e', 'A': '#a9bdd0', 'c': '#465a70', 'N': '#4aa86a', 'u': '#2e7449', 'q': '#1d4a32',
 '7': '#7fd08f', 'E': '#7fe08a', '%': '#3fae5a', 'P': '#e6fbff', 'C': '#9a5f38', '&': '#6b3b22',
}

ICONS = [
 # ── 공용 ──
 ('headset', '길드 헤드셋', 'all', '회의 중에도 의뢰 알림을 놓치지 않는다.', '대화 중 호감도 +1', 'head', {'social': 1}, [
  "................", ".....oooooo.....", "....okkkkkko....", "...ok......ko...", "..ok........ko..", "..ok........ko..",
  ".oooo......oooo.", ".o11o......o11o.", ".o12o......o12o.", ".o12o......o12o.", ".oooo......oooo.", "..oko...........",
  "...oko..........", "....okkoo.......", ".....ooNNo......", ".......oo......."]),
 ('badge', '사원증', 'all', '길드 본부 출입증. 사진이 조금 어색하다.', '출근 시 경험치 +5%', 'neck', {'xp': 0.05}, [
  "................", "...oo......oo...", "...oRo....oRo...", "....oRo..oRo....", ".....oRooRo.....", "......oRRo......",
  "...oooooooooo...", "...o11111111o...", "...o5CC55555o...", "...o5CC5==55o...", "...o5&&5==55o...", "...o55555555o...",
  "...o5===5555o...", "...o66666666o...", "...oooooooooo...", "................"]),
 ('mug', '길드 머그컵', 'all', '주황 띠를 두른 커피 머그. 늘 따뜻하다.', '휴식 회복 +10%', 'hand', {'rest': 0.1}, [
  "................", "................", "....6..6........", ".....6..6.......", "....6..6........", "................",
  "..oooooooooo....", "..oQrrrrrrQo....", "..o55555556oooo.", "..o11111112o..o.", "..o55555556o..o.", "..o55555556oooo.",
  "..o55555566o....", "...o666666o.....", "....oooooo......", "................"]),
 ('laptop_bag', '노트북 가방', 'all', '노트북과 간식, 그리고 충전기 세 개.', '작업 속도 +5%', 'back', {'work': 0.05}, [
  "................", "................", "....oooooooo....", "...okkkkkkkko...", "...ok......ko...", ".oooooooooooooo.",
  ".oAAAAAAAAAAAAo.", ".oAAAAAAAAAAAco.", ".occcccYYcccccco", ".oNNNNoYYoNNNNo.", ".occcccccccccco.", ".occcccccccccco.",
  ".occcccccccccVo.", ".oVVVVVVVVVVVVo.", ".oooooooooooooo.", "................"]),
 ('cape', '모험가 망토', 'all', '어깨에 두르면 누구나 주인공이 된다.', '전투 피해 +5%', 'back', {'dmg': 0.05}, [
  "................", "................", ".....oooooo.....", "....oYXXXXYo....", "...oXXXXXXXXo...", "...oXXXXXXXXo...",
  "..oXXXxXXxXXXo..", "..oXXXxXXxXXXo..", ".oXXXxXXXXxXXXo.", ".oXXXxXXXXxXXxo.", ".oXXxXXXXXXxXxo.", "oXXXxXXXXXXxXXxo",
  "oXXxXXXXXXXXxXxo", "oxxxxxxxxxxxxxxo", "oooooooooooooooo", "................"]),
 ('crown_badge', '왕관 배지', 'all', '이달의 길드원에게만 주어지는 배지.', '레벨업 보상 +10%', 'badge', {'xp': 0.1}, [
  "................", "................", "................", "..o....oo....o..", ".oYo..oYYo..oYo.", ".oYYooYYYYooYYo.",
  ".oYYYYYYYYYYYYo.", ".oY4YYYXXYYY4Yo.", ".oYYYYYYYYYYYYo.", ".oyyyyyyyyyyyyo.", ".oooooooooooooo.", "....oBBo.oBBo...",
  "...oBBo...oBBo..", "...obo.....obo..", "...oo.......oo..", "................"]),
 # ── 클로드 ──
 ('gold_quill', '황금 깃펜', 'claude', '수달족 서기가 계약서에 서명할 때 쓴다.', '문서 의뢰 보상 +10%', 'hand', {'coin': 0.1}, [
  "................", "...........ooo..", "..........o4Yyo.", ".........o4YYyo.", "........o4YYyo..", ".......o4YYyo...",
  "......o4YYyo....", ".....o4YYyo.....", "....o4YYyo......", "....oYYyo.......", "...oyyyo........", "...oyoo.........",
  "..oko...........", ".oko............", ".oo.............", "................"]),
 ('otter_pebble', '수달 조약돌', 'claude', '주머니에 늘 넣고 다니는 매끈한 돌.', '행운 +1', 'charm', {'luck': 1}, [
  "................", "................", "................", "................", ".....oooooo.....", "...ooWWMMMmoo...",
  "..oWWMMMMMMmmo..", ".oWMMM1M1MMMmko.", ".oMMMM111MMmmko.", ".oMMMMM1MMmmmko.", "..okmmmmmmmkko..", "...ookkkkkkoo...",
  ".....oooooo.....", "................", "................", "................"]),
 ('star_brooch', '주황 별 브로치', 'claude', '클로드 길드 문장을 본뜬 브로치.', '길드 방 작업 경험치 +5%', 'badge', {'xp': 0.05}, [
  "................", ".......o........", "......o3o.......", "......o3o.......", ".....o313o......", ".....o312o......",
  ".oooo31112oooo..", "o3333111112222o.", ".oooo21112oooo..", ".....o212o......", ".....o222o......", "......o2o.......",
  "......o2o.......", ".......o........", "................", "................"]),
 # ── 제미나이 ──
 ('film_camera', '필름 카메라', 'gemini', '달토끼족 사진사의 애장품. 셔터 소리가 경쾌하다.', '탐색 의뢰 보상 +10%', 'neck', {'coin': 0.1}, [
  "................", "................", "...oo......oo...", "..oMMo....oMMo..", ".oooooooooooooo.", ".oMMMMMMMMMMMMo.",
  ".okkkkoooookkko.", ".okkkoVVVVokkko.", ".okkoVVLLVVokko.", ".okkoVLLUVVokko.", ".okkoVVVVVVokko.", ".okkkoVVVVokkko.",
  ".okkkkoooookkko.", ".oooooooooooooo.", "................", "................"]),
 ('moon_pin', '초승달 머리핀', 'gemini', '귀에 꽂으면 밤에도 길을 잃지 않는다.', '밤 시간 경험치 +10%', 'head', {'xp': 0.1}, [
  "................", ".....ooooo......", "...oo44YYyo.....", "..o4YYoooo......", ".o4Yyo..........", ".o4Yo...........",
  "o4Yyo...........", "o4Yyo.....o.....", "o4Yyo....oUo....", "oYYyo...oUWUo...", ".oYyo....oUo....", ".oYyyo....o.....",
  "..oyyyoooo......", "...ooyyyyyo.....", ".....ooooo......", "................"]),
 ('paper_plane', '종이비행기 편지', 'gemini', '전령이 접어 날리는 급한 소식.', '이동 속도 +5%', 'hand', {'speed': 0.05}, [
  "................", ".............oo.", "...........oo5o.", ".........oo5W5o.", ".......oo5WW6o..", ".....oo5WWW66o..",
  "...oo5WWWW666o..", ".oo55555W6666o..", "..oo666W66B66o..", "....oo6W6oo66o..", "......o66o.o6o..", ".......o6o..oo..",
  "........oo......", "................", "................", "................"]),
 # ── 코덱스 ──
 ('emerald', '에메랄드 원석', 'codex', '드워프 광부가 캐 온 길드의 보물.', '채굴량 +10%', 'charm', {'mine': 0.1}, [
  "................", "................", "....oooooooo....", "...oP7777NNuo...", "..oP7EEEENNNuo..", ".oP7EEEEENNNNuo.",
  ".o7EEEPEENNNNuo.", ".o7EEEEEENNNNuo.", ".o7EEEEEENNNNuo.", ".o%EEEEEENNNuuo.", ".o%%EEEEENNuuqo.", "..o%%%%%uuuuqo..",
  "...o%%%%uuuqo...", "....oooooooo....", "................", "................"]),
 ('miner_lamp', '광부 램프 헬멧', 'codex', '어두운 갱도에서도 한 줄 코드까지 비춘다.', '채굴 속도 +5%', 'head', {'mine': 0.05}, [
  "................", "................", "......oooo......", "....ooo44ooo....", "...oNoW44oNNo...", "..oN7oYYYYoNuo..",
  "..o7NNooooNNuo..", ".oN7NNNNNNNNNuo.", ".oNNNNNNNNNNNuo.", ".oNNNNNNNNNNuuo.", "ouuuuuuuuuuuuuqo", "oooooooooooooooo",
  "................", "................", "................", "................"]),
 ('brass_gear', '황동 톱니', 'codex', '대장장이가 직접 깎은 톱니. 빌드가 매끄러워진다.', '강화 성공률 +5%', 'charm', {'forge': 0.05}, [
  "................", "......oooo......", "..oo..oYYo..oo..", ".oYYooYYYYooYyo.", ".oYYYYYYYYYYYyo.", "..oYYYyyyyYYyo..",
  ".ooYYyooooyYyoo.", "oYYYyo....oyYyyo", "oYYYyo....oyYyyo", ".ooYYyooooyyyoo.", "..oYYYyyyyyyyo..", ".oYyyyyyyyyyyyo.",
  ".oyyooyyyyooyyo.", "..oo..oyyo..oo..", "......oooo......", "................"]),
]

def main():
    out = sys.argv[1]
    os.makedirs(out, exist_ok=True)
    S = 16
    strip = Image.new('RGBA', (S * len(ICONS), S), (0, 0, 0, 0))
    meta = {'frameW': S, 'frameH': S, 'sheet': 'items2.png', 'items': []}
    for i, (iid, name, guild, desc, effect, slot, stat, rows) in enumerate(ICONS):
        assert len(rows) == S, iid
        im = Image.new('RGBA', (S, S), (0, 0, 0, 0))
        for y, r in enumerate(rows):
            assert len(r) == S, (iid, y, r)
            for x, c in enumerate(r):
                if c != '.': im.putpixel((x, y), ImageColor.getrgb(PAL[c]) + (255,))
        im.save(os.path.join(out, iid + '.png'))
        strip.paste(im, (i * S, 0))
        meta['items'].append({'id': iid, 'name': name, 'guild': guild, 'desc': desc, 'effect': effect,
                              'slot': slot, 'stat': stat, 'index': i, 'icon': iid + '.png'})
    strip.save(os.path.join(out, 'items2.png'))
    with open(os.path.join(out, 'items2.json'), 'w', encoding='utf-8') as f:
        json.dump(meta, f, ensure_ascii=False, indent=2)

if __name__ == '__main__':
    main()
