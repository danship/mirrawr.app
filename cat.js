/* The cat is a caustic.

   There is one surface: a sheet of glass whose height build.py solved (lens.png), with the water
   on it. Water is a height field that obeys the wave equation. An even sheet of light rays falls
   straight down. Each ray meets the slope of the whole surface, glass plus water, is refracted
   once by Snell's law, and lands on a floor far below. The light at a place is the area a cell of
   rays had before over the area it has on the floor. Still water leaves the glass alone, and the
   glass was solved (optimal transport, the Monge-Ampere equation) so that its rays draw the
   cheetah. There is no picture of the cat here. Moving water folds the same sheet of light into
   the lines of a real caustic, and the cat comes back as the water calms.

   Each frame:
     1. step    the wave equation, a few fixed steps           sim x sim, float
     2. slope   the gradient of the water                      sim x sim, half float
     3. rays    the mesh of rays, once for each colour, added  canvas, half float
     4. show    tone, fade to the words, dither                canvas

   The cat arrives by one touch. The light opens from it as a ring, and outside the ring no ray
   falls. The splash of the touch runs ahead in long, tall waves. They bend the edge of the light,
   and fold it into caustics as it grows. Behind them the glass bends it into the cat.

   start(canvas, options) gives touch(id, x, y, phase), tilt(ax, ay) and open(seconds).
   Places are in CSS pixels, and tilt is in g along the screen. The numbers are the same as in
   Caustic.swift and Caustic.kt, which draw it in the apps. */

const ART = [1190, 1330], IRIS = [286, 466];
const STEP = 1 / 120;       // seconds of water for each step
const SPEED = 0.34;         // (cells a step) squared: waves cross 70 cells a second
const WATER = 150;          // how far a ray moves on the floor for a water slope of 1, in CSS pixels
const INDEX = [1.330, 1.333, 1.336]; // red, green, blue. The glass was solved for green.
const SAMPLES = 4;          // of each pixel, where the rays are added up
const SWELL = 0.3;          // how strong the swell is: 0 is still water, 0.5 and more breaks the mouth and chin into lines
const DROP = 2.65;          // how deep a tap pushes the water, in cells
const WIDE = 158;           // a touch bends the glass this far around it, in pixels of the picture
const STEEP = -0.03;        // how much steeper a touch makes the glass. Below zero, flatter
const BACK = 0.5;           // the seconds in which the glass springs back
const TILT = 5.2;           // how hard one g of new tilt drives the slosh: a tilt of the hand moves the light about 12 points
const SLOSH_MOST = 0.2;     // the steepest the slosh may be: the light moves 30 points
/* The splash of the touch that opens the light: long, tall waves from uneven places around it. For
   each, its place from the touch, its length, and how far it moves the light, all in ring lengths.
   One alone draws rings. Together they cross, and fold the light into a net. */
const SPLASH = [[0, 0, 2.6, .46], [-.9, .5, 2.1, .33], [.7, 1.1, 1.6, .26], [.5, -1.2, 2.2, .33], [-1.3, -.9, 1.4, .22]];
/* The small ripples that a light wind keeps on the water, too fine for its cells. Each has its
   direction, its length in CSS pixels, and its share. The longer ones carry the shorter. */
const RIPPLES = [[.34, .94, 190, .34], [-.77, .64, 143, .3], [.95, -.31, 109, .22], [.1, -.99, 83, .16], [-.6, -.8, 61, .09]];
const LEAD = 1.1;           // how far the splash runs ahead of the light, in ring lengths: it bends the edge too
const glsl = (v) => Number(v).toFixed(3);
const TWO_PI = Math.PI * 2;

const corner = `#version 300 es
void main() { gl_Position = vec4(gl_VertexID == 1 ? 3. : -1., gl_VertexID == 2 ? 3. : -1., 0., 1.); }`;

/* How deep the glass is pressed now. It springs back: past its rest, where it is flatter than it was
   solved, and then to it. At the end of its way this is 0. */
const spring = `
float swing(vec4 water) { return water.w > 0. ? water.z * exp(-3.5 * (1. - water.w)) : 0.; }
float depthOf(vec4 water) { return swing(water) * cos(7.85398163 * (1. - water.w)); }`;

/* x is the height in cells, y how fast it rises, z how deep the glass was pressed there, and w how
   much of its way back is left. Sources push it: the swell, a finger that moves,
   a tap, and a spot that was tapped again and rings. Near the border the water is thick, so waves
   leave. */
const step = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D state;
uniform vec4 swell[8], drop[4], finger[4], spot[4], press[8];
out vec4 o;${spring}
vec2 cell(ivec2 p, ivec2 most) { return texelFetch(state, clamp(p, ivec2(0), most), 0).xy; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy), most = textureSize(state, 0) - 1;
  vec2 c = cell(p, most);
  vec2 near = cell(p + ivec2(1, 0), most) + cell(p - ivec2(1, 0), most) + cell(p + ivec2(0, 1), most) + cell(p - ivec2(0, 1), most);
  vec2 far = cell(p + ivec2(1, 1), most) + cell(p - ivec2(1, 1), most) + cell(p + ivec2(1, -1), most) + cell(p + ivec2(-1, 1), most);
  vec2 lap = (4. * near + far - 20. * c) / 6.;
  vec2 x = gl_FragCoord.xy;
  float h = c.x, v = c.y + ${SPEED} * lap.x + .035 * lap.y;
  for (int i = 0; i < 8; i++) { vec2 d = x - swell[i].xy; v += swell[i].z * exp(-dot(d, d) * swell[i].w); }
  for (int i = 0; i < 4; i++) {
    // A moving finger is a boat: high in front, low behind, and it presses the water down.
    vec2 d = x - finger[i].xy, vel = finger[i].zw;
    float fast = length(vel);
    if (fast > .02) v += (dot(vel, d) * .086 + (-.045 * min(1., fast / .5) - h) * .05) * exp(-dot(d, d) / 30.);
    d = x - drop[i].xy; h += drop[i].z * exp(-dot(d, d) * drop[i].w);
    d = x - spot[i].xy; v += spot[i].z * exp(-dot(d, d) / 36.);
  }
  vec4 glass = texelFetch(state, p, 0);
  float deep = 0.;
  for (int i = 0; i < 8; i++) { vec2 d = x - press[i].xy; deep = max(deep, press[i].z * exp(-dot(d, d) * press[i].w)); }
  // Only a press that is stronger than the swing that is left stops it. Where the glass is now does
  // not count, because on its way it is below its rest too.
  if (deep > abs(swing(glass))) glass.zw = vec2(mix(depthOf(glass), deep, .06), 1.);
  else glass.w = max(0., glass.w - ${(STEP / BACK).toFixed(6)});
  vec2 size = vec2(most + 1);
  float open = smoothstep(0., 26., min(min(x.x, size.x - x.x), min(x.y, size.y - x.y)));
  v *= mix(.9, .9978, open);
  o = vec4((h + v) * mix(.985, 1., open), v, glass.zw);
}`;

const slope = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D state;
out vec4 o;${spring}
float h(ivec2 p) { return texelFetch(state, clamp(p, ivec2(0), textureSize(state, 0) - 1), 0).x; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  float a = h(p + ivec2(-1, -1)), b = h(p + ivec2(0, -1)), c = h(p + ivec2(1, -1)), d = h(p + ivec2(-1, 0));
  float e = h(p + ivec2(1, 0)), f = h(p + ivec2(-1, 1)), g = h(p + ivec2(0, 1)), i = h(p + ivec2(1, 1));
  o = vec4((c + 2. * e + i - a - 2. * d - f) / 8., (f + 2. * g + i - a - 2. * b - c) / 8., depthOf(texelFetch(state, p, 0)), 1.);
}`;

/* One vertex is one ray, and the corner of one cell. The cell's light is what it had, spread over
   the area it has on the floor, the same for both of its triangles. */
const rays = `#version 300 es
precision highp float; precision highp sampler2D;
uniform sampler2D lens, slopes;
uniform ivec2 mesh;
uniform vec2 view, nose, turn, cell;
uniform float scale, depth, eta, amount, swell, rough, gain, crest;
uniform vec4 slosh, front;
flat out float lit;
vec2 spin(vec2 q) {
  q = vec2(q.x * turn.y + q.y * turn.x, q.y * turn.y - q.x * turn.x);
  return scale < 0. ? vec2(-q.x, q.y) : q;
}
vec2 place(ivec2 ray) { return nose + spin(vec2(min(ray, mesh - 1)) * cell - vec2(4., 640.)) * abs(scale); }
// How far a place is behind the ring that opens the light. front is the touch, the ring's radius
// and the length of its wave.
float behind(vec2 p) { return front.z - distance(p, front.xy); }
float glassAt(float past) { return amount * smoothstep(front.w * .9, front.w * 3.4, past); }
// The waves of the splash, as a slope of the water. They calm behind the light.
vec2 splash(vec2 p) {
  if (front.z > 9e5) return vec2(0.);
  const vec4 from[${SPLASH.length}] = vec4[](${SPLASH.map((v) => `vec4(${v.map(glsl)})`)});
  vec2 sum = vec2(0.);
  for (int i = 0; i < ${SPLASH.length}; i++) {
    vec2 d = p - front.xy - from[i].xy * front.w;
    float r = length(d), size = from[i].z * front.w, n = (front.z + ${glsl(LEAD)} * front.w - r) / size;
    if (n > 0.) sum += d / (r + .12 * size) * sin(n * 6.2831853) * exp(-n * 1.05) * smoothstep(0., .25, n) * from[i].w;
  }
  return sum * crest;
}
vec2 land(ivec2 ray) {
  ray = min(ray, mesh - 1);
  vec2 p = place(ray);
  float past = behind(p), rest = glassAt(past), bare = 1. - rest;
  vec3 wet = texture(slopes, p / view).xyz;
  // The glass gives way a little under a touch, and springs back.
  float glass = rest * (swell > 0. ? 1. + ${glsl(STEEP)} * wet.z : 1.);
  // One surface: the slope of the glass and the slope of the water on it.
  // The tank's own swing, in its lowest modes each way, is part of the water. It piles up on
  // the low side, and the light goes there too.
  vec2 u = p / view * 3.14159265;
  vec2 tank = vec2(slosh.x * sin(u.x) + 3. * slosh.y * sin(3. * u.x), slosh.z * sin(u.y) + 3. * slosh.w * sin(3. * u.y));
  // Where there is no glass yet the water bends the light more, so it shows its own caustics.
  vec2 g = spin(texelFetch(lens, ray, 0).xy) * glass + (wet.xy * (1. + rough * bare * bare) + tank + splash(p)) * swell;
  vec3 r = refract(vec3(0., 0., -1.), normalize(vec3(-g, 1.)), eta);
  return p + depth * r.xy / -r.z;
}
float cross2(vec2 a, vec2 b) { return a.x * b.y - a.y * b.x; }
void main() {
  ivec2 ray = ivec2(gl_VertexID % mesh.x, gl_VertexID / mesh.x);
  vec2 a = land(ray), b = land(ray + ivec2(1, 0)), c = land(ray + ivec2(1, 1)), d = land(ray + ivec2(0, 1));
  float before = cell.x * cell.y * scale * scale, after = .5 * (abs(cross2(b - a, c - a)) + abs(cross2(c - a, d - a)));
  lit = gain * before / max(after, before / 64.);
  float past = behind(place(ray)), glass = glassAt(past);
  // The wave carries the light: it is strongest at the crest that opens the dark.
  lit *= smoothstep(0., front.w * .06, past) * (1. + 3. * exp(-max(0., past) / front.w * .7));
  // With no glass the sheet would end at a hard edge, so there its border is soft.
  vec2 q = vec2(ray) * cell;
  lit *= mix(smoothstep(0., 200., min(min(q.x, ${ART[0]}. - q.x), min(q.y, ${ART[1]}. - q.y))), 1., glass * glass);
  // Rays on the border of the glass cannot leave it, and would draw the border as a line.
  ivec2 in_ = min(ray, mesh - 2 - ray);
  lit *= smoothstep(0., 2., float(min(in_.x, in_.y)) + .5);
  gl_Position = vec4(a / view * vec2(2., -2.) + vec2(-1., 1.), 0., 1.);
}`;

const paint = `#version 300 es
precision highp float;
flat in float lit;
out vec4 o;
void main() { o = vec4(vec3(lit), 1.); }`;

const show = `#version 300 es
precision highp float;
uniform sampler2D light, slopes;
uniform vec2 fade;
uniform float ratio, tall, pack, bright, bend, wind[5];
out vec4 o;
vec3 at(ivec2 p) { return texelFetch(light, clamp(p, ivec2(0), textureSize(light, 0) - 1), 0).rgb; }
vec2 ripples(vec2 p) {
  const vec4 waves[5] = vec4[](${RIPPLES.map((v) => `vec4(${v.map(glsl)})`)});
  vec2 sum = vec2(0.);
  for (int i = 0; i < 5; i++) {
    float phase = dot(p + 2200. * sum, waves[i].xy) * 6.2831853 / waves[i].z + wind[i];
    sum += waves[i].xy * waves[i].w * cos(phase) * .022;
  }
  return sum;
}
// The light's texture is not one that every GPU can smooth by itself.
vec3 smoothAt(vec2 p) {
  ivec2 i = ivec2(floor(p - .5)); vec2 f = fract(p - .5);
  return mix(mix(at(i), at(i + ivec2(1, 0)), f.x), mix(at(i + ivec2(0, 1)), at(i + 1), f.x), f.y);
}
void main() {
  vec2 p = vec2(gl_FragCoord.x, tall - gl_FragCoord.y);
  vec2 slope = bend > 0. ? 1.09 * texture(slopes, p / vec2(textureSize(light, 0))).xy + ripples(p / ratio) : vec2(0.);
  // The eye looks straight down through the same water, so it sees what lies where a ray of light
  // would land. This bends the light a second time, and a ripple shows as water over the cat.
  vec3 c = smoothAt(gl_FragCoord.xy + slope * vec2(1., -1.) * bend * ratio).rgb * pack;
  c *= bright;
  c *= 1. - smoothstep(fade.x, fade.y, (tall - gl_FragCoord.y) / ratio);
  // The three colours part only where the light is strongest. Below that it is one white.
  float l = dot(c, vec3(.3, .5, .2));
  c = mix(vec3(l), c, smoothstep(.75, 1.7, l));
  // Up to .8 the light is as it is. Above, it nears 1 and never reaches it.
  c = mix(c, .8 + .2 * (1. - exp(-(c - .8) / .2)), step(.8, c));
  vec3 n = fract(vec3(52.9829189) * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))) + vec3(0., .37, .71));
  o = vec4(vec3(5. / 255.) + vec3(244., 242., 236.) / 255. * c * (250. / 255.) + (n - .5) / 255., 1.);
}`;

/* The swell: sources that wander and breathe, each at its own pitch, so nothing repeats. The water
   right over a source is a small lens of its own, so they all sit low, under the words, where
   the screen is black. Only their waves cross the cat, long and low by the time they reach it. */
const SOURCES = [
  [0.08, 0.90, 58], [0.22, 0.95, 96], [0.36, 0.88, 71], [0.50, 0.94, 120],
  [0.62, 0.89, 52], [0.76, 0.95, 88], [0.90, 0.90, 64], [0.94, 0.80, 104],
].map(([x, y, wave], i) => ({ x, y, wave, i, turn: i * 2.399 }));

/* pose(w, h) is asked for each frame, and gives the place of the nose, the scale, the tilt, the
   heights where the cat fades, and how dark it is. awake() shuts the eye when it is false. The
   canvas is dark until open(). opening(x, y, reach, part) says in each frame how far the light
   has come from the eye, in CSS pixels, and which part of its way that is. */
export async function start(canvas, { pose, awake = () => true, opening }) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" });
  if (!gl) throw new Error("WebGL2 is needed");
  const full = gl.getExtension("EXT_color_buffer_float"), half = gl.getExtension("EXT_color_buffer_half_float");

  const program = (vertex, fragment) => {
    const p = gl.createProgram();
    for (const [kind, text] of [[gl.VERTEX_SHADER, vertex], [gl.FRAGMENT_SHADER, fragment]]) {
      const s = gl.createShader(kind);
      gl.shaderSource(s, text); gl.compileShader(s);
      if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
      gl.attachShader(p, s);
    }
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
    const place = {};
    const at = (name) => place[name] ??= gl.getUniformLocation(p, name);
    return {
      use() { gl.useProgram(p); return this; },
      f(name, ...v) { gl[`uniform${v.length}f`](at(name), ...v); return this; },
      i(name, ...v) { gl[`uniform${v.length}i`](at(name), ...v); return this; },
      list(name, v) { gl.uniform4fv(at(name), v); return this; },
    };
  };
  const texture = (unit, kind, w, h, format, type, data, filter) => {
    const t = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, kind, w, h, 0, format, type, data);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, filter); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, filter);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  /* A texture to draw into, in the first of [kinds] that this GPU can render to. */
  const target = (unit, w, h, filter, kinds) => {
    for (const [kind, type] of kinds) {
      const t = texture(unit, kind, w, h, gl.RGBA, type, null, filter), frame = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
      if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE) {
        gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
        return { t, frame, unit, w, h, kind, free() { gl.deleteTexture(t); gl.deleteFramebuffer(frame); } };
      }
      gl.deleteTexture(t); gl.deleteFramebuffer(frame);
    }
    return null;
  };
  const FLOAT = [gl.RGBA32F, gl.FLOAT], HALF = [gl.RGBA16F, gl.HALF_FLOAT], BYTE = [gl.RGBA8, gl.UNSIGNED_BYTE];

  // What build.py made: the height of the glass at the middle of each cell of rays, 24 bits in
  // red, green and blue. Read back from a texture, the bytes are exact.
  const here = (name) => new URL(`lens/${name}`, import.meta.url);
  const bytes = async (name) => {
    const image = await createImageBitmap(await (await fetch(here(name))).blob(), { premultiplyAlpha: "none", colorSpaceConversion: "none" });
    const t = gl.createTexture(), frame = gl.createFramebuffer(), out = new Uint8Array(image.width * image.height * 4);
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.bindFramebuffer(gl.FRAMEBUFFER, frame);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, t, 0);
    gl.readPixels(0, 0, image.width, image.height, gl.RGBA, gl.UNSIGNED_BYTE, out);
    gl.deleteTexture(t); gl.deleteFramebuffer(frame);
    return { w: image.width, h: image.height, at: (i) => out[i * 4] * 65536 + out[i * 4 + 1] * 256 + out[i * 4 + 2] };
  };
  /* The slope of heights at each ray: from the four cells around it, and level across the border. */
  const slopesOf = (w, h, height, unit, mirror) => {
    const out = new Float32Array((w + 1) * (h + 1) * 2), kx = unit * (across - 1) / (2 * ART[0]), ky = unit * (down - 1) / (2 * ART[1]);
    const get = (i, j) => mirror ? height(Math.min(w - 1, Math.max(0, i)) + Math.min(h - 1, Math.max(0, j)) * w) : (i < 0 || j < 0 || i >= w || j >= h ? 0 : height(i + j * w));
    for (let j = 0, k = 0; j <= h; j++) {
      for (let i = 0; i <= w; i++) {
        const a = get(i - 1, j - 1), b = get(i, j - 1), c = get(i - 1, j), d = get(i, j);
        out[k++] = (b + d - a - c) * kx; out[k++] = (c + d - a - b) * ky;
      }
    }
    return out;
  };
  const made = await (await fetch(here("lens.json"))).json(), across = made.across, down = made.down;
  const glass = await bytes("lens.png");
  const base = slopesOf(glass.w, glass.h, glass.at, made.unit, true);
  const lensTexture = texture(0, gl.RG32F, across, down, gl.RG, gl.FLOAT, base, gl.NEAREST);
  // The glass near the eye for other looks, as slopes to mix in.
  const [bx, by, bx1, by1] = made.eye.box, looks = {};
  for (const [name, file] of Object.entries(made.eye.looks)) {
    const part = await bytes(file);
    looks[name] = slopesOf(part.w, part.h, (i) => part.at(i) - made.eye.middle, made.unit, false);
  }
  const eyeW = bx1 - bx + 1, eyeH = by1 - by + 1, eyeRest = new Float32Array(eyeW * eyeH * 2), eyeNow = new Float32Array(eyeW * eyeH * 2);
  for (let j = 0; j < eyeH; j++) eyeRest.set(base.subarray(((by + j) * across + bx) * 2, ((by + j) * across + bx + eyeW) * 2), j * eyeW * 2);

  // Two triangles for each cell of rays. Both end on the cell's first corner, which gives them its light.
  const corners = new Uint32Array((across - 1) * (down - 1) * 6);
  for (let j = 0, k = 0; j < down - 1; j++) {
    for (let i = 0; i < across - 1; i++) {
      const a = j * across + i, b = a + across;
      corners[k++] = a + 1; corners[k++] = b + 1; corners[k++] = a; corners[k++] = b + 1; corners[k++] = b; corners[k++] = a;
    }
  }
  gl.bindVertexArray(gl.createVertexArray());
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, corners, gl.STATIC_DRAW);

  const stepper = program(corner, step), sloper = program(corner, slope), caster = program(rays, paint), shower = program(corner, show);

  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const fingers = new Map(), drops = [], spots = [], swell = new Float32Array(32), held = new Float32Array(16), fell = new Float32Array(16), rung = new Float32Array(16), pressed = new Float32Array(32);
  const tank = { a: new Float32Array(4), v: new Float32Array(4), now: [0, 0], slow: null };
  const mind = { x: 0, y: 0, open: 1, bright: 1 }, eyeSet = { x: 0, y: 0, open: 1 };
  const ring = { part: 0, began: 0, lasts: 0 };
  let water = [null, null], slopes = null, light = null, many = null, w = 0, h = 0, ratio = 1, cells = [256, 256];
  let steps = 0, since = 0, owed = 0, before = null, born = null, blink = 3.5, frame = 0, last = null;
  const fine = { colours: true, samples: SAMPLES };
  let late = 0;
  let zoom = 1; // How large the cat was in the last picture.
  let seen = false;

  function resize() {
    ratio = Math.min(2, devicePixelRatio || 1);
    w = canvas.clientWidth; h = canvas.clientHeight;
    const pw = Math.max(1, Math.round(w * ratio)), ph = Math.max(1, Math.round(h * ratio));
    if (canvas.width === pw && canvas.height === ph && light) return;
    canvas.width = pw; canvas.height = ph;
    for (const old of [...water, slopes, light]) old?.free();
    // 256 cells across a phone. A wide page has more, so that its waves are not giants.
    cells = [Math.round(Math.max(256, Math.min(640, w / 2.2)))];
    cells[1] = Math.max(16, Math.min(1024, Math.round(cells[0] * h / w)));
    // The water wants full floats, which need not blend. The light is added up, so half floats.
    water = [2, 3].map((unit) => target(unit, cells[0], cells[1], gl.NEAREST, [full && FLOAT, (full || half) && HALF].filter(Boolean)));
    slopes = target(4, cells[0], cells[1], gl.LINEAR, [(full || half) && HALF].filter(Boolean));
    light = target(5, pw, ph, gl.NEAREST, [(full || half) && HALF, BYTE].filter(Boolean));
    gather();
    // New water is flat. Let the swell fill it before anyone sees it.
    since = steps;
    if (water[0] && !still.matches) { gl.disable(gl.BLEND); for (let i = 0; i < 480; i++) advance(); }
    if (still.matches || !before) paintOnce();
  }

  /* Rays are finer than pixels where the cat is bright, so each pixel adds them up at a few places. */
  function gather() {
    many?.free(); many = null;
    const samples = Math.min(fine.samples, gl.getParameter(gl.MAX_SAMPLES));
    if (samples < 2 || light?.kind !== gl.RGBA16F) return;
    const store = gl.createRenderbuffer(), fb = gl.createFramebuffer();
    gl.bindRenderbuffer(gl.RENDERBUFFER, store);
    gl.renderbufferStorageMultisample(gl.RENDERBUFFER, samples, gl.RGBA16F, light.w, light.h);
    gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.RENDERBUFFER, store);
    const free = () => { gl.deleteRenderbuffer(store); gl.deleteFramebuffer(fb); };
    if (gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE && !gl.getError()) many = { frame: fb, samples, free }; else free();
  }

  const toCells = (x, y) => [x * cells[0] / w, y * cells[1] / h];

  function advance() {
    const t = steps * STEP, [from, to] = water;
    // A source that starts at once sends out one hard front, so each starts softly.
    const soft = Math.min(1, (steps - since) / 180);
    const push = 0.0035 * SWELL * soft * soft * (3 - 2 * soft);
    SOURCES.forEach((s, k) => {
      const i = s.i, pitch = TWO_PI * Math.sqrt(SPEED) / s.wave;
      const x = s.x + 0.05 * Math.sin(t * (0.050 + 0.011 * i) + s.turn), y = s.y + 0.02 * Math.sin(t * (0.043 + 0.013 * i) + 2 * s.turn);
      const breath = 0.62 + 0.38 * Math.sin(t * (0.17 + 0.023 * i) + 3 * s.turn);
      const phase = steps * pitch + 1.3 * Math.sin(t * (0.061 + 0.007 * i) + s.turn);
      swell.set([x * cells[0], y * cells[1], push * breath * Math.sin(phase), 36 / (s.wave * s.wave)], k * 4);
    });
    held.fill(0); fell.fill(0); rung.fill(0); pressed.fill(0);
    const size = WIDE * zoom * cells[0] / w, tight = 1 / (size * size);
    let k = 0;
    // A finger goes along its path a step at a time, so a fast drag leaves one wake. Its speed
    // is in cells a step, smoothed, and never more than 1.5.
    for (const f of fingers.values()) {
      if (k >= 4 || !f.down) continue;
      f.sx += f.dx; f.sy += f.dy;
      const [mx, my] = toCells(f.dx, f.dy);
      f.vx = f.vx * 0.6 + mx * 0.4; f.vy = f.vy * 0.6 + my * 0.4;
      const fast = Math.hypot(f.vx, f.vy), keep = fast > 1.5 ? 1.5 / fast : 1;
      // A mouse that only rests over the cat lets the glass go. A finger holds it.
      if (f.holds || fast > 0.02) pressed.set([...toCells(f.sx, f.sy), 1, tight], (k + 4) * 4);
      held.set([...toCells(f.sx, f.sy), f.vx * keep, f.vy * keep], k++ * 4);
    }
    for (k = 0; k < 4 && drops.length; k++) fell.set(drops.shift(), k * 4);
    // A spot that was tapped again keeps ringing while its power lasts.
    spots.forEach((s, i) => {
      // A tap is over before the glass has moved, so its place goes on pressing for a moment.
      if (s.power > 0.8) pressed.set([...toCells(s.x, s.y), 1, tight], i * 4);
      s.power *= Math.exp(-STEP / 1.4); s.phase += TWO_PI / 30;
      rung.set([...toCells(s.x, s.y), s.power >= 1.4 ? 0.01 * (s.power - 1) * Math.sin(s.phase) : 0, 0], i * 4);
    });
    // The tank swings in its two lowest odd modes each way, driven by how the device is moved.
    tank.slow ??= [...tank.now];
    for (let axis = 0; axis < 2; axis++) {
      tank.slow[axis] += (tank.now[axis] - tank.slow[axis]) * STEP / 0.8;
      const drive = (tank.now[axis] - tank.slow[axis]) * TILT;
      [1, 3].forEach((n, j) => {
        const i = axis * 2 + j, pitch = TWO_PI * 0.7 * Math.sqrt(n), most = SLOSH_MOST * (n === 1 ? 0.8 : 0.2) / n;
        tank.v[i] += (-pitch * pitch * tank.a[i] - 2 * 0.12 * pitch * tank.v[i] + drive / (n * n)) * STEP;
        tank.a[i] = Math.max(-most, Math.min(most, tank.a[i] + tank.v[i] * STEP));
      });
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, to.frame); gl.viewport(0, 0, to.w, to.h);
    stepper.use().i("state", from.unit).list("swell", swell).list("finger", held).list("drop", fell).list("spot", rung).list("press", pressed);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    water = [to, from]; steps++;
  }

  /* The eye is part of the glass. Other looks are other heights near the eye, and heights mix.
     A mix of two looks is a little soft, so the look the eye rests in is one whole look, and the
     others only show while the eye is on its way. */
  function setEye() {
    if (!Object.keys(looks).length) return;
    if (Math.abs(mind.x - eyeSet.x) + Math.abs(mind.y - eyeSet.y) < 0.05 && Math.abs(mind.open - eyeSet.open) < 0.004) return;
    Object.assign(eyeSet, mind);
    const [rx, ry] = made.eye.rest ?? [0, 0];
    const rest = looks.rest ? Math.max(0, Math.min(1, 1.3 - Math.hypot(mind.x - rx, mind.y - ry) / 5)) : 0;
    let across_ = Math.abs(mind.x) / 15, down_ = Math.abs(mind.y) / 9;
    const both = Math.max(1, across_ + down_), away = (1 - rest) * mind.open / both;
    const parts = [[looks.shut, 1 - mind.open], [looks.rest, rest * mind.open], [mind.x > 0 ? looks.right : looks.left, across_ * away], [mind.y > 0 ? looks.down : looks.up, down_ * away]]
      .filter(([part, share]) => part && share > 0.001);
    eyeNow.set(eyeRest);
    for (const [part, share] of parts) for (let i = 0; i < eyeNow.length; i++) eyeNow[i] += part[i] * share;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lensTexture);
    gl.texSubImage2D(gl.TEXTURE_2D, 0, bx, by, eyeW, eyeH, gl.RG, gl.FLOAT, eyeNow);
  }

  /* The ring, as the shader wants it. The touch is on the eye. Once it is past the farthest corner
     by its own waves, it is gone. */
  function front({ scale, nose, tilt }) {
    const s = Math.sin(tilt), c = Math.cos(tilt), a = (IRIS[0] - 4) * Math.abs(scale), b = (IRIS[1] - 640) * Math.abs(scale);
    const turned = [a * c + b * s, b * c - a * s], at = [nose[0] + Math.sign(scale) * turned[0], nose[1] + turned[1]];
    const wave = Math.min(150, Math.max(84, w * 0.11));
    if (ring.part >= 1) return [...at, 1e6, wave];
    const far = Math.max(...[[0, 0], [w, 0], [0, h], [w, h]].map(([x, y]) => Math.hypot(x - at[0], y - at[1])));
    // It starts as a point that swells, and then runs at one speed, as a wave does.
    const p = ring.part, run = p < 0.2 ? p * p / 0.4 : p - 0.1;
    return [...at, (far + 8 * wave) * run / 0.9, wave];
  }

  function paintOnce() {
    if (!light) return;
    const posed = pose(w, h), { scale, nose, tilt, fade, dark = 0 } = posed, depth = made.depth * Math.abs(scale), edge = front(posed);
    const wet = slopes && !still.matches; // Whether the water moves.
    opening?.(edge[0], edge[1], edge[2], ring.part);
    zoom = Math.abs(scale);
    setEye();
    gl.disable(gl.BLEND);
    if (slopes && water[0]) {
      gl.bindFramebuffer(gl.FRAMEBUFFER, slopes.frame); gl.viewport(0, 0, slopes.w, slopes.h);
      sloper.use().i("state", water[0].unit);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, (many ?? light).frame); gl.viewport(0, 0, light.w, light.h);
    gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
    const pack = light.kind === gl.RGBA8 ? 3 : 1;
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, lensTexture);
    caster.use().i("lens", 0).i("slopes", 4).i("mesh", across, down).f("view", w, h).f("nose", ...nose).f("turn", Math.sin(tilt), Math.cos(tilt)).f("scale", scale)
      .f("cell", ART[0] / (across - 1), ART[1] / (down - 1)).f("depth", depth).f("amount", 1).f("front", ...edge).f("crest", edge[3] / WATER)
      .f("swell", wet ? WATER / (depth * (1 - 1 / INDEX[1])) : 0).f("rough", 4.5 / SWELL - 1).f("gain", made.gain / pack).f("slosh", ...tank.a);
    (fine.colours ? INDEX : [INDEX[1]]).forEach((index, c) => {
      if (fine.colours) gl.colorMask(c === 0, c === 1, c === 2, false);
      caster.f("eta", 1 / index);
      gl.drawElements(gl.TRIANGLES, corners.length, gl.UNSIGNED_INT, 0);
    });
    gl.colorMask(true, true, true, true);
    gl.disable(gl.BLEND);
    if (many) {
      gl.bindFramebuffer(gl.READ_FRAMEBUFFER, many.frame); gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, light.frame);
      gl.blitFramebuffer(0, 0, light.w, light.h, 0, 0, light.w, light.h, gl.COLOR_BUFFER_BIT, gl.NEAREST);
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, canvas.width, canvas.height);
    RIPPLES.forEach(([, , length], i) => shower.use().f(`wind[${i}]`, steps * STEP * Math.sqrt(60 * TWO_PI / length) % TWO_PI));
    shower.use().i("light", 5).i("slopes", 4).f("bend", wet ? WATER : 0).f("fade", ...fade).f("ratio", ratio).f("tall", canvas.height).f("pack", pack).f("bright", mind.bright * (1 - dark));
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    canvas.dataset.ready = "";
  }

  /* Where the eye turns, in pixels of the picture. With no finger it keeps the look that was solved
     for rest. */
  function look() {
    if (!last) return made.eye.rest;
    const { scale, nose, tilt } = pose(w, h), s = Math.sin(tilt), c = Math.cos(tilt);
    const x = (last[0] - nose[0]) / scale, y = (last[1] - nose[1]) / Math.abs(scale);
    const dx = x * c - y * s + 4 - IRIS[0], dy = x * s + y * c + 640 - IRIS[1], far = Math.max(1, Math.hypot(dx, dy)), reach = Math.min(1, far / 220);
    return [dx / far * 15 * reach, dy / far * 9 * reach];
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    const t = now / 1000;
    born ??= t;
    const gap = Math.min(0.1, t - (before ?? t)), age = t - born;
    before = t;
    const ease = (value, to, speed) => value + (to - value) * (1 - Math.exp(-gap * speed));
    const [gx, gy] = look(), up = awake();
    mind.x = ease(mind.x, gx, 9); mind.y = ease(mind.y, gy, 9);
    if (age > blink + 0.32) blink = age + 4 + Math.random() * 5;
    const lid = Math.max(0, Math.sin(Math.max(0, Math.min(1, (age - blink) / 0.3)) * Math.PI));
    mind.open = ease(mind.open, up ? 1 - lid : 0, up && lid > 0 ? 60 : 7);
    mind.bright = ease(mind.bright, up ? 1 : 0.45, 4);
    // A GPU that keeps missing 60 frames a second gives up the three colours, then the samples.
    late = age < 1 ? 0 : late * 0.96 + (gap > 0.021 ? 0.04 : 0);
    if (late > 0.7) {
      late = 0;
      if (fine.colours) fine.colours = false; else if (fine.samples > 1) { fine.samples = 1; gather(); }
    }
    if (ring.lasts && ring.part < 1) ring.part = Math.min(1, (t - (ring.began ||= t)) / ring.lasts);

    if (water[0]) {
      owed = Math.min(owed + gap, 6 * STEP);
      gl.disable(gl.BLEND);
      const count = Math.floor(owed / STEP);
      for (const f of fingers.values()) { f.dx = count ? (f.x - f.sx) / count : 0; f.dy = count ? (f.y - f.sy) / count : 0; }
      for (; owed >= STEP; owed -= STEP) advance();
    }
    paintOnce();
  }

  function run() {
    cancelAnimationFrame(frame); frame = 0; before = null;
    if (document.hidden || !seen) return;
    if (still.matches) { [mind.x, mind.y] = look(); ring.part = 1; paintOnce(); return; }
    frame = requestAnimationFrame(tick);
  }

  /* phase is "down", "move", "up", "drag" for a pointer that pulls the water without a tap, or "drop"
     for water that falls in by itself and leaves the glass alone. */
  function touch(id, x, y, phase) {
    if (still.matches) return;
    if (phase === "drop") { drops.push([...toCells(x, y), -DROP, 1 / 36]); return; }
    const f = fingers.get(id) ?? { x, y, sx: x, sy: y, dx: 0, dy: 0, vx: 0, vy: 0, down: false, holds: false };
    if (phase === "up") { fingers.delete(id); if ([...fingers.values()].every((o) => !o.down)) last = null; return; }
    if (phase === "down") {
      Object.assign(f, { down: true, holds: true, sx: x, sy: y, vx: 0, vy: 0 });
      // One push down, which leaves as one ring. A tap on a place that was just tapped adds to
      // it: the push is deeper each time, and the place rings for a moment.
      let s = spots.find((o) => Math.hypot(o.x - x, o.y - y) < 44);
      if (s) s.power = Math.min(4, s.power + 1);
      else {
        s = { x, y, power: 1, phase: 0 };
        if (spots.length < 4) spots.push(s); else spots[spots.reduce((least, o, i) => o.power < spots[least].power ? i : least, 0)] = s;
      }
      drops.push([...toCells(x, y), -DROP * s.power ** 0.7, 1 / 36]);
    }
    if (phase === "drag") f.down = true;
    f.x = x; f.y = y; last = [x, y];
    fingers.set(id, f);
  }

  /* How the device is held and moved, along the screen's x and y, in g: gravity, plus half of
     what the hand adds. The page owns the sensor and its permission, and turns the numbers by
     screen.orientation.angle. Only a change sloshes the water: what stays for 0.8 s is taken out. */
  function tilt(ax, ay) {
    if (!still.matches) tank.now = [ax, ay];
  }

  /* One touch on the eye lets the light in. The ring crosses the canvas in that many seconds. */
  function open(seconds) {
    ring.lasts = seconds;
    // A ring that already runs goes on from where it is, at the new speed.
    if (ring.part) ring.began = performance.now() / 1000 - ring.part * seconds;
    if (still.matches) run();
  }

  resize();
  [mind.x, mind.y] = look();
  document.addEventListener("visibilitychange", run);
  still.addEventListener("change", run);
  new ResizeObserver(resize).observe(canvas);
  // Off the screen it stops.
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; run(); }).observe(canvas);
  return { touch, tilt, open };
}
