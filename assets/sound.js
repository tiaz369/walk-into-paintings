// =====================================================================
// 走进名画 · 声音（3D 场景和轻量版场景共用）
//
// 两个开关，都默认关闭：
//   环境音 / Ambience：用代码现场合成（没有录音文件，没有版权问题）。
//     scene.json 的 "ambience" 写用哪一种（见下面 AMBIENCE）；写 null 时不显示开关。
//   音乐 / Music：scene.json 的 "music"，src 填了录音文件才显示开关。
//     只用确认为 CC0 或公有领域的录音。播放时显示曲名和演奏信息。
// 语音导览播放时：环境音自动调小，音乐自动暂停（导览停了再接着放）。
// =====================================================================
import { bi, ui, onLang } from './site.js';

let ctx = null;
const rnd = (a, b) => a + Math.random() * (b - a);

// ---------- 合成用的小零件 ----------
function noiseBuffer(kind = 'white', sec = 4) {
  const len = ctx.sampleRate * sec, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
  }
  return buf;
}
const buffers = {};
const buf = kind => buffers[kind] || (buffers[kind] = noiseBuffer(kind));
function loopNoise(kind, out, { type = 'lowpass', freq = 500, q = 0.7, gain = 0.2 } = {}) {   // 一直响着的底噪（风、房间、河水……）
  const src = ctx.createBufferSource(); src.buffer = buf(kind); src.loop = true;
  src.playbackRate.value = rnd(0.9, 1.1);
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(f).connect(g).connect(out); src.start(ctx.currentTime, rnd(0, 3));
  return { src, f, g };
}
function pan(out, p) {
  if (!ctx.createStereoPanner) return out;
  const n = ctx.createStereoPanner(); n.pan.value = p; n.connect(out); return n;
}
function burst(out, t, { kind = 'white', type = 'bandpass', freq = 2000, q = 1, vol = 0.2, dur = 0.03, p = 0 } = {}) {   // 很短的一声（钟摆、台球、马蹄）
  const src = ctx.createBufferSource(); src.buffer = buf(kind);
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(g).connect(pan(out, p)); src.start(t, rnd(0, 3)); src.stop(t + dur + 0.05);
}
function tone(out, t, { f0, f1 = f0, type = 'sine', vol = 0.05, attack = 0.005, dur = 0.2, p = 0 }) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(pan(out, p)); o.start(t); o.stop(t + dur + 0.05);
}
// 每隔一段随机时间做一件事（关掉环境音时停下）
function every(state, min, max, fn) {
  const go = () => { state.timers.push(setTimeout(() => { if (state.on) { fn(ctx.currentTime + 0.05); go(); } }, rnd(min, max) * 1000)); };
  go();
}

// ---------- 声音事件 ----------
function bird(out, t) {
  const n = 2 + Math.floor(Math.random() * 5), base = rnd(2600, 4800), gap = rnd(0.09, 0.17), p = rnd(-0.8, 0.8);
  for (let k = 0; k < n; k++) { const up = Math.random() < 0.5; tone(out, t + k * gap, { f0: base * (up ? 0.8 : 1.2), f1: base * (up ? 1.25 : 0.75), vol: 0.035, attack: 0.012, dur: rnd(0.06, 0.11), p }); }
}
function clink(out, t) {   // 杯子碰撞：两个不和谐的高音，很快消失
  const f = rnd(2400, 3600), p = rnd(-0.7, 0.7);
  tone(out, t, { f0: f, vol: 0.03, attack: 0.002, dur: rnd(0.5, 0.9), p });
  tone(out, t, { f0: f * 2.76, vol: 0.012, attack: 0.002, dur: 0.35, p });
  if (Math.random() < 0.4) tone(out, t + rnd(0.06, 0.14), { f0: f * 1.07, vol: 0.02, attack: 0.002, dur: 0.5, p });
}
function billiard(out, t) {   // 台球碰撞：一两声清脆的“咔”
  const p = rnd(-0.5, 0.5);
  burst(out, t, { type: 'bandpass', freq: 2600, q: 3, vol: 0.18, dur: 0.035, p });
  tone(out, t, { f0: 1900, vol: 0.03, attack: 0.001, dur: 0.06, p });
  if (Math.random() < 0.6) { const t2 = t + rnd(0.25, 0.7); burst(out, t2, { type: 'bandpass', freq: 2400, q: 3, vol: 0.1, dur: 0.03, p }); }
}
function murmur(out, gain = 0.12) {   // 低声交谈：几层人声频段的噪声，音量跟着说话的节奏起伏
  const layers = [380, 620, 900].map((freq, i) => {
    const l = loopNoise('white', pan(out, [-0.5, 0.3, 0.6][i]), { type: 'bandpass', freq, q: 1.2, gain: 0 });
    return l;
  });
  return state => every(state, 0.12, 0.35, t => {
    for (const l of layers) l.g.gain.setTargetAtTime(Math.random() < 0.3 ? gain * 0.15 : gain * rnd(0.4, 1), t, 0.06);
  });
}
function hooves(out, t) {   // 远处马车：马蹄“嗒嗒”加车轮的低沉声音，慢慢近了又远去
  const steps = 22, cad = 0.26, p0 = rnd(-0.9, -0.4), p1 = -p0;
  for (let k = 0; k < steps; k++) {
    const x = k / (steps - 1), env = Math.sin(Math.PI * x), tk = t + k * cad + (k % 2 ? 0.09 : 0);
    burst(out, tk, { kind: 'brown', type: 'lowpass', freq: 900, q: 1, vol: 0.25 * env + 0.001, dur: 0.06, p: p0 + (p1 - p0) * x });
  }
  const rumble = ctx.createBufferSource(); rumble.buffer = buf('brown');
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 160;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.18, t + steps * cad / 2); g.gain.linearRampToValueAtTime(0.0001, t + steps * cad);
  rumble.connect(f).connect(g).connect(out); rumble.start(t); rumble.stop(t + steps * cad + 0.1);
}
function giggle(out, t) {   // 远处孩子的笑声：几声短短的、有颤音的“哈哈”，一声比一声低
  const n = 3 + Math.floor(Math.random() * 4), base = rnd(420, 620), p = rnd(-0.7, 0.7);
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rnd(1100, 1500); f.Q.value = 1.2;
  f.connect(pan(out, p));
  for (let k = 0; k < n; k++) {
    const tk = t + k * rnd(0.13, 0.18), fr = base * (1 - k * 0.04);
    const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(fr * 1.08, tk); o.frequency.exponentialRampToValueAtTime(fr, tk + 0.1);
    const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, tk); g.gain.exponentialRampToValueAtTime(0.05, tk + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, tk + 0.11);
    o.connect(g).connect(f); o.start(tk); o.stop(tk + 0.13);
  }
}
function rustle(out, t) {   // 纸张轻响：几下很轻、很短的“沙沙”
  const n = 2 + Math.floor(Math.random() * 4), p = rnd(-0.3, 0.3);
  for (let k = 0; k < n; k++) burst(out, t + k * rnd(0.05, 0.14), { type: 'highpass', freq: rnd(2500, 4500), q: 0.7, vol: rnd(0.03, 0.06), dur: rnd(0.05, 0.12), p });
}
function pour(out, t) {   // 牛奶倒进陶罐：细细的水声，倒完慢慢停下，中间偶尔“咕”一声
  const dur = rnd(5, 9);
  const src = ctx.createBufferSource(); src.buffer = buf('white'); src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.6;
  f.frequency.setValueAtTime(2600, t); f.frequency.linearRampToValueAtTime(1700, t + dur);   // 罐子越满，声音越低
  const flutter = ctx.createGain(); flutter.gain.value = 0.7;
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = rnd(9, 14); lg.gain.value = 0.3;
  lfo.connect(lg).connect(flutter.gain);
  const g = ctx.createGain(); const v = rnd(0.05, 0.08);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.6); g.gain.setValueAtTime(v, t + dur - 1); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(flutter).connect(g).connect(pan(out, -0.25));
  src.start(t, rnd(0, 3)); lfo.start(t); src.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
  for (let k = 0, n = 2 + Math.floor(Math.random() * 3); k < n; k++)
    tone(out, t + rnd(0.8, dur - 1), { f0: rnd(500, 800), f1: rnd(900, 1300), vol: 0.012, attack: 0.004, dur: 0.07, p: -0.25 });
}
function lap(out, t) {   // 河水轻拍岸边：一下涌上来、慢慢退去
  const src = ctx.createBufferSource(); src.buffer = buf('white');
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.setValueAtTime(400, t); f.frequency.linearRampToValueAtTime(1300, t + 0.35); f.frequency.linearRampToValueAtTime(300, t + 1.6);
  const g = ctx.createGain(); const v = rnd(0.18, 0.32);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
  src.connect(f).connect(g).connect(pan(out, rnd(-0.6, 0.6))); src.start(t, rnd(0, 2)); src.stop(t + 2);
}
function bee(out, t) {   // 一只蜜蜂飞过：嗡嗡声，从一边飞到另一边
  const dur = rnd(2.5, 5), base = rnd(190, 240), p0 = rnd(-1, 1);
  const o = ctx.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(base, t);
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = rnd(4, 7); lg.gain.value = rnd(6, 14);
  lfo.connect(lg).connect(o.frequency);
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = base * 2.2; f.Q.value = 1.4;
  const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.035, t + dur * 0.4); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  const pn = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
  let node = o.connect(f).connect(g);
  if (pn) { pn.pan.setValueAtTime(p0, t); pn.pan.linearRampToValueAtTime(-p0 * 0.8, t + dur); node = node.connect(pn); }
  node.connect(out); o.start(t); lfo.start(t); o.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
}
function cicadas(out, t) {   // 蝉鸣：高音的“嘶嘶”，一阵一阵
  const dur = rnd(4, 9);
  const src = ctx.createBufferSource(); src.buffer = buf('white'); src.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rnd(4200, 5600); f.Q.value = 6;
  const am = ctx.createGain(); am.gain.value = 0;
  const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.type = 'square'; lfo.frequency.value = rnd(28, 45); lg.gain.value = 0.5;
  lfo.connect(lg).connect(am.gain);
  const g = ctx.createGain(); const v = rnd(0.05, 0.09);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 1.2); g.gain.setValueAtTime(v, t + dur - 1.5); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  src.connect(f).connect(am).connect(g).connect(pan(out, rnd(-0.7, 0.7)));
  src.start(t, rnd(0, 3)); lfo.start(t); src.stop(t + dur + 0.1); lfo.stop(t + dur + 0.1);
}

// ---------- 每个场景的环境音（scene.json 的 "ambience"） ----------
// 每一种：start(out, state, opts) 接好一直响着的声音，再安排偶尔出现的声音
const AMBIENCE = {
  // 安静室内，偶尔鸟叫（窗外）
  'room-birds'(out, st) { loopNoise('brown', out, { freq: 260, gain: 0.12 }); bird(out, ctx.currentTime + 0.3); every(st, 2, 7, t => bird(out, t)); },
  // 非常安静的室内：只有很轻的房间底噪
  quiet(out) { loopNoise('brown', out, { freq: 180, gain: 0.06 }); },
  // 安静的室内，窗外远处的街道声（人声和马车都隔着窗，很轻）
  'room-street'(out, st) {
    loopNoise('brown', out, { freq: 220, gain: 0.11 });
    const far = ctx.createGain(); far.gain.value = 0.35; far.connect(pan(out, -0.6));   // 窗在左边
    murmur(far, 0.03)(st);
    hooves(far, ctx.currentTime + 4); every(st, 20, 40, t => hooves(far, t));
  },
  // 夏天的池塘边：轻轻的水声，风吹树叶，几声鸟叫
  pond(out, st) {
    const leaves = loopNoise('brown', out, { type: 'bandpass', freq: 900, q: 0.5, gain: 0.07 });   // 树叶沙沙：音量慢慢起伏
    st.timers.push(setInterval(() => leaves.g.gain.setTargetAtTime(0.04 + 0.08 * Math.random(), ctx.currentTime, 1.2), 1500));
    const water = ctx.createGain(); water.gain.value = 0.4; water.connect(out);
    lap(water, ctx.currentTime + 0.5); every(st, 3, 7, t => lap(water, t));
    bird(out, ctx.currentTime + 1.5); every(st, 4, 11, t => bird(out, t));
  },
  // 巴黎街头的雨天：人声、脚步声，小雨打在伞上（A rainy Paris street）
  'rain-street'(out, st) {
    loopNoise('white', out, { type: 'highpass', freq: 3500, gain: 0.03 });   // 细雨
    loopNoise('brown', out, { freq: 300, gain: 0.08 });
    murmur(out, 0.06)(st);
    const drop = t => burst(out, t, { type: 'bandpass', freq: rnd(1800, 3200), q: 3, vol: 0.05, dur: 0.02, p: rnd(-0.8, 0.8) });   // 雨点打在伞面上
    every(st, 0.08, 0.3, drop);
    const step = t => burst(out, t, { kind: 'brown', type: 'bandpass', freq: rnd(500, 800), q: 4, vol: 0.06, dur: 0.05, p: rnd(-0.6, 0.6) });
    every(st, 0.4, 1.2, step);
  },
  // 安静的画室：画笔在画布上的轻响，偶尔木头椅子的声音（A quiet studio）
  studio(out, st) {
    loopNoise('brown', out, { freq: 190, gain: 0.07 });
    const stroke = t => { for (let i = 0; i < 3; i++) burst(out, t + i * rnd(0.15, 0.3), { kind: 'white', type: 'bandpass', freq: rnd(2500, 4200), q: 1.2, vol: 0.03, dur: rnd(0.12, 0.25), p: 0.2 }); };   // 画笔划过画布
    every(st, 2, 6, stroke);
    const creak = t => burst(out, t, { kind: 'brown', type: 'bandpass', freq: rnd(380, 600), q: 9, vol: 0.12, dur: rnd(0.12, 0.25), p: 0.3 });
    every(st, 12, 25, creak);
  },
  // 安静的室内：远处隔壁房间轻轻的鲁特琴声（拨弦），偶尔纸张的声音（A quiet room, a lute next door）
  'lute-room'(out, st) {
    loopNoise('brown', out, { freq: 200, gain: 0.06 });
    const far = ctx.createGain(); far.gain.value = 0.22; far.connect(pan(out, 0.15));   // 琴声在门那边，很轻
    const notes = [196, 247, 294, 330, 294, 247, 220, 262];
    const phrase = t => notes.forEach((f, i) => { tone(far, t + i * rnd(0.35, 0.5), { f0: f, type: 'triangle', vol: 0.05, attack: 0.004, dur: 1.4 }); tone(far, t + i * 0.42, { f0: f * 2, vol: 0.012, attack: 0.004, dur: 0.6 }); });
    phrase(ctx.currentTime + 2); every(st, 9, 16, phrase);
    const paper = t => { for (let i = 0; i < 4; i++) burst(out, t + i * rnd(0.05, 0.12), { kind: 'white', type: 'bandpass', freq: rnd(3000, 5200), q: 0.9, vol: 0.025, dur: rnd(0.06, 0.14), p: 0.1 }); };   // 展开信纸
    every(st, 14, 28, paper);
  },
  // 非常安静的室内：花边线轴轻轻碰撞的声音（A very quiet room, bobbins clicking）
  bobbins(out, st) {
    loopNoise('brown', out, { freq: 170, gain: 0.045 });
    const click = t => { const n = 1 + Math.floor(Math.random() * 3); for (let i = 0; i < n; i++) tone(out, t + i * rnd(0.08, 0.18), { f0: rnd(1800, 2600), type: 'triangle', vol: 0.02, attack: 0.001, dur: 0.05 }); };   // 木头线轴互相碰一下
    every(st, 0.8, 2.6, click);
  },
  // 明亮安静的室内：偶尔几个维金纳琴的音符（拨弦，亮而短）（A bright, quiet room; a few notes on a virginal）
  'virginal-room'(out, st) {
    loopNoise('brown', out, { freq: 220, gain: 0.04 });
    const notes = [523, 587, 659, 784, 659, 587, 523, 494];
    const pluck = (t, f) => { tone(out, t, { f0: f, type: 'sawtooth', vol: 0.018, attack: 0.002, dur: 0.6 }); tone(out, t, { f0: f * 2, type: 'triangle', vol: 0.01, attack: 0.002, dur: 0.3 }); };
    const phrase = t => { const n = 2 + Math.floor(Math.random() * 4), s = Math.floor(Math.random() * 4); for (let i = 0; i < n; i++) pluck(t + i * rnd(0.25, 0.4), notes[(s + i) % notes.length]); };
    phrase(ctx.currentTime + 3); every(st, 12, 24, phrase);
  },
  // 非常安静的室内：只有很低的房间底噪，偶尔木地板轻轻响一下（A very quiet room）
  'quiet-room'(out, st) {
    loopNoise('brown', out, { freq: 150, gain: 0.04 });
    every(st, 25, 50, t => burst(out, t, { kind: 'brown', type: 'bandpass', freq: rnd(300, 500), q: 8, vol: 0.05, dur: rnd(0.1, 0.2), p: rnd(-0.5, 0.5) }));
  },
  // 夜晚安静的房间（梵高《高更的椅子》）：很轻的底噪，煤气灯低低的嘶嘶声，蜡烛偶尔轻轻噼啪一下
  'candle-night'(out, st) {
    loopNoise('brown', out, { freq: 160, gain: 0.05 });
    loopNoise('white', out, { type: 'bandpass', freq: 5200, q: 0.8, gain: 0.012 });   // 煤气灯：一直响着的细细的嘶嘶声
    const crackle = t => { const n = 1 + Math.floor(Math.random() * 2); for (let i = 0; i < n; i++) burst(out, t + i * rnd(0.04, 0.12), { type: 'bandpass', freq: rnd(1800, 3200), q: 3, vol: rnd(0.04, 0.08), dur: rnd(0.01, 0.025), p: rnd(-0.2, 0.2) }); };
    every(st, 3, 9, crackle);   // 蜡烛：隔几秒轻轻噼啪一下
  },
  // 非常安静的美术馆展厅：很轻的底噪，偶尔远处的脚步声（在石头地上慢慢走过）和几句低语（A very quiet gallery）
  gallery(out, st) {
    loopNoise('brown', out, { freq: 170, gain: 0.05 });
    const far = ctx.createGain(); far.gain.value = 0.4; far.connect(out);
    const walk = t => {
      const n = 6 + Math.floor(Math.random() * 6), cad = rnd(0.55, 0.7), p0 = rnd(-0.9, 0.9), p1 = rnd(-0.9, 0.9);
      for (let k = 0; k < n; k++) { const x = k / (n - 1); burst(far, t + k * cad, { kind: 'white', type: 'bandpass', freq: rnd(1500, 2200), q: 2, vol: 0.05 * Math.sin(Math.PI * (0.15 + 0.7 * x)), dur: 0.045, p: p0 + (p1 - p0) * x }); }
    };
    walk(ctx.currentTime + 3); every(st, 12, 26, walk);
    const voices = ctx.createGain(); voices.gain.value = 0; voices.connect(far);
    murmur(voices, 0.05)(st);
    every(st, 18, 40, t => { voices.gain.setTargetAtTime(1, t, 0.4); voices.gain.setTargetAtTime(0, t + rnd(2.5, 4.5), 0.6); });   // 低语：几秒钟，又安静下来
  },
  // 清晨的港口：水声，远处的船笛和海鸥，偶尔划桨的声音（A harbour at dawn）
  harbour(out, st) {
    const w = loopNoise('brown', out, { freq: 330, gain: 0.08 });
    st.timers.push(setInterval(() => w.g.gain.setTargetAtTime(0.05 + 0.06 * Math.random(), ctx.currentTime, 2), 3000));
    lap(out, ctx.currentTime + 0.6); every(st, 3, 6, t => lap(out, t));
    const far = ctx.createGain(); far.gain.value = 0.3; far.connect(pan(out, 0.4));
    const horn = t => { tone(far, t, { f0: 98, type: 'triangle', vol: 0.12, attack: 0.4, dur: 2.6 }); tone(far, t, { f0: 147, type: 'triangle', vol: 0.05, attack: 0.4, dur: 2.6 }); };   // 远处的船笛：低沉的长音
    horn(ctx.currentTime + 6); every(st, 35, 70, horn);
    const gull = t => { const p = rnd(-0.8, 0.8), n = 2 + Math.floor(Math.random() * 3); for (let k = 0; k < n; k++) tone(out, t + k * rnd(0.25, 0.4), { f0: rnd(1500, 1900), f1: rnd(900, 1200), type: 'triangle', vol: 0.025, attack: 0.02, dur: rnd(0.25, 0.4), p }); };   // 海鸥：几声往下滑的叫声
    every(st, 8, 18, gull);
    const oar = t => { for (let k = 0; k < 3; k++) burst(out, t + k * 1.6, { kind: 'white', type: 'bandpass', freq: rnd(600, 900), q: 1.2, vol: 0.05, dur: 0.35, p: -0.3 }); };   // 划桨：三下慢慢的水声
    every(st, 20, 40, oar);
  },
  // 夏日的草坡：风声，草叶沙沙作响，远处的鸟叫（A summer hillside）
  'summer-slope'(out, st) {
    const w = loopNoise('brown', out, { freq: 480, gain: 0.14 });
    st.timers.push(setInterval(() => w.g.gain.setTargetAtTime(0.08 + 0.14 * Math.random(), ctx.currentTime, 1.2), 2200));   // 一阵一阵的风
    const grass = loopNoise('white', out, { type: 'highpass', freq: 3500, gain: 0.012 });
    st.timers.push(setInterval(() => grass.g.gain.setTargetAtTime(0.004 + 0.02 * Math.random(), ctx.currentTime, 0.8), 1700));   // 草叶沙沙
    const far = ctx.createGain(); far.gain.value = 0.4; far.connect(out);
    every(st, 4, 10, t => bird(far, t));
  },
  // 火车站的车棚里：蒸汽喷出的嘶嘶声，远处的汽笛，铁轮滚过铁轨，月台上的人声（Inside the station shed）
  station(out, st) {
    loopNoise('brown', out, { freq: 260, gain: 0.08 });
    murmur(out, 0.07)(st);
    const hiss = t => burst(out, t, { kind: 'white', type: 'highpass', freq: rnd(2500, 4000), q: 0.7, vol: 0.09, dur: rnd(1.2, 2.6), p: rnd(-0.5, 0.5) });   // 蒸汽
    hiss(ctx.currentTime + 1); every(st, 5, 11, hiss);
    const far = ctx.createGain(); far.gain.value = 0.3; far.connect(pan(out, -0.3));
    const whistle = t => { tone(far, t, { f0: 880, type: 'triangle', vol: 0.05, attack: 0.05, dur: 1.1 }); tone(far, t, { f0: 1108, type: 'triangle', vol: 0.03, attack: 0.05, dur: 1.1 }); };
    every(st, 30, 60, whistle);
    const wheels = t => { for (let i = 0; i < 10; i++) burst(out, t + i * 0.42 + (i % 2) * 0.12, { kind: 'brown', type: 'bandpass', freq: rnd(140, 220), q: 3, vol: 0.06, dur: 0.07, p: 0.2 }); };   // 铁轮压过铁轨的接缝
    every(st, 18, 35, wheels);
  },
  // 雨里的铁路桥：一直下着的雨，桥下轻轻的河水声，远处的蒸汽火车慢慢开近（喷气声和铁轮压过铁轨的声音），没有人声（Rain on a railway viaduct）
  'rain-viaduct'(out, st) {
    loopNoise('white', out, { type: 'highpass', freq: 3000, gain: 0.04 });   // 雨
    loopNoise('brown', out, { freq: 280, gain: 0.08 });
    const drop = t => burst(out, t, { type: 'bandpass', freq: rnd(1600, 3000), q: 2.5, vol: 0.035, dur: 0.02, p: rnd(-0.9, 0.9) });
    every(st, 0.06, 0.22, drop);
    const river = ctx.createGain(); river.gain.value = 0.3; river.connect(pan(out, -0.4));   // 河在左下方
    lap(river, ctx.currentTime + 1); every(st, 4, 8, t => lap(river, t));
    const train = ctx.createGain(); train.gain.value = 0; train.connect(pan(out, 0.3));   // 火车在右前方，慢慢开近
    const pass = t => {
      const n = 24;
      train.gain.setValueAtTime(0, t); train.gain.linearRampToValueAtTime(0.5, t + n * 0.45); train.gain.linearRampToValueAtTime(0, t + n * 0.45 + 3);
      for (let i = 0; i < n; i++) {
        burst(train, t + i * 0.45, { kind: 'white', type: 'bandpass', freq: rnd(700, 1100), q: 1.2, vol: 0.07, dur: 0.18 });   // 喷气
        burst(train, t + i * 0.45 + 0.2, { kind: 'brown', type: 'bandpass', freq: rnd(140, 220), q: 3, vol: 0.06, dur: 0.07 });   // 铁轮压过铁轨的接缝
      }
    };
    pass(ctx.currentTime + 4); every(st, 30, 50, pass);
  },
  // 代尔夫特的河边：河水轻拍岸边，远处教堂的钟声，风和鸟叫（A riverside in Delft）
  'delft-river'(out, st) {
    const w = loopNoise('brown', out, { freq: 380, gain: 0.08 });
    st.timers.push(setInterval(() => w.g.gain.setTargetAtTime(0.05 + 0.08 * Math.random(), ctx.currentTime, 1.5), 2500));
    lap(out, ctx.currentTime + 0.5); every(st, 2.5, 5, t => lap(out, t));
    every(st, 5, 12, t => bird(out, t));
    const far = ctx.createGain(); far.gain.value = 0.25; far.connect(pan(out, 0.2));   // 远处的钟，很轻
    const bells = t => [523, 392, 440, 330].forEach((f, i) => { tone(far, t + i * 1.1, { f0: f, vol: 0.06, attack: 0.005, dur: 3 }); tone(far, t + i * 1.1, { f0: f * 2.4, vol: 0.015, attack: 0.005, dur: 1.5 }); });
    bells(ctx.currentTime + 4); every(st, 30, 50, bells);
  },
  // 音乐厅：热闹的人声、杯子碰撞，远处乐队的演奏，偶尔一阵掌声（A music hall）
  'music-hall'(out, st) {
    loopNoise('brown', out, { freq: 320, gain: 0.1 });
    murmur(out, 0.12)(st);
    every(st, 1.2, 4, t => clink(out, t));
    const far = ctx.createGain(); far.gain.value = 0.35; far.connect(pan(out, -0.4));   // 乐队在远处
    const chords = [[262, 330, 392], [294, 370, 440], [247, 311, 392], [262, 330, 392]];
    const phrase = t => chords.forEach((c, i) => c.forEach(f => tone(far, t + i * 0.9, { f0: f, type: 'triangle', vol: 0.025, attack: 0.05, dur: 1.0 })));
    phrase(ctx.currentTime + 1.5); every(st, 4, 8, phrase);
    const applause = t => { for (let i = 0; i < 60; i++) burst(far, t + Math.random() * 2.5, { type: 'bandpass', freq: rnd(1500, 3500), q: 1.5, vol: 0.05, dur: 0.02, p: rnd(-0.8, 0.8) }); };
    every(st, 25, 50, applause);
  },
  // 露天舞场：树下的人声和笑声，杯子碰撞，树叶沙沙，远处乐队演奏的圆舞曲（三拍子）（An open-air dance garden）
  'dance-garden'(out, st) {
    loopNoise('brown', out, { freq: 300, gain: 0.08 });
    const leaves = loopNoise('brown', out, { type: 'bandpass', freq: 900, q: 0.5, gain: 0.03 });   // 洋槐树叶沙沙
    st.timers.push(setInterval(() => leaves.g.gain.setTargetAtTime(0.02 + 0.04 * Math.random(), ctx.currentTime, 1.5), 3000));
    murmur(out, 0.11)(st);
    every(st, 1.5, 4.5, t => clink(out, t));
    const laugh = t => {   // 大人的笑声：几声短短的“哈哈”，比孩子的低
      const n = 3 + Math.floor(Math.random() * 3), base = rnd(220, 330), p = rnd(-0.7, 0.7);
      const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = rnd(800, 1100); f.Q.value = 1.1; f.connect(pan(out, p));
      for (let k = 0; k < n; k++) {
        const tk = t + k * rnd(0.15, 0.2), fr = base * (1 - k * 0.04);
        const o = ctx.createOscillator(); o.type = 'triangle'; o.frequency.setValueAtTime(fr * 1.1, tk); o.frequency.exponentialRampToValueAtTime(fr, tk + 0.12);
        const g = ctx.createGain(); g.gain.setValueAtTime(0.0001, tk); g.gain.exponentialRampToValueAtTime(0.045, tk + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, tk + 0.13);
        o.connect(g).connect(f); o.start(tk); o.stop(tk + 0.15);
      }
    };
    every(st, 4, 10, laugh);
    const far = ctx.createGain(); far.gain.value = 0.3; far.connect(pan(out, 0.35));   // 乐队在院子另一头
    const bars = [[196, [262, 330, 392]], [196, [262, 330, 392]], [147, [247, 294, 392]], [196, [262, 330, 392]]];   // 低音 + 两下和弦：嘭、嚓、嚓
    const tune = [523, 587, 659, 587, 523, 494, 523, 392];
    const waltz = t => {
      bars.forEach(([b, ch], i) => {
        const tb = t + i * 1.2;
        tone(far, tb, { f0: b, type: 'triangle', vol: 0.05, attack: 0.01, dur: 0.35 });
        for (const k of [1, 2]) ch.forEach(f => tone(far, tb + k * 0.4, { f0: f, type: 'triangle', vol: 0.016, attack: 0.01, dur: 0.25 }));
      });
      tune.forEach((f, i) => tone(far, t + i * 0.6, { f0: f, type: 'sine', vol: 0.03, attack: 0.03, dur: 0.55 }));
    };
    waltz(ctx.currentTime + 1); every(st, 4.8, 5.2, waltz);
    every(st, 8, 20, t => bird(out, t));
  },
  // 河边餐厅的阳台：人声、笑声、酒杯碰撞，栏杆外的河水，远处的划桨声（A riverside restaurant terrace）
  'river-restaurant'(out, st) {
    loopNoise('brown', out, { freq: 320, gain: 0.07 });
    murmur(out, 0.1)(st);
    every(st, 1.5, 4, t => clink(out, t));
    every(st, 6, 14, t => giggle(out, t));
    lap(out, ctx.currentTime + 0.6); every(st, 3, 6, t => lap(out, t));
    const oar = t => { for (let k = 0; k < 4; k++) burst(out, t + k * 1.5, { kind: 'white', type: 'bandpass', freq: rnd(600, 900), q: 1.2, vol: 0.04, dur: 0.35, p: -0.5 }); };   // 远处划桨：几下慢慢的水声
    every(st, 12, 25, oar);
    every(st, 8, 18, t => bird(out, t));
  },
  // 大教堂：很低、很长的回声底噪，远处慢慢走过的脚步声（有回声），偶尔一声很轻的咳嗽或椅子声（A quiet cathedral）
  cathedral(out, st) {
    loopNoise('brown', out, { type: 'lowpass', freq: 140, gain: 0.08 });
    const air = loopNoise('brown', out, { type: 'bandpass', freq: 420, q: 0.4, gain: 0.02 });
    st.timers.push(setInterval(() => air.g.gain.setTargetAtTime(0.01 + 0.025 * Math.random(), ctx.currentTime, 3), 5000));
    const echoStep = (t, p) => { for (const [d, v] of [[0, 0.06], [0.18, 0.025], [0.42, 0.012]]) burst(out, t + d, { kind: 'brown', type: 'bandpass', freq: rnd(450, 700), q: 3, vol: v, dur: 0.06, p }); };
    const walk = t => { const n = 6 + Math.floor(Math.random() * 6), p0 = rnd(-0.8, 0.8); for (let k = 0; k < n; k++) echoStep(t + k * rnd(0.55, 0.7), p0 * (1 - k / n)); };
    walk(ctx.currentTime + 3); every(st, 14, 30, walk);
    every(st, 25, 55, t => burst(out, t, { kind: 'brown', type: 'bandpass', freq: rnd(300, 500), q: 6, vol: 0.05, dur: rnd(0.15, 0.3), p: rnd(-0.6, 0.6) }));   // 远处的长椅轻响
  },
  // 大教堂前的广场：城市街道的声音（脚步、远处的马车），隔一会儿响起的大教堂钟声（A cathedral square）
  'cathedral-square'(out, st) {
    loopNoise('brown', out, { freq: 280, gain: 0.07 });
    murmur(out, 0.04)(st);
    const step = t => burst(out, t, { kind: 'brown', type: 'bandpass', freq: rnd(500, 800), q: 4, vol: 0.035, dur: 0.05, p: rnd(-0.6, 0.6) });
    every(st, 0.7, 1.8, step);
    hooves(out, ctx.currentTime + 6); every(st, 25, 45, t => hooves(out, t));
    const bell = ctx.createGain(); bell.gain.value = 0.35; bell.connect(pan(out, 0));
    const toll = t => { for (let k = 0; k < 4; k++) { tone(bell, t + k * 2.4, { f0: 196, vol: 0.09, attack: 0.005, dur: 4.5 }); tone(bell, t + k * 2.4, { f0: 196 * 2.4, vol: 0.03, attack: 0.005, dur: 2.5 }); tone(bell, t + k * 2.4, { f0: 196 * 3.0, vol: 0.015, attack: 0.005, dur: 1.8 }); } };
    toll(ctx.currentTime + 3); every(st, 40, 70, toll);
    every(st, 10, 22, t => bird(out, t));
  },
  // 吉维尼的田野（风声、鸟叫）和一间安静的展厅（偶尔的脚步声）：opts.zone() 是 'gallery' 时换成展厅的声音（Fields at Giverny / a quiet gallery）
  'field-gallery'(out, st, opts) {
    const field = ctx.createGain(), room = ctx.createGain(); field.connect(out); room.connect(out); room.gain.value = 0;
    const wind = loopNoise('brown', field, { type: 'bandpass', freq: 500, q: 0.4, gain: 0.08 });
    st.timers.push(setInterval(() => wind.g.gain.setTargetAtTime(0.04 + 0.08 * Math.random(), ctx.currentTime, 1.5), 2500));
    every(st, 4, 10, t => bird(field, t));
    loopNoise('brown', room, { freq: 200, gain: 0.05 });
    const step = (t, p) => burst(room, t, { kind: 'brown', type: 'bandpass', freq: rnd(450, 700), q: 3, vol: 0.05, dur: 0.06, p });
    every(st, 12, 25, t => { const p = rnd(-0.8, 0.8); for (let k = 0; k < 6; k++) step(t + k * 0.6, p * (1 - k / 6)); });
    if (opts.zone) st.timers.push(setInterval(() => {
      const g = opts.zone() === 'gallery', t = ctx.currentTime;
      field.gain.setTargetAtTime(g ? 0 : 1, t, 0.6); room.gain.setTargetAtTime(g ? 1 : 0, t, 0.6);
    }, 300));
  },
  // 雪后的田野，冬天的傍晚（莫奈《干草堆（日落，雪景）》）：很安静，冷风一阵一阵慢慢吹过，偶尔远处一声鸟叫（A snowy field at a winter sunset）
  'snow-field'(out, st) {
    const wind = loopNoise('brown', out, { type: 'bandpass', freq: 420, q: 0.5, gain: 0.05 });
    st.timers.push(setInterval(() => { const t = ctx.currentTime, k = Math.random(); wind.g.gain.setTargetAtTime(0.03 + 0.07 * k, t, 2.5); wind.f.frequency.setTargetAtTime(340 + 260 * k, t, 2.5); }, 4000));
    loopNoise('white', out, { type: 'highpass', freq: 6000, gain: 0.004 });   // 很轻的细沙沙声（风吹过雪面）
    every(st, 18, 40, t => bird(out, t));
  },
  // 剧院后台：很低的说话声，远处乐队调音（几件乐器各拉各的长音），舞鞋踩在木地板上的声音（Backstage at the theatre）
  backstage(out, st) {
    loopNoise('brown', out, { freq: 230, gain: 0.07 });
    murmur(out, 0.04)(st);
    const far = ctx.createGain(); far.gain.value = 0.3; far.connect(pan(out, 0.4));   // 乐池在舞台那边
    const tune = t => { for (let k = 0; k < 5; k++) { const f = [220, 293.7, 329.6, 440, 587.3][Math.floor(rnd(0, 5))] * (1 + rnd(-0.004, 0.004)); tone(far, t + rnd(0, 3), { f0: f, type: Math.random() < 0.5 ? 'sawtooth' : 'triangle', vol: 0.012, attack: 0.3, dur: rnd(1.2, 2.6) }); } };
    tune(ctx.currentTime + 1); every(st, 4, 8, tune);
    const tap = t => { for (let k = 0; k < 2 + Math.floor(Math.random() * 3); k++) burst(out, t + k * rnd(0.18, 0.3), { kind: 'brown', type: 'bandpass', freq: rnd(700, 1100), q: 6, vol: 0.05, dur: 0.03, p: rnd(-0.6, 0.6) }); };
    every(st, 3, 8, tap);
  },
  // 开演前的剧院：很多人在说话（比后台热闹），乐池里乐队调音，偶尔一声提醒入座的铃（A theatre before the curtain）
  theatre(out, st) {
    loopNoise('brown', out, { freq: 300, gain: 0.09 });
    murmur(out, 0.12)(st);
    const pit = ctx.createGain(); pit.gain.value = 0.35; pit.connect(pan(out, 0));
    const tune = t => { for (let k = 0; k < 6; k++) { const f = [220, 293.7, 329.6, 440, 440, 659.3][Math.floor(rnd(0, 6))] * (1 + rnd(-0.004, 0.004)); tone(pit, t + rnd(0, 3), { f0: f, type: Math.random() < 0.5 ? 'sawtooth' : 'triangle', vol: 0.012, attack: 0.3, dur: rnd(1.2, 2.6) }); } };
    tune(ctx.currentTime + 1); every(st, 4, 8, tune);
    const bell = t => { for (let k = 0; k < 8; k++) tone(out, t + k * 0.09, { f0: 1900, vol: 0.02, attack: 0.002, dur: 0.08 }); };   // 一串短促的电铃声
    every(st, 30, 60, bell);
  },
  // 杜伊勒里花园：人声、孩子的笑声，远处乐队演奏，树叶沙沙声（A concert in the Tuileries Gardens）
  tuileries(out, st) {
    loopNoise('brown', out, { freq: 300, gain: 0.07 });
    const leaves = loopNoise('brown', out, { type: 'bandpass', freq: 950, q: 0.5, gain: 0.03 });
    st.timers.push(setInterval(() => leaves.g.gain.setTargetAtTime(0.015 + 0.04 * Math.random(), ctx.currentTime, 1.6), 3200));
    murmur(out, 0.1)(st);
    every(st, 6, 14, t => giggle(out, t));   // 孩子的笑声
    const far = ctx.createGain(); far.gain.value = 0.3; far.connect(pan(out, 0.2));   // 树影后面远处的乐队
    const tune = [392, 440, 494, 523, 494, 440, 392, 330], bass = [196, 147, 165, 196];
    const phrase = t => { tune.forEach((f, i) => tone(far, t + i * 0.45, { f0: f, type: 'triangle', vol: 0.025, attack: 0.04, dur: 0.5 })); bass.forEach((f, i) => tone(far, t + i * 0.9, { f0: f, type: 'sine', vol: 0.035, attack: 0.04, dur: 0.8 })); };
    phrase(ctx.currentTime + 1.5); every(st, 3.7, 4.0, phrase);
    every(st, 8, 18, t => bird(out, t));
  },
  // 刨地板：刨子刮过木地板的声音（一下一下），偶尔低声说话，窗外远处的街道声（Scraping the floor）
  'floor-scrapers'(out, st) {
    loopNoise('brown', out, { freq: 220, gain: 0.06 });
    const scrape = t => { const p = rnd(-0.5, 0.3); for (let k = 0; k < 3 + Math.floor(Math.random() * 3); k++) burst(out, t + k * rnd(0.7, 1.0), { kind: 'white', type: 'bandpass', freq: rnd(1400, 2200), q: 1.2, vol: 0.05, dur: 0.45, p }); };
    scrape(ctx.currentTime + 0.8); every(st, 3, 6, scrape);
    const voices = ctx.createGain(); voices.gain.value = 0.25; voices.connect(out);
    murmur(voices, 0.05)(st);
    hooves(out, ctx.currentTime + 7); every(st, 30, 55, t => hooves(out, t));   // 窗外远处的街道
  },
  // 河边餐厅的露台：鸟叫和风吹树叶，远处划桨的水声，餐厅里隐约的人声（A riverside terrace）
  'terrace-river'(out, st) {
    loopNoise('brown', out, { freq: 300, gain: 0.07 });
    const leaves = loopNoise('brown', out, { type: 'bandpass', freq: 950, q: 0.5, gain: 0.03 });
    st.timers.push(setInterval(() => leaves.g.gain.setTargetAtTime(0.015 + 0.04 * Math.random(), ctx.currentTime, 1.6), 3200));
    const voices = ctx.createGain(); voices.gain.value = 0.35; voices.connect(pan(out, 0.5));   // 身后餐厅里隐约的人声
    murmur(voices, 0.07)(st);
    const oar = t => { for (let k = 0; k < 4; k++) burst(out, t + k * 1.5, { kind: 'white', type: 'bandpass', freq: rnd(600, 900), q: 1.2, vol: 0.035, dur: 0.35, p: -0.5 }); };
    every(st, 12, 24, oar);
    bird(out, ctx.currentTime + 1); every(st, 4, 10, t => bird(out, t));
  },
  // 海边：海浪声，海鸥，远处汽船的汽笛（By the sea）
  seaside(out, st) {
    loopNoise('brown', out, { freq: 300, gain: 0.08 });
    const wave = t => { burst(out, t, { kind: 'brown', type: 'lowpass', freq: 500, q: 0.5, vol: 0.18, dur: 2.2, p: rnd(-0.3, 0.3) }); burst(out, t + 1.2, { kind: 'white', type: 'highpass', freq: 2000, q: 0.5, vol: 0.05, dur: 2.0, p: rnd(-0.4, 0.4) }); };   // 一道浪涌上来，再沙沙退去
    wave(ctx.currentTime + 0.5); every(st, 4, 7, wave);
    const gull = t => { const p = rnd(-0.8, 0.8), n = 2 + Math.floor(Math.random() * 3); for (let k = 0; k < n; k++) tone(out, t + k * rnd(0.25, 0.4), { f0: rnd(1500, 1900), f1: rnd(900, 1200), type: 'triangle', vol: 0.022, attack: 0.02, dur: rnd(0.25, 0.4), p }); };
    every(st, 8, 18, gull);
    const far = ctx.createGain(); far.gain.value = 0.35; far.connect(pan(out, 0.6));
    const horn = t => { tone(far, t, { f0: 98, type: 'triangle', vol: 0.1, attack: 0.4, dur: 2.4 }); tone(far, t, { f0: 147, type: 'triangle', vol: 0.04, attack: 0.4, dur: 2.4 }); };   // 远处汽船的汽笛
    horn(ctx.currentTime + 8); every(st, 40, 80, horn);
  },
  // 安静的书房：钟表的滴答声，偶尔翻动纸张（A quiet study）
  study(out, st) {
    loopNoise('brown', out, { freq: 210, gain: 0.05 });
    let tick = 0;
    const step = () => { st.timers.push(setTimeout(() => { if (!st.on) return; const t = ctx.currentTime + 0.02;
      burst(out, t, { type: 'bandpass', freq: tick++ % 2 ? 1250 : 1650, q: 6, vol: 0.06, dur: 0.02, p: -0.3 }); step(); }, 1000)); };
    step();
    const page = t => { burst(out, t, { kind: 'white', type: 'highpass', freq: 2500, q: 0.7, vol: 0.05, dur: 0.35, p: rnd(-0.5, 0.5) }); burst(out, t + 0.3, { kind: 'white', type: 'bandpass', freq: 1800, q: 1, vol: 0.03, dur: 0.2, p: 0 }); };
    every(st, 9, 20, page);
  },
  // 非常安静的室内，梳子梳过头发的沙沙声（A quiet room; a comb drawn through hair）
  combing(out, st) {
    loopNoise('brown', out, { freq: 200, gain: 0.05 });
    const stroke = t => { for (let k = 0; k < 3; k++) burst(out, t + k * 1.3, { kind: 'white', type: 'bandpass', freq: rnd(3000, 4200), q: 1.5, vol: 0.03, dur: 0.9, p: 0.2 }); };   // 一下一下慢慢梳
    stroke(ctx.currentTime + 1); every(st, 6, 10, stroke);
  },
  // 安静的客厅：钟表的滴答声，窗外远处的街道声（A quiet drawing room）
  'drawing-room'(out, st) {
    loopNoise('brown', out, { freq: 220, gain: 0.06 });
    let tick = 0;
    const step = () => { st.timers.push(setTimeout(() => { if (!st.on) return; const t = ctx.currentTime + 0.02;
      burst(out, t, { type: 'bandpass', freq: tick++ % 2 ? 1200 : 1600, q: 6, vol: 0.07, dur: 0.02, p: 0.4 }); step(); }, 1000)); };
    step();
    hooves(out, ctx.currentTime + 6); every(st, 30, 55, t => hooves(out, t));   // 窗外远处
  },
  // 清晨的咖啡馆：很安静，偶尔杯子轻碰一下，远处街上的马车声（A café early in the morning）
  'morning-cafe'(out, st) {
    loopNoise('brown', out, { freq: 240, gain: 0.07 });
    every(st, 6, 14, t => clink(out, t));
    hooves(out, ctx.currentTime + 4); every(st, 25, 45, t => hooves(out, t));
  },
  // 舞台上：乐池里的乐队在演奏（很轻），舞鞋落在木地板上的声音，偶尔一阵掌声（On stage: the orchestra, pointe shoes, applause）
  'ballet-stage'(out, st) {
    loopNoise('brown', out, { freq: 260, gain: 0.07 });
    const pit = ctx.createGain(); pit.gain.value = 0.4; pit.connect(pan(out, 0));
    const tune = [659, 784, 880, 784, 659, 587, 523, 587, 659, 523], bass = [131, 196, 165, 196];
    const phrase = t => {   // 一小段三拍子的旋律：弦乐（三角波）+ 低音
      tune.forEach((f, i) => tone(pit, t + i * 0.5, { f0: f, type: 'triangle', vol: 0.025, attack: 0.08, dur: 0.6 }));
      bass.forEach((f, i) => tone(pit, t + i * 1.25, { f0: f, type: 'sine', vol: 0.04, attack: 0.05, dur: 1.1 }));
    };
    phrase(ctx.currentTime + 1); every(st, 5.2, 5.6, phrase);
    const step = t => { for (let k = 0; k < 2 + Math.floor(Math.random() * 3); k++) burst(out, t + k * rnd(0.2, 0.35), { kind: 'brown', type: 'bandpass', freq: rnd(800, 1200), q: 5, vol: 0.06, dur: 0.03, p: rnd(-0.3, 0.3) }); };   // 舞鞋“嗒、嗒”
    every(st, 2, 5, step);
    const applause = t => { for (let k = 0; k < 90; k++) burst(out, t + rnd(0, 3), { kind: 'white', type: 'bandpass', freq: rnd(1500, 2600), q: 2, vol: 0.02, dur: 0.02, p: rnd(-0.9, 0.9) }); };
    every(st, 20, 40, applause);
  },
  // 马戏场：鼓声，马在沙地上绕圈奔跑的马蹄声，观众的欢呼和掌声（A circus ring）
  circus(out, st) {
    loopNoise('brown', out, { freq: 260, gain: 0.08 });
    murmur(out, 0.1)(st);
    const gallop = t => { for (let k = 0; k < 24; k++) { const tk = t + k * 0.36; for (const d of [0, 0.07, 0.14]) burst(out, tk + d, { kind: 'brown', type: 'lowpass', freq: 260, q: 0.8, vol: 0.09, dur: 0.05, p: Math.sin(k / 24 * Math.PI * 2) * 0.7 }); } };   // 软软的沙地马蹄声，绕着场子转一圈（左右移动）
    gallop(ctx.currentTime + 0.8); every(st, 10, 14, gallop);
    const drum = t => {   // 一阵鼓：先滚奏，再重重一下
      for (let k = 0; k < 28; k++) burst(out, t + k * 0.05, { kind: 'white', type: 'bandpass', freq: 1800, q: 1.5, vol: 0.02 + k * 0.0015, dur: 0.04, p: 0.3 });
      tone(out, t + 1.45, { f0: 70, vol: 0.12, attack: 0.003, dur: 0.6, p: 0.3 });
    };
    every(st, 12, 22, drum);
    const cheer = t => {   // 欢呼和掌声：一阵人声 + 很多下拍手
      burst(out, t, { kind: 'white', type: 'bandpass', freq: 900, q: 0.7, vol: 0.06, dur: 1.6 });
      for (let k = 0; k < 70; k++) burst(out, t + rnd(0, 2.6), { kind: 'white', type: 'bandpass', freq: rnd(1500, 2600), q: 2, vol: 0.025, dur: 0.02, p: rnd(-0.9, 0.9) });
    };
    every(st, 14, 26, cheer);
  },
  // 雨中的巴黎路口：小雨声，雨水打在伞上，马车轮子压过湿石板，远处的脚步声（A rainy crossroads）
  'rain-cobbles'(out, st) {
    loopNoise('white', out, { type: 'highpass', freq: 3200, gain: 0.04 });   // 小雨
    loopNoise('brown', out, { freq: 260, gain: 0.06 });
    const drop = t => burst(out, t, { type: 'bandpass', freq: rnd(1800, 3200), q: 3, vol: 0.05, dur: 0.02, p: rnd(-0.8, 0.8) });   // 雨点打在伞面上
    every(st, 0.08, 0.3, drop);
    hooves(out, ctx.currentTime + 3); every(st, 18, 35, t => hooves(out, t));   // 马车压过湿石板
    const step = t => burst(out, t, { kind: 'brown', type: 'bandpass', freq: rnd(500, 800), q: 4, vol: 0.04, dur: 0.05, p: rnd(-0.6, 0.6) });
    every(st, 0.6, 1.6, step);
  },
  // 夏日河边：水声，远处很低的蒸汽和工厂声，偶尔有人跳水的水花声（A summer riverside）
  riverside(out, st) {
    loopNoise('brown', out, { freq: 340, gain: 0.08 });
    loopNoise('brown', out, { type: 'lowpass', freq: 90, gain: 0.07 });   // 远处工厂的低鸣
    lap(out, ctx.currentTime + 0.4); every(st, 2, 5, t => lap(out, t));
    const splash = t => { burst(out, t, { kind: 'white', type: 'bandpass', freq: 1400, q: 0.6, vol: 0.16, dur: 0.35, p: rnd(-0.4, 0.8) }); burst(out, t + 0.12, { kind: 'white', type: 'highpass', freq: 2500, q: 0.5, vol: 0.06, dur: 0.6, p: rnd(-0.4, 0.8) }); };
    every(st, 14, 30, splash);
    every(st, 8, 18, t => bird(out, t));
  },
  // 夏天的磨坊池塘（康斯特布尔《干草车》）：流水声，马蹄偶尔踩水，远处鸟叫，很久才有一声远处的狗叫（A summer millpond）
  'summer-river'(out, st) {
    const flow = loopNoise('brown', out, { type: 'bandpass', freq: 650, q: 0.5, gain: 0.07 });   // 流水：音量慢慢起伏
    st.timers.push(setInterval(() => flow.g.gain.setTargetAtTime(0.05 + 0.04 * Math.random(), ctx.currentTime, 1.5), 3000));
    lap(out, ctx.currentTime + 0.6); every(st, 3, 7, t => lap(out, t));
    const hoof = t => { for (let k = 0; k < 2; k++) burst(out, t + k * rnd(0.35, 0.5), { kind: 'white', type: 'bandpass', freq: rnd(700, 1100), q: 0.8, vol: 0.07, dur: 0.25, p: -0.3 }); };   // 马蹄踩水：两下水花
    every(st, 9, 20, hoof);
    bird(out, ctx.currentTime + 1); every(st, 3, 8, t => bird(out, t));
    const bark = t => { const far = ctx.createGain(); far.gain.value = 0.5; far.connect(out);
      tone(far, t, { f0: 620, f1: 380, type: 'sawtooth', vol: 0.025, dur: 0.11, p: -0.2 }); tone(far, t + 0.24, { f0: 600, f1: 360, type: 'sawtooth', vol: 0.02, dur: 0.1, p: -0.2 }); };
    every(st, 35, 70, bark);   // 偶尔一声远处的狗叫
  },
  // 长草与蝴蝶：春天花园里的鸟叫，风吹长草的沙沙声，远处的蜜蜂（Long grass in a spring garden）
  'long-grass'(out, st) {
    loopNoise('brown', out, { freq: 300, gain: 0.05 });
    const grass = loopNoise('white', out, { type: 'bandpass', freq: 2600, q: 0.6, gain: 0.02 });   // 风吹长草：一阵一阵
    st.timers.push(setInterval(() => grass.g.gain.setTargetAtTime(0.008 + 0.03 * Math.random(), ctx.currentTime, 1.4), 2600));
    bird(out, ctx.currentTime + 1); every(st, 3, 8, t => bird(out, t));
    every(st, 8, 18, t => bee(out, t));   // 远处的蜜蜂
  },
  // 小船：夏天的塞纳河，河水轻拍、划桨声，远处蒸汽火车开过，鸟叫（Summer on the Seine）
  'skiff-river'(out, st) {
    loopNoise('brown', out, { freq: 320, gain: 0.07 });
    lap(out, ctx.currentTime + 0.6); every(st, 2.5, 5, t => lap(out, t));
    const oar = t => { for (let k = 0; k < 4; k++) burst(out, t + k * 1.5, { kind: 'white', type: 'bandpass', freq: rnd(600, 900), q: 1.2, vol: 0.035, dur: 0.35, p: -0.2 }); };   // 划桨
    every(st, 8, 16, oar);
    const far = ctx.createGain(); far.gain.value = 0.25; far.connect(pan(out, -0.4));   // 远处的火车
    const wheels = t => { for (let i = 0; i < 12; i++) burst(far, t + i * 0.42 + (i % 2) * 0.12, { kind: 'brown', type: 'bandpass', freq: rnd(140, 220), q: 3, vol: 0.06, dur: 0.07 }); };
    const whistle = t => tone(far, t, { f0: 880, type: 'triangle', vol: 0.04, attack: 0.05, dur: 1.0 });
    every(st, 35, 70, t => { wheels(t); whistle(t + 2); });
    bird(out, ctx.currentTime + 1.5); every(st, 5, 12, t => bird(out, t));
  },
  // 两只螃蟹：安静的室内，远处隐约的海浪声（A quiet room, distant waves）
  'distant-sea'(out, st) {
    loopNoise('brown', out, { freq: 240, gain: 0.04 });
    const far = ctx.createGain(); far.gain.value = 0.35; far.connect(out);
    const wave = t => { lap(far, t); lap(far, t + rnd(1.5, 2.5)); };
    wave(ctx.currentTime + 1); every(st, 6, 11, wave);
  },
  // 奥维尔的田野：夏天的风吹过田野，鸟叫，远处偶尔的狗叫（Summer fields at Auvers）
  'auvers-fields'(out, st) {
    const wind = loopNoise('brown', out, { freq: 420, gain: 0.08 });
    st.timers.push(setInterval(() => wind.g.gain.setTargetAtTime(0.04 + 0.08 * Math.random(), ctx.currentTime, 1.6), 3000));
    bird(out, ctx.currentTime + 1); every(st, 3, 8, t => bird(out, t));
    const far = ctx.createGain(); far.gain.value = 0.3; far.connect(pan(out, 0.5));
    const bark = t => { const n = 1 + Math.floor(Math.random() * 3); for (let k = 0; k < n; k++) { tone(far, t + k * 0.32, { f0: rnd(380, 460), f1: rnd(240, 300), type: 'sawtooth', vol: 0.02, attack: 0.01, dur: 0.14 }); burst(far, t + k * 0.32, { kind: 'brown', type: 'bandpass', freq: 600, q: 2, vol: 0.03, dur: 0.1 }); } };   // 远处的狗叫
    every(st, 20, 45, bark);
  },
  // 吹笛少年：非常安静，只有远处隐约的军乐队短笛声（A quiet room, a distant fife）
  fifer(out, st) {
    loopNoise('brown', out, { freq: 260, gain: 0.04 });
    const far = ctx.createGain(); far.gain.value = 0.25; far.connect(pan(out, 0.3));   // 很远的短笛和小鼓
    const tune = [784, 880, 988, 1047, 988, 880, 784, 659, 784];
    const phrase = t => { tune.forEach((f, i) => tone(far, t + i * 0.32, { f0: f, type: 'triangle', vol: 0.02, attack: 0.02, dur: 0.3 })); for (let k = 0; k < 6; k++) burst(far, t + k * 0.48, { kind: 'white', type: 'bandpass', freq: 1800, q: 1, vol: 0.02, dur: 0.05, p: 0.3 }); };
    phrase(ctx.currentTime + 3); every(st, 18, 35, phrase);
  },
  // 林间空地：树林里的鸟叫，溪水声（细碎、不停的流水），风吹树叶（Woods with a stream）
  'woodland-stream'(out, st) {
    loopNoise('brown', out, { freq: 320, gain: 0.06 });
    const leaves = loopNoise('brown', out, { type: 'bandpass', freq: 950, q: 0.5, gain: 0.03 });   // 风吹树叶
    st.timers.push(setInterval(() => leaves.g.gain.setTargetAtTime(0.015 + 0.045 * Math.random(), ctx.currentTime, 1.8), 3500));
    const brook = loopNoise('white', out, { type: 'bandpass', freq: 1800, q: 0.8, gain: 0.02 });   // 溪水：一直在流
    st.timers.push(setInterval(() => brook.f.frequency.setTargetAtTime(rnd(1400, 2400), ctx.currentTime, 0.15), 260));
    const trickle = t => { for (let k = 0; k < 3; k++) tone(out, t + k * rnd(0.06, 0.12), { f0: rnd(900, 1500), f1: rnd(1600, 2400), vol: 0.008, attack: 0.004, dur: 0.05, p: rnd(-0.3, 0.3) }); };   // 水流过石头的细小声音
    every(st, 0.6, 1.8, trickle);
    bird(out, ctx.currentTime + 1.2); every(st, 3, 8, t => bird(out, t));
  },
  // 大碗岛的星期天下午：鸟叫、风吹树叶、远处的说话声（很轻）、河上的划桨声和轻轻的水声（A Sunday afternoon on an island in the Seine）
  'island-park'(out, st) {
    loopNoise('brown', out, { freq: 320, gain: 0.07 });
    const leaves = loopNoise('brown', out, { type: 'bandpass', freq: 950, q: 0.5, gain: 0.03 });   // 树叶沙沙
    st.timers.push(setInterval(() => leaves.g.gain.setTargetAtTime(0.015 + 0.045 * Math.random(), ctx.currentTime, 1.8), 3500));
    const voices = ctx.createGain(); voices.gain.value = 0.45; voices.connect(out);   // 远处的说话声：比餐厅、舞会安静
    murmur(voices, 0.07)(st);
    lap(out, ctx.currentTime + 0.8); every(st, 4, 8, t => lap(out, t));
    const oar = t => { for (let k = 0; k < 4; k++) burst(out, t + k * 1.6, { kind: 'white', type: 'bandpass', freq: rnd(600, 900), q: 1.2, vol: 0.035, dur: 0.35, p: -0.6 }); };   // 左边河上的划桨声
    every(st, 10, 22, oar);
    bird(out, ctx.currentTime + 1.5); every(st, 4, 10, t => bird(out, t));
  },
  // 排练室：木地板轻响，低声交谈，远处的钢琴（A rehearsal room）
  rehearsal(out, st) {
    loopNoise('brown', out, { freq: 240, gain: 0.08 });
    murmur(out, 0.05)(st);
    const creak = t => burst(out, t, { kind: 'brown', type: 'bandpass', freq: rnd(420, 700), q: 10, vol: 0.12, dur: rnd(0.08, 0.18), p: rnd(-0.7, 0.7) });
    every(st, 3, 9, creak);
    const far = ctx.createGain(); far.gain.value = 0.3; far.connect(pan(out, 0.5));   // 钢琴在隔壁，很轻
    const scale = [262, 294, 330, 349, 392, 440, 494, 523];
    const phrase = t => { let k = Math.floor(rnd(0, 4)); for (let i = 0; i < 6; i++) { k = Math.max(0, Math.min(7, k + Math.floor(rnd(-2, 3)))); tone(far, t + i * 0.42, { f0: scale[k], type: 'triangle', vol: 0.05, attack: 0.01, dur: 1.2 }); } };
    phrase(ctx.currentTime + 2); every(st, 7, 14, phrase);
  },
  // 非常安静的冬日室内：很轻的房间底噪，窗外偶尔一阵很远的风（A quiet winter room）
  'winter-room'(out, st) {
    loopNoise('brown', out, { freq: 170, gain: 0.06 });
    const wind = loopNoise('brown', out, { freq: 300, gain: 0.0 });
    every(st, 12, 24, t => { wind.g.gain.setTargetAtTime(0.05, t, 1.5); wind.g.gain.setTargetAtTime(0.0, t + 4, 2); });
  },
  // 春天的花园：风吹叶子，鸟叫（Spring garden）
  'spring-garden'(out, st) {
    const leaves = loopNoise('brown', out, { type: 'bandpass', freq: 1100, q: 0.5, gain: 0.08 });   // 树叶沙沙：音量慢慢起伏
    st.timers.push(setInterval(() => leaves.g.gain.setTargetAtTime(0.04 + 0.1 * Math.random(), ctx.currentTime, 1), 1800));
    bird(out, ctx.currentTime + 0.6); every(st, 1.5, 5, t => bird(out, t));
    every(st, 6, 14, t => { bird(out, t); bird(out, t + rnd(0.4, 0.9)); });   // 偶尔两只鸟一问一答
  },
  // 早春的微风，几声鸟叫（A breeze in early spring）
  'early-spring'(out, st) {
    const w = loopNoise('brown', out, { freq: 360, gain: 0.08 });   // 微风：音量慢慢起伏
    st.timers.push(setInterval(() => w.g.gain.setTargetAtTime(0.04 + 0.09 * Math.random(), ctx.currentTime, 1.5), 2500));
    bird(out, ctx.currentTime + 1.2); every(st, 5, 12, t => bird(out, t));
  },
  // 夜晚的风，远处几声蟋蟀
  'night-wind'(out, st) {
    const w = loopNoise('brown', out, { freq: 380, gain: 0.16 });
    st.timers.push(setInterval(() => { const t = ctx.currentTime, k = Math.random(); w.g.gain.setTargetAtTime(0.1 + 0.18 * k, t, 1.5); w.f.frequency.setTargetAtTime(300 + 400 * k, t, 1.5); }, 2500));
    const far = ctx.createGain(); far.gain.value = 0.35; far.connect(out);
    const chirp = t => { for (let i = 0; i < 3; i++) burst(far, t + i * 0.09, { type: 'bandpass', freq: 4300, q: 14, vol: 0.12, dur: 0.05, p: rnd(-0.6, 0.6) }); };
    chirp(ctx.currentTime + 1); every(st, 1.5, 4, chirp);
  },
  // 冬天阿尔勒的公园（高更《阿尔勒的女人》）：一阵一阵的寒风（密史脱拉风），远处教堂的钟声，有人踩着沙土走过
  'mistral-garden'(out, st) {
    const w = loopNoise('brown', out, { freq: 520, gain: 0.2 });   // 呼呼的冷风：音量和音高一阵一阵起伏
    st.timers.push(setInterval(() => { const t = ctx.currentTime, k = Math.random(); w.g.gain.setTargetAtTime(0.06 + 0.2 * k, t, 1.2); w.f.frequency.setTargetAtTime(380 + 600 * k, t, 1.2); }, 2200));
    const far = ctx.createGain(); far.gain.value = 0.3; far.connect(pan(out, 0.3));
    const toll = t => { for (let k = 0; k < 3; k++) { tone(far, t + k * 2.6, { f0: 220, vol: 0.07, attack: 0.005, dur: 4 }); tone(far, t + k * 2.6, { f0: 220 * 2.4, vol: 0.02, attack: 0.005, dur: 2 }); } };
    toll(ctx.currentTime + 6); every(st, 40, 70, toll);
    const steps = t => { const p0 = rnd(-0.7, 0.7); for (let k = 0; k < 8; k++) burst(out, t + k * 0.55, { kind: 'brown', type: 'bandpass', freq: rnd(500, 800), q: 2, vol: 0.12 * Math.sin(Math.PI * (k + 0.5) / 8), dur: 0.09, p: p0 + k * 0.05 }); };
    every(st, 12, 25, steps);
  },
  // 冬天安静的画室（高更《画向日葵的梵高》）：很轻的房间底噪，画笔在画布上一下一下轻轻地刷
  'studio-brush'(out, st) {
    loopNoise('brown', out, { freq: 190, gain: 0.07 });
    const stroke = t => { const n = 2 + Math.floor(Math.random() * 4), p0 = rnd(-0.4, 0.4);
      for (let k = 0; k < n; k++) burst(out, t + k * rnd(0.35, 0.6), { kind: 'white', type: 'bandpass', freq: rnd(2200, 3600), q: 1.2, vol: 0.05, dur: rnd(0.18, 0.32), p: p0 }); };
    stroke(ctx.currentTime + 1.5); every(st, 3, 8, stroke);
  },
  // 农舍里安静的夜晚：木头椅子轻响，餐具碰撞，屋外的风
  farmhouse(out, st) {
    loopNoise('brown', out, { freq: 200, gain: 0.1 });
    const wind = loopNoise('brown', out, { freq: 320, gain: 0.05 });
    st.timers.push(setInterval(() => wind.g.gain.setTargetAtTime(0.03 + 0.07 * Math.random(), ctx.currentTime, 2), 3000));
    const creak = t => burst(out, t, { kind: 'brown', type: 'bandpass', freq: rnd(380, 620), q: 9, vol: 0.18, dur: rnd(0.12, 0.25), p: rnd(-0.5, 0.5) });
    every(st, 6, 14, creak);
    every(st, 3, 8, t => clink(out, t));
  },
  // 安静室内
  room(out) { loopNoise('brown', out, { freq: 220, gain: 0.12 }); },
  // 安静的街道：运河边轻轻的水声，孩子的笑声，远处的鸟叫
  'street-canal'(out, st) {
    loopNoise('brown', out, { freq: 320, gain: 0.11 });
    const water = ctx.createGain(); water.gain.value = 0.45; water.connect(out);   // 运河在身后，水声轻一点
    lap(water, ctx.currentTime + 0.4); every(st, 2.5, 5, t => lap(water, t));
    every(st, 7, 16, t => giggle(out, t));
    every(st, 5, 12, t => bird(out, t));
  },
  // 安静的室内：偶尔有纸张轻响，窗外远处有几声鸟叫
  letter(out, st) {
    loopNoise('brown', out, { freq: 210, gain: 0.11 });
    every(st, 4, 10, t => rustle(out, t));
    every(st, 8, 18, t => bird(pan(out, -0.6), t));
  },
  // 安静的厨房：牛奶倒进陶罐的细细水声，窗外偶尔几声鸟叫
  kitchen(out, st) {
    loopNoise('brown', out, { freq: 220, gain: 0.1 });
    pour(out, ctx.currentTime + 0.8); every(st, 10, 16, t => pour(out, t));
    every(st, 6, 14, t => bird(out, t));
  },
  // 白天街道，远处马车声
  'street-day'(out, st) {
    loopNoise('brown', out, { freq: 380, gain: 0.16 });
    murmur(out, 0.03)(st);
    every(st, 4, 12, t => bird(out, t));
    hooves(out, ctx.currentTime + 2); every(st, 16, 30, t => hooves(out, t));
  },
  // 钟摆、台球碰撞、低声交谈
  'cafe-night'(out, st) {
    loopNoise('brown', out, { freq: 200, gain: 0.1 });
    murmur(out, 0.06)(st);
    let tick = 0;
    const step = () => { st.timers.push(setTimeout(() => { if (!st.on) return; const t = ctx.currentTime + 0.02;
      burst(out, t, { type: 'bandpass', freq: tick++ % 2 ? 1100 : 1500, q: 6, vol: 0.12, dur: 0.025, p: 0.55 }); step(); }, 1000)); };
    step();
    every(st, 4, 11, t => billiard(out, t));
  },
  // 人声、杯子碰撞
  terrace(out, st) {
    loopNoise('brown', out, { freq: 300, gain: 0.1 });
    murmur(out, 0.1)(st);
    every(st, 1.5, 5, t => clink(out, t));
  },
  // 河水轻拍岸边
  river(out, st) {
    loopNoise('brown', out, { freq: 350, gain: 0.12 });
    lap(out, ctx.currentTime + 0.2); every(st, 1.4, 3.2, t => lap(out, t));
  },
  // 夏日蜜蜂声
  bees(out, st) {
    loopNoise('brown', out, { freq: 300, gain: 0.06 });
    bee(out, ctx.currentTime + 0.2); every(st, 1.5, 4, t => bee(out, t));
  },
  // 风声、蝉鸣；风声跟着“起风了”变强
  'wind-cicadas'(out, st, opts) {
    const w = loopNoise('brown', out, { freq: 420, gain: 0.25 });
    if (opts.wind) st.timers.push(setInterval(() => {
      const k = opts.wind(), t = ctx.currentTime;
      w.g.gain.setTargetAtTime(0.25 + 0.55 * k, t, 0.3); w.f.frequency.setTargetAtTime(420 + 700 * k, t, 0.3);
    }, 150));
    cicadas(out, ctx.currentTime + 0.5); every(st, 3, 9, t => cicadas(out, t));
  }
};
// 以前的写法（"birds"、"wind"）也能用
const ALIAS = { birds: 'room-birds', wind: 'wind-cicadas' };

// ambBtn / musBtn：两个开关；info：放音乐时显示曲名的地方；wind()：“起风了”现在多强（0–1）
export function setupSound(S, { ambBtn, musBtn, info, wind = null, zone = null }) {
  const name = S.ambience !== undefined ? S.ambience : S.sound;   // 以前叫 sound，也能用
  const kind = ALIAS[name] || name, make = AMBIENCE[kind];
  const M = S.music && S.music.src ? S.music : null;
  let ambOn = false, ambGain = null, guiding = false, musicWanted = false;
  const st = { on: false, timers: [] };
  const level = () => guiding ? 0.15 : 0.7;

  // ---------- 环境音 ----------
  const ambLabel = () => { ambBtn.innerHTML = (ambOn ? '🔊 ' : '🔇 ') + ui('环境音', 'Ambience'); ambBtn.classList.toggle('on', ambOn); ambBtn.setAttribute('aria-pressed', ambOn); };
  function setAmb(on) {
    ambOn = on; ambLabel();
    if (on) {
      if (!ctx) ctx = new (window.AudioContext || window.webkitAudioContext)();
      ctx.resume();
      ambGain = ctx.createGain(); ambGain.gain.value = 0; ambGain.connect(ctx.destination);
      st.on = true; st.timers = [];
      make(ambGain, st, { wind, zone });
      ambGain.gain.setTargetAtTime(level(), ctx.currentTime, 0.5);
    } else if (ambGain) {
      st.on = false; st.timers.forEach(clearTimeout); st.timers.forEach(clearInterval); st.timers = [];
      const g = ambGain; ambGain = null;
      g.gain.setTargetAtTime(0, ctx.currentTime, 0.2);
      setTimeout(() => g.disconnect(), 1500);   // 淡出后拆掉（里面一直响着的声音也一起停）
    }
  }
  if (make) { ambBtn.classList.remove('hidden'); ambBtn.onclick = () => setAmb(!ambOn); ambLabel(); }
  else ambBtn.classList.add('hidden');

  // ---------- 音乐 ----------
  let audio = null;
  const musLabel = () => {
    const on = audio && !audio.paused;
    musBtn.innerHTML = (musicWanted ? '♪ ' : '♪̸ ') + ui('音乐', 'Music'); musBtn.classList.toggle('on', musicWanted); musBtn.setAttribute('aria-pressed', musicWanted);
    info.classList.toggle('hidden', !on);
  };
  const credit = () => {   // 萨蒂《裸体歌舞第一号》· 演奏：××（CC0）
    const zh = `${M.title.zh} · 演奏：${M.performer.zh}${M.license ? `（${M.license}）` : ''}`;
    const en = `${M.title.en} · Performed by ${M.performer.en}${M.license ? ` (${M.license})` : ''}`;
    info.innerHTML = `♪ ${bi({ zh, en }, ' / ')}${M.page ? ` <a href="${M.page}" target="_blank" rel="noopener">${ui('来源', 'Source')} ↗</a>` : ''}`;
  };
  function playMusic() { if (!audio) { audio = new Audio(M.src); audio.loop = true; audio.volume = 0.6; audio.onplay = audio.onpause = musLabel; } if (!guiding) audio.play(); }
  if (M) {
    musBtn.classList.remove('hidden'); credit();
    musBtn.onclick = () => { musicWanted = !musicWanted; musicWanted ? playMusic() : audio && audio.pause(); musLabel(); };
    musLabel(); onLang(credit);
  } else { musBtn.classList.add('hidden'); info.classList.add('hidden'); }

  document.addEventListener('visibilitychange', () => { if (ctx && ambOn) document.hidden ? ctx.suspend() : ctx.resume(); });
  onLang(() => { if (make) ambLabel(); if (M) musLabel(); });

  // 语音导览开始 / 停下时调用：环境音调小，音乐暂停；导览停了，音乐接着放
  return {
    guide(on) {
      guiding = on;
      if (ambGain) ambGain.gain.setTargetAtTime(level(), ctx.currentTime, 0.4);
      if (audio && musicWanted) on ? audio.pause() : audio.play();
    }
  };
}
