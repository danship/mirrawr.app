/* The Mac and the phone of the demonstration, as solid things.

   The two screens stay what they were: live pages that a finger can work. This draws everything
   around them. A clear canvas lies over the page, and each screen in it is a hole, so the page
   below shows through, under a little of the room's reflection. The pages are set into the holes
   by the same camera that draws the bodies.

   One unit is a centimetre of the display, and the whole desk is then made half as large. The camera
   looks along -Z at the middle of the stage. The display is a Studio Display XDR on its stand that
   tilts and rises, and beside it stands a Mac mini.

   start(stage, { mac, phone, ready }) gives local(element, x, y), which turns a place on the
   glass into a place on the page behind it, and dark(is) for a locked Mac. ready is called when
   the pages have moved. */
import * as THREE from "./three.js";
import { TURN, PHONE, GLASS, clamp, smooth, plate, slab, extruded, drawing, glow, room, materials, put, handset } from "./solids.js";

const FAR = 104;            // from the camera to the middle of the Mac
const HALF = 0.5;
const SHOWN = { w: 62.3, h: 36.2, d: 2.1, r: 0.95 }, DISPLAY = { w: 59.77, h: 33.62 };
const FLOOR = 11.4;         // from the desk to the lowest edge of the display
const TILT = 3, LOW = -16;  // how the display leans back, and how it starts
const DIM = new THREE.Color(0.045, 0.045, 0.047); // the light of a locked screen

function desk(m) {
  const all = new THREE.Group(), head = new THREE.Group(), { w, h, d, r } = SHOWN;
  const silver = new THREE.MeshPhysicalMaterial({ color: 0xa9abaf, metalness: 1, roughness: 0.38 });
  const shadow = new THREE.MeshStandardMaterial({ color: 0x6d6f73, metalness: 1, roughness: 0.5 });
  // The stand: a foot on the desk, a post, and an arm that holds the display at its middle.
  put(all, slab(19.4, 20.4, 0.62, 0.9, 0.1), silver, [0, 0, -2.2], true);
  put(all, new THREE.RoundedBoxGeometry(19.4, 24, 1.1, 4, 0.3), silver, [0, 12.1, -9.4], true);
  put(all, new THREE.RoundedBoxGeometry(11, 7.4, 6, 4, 0.4), shadow, [0, 26, -6.4]);
  head.position.set(0, FLOOR + h / 2, 0); all.add(head);
  put(head, extruded(plate(w - 0.3, h - 0.3, r - 0.1), d, 0.15, 6), silver, [0, 0, -d], true);
  put(head, new THREE.ShapeGeometry(plate(w - 0.34, h - 0.34, r - 0.16), 24), m.glass, [0, 0, 0.012]);
  const screen = put(head, new THREE.ShapeGeometry(plate(DISPLAY.w, DISPLAY.h, 0.12), 12), m.macWindow, [0, 0, 0.03]);
  put(head, new THREE.CircleGeometry(0.16, 24), new THREE.MeshBasicMaterial({ color: 0x0b0e16 }), [0, h / 2 - 0.66, 0.03]);

  // Mac mini: 12.7 wide, 5 high, on a round foot, with its two ports, a jack and a light in front.
  const mini = new THREE.Group(); mini.position.set(21.6, 0, 4.4); mini.rotation.y = -6 * TURN; all.add(mini);
  put(mini, new THREE.CylinderGeometry(5.1, 4.9, 0.5, 64), m.rubber, [0, 0.25, 0]);
  put(mini, slab(12.7, 12.7, 4.6, 2.9, 0.16), silver, [0, 0.42, 0], true);
  const port = (x, w, h) => put(mini, new THREE.ShapeGeometry(plate(w, h, h / 2), 12), m.dark, [x, 2.1, 6.356]);
  port(-2.3, 0.86, 0.3); port(-0.9, 0.86, 0.3); port(1.9, 0.36, 0.36);
  put(mini, new THREE.CircleGeometry(0.07, 16), new THREE.MeshBasicMaterial({ color: 0xf4f2ec }), [3.1, 2.1, 6.358]);

  // What the screen throws on the desk before it.
  const fall = drawing(256, 256, (c) => {
    const image = c.createImageData(256, 256);
    for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
      const u = (x - 128) / 128, v = y / 256, at = (x + y * 256) * 4;
      const lit = 255 * (Math.exp(-v * 3.1) * smooth(clamp(v * 5, 0, 1)) * (1 - v) * Math.max(0, 1 - u * u) ** 1.4) ** 1.1;
      image.data.fill(255, at, at + 3); image.data[at + 3] = lit + Math.random() * 0.9;
    }
    c.putImageData(image, 0, 0);
  });
  const spill = put(all, new THREE.PlaneGeometry(74, 34), new THREE.MeshBasicMaterial({ color: 0x000000, map: fall, transparent: true, depthWrite: false }), [0, 0.01, 12]);
  spill.rotation.x = -Math.PI / 2;
  return { all, head, screen, spill: spill.material };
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
  const mac_ = desk(m), hand = handset(m);
  const table = new THREE.Group(), held = new THREE.Group();
  table.add(mac_.all); table.scale.setScalar(HALF); held.add(hand.all); scene.add(table, held);

  // Under the Mac it is dark, and in front of it lies some of the screen's light.
  const shade = new THREE.Mesh(new THREE.PlaneGeometry(110, 70), new THREE.MeshBasicMaterial({ color: 0x020202, transparent: true, depthWrite: false, alphaMap: glow([[0, 255], [0.5, 225], [0.72, 110], [0.88, 25], [1, 0]]) }));
  shade.rotation.x = -Math.PI / 2; shade.position.y = -0.1; shade.renderOrder = -1;
  table.add(shade);

  const key = new THREE.DirectionalLight(0xfff6ea, 1.5);
  key.position.set(-24, 46, 34); key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024); key.shadow.radius = 6; key.shadow.bias = -0.0006; key.shadow.normalBias = 0.04;
  Object.assign(key.shadow.camera, { left: -34, right: 34, top: 34, bottom: -34, near: 5, far: 130 });
  scene.add(key);

  let w = 0, h = 0, k = 1, top = 0, left = 0;
  const pose = { angle: TILT, yaw: 0, pitch: 0, dark: 0 }, now = { ...pose };
  const maps = new Map();
  let base = null, id = 0, on = false, down = 0, lost = false, shadowAt = null;

  const set = (p) => {
    mac_.head.rotation.x = -p.angle * TURN;
    table.rotation.set((7 + p.pitch) * TURN, (base.macYaw + p.yaw) * TURN, 0);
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
    set({ angle: TILT, yaw: 0, pitch: 0 });
    table.position.set(0, 0, 0); k = (area.r - area.l) / 33;
    const x = SHOWN.w / 2, y = SHOWN.h / 2, corners = [];
    for (const sx of [-x, x]) for (const sy of [-y, y]) corners.push([mac_.head, sx, sy, 0]);
    for (const sx of [-10, 28.5]) corners.push([mac_.all, sx, 0, 11]);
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
    const lit = smooth(clamp((now.angle - LOW) / (TILT - LOW), 0, 1));
    mac_.spill.color.setRGB(0.13, 0.082, 0.045).lerp(DIM, now.dark).multiplyScalar(lit);
    if (shadowAt === null || Math.abs(shadowAt - now.angle) > 0.3) { renderer.shadowMap.needsUpdate = true; shadowAt = now.angle; }
    fit(mac, mac_.screen, DISPLAY.w, DISPLAY.h);
    fit(phone, hand.screen, GLASS.w, GLASS.h);
    renderer.render(scene, camera);
    stage.dataset.solid = "";
  }

  /* The display looks up while the stage comes up the page. After that the two only lean a little. */
  function aim() {
    if (still.matches) return Object.assign(pose, { angle: TILT, yaw: 0, pitch: 0 });
    const box = stage.getBoundingClientRect(), all = stage.parentElement.getBoundingClientRect();
    const come = smooth(clamp((0.8 - box.top / innerHeight) / 0.68, 0, 1));
    const through = clamp(-all.top / Math.max(1, all.height - innerHeight), 0, 1);
    pose.angle = LOW + (TILT - LOW) * come;
    pose.yaw = left + 2.5 * Math.sin(through * Math.PI * 2) - 14 * (1 - come);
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
