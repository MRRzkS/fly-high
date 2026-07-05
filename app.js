'use strict';

/* ============================================================
   HITTER PROTOCOL — PWA logic
   ============================================================ */

const KEY = 'hp-data-v1';
const SECTIONS = ['Ignition', 'Strength', 'Hitter Power', 'Engine', 'Cooldown'];
const COLOR = { brass: '#D9A441', ember: '#E2603F', sage: '#7FA663', line: '#2A323A', bone: '#E9E4D8', dim: '#8B9299' };

const CHECKS = [
  { id: 'fever', label: 'No fever or illness today' },
  { id: 'pain',  label: 'No sharp pain in knees, ankles, or back' },
  { id: 'sleep', label: 'Slept roughly 6 hours or more' },
  { id: 'fuel',  label: 'Ate something recently, and I have water nearby' }
];

/* ---------- state ---------- */
let data = loadData();
let mode = 'full';
let steps = [];
let idx = 0;
let checksState = {};
let stepCleanup = null;   // stops timers of the active step
let exitArmed = false;
let resetArmed = false;
let wakeLock = null;

/* ---------- helpers ---------- */
const $ = (s) => document.querySelector(s);
const pad = (n) => String(n).padStart(2, '0');
const dstr = (d) => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const todayStr = () => dstr(new Date());
function yesterdayStr() { const d = new Date(); d.setDate(d.getDate() - 1); return dstr(d); }
function fmt(sec) { const m = Math.floor(sec / 60), s = sec % 60; return m > 0 ? m + ':' + pad(s) : String(s); }

function loadData() {
  try { const r = localStorage.getItem(KEY); if (r) return JSON.parse(r); } catch (e) {}
  return { streak: 0, best: 0, total: 0, last: null };
}
function saveData() { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) {} }

/* ---------- audio & haptics ---------- */
let actx = null;
function initAudio() {
  try {
    if (!actx) actx = new (window.AudioContext || window.webkitAudioContext)();
    if (actx.state === 'suspended') actx.resume();
  } catch (e) {}
}
function beep(freq, dur, delay) {
  try {
    if (!actx) return;
    const t = actx.currentTime + (delay || 0);
    const o = actx.createOscillator(), g = actx.createGain();
    o.type = 'sine'; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.22, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(actx.destination);
    o.start(t); o.stop(t + dur + 0.05);
  } catch (e) {}
}
function buzz(p) { try { if (navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
function cueDone() { beep(988, 0.12); beep(1318, 0.16, 0.14); buzz(90); }
function cueWork() { beep(880, 0.1); beep(880, 0.1, 0.15); beep(1175, 0.18, 0.3); buzz([60, 40, 60]); }
function cueRest() { beep(587, 0.2); buzz(50); }

/* ---------- wake lock ---------- */
async function requestWake() {
  try { if (navigator.wakeLock) wakeLock = await navigator.wakeLock.request('screen'); } catch (e) {}
}
function releaseWake() { try { if (wakeLock) { wakeLock.release(); wakeLock = null; } } catch (e) {} }
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && $('#scr-run').classList.contains('active')) requestWake();
});

/* ---------- routine ---------- */
function buildSteps(dial) {
  const r = (n) => dial ? Math.max(1, Math.ceil(n / 2)) : n;
  const s = [];
  const reps  = (section, name, detail) => s.push({ section, name, detail, type: 'reps' });
  const timed = (section, name, detail, sec) => s.push({ section, name, detail, type: 'timed', duration: sec });
  const rest  = (section, sec, detail) => s.push({ section, name: 'Recovery', detail, type: 'rest', duration: sec });

  const IG = 'Ignition', ST = 'Strength', PW = 'Hitter Power', CD = 'Cooldown';

  timed(IG, 'Easy movement', 'March in place, then jumping jacks. Wake the machine gently.', 120);
  timed(IG, 'Ankle circles', 'Both directions, both ankles. Your landing gear.', 30);
  timed(IG, 'Hip circles', 'Wide and controlled.', 30);
  timed(IG, 'Shoulder circles', 'Forward, then backward. Oil the hinges.', 30);
  reps(IG, 'Leg swings', r(10) + ' front-back and ' + r(10) + ' side-to-side, per leg.');
  timed(IG, 'Deep squat hold — 1 of 2', 'Heels down, chest proud.', 30);
  timed(IG, 'Deep squat hold — 2 of 2', 'Sink a touch deeper this time.', 30);
  reps(IG, 'Lunge + torso twist', '×' + r(5) + ' per side. Twist over the front leg.');
  reps(IG, 'Glute bridge', '×' + r(15) + '. Squeeze firmly at the top.');
  reps(IG, 'Wall shoulder slides', '×' + r(10) + '. Keep contact with the wall throughout.');

  for (let round = 1; round <= 3; round++) {
    const tag = 'Round ' + round + ' of 3';
    reps(ST, 'Squats', '×' + r(15) + ' — ' + tag + '. End with two reps in reserve.');
    reps(ST, 'Push-ups', '×' + r(8) + ' — ' + tag + '. Strict form beats big numbers.');
    reps(ST, 'Single-leg deadlift', '×' + r(8) + ' per leg — ' + tag + '. Fingertips on a wall if wobbly.');
    reps(ST, 'Pike push-ups', '×' + r(5) + ' — ' + tag + '. Hips high, crown toward the floor.');
    reps(ST, 'Y-T-W raises', '×' + r(8) + ' per letter — ' + tag + '. Lying prone, thumbs up.');
    reps(ST, 'Calf raises', '×' + r(20) + ' — ' + tag + '. Full range. Achilles armor.');
    if (round < 3) rest(ST, 90, 'Breathe through the nose. Shake the legs out.');
  }

  reps(PW, 'Spike-approach footwork', '×' + r(10) + '. Three steps, full arm swing, ' + (dial ? '50%' : '~70%') + ' jump.');
  for (let set = 1; set <= 4; set++) {
    reps(PW, 'Countermovement jumps — set ' + set + ' of 4',
      '×5 at ' + (dial ? '50% effort. Easy day.' : 'maximum intent.') + ' Land in silence — loud landings end this block.');
    if (set < 4) rest(PW, 70, 'Full recovery. We buy quality with patience.');
  }
  reps(PW, 'Shadow spike swings', '×' + r(10) + '. Fast arm, loose shoulder.');

  s.push({
    section: 'Engine', type: 'interval', name: 'Engine intervals',
    work: 20, rest: 40, rounds: dial ? 4 : 8,
    detail: dial ? 'Dial day: easy pace. Move — do not chase.'
                 : 'Shuttle runs, side-shuffles, or high-knee march with floor touches.'
  });

  timed(CD, 'Hip-flexor stretch', 'Switch sides at the halfway mark.', 45);
  timed(CD, 'Hamstring stretch', 'Switch sides at the halfway mark.', 45);
  timed(CD, 'Chest stretch', 'Doorway or wall. Open what the day has closed.', 45);
  timed(CD, 'Nasal breathing', 'Slow in, long out. Your quiet weapon — for after training, and for the moments a cigarette calls.', 120);

  return s;
}

/* ---------- screens ---------- */
function show(id) {
  document.querySelectorAll('.screen').forEach((s) => s.classList.toggle('active', s.id === id));
  window.scrollTo(0, 0);
}

/* ---------- HOME ---------- */
function renderHome() {
  const t = todayStr();
  const doneToday = data.last === t;
  const alive = doneToday || data.last === yesterdayStr();
  const shown = alive ? data.streak : 0;

  const num = $('#streakNum');
  num.textContent = shown;
  num.classList.toggle('alive', shown > 0);

  $('#streakMsg').textContent = doneToday
    ? 'Logged today. The gears are satisfied.'
    : shown > 0 ? 'Alive — train today to keep it.'
    : 'Every streak begins at one.';
  $('#streakMeta').textContent = 'Best ' + data.best + ' · Sessions ' + data.total;
  $('#btnBegin').textContent = doneToday ? 'Train again (already counted)' : 'Begin pre-flight';

  renderSleep();
}

function renderSleep() {
  const now = new Date();
  $('#clockLine').textContent = 'It is ' + now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + '. Sleep now and rise at:';
  const w = $('#wakes');
  w.innerHTML = '';
  [7, 8, 9].forEach((h) => {
    const wake = new Date(now.getTime() + h * 3600 * 1000);
    const div = document.createElement('div');
    div.className = 'wake' + (h === 8 ? ' hero' : '');
    div.innerHTML = '<div class="t">' + wake.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) +
                    '</div><div class="h">' + h + ' hours</div>';
    w.appendChild(div);
  });
}
setInterval(() => { if ($('#scr-home').classList.contains('active')) renderSleep(); }, 20000);

/* ---------- PRE-FLIGHT ---------- */
function renderCheck() {
  const list = $('#checkList');
  list.innerHTML = '';
  CHECKS.forEach((c) => {
    const on = !!checksState[c.id];
    const b = document.createElement('button');
    b.className = 'checkline' + (on ? ' on' : '');
    b.innerHTML = '<span class="box">' + (on ? '✓' : '') + '</span>' + c.label;
    b.addEventListener('click', () => { checksState[c.id] = !checksState[c.id]; renderCheck(); });
    list.appendChild(b);
  });
  renderCheckActions();
}

function renderCheckActions() {
  const all = CHECKS.every((c) => checksState[c.id]);
  const box = $('#checkActions');
  box.innerHTML = '';
  if (all) {
    box.appendChild(bigBtn('Full session · ~60 min', 'brass', () => beginSession('full')));
    box.appendChild(bigBtn('Dial session · half reps', 'ghost', () => beginSession('dial')));
  } else {
    const p = document.createElement('div');
    p.className = 'advisory';
    p.textContent = 'Something is off today. The Dial is recommended: same routine, half the reps, jumps at 50%. Showing up is what the streak measures.';
    box.appendChild(p);
    box.appendChild(bigBtn('Dial session · half reps', 'sage', () => beginSession('dial')));
    box.appendChild(bigBtn('Full session anyway', 'ghost', () => beginSession('full')));
  }
}

function bigBtn(label, tone, fn) {
  const b = document.createElement('button');
  b.className = 'big ' + tone;
  b.textContent = label;
  b.addEventListener('click', fn);
  return b;
}

/* ---------- RUN ---------- */
function beginSession(m) {
  initAudio();
  requestWake();
  mode = m;
  steps = buildSteps(m === 'dial');
  idx = 0;
  show('scr-run');
  renderStep();
}

function next() {
  if (idx + 1 >= steps.length) finishSession();
  else { idx++; renderStep(); }
}
function prev() { if (idx > 0) { idx--; renderStep(); } }

function finishSession() {
  if (stepCleanup) { stepCleanup(); stepCleanup = null; }
  releaseWake();
  const t = todayStr();
  let counted = false;
  if (data.last !== t) {
    const ns = data.last === yesterdayStr() ? data.streak + 1 : 1;
    data = { streak: ns, best: Math.max(data.best, ns), total: data.total + 1, last: t };
    saveData();
    counted = true;
  }
  $('#doneStreak').textContent = data.streak;
  $('#doneMsg').textContent = counted
    ? 'Logged. The body will do its quiet rebuilding tonight — grant it 7 to 9 hours.'
    : 'Already counted for today. Extra work, freely given. Admirable.';
  show('scr-done');
}

function renderStep() {
  if (stepCleanup) { stepCleanup(); stepCleanup = null; }
  exitArmed = false;
  const exitBtn = $('#btnExit');
  exitBtn.textContent = 'Exit';
  exitBtn.classList.remove('armed');

  const st = steps[idx];

  $('#railFill').style.width = (idx / steps.length * 100) + '%';

  const secIdx = SECTIONS.indexOf(st.section);
  const strip = $('#secStrip');
  strip.innerHTML = '';
  SECTIONS.forEach((sec, i) => {
    const d = document.createElement('div');
    d.className = 'sec' + (i < secIdx ? ' past' : i === secIdx ? ' now' : '');
    d.innerHTML = '<div class="bar"></div><span>' + sec + '</span>';
    strip.appendChild(d);
  });

  const secSteps = steps.filter((s) => s.section === st.section);
  const secPos = steps.slice(0, idx + 1).filter((s) => s.section === st.section).length;
  const meta = $('#runMeta');
  meta.textContent = st.section + ' · ' + secPos + '/' + secSteps.length + (mode === 'dial' ? ' · dial' : '');
  meta.className = 'micro ' + (st.type === 'rest' ? 'sage' : 'brass');

  $('#stepCount').textContent = (idx + 1) + ' / ' + steps.length;
  $('#btnPrev').disabled = idx === 0;

  const area = $('#stepArea');
  area.innerHTML =
    '<div class="stepname' + (st.type === 'rest' ? ' rest' : '') + '">' + st.name + '</div>' +
    '<div class="stepdetail">' + st.detail + '</div>' +
    '<div id="stepBody"></div>';
  const body = $('#stepBody');

  if (st.type === 'reps') {
    const b = bigBtn('Done ✓', 'brass huge', () => { initAudio(); cueDone(); next(); });
    body.appendChild(b);
  } else if (st.type === 'timed') {
    mountCountdown(body, { seconds: st.duration, color: COLOR.brass, label: st.section === 'Cooldown' ? 'hold' : 'go', autoStart: false, onDone: next });
  } else if (st.type === 'rest') {
    mountCountdown(body, { seconds: st.duration, color: COLOR.sage, label: 'recover', autoStart: true, onDone: next });
  } else if (st.type === 'interval') {
    mountEngine(body, { work: st.work, rest: st.rest, rounds: st.rounds, onDone: next });
  }
}

/* ---------- ring ---------- */
const RING_SIZE = 230, RING_STROKE = 7;
const RING_R = (RING_SIZE - RING_STROKE) / 2;
const RING_CIRC = 2 * Math.PI * RING_R;

function ringHTML(color) {
  const h = RING_SIZE / 2;
  return '<div class="ringbox">' +
    '<svg width="' + RING_SIZE + '" height="' + RING_SIZE + '">' +
    '<circle cx="' + h + '" cy="' + h + '" r="' + RING_R + '" fill="none" stroke="' + COLOR.line + '" stroke-width="' + RING_STROKE + '"/>' +
    '<circle class="prog" cx="' + h + '" cy="' + h + '" r="' + RING_R + '" fill="none" stroke="' + color + '" stroke-width="' + RING_STROKE + '" stroke-linecap="round" stroke-dasharray="' + RING_CIRC + '" stroke-dashoffset="0" style="transition:stroke-dashoffset .25s linear, stroke .3s"/>' +
    '</svg>' +
    '<div class="inner"><div class="ringnum"></div><div class="ringlabel"></div></div>' +
    '</div>';
}

/* ---------- countdown ---------- */
function mountCountdown(el, opt) {
  el.innerHTML = '<div class="timerwrap">' + ringHTML(opt.color) +
    '<div class="btnrow"></div></div>';
  const prog = el.querySelector('.prog');
  const num = el.querySelector('.ringnum');
  const lab = el.querySelector('.ringlabel');
  const row = el.querySelector('.btnrow');
  lab.textContent = opt.label;
  lab.style.color = opt.color;

  let remaining = opt.seconds, running = false, started = false, done = false;
  let endAt = 0, iv = null, toId = null;

  function draw() {
    num.textContent = fmt(remaining);
    prog.style.strokeDashoffset = String(RING_CIRC * (1 - remaining / opt.seconds));
  }
  function stopIv() { if (iv) { clearInterval(iv); iv = null; } }
  function tick() {
    remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    draw();
    if (remaining <= 0 && !done) {
      done = true; stopIv(); running = false;
      cueDone();
      row.innerHTML = '';
      toId = setTimeout(opt.onDone, 500);
    }
  }
  function start() {
    initAudio();
    endAt = Date.now() + remaining * 1000;
    running = true; started = true;
    iv = setInterval(tick, 200);
    renderBtns();
  }
  function pause() {
    remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    stopIv(); running = false;
    draw(); renderBtns();
  }
  function renderBtns() {
    row.innerHTML = '';
    if (done) return;
    if (!started) row.appendChild(bigBtn('Start', 'brass', start));
    else if (running) row.appendChild(bigBtn('Pause', 'ghost', pause));
    else row.appendChild(bigBtn('Resume', 'brass', start));
  }

  draw();
  if (opt.autoStart) start(); else renderBtns();

  stepCleanup = () => { stopIv(); if (toId) clearTimeout(toId); };
}

/* ---------- engine intervals ---------- */
function mountEngine(el, opt) {
  el.innerHTML = '<div class="timerwrap">' + ringHTML(COLOR.brass) +
    '<div class="roundline"></div><div class="btnrow"></div></div>';
  const prog = el.querySelector('.prog');
  const num = el.querySelector('.ringnum');
  const lab = el.querySelector('.ringlabel');
  const roundLine = el.querySelector('.roundline');
  const row = el.querySelector('.btnrow');

  let phase = 'ready', round = 1, remaining = opt.work, running = false;
  let endAt = 0, iv = null, toId = null;

  function color() { return phase === 'work' ? COLOR.ember : phase === 'rest' ? COLOR.sage : COLOR.brass; }
  function total() { return phase === 'work' ? opt.work : opt.rest; }

  function draw() {
    num.textContent = fmt(phase === 'ready' ? opt.work : remaining);
    lab.textContent = phase === 'ready' ? '20s hard · 40s walk' : phase === 'work' ? 'HARD' : phase === 'rest' ? 'WALK' : 'DONE';
    lab.style.color = color();
    prog.style.stroke = color();
    prog.style.strokeDashoffset = String(phase === 'ready' ? 0 : RING_CIRC * (1 - remaining / total()));
    roundLine.textContent = 'ROUND ' + Math.min(round, opt.rounds) + ' / ' + opt.rounds;
  }
  function stopIv() { if (iv) { clearInterval(iv); iv = null; } }
  function enter(p, rnd) {
    phase = p; round = rnd;
    remaining = total();
    endAt = Date.now() + remaining * 1000;
    if (p === 'work') cueWork(); else cueRest();
    draw();
  }
  function tick() {
    remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    draw();
    if (remaining <= 0) {
      if (phase === 'work') {
        if (round >= opt.rounds) {
          stopIv(); running = false; phase = 'done';
          cueDone(); draw();
          row.innerHTML = '';
          toId = setTimeout(opt.onDone, 600);
        } else enter('rest', round);
      } else if (phase === 'rest') enter('work', round + 1);
    }
  }
  function begin() {
    initAudio();
    running = true;
    enter('work', 1);
    iv = setInterval(tick, 200);
    renderBtns();
  }
  function pause() {
    remaining = Math.max(0, Math.ceil((endAt - Date.now()) / 1000));
    stopIv(); running = false;
    draw(); renderBtns();
  }
  function resume() {
    initAudio();
    endAt = Date.now() + remaining * 1000;
    running = true;
    iv = setInterval(tick, 200);
    renderBtns();
  }
  function renderBtns() {
    row.innerHTML = '';
    if (phase === 'done') return;
    if (phase === 'ready') row.appendChild(bigBtn('Begin intervals', 'ember', begin));
    else if (running) row.appendChild(bigBtn('Pause', 'ghost', pause));
    else row.appendChild(bigBtn('Resume', 'brass', resume));
  }

  draw(); renderBtns();
  stepCleanup = () => { stopIv(); if (toId) clearTimeout(toId); };
}

/* ---------- export / import / reset ---------- */
function wireDataBlock() {
  const area = $('#ioArea'), msg = $('#ioMsg');
  $('#btnExport').addEventListener('click', () => {
    area.value = JSON.stringify(data);
    msg.textContent = 'Copied it? Paste it into Notes for safekeeping.';
    area.select();
  });
  $('#btnImport').addEventListener('click', () => {
    try {
      const v = JSON.parse(area.value);
      if (typeof v.streak !== 'number' || typeof v.total !== 'number') throw new Error('bad');
      data = { streak: v.streak, best: v.best || v.streak, total: v.total, last: v.last || null };
      saveData(); renderHome();
      msg.textContent = 'Restored. The ledger remembers.';
    } catch (e) { msg.textContent = 'That text is not a valid backup.'; }
  });
  $('#btnReset').addEventListener('click', () => {
    if (!resetArmed) {
      resetArmed = true;
      $('#btnReset').textContent = 'Tap again to wipe the ledger';
      setTimeout(() => { resetArmed = false; $('#btnReset').textContent = 'Reset all data'; }, 4000);
      return;
    }
    data = { streak: 0, best: 0, total: 0, last: null };
    saveData(); renderHome();
    resetArmed = false;
    $('#btnReset').textContent = 'Reset all data';
    msg.textContent = 'Wiped. Every streak begins at one.';
  });
}

/* ---------- static wiring ---------- */
$('#btnBegin').addEventListener('click', () => { initAudio(); checksState = {}; renderCheck(); show('scr-check'); });
$('#btnCheckBack').addEventListener('click', () => { show('scr-home'); renderHome(); });
$('#btnPrev').addEventListener('click', prev);
$('#btnSkip').addEventListener('click', next);
$('#btnHome').addEventListener('click', () => { show('scr-home'); renderHome(); });
$('#btnExit').addEventListener('click', () => {
  const b = $('#btnExit');
  if (!exitArmed) {
    exitArmed = true;
    b.textContent = 'Confirm exit';
    b.classList.add('armed');
    return;
  }
  if (stepCleanup) { stepCleanup(); stepCleanup = null; }
  releaseWake();
  show('scr-home'); renderHome();
});
wireDataBlock();

/* ---------- install tip ---------- */
(function () {
  const standalone = (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || window.navigator.standalone === true;
  if (!standalone) $('#installTip').hidden = false;
})();

/* ---------- boot ---------- */
renderHome();
show('scr-home');

/* ---------- service worker ---------- */
if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}
