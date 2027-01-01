import { start } from "./cat.js";
const $ = (s, root = document) => root.querySelector(s);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const still = matchMedia("(prefers-reduced-motion: reduce)");

/* Light, drawn by a shader. Without WebGL the still pictures in the CSS stay. */
const VERTEX = "attribute vec2 at; void main() { gl_Position = vec4(at, 0., 1.); }";
function painter(canvas, source) {
  const gl = canvas.getContext("webgl", { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl) return null;
  const program = gl.createProgram();
  for (const [type, text] of [[gl.VERTEX_SHADER, VERTEX], [gl.FRAGMENT_SHADER, "precision highp float;\n" + source]]) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader, text);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) { console.error(gl.getShaderInfoLog(shader)); return null; }
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const at = gl.getAttribLocation(program, "at");
  gl.enableVertexAttribArray(at);
  gl.vertexAttribPointer(at, 2, gl.FLOAT, false, 0, 0);
  const place = {};
  return {
    gl,
    set(name, ...v) { gl["uniform" + v.length + "f"](place[name] ??= gl.getUniformLocation(program, name), ...v); },
    list(name, v) { gl.uniform4fv(place[name] ??= gl.getUniformLocation(program, name), v); },
    texture(name, unit, image) {
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
      for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
      gl.uniform1i(gl.getUniformLocation(program, name), unit);
    },
    draw() {
      const ratio = Math.min(devicePixelRatio || 1, 2), w = Math.round(canvas.clientWidth * ratio), h = Math.round(canvas.clientHeight * ratio);
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
      gl.viewport(0, 0, w, h);
      this.set("size", w, h);
      this.set("ratio", ratio);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
/* Runs `frame` on every screen refresh while `element` is on screen. With reduced motion, once. */
function play(element, frame) {
  let on = false, id = 0;
  const step = (t) => { id = 0; frame(t / 1000); if (on && !still.matches) id = requestAnimationFrame(step); };
  const ask = () => { if (!id) id = requestAnimationFrame(step); };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on) ask(); }).observe(element);
  still.addEventListener("change", ask);
  addEventListener("resize", ask);
}

/* The cat that light draws through water, as in the app. Without WebGL 2 the still picture stays.
   A mouse pulls a wake where it goes, and a tap rings. */
function cat(canvas, area, { pose, awake, opening, first, failed }) {
  return start(canvas, { pose, awake, opening }).then(async (water) => {
    await first;
    water.open(3.8);
    const place = (e) => { const box = canvas.getBoundingClientRect(); return [e.clientX - box.left, e.clientY - box.top]; };
    area.addEventListener("pointerdown", (e) => water.touch(e.pointerId, ...place(e), "down"));
    area.addEventListener("pointermove", (e) => water.touch(e.pointerId, ...place(e), e.pointerType === "mouse" ? "drag" : "move"));
    for (const end of ["pointerup", "pointercancel", "pointerleave"]) area.addEventListener(end, (e) => water.touch(e.pointerId, 0, 0, "up"));
    // A phone that gives its motion without a question also tips the water. This page never asks.
    const sign = /iPhone|iPad/.test(navigator.userAgent) ? 1 : -1;
    addEventListener("devicemotion", ({ accelerationIncludingGravity: g, acceleration: hand }) => {
      if (g?.x == null) return;
      const x = sign * (g.x - 0.5 * (hand?.x ?? 0)) / 9.81, y = sign * (g.y - 0.5 * (hand?.y ?? 0)) / 9.81;
      const turn = (screen.orientation?.angle ?? 0) * Math.PI / 180, s = Math.sin(turn), c = Math.cos(turn);
      water.tilt(x * c + y * s, x * s - y * c);
    });
    return water;
  }).catch((e) => { area.dataset.still = ""; failed?.(); console.warn("The still cat stays:", e.message); });
}
{
  const hero = $(".hero"), frame = $(".frame"), words = $(".words"), ease = (v) => v * v * (3 - 2 * v);
  let shown = -1;
  /* "Run free." stands in the dark while the page loads. The light that opens from the eye takes
     the letters away. One more drop rings through the water, and then the page arrives. Whoever
     scrolls, taps or presses a key does not wait. */
  const root = document.documentElement, free = $(".free");
  let water = null, rang = false;
  const arrive = () => { if (root.classList.contains("run")) root.classList.replace("run", "ran"); };
  for (const n of ["scroll", "pointerdown", "keydown", "focusin"]) addEventListener(n, arrive, { once: true, passive: true });
  const drawn = cat($("canvas", frame), frame, { first: root.classList.contains("run") && Promise.allSettled(free.getAnimations().map((a) => a.finished)), failed: arrive, opening(x, y, reach, part) {
    if (!root.classList.contains("run")) return;
    free.style.setProperty("--light", `${x}px ${y}px`);
    free.style.setProperty("--reach", reach + "px");
    if (part > 0.5 && !rang && water) {
      rang = true;
      water.touch("drop", x - frame.clientWidth * 0.12, y + frame.clientHeight * 0.14, "down");
      water.touch("drop", 0, 0, "up");
    }
    if (part > 0.86) arrive();
  }, pose(w, h) {
    const wide = w > 820, tilt = wide ? 0.16 : 0.244;
    const scale = wide ? Math.min(h * 0.00112, w * 0.00076) : Math.min(w * 0.00143, h * 0.0008);
    const nose = wide ? [w * 0.47, h * 0.7] : [w * 0.026, 84 + 598 * scale];
    // Down the page is into the eye: it moves to the middle and grows until its dark fills the screen.
    const p = still.matches ? 0 : clamp(-hero.getBoundingClientRect().top / Math.max(1, hero.offsetHeight - h), 0, 1);
    const near = Math.exp(ease(p) * 2.1), s = Math.sin(tilt), c = Math.cos(tilt), ex = (282 * c - 174 * s) * scale, ey = (-282 * s - 174 * c) * scale;
    const from = [nose[0] + ex, nose[1] + ey], go = ease(clamp(p * 1.3, 0, 1)), at = [from[0] + (w / 2 - from[0]) * go, from[1] + (h / 2 - from[1]) * go];
    if (p !== shown) words.style.setProperty("--words", clamp(1 - p * 3.2, 0, 1)), shown = p;
    return { nose: [at[0] - ex * near, at[1] - ey * near], scale: scale * near, tilt, dark: ease(clamp((p - 0.26) / 0.38, 0, 1)),
      fade: wide ? [h * 2, h * 2 + 1] : [words.offsetTop - 70 + p * h * 2, words.offsetTop + 30 + p * h * 2] };
  } });
  drawn.then((w) => { water = w; });

  // The last cat is asleep, and wakes when the pointer or the keyboard comes to the download.
  const get = $(".get"), pane = $(".pane");
  let near = false;
  const button = $(".get .act");
  for (const n of ["pointerenter", "focus"]) button.addEventListener(n, () => { near = true; });
  for (const n of ["pointerleave", "blur"]) button.addEventListener(n, () => { near = false; });
  // A finger cannot hover, so there the cat wakes when it is in the middle of the screen.
  const hover = matchMedia("(hover: hover)");
  cat($("canvas", pane), get, {
    awake: () => near || (!hover.matches && Math.abs(pane.getBoundingClientRect().top) < innerHeight * 0.35),
    pose(w, h) {
      const wide = innerWidth > 820, scale = wide ? Math.min(h * 0.00102, w * 0.00064) : w * 0.00125;
      return { nose: wide ? [Math.min(w * 0.44, 760 * scale), h * 0.7] : [w * 0.93, h * 0.72], scale: -scale, tilt: 0.2, fade: wide ? [h * 0.8, h] : [h * 0.74, h] };
    },
  });
}

/* Two sources of refracted light through moving water, responding to scrolling and touch. */
function interfere(canvas, sources) {
  const MAX_RIP = 6;
  const ripData = new Float32Array(MAX_RIP * 4);
  for (let i = 0; i < MAX_RIP; i++) ripData[i * 4 + 2] = -999;
  let ripIdx = 0, lastClock = 0, scrollAt = window.scrollY, scrollVel = 0, scrollPhase = 0;
  const paint = painter(canvas, `
    uniform vec2 size, a, b; uniform float ratio, time, reach, scrollPhase, scrollEnergy;
    uniform vec4 rip[6];
    float waveHeight(vec2 p, float t, float disp) {
      float dr = 1.0 + (disp - 1.0);
      // Domain warp emulates deep overlapping swell bending the rings into liquid caustic filaments.
      vec2 q = p * .0058 + vec2(t * .045, -t * .032 + scrollPhase * .06);
      vec2 warp = vec2(
        sin(q.y * 2.4 + cos(q.x * 1.9 - t * .28)) * 24.0 + cos(p.y * .014 - t * .31) * 10.0,
        cos(q.x * 2.2 - sin(q.y * 2.1 + t * .25)) * 24.0 + sin(p.x * .013 + t * .27) * 10.0
      );
      vec2 wp = p + warp * dr;
      float r = distance(wp, a);
      float s = distance(wp, b);
      float k = .145 * dr;
      float spd = t * 1.55 + scrollPhase * .92;
      float ea = exp(-r / (reach * 1.38));
      float eb = exp(-s / (reach * 1.38));
      // Interference of two wave trains plus slight cross-swell.
      float h = cos(r * k - spd) * ea + cos(s * k - spd * .91) * eb;
      h += .30 * sin((wp.x * .019 + wp.y * .015) * dr + t * .42 + scrollPhase * .55) * max(ea, eb);
      // Live touch, click and phone-tap ripples fold through the exact same water field.
      for (int i = 0; i < 6; i++) {
        vec4 rp = rip[i];
        float age = t - rp.z;
        if (age >= 0.0 && age < 4.5 && rp.w > 0.0) {
          float d = distance(p + warp * .55, rp.xy);
          float front = age * 210.0;
          float env = exp(-abs(d - front) / 86.0) * exp(-age * .65) * rp.w;
          h += 1.65 * cos((d - front) * .155) * env;
        }
      }
      return h * (1.0 + scrollEnergy * .35);
    }
    // Snell-like caustic ray-bunching: inverse Jacobian of the surface slope map draws razor-thin folded filaments.
    float causticChannel(vec2 p, float t, float disp) {
      float e = 4.0;
      float h0 = waveHeight(p, t, disp);
      float hxp = waveHeight(p + vec2(e, 0.0), t, disp);
      float hxm = waveHeight(p - vec2(e, 0.0), t, disp);
      float hyp = waveHeight(p + vec2(0.0, e), t, disp);
      float hym = waveHeight(p - vec2(0.0, e), t, disp);
      float hxy1 = waveHeight(p + vec2(e, e), t, disp);
      float hxy2 = waveHeight(p + vec2(-e, e), t, disp);
      float hxy3 = waveHeight(p + vec2(e, -e), t, disp);
      float hxy4 = waveHeight(p + vec2(-e, -e), t, disp);
      float hxx = (hxp - 2.0 * h0 + hxm) / (e * e);
      float hyy = (hyp - 2.0 * h0 + hym) / (e * e);
      float hxy = (hxy1 - hxy2 - hxy3 + hxy4) / (4.0 * e * e);
      float amp = 62.0;
      float j00 = 1.0 + amp * hxx;
      float j11 = 1.0 + amp * hyy;
      float j01 = amp * hxy;
      float det = abs(j00 * j11 - j01 * j01);
      // Folded caustic line: peaks sharply where det -> 0 (rays cross on the floor).
      float caustic = 1.0 / (0.14 + det * 1.15) - 0.85;
      caustic = pow(clamp(caustic * 0.24, 0.0, 1.0), 1.45);
      // Thin secondary crest filaments for delicate double-refracted shimmer.
      float ring = pow(clamp(0.5 + 0.5 * h0, 0.0, 1.0), 8.0) * 0.42;
      float light = caustic + ring;
      float r = distance(p, a), s = distance(p, b);
      float env = max(exp(-r / (reach * 1.45)), exp(-s / (reach * 1.45)));
      float rBoost = 0.0;
      for (int i = 0; i < 6; i++) {
        vec4 rp = rip[i];
        float age = t - rp.z;
        if (age >= 0.0 && age < 4.5 && rp.w > 0.0) {
          float d = distance(p, rp.xy);
          rBoost = max(rBoost, exp(-abs(d - age * 210.0) / 130.0) * exp(-age * .58) * rp.w);
        }
      }
      return light * clamp(env * 1.12 + rBoost * 1.35, 0.0, 1.8);
    }
    void main() {
      vec2 p = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / ratio;
      // Whisper-subtle RGB dispersion matching cat.js (1.330, 1.333, 1.336) — crisp ivory, never rainbow.
      float cr = causticChannel(p, time, 0.996);
      float cg = causticChannel(p, time, 1.000);
      float cb = causticChannel(p, time, 1.004);
      float edgeY = smoothstep(0.0, 120.0, min(p.y, size.y / ratio - p.y));
      vec3 base = vec3(5.0 / 255.0);
      vec3 ivory = vec3(cr * 1.00, cg * 0.99, cb * 0.97);
      // Warm folded white light with hairline cyan-silver outer rim on sharpest cusps.
      float sep = (cb - cr) * 0.9;
      vec3 col = (ivory + vec3(-sep * .25, sep * .08, sep * .38)) * (.46 + scrollEnergy * .14) * edgeY;
      col = col / (1.0 + col * .85);
      gl_FragColor = vec4(base + max(col, 0.0), 1.0);
    }`);
  const ripple = (clientX, clientY, strength = 1.0) => {
    const box = canvas.getBoundingClientRect();
    const x = clientX - box.left, y = clientY - box.top;
    if (x < -120 || y < -120 || x > box.width + 120 || y > box.height + 120) return;
    ripData[ripIdx * 4 + 0] = x;
    ripData[ripIdx * 4 + 1] = y;
    ripData[ripIdx * 4 + 2] = lastClock;
    ripData[ripIdx * 4 + 3] = strength;
    ripIdx = (ripIdx + 1) % MAX_RIP;
  };
  addEventListener("scroll", () => {
    const y = window.scrollY, dy = y - scrollAt;
    scrollAt = y;
    scrollVel = clamp(scrollVel + Math.abs(dy) * 0.015, 0, 1.5);
    scrollPhase += dy * 0.009;
  }, { passive: true });
  if (paint) play(canvas, (t) => {
    lastClock = t;
    scrollVel *= 0.92;
    const [a, b] = sources();
    paint.set("a", ...a); paint.set("b", ...b);
    paint.set("time", t);
    paint.set("reach", Math.max(250, canvas.clientWidth * 0.34));
    paint.set("scrollPhase", scrollPhase);
    paint.set("scrollEnergy", scrollVel);
    paint.list("rip", ripData);
    paint.draw();
  });
  return { ripple };
}

/* One Mac, drawn twice: on the desk, and close up on the phone. */
const SIZE = { w: 1728, h: 1135 };
const home = () => ({
  x: 1010, y: 470, locked: false, fit: false,
  wins: {
    notes: { x: 90, y: 90, w: 620, h: 400, scroll: 0 },
    guide: { x: 610, y: 150, w: 980, h: 760, scroll: 0 },
    call: { x: 560, y: 220, w: 640, h: 560, scroll: 0, gone: true },
  },
  order: ["notes", "call", "guide"],
});
let mac = home();

const animals = [
  ["Kudu", "The greater kudu stands so still that its stripes pass for light between branches. A bull’s horns take six years to finish their second turn."],
  ["Impala", "An impala can clear ten metres in one leap and land already turning. When the herd scatters, each animal picks its own way."],
  ["Zebra", "No two zebras wear the same stripes. A foal learns its mother’s pattern in its first days."],
  ["Gemsbok", "The gemsbok lives where water does not. It finds its drink in roots and wild melons."],
  ["Eland", "The largest of the antelopes is also one of the best jumpers. An eland clicks as it walks, a sound that carries far across the plain."],
  ["Springbok", "When a springbok is alarmed it bounces, back arched and legs stiff, as high as two metres."],
];
const world = `<div class="wall"></div>
<div class="menu"><b></b><span>File</span><span>Edit</span><span>View</span><span>Window</span><span>Help</span><span>Mon 28 Dec&ensp;9:41</span></div>
<div class="win notes" data-win="notes"><header>Notes</header><div class="page"><h4>Trip to Lisbon</h4><p><i class="done"></i>Flights on the 14th<br><i class="done"></i>Hotel near Alfama<br><i></i>Tram 28 before nine<br><i></i>Book the Belém tour</p></div></div>
<div class="win call" data-win="call"><header>Sound check</header><div class="page"><div class="level">${"<i></i>".repeat(13)}</div><b>Mirrawr Microphone</b></div></div>
<div class="win guide" data-win="guide"><header>Life on the plains</header><div class="page"><div class="band"></div><h4>Life on the plains</h4>${animals.map(([n, t]) => `<h5>${n}</h5><p>${t}</p>`).join("")}</div></div>
<div class="dock"></div>
<div class="lock"><small>Mon 28 Dec&ensp;9:41</small><svg width="96" height="96" viewBox="0 0 24 24"><path d="M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22Zm0 5a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm0 15a9 9 0 0 1-6.600-2.900c1-2 3.700-3.100 6.600-3.100s5.600 1.100 6.600 3.100A9 9 0 0 1 12 21Z"/></svg><b>Robin</b><span>Enter Password</span></div>
<div class="point"><div class="ring"></div><svg width="44" height="60" viewBox="0 0 22 30"><path d="M1 1v22l5-5 4 9 4-2-4-8h8z"/></svg></div>`;
const names = { notes: "Notes", guide: "Savanna", call: "Recorder" };
const views = ["mac", "phone"].map((id) => {
  const desk = $("#" + id), el = document.createElement("div");
  el.className = "world";
  el.setAttribute("aria-hidden", "true");
  el.innerHTML = world;
  desk.append(el);
  return { id, desk, el, scale: 1, x: 0, y: 0, zoom: 1, follow: true };
});
const [deskView, phoneView] = views;
const stage = $(".stage"), phone = $(".phone"), heard = $("#heard");
let solid = null; // The two as solid things, once devices.js has drawn them.

const within = (at, room, size) => (room >= size ? (size - room) / 2 : clamp(at, 0, size - room));
function frame(view, ease) {
  const w = view.desk.clientWidth, h = view.desk.clientHeight;
  let scale, x, y;
  if (view.id === "mac") [scale, x, y] = [w / SIZE.w, 0, 0];
  else if (mac.fit) {
    const g = mac.wins.guide;
    [scale, x, y] = [w / g.w, g.x, g.y];
  } else {
    scale = (h / SIZE.h) * view.zoom;
    const wide = w / scale, tall = h / scale;
    x = view.aim ?? mac.x - wide / 2;
    y = view.rise ?? 0;
    // Keys and commands keep the pointer in the picture. A finger leaves the picture where it is.
    if (view.follow) {
      x = clamp(x, mac.x - wide * 0.82, mac.x - wide * 0.18);
      y = clamp(y, mac.y - tall * 0.82, mac.y - tall * 0.18);
    }
    if (!view.loose) [x, y] = [within(x, wide, SIZE.w), within(y, tall, SIZE.h)];
    [view.aim, view.rise] = [x, y];
  }
  const k = ease && !still.matches ? 0.18 : 1;
  view.scale += (scale - view.scale) * k;
  view.x += (x - view.x) * k;
  view.y += (y - view.y) * k;
  view.el.style.transform = `scale(${view.scale}) translate(${-view.x}px, ${-view.y}px)`;
  return Math.abs(scale - view.scale) * 1000 + Math.abs(x - view.x) + Math.abs(y - view.y) > 0.5;
}
let busy = false;
function draw() {
  for (const view of views) {
    for (const [name, win] of Object.entries(mac.wins)) {
      const el = (view[name] ??= $(`[data-win=${name}]`, view.el));
      el.style.cssText = `transform:translate(${win.x}px,${win.y}px);width:${win.w}px;height:${win.h}px;z-index:${mac.order.indexOf(name) + 1}`;
      el.classList.toggle("gone", !!win.gone);
      el.classList.toggle("front", mac.order.at(-1) === name);
      (view[name + "Page"] ??= $(".page", el)).style.transform = `translateY(${-win.scroll}px)`;
    }
    (view.app ??= $(".menu b", view.el)).textContent = names[mac.order.at(-1)];
    (view.point ??= $(".point", view.el)).style.cssText = `transform:translate(${mac.x}px,${mac.y}px);z-index:9`;
    (view.lock ??= $(".lock", view.el)).style.zIndex = 8;
    for (const s of [".menu", ".dock"]) $(s, view.el).style.zIndex = 7;
    view.el.classList.toggle("open", !mac.locked);
  }
  phone.classList.toggle("shut", mac.locked);
  solid?.dark(mac.locked);
  phone.classList.toggle("fitted", mac.fit); // One window takes no commands, so the app hides the button.
  $("#source").textContent = mac.fit ? "Savanna" : "Built-in Display";
  if (!busy) { busy = true; requestAnimationFrame(settle); }
}
function settle() {
  busy = false;
  const more = views.map((v) => frame(v, true)).some(Boolean);
  if (more) { busy = true; requestAnimationFrame(settle); }
}
function glide(set, ms = 420) {
  const from = {}, items = Object.entries(set);
  for (const [k, [object, key]] of items) from[k] = object[key];
  if (still.matches) ms = 1;
  const t0 = performance.now();
  return new Promise((done) => {
    const tick = (t) => {
      const p = clamp((t - t0) / ms, 0, 1), e = 1 - (1 - p) ** 3;
      for (const [k, [object, key, to]] of items) object[key] = from[k] + (to - from[k]) * e;
      draw();
      p < 1 ? requestAnimationFrame(tick) : done();
    };
    requestAnimationFrame(tick);
  });
}
const raise = (name) => { mac.wins[name].gone = false; mac.order = [...mac.order.filter((n) => n !== name), name]; };
let stageRipple = () => {};
const ring = () => { for (const v of views) { const r = $(".ring", v.el); r.classList.remove("on"); void r.offsetWidth; r.classList.add("on"); } const b = phone.getBoundingClientRect(); stageRipple(b.left + b.width / 2, b.top + b.height * 0.44, 1.15); };
const lowest = (name) => Math.max(0, deskView[name + "Page"].offsetHeight + 56 - mac.wins[name].h);
const scroll = (name, by) => { const w = mac.wins[name]; w.scroll = clamp(w.scroll + by, 0, lowest(name)); };

/* A finger on the phone does what it does in the app, where Pointing is Automatic:
   a tap clicks, a slide up or down scrolls, a slide sideways looks along the picture,
   and a hold drags. Two fingers move and enlarge the picture. */
{
  const pad = $(".picture"), slop = 7, edge = 34;
  const fingers = new Map();
  let phase = "", name, timer = 0, run = 0, trail = [], last;
  const box = () => phoneView.desk.getBoundingClientRect();
  // The solid phone stands at an angle, so its own camera says where on the glass a finger is.
  const glass = (q) => { const p = solid?.local(phone, q.x, q.y); return p ? { x: p.x - pad.offsetLeft, y: p.y - pad.offsetTop } : { x: q.x - box().left, y: q.y - box().top }; };
  const spot = (q) => { const p = glass(q); return { x: p.x / phoneView.scale + phoneView.x, y: p.y / phoneView.scale + phoneView.y }; };
  const hit = (p) => mac.order.findLast((n) => { const w = mac.wins[n]; return !w.gone && p.x > w.x && p.x < w.x + w.w && p.y > w.y && p.y < w.y + w.h; });
  const middle = () => { const all = [...fingers.values()]; return { x: all.reduce((s, f) => s + f.x, 0) / all.length, y: all.reduce((s, f) => s + f.y, 0) / all.length }; };
  const span = () => { const [a, b] = fingers.values(); return Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)); };
  const room = () => [phoneView.desk.clientWidth / phoneView.scale, phoneView.desk.clientHeight / phoneView.scale];

  // Past its edge the picture gives a little, and it returns when the finger lifts.
  const give = (at, by, wide, size) => { const next = at + by, rest = within(next, wide, size); return (next - rest) * by > 0 ? at + by * 0.35 : next; };
  function pan(dx, dy) {
    if (mac.fit) return;
    const v = phoneView, [wide, tall] = room();
    v.loose = true;
    v.x = v.aim = give(v.x, -dx / v.scale, wide, SIZE.w);
    v.y = v.rise = give(v.y, -dy / v.scale, tall, SIZE.h);
  }
  function enlarge(by, at) {
    if (mac.fit) return;
    const v = phoneView, held = spot(at), p = glass(at), full = v.desk.clientHeight / SIZE.h;
    v.zoom = clamp(v.zoom * by, v.desk.clientWidth / SIZE.w / full, 4);
    v.scale = full * v.zoom;
    v.x = v.aim = held.x - p.x / v.scale;
    v.y = v.rise = held.y - p.y / v.scale;
  }
  const land = () => { phoneView.loose = false; draw(); };
  function coast(move, vx, vy) {
    if (still.matches) return land();
    let t0 = performance.now();
    const step = (t) => {
      const dt = Math.min(50, t - t0) / 1000, keep = Math.exp(-dt / 0.25);
      [t0, vx, vy] = [t, vx * keep, vy * keep];
      if (Math.hypot(vx, vy) < 24) return land();
      move(vx * dt, vy * dt);
      draw();
      run = requestAnimationFrame(step);
    };
    run = requestAnimationFrame(step);
  }
  const roll = (dx, dy) => { if (name) scroll(name, -dy / phoneView.scale); };

  // Holding places the pointer. Moving after that drags, and near the side the picture follows.
  function hold() {
    if (phase !== "press") return;
    phase = "held";
    Object.assign(mac, spot(last));
    ring();
    draw();
  }
  function drag(p) {
    const w = mac.wins[name], dx = p.x - mac.x, dy = p.y - mac.y;
    if (w) {
      w.x = clamp(w.x + dx, 60 - w.w, SIZE.w - 90);
      w.y = clamp(w.y + dy, 42, SIZE.h - 120);
    }
    Object.assign(mac, { x: clamp(p.x, 0, SIZE.w - 20), y: clamp(p.y, 0, SIZE.h - 20) });
    draw();
  }
  function creep() {
    if (phase !== "drag") return;
    const b = box(), left = b.left + edge - last.x, right = last.x - (b.right - edge), v = phoneView, [wide] = room();
    const by = left > 0 ? -left : right > 0 ? right : 0;
    if (by && !mac.fit) {
      v.x = v.aim = within(v.x + (clamp(by, -edge, edge) * 0.25) / v.scale, wide, SIZE.w);
      drag(spot(last));
    }
    run = requestAnimationFrame(creep);
  }

  pad.addEventListener("pointerdown", (e) => {
    if (mac.locked || (e.pointerType === "mouse" && e.button)) return;
    pad.setPointerCapture(e.pointerId);
    cancelAnimationFrame(run);
    clearTimeout(timer);
    fingers.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY });
    phoneView.follow = false;
    stage.classList.add("used");
    stage.classList.remove("cueing");
    stageRipple(e.clientX, e.clientY, 1.25);
    last = middle();
    trail = [];
    phase = fingers.size === 1 ? "press" : fingers.size === 2 && phase !== "drag" ? "pair" : "spent";
    if (phase === "press") timer = setTimeout(hold, 300);
  });
  pad.addEventListener("pointermove", (e) => {
    const f = fingers.get(e.pointerId);
    if (!f) return;
    const apart = fingers.size === 2 && span();
    Object.assign(f, { x: e.clientX, y: e.clientY });
    const now = middle(), far = Math.hypot(f.x - f.x0, f.y - f.y0);
    let dx = now.x - last.x, dy = now.y - last.y;
    if (phase === "press" && far >= slop) {
      clearTimeout(timer);
      [dx, dy] = [f.x - f.x0, f.y - f.y0];
      const from = spot({ x: f.x0, y: f.y0 }), wider = !mac.fit && room()[0] < SIZE.w - 1;
      if (Math.abs(dx) > Math.abs(dy) * 1.2 && wider) phase = "pan";
      else { phase = "scroll"; name = hit(from); Object.assign(mac, from); }
    } else if (phase === "press") return;
    if (phase === "held" && far >= 6) {
      phase = "drag";
      name = hit(mac);
      if (name) raise(name);
      if (name && (mac.fit || mac.y > mac.wins[name].y + 60)) name = undefined; // Only the title moves a window.
      run = requestAnimationFrame(creep);
    }
    last = now;
    trail = [...trail.filter((s) => e.timeStamp - s.t < 80), { t: e.timeStamp, ...now }];
    if (phase === "pan") pan(dx, 0);
    if (phase === "scroll") { roll(dx, dy); if (Math.hypot(dx, dy) > 2 && Math.random() < .28) stageRipple(e.clientX, e.clientY, .55); }
    if (phase === "drag") return drag(spot(now));
    if (phase === "pair") { enlarge(span() / apart, now); pan(dx, dy); }
    draw();
  });
  const end = (e) => {
    if (!fingers.delete(e.pointerId)) return;
    clearTimeout(timer);
    cancelAnimationFrame(run);
    const was = phase, first = trail[0], s = first && Math.max(0.016, (e.timeStamp - first.t) / 1000);
    phase = fingers.size ? "spent" : "";
    if (e.type === "pointercancel" || !["press", "pan", "scroll"].includes(was)) return land();
    if (was === "press") {
      Object.assign(mac, spot(last));
      name = hit(mac);
      if (name) raise(name);
      ring();
      return land();
    }
    const quick = first && e.timeStamp - trail.at(-1).t < 60;
    const vx = quick ? (last.x - first.x) / s : 0, vy = quick ? (last.y - first.y) / s : 0;
    was === "pan" ? coast((x) => pan(x, 0), vx, 0) : coast(roll, 0, vy);
  };
  pad.addEventListener("pointerup", end);
  pad.addEventListener("pointercancel", end);

  // The arrow keys are the finger for someone without a pointer.
  const ways = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
  pad.addEventListener("keydown", (e) => {
    if (mac.locked || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === "Enter" || e.key === " ") {
      const name = hit(mac);
      if (name) raise(name);
      ring();
    } else if (ways[e.key]) {
      const far = e.shiftKey ? 90 : 30, [x, y] = ways[e.key];
      mac.x = clamp(mac.x + x * far, 0, SIZE.w - 20);
      mac.y = clamp(mac.y + y * far, 0, SIZE.h - 20);
    } else return;
    e.preventDefault();
    phoneView.follow = true;
    stage.classList.add("used");
    draw();
  });
}

let talk = 0;
function tell(text, ms = 1500) {
  clearTimeout(talk);
  heard.textContent = text;
  phone.classList.add("told");
  talk = setTimeout(() => phone.classList.remove("told"), ms);
}
const commands = {
  "Scroll down": () => glideScroll(360),
  "A little more": () => glideScroll(180),
  "No, the other way": () => glideScroll(-360),
  "Open Notes": () => { raise("notes"); return glide({ x: [mac, "x", 330], y: [mac, "y", 400] }).then(() => { phoneView.aim = 62; draw(); }); },
  "Hide others": () => { const top = mac.order.at(-1); for (const n in mac.wins) if (n !== top) mac.wins[n].gone = true; draw(); },
  "Show all": () => { mac.wins.notes.gone = mac.wins.guide.gone = false; draw(); },
};
function glideScroll(by) {
  if (mac.order.at(-1) !== "guide") raise("guide");
  const g = mac.wins.guide;
  return glide({ s: [g, "scroll", clamp(g.scroll + by, 0, lowest("guide"))], x: [mac, "x", clamp(mac.x, g.x + 200, g.x + 500)] }, 600);
}
$("#say .chips").addEventListener("click", (e) => say(e.target.closest("button")));
function say(button) {
  if (!button || phone.classList.contains("talking")) return;
  button.classList.add("said");
  clearTimeout(talk);
  heard.textContent = "“" + button.textContent + "”";
  phone.classList.add("talking");
  const asked = scene;
  setTimeout(() => {
    button.classList.remove("said");
    if (scene !== asked) return;
    phone.classList.remove("talking");
    Object.assign(phoneView, { follow: true, zoom: 1 });
    commands[button.textContent]();
    tell("Done");
  }, still.matches ? 300 : 850);
}

const refit = $("#refit");
function fit(on) {
  refit.setAttribute("aria-pressed", on);
  refit.textContent = on ? "Back to its own shape" : "Fit to iPhone";
  zoomLabel(false);
  const g = mac.wins.guide;
  raise("guide");
  mac.fit = on;
  const pic = phoneView.desk;
  const next = on ? { x: 640, y: 50, w: Math.round((920 * pic.clientWidth) / pic.clientHeight), h: 920 } : { x: 610, y: 150, w: 980, h: 760 };
  Object.assign(g, next, { scroll: 0 });
  Object.assign(mac, { x: next.x + next.w * 0.7, y: 500 });
  Object.assign(phoneView, { zoom: 1, aim: 575, rise: 0, follow: true });
  draw();
}
refit.addEventListener("click", () => fit(!mac.fit));

const live = $("#live");
let beat = 0;
function air(on) {
  if (on === !!beat) return;
  if (live) {
    live.setAttribute("aria-pressed", on);
    live.classList.toggle("down", on);
    live.textContent = on ? "Live" : "Hold to talk";
  }
  phone.classList.toggle("on-air", on);
  if (on) heard.textContent = "Live";
  clearInterval(beat);
  beat = 0;
  const bars = views.map((v) => [...v.el.querySelectorAll(".level i")]);
  const paint = (f) => bars.forEach((set) => set.forEach((b, i) => b.style.setProperty("--v", f(i))));
  if (!on) return paint(() => 0);
  let t = 0;
  beat = setInterval(() => { t++; const v = Array.from({ length: 13 }, (_, i) => Math.abs(Math.sin(t * 0.7 + i * 1.3) * Math.sin(t * 0.23 + i * 0.4)) * (1 - Math.abs(i - 6) / 9)); paint((i) => v[i].toFixed(2)); }, 70);
}
if (live) {
  live.addEventListener("pointerdown", (e) => { live.setPointerCapture(e.pointerId); air(true); });
  for (const n of ["pointerup", "pointercancel", "blur"]) live.addEventListener(n, () => air(false));
  live.addEventListener("keydown", (e) => { if ((e.key === " " || e.key === "Enter") && !e.repeat) { e.preventDefault(); air(true); } });
  live.addEventListener("keyup", () => air(false));
  live.addEventListener("contextmenu", (e) => e.preventDefault());
}

const relock = $("#relock"), label = $("#unlock span");
let looking = 0;
function lock(on) {
  clearTimeout(looking);
  mac.locked = on;
  label.textContent = "Unlock Mac";
  relock.textContent = on ? "Unlock Mac" : "Lock it again";
  draw();
}
function look() {
  if (!mac.locked) return lock(true);
  label.textContent = "Checking Face ID…";
  clearTimeout(looking);
  looking = setTimeout(lock, still.matches ? 200 : 900, false);
}
relock.addEventListener("click", look);
$("#unlock").addEventListener("click", look);

/* Each chapter sets the Mac up for itself. */
let scene = "";
function show(next) {
  if (next === scene) return;
  scene = next;
  air(false);
  clearTimeout(looking);
  phone.classList.remove("told", "talking");
  stage.className = "stage on-" + next + (stage.classList.contains("used") ? " used" : "");
  mac = home();
  Object.assign(phoneView, { follow: true, zoom: 1, rise: 0, loose: false });
  phoneView.aim = phoneView.begin = 575; // The left edge of the page, so its lines can be read.
  if (next === "scroll") { raise("guide"); phoneView.zoom = 1.18; phoneView.aim = 610; phoneView.rise = 150; setTimeout(() => scene === "scroll" && glideScroll(260), 380); }
  if (next === "pinch") { raise("guide"); setTimeout(() => scene === "pinch" && setZoom(true), 380); }
  if (next === "fit") return setTimeout(() => scene === "fit" && fit(true), 350), draw();
  if (next === "mic") { raise("call"); Object.assign(mac, { x: 880, y: 690 }); phoneView.aim = undefined; }
  if (next === "unlock") { Object.assign(mac, { x: 864, y: 640 }); phoneView.aim = undefined; }
  phoneView.begin = phoneView.aim;
  lock(next === "unlock");
  // The first command runs by itself, so that both screens show what a voice does.
  if (next === "say") setTimeout(() => scene === "say" && say($("#say .chips button")), 700);
}
const chapters = document.querySelectorAll("[data-scene]");
const watch = new IntersectionObserver((list) => { for (const e of list) if (e.isIntersecting) show(e.target.dataset.scene); }, { rootMargin: innerWidth > 820 ? "-50% 0px -49% 0px" : "-62% 0px -37% 0px" });
chapters.forEach((c) => watch.observe(c));
show("touch");
views.forEach((v) => frame(v, false));
/* A new size, also when Safari's bar goes away, begins the chapter's view again. */
const anew = () => { Object.assign(phoneView, { aim: phoneView.begin, follow: true, zoom: 1 }); views.forEach((v) => frame(v, false)); };
addEventListener("resize", anew);

/* The two become solid when the demonstration is near. Without WebGL 2 the flat ones stay. */
{
  const near = new IntersectionObserver(([e]) => {
    if (!e.isIntersecting) return;
    near.disconnect();
    import("./devices.js").then(({ start }) => {
      solid = start(stage, { mac: deskView.desk, phone, ready: anew });
    }).catch((e) => console.warn("The flat devices stay:", e.message));
  }, { rootMargin: "120% 0px" });
  near.observe(stage.parentElement);
}

/* The phone and the Mac's pointer are the two sources behind the demo. */
{
  const canvas = $(".stage canvas");
  const st = interfere(canvas, () => {
    const box = canvas.getBoundingClientRect(), p = phone.getBoundingClientRect(), d = deskView.desk.getBoundingClientRect();
    return [
      [p.left + p.width / 2 - box.left, p.top + p.height / 2 - box.top],
      [d.left + mac.x * deskView.scale - box.left, d.top + mac.y * deskView.scale - box.top],
    ];
  });
  stageRipple = st.ripple;
  stage.parentElement.addEventListener("pointerdown", (e) => st.ripple(e.clientX, e.clientY, .95), { passive: true });
  let lastMoveRip = 0;
  stage.parentElement.addEventListener("pointermove", (e) => {
    const now = performance.now();
    if (now - lastMoveRip > 110) { lastMoveRip = now; st.ripple(e.clientX, e.clientY, .38); }
  }, { passive: true });

  const between = $(".between canvas");
  const bt = interfere(between, () => [[between.clientWidth * 0.2, between.clientHeight / 2], [between.clientWidth * 0.8, between.clientHeight / 2]]);
  const dash = $(".dash");
  dash.addEventListener("pointerdown", (e) => bt.ripple(e.clientX, e.clientY, 1.15), { passive: true });
  let lastBtRip = 0;
  dash.addEventListener("pointermove", (e) => {
    const now = performance.now();
    if (now - lastBtRip > 110) { lastBtRip = now; bt.ripple(e.clientX, e.clientY, .42); }
  }, { passive: true });

  // Play the single caustic finger gesture once after the touch section settles.
  let cued = false, cueTimer = 0, cueRipTimer = 0;
  const touchSec = $("#touch");
  const tryCue = () => {
    if (cued || still.matches || scene !== "touch" || mac.locked || stage.classList.contains("used")) return;
    const tr = touchSec.getBoundingClientRect();
    if (tr.top > innerHeight * 0.45 || tr.bottom < innerHeight * 0.45) return;
    const pr = phone.getBoundingClientRect();
    if (pr.height < 40) return;
    cued = true;
    stage.classList.add("cueing");
    cueRipTimer = setTimeout(() => {
      if (!stage.classList.contains("used")) {
        const b = phone.getBoundingClientRect();
        st.ripple(b.left + b.width * 0.5, b.top + b.height * 0.56, 1.15);
      }
    }, 340);
    setTimeout(() => stage.classList.remove("cueing"), 2700);
  };
  const scheduleCue = () => {
    if (cued) return;
    clearTimeout(cueTimer);
    cueTimer = setTimeout(tryCue, 550);
  };
  addEventListener("scroll", scheduleCue, { passive: true });
  addEventListener("resize", scheduleCue, { passive: true });
  scheduleCue();
}

/* The Android devices wait on Home until they are on screen. */
{
  const coats = $(".coats"), seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); coats.classList.add("seen"); } }, { threshold: 0.5 });
  seen.observe(coats);
}

/* The Duo opens by itself the first time it is seen, and then by the button. */
{
  const duo = $("#duo"), table = duo.parentElement, button = $("#unfold");
  let turn = null;
  const is = () => duo.classList.contains("open");
  const open = (on) => { duo.classList.toggle("open", on); turn?.(on); button.setAttribute("aria-pressed", on); button.textContent = on ? "Fold it" : "Open it"; };
  button.addEventListener("click", () => open(!is()));
  const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting) { seen.disconnect(); setTimeout(open, 700, true); } }, { threshold: 0.7 });
  seen.observe(table);
  const near = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting) return;
    near.disconnect();
    try {
      const was = is(), move = await (await import("./duo.js")).start(table, { inner: $(".still img", duo), outer: $(".cover img", duo), open: was });
      turn = move;
      if (is() !== was) turn(is());
    } catch (why) { console.warn("The Duo stays flat.", why); }
  }, { rootMargin: "120%" });
  near.observe(table);
}

/* One password opens the TestFlight link and the Android app. Neither is on this site in the open. */
{
  const gate = $("#tf-gate"), input = $("#tf-pass"), err = $("#tf-err"), go = $("#tf-go"), cancel = $("#tf-cancel");
  const bytes = (b64) => Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
  const unlock = async (box, pass) => {
    const base = await crypto.subtle.importKey("raw", new TextEncoder().encode(pass), "PBKDF2", false, ["deriveKey"]);
    const key = await crypto.subtle.deriveKey({ name: "PBKDF2", salt: bytes(box.s), iterations: 150000, hash: "SHA-256" },
      base, { name: "AES-GCM", length: 256 }, false, ["decrypt"]);
    return new TextDecoder().decode(await crypto.subtle.decrypt({ name: "AES-GCM", iv: bytes(box.i) }, key, bytes(box.d)));
  };
  const get = async (path) => {
    const answer = await fetch(path);
    if (!answer.ok) throw new Error(`${path}: ${answer.status}`);
    return answer;
  };
  const doors = {
    ios: {
      about: "It opens the iPhone and iPad app in TestFlight.", go: "Open TestFlight",
      box: async () => ({ s: "wMpXB3IOHFTl7RFMrVajEg==", i: "5/phi33qen92xdj1", d: "XmvjCEqrclgXlhKxD8qCmTsL/w9ihiN5D7WHjtCHP/KDF9m2PDLfLIl68YFXIieAZWR5ufdcc4+jgQ==" }),
      async open(link) { location.href = link; },
    },
    android: {
      about: "It downloads the Android app, about 35 MB. Open the file, and allow your browser to install it if Android asks.", go: "Download",
      box: async () => (await get("android.json")).json(),
      // The file is encrypted with its own key, and the password opens that key.
      async open(secret, { file, name }, wanted) {
        const sealed = await (await get(file)).arrayBuffer();
        const key = await crypto.subtle.importKey("raw", bytes(secret), "AES-GCM", false, ["decrypt"]);
        const app = await crypto.subtle.decrypt({ name: "AES-GCM", iv: new Uint8Array(sealed, 0, 12) }, key, new Uint8Array(sealed, 12));
        if (!wanted()) return;
        const link = document.createElement("a");
        link.href = URL.createObjectURL(new Blob([app], { type: "application/vnd.android.package-archive" }));
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 60000);
      },
    },
  };
  let door, turn = 0;
  const say = (words) => { err.textContent = words; err.hidden = false; };
  for (const button of document.querySelectorAll("[data-gate]")) button.addEventListener("click", () => {
    door = doors[button.dataset.gate]; turn++;
    $("#tf-about").textContent = door.about; go.textContent = door.go; go.disabled = false;
    input.value = ""; err.hidden = true; gate.showModal(); input.focus();
  });
  cancel.addEventListener("click", () => gate.close());
  gate.addEventListener("click", (e) => { if (e.target === gate) gate.close(); });
  // Closed is stopped: a download that is still on its way opens nothing. The event comes late, so the box can be open again.
  gate.addEventListener("close", () => { if (!gate.open) { turn++; input.value = ""; } });
  $("#tf-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const mine = turn, here = door;
    err.hidden = true; go.disabled = true;
    try {
      const box = await here.box();
      let secret;
      try { secret = await unlock(box, input.value); } catch { if (mine === turn) { say("Wrong password."); input.select(); } return; }
      if (mine !== turn) return;
      go.textContent = "One moment…";
      await here.open(secret, box, () => mine === turn);
      if (mine === turn) gate.close();
    } catch (fault) {
      console.warn(fault);
      if (mine === turn) say("That did not work. Check your connection and try again.");
    } finally {
      if (mine === turn) { go.disabled = false; go.textContent = here.go; }
    }
  });
}


/* Pinch-scene zoom toggle (also mirrors live two-finger zoom). */
const zoomBtn = $("#zoom-toggle");
function zoomLabel(on) {
  zoomBtn.setAttribute("aria-pressed", on);
  zoomBtn.textContent = on ? "Show it all" : "Zoom in";
}
function setZoom(on) {
  if (mac.fit) fit(false);
  zoomLabel(on);
  const g = mac.wins.guide;
  raise("guide");
  Object.assign(phoneView, on ? { zoom: 1.95, aim: g.x + 220, rise: g.y + 120, follow: false } : { zoom: 1, aim: 575, rise: 0, follow: true });
  Object.assign(mac, { x: g.x + 480, y: g.y + 290 });
  draw();
}
zoomBtn.addEventListener("click", () => setZoom(zoomBtn.getAttribute("aria-pressed") !== "true"));

/* Interactive Apple Pencil hover showcase (iPad & iPhone Duo). */
{
  const pStage = $("#pencil-stage"), glass = $("#pencil-glass"), target = $("#p-target"), cRing = $("#p-click-ring");
  if (pStage && glass) {
    let manual = false, pDemoDone = false, cx = 58, cy = 44;
    const moveTo = (nx, ny) => {
      cx = clamp(nx, 6, 94); cy = clamp(ny, 8, 92);
      glass.style.setProperty("--px", cx + "%");
      glass.style.setProperty("--py", cy + "%");
      if (target) {
        const gr = glass.getBoundingClientRect(), tr = target.getBoundingClientRect();
        const x = gr.left + gr.width * (cx / 100), y = gr.top + gr.height * (cy / 100);
        target.classList.toggle("hovering", x >= tr.left && x <= tr.right && y >= tr.top && y <= tr.bottom);
      }
    };
    const clickPulse = () => {
      glass.classList.add("pressed");
      if (cRing) { cRing.classList.remove("on"); void cRing.offsetWidth; cRing.classList.add("on"); }
      if (target?.classList.contains("hovering")) { target.classList.add("clicked"); setTimeout(() => target.classList.remove("clicked"), 220); }
      setTimeout(() => glass.classList.remove("pressed"), 190);
    };
    glass.addEventListener("pointermove", (e) => {
      manual = true;
      const r = glass.getBoundingClientRect();
      moveTo(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
    });
    glass.addEventListener("pointerdown", (e) => {
      manual = true;
      const r = glass.getBoundingClientRect();
      moveTo(((e.clientX - r.left) / r.width) * 100, ((e.clientY - r.top) / r.height) * 100);
      clickPulse();
    });
    // The arrow keys are the Pencil for someone without a pointer.
    const ways = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    glass.addEventListener("keydown", (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "Enter" || e.key === " ") clickPulse();
      else if (ways[e.key]) { const far = e.shiftKey ? 12 : 4; moveTo(cx + ways[e.key][0] * far, cy + ways[e.key][1] * far); }
      else return;
      manual = true;
      e.preventDefault();
    });
    // Play one effortless hover -> click demo once when #pencil settles in view.
    const runOnce = () => {
      if (pDemoDone || manual || still.matches) return;
      pDemoDone = true;
      // It ends on the button, wherever this screen's width puts it.
      const g = glass.getBoundingClientRect(), b = target.getBoundingClientRect();
      const to = [(b.left + b.width / 2 - g.left) / g.width * 100, (b.top + b.height / 2 - g.top) / g.height * 100];
      const t0 = performance.now();
      const step = (t) => {
        if (manual) return;
        const p = clamp((t - t0) / 2400, 0, 1);
        const ease = p < .5 ? 2 * p * p : 1 - (-2 * p + 2) ** 2 / 2;
        if (p < 0.72) {
          const u = ease / 0.72;
          moveTo(72 + Math.min(1, u) * (to[0] - 72), 30 + Math.min(1, u) * (to[1] - 30));
        } else {
          moveTo(...to);
        }
        if (p >= 0.76 && !runOnce.clicked) { runOnce.clicked = true; clickPulse(); }
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    };
    const obs = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setTimeout(runOnce, 450);
    }, { threshold: 0.45 });
    obs.observe(pStage);
    moveTo(58, 44);
  }
}
