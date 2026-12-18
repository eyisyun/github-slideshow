// 챕터 1 맵 (벨트스크롤 2.5D)
// x: 가로 위치, z: 바닥 깊이(0 = 뒷벽, ZMAX = 화면 앞쪽). 소품은 모두 뒷벽에 붙어 있음.
// 프롤로그(아침 사무실) 0~600, 저녁 6시 이후 스테이지 1은 전투 구역 4곳을 지나 회의실 문까지.
(function () {
  function build() {
    const W = 2860, FLOOR_Y = 132, ZMAX = 56;
    const props = [];
    const p = (k, x, o = {}) => props.push({ k, x, ...o });

    // ===== 프롤로그 =====
    p('desk', 60, { name: '한지우' });
    p('desk', 170, { name: '오대리' });
    p('plant', 228);
    p('desk', 290);
    p('poster', 120, { text: '웃으며 일하자 :)' });
    p('poster', 330, { text: '우리는 가족입니다' });
    p('vending', 440);
    p('cooler', 480, { cp: 0 });
    p('bossdoor', 548);

    // ===== 스테이지 1 =====
    const deskXs = [660, 760, 900, 1190, 1300, 1460, 1720, 1830, 1980, 2240, 2350, 2500];
    for (const x of deskXs) p('desk', x);
    for (const x of [710, 1010, 1390, 1600, 1910, 2160, 2440, 2700]) p('plant', x);
    p('vending', 1060); p('cooler', 1100, { cp: 1 });
    p('vending', 1640); p('cooler', 1680, { cp: 2 });
    p('vending', 2160 + 40); p('cooler', 2200 + 40, { cp: 3 });
    const posters = [
      [690, '야근은 열정!'], [960, '칼퇴는 반역'], [1240, '회의는 계속된다'], [1520, '결재는 빠르게\n퇴근은 천천히'],
      [1780, '이번 주도 파이팅!!'], [2060, '내일 할 일을\n오늘 하자'], [2300, '월요일 좋아'], [2580, '야근 수당은\n마음으로'],
    ];
    for (const [x, text] of posters) p('poster', x, { text });
    p('door', 2770, { text: '회의실' });
    for (let x = 40; x < W; x += 120) p('light', x, { flicker: (x / 120) % 4 === 1 });

    // 전투 구역: 화면이 고정되고 적이 몰려옴. side: L/R(화면 밖에서 걸어 들어옴), back(뒤쪽에 나타남)
    const Z = (type, side, o = {}) => ({ type, side, ...o });
    const arenas = [
      { x0: 620, waves: [[Z('zombie', 'R'), Z('slime', 'R'), Z('slime', 'L')], [Z('bat', 'R'), Z('slime', 'R'), Z('zombie', 'L')]] },
      { x0: 1150, waves: [[Z('zombie', 'R'), Z('zombie', 'L')], [Z('copier', 'back', { fx: 0.78 }), Z('slime', 'R'), Z('slime', 'L'), Z('bat', 'R')]] },
      { x0: 1720, waves: [[Z('bat', 'R'), Z('bat', 'L'), Z('zombie', 'R')], [Z('slime', 'R'), Z('slime', 'R'), Z('slime', 'L'), Z('zombie', 'L')]] },
      { x0: 2290, waves: [[Z('zombie', 'R'), Z('zombie', 'L'), Z('bat', 'R')], [Z('copier', 'back', { fx: 0.2 }), Z('zombie', 'R'), Z('zombie', 'L'), Z('slime', 'R'), Z('slime', 'L')]] },
    ];

    return {
      W, FLOOR_Y, ZMAX, props, arenas,
      startX: 40, gateX: 590, bossDoorX: 548, exitX: 2760,
      jiwooDeskX: 60, ohX: 180, tutCopier: { x: 400, z: 8 },
      cps: { 0: 480, 1: 1100, 2: 1680, 3: 2240 },
    };
  }
  window.LEVEL = { build };
})();
