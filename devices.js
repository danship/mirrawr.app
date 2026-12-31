/* The Mac and the phone of the demonstration, as solid things.

   The two screens stay what they were: live pages that a finger can work. This draws everything
   around them. A clear canvas lies over the page, and each screen in it is a hole, so the page
   below shows through, under a little of the room's reflection. The pages are set into the holes
   by the same camera that draws the bodies.

   One unit is a centimetre on the Mac. The camera looks along -Z at the middle of the stage. The
   Mac is the MacBook Pro of GlowDance Studio, without its light strip and its mark.

   start(stage, { mac, phone, ready }) gives local(element, x, y), which turns a place on the
   glass into a place on the page behind it, and dark(is) for a locked Mac. ready is called when
   the pages have moved. */
import * as THREE from "./three.js";

const FAR = 104;            // from the camera to the middle of the Mac
const WIDTH = 31.08, DEPTH = 21.63, BASE = 1.12, LID = 0.38;
const HINGE = { y: 0.73, z: -10.55 };
const DISPLAY = { w: 30.24, h: 19.86, z: 11.02 };
const PHONE = { w: 7.19, h: 15.0, d: 0.88, r: 1.2, rim: 0.105, bezel: 0.145 };
const GLASS = { w: PHONE.w - 2 * (PHONE.rim + PHONE.bezel), h: PHONE.h - 2 * (PHONE.rim + PHONE.bezel), r: PHONE.r - PHONE.rim - PHONE.bezel };
const OPEN = 109, NEARLY_SHUT = 24;
const TURN = Math.PI / 180;
const DIM = new THREE.Color(0.045, 0.045, 0.047); // the light of a locked screen

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (v) => v * v * (3 - 2 * v);

function rounded(target, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  target.moveTo(x + r, y);
  target.lineTo(x + w - r, y); target.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  target.lineTo(x + w, y + h - r); target.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  target.lineTo(x + r, y + h); target.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  target.lineTo(x, y + r); target.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return target;
}
const plate = (w, h, r) => rounded(new THREE.Shape(), -w / 2, -h / 2, w, h, r);

/* The phone's corners start to turn earlier than an arc does, and turn more slowly. */
function soft(w, h, r) {
  const shape = new THREE.Shape(), reach = Math.min(r * 1.28, w / 2), steps = 20;
  const corners = [[1, 1, 0], [-1, 1, 1], [-1, -1, 0], [1, -1, 1]];
  let first = true;
  for (const [sx, sy, back] of corners) {
    for (let i = 0; i <= steps; i++) {
      const a = (back ? steps - i : i) / steps * Math.PI / 2, n = 2 / 2.55;
      const x = sx * (w / 2 - reach + reach * Math.cos(a) ** n), y = sy * (h / 2 - reach + reach * Math.sin(a) ** n);
      if (first) shape.moveTo(x, y); else shape.lineTo(x, y);
      first = false;
    }
  }
  return shape;
}

function extruded(shape, thick, bevel, segments = 5) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: segments, curveSegments: 20 });
  g.translate(0, 0, bevel);
  return g;
}
/* A flat slab with its underside at y = 0. The bevel is inside the width and depth. */
function slab(w, d, thick, r, bevel, hole) {
  const shape = plate(w - bevel * 2, d - bevel * 2, r - bevel);
  if (hole) shape.holes.push(rounded(new THREE.Path(), hole.x - hole.w / 2, -hole.z - hole.d / 2, hole.w, hole.d, hole.r));
  return extruded(shape, thick, bevel).rotateX(-Math.PI / 2);
}

function drawing(w, h, draw, space = THREE.NoColorSpace) {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = space; texture.anisotropy = 8;
  return texture;
}
const glow = (stops) => drawing(256, 256, (c) => {
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, v] of stops) g.addColorStop(at, `rgb(${v},${v},${v})`);
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
});

/* A dark studio: a wide soft box above, a tall one at each side, and a low one behind the camera. */
function room(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x040404);
  const box = (w, h, at, level, tint = [1, 0.985, 0.96]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(...tint).multiplyScalar(level), side: THREE.DoubleSide }));
    m.position.set(...at); m.lookAt(0, 0, 0); scene.add(m);
  };
  box(10, 4, [0, 10, -2], 6);
  box(1.6, 10, [10, 3, -3], 9);
  box(3, 13, [-10, 1, 2], 7);
  box(14, 1.2, [0, 5, -11], 4);
  box(7, 1.6, [4, 8, 9], 1.5);
  box(16, 0.7, [0, 0.6, 11], 2.2);
  box(1.2, 9, [9, -1, 7], 2.6);
  box(10, 1.4, [0, -9, 6], 2.6);
  const maker = new THREE.PMREMGenerator(renderer), target = maker.fromScene(scene, 0.03);
  maker.dispose();
  scene.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
  return target;
}

const ROWS = [
  [["esc", 1.5], ...Array.from({ length: 12 }, (_, i) => [`F${i + 1}`, 1]), ["", 1]],
  [...[..."`1234567890-="].map((k) => [k, 1]), ["delete", 1.5]],
  [["tab", 1.5], ...[..."QWERTYUIOP[]\\"].map((k) => [k, 1])],
  [["caps lock", 1.75], ...[..."ASDFGHJKL;'"].map((k) => [k, 1]), ["return", 1.75]],
  [["shift", 2.25], ...[..."ZXCVBNM,./"].map((k) => [k, 1]), ["shift", 2.25]],
  [["fn", 1], ["control", 1], ["option", 1], ["command", 1.25], ["", 5], ["command", 1.25], ["option", 1]],
];
function keyboard(w, d) {
  const unit = w / 14.5, pitch = d / ROWS.length, gap = 0.24, keys = [];
  const add = (label, x, z, kw, kd) => keys.push({ label, x: x + kw / 2, z: z + kd / 2, w: kw - gap, d: kd - gap });
  ROWS.forEach((row, i) => {
    let x = -w / 2;
    const z = -d / 2 + i * pitch;
    for (const [label, units] of row) { add(label, x, z, units * unit, pitch); x += units * unit; }
    if (i < ROWS.length - 1) return;
    const half = (pitch + gap) / 2, low = z + pitch - half;
    add("◀", x, low, unit, half); add("▲", x + unit, z, unit, half); add("▼", x + unit, low, unit, half); add("▶", x + unit * 2, low, unit, half);
  });
  return keys;
}

/* Glass over a screen. It keeps the reflection and clears the rest, so the page shows through. */
function window_(options) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x000000, transparent: true, blending: THREE.NoBlending, ...options });
  m.onBeforeCompile = (s) => {
    // Only the room shows in it. A lamp would leave a spot on the page.
    s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3(0.);").replace("#include <dithering_fragment>", "gl_FragColor.a = clamp(max(max(gl_FragColor.r, gl_FragColor.g), gl_FragColor.b), 0., 1.);");
  };
  return m;
}

function materials() {
  const grain = drawing(256, 256, (c, w, h) => {
    const image = c.createImageData(w, h);
    for (let i = 0; i < image.data.length; i += 4) { image.data.fill(205 + Math.random() * 50, i, i + 3); image.data[i + 3] = 255; }
    c.putImageData(image, 0, 0);
  });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(0.25, 0.25);
  const metal = (color, roughness, more) => new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness, ...more });
  const plain = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  return {
    body: metal(0x55555b, 0.46, { roughnessMap: grain, bumpMap: grain, bumpScale: 0.06 }),
    keys: new THREE.MeshPhysicalMaterial({ color: 0x0b0b0d, roughness: 0.5, sheen: 0.25, sheenRoughness: 0.6 }),
    pad: metal(0x2e2e32, 0.4, { metalness: 0.85 }),
    well: plain(0x050506, 0.8), trim: plain(0x4c4c51, 0.24, 1), hinge: plain(0x09090a, 0.55, 0.3), rubber: plain(0x080808, 0.95), dark: plain(0x010101, 0.9),
    glass: new THREE.MeshPhysicalMaterial({ color: 0x020203, roughness: 0.12, envMapIntensity: 0.5 }),
    titanium: metal(0xb3aba0, 0.27),
    seam: plain(0x5a554e, 0.5, 0.4),
    face: new THREE.MeshPhysicalMaterial({ color: 0x010101, roughness: 0.08, envMapIntensity: 0.36 }),
    macWindow: window_({ roughness: 0.16, envMapIntensity: 0.35 }),
    phoneWindow: window_({ roughness: 0.08, envMapIntensity: 0.36 }),
  };
}

const put = (parent, geometry, material, at = [0, 0, 0], cast) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...at); m.castShadow = m.receiveShadow = !!cast;
  parent.add(m);
  return m;
};

function laptop(m) {
  const all = new THREE.Group(), base = new THREE.Group(), lid = new THREE.Group();
  lid.position.set(0, HINGE.y, HINGE.z);
  all.add(base, lid);
  const well = { x: 0, z: -3.65, w: 28.1, d: 11.4, r: 0.5 };
  put(base, slab(WIDTH, DEPTH, BASE, 1.35, 0.12, well), m.body, [0, 0, 0], true);
  put(base, new THREE.RoundedBoxGeometry(28.4, 0.8, 11.7, 2, 0.05), m.well, [0, 0.5, well.z]);
  const keys = keyboard(27.7, 11);
  put(base, THREE.mergeGeometries(keys.map((k) => slab(k.w, k.d, 0.14, 0.2, 0.03).translate(k.x, 0, k.z))), m.keys, [0, BASE - 0.17, well.z]).receiveShadow = true;
  const names = drawing(2048, Math.round(11 * 2048 / 27.7), (c) => {
    const s = 2048 / 27.7;
    c.fillStyle = "#fff"; c.textBaseline = "middle"; c.textAlign = "center";
    for (const { label, x, z, w } of keys) {
      if (!label) continue;
      c.font = `500 ${(label.length === 1 ? 0.56 : label.length > 3 ? 0.29 : 0.34) * s}px -apple-system, "SF Pro Text", Helvetica, Arial, sans-serif`;
      c.fillText(label, (x + 13.85) * s, (z + 5.5) * s, (w - 0.16) * s);
    }
  }, THREE.SRGBColorSpace);
  put(base, new THREE.PlaneGeometry(27.7, 11), new THREE.MeshBasicMaterial({ map: names, transparent: true, depthWrite: false, color: 0x9a9ea6 }), [0, BASE - 0.025, well.z]).rotation.x = -Math.PI / 2;
  put(base, slab(13.1, 8, 0.02, 0.5, 0.004), m.dark, [0, BASE - 0.014, 6.5]);
  put(base, slab(13.02, 7.92, 0.024, 0.46, 0.006), m.pad, [0, BASE - 0.012, 6.5]).receiveShadow = true;
  const holes = drawing(128, 1408, (c, w, h) => {
    c.fillStyle = "#000"; c.fillRect(0, 0, w, h); c.fillStyle = "#fff";
    for (let row = 0; row * 14 < h - 8; row++) for (let x = row % 2 ? 15 : 8; x < w - 4; x += 14) { c.beginPath(); c.arc(x, row * 14 + 8, 3.5, 0, Math.PI * 2); c.fill(); }
  });
  const grille = new THREE.MeshBasicMaterial({ color: 0x010101, alphaMap: holes, transparent: true, depthWrite: false });
  for (const side of [-1, 1]) put(base, new THREE.PlaneGeometry(0.9, 9.9), grille, [side * 14.75, BASE + 0.004, well.z]).rotation.x = -Math.PI / 2;
  put(base, new THREE.RoundedBoxGeometry(3.4, 0.16, 0.18, 3, 0.07), m.dark, [0, BASE - 0.078, DEPTH / 2 - 0.05]);
  for (const x of [-12.6, 12.6]) for (const z of [-8.2, 8.2]) put(base, new THREE.CylinderGeometry(0.85, 0.75, 0.14, 32), m.rubber, [x, -0.05, z]);
  put(base, new THREE.CylinderGeometry(0.27, 0.27, 25.4, 24), m.hinge, [0, HINGE.y, HINGE.z]).rotation.z = Math.PI / 2;

  const inside = BASE - HINGE.y;
  put(lid, slab(WIDTH, DEPTH, LID - 0.028, 1.35, 0.1), m.body, [0, inside + 0.028, 10.57], true);
  put(lid, new THREE.ShapeGeometry(plate(WIDTH - 0.24, DEPTH - 0.24, 1.22), 24), m.glass, [0, inside + 0.024, 10.57]).rotation.x = Math.PI / 2;
  const screen = put(lid, new THREE.ShapeGeometry(plate(DISPLAY.w, DISPLAY.h, 0.7), 24), m.macWindow, [0, inside + 0.016, DISPLAY.z]);
  screen.rotation.x = Math.PI / 2;
  const notch = plate(2.98, 1.1, 0.24);
  put(screen, new THREE.ShapeGeometry(notch, 12), new THREE.MeshBasicMaterial({ color: 0x000000 }), [0, DISPLAY.h / 2 - 0.17, 0.01]);
  put(screen, new THREE.CylinderGeometry(0.09, 0.09, 0.004, 24), m.face, [0, DISPLAY.h / 2 - 0.36, 0.012]).rotation.x = Math.PI / 2;
  // What the screen throws on the keys: strongest at the hinge, and gone at the edges.
  const fall = drawing(256, 256, (c) => {
    const image = c.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const v = 255 * Math.exp(-y / 95) * (1 - y / 256) * smooth(clamp(Math.min(x, 255 - x) / 90 + 0.25, 0, 1)), at = (x + y * 256) * 4;
      image.data.fill(v + Math.random(), at, at + 3); image.data[at + 3] = 255;
    }
    c.putImageData(image, 0, 0);
  });
  const spill = put(base, new THREE.PlaneGeometry(WIDTH - 0.3, DEPTH - 1), new THREE.MeshBasicMaterial({ color: 0x000000, map: fall, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }), [0, BASE + 0.02, 0.3]);
  spill.rotation.x = -Math.PI / 2;
  return { all, lid, screen, spill: spill.material };
}

function handset(m) {
  const all = new THREE.Group(), { w, h, d, r, rim } = PHONE, b = 0.2;
  put(all, extruded(soft(w - b * 2, h - b * 2, r - b), d, b, 9), m.titanium, [0, 0, -d], true);
  put(all, extruded(soft(w - rim * 2 - 0.06, h - rim * 2 - 0.06, r - rim), 0.05, 0.03, 4), m.face, [0, 0, -0.012]);
  const screen = put(all, new THREE.ShapeGeometry(soft(GLASS.w, GLASS.h, GLASS.r), 24), m.phoneWindow, [0, 0, 0.044]);
  const island = GLASS.h / 2 - 0.42;
  put(all, new THREE.ShapeGeometry(plate(1.76, 0.5, 0.25), 20), new THREE.MeshBasicMaterial({ color: 0x000000 }), [0, island, 0.05]);
  put(all, new THREE.ShapeGeometry(plate(0.2, 0.2, 0.1), 16), new THREE.MeshBasicMaterial({ color: 0x0b0e16 }), [0.6, island, 0.055]);
  // Action, volume up and down on the left. Side button and camera control on the right.
  const key = (side, y, long, flat) => put(all, new THREE.RoundedBoxGeometry(0.12, long, 0.3, 4, 0.055), flat ? m.seam : m.titanium, [side * (w / 2 + (flat ? -0.045 : 0.0)), y, -d / 2]);
  key(-1, 4.35, 0.85); key(-1, 2.75, 1.35); key(-1, 1.05, 1.35); key(1, 2.35, 2.1); key(1, -2.6, 1.9, true);
  for (const [side, y] of [[-1, 6.05], [1, -5.75], [1, 6.05], [-1, -5.75]]) put(all, new THREE.RoundedBoxGeometry(0.02, 0.11, d - 0.1, 1, 0.004), m.seam, [side * (w / 2 - 0.006), y, -d / 2]);
  return { all, screen };
}

export function start(stage, { mac, phone, ready }) {
  const still = matchMedia("(prefers-reduced-motion: reduce)"), hover = matchMedia("(hover: hover)");
  const canvas = document.createElement("canvas");
  canvas.className = "solid"; canvas.setAttribute("aria-hidden", "true");
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.setClearColor(0x000000, 0);
  phone.after(canvas);
  // As wide as the page wants the phone.
  const ruler = document.createElement("i");
  ruler.style.cssText = "position:absolute;visibility:hidden;width:var(--p)";
  stage.append(ruler);

  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 30, 220), m = materials();
  camera.position.z = FAR;
  let light = room(renderer);
  scene.environment = light.texture;
  const book = laptop(m), hand = handset(m);
  const table = new THREE.Group(), held = new THREE.Group();
  table.add(book.all); held.add(hand.all); scene.add(table, held);

  // Under the Mac the rings go dark, and in front of it lies some of the screen's light.
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(50, 40), new THREE.MeshBasicMaterial({ color: 0x020202, transparent: true, depthWrite: false, alphaMap: glow([[0, 255], [0.5, 225], [0.72, 110], [0.88, 25], [1, 0]]) }));
  shade.rotation.x = -Math.PI / 2; shade.position.y = -0.14; shade.renderOrder = -1;
  table.add(shade);

  const key = new THREE.DirectionalLight(0xfff6ea, 1.5);
  key.position.set(-24, 46, 34); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.04;
  Object.assign(key.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 5, far: 130 });
  scene.add(key);

  let w = 0, h = 0, k = 1, top = 0, left = 0;
  const pose = { angle: OPEN, yaw: 0, pitch: 0, dark: 0 }, now = { ...pose };
  const maps = new Map();
  let base = null, id = 0, on = false, down = 0, lost = false, shadowAt = null;

  const set = (p) => {
    book.lid.rotation.x = -p.angle * TURN;
    table.rotation.set((15 + p.pitch) * TURN, (base.macYaw + p.yaw) * TURN, 0);
    held.rotation.set((2 + p.pitch * 1.2) * TURN, (base.phoneYaw + p.yaw * 1.3) * TURN, 0);
  };
  const seen = new THREE.Vector3();
  /* Where a group's corners land on the stage, in CSS pixels. */
  const bounds = (group, points) => {
    group.updateWorldMatrix(true, true);
    const b = [1e9, 1e9, -1e9, -1e9];
    for (const [inner, x, y, z] of points) {
      seen.set(x, y, z).applyMatrix4(inner.matrixWorld);
      const s = FAR / (FAR - seen.z) * k, px = w / 2 + seen.x * s, py = h / 2 - seen.y * s;
      b[0] = Math.min(b[0], px); b[1] = Math.min(b[1], py); b[2] = Math.max(b[2], px); b[3] = Math.max(b[3], py);
    }
    return b;
  };

  /* The phone stands on the line that the page's columns share, and the Mac fills what is to the
     right of it. */
  function layout() {
    w = stage.clientWidth; h = stage.clientHeight;
    const narrow = innerWidth <= 820, p = ruler.offsetWidth;
    const line = narrow ? 14 + p / 2 : innerWidth * 0.42, gap = narrow ? 14 : clamp(innerWidth * 0.04, 20, 72);
    const area = narrow ? { l: p + 14 - p * 0.16, r: w - gap, t: h * 0.08, b: h * 0.89 } : { l: line + p * 0.3, r: w - gap * 0.8, t: h * 0.1, b: h * 0.9 };
    base = { macYaw: narrow ? -10 : -13, phoneYaw: narrow ? 17 : 21 };
    set({ angle: OPEN, yaw: 0, pitch: 0 });
    table.position.set(0, 0, 0); k = (area.r - area.l) / 33;
    const x = WIDTH / 2, z = DEPTH / 2, corners = [];
    for (const sx of [-x, x]) { for (const sz of [-z, z]) corners.push([book.all, sx, 0, sz], [book.all, sx, BASE, sz]); corners.push([book.lid, sx, 0.7, 21.3], [book.lid, sx, 0.4, 21.3]); }
    for (let i = 0; i < 8; i++) {
      let b = bounds(table, corners);
      k *= Math.min((area.r - area.l) / (b[2] - b[0]), (area.b - area.t) / (b[3] - b[1]));
      b = bounds(table, corners);
      table.position.x += ((area.l + area.r) / 2 - (b[0] + b[2]) / 2) / k;
      table.position.y -= ((area.t + area.b) / 2 - (b[1] + b[3]) / 2) / k;
    }
    // In front of everything the Mac has, and as wide on the page as the page says.
    const near = 15, scale = (FAR - near) / FAR * p / PHONE.w / k;
    held.scale.setScalar(scale);
    const mid = narrow ? 22 + PHONE.h / PHONE.w * p / 2 : h * 0.52;
    held.position.set((line - w / 2) / k * (FAR - near) / FAR, (h / 2 - mid) / k * (FAR - near) / FAR, near);

    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = 2 * Math.atan(h / 2 / k / FAR) / TURN; camera.updateProjectionMatrix();
    const wide = Math.round(p * GLASS.w / PHONE.w), desk = Math.round(k * DISPLAY.w);
    Object.assign(phone.style, { width: `${wide}px`, height: `${wide * GLASS.h / GLASS.w}px`, borderRadius: `${wide * 0.11}px` });
    Object.assign(mac.style, { width: `${desk}px`, height: `${desk * DISPLAY.h / DISPLAY.w}px`, borderRadius: `${desk * 0.012}px` });
  }

  const at = new THREE.Vector3(), o = new THREE.Vector3(), u = new THREE.Vector3(), v = new THREE.Vector3();
  /* Sets a page into a screen. The page's own pixels go to the screen's plane, and then through
     the camera, in one matrix. */
  function fit(element, mesh, sw, sh) {
    const W = element.offsetWidth, H = element.offsetHeight, world = mesh.matrixWorld;
    o.set(-sw / 2, sh / 2, 0).applyMatrix4(world);
    u.set(sw / 2, sh / 2, 0).applyMatrix4(world).sub(o).divideScalar(W);
    v.set(-sw / 2, -sh / 2, 0).applyMatrix4(world).sub(o).divideScalar(H);
    const column = (a, one) => { const q = one - a.z / FAR; return [a.x * k + w / 2 * q, -a.y * k + h / 2 * q, q]; };
    const [a, b, c] = [column(u, 0), column(v, 0), column(o, 1)];
    element.style.transform = `matrix3d(${[a[0], a[1], 0, a[2], b[0], b[1], 0, b[2], 0, 0, 1, 0, c[0], c[1], 0, c[2]].map((n) => +n.toFixed(9)).join()})`;
    maps.set(element, [a, b, c]);
  }

  function draw() {
    set(now);
    scene.updateMatrixWorld(true);
    const lit = smooth(clamp((now.angle - 30) / 60, 0, 1));
    book.spill.color.setRGB(0.13, 0.082, 0.045).lerp(DIM, now.dark).multiplyScalar(lit);
    if (shadowAt === null || Math.abs(shadowAt - now.angle) > 0.3) { renderer.shadowMap.needsUpdate = true; shadowAt = now.angle; }
    fit(mac, book.screen, DISPLAY.w, DISPLAY.h);
    fit(phone, hand.screen, GLASS.w, GLASS.h);
    renderer.render(scene, camera);
    stage.dataset.solid = "";
  }

  /* The lid opens while the stage comes up the page. After that the two only lean a little. */
  function aim() {
    if (still.matches) return Object.assign(pose, { angle: OPEN, yaw: 0, pitch: 0 });
    const box = stage.getBoundingClientRect(), all = stage.parentElement.getBoundingClientRect();
    const come = smooth(clamp((0.8 - box.top / innerHeight) / 0.68, 0, 1));
    const through = clamp(-all.top / Math.max(1, all.height - innerHeight), 0, 1);
    pose.angle = NEARLY_SHUT + (OPEN - NEARLY_SHUT) * come;
    pose.yaw = left + 2.5 * Math.sin(through * Math.PI * 2) - 5 * (1 - come);
    pose.pitch = top;
  }
  let before = 0;
  function tick(t) {
    id = 0;
    if (!on || lost || !w) return;
    const keep = still.matches ? 0 : Math.exp(-Math.min(250, t - before) / 130);
    before = t;
    // A finger on the phone holds it where it is.
    if (!down) aim();
    let more = 0;
    for (const n in pose) { now[n] = pose[n] + (now[n] - pose[n]) * keep; more += Math.abs(now[n] - pose[n]); }
    if (more < 0.01) Object.assign(now, pose);
    draw();
    if (more >= 0.01) ask();
  }
  const ask = () => { if (!id && on) id = requestAnimationFrame(tick); };

  const quit = new AbortController(), { signal } = quit;
  const fresh = () => { layout(); aim(); Object.assign(now, pose); draw(); ready(); };
  addEventListener("scroll", ask, { passive: true, signal });
  addEventListener("pointermove", (e) => {
    if (!hover.matches || e.pointerType !== "mouse" || down) return;
    left = (e.clientX / innerWidth - 0.5) * 5; top = (e.clientY / innerHeight - 0.5) * 3;
    ask();
  }, { passive: true, signal });
  phone.addEventListener("pointerdown", () => { down++; }, { signal });
  for (const n of ["pointerup", "pointercancel"]) addEventListener(n, () => { down = 0; ask(); }, { signal });
  still.addEventListener("change", ask, { signal });
  canvas.addEventListener("webglcontextlost", (e) => {
    e.preventDefault(); lost = true;
    delete stage.dataset.solid;
    for (const el of [mac, phone]) for (const n of ["transform", "width", "height", "borderRadius"]) el.style[n] = "";
    maps.clear(); ready();
  }, { signal });
  canvas.addEventListener("webglcontextrestored", () => { lost = false; light = room(renderer); scene.environment = light.texture; shadowAt = null; fresh(); }, { signal });
  const size = new ResizeObserver(() => { if (!lost && (stage.clientWidth !== w || stage.clientHeight !== h)) fresh(); });
  stage.dataset.solid = "";
  fresh();
  size.observe(stage);
  const eye = new IntersectionObserver(([e]) => { on = e.isIntersecting; before = performance.now(); ask(); }, { rootMargin: "20%" });
  eye.observe(stage);

  return {
    /* Whether the Mac's screen is dark. */
    dark(is) { if (pose.dark !== +is) { pose.dark = +is; ask(); } },
    local(element, x, y) {
      const map = maps.get(element);
      if (!map) return null;
      const box = stage.getBoundingClientRect(), [a, b, c] = map, px = x - box.left, py = y - box.top;
      // a, b and c are the columns of the map from the page to the glass. This solves it backward.
      const m1 = a[0] - px * a[2], m2 = b[0] - px * b[2], m3 = px * c[2] - c[0];
      const n1 = a[1] - py * a[2], n2 = b[1] - py * b[2], n3 = py * c[2] - c[1], det = m1 * n2 - m2 * n1;
      return { x: (m3 * n2 - m2 * n3) / det, y: (m1 * n3 - m3 * n1) / det };
    },
  };
}
