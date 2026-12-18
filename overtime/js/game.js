// 퇴근하겠습니다! — 챕터 1 시제품
(() => {
  const $ = id => document.getElementById(id);
  const L = LEVEL.build(), FLOOR_Y = L.FLOOR_Y, ZMAX = L.ZMAX;
  const SCENE_H = FLOOR_Y + ZMAX + 10; // 화면 아래쪽 기준선 (위는 남는 만큼 천장)
  const STEP = 1 / 60;
  const GRAV = 900, RUN = 112, RUNZ = 70, JUMP = 300, DASH = 255;
  const isTouch = matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const F11 = '12px G11, monospace', F9 = '10px G9, monospace';

  // ===================== 저장 =====================
  const SAVE_KEY = 'overtime_save_v1';
  const store = {
    get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, v); } catch (e) { } },
    del(k) { try { localStorage.removeItem(k); } catch (e) { } },
  };
  function loadSave() { try { return JSON.parse(store.get(SAVE_KEY)); } catch (e) { return null; } }
  function writeSave() {
    if (!G) return;
    store.set(SAVE_KEY, JSON.stringify({ eventDone: G.eventDone, cp: G.cp, money: G.money, rescued: G.rescued, clock: G.clock, time: G.stats.time, kills: G.stats.kills, maxCombo: G.stats.maxCombo }));
  }

  // ===================== 소리 =====================
  let actx = null, soundOn = store.get('overtime_sound') !== '0';
  function unlockAudio() {
    try {
      if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
      if (actx.state === 'suspended') actx.resume();
    } catch (e) { }
  }
  function tone(type, f0, f1, dur, vol) {
    const t = actx.currentTime, o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g); g.connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function noise(dur, vol, freq) {
    const t = actx.currentTime, buf = actx.createBuffer(1, Math.floor(actx.sampleRate * dur), actx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = actx.createBufferSource(), f = actx.createBiquadFilter(), g = actx.createGain();
    s.buffer = buf; f.type = 'lowpass'; f.frequency.value = freq; g.gain.value = vol;
    s.connect(f); f.connect(g); g.connect(actx.destination); s.start(t);
  }
  function sfx(n) {
    if (!soundOn || !actx) return;
    try {
      switch (n) {
        case 'jump': tone('square', 300, 600, 0.12, 0.06); break;
        case 'swing': noise(0.08, 0.12, 2500); break;
        case 'hit': tone('square', 220, 90, 0.08, 0.1); noise(0.06, 0.15, 1800); break;
        case 'hit3': tone('square', 160, 50, 0.18, 0.14); noise(0.15, 0.25, 900); break;
        case 'stamp': tone('triangle', 120, 40, 0.2, 0.25); noise(0.12, 0.2, 600); break;
        case 'dash': tone('sawtooth', 500, 200, 0.15, 0.05); break;
        case 'coin': tone('square', 900, 1400, 0.08, 0.05); break;
        case 'hurt': tone('square', 400, 120, 0.25, 0.1); break;
        case 'die': tone('square', 300, 60, 0.35, 0.1); noise(0.2, 0.15, 1200); break;
        case 'paper': noise(0.1, 0.08, 4000); break;
        case 'staple': tone('square', 1200, 700, 0.05, 0.04); break;
        case 'cooler': tone('sine', 500, 900, 0.3, 0.1); break;
        case 'boom': noise(0.6, 0.35, 400); tone('sine', 90, 30, 0.6, 0.2); break;
        case 'blip': tone('square', 700, 700, 0.025, 0.02); break;
        case 'ult': tone('sawtooth', 200, 900, 0.5, 0.08); break;
        case 'mail': tone('triangle', 800, 1600, 0.2, 0.06); break;
      }
    } catch (e) { }
  }

  // ===================== 화면 크기 =====================
  const canvas = $('game'), ctx = canvas.getContext('2d');
  const RES = 2;
  let VW = 320, VH = 180, SCALE = 4, insetL = 0, insetR = 0;
  function resize() {
    const dpr = window.devicePixelRatio || 1;
    const pw = Math.round(innerWidth * dpr), ph = Math.round(innerHeight * dpr);
    // SCALE = 월드 1단위당 기기 픽셀(짝수). 캔버스는 월드의 RES배 해상도 → 고해상도 캐릭터를 원래 픽셀대로 그림
    SCALE = Math.max(2, 2 * Math.round(ph / 384));
    VW = Math.ceil(pw / SCALE); VH = Math.ceil(ph / SCALE);
    if (VW / VH < 1.3) { SCALE = Math.max(2, 2 * Math.round(pw / 600)); VW = Math.ceil(pw / SCALE); VH = Math.ceil(ph / SCALE); }
    canvas.width = VW * RES; canvas.height = VH * RES;
    canvas.style.width = (VW * SCALE / dpr) + 'px'; canvas.style.height = (VH * SCALE / dpr) + 'px';
    const cs = getComputedStyle($('probe'));
    insetL = Math.ceil(parseFloat(cs.paddingLeft) * dpr / SCALE) || 0;
    insetR = Math.ceil(parseFloat(cs.paddingRight) * dpr / SCALE) || 0;
  }
  addEventListener('resize', resize);
  addEventListener('orientationchange', () => setTimeout(resize, 200));
  resize();

  // ===================== 입력 =====================
  const input = { held: {}, pressed: {} };
  const NOINPUT = { held: {}, pressed: {} };
  function press(a) { if (!input.held[a]) input.pressed[a] = true; input.held[a] = true; }
  function release(a) { input.held[a] = false; }
  const KEYMAP = {
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowDown: 'down', KeyS: 'down',
    Space: 'jump', ArrowUp: 'up', KeyW: 'up', KeyJ: 'atk', KeyZ: 'atk', KeyK: 'dash', KeyX: 'dash', ShiftLeft: 'dash', ShiftRight: 'dash',
    KeyU: 's1', KeyC: 's1', KeyI: 's2', KeyV: 's2', KeyO: 'ult', KeyB: 'ult', Enter: 'confirm',
  };
  addEventListener('keydown', e => {
    unlockAudio();
    if (e.code === 'Escape' || e.code === 'KeyP') { if (mode === 'play') pauseGame(); else if (mode === 'pause') resumeGame(); return; }
    const a = KEYMAP[e.code];
    if (a) { e.preventDefault(); if (!e.repeat) press(a); }
  });
  addEventListener('keyup', e => { const a = KEYMAP[e.code]; if (a) release(a); });
  addEventListener('blur', () => { for (const k in input.held) input.held[k] = false; if (mode === 'play') pauseGame(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'play') pauseGame(); });

  // 터치: 손가락마다 아래에 있는 버튼을 누른 것으로 처리 (손가락을 미끄러뜨려도 됨)
  const pointers = new Map();
  const padButtons = [...document.querySelectorAll('#pad button')];
  function refreshTouch() {
    const now = new Set();
    for (const [, pt] of pointers) {
      const el = document.elementFromPoint(pt.x, pt.y);
      const b = el && el.closest && el.closest('#pad button');
      if (b) now.add(b.dataset.a);
    }
    for (const b of padButtons) {
      const a = b.dataset.a, on = now.has(a);
      if (on && !input.held[a]) press(a);
      if (!on && input.held[a] && b.classList.contains('on')) release(a);
      b.classList.toggle('on', on);
    }
  }
  $('pad').addEventListener('pointerdown', e => { if (e.target.closest('#pad button')) { e.preventDefault(); unlockAudio(); pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); refreshTouch(); } });
  addEventListener('pointermove', e => { if (pointers.has(e.pointerId)) { pointers.set(e.pointerId, { x: e.clientX, y: e.clientY }); refreshTouch(); } });
  const endPtr = e => { if (pointers.delete(e.pointerId)) refreshTouch(); };
  addEventListener('pointerup', endPtr); addEventListener('pointercancel', endPtr);
  canvas.addEventListener('pointerdown', e => { unlockAudio(); press('confirm'); setTimeout(() => release('confirm'), 50); e.preventDefault(); });

  // ===================== 유틸 =====================
  const approach = (v, t, d) => v < t ? Math.min(v + d, t) : Math.max(v - d, t);
  const rand = (a, b) => a + Math.random() * (b - a);
  const overlap = (a, b) => a.x0 < b.x1 && a.x1 > b.x0 && a.y0 < b.y1 && a.y1 > b.y0;
  const box = e => ({ x0: e.x - e.w / 2, x1: e.x + e.w / 2, y0: e.y - e.h, y1: e.y });
  const won = n => '₩ ' + n.toLocaleString('ko-KR');
  function clockText(m) {
    m = Math.floor(m);
    const h = Math.floor(m / 60) % 24, mm = m % 60;
    return `${h < 12 ? 'AM' : 'PM'} ${String(h % 12 === 0 ? 12 : h % 12).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  }

  // ===================== 세계 (벨트스크롤 2.5D) =====================
  // x: 가로, z: 바닥 깊이(0 = 뒷벽, ZMAX = 앞), h: 바닥에서 높이. 화면 y = FLOOR_Y + z - h
  let G = null, mode = 'title';
  const sy = e => FLOOR_Y + e.z - (e.h || 0);

  function bounds() {
    if (G.lock !== null) return [G.lock + 8, G.lock + VW - 8];
    if (!G.eventDone) return [8, L.gateX - 8];
    return [8, L.W - 8];
  }
  function move(e, dt, clampX) {
    e.x += e.vx * dt; e.z += (e.vz || 0) * dt;
    e.z = Math.max(0, Math.min(ZMAX, e.z));
    if (!e.flying) {
      e.vh -= GRAV * dt; e.h += e.vh * dt;
      if (e.h <= 0) { e.h = 0; e.vh = 0; e.onGround = true; } else e.onGround = false;
    }
    if (clampX) { const [a, b] = bounds(); e.x = Math.max(a, Math.min(b, e.x)); }
  }
  // 몸끼리 겹침: 가로·깊이·높이 모두
  function touching(a, b, zr = 9) {
    return Math.abs(a.z - b.z) < zr && Math.abs(a.x - b.x) < (a.w + b.w) / 2 && a.h < b.h + b.hh && b.h < a.h + a.hh;
  }

  function createWorld(save) {
    G = {
      ents: [], shots: [], parts: [], pops: [],
      cam: { x: 0 }, shake: 0, hitstop: 0, flash: 0, fade: 1, fadeTo: 0,
      night: !!(save && save.eventDone), eventDone: !!(save && save.eventDone), flicker: 0,
      cut: null, hint: null, banner: null, lock: null, arena: null, goT: 0,
      cleared: new Set(), clock: save && save.clock ? save.clock : 9 * 60, clockRun: !!(save && save.eventDone),
      cp: save ? save.cp : 0, money: save ? save.money : 0, rescued: save ? save.rescued || 0 : 0,
      stats: { time: save ? save.time || 0 : 0, kills: save ? save.kills || 0 : 0, combo: 0, comboT: 0, maxCombo: save ? save.maxCombo || 0 : 0 },
      time: 0, atkId: 0, clearing: false, seen: {},
    };
    G.player = makePlayer(L.startX, 30);
    for (const pr of L.props) if (pr.k === 'cooler') G.ents.push(makeCooler(pr.x, pr.cp));
    if (!G.eventDone) {
      G.ents.push(makeNpc('oh', L.ohX, 20, -1, 'oh'));
      const c = makeCopier(L.tutCopier.x, L.tutCopier.z, true); c.id = 'tutCopier'; G.ents.push(c);
    }
    // 저장된 정수기 앞쪽 구역은 이미 지나간 것으로
    if (G.eventDone) L.arenas.forEach((a, i) => { if (a.x0 < L.cps[G.cp]) G.cleared.add(i); });
  }

  // ===================== 플레이어 =====================
  function makePlayer(x, z) {
    return { x, z, h: 0, w: 14, hh: 52, vx: 0, vz: 0, vh: 0, face: 1, state: 'normal', t: 0, anim: 'idle', animT: 0,
      hp: 100, maxHp: 100, mental: 100, gauge: 0, inv: 0, dashCd: 0, combo: 0, queued: false, lastAtk: -9,
      mash: 0, grabbedBy: null, onGround: true, fired: 0, ultHit: new Set() };
  }
  // 공격 판정 상자: bx(앞쪽으로), by(발에서 위로 음수), 깊이는 ±ATK_Z
  const ATK_Z = 12;
  const ATK = [null,
    { dur: 0.26, a0: 0.06, a1: 0.15, dmg: 10, bx: 2, by: -46, bw: 34, bh: 30, kb: 110, anim: 'atk1', lunge: 60 },
    { dur: 0.26, a0: 0.06, a1: 0.15, dmg: 12, bx: -2, by: -66, bw: 32, bh: 56, kb: 130, anim: 'atk2', lunge: 50 },
    { dur: 0.42, a0: 0.15, a1: 0.27, dmg: 22, bx: -2, by: -60, bw: 40, bh: 62, kb: 240, anim: 'atk3', lunge: 110, big: true }];

  function beginAttack(n) {
    const p = G.player;
    p.state = 'attack'; p.combo = n; p.t = 0; p.queued = false; p.atkId = ++G.atkId; p.shouted = false;
    sfx('swing');
  }
  function updatePlayer(dt, inp) {
    const p = G.player;
    p.inv = Math.max(0, p.inv - dt); p.dashCd -= dt;
    p.mental = Math.min(100, p.mental + 6 * dt);
    p.t += dt; p.animT += dt;
    const dx = (inp.held.right ? 1 : 0) - (inp.held.left ? 1 : 0);
    const dz = (inp.held.down ? 1 : 0) - (inp.held.up ? 1 : 0);
    let anim = p.anim;

    switch (p.state) {
      case 'normal': {
        p.vx = approach(p.vx, dx * RUN, 1500 * dt);
        p.vz = approach(p.vz, dz * RUNZ, 1200 * dt);
        if (dx) p.face = dx;
        if (inp.pressed.jump && p.onGround) { p.vh = JUMP; sfx('jump'); dust(p.x, sy(p), 4); }
        if (inp.pressed.atk) {
          if (!p.onGround && inp.held.down) { p.state = 'stamp'; p.t = 0; p.atkId = ++G.atkId; sfx('swing'); }
          else beginAttack(G.time - p.lastAtk < 0.22 && p.combo < 3 ? p.combo + 1 : 1);
        } else if (inp.pressed.dash && p.dashCd <= 0) startDash();
        else if (inp.pressed.s1) skillStapler();
        else if (inp.pressed.s2) skillMail();
        else if (inp.pressed.ult) skillUlt();
        anim = !p.onGround ? (p.vh > 0 ? 'jump' : 'fall') : (Math.abs(p.vx) > 12 || Math.abs(p.vz) > 12) ? 'run' : 'idle';
        break;
      }
      case 'attack': {
        const A = ATK[p.combo];
        const active = p.t >= A.a0 && p.t <= A.a1;
        p.vz = approach(p.vz, 0, 900 * dt);
        if (p.onGround) p.vx = approach(p.vx, active ? p.face * A.lunge : 0, 1000 * dt);
        else p.vx = approach(p.vx, dx * RUN * 0.6, 500 * dt);
        if (inp.pressed.atk && p.t > A.a0 * 0.5) p.queued = true;
        if (active) meleeHit(A.bx, A.by, A.bw, A.bh, A.dmg, A.kb, A.big);
        anim = A.anim;
        if (inp.pressed.dash && p.dashCd <= 0 && p.t > A.a1) { startDash(); break; }
        if (p.t >= A.dur) {
          if (p.queued && p.combo < 3) { if (dx) p.face = dx; beginAttack(p.combo + 1); }
          else { p.state = 'normal'; p.lastAtk = G.time; }
        }
        break;
      }
      case 'stamp': {
        p.vh = -420; p.vx = approach(p.vx, 0, 400 * dt); p.vz = 0;
        anim = 'stamp';
        if (meleeHit(-14, -8, 28, 18, 18, 60, false, true)) { p.state = 'normal'; p.vh = 260; pop(p.x, sy(p) - 58, '반려!', '#ff6464', true); G.hitstop = 0.06; break; }
        if (p.onGround) {
          p.state = 'landing'; p.t = 0; G.shake = Math.max(G.shake, 4); sfx('stamp');
          meleeHit(-24, -10, 48, 12, 8, 80, false, true, 18);
          dust(p.x - 8, sy(p), 5); dust(p.x + 8, sy(p), 5);
        }
        break;
      }
      case 'landing': p.vx = 0; p.vz = 0; anim = 'stamp'; if (p.t > 0.12) p.state = 'normal'; break;
      case 'dash': {
        p.vx = p.face * DASH; p.vz = dz * RUNZ * 0.5; anim = 'dash';
        if (Math.random() < 0.5) G.parts.push({ x: p.x - p.face * 6, y: sy(p) - 2, vx: -p.face * 20, vy: -10, life: 0.25, max: 0.25, c: '#c8c8d8', s: 1, g: 0 });
        if (p.t >= 0.24) { p.state = 'normal'; p.dashCd = 0.42; p.vx = p.face * RUN; }
        break;
      }
      case 'hurt': p.vx = approach(p.vx, 0, 300 * dt); p.vz = 0; anim = 'hurt'; if (p.t > 0.35) p.state = 'normal'; break;
      case 'grabbed': {
        p.vx = 0; p.vz = 0; anim = 'grabbed';
        if (inp.pressed.atk || inp.pressed.jump || inp.pressed.dash || inp.pressed.left || inp.pressed.right || inp.pressed.up || inp.pressed.down) {
          p.mash++; G.shake = Math.max(G.shake, 1.5); sfx('blip');
        }
        break;
      }
      case 'shoot': {
        p.vx = approach(p.vx, 0, 900 * dt); p.vz = 0; anim = 'shoot';
        while (p.fired < 3 && p.t >= p.fired * 0.06) {
          G.shots.push({ k: 'staple', x: p.x + p.face * 20, z: p.z, h: p.h + 34 - (p.fired - 1) * 3, vx: p.face * 340, dmg: 7, friendly: true, life: 0.8, w: 6 });
          p.fired++; sfx('staple');
        }
        if (p.t > 0.24) p.state = 'normal';
        break;
      }
      case 'cast': {
        p.vx = approach(p.vx, 0, 900 * dt); p.vz = 0; anim = 'cast';
        if (!p.fired && p.t > 0.3) { p.fired = 1; mailStorm(); }
        if (p.t > 0.6) p.state = 'normal';
        break;
      }
      case 'ult': {
        p.vx = p.face * 330; p.vz = dz * RUNZ * 0.4; anim = 'ult';
        for (const e of G.ents) if (e.enemy && !e.dead && !p.ultHit.has(e) && Math.abs(e.z - p.z) < 16 && Math.abs(e.x - p.x) < 22) {
          p.ultHit.add(e); hitEnemy(e, 60, p.face, 260, true);
        }
        if (Math.random() < 0.8) G.parts.push({ x: p.x - p.face * 10, y: sy(p) - rand(4, 54), vx: -p.face * 200, vy: 0, life: 0.2, max: 0.2, c: '#ffd34d', s: 1, g: 0 });
        const [a, b] = bounds();
        if (p.t > 0.95 || p.x <= a + 1 || p.x >= b - 1) { p.state = 'normal'; p.inv = 0.4; }
        break;
      }
      case 'dead': p.vx = approach(p.vx, 0, 400 * dt); p.vz = 0; anim = 'dead'; if (p.t > 1.4 && mode === 'play') showDead(); break;
    }
    if (anim !== p.anim) { p.anim = anim; p.animT = 0; }
    move(p, dt, true);
  }
  function startDash() {
    const p = G.player;
    p.state = 'dash'; p.t = 0; sfx('dash');
    G.seen.dash = true;
  }
  function skillStapler() {
    const p = G.player;
    if (p.mental < 12) return pop(p.x, sy(p) - 62, '멘탈 부족…', '#a8a3b8');
    p.mental -= 12; p.state = 'shoot'; p.t = 0; p.fired = 0;
  }
  function skillMail() {
    const p = G.player;
    if (p.mental < 45) return pop(p.x, sy(p) - 62, '멘탈 부족…', '#a8a3b8');
    p.mental -= 45; p.state = 'cast'; p.t = 0; p.fired = 0;
    pop(p.x, sy(p) - 66, '전체 회신!!', '#7fb4ff', true);
  }
  function skillUlt() {
    const p = G.player;
    if (p.gauge < 100) return;
    p.gauge = 0; p.state = 'ult'; p.t = 0; p.ultHit = new Set();
    G.banner = { text: '퇴근하겠습니다!!', t: 0 }; G.flash = 0.3; G.shake = 5; sfx('ult');
  }
  function mailStorm() {
    sfx('mail');
    const x0 = G.cam.x, x1 = G.cam.x + VW;
    for (let i = 0; i < 16; i++) G.parts.push({ k: 'mail', x: rand(x0, x1), y: camY() - rand(0, 60), vx: rand(-20, 20), vy: rand(160, 240), life: 1.2, max: 1.2, g: 0 });
    for (const e of G.ents) if (e.enemy && !e.dead && e.x > x0 - 10 && e.x < x1 + 10) setTimeout(() => { if (G && !e.dead) hitEnemy(e, 25, e.x < G.player.x ? -1 : 1, 60); }, 250);
  }

  // 공격 판정. 맞힌 적이 있으면 true
  function meleeHit(bx, by, bw, bh, dmg, kb, big, centered, zr = ATK_Z) {
    const p = G.player;
    const x0 = centered ? p.x + bx : (p.face > 0 ? p.x + bx : p.x - bx - bw);
    const h0 = p.h - (by + bh), h1 = p.h - by; // 판정 상자의 높이 범위
    let any = false;
    for (const e of G.ents) {
      if (!e.enemy || e.dead || e.lastAtk === p.atkId) continue;
      if (Math.abs(e.z - p.z) > zr) continue;
      if (e.x + e.w / 2 < x0 || e.x - e.w / 2 > x0 + bw) continue;
      if (e.h + e.hh < h0 || e.h > h1) continue;
      e.lastAtk = p.atkId;
      hitEnemy(e, dmg, centered ? (e.x < p.x ? -1 : 1) : p.face, kb, big);
      any = true;
    }
    for (const s of G.shots) if (!s.friendly && !s.dead && Math.abs(s.z - p.z) < zr && s.x > x0 - 4 && s.x < x0 + bw + 4 && s.h > h0 - 6 && s.h < h1 + 6) {
      s.dead = true; pop(s.x, FLOOR_Y + s.z - s.h - 8, '반려!', '#ff6464'); sfx('paper');
      for (let i = 0; i < 4; i++) G.parts.push({ x: s.x, y: FLOOR_Y + s.z - s.h, vx: rand(-60, 60), vy: rand(-80, 0), life: 0.4, max: 0.4, c: '#f7f7f2', s: 2, g: 300 });
    }
    if (any && big && !p.shouted) { p.shouted = true; pop(p.x + p.face * 4, sy(p) - 66, '넵!', '#ffffff', true); }
    return any;
  }

  function hitEnemy(e, dmg, dir, kb, big) {
    if (e.dead) return;
    e.hp -= dmg; e.flash = 0.12;
    const m = e.kbMul === undefined ? 1 : e.kbMul;
    e.vx = dir * kb * m;
    if (!e.flying && m > 0) e.vh = Math.max(e.vh, 90 * m);
    if (e.onHit) e.onHit(dmg);
    const p = G.player;
    p.gauge = Math.min(100, p.gauge + (big ? 7 : 4));
    G.stats.combo++; G.stats.comboT = 1.6; G.stats.maxCombo = Math.max(G.stats.maxCombo, G.stats.combo);
    G.hitstop = big ? 0.09 : 0.045;
    G.shake = Math.max(G.shake, big ? 4 : 1.5);
    sfx(big ? 'hit3' : 'hit');
    const ey = sy(e) - e.hh;
    pop(e.x + rand(-4, 4), ey - 4, String(dmg), big ? '#ffd34d' : '#ffffff');
    for (let i = 0; i < (big ? 8 : 4); i++) G.parts.push({ x: e.x, y: ey + e.hh / 2, vx: dir * rand(30, 140), vy: rand(-120, 20), life: 0.3, max: 0.3, c: Math.random() < 0.5 ? '#ffe066' : '#ffffff', s: 1, g: 300 });
    if (e.hp <= 0) { e.hp = 0; e.die(); }
  }
  function hurtPlayer(dmg, fromX) {
    const p = G.player;
    if (p.state === 'dead') return;
    if (p.inv > 0 || p.state === 'dash' || p.state === 'ult' || p.state === 'grabbed') return;
    p.hp = Math.max(0, p.hp - dmg);
    G.stats.combo = 0;
    pop(p.x, sy(p) - 62, `-${dmg}`, '#ff6464');
    G.shake = Math.max(G.shake, 4); G.flash = Math.max(G.flash, 0.15); sfx('hurt');
    if (p.hp <= 0) return killPlayer();
    p.inv = 1.0; p.state = 'hurt'; p.t = 0; p.vx = (p.x < fromX ? -1 : 1) * 140; p.vh = 150;
  }
  function killPlayer() {
    const p = G.player;
    if (p.grabbedBy) { p.grabbedBy.state = 'recover'; p.grabbedBy.t = 0; p.grabbedBy = null; }
    p.hp = 0; p.state = 'dead'; p.t = 0; p.vh = 180; p.vx = -p.face * 60; sfx('die');
  }

  // ===================== 등장인물·적 =====================
  function makeNpc(who, x, z, face, id) {
    return { type: 'npc', who, id, x, z, h: 0, w: 14, hh: 50, vx: 0, vz: 0, vh: 0, face: face || 1, anim: 'idle', animT: 0, alpha: 1,
      update(dt) { this.animT += dt; this.x += this.vx * dt; this.z += this.vz * dt; } };
  }
  function enemyBase(o) {
    return Object.assign({ enemy: true, h: 0, vx: 0, vz: 0, vh: 0, face: -1, flash: 0, t: 0, animT: 0, dead: false, lastAtk: -1, onGround: true }, o);
  }
  function dropMoney(x, z, n, value) {
    for (let i = 0; i < n; i++) { const m = makePickup(value >= 3000 ? 'money' : 'coin', x, z, value); m.vx = rand(-70, 70); m.vz = rand(-20, 20); m.vh = rand(120, 200); m.h = 10; G.ents.push(m); }
  }
  function enemyDied(e, money) {
    e.dead = true; G.stats.kills++; sfx('die');
    const ey = sy(e) - e.hh / 2;
    for (let i = 0; i < 10; i++) G.parts.push({ x: e.x, y: ey, vx: rand(-90, 90), vy: rand(-150, -20), life: 0.6, max: 0.6, c: ['#f7f7f2', '#c8d0dc', '#ffe066'][i % 3], s: 2, g: 400 });
    if (money) dropMoney(e.x, e.z, money[0], money[1]);
  }
  // 적이 플레이어 쪽 깊이로 맞춰 다가감
  function chaseZ(e, dt, speed) { const d = G.player.z - e.z; e.vz = approach(e.vz, Math.max(-speed, Math.min(speed, d * 3)), 200 * dt); }

  function makeSlime(x, z, small) {
    return enemyBase({
      type: 'slime', small, x, z, w: small ? 10 : 16, hh: small ? 7 : 11, hp: small ? 10 : 30, hopT: rand(0.3, 1), contact: small ? 6 : 10,
      update(dt) {
        const p = G.player, dx = p.x - this.x;
        this.hopT -= dt; this.animT += dt;
        if (this.onGround) {
          this.vx = approach(this.vx, 0, 500 * dt); this.vz = approach(this.vz, 0, 300 * dt);
          if (this.hopT <= 0 && p.state !== 'dead') {
            this.face = Math.sign(dx) || 1;
            this.vh = small ? 150 : 170; this.vx = this.face * (small ? 75 : 58);
            this.vz = Math.max(-40, Math.min(40, (p.z - this.z) * 2));
            this.hopT = rand(0.9, 1.4);
          }
        }
        move(this, dt);
      },
      frame() { return this.onGround && this.hopT < 0.25 ? 1 : 0; },
      die() {
        enemyDied(this, small ? [1, 500] : [1, 3000]);
        if (!small) for (const d of [-1, 1]) { const s = makeSlime(this.x + d * 4, this.z + d * 4, true); s.vx = d * 90; s.vh = 160; s.hopT = 0.8; G.ents.push(s); }
      },
    });
  }
  function makeBat(x, z) {
    return enemyBase({
      type: 'bat', flying: true, x, z, h: 40, w: 20, hh: 14, hp: 20, contact: 8, state: 'hover', cd: rand(0.8, 1.6), kbMul: 0.6, side: Math.random() < 0.5 ? -1 : 1,
      update(dt) {
        const p = G.player; this.t += dt; this.animT += dt; this.cd -= dt;
        const dx = p.x - this.x;
        this.face = Math.sign(dx) || 1;
        this.x += this.vx * dt; this.vx = approach(this.vx, 0, 300 * dt);
        if (this.state === 'hover') {
          const tx = p.x + this.side * 70 + Math.sin(this.t * 1.3) * 10, tz = Math.max(0, p.z - 6), th = 40 + Math.sin(this.t * 2.6) * 4;
          this.x = approach(this.x, tx, 70 * dt); this.z = approach(this.z, tz, 40 * dt); this.h = approach(this.h, th, 40 * dt);
          if (this.cd <= 0 && Math.abs(dx) < 110 && p.state !== 'dead') {
            this.state = 'swoop'; this.t2 = 0;
            const ex = p.x - this.x, ez = p.z - this.z, eh = 20 - this.h, d = Math.hypot(ex, ez, eh) || 1;
            this.sv = [ex / d * 180, ez / d * 180, eh / d * 180];
          }
        } else if (this.state === 'swoop') {
          this.t2 += dt;
          this.x += this.sv[0] * dt; this.z += this.sv[1] * dt; this.h = Math.max(8, this.h + this.sv[2] * dt);
          if (this.t2 > 0.8) { this.state = 'hover'; this.cd = rand(1.3, 2.2); this.side = -this.side; }
        }
        this.z = Math.max(0, Math.min(ZMAX, this.z));
      },
      onHit() { this.state = 'hover'; this.cd = rand(1, 1.6); },
      frame() { return Math.floor(this.animT * (this.state === 'swoop' ? 14 : 8)) % 2; },
      die() { enemyDied(this, [1, 3000]); },
    });
  }
  const ZLINES = ['이것 좀 봐줄래?', '잠깐 시간 돼?', '5분이면 돼~', '이것만 하고 가'];
  const RESCUED_LINES = ['…어? 내가 왜 여기 있지?', '퇴근… 퇴근해야지!', '고마워요, 신입 씨!', '나 오늘 몇 시간째야…?'];
  function makeZombie(x, z) {
    return enemyBase({
      type: 'zombie', look: Math.random() < 0.5 ? 'zombie' : 'zombie2', x, z, w: 16, hh: 50, hp: 60, state: 'walk', grabCd: 0, kbMul: 0.5, contact: 0,
      update(dt) {
        const p = G.player, dx = p.x - this.x, dz = p.z - this.z;
        this.t += dt; this.animT += dt; this.grabCd -= dt;
        switch (this.state) {
          case 'walk':
            if (p.state !== 'dead') {
              this.face = Math.sign(dx) || 1;
              chaseZ(this, dt, 26);
              this.vx = approach(this.vx, Math.abs(dx) > 22 ? this.face * 28 : 0, 200 * dt);
            } else { this.vx = approach(this.vx, 0, 200 * dt); this.vz = 0; }
            if (Math.abs(dx) < 32 && Math.abs(dz) < 8 && this.grabCd <= 0 && p.state !== 'dead' && p.state !== 'grabbed') {
              this.state = 'wind'; this.t = 0; this.vx = 0; this.vz = 0; this.line = ZLINES[Math.floor(Math.random() * ZLINES.length)];
            }
            break;
          case 'wind': this.vx = approach(this.vx, 0, 400 * dt); if (this.t > 0.55) { this.state = 'lunge'; this.t = 0; this.vx = this.face * 150; } break;
          case 'lunge': {
            this.vx = approach(this.vx, 0, 300 * dt);
            if (p.state !== 'dash' && p.state !== 'ult' && p.state !== 'dead' && p.inv <= 0 && p.state !== 'grabbed' && touching(this, p)) {
              this.state = 'grab'; this.t = 0; p.state = 'grabbed'; p.t = 0; p.mash = 0; p.grabbedBy = this; p.face = -this.face;
              pop(p.x, sy(p) - 70, '연타로 탈출!', '#ffd34d', true);
            } else if (this.t > 0.3) { this.state = 'recover'; this.t = 0; this.grabCd = 1.2; }
            break;
          }
          case 'grab':
            this.vx = 0; this.vz = 0; this.x = approach(this.x, p.x - this.face * 18, 200 * dt); this.z = approach(this.z, p.z, 60 * dt);
            p.hp -= 7 * dt;
            if (p.hp <= 0) { killPlayer(); this.state = 'recover'; this.t = 0; break; }
            if (p.mash >= 6) {
              p.state = 'normal'; p.grabbedBy = null; p.inv = 0.8; p.vx = this.face * 120;
              this.state = 'stun'; this.t = 0; this.vx = -this.face * 120; this.grabCd = 2;
              pop(p.x, sy(p) - 66, '칼같이 거절!', '#7fb4ff', true); G.shake = 3; sfx('hit');
            }
            break;
          case 'stun': this.vx = approach(this.vx, 0, 300 * dt); if (this.t > 1.0) this.state = 'walk'; break;
          case 'recover': case 'stagger': this.vx = approach(this.vx, 0, 300 * dt); this.vz = 0; if (this.t > (this.state === 'stagger' ? 0.3 : 0.7)) { this.state = 'walk'; this.grabCd = Math.max(this.grabCd, 0.6); } break;
          case 'rescued':
            this.vx = -28; this.vz = approach(this.vz, -20, 60 * dt); this.face = -1; this.alpha = Math.max(0, 1 - Math.max(0, this.t - 2) / 1.2);
            if (this.t > 3.2) this.gone = true;
            break;
        }
        move(this, dt);
      },
      onHit() {
        if (this.state === 'wind' || this.state === 'lunge') { this.state = 'stagger'; this.t = 0; }
        if (this.state === 'grab') { const p = G.player; p.state = 'normal'; p.grabbedBy = null; p.inv = 0.6; this.state = 'stagger'; this.t = 0; }
      },
      anim() {
        if (this.state === 'rescued') return { ch: this.look === 'zombie2' ? 'worker2' : 'worker', a: 'run' };
        const a = { walk: 'zwalk', wind: 'zwind', lunge: 'zgrab', grab: 'zgrab', stun: 'zdaze', recover: 'zwalk', stagger: 'zdaze' }[this.state] || 'zwalk';
        return { ch: this.look, a };
      },
      die() {
        // 쓰러뜨리면 정신을 차리고 퇴근함
        this.enemy = false; this.state = 'rescued'; this.t = 0; this.hp = 0;
        G.stats.kills++; G.rescued++; sfx('cooler');
        const p = G.player;
        if (p.grabbedBy === this) { p.state = 'normal'; p.grabbedBy = null; }
        G.pops.push({ x: this.x, y: sy(this) - 62, text: RESCUED_LINES[G.rescued % RESCUED_LINES.length], c: '#ffffff', t: 0, life: 2.8, bubble: true, follow: this });
        const c = makePickup('coffee', this.x, this.z, 0); c.vh = 180; c.vx = 30; c.h = 20; G.ents.push(c);
        dropMoney(this.x, this.z, 2, 3000);
      },
    });
  }
  function makeCopier(x, z, passive) {
    return enemyBase({
      type: 'copier', passive, x, z, w: 30, hh: 34, hp: 50, kbMul: 0, fireT: 1.5, contact: 0,
      update(dt) {
        this.animT += dt;
        const p = G.player, dx = p.x - this.x;
        if (!this.passive) {
          this.face = Math.sign(dx) || 1;
          if (Math.abs(dx) < 260 && p.state !== 'dead') this.fireT -= dt;
          if (this.fireT <= 0) { // 자기 줄(깊이)을 따라 종이를 쏨 → 위아래로 피하면 됨
            this.fireT = 2.0; sfx('paper');
            G.shots.push({ k: 'paper', x: this.x + this.face * 12, z: this.z, h: 14, vx: this.face * 150, dmg: 10, life: 2.5, w: 8 });
          }
        }
        this.vx = 0; this.vz = 0; move(this, dt);
      },
      frame() { return !this.passive && this.fireT < 0.35 ? 1 : 0; },
      shakeX() { return !this.passive && this.fireT < 0.35 ? (Math.random() < 0.5 ? -1 : 1) : 0; },
      die() { enemyDied(this, [3, 3000]); G.shake = Math.max(G.shake, 4); for (let i = 0; i < 14; i++) G.parts.push({ x: this.x, y: sy(this) - 12, vx: rand(-120, 120), vy: rand(-220, -40), life: 0.9, max: 0.9, c: '#f7f7f2', s: 3, g: 350 }); },
    });
  }
  function makePickup(kind, x, z, value) {
    return { type: 'pickup', kind, value, x, z, h: 0, w: 8, hh: 7, vx: 0, vz: 0, vh: 0, t: 0, magnet: false,
      update(dt) {
        this.t += dt;
        const p = G.player, d = Math.hypot(p.x - this.x, (p.z - this.z) * 1.5);
        if (d < 40 && this.t > 0.3 && p.state !== 'dead') this.magnet = true;
        if (this.magnet) { const k = Math.min(1, dt * 10); this.x += (p.x - this.x) * k; this.z += (p.z - this.z) * k; this.h += (24 - this.h) * k; }
        else { this.vx = approach(this.vx, 0, (this.onGround ? 400 : 30) * dt); this.vz = approach(this.vz, 0, 200 * dt); move(this, dt); }
        if (d < 14 && this.t > 0.2) {
          this.gone = true;
          if (this.kind === 'coffee') { p.hp = Math.min(p.maxHp, p.hp + 30); p.mental = Math.min(100, p.mental + 30); pop(p.x, sy(p) - 64, '커피 충전!', '#5fe07a'); sfx('cooler'); }
          else { G.money += this.value; sfx('coin'); }
        }
      } };
  }
  function makeCooler(x, cp) {
    return { type: 'cooler', cp, x, z: 0, h: 0, w: 14, hh: 30, vx: 0, vz: 0,
      update() {
        const p = G.player;
        if (Math.abs(p.x - this.x) < 18 && p.z < 16 && p.state !== 'dead') {
          if (!this.touched) {
            this.touched = true;
            p.hp = p.maxHp; p.mental = 100;
            if (G.eventDone && G.cp !== this.cp) { G.cp = this.cp; writeSave(); }
            pop(this.x, FLOOR_Y - 40, G.eventDone ? '꿀꺽… 저장 완료!' : '꿀꺽!', '#7fd8ff', true); sfx('cooler');
          }
        } else this.touched = false;
      } };
  }
  function spawnEnemy(def) {
    const z = def.z !== undefined ? def.z : rand(6, ZMAX - 4);
    const x = def.side === 'L' ? G.lock - 24 : def.side === 'R' ? G.lock + VW + 24 : G.lock + VW * (def.fx || 0.5);
    let e;
    switch (def.type) {
      case 'zombie': e = makeZombie(x, z); G.zombiesMet = (G.zombiesMet || 0) + 1; break;
      case 'slime': e = makeSlime(x, z, false); break;
      case 'bat': e = makeBat(x, z); break;
      case 'copier': e = makeCopier(x, 4, false); e.h = 60; e.vh = 0; G.shake = Math.max(G.shake, 3); break; // 위에서 쿵 떨어짐
    }
    if (e) G.ents.push(e);
  }

  // ===================== 효과 =====================
  function pop(x, y, text, c, big) { G.pops.push({ x, y, text, c, t: 0, life: big ? 1.1 : 0.7, big }); }
  function dust(x, y, n) { for (let i = 0; i < n; i++) G.parts.push({ x: x + rand(-4, 4), y: y - 1, vx: rand(-30, 30), vy: rand(-30, -5), life: 0.35, max: 0.35, c: '#cfc8b8', s: 1, g: 0 }); }

  // ===================== 전투 구역 =====================
  function updateArena(dt) {
    const p = G.player;
    G.goT = Math.max(0, G.goT - dt);
    if (!G.eventDone || G.cut) return;
    if (!G.arena) {
      L.arenas.forEach((a, i) => {
        if (G.arena || G.cleared.has(i)) return;
        if (p.x > a.x0 + VW * 0.45) { G.arena = { i, wave: -1, t: 0.6 }; G.lock = a.x0; hint(null); }
      });
      return;
    }
    const A = G.arena, a = L.arenas[A.i];
    const alive = G.ents.some(e => e.enemy && !e.dead);
    if (alive) return;
    A.t -= dt;
    if (A.t > 0) return;
    if (A.wave + 1 < a.waves.length) {
      A.wave++; A.t = 1.0;
      for (const d of a.waves[A.wave]) spawnEnemy(d);
      if (A.wave === 0) { G.banner = { text: '야근 시작!', t: 0 }; }
    } else {
      G.cleared.add(A.i); G.arena = null; G.lock = null; G.goT = 4;
      G.banner = { text: '정리 완료!', t: 0, quiet: true };
    }
  }

  // ===================== 이야기(컷신) =====================
  const say = (who, text) => ({ t: 'say', who, text });
  const wait = s => ({ t: 'wait', s });
  const until = (fn, ctrl = true) => ({ t: 'until', fn, ctrl });
  const act = fn => ({ t: 'do', fn });
  const walk = (ent, x, speed = 45, z) => ({ t: 'walk', ent, x, z, speed });
  const NAMES = { jiwoo: ['한지우', '#7fb4ff'], oh: ['오대리', '#f0a860'], bujang: ['마부장', '#ff7a7a'], room: ['회의실 안', '#b8b4c8'] };

  function runCut(gen) { G.cut = { gen, cur: null }; nextCmd(); }
  function nextCmd() {
    for (; ;) {
      const r = G.cut.gen.next();
      if (r.done) { G.cut = null; return; }
      const c = r.value;
      if (c.t === 'do') { c.fn(); continue; }
      if (c.t === 'say') { c.shown = 0; }
      G.cut.cur = c; return;
    }
  }
  function updateCut(dt) {
    if (!G.cut) return;
    const c = G.cut.cur;
    switch (c.t) {
      case 'say': {
        const before = Math.floor(c.shown);
        c.shown = Math.min(c.text.length, c.shown + dt * 32);
        if (Math.floor(c.shown) !== before && Math.floor(c.shown) % 3 === 0) sfx('blip');
        const ok = input.pressed.confirm || input.pressed.atk || input.pressed.jump;
        if (ok) { if (c.shown < c.text.length) c.shown = c.text.length; else nextCmd(); }
        for (const e of G.ents) if (e.type === 'npc') e.anim = e.who === c.who ? 'talk' : 'idle';
        break;
      }
      case 'wait': c.s -= dt; if (c.s <= 0) nextCmd(); break;
      case 'until': if (c.fn()) nextCmd(); break;
      case 'walk': {
        const e = c.ent, d = c.x - e.x, dz = c.z === undefined ? 0 : c.z - e.z;
        if (Math.abs(d) > 1) e.face = Math.sign(d);
        e.anim = 'run';
        if (Math.abs(d) < 2 && Math.abs(dz) < 2) { e.vx = 0; e.vz = 0; e.anim = 'idle'; nextCmd(); }
        else { const n = Math.hypot(d, dz) || 1; e.vx = d / n * c.speed; e.vz = dz / n * c.speed; }
        break;
      }
    }
  }
  function hint(text) { G.hint = text ? { text, t: 0 } : null; }
  const H = isTouch ? {
    move: '◀ ▶ ▲ ▼ 로 사무실 안을 돌아다녀요', atk: '공격 버튼 연타 → 3단 콤보! (점프 중 ▼+공격: 결재 도장)',
    dash: '대시 = 회전의자 슬라이딩! 미끄러지는 동안 무적', cooler: '정수기에서 물을 마시면 체력 회복 + 저장',
    skills: '스테이플러 · 전체회신: 멘탈을 써요 / 칼퇴 게이지가 차면 필살!', go: '오른쪽으로! 회의실을 찾아가자',
  } : {
    move: '방향키(또는 WASD)로 이동 · ↑↓는 안쪽/앞쪽 · Space 점프', atk: 'J 연타 → 3단 콤보! (점프 중 ↓+J: 결재 도장)',
    dash: 'K: 회전의자 슬라이딩! 미끄러지는 동안 무적', cooler: '정수기에서 물을 마시면 체력 회복 + 저장',
    skills: 'U 스테이플러 · I 전체회신 (멘탈 사용) / 칼퇴 게이지가 차면 O 필살!', go: '오른쪽으로! 회의실을 찾아가자',
  };

  function* prologue() {
    const p = G.player;
    const oh = G.ents.find(e => e.id === 'oh');
    yield act(() => { G.fade = 1; G.fadeTo = 0; });
    yield wait(0.8);
    yield say('oh', '어서 와요, 지우 씨! 오늘부터 우리 팀이에요.');
    yield say('oh', '저는 지우 씨 사수, 오대리예요. 모르는 건 뭐든 물어봐요!');
    yield say('jiwoo', '잘 부탁드립니다! (목표는 단 하나… 칼퇴!)');
    yield say('oh', '첫 업무는… 저기 복사기 좀 봐 줄래요? 또 종이가 걸렸대요.');
    yield act(() => hint(H.move));
    const copier = G.ents.find(e => e.id === 'tutCopier');
    yield until(() => p.x > copier.x - 90);
    yield act(() => {
      hint(null); G.shake = 4; sfx('paper');
      const s = makeSlime(copier.x - 18, copier.z + 10, false); s.vx = -70; s.vh = 170; s.hopT = 1.2; G.ents.push(s);
    });
    yield wait(0.7);
    yield say('jiwoo', '복사기에서… 종이가 기어 나왔다?!');
    yield say('oh', '아, 그거 종이걸림이에요. 그냥 때리면 돼요!');
    yield act(() => hint(H.atk));
    yield until(() => !G.ents.some(e => e.enemy && !e.dead && e.type === 'slime'));
    yield act(() => hint(null));
    yield say('oh', '오… 신입이 복사기를 때려서 고치네? 인재다!');
    yield say('oh', '참, 바닥에 떨어진 돈은 주워요. 이 회사는 월급을 그렇게 줘요.');
    yield act(() => hint(H.dash));
    yield until(() => G.seen.dash);
    yield wait(1.2);
    yield act(() => hint(H.cooler));
    yield until(() => Math.abs(p.x - L.cps[0]) < 18 && p.z < 16);
    yield act(() => hint(null));
    yield say('jiwoo', '(꿀꺽… 정수기 물이 이렇게 맛있었나?)');

    // ---- 오후 5시 59분 ----
    yield act(() => { G.fadeTo = 1; });
    yield wait(0.7);
    yield act(() => {
      G.clock = 17 * 60 + 59;
      p.x = L.jiwooDeskX + 40; p.z = 26; p.h = 0; p.vx = 0; p.vz = 0; p.face = 1; p.state = 'normal';
      p.hp = p.maxHp; p.mental = 100;
      oh.x = L.ohX; oh.z = 20; oh.face = -1;
      G.cam.x = 0;
      G.banner = { text: '그리고… 오후 5시 59분', t: 0, quiet: true };
      G.fadeTo = 0;
    });
    yield wait(1.6);
    yield say('jiwoo', '(드디어 퇴근 1분 전… 가방 챙기고… 자연스럽게…)');
    let bu;
    yield act(() => { sfx('hit'); G.bossDoorOpen = 1; bu = makeNpc('bujang', L.bossDoorX, 0, -1, 'bujang'); G.ents.push(bu); });
    yield walk(bu, p.x + 36, 40, p.z);
    yield say('bujang', '아, 지우 씨~ 첫날 고생 많았어.');
    yield say('bujang', '근데 이것만 하고 가.');
    yield say('jiwoo', '네…? 지금 6시인데요…');
    yield act(() => { G.clock = 18 * 60; G.flicker = 1.6; sfx('boom'); G.shake = 6; });
    yield wait(1.7);
    yield act(() => { G.night = true; G.flicker = 0; });
    yield say('bujang', '흐흐흐… 이것만… 이것만… 이것만 하고 가…');
    yield walk(bu, L.gateX + 160, 70, 10);
    yield act(() => { bu.gone = true; });
    yield act(() => { oh.x = p.x - 40; oh.z = p.z; oh.face = 1; G.flash = 0.2; });
    yield say('oh', '지우 씨, 잘 들어요! 이 회사는 6시가 되면 이상해져요.');
    yield say('oh', '사람들 스트레스가 괴물이 되고… 붙잡히면 영원히 야근하게 돼요.');
    yield say('oh', '자정 전에 꼭 빠져나가야 해요! 일단 회의실 쪽으로—');
    yield act(() => { G.flicker = 0.6; sfx('boom'); });
    yield wait(0.6);
    yield act(() => { oh.gone = true; G.flicker = 0; });
    yield wait(0.5);
    yield say('jiwoo', '…오대리님? …저 오늘 첫 출근인데요?');
    yield act(() => {
      G.eventDone = true; G.clockRun = true; G.cp = 0; writeSave();
      const tc = G.ents.find(e => e.id === 'tutCopier'); if (tc) tc.gone = true;
      hint(H.skills);
      setTimeout(() => { if (G && G.hint && G.hint.text === H.skills) hint(H.go); }, 6000);
    });
  }
  function* ending() {
    const p = G.player;
    yield act(() => { hint(null); p.vx = 0; p.vz = 0; });
    yield say('jiwoo', '회의실… 오대리님이 여기로 오라고 했는데.');
    yield say('room', '그럼 처음부터 다시 정리해 보면…');
    yield say('room', '그럼 처음부터 다시 정리해 보면…');
    yield say('room', '그럼… 처음부터… 다시…');
    yield say('jiwoo', '…이 회의, 끝나긴 하는 거야?');
    yield act(() => { G.fadeTo = 1; });
    yield wait(0.8);
    yield act(() => showClear());
  }

  // ===================== 갱신 =====================
  function camY() { return SCENE_H - VH; }
  function update(dt) {
    if (G.hitstop > 0) { G.hitstop -= dt; return; }
    G.time += dt;
    if (G.clockRun && mode === 'play') G.clock += dt * 0.2;
    if (!G.cut || G.clockRun) G.stats.time += dt;
    G.stats.comboT -= dt; if (G.stats.comboT <= 0) G.stats.combo = 0;
    updateCut(dt);
    const ctrl = !G.cut || (G.cut.cur && G.cut.cur.t === 'until' && G.cut.cur.ctrl);
    updatePlayer(dt, ctrl ? input : NOINPUT);
    const freeze = G.cut && !ctrl;
    const p = G.player;
    updateArena(dt);

    for (const e of G.ents) {
      if (e.enemy && freeze) { e.animT = (e.animT || 0) + dt; continue; }
      e.flash = Math.max(0, (e.flash || 0) - dt);
      e.update(dt);
      if (e.enemy && !e.dead && e.contact && p.state !== 'dead' && touching(e, p)) hurtPlayer(e.contact, e.x);
    }
    G.ents = G.ents.filter(e => !e.dead && !e.gone);

    for (const s of G.shots) {
      s.life -= dt; s.x += s.vx * dt;
      if (s.life <= 0) { s.dead = true; continue; }
      if (s.friendly) {
        for (const e of G.ents) if (e.enemy && !e.dead && Math.abs(e.z - s.z) < 9 && Math.abs(e.x - s.x) < e.w / 2 + 3 && s.h > e.h - 4 && s.h < e.h + e.hh + 4) { hitEnemy(e, s.dmg, Math.sign(s.vx), 40); s.dead = true; break; }
      } else if (Math.abs(p.z - s.z) < 8 && Math.abs(p.x - s.x) < p.w / 2 + 4 && s.h > p.h - 4 && s.h < p.h + p.hh && p.state !== 'dash' && p.state !== 'ult' && p.inv <= 0 && p.state !== 'dead') {
        hurtPlayer(s.dmg, s.x - s.vx); s.dead = true;
      }
    }
    G.shots = G.shots.filter(s => !s.dead);
    for (const q of G.parts) { q.life -= dt; q.vy += (q.g || 0) * dt; q.x += q.vx * dt; q.y += q.vy * dt; }
    G.parts = G.parts.filter(q => q.life > 0);
    for (const q of G.pops) { q.t += dt; if (q.follow) { q.x = q.follow.x; q.y = sy(q.follow) - 62; } }
    G.pops = G.pops.filter(q => q.t < q.life);
    if (G.banner) { G.banner.t += dt; if (G.banner.t > 1.8) G.banner = null; }
    if (G.hint) G.hint.t += dt;
    G.flicker = Math.max(0, G.flicker - (G.cut ? 0 : dt));
    G.flash = Math.max(0, G.flash - dt);
    G.shake = Math.max(0, G.shake - dt * 14);
    G.fade = approach(G.fade, G.fadeTo, dt * 2.5);

    // 카메라: 가로로만 따라감. 전투 구역에서는 고정
    let tx;
    if (G.lock !== null) tx = G.lock;
    else {
      tx = p.x + (p.state === 'dead' ? 0 : p.face * 28) - VW / 2;
      const maxX = G.eventDone ? L.W - VW : Math.max(0, L.gateX + 10 - VW);
      tx = Math.max(0, Math.min(maxX, tx));
    }
    G.cam.x += (tx - G.cam.x) * Math.min(1, dt * 6);

    // 끝
    if (G.eventDone && !G.clearing && p.x >= L.exitX && !G.cut && !G.arena) { G.clearing = true; runCut(ending()); }
  }

  function drawText(t, x, y, c, font = F11, align = 'left', shadow = true) {
    ctx.font = font; ctx.textAlign = align; ctx.textBaseline = 'top';
    if (shadow) { ctx.fillStyle = '#000000b0'; ctx.fillText(t, x + 1, y + 1); }
    ctx.fillStyle = c; ctx.fillText(t, x, y);
  }
  function wrap(text, maxW, font) {
    ctx.font = font;
    const out = [];
    for (const para of text.split('\n')) {
      let line = '';
      for (const ch of para) {
        if (ctx.measureText(line + ch).width > maxW && line) { out.push(line); line = ch.trim() ? ch : ''; }
        else line += ch;
      }
      out.push(line);
    }
    return out;
  }

  function bubble(x, y, text) {
    ctx.font = F9;
    const w = Math.ceil(ctx.measureText(text).width) + 8, h = 14;
    const bx = Math.round(Math.max(2, Math.min(VW - w - 2, x - w / 2))), by = Math.round(y - h);
    ctx.fillStyle = '#1b1626'; ctx.fillRect(bx - 1, by - 1, w + 2, h + 2);
    ctx.fillStyle = '#ffffff'; ctx.fillRect(bx, by, w, h);
    ctx.fillRect(Math.round(x) - 2, by + h, 4, 2); ctx.fillRect(Math.round(x) - 1, by + h + 2, 2, 1);
    drawText(text, bx + 4, by + 2, '#1b1626', F9, 'left', false);
  }
  function drawSign(x, y, text, c) {
    const lines = text.split('\n');
    ctx.fillStyle = '#1b1626'; ctx.fillRect(x - 1, y - 1, 30, lines.length * 11 + 6);
    ctx.fillStyle = '#f4f1ea'; ctx.fillRect(x, y, 28, lines.length * 11 + 4);
    ctx.fillStyle = c; ctx.fillRect(x, y, 28, 2);
    lines.forEach((l, i) => drawText(l, x + 14, y + 3 + i * 11, '#1b1626', F9, 'center', false));
  }


  // ===================== 그리기 =====================
  function theme() {
    if (G.flicker > 0) return Math.random() < 0.5 ? 'day' : 'night';
    return G.night ? 'night' : 'day';
  }
  // 벽 조각 순서: 창문(a) / 화이트보드·책장(b) / 탕비실(c)
  const WALL_PATTERN = ['a', 'b', 'a', 'a', 'c', 'a', 'b', 'a'];
  function wallFor(i, night) {
    const v = WALL_PATTERN[((i % WALL_PATTERN.length) + WALL_PATTERN.length) % WALL_PATTERN.length];
    if (v === 'a') return ART.img(night ? 'bg_wall_night' : 'bg_wall_day');
    return ART.img(`bg_wall_${v}${night ? '_night' : ''}`) || ART.img(night ? 'bg_wall_night' : 'bg_wall_day');
  }
  const WALL_W = 156, WALL_H = 160; // 벽 그림 한 장 = 월드 156×160 (고해상도 312×320)

  function drawFloor(cx, cy, night) {
    const top = FLOOR_Y - cy, bot = FLOOR_Y + ZMAX - cy;
    ctx.fillStyle = night ? '#2b3150' : '#5a6a90'; ctx.fillRect(0, top, VW, bot - top);
    // 카펫 결: 앞으로 올수록 줄 간격이 넓어짐 (원근)
    ctx.fillStyle = night ? '#262b47' : '#52618a';
    for (let z = 4, gap = 5; z < ZMAX; z += gap, gap += 1.2) ctx.fillRect(0, Math.round(top + z), VW, 1);
    // 카펫 이음매: 뒤에서 앞으로 퍼지는 사선
    ctx.fillStyle = night ? '#22263f' : '#4b5a80';
    const step = 48, x0 = Math.floor((cx - 40) / step) * step;
    for (let x = x0; x < cx + VW + 40; x += step) {
      const k = (x - cx - VW / 2) / VW; // 화면 가운데에서 멀수록 기울기 큼
      for (let z = 0; z < ZMAX; z += 1) ctx.fillRect(Math.round(x - cx + k * z * 0.9), Math.round(top + z), 1, 1);
    }
    // 걸레받이, 바닥 앞쪽 끝
    ctx.fillStyle = night ? '#16182a' : '#7a6650'; ctx.fillRect(0, top - 3, VW, 3);
    ctx.fillStyle = night ? '#101220' : '#3f4a68'; ctx.fillRect(0, bot, VW, Math.max(0, VH - bot + 4));
  }

  function drawProp(d, x, cy, night, now) {
    const base = FLOOR_Y - cy; // 뒷벽 바닥선
    switch (d.k) {
      case 'desk': {
        const art = ART.img('bg_desk');
        if (art) ctx.drawImage(art, Math.round(x - 24), base - 46, 48, 48);
        else { ctx.fillStyle = '#a87440'; ctx.fillRect(Math.round(x - 22), base - 30, 44, 3); ctx.fillRect(Math.round(x - 20), base - 27, 2, 27); ctx.fillRect(Math.round(x + 18), base - 27, 2, 27); }
        if (d.name) { ctx.fillStyle = '#1b1626'; ctx.fillRect(Math.round(x - 20), base - 37, 18, 6); ctx.fillStyle = '#e9c46a'; ctx.fillRect(Math.round(x - 19), base - 36, 16, 4); }
        break;
      }
      case 'plant': { const im = ART.img('bg_plant'); if (im) ctx.drawImage(im, Math.round(x - 8), base - 32, 16, 32); break; }
      case 'vending': { const im = ART.img('bg_vending'); if (im) ctx.drawImage(im, Math.round(x - 12), base - 48, 24, 48); break; }
      case 'bossdoor': {
        const im = ART.img('bg_gate');
        if (im) ctx.drawImage(im, Math.round(x - 16), base - 75, 32, 75);
        else { ctx.fillStyle = '#3a2a22'; ctx.fillRect(Math.round(x - 14), base - 70, 28, 70); }
        if (G.bossDoorOpen) { ctx.fillStyle = '#0c0a12'; ctx.fillRect(Math.round(x - 12), base - 66, 24, 66); }
        drawSign(Math.round(x - 14), base - 108, '부장실\n관계자 외\n출입 금지', '#c0392b');
        break;
      }
      case 'door': {
        const im = ART.img('bg_door');
        if (im) ctx.drawImage(im, Math.round(x - 16), base - 56, 32, 56);
        else { ctx.fillStyle = '#8a5a3a'; ctx.fillRect(Math.round(x - 16), base - 52, 32, 52); }
        if (night) { ctx.fillStyle = `rgba(255,240,180,${0.45 + Math.sin(now / 200) * 0.2})`; ctx.fillRect(Math.round(x - 16), base - 2, 32, 2); }
        drawSign(Math.round(x - 14), base - 74, d.text, '#3a6ad8');
        break;
      }
      case 'poster': {
        const lines = d.text.split('\n');
        ctx.font = F9;
        const w = Math.max(...lines.map(l => Math.ceil(ctx.measureText(l).width))) + 10, h = 10 + lines.length * 11;
        const px = Math.round(x - w / 2), py = base - 84;
        ctx.fillStyle = '#1b1626'; ctx.fillRect(px - 1, py - 1, w + 2, h + 2);
        ctx.fillStyle = '#fbf8ef'; ctx.fillRect(px, py, w, h);
        ctx.fillStyle = '#d24a3a'; ctx.fillRect(px, py, w, 4);
        lines.forEach((l, i) => drawText(l, px + w / 2, py + 7 + i * 11, '#1b1626', F9, 'center', false));
        break;
      }
    }
  }

  function drawWorld(now) {
    const night = theme() === 'night';
    const sx = G.shake ? Math.round(rand(-G.shake, G.shake)) : 0, sy0 = G.shake ? Math.round(rand(-G.shake, G.shake)) : 0;
    const cx = Math.round(G.cam.x) + sx, cy = camY() + sy0;
    ctx.clearRect(0, 0, VW, VH);

    // 1) 뒷벽 소품 + 바닥
    for (const d of L.props) if (d.k !== 'light' && d.x > cx - 80 && d.x < cx + VW + 80) drawProp(d, d.x - cx, cy, night, now);
    for (const e of G.ents) if (e.type === 'cooler' && e.x > cx - 30 && e.x < cx + VW + 30) drawCooler(e, e.x - cx, cy);
    // 2) 밤: 지금까지 그린 소품만 어둡게
    if (night) { ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = 'rgba(14,18,58,0.55)'; ctx.fillRect(0, 0, VW, VH); }
    // 3) 벽 그림과 바닥을 맨 뒤에 깔기
    ctx.globalCompositeOperation = 'destination-over';
    drawFloor(cx, cy, night);
    for (let wx = Math.floor(cx / WALL_W) * WALL_W; wx < cx + VW; wx += WALL_W) {
      const im = wallFor(Math.round(wx / WALL_W), night);
      if (im) ctx.drawImage(im, wx - cx, FLOOR_Y - WALL_H - cy, WALL_W, WALL_H);
    }
    ctx.fillStyle = night ? '#141626' : '#d8d6cc'; ctx.fillRect(0, 0, VW, VH);
    ctx.globalCompositeOperation = 'source-over';

    // 프롤로그: 부장실 쪽 출입 통제 테이프
    if (!G.eventDone) {
      const tx = L.gateX - cx;
      if (tx > -10 && tx < VW + 10) {
        for (const z of [2, ZMAX - 2]) { ctx.fillStyle = '#c8c8d0'; ctx.fillRect(Math.round(tx - 1), FLOOR_Y + z - cy - 26, 3, 26); }
        for (let z = 2; z < ZMAX - 2; z += 2) { ctx.fillStyle = Math.floor(z / 4) % 2 ? '#1b1626' : '#ffd34d'; ctx.fillRect(Math.round(tx), FLOOR_Y + z - cy - 22, 2, 3); }
      }
    }

    // 4) 그림자 → 캐릭터(깊이 순서) → 탄환
    const list = G.ents.filter(e => e.type !== 'cooler').concat([G.player]).sort((a, b) => a.z - b.z);
    for (const e of list) drawShadow(e, cx, cy);
    for (const e of list) e === G.player ? drawPlayer(cx, cy) : drawEnt(e, cx, cy);
    for (const s of G.shots) {
      const img = ART.item(s.k);
      ctx.drawImage(img, Math.round(s.x - img.width / 2 - cx), Math.round(FLOOR_Y + s.z - s.h - img.height / 2 - cy));
    }
    for (const q of G.parts) {
      ctx.globalAlpha = Math.min(1, q.life / q.max * 1.5);
      if (q.k === 'mail') ctx.drawImage(ART.item('mail'), Math.round(q.x - cx), Math.round(q.y - cy));
      else { ctx.fillStyle = q.c; ctx.fillRect(Math.round(q.x - cx), Math.round(q.y - cy), q.s, q.s); }
    }
    ctx.globalAlpha = 1;

    // 5) 밤 조명
    if (night) {
      ctx.globalCompositeOperation = 'lighter';
      for (const d of L.props) {
        if (d.k !== 'light') continue;
        const lx = d.x - cx;
        if (lx < -80 || lx > VW + 80) continue;
        if (d.flicker && Math.sin(now / 90 + d.x) > 0.6) continue;
        ctx.fillStyle = 'rgba(200,255,190,0.06)';
        ctx.beginPath(); ctx.moveTo(lx - 10, -cy - 30); ctx.lineTo(lx + 10, -cy - 30); ctx.lineTo(lx + 46, FLOOR_Y + ZMAX - cy); ctx.lineTo(lx - 46, FLOOR_Y + ZMAX - cy); ctx.fill();
      }
      ctx.globalCompositeOperation = 'source-over';
    }

    // 6) 말풍선·숫자
    for (const q of G.pops) {
      const k = q.t / q.life, yy = q.y - (q.bubble ? 0 : k * 16) - cy, xx = q.x - cx;
      ctx.globalAlpha = k > 0.75 ? (1 - k) * 4 : 1;
      if (q.bubble) bubble(xx, yy, q.text);
      else drawText(q.text, Math.round(xx), Math.round(yy), q.c, q.big ? F11 : F9, 'center');
    }
    ctx.globalAlpha = 1;
    for (const e of G.ents) if (e.type === 'zombie' && e.state === 'wind') bubble(e.x - cx, sy(e) - 62 - cy, e.line);
  }

  function drawShadow(e, cx, cy) {
    const w = e.type === 'pickup' ? 6 : e.type === 'copier' ? 16 : e.type === 'slime' ? (e.small ? 6 : 9) : 9;
    const k = Math.max(0.35, 1 - (e.h || 0) / 80);
    ctx.fillStyle = `rgba(10,10,25,${0.35 * k})`;
    const x = Math.round(e.x - cx), y = Math.round(FLOOR_Y + e.z - cy);
    const rw = Math.round(w * k);
    ctx.fillRect(x - rw, y - 1, rw * 2, 3); ctx.fillRect(x - rw + 2, y - 2, rw * 2 - 4, 5);
  }
  function drawCooler(e, x, cy) {
    const on = G.eventDone ? (e.cp === G.cp) : e.cp === 0;
    const art = ART.img('bg_cooler'), y = FLOOR_Y - cy;
    if (art) ctx.drawImage(art, Math.round(x - 8), y - 32, 16, 32);
    else ctx.drawImage(ART.item(on ? 'cooler_on' : 'cooler'), Math.round(x - 8), y - 32);
    if (on) { ctx.fillStyle = Math.floor(G.time * 3) % 2 ? '#5fe07a' : '#3fb05a'; ctx.fillRect(Math.round(x + 4), y - 20, 2, 2); }
  }

  function drawFrames(frames, idx, x, y, flip, flash, alpha, k = 1) {
    const img = frames[idx % frames.length];
    const S = img.width;
    ctx.save();
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.translate(Math.round(x * RES) / RES, Math.round(y * RES) / RES);
    ctx.scale(flip ? -k : k, k);
    ctx.drawImage(flash ? ART.white(img) : img, -Math.floor(S / 2), -img.height + (S === 48 ? 2 : 1));
    ctx.restore();
  }
  // 고해상도(PixelLab) 캐릭터: 스프라이트 1픽셀 = 캔버스 1픽셀, 손 위치에 소품을 그림
  const PROPS = { atk1: 'folder', atk2: 'folder', atk3: 'folder', stamp: 'stamp', shoot: 'stapler', cast: 'phone' };
  function drawHero(ch, anim, idx, x, y, flip, flash, alpha) {
    const meta = ART.metas[ch], frames = ART.char(ch, anim);
    const img = frames[idx % frames.length];
    if (!meta || img.width < 96) return drawFrames(frames, idx, x, y, flip, flash, alpha);
    const S = img.width, k = 1 / RES, m = (meta.anims[anim] || [])[idx % frames.length];
    ctx.save();
    if (alpha !== undefined) ctx.globalAlpha = alpha;
    ctx.translate(Math.round(x * RES) / RES, Math.round(y * RES) / RES);
    ctx.scale(flip ? -k : k, k);
    ctx.translate(-S / 2, -meta.foot - 1);
    if (anim === 'dash' && m) ctx.drawImage(ART.prop('chair'), Math.round(m.hx - 26), Math.round(m.hy - 14));
    ctx.drawImage(flash ? ART.white(img) : img, 0, 0);
    const pk = PROPS[anim];
    if (pk && m) {
      const pr = ART.prop(pk);
      ctx.translate(Math.round(m.x), Math.round(m.y));
      ctx.rotate(m.a);
      ctx.drawImage(pr, -3, -Math.floor(pr.height / 2));
    }
    ctx.restore();
  }

  function drawPlayer(cx, cy) {
    const p = G.player;
    if (p.inv > 0 && p.state !== 'hurt' && p.state !== 'dead' && Math.floor(G.time * 15) % 2) return;
    const A = ART.ANIMS[p.anim];
    let idx;
    if (p.state === 'attack') { const a = ATK[p.combo]; idx = p.t < a.a0 ? 0 : p.t < a.a1 ? 1 : 2; }
    else idx = Math.floor(p.animT * A.fps);
    const y = sy(p) - cy;
    drawHero('jiwoo', p.anim, idx, p.x - cx, y, p.face < 0);
    if (p.state === 'attack' && ATK[p.combo].big && p.t >= ATK[p.combo].a0 && p.t < ATK[p.combo].a1 + 0.05) {
      ctx.fillStyle = '#ffffffaa';
      const sx = p.x - cx + p.face * 26;
      for (let i = 0; i < 8; i++) ctx.fillRect(Math.round(sx + p.face * i * 2), Math.round(y - 56 + i * 6), 2, 3);
    }
  }
  function drawEnt(e, cx, cy) {
    const x = e.x - cx, y = sy(e) - cy;
    if (x < -60 || x > VW + 60) return;
    switch (e.type) {
      case 'npc': {
        const A = ART.ANIMS[e.anim] || ART.ANIMS.idle;
        if (ART.metas[e.who]) drawHero(e.who, e.anim, Math.floor(e.animT * A.fps), x, y, e.face < 0, false, e.alpha);
        else drawFrames(ART.char(e.who, e.anim), Math.floor(e.animT * A.fps), x, y, e.face < 0, false, e.alpha, 1.75);
        break;
      }
      case 'zombie': {
        const { ch, a } = e.anim();
        const A = ART.ANIMS[a], base = ch.replace(/2$/, '');
        if (ART.metas[base]) drawHero(base, a, Math.floor(e.animT * A.fps), x, y, e.face < 0, e.flash > 0, e.alpha);
        else drawFrames(ART.char(ch, a), Math.floor(e.animT * A.fps), x, y, e.face < 0, e.flash > 0, e.alpha, 1.75);
        break;
      }
      case 'slime': { const f = ART.enemy(e.small ? 'slime_small' : 'slime'); drawFrames(f, e.frame(), x, y + (f.hd ? 2 : 0), e.face > 0, e.flash > 0, undefined, f.hd ? (e.small ? 0.3 : 0.5) : 1); break; }
      case 'bat': { const f = ART.enemy('bat'); drawFrames(f, e.frame(), x, y + (f.hd ? 12 : 7), e.face > 0, e.flash > 0, undefined, f.hd ? 0.5 : 1); break; }
      case 'copier': { const f = ART.enemy('copier'); drawFrames(f, e.frame(), x + e.shakeX(), y + (f.hd ? 2 : 0), e.face > 0, e.flash > 0, undefined, f.hd ? 0.5 : 1); break; }
      case 'pickup': {
        const img = ART.item(e.kind), bob = e.onGround && !e.magnet ? Math.round(Math.sin(G.time * 5 + e.x) * 1) : 0;
        ctx.drawImage(img, Math.round(x - img.width / 2), Math.round(y - img.height + bob));
        break;
      }
    }
  }

  function drawHud(now) {
    const p = G.player, l = 6 + insetL, r = VW - 6 - insetR;
    // 사회생활 배터리
    drawText('배터리', l, 4, '#f4f1ea', F9);
    const bx = l + 34, by = 5;
    ctx.fillStyle = '#1b1626'; ctx.fillRect(bx - 1, by - 1, 44, 11); ctx.fillRect(bx + 43, by + 2, 3, 5);
    ctx.fillStyle = '#3a3448'; ctx.fillRect(bx, by, 42, 9);
    const segs = Math.ceil(p.hp / 20), segC = p.hp > 50 ? '#5fe07a' : p.hp > 25 ? '#ffd34d' : '#ff6464';
    for (let i = 0; i < 5; i++) if (i < segs) { ctx.fillStyle = segC; ctx.fillRect(bx + 1 + i * 8, by + 1, 7, 7); }
    drawText(`${Math.ceil(p.hp)}%`, bx + 50, 4, segC, F9);
    // 멘탈
    drawText('멘탈', l, 17, '#a8c8ff', F9);
    ctx.fillStyle = '#1b1626'; ctx.fillRect(bx - 1, 19, 44, 6);
    ctx.fillStyle = '#7fb4ff'; ctx.fillRect(bx, 20, Math.round(42 * p.mental / 100), 4);
    // 칼퇴 게이지
    const full = p.gauge >= 100;
    drawText('칼퇴', l, 28, full && Math.floor(now / 200) % 2 ? '#ffd34d' : '#ffb070', F9);
    ctx.fillStyle = '#1b1626'; ctx.fillRect(bx - 1, 30, 44, 6);
    ctx.fillStyle = full ? (Math.floor(now / 150) % 2 ? '#ffd34d' : '#ff9a2a') : '#ff9a2a'; ctx.fillRect(bx, 31, Math.round(42 * p.gauge / 100), 4);
    if (full) drawText('필살 OK!', bx + 48, 28, '#ffd34d', F9);
    // 시계·월급
    const rr = r - 34; // 일시정지 버튼 자리
    drawText(clockText(G.clock), rr, 4, G.night ? '#ff8a8a' : '#f4f1ea', F11, 'right');
    drawText(`월급 ${won(G.money)}`, rr, 18, '#ffd34d', F9, 'right');
    if (G.stats.combo >= 3) drawText(`${G.stats.combo} 콤보!`, rr, 30, '#ffffff', F9, 'right');
    // 힌트
    if (G.hint && !(G.cut && G.cut.cur && G.cut.cur.t === 'say')) {
      const lines = wrap(G.hint.text, Math.min(VW - 40, 280), F9);
      const w = Math.min(VW - 40, 290), h = lines.length * 11 + 8, hx = Math.round(VW / 2 - w / 2), hy = 42;
      ctx.fillStyle = '#000000a0'; ctx.fillRect(hx, hy, w, h);
      ctx.fillStyle = '#ffd34d'; ctx.fillRect(hx, hy, 2, h);
      lines.forEach((t, i) => drawText(t, VW / 2, hy + 4 + i * 11, '#ffffff', F9, 'center'));
    }
    // 배너
    if (G.banner) {
      const k = G.banner.t;
      const a = k < 0.2 ? k / 0.2 : k > 1.5 ? (1.8 - k) / 0.3 : 1;
      ctx.globalAlpha = Math.max(0, a);
      const by = Math.round(VH * 0.3); // 캐릭터를 가리지 않게 화면 위쪽에
      if (!G.banner.quiet) { ctx.fillStyle = '#c0392b'; ctx.fillRect(0, by - 11, VW, 22); ctx.fillStyle = '#ffd34d'; ctx.fillRect(0, by - 11, VW, 2); ctx.fillRect(0, by + 9, VW, 2); }
      drawText(G.banner.text, VW / 2 + (G.banner.quiet ? 0 : Math.round((1 - Math.min(1, k * 4)) * 60)), by - 6, '#ffffff', F11, 'center');
      ctx.globalAlpha = 1;
    }
  }
  function drawDialog(now) {
    const c = G.cut && G.cut.cur;
    if (!c || c.t !== 'say') return;
    const [name, col] = NAMES[c.who];
    const w = Math.min(VW - 16 - insetL - insetR, 380), x = Math.round((VW - w) / 2), h = 46, y = VH - h - 8;
    ctx.fillStyle = '#1b1626'; ctx.fillRect(x - 2, y - 2, w + 4, h + 4);
    ctx.fillStyle = '#f4f1ea'; ctx.fillRect(x - 1, y - 1, w + 2, h + 2);
    ctx.fillStyle = '#231f30'; ctx.fillRect(x, y, w, h);
    ctx.font = F11;
    const nw = Math.ceil(ctx.measureText(name).width) + 10;
    ctx.fillStyle = col; ctx.fillRect(x + 6, y - 9, nw, 13);
    drawText(name, x + 11, y - 8, '#1b1626', F11, 'left', false);
    const lines = wrap(c.text.slice(0, Math.floor(c.shown)), w - 16, F11);
    lines.slice(0, 3).forEach((t, i) => drawText(t, x + 8, y + 8 + i * 13, '#f4f1ea'));
    if (c.shown >= c.text.length && Math.floor(now / 300) % 2) drawText('▼', x + w - 12, y + h - 13, '#ffd34d', F9);
  }


  function drawGo(now) {
    if (G.goT <= 0 || G.lock !== null || Math.floor(now / 300) % 2) return;
    const x = VW - 52 - insetR, y = Math.round(VH * 0.42);
    drawText('GO', x, y, '#ffd34d', F11, 'left');
    ctx.fillStyle = '#ffd34d';
    for (let i = 0; i < 6; i++) ctx.fillRect(x + 22 + i, y + 2 + i, 2, 12 - i * 2);
  }

  function render(now) {
    ctx.setTransform(RES, 0, 0, RES, 0, 0);
    ctx.imageSmoothingEnabled = false;
    if (!G) { ctx.fillStyle = '#14121c'; ctx.fillRect(0, 0, VW, VH); return; }
    drawWorld(now);
    if (mode !== 'title') { drawHud(now); drawGo(now); drawDialog(now); }
    if (G.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${Math.min(0.6, G.flash * 2)})`; ctx.fillRect(0, 0, VW, VH); }
    if (G.fade > 0) { ctx.fillStyle = `rgba(10,8,16,${G.fade})`; ctx.fillRect(0, 0, VW, VH); }
  }

  // ===================== 흐름 =====================
  function showScreen(id) {
    for (const s of ['title', 'pause', 'dead', 'clear']) $(s).classList.toggle('hidden', s !== id);
    const playing = id === null;
    $('pad').classList.toggle('hidden', !playing || !isTouch);
    $('pauseBtn').classList.toggle('hidden', !playing);
  }
  function refreshTitle() {
    const s = loadSave();
    $('bCont').classList.toggle('hidden', !(s && s.eventDone));
    $('bSound').textContent = $('bSound2').textContent = `소리: ${soundOn ? '켜짐' : '꺼짐'}`;
    $('keysNote').classList.toggle('hidden', isTouch);
  }
  function toTitle() {
    mode = 'title';
    createWorld(null);
    G.fade = 0; G.cam.x = 0;
    G.player.x = L.jiwooDeskX + 40; G.player.z = 26;
    refreshTitle();
    showScreen('title');
  }
  function startNew() {
    store.del(SAVE_KEY);
    createWorld(null);
    G.cam.x = 0;
    mode = 'play'; showScreen(null);
    runCut(prologue());
  }
  function continueGame() {
    const s = loadSave();
    if (!s || !s.eventDone) return startNew();
    createWorld(s);
    placeAtCheckpoint();
    mode = 'play'; showScreen(null);
    G.fade = 1; G.fadeTo = 0;
    hint(H.go); setTimeout(() => { if (G && G.hint && G.hint.text === H.go) hint(null); }, 4000);
  }
  function placeAtCheckpoint() {
    const p = G.player;
    p.x = L.cps[G.cp] + 20; p.z = 20; p.h = 0;
    G.cam.x = Math.max(0, Math.min(L.W - VW, p.x - VW / 2));
  }
  function retry() {
    const keep = { money: G.money, rescued: G.rescued, cp: G.cp, eventDone: G.eventDone, clock: G.clock, time: G.stats.time, kills: G.stats.kills, maxCombo: G.stats.maxCombo };
    if (!keep.eventDone) return startNew();
    createWorld(keep);
    placeAtCheckpoint();
    G.fade = 1; G.fadeTo = 0;
    mode = 'play'; showScreen(null);
  }
  function showDead() { mode = 'dead'; showScreen('dead'); }
  function showClear() {
    mode = 'clear';
    const s = G.stats, m = Math.floor(s.time / 60), sec = Math.floor(s.time % 60);
    const total = L.arenas.reduce((n, a) => n + a.waves.flat().filter(d => d.type === 'zombie').length, 0);
    $('clearStats').innerHTML = [
      ['걸린 시간', `${m}분 ${String(sec).padStart(2, '0')}초`], ['퇴근 시각', clockText(G.clock)], ['번 월급', won(G.money)],
      ['구한 동료', `${Math.min(G.rescued, total)} / ${total}명`], ['최대 콤보', `${s.maxCombo}`],
    ].map(([a, b]) => `<span>${a}</span><b>${b}</b>`).join('');
    writeSave();
    showScreen('clear');
  }

  function pauseGame() { if (mode !== 'play') return; mode = 'pause'; for (const k in input.held) input.held[k] = false; showScreen('pause'); }
  function resumeGame() { mode = 'play'; showScreen(null); }
  function toggleSound() { soundOn = !soundOn; store.set('overtime_sound', soundOn ? '1' : '0'); refreshTitle(); unlockAudio(); }

  $('bNew').onclick = () => { unlockAudio(); const s = loadSave(); if (s && s.eventDone && !confirm('저장된 기록을 지우고 새로 입사할까요?')) return; startNew(); };
  $('bCont').onclick = () => { unlockAudio(); continueGame(); };
  $('bSound').onclick = $('bSound2').onclick = toggleSound;
  $('bResume').onclick = resumeGame;
  $('pauseBtn').onclick = pauseGame;
  $('bRetry').onclick = retry;
  $('bQuit').onclick = $('bQuit2').onclick = $('bQuit3').onclick = () => { if (mode === 'pause') writeSave(); toTitle(); };

  // ===================== 버튼 상태(터치) =====================
  let lastPadState = '';
  function updatePadState() {
    if (!isTouch || mode !== 'play') return;
    const p = G.player;
    const st = `${p.mental >= 12}|${p.mental >= 45}|${p.gauge >= 100}`;
    if (st === lastPadState) return;
    lastPadState = st;
    document.querySelector('[data-a=s1]').classList.toggle('off', p.mental < 12);
    document.querySelector('[data-a=s2]').classList.toggle('off', p.mental < 45);
    const u = document.querySelector('[data-a=ult]');
    u.classList.toggle('off', p.gauge < 100); u.classList.toggle('ready', p.gauge >= 100);
  }

  // ===================== 루프 =====================
  let acc = 0, last = performance.now();
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.1, (now - last) / 1000); last = now;
    if (mode === 'play' && G) {
      acc += dt;
      let n = 0;
      while (acc >= STEP && n < 6) { update(STEP); acc -= STEP; n++; input.pressed = {}; }
      updatePadState();
    } else if (G && mode === 'title') {
      G.player.animT += dt; G.time += dt;
      for (const e of G.ents) if (e.type === 'npc') e.animT += dt;
    }
    render(now);
  }

  window.__OT = { get G() { return G; }, get mode() { return mode; }, press, release, input };
  ART.loadOverrides();
  Promise.all([document.fonts.load(F11), document.fonts.load(F9)]).catch(() => { }).then(() => {
    toTitle();
    requestAnimationFrame(loop);
  });
})();
