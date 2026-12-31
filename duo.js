/* The iPhone Duo that folds and opens, as a solid thing.

   start(table, { inner, outer, open }) draws it over the table, with the two pictures on its
   screens. It gives a function that opens it or folds it. The flat Duo in the page stays for a
   browser that cannot draw this. */
import * as THREE from "./three.js";
import { TURN, DUO, clamp, smooth, room, materials, duo } from "./solids.js";

const FAR = 62, LONG = 1500;
const FOLDED = { fold: 180, yaw: 19, pitch: 6 }, OPENED = { fold: 9, yaw: -13, pitch: 8 };

export async function start(table, { inner, outer, open }) {
  const pictures = await Promise.all([inner, outer].map(async (image) => {
    const own = new Image();
    own.src = image.currentSrc || image.src;
    await own.decode();
    return own;
  }));
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const canvas = document.createElement("canvas");
  canvas.className = "solid"; canvas.setAttribute("aria-hidden", "true");
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(20, 1, 20, 120), m = materials();
  camera.position.z = FAR;
  let light = room(renderer);
  scene.environment = light.texture;
  const key = new THREE.DirectionalLight(0xfff6ea, 1.5);
  key.position.set(-24, 46, 34); scene.add(key);
  const [inside, outside] = pictures.map((image) => {
    const t = new THREE.CanvasTexture(image);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    return t;
  });
  const phone = duo(m, { inner: inside, outer: outside }), held = new THREE.Group();
  held.add(phone.all); scene.add(held);
  table.append(canvas);

  let w = 0, h = 0, id = 0, on = false, lost = false, now = open ? 1 : 0, from = now, to = now, begun = 0;
  const lean = () => {
    if (still.matches) return 0;
    const box = table.getBoundingClientRect();
    return clamp((box.top + box.height / 2) / innerHeight - 0.5, -0.7, 0.7);
  };
  function draw() {
    const mix = (a, b) => a + (b - a) * now, l = lean(), lift = Math.sin(now * Math.PI);
    phone.fold(mix(FOLDED.fold, OPENED.fold));
    // The folded phone is beside its hinge, so it moves to the middle.
    phone.all.position.set(-DUO.w / 4 * (1 - smooth(now)), 0, -0.55 * (1 - now));
    held.rotation.set((mix(FOLDED.pitch, OPENED.pitch) + l * 9) * TURN, (mix(FOLDED.yaw, OPENED.yaw) + l * 11 + lift * 7) * TURN, 0);
    renderer.render(scene, camera);
  }
  function layout() {
    w = table.clientWidth; h = table.clientHeight;
    const k = Math.min(w / (DUO.w * 1.1), h / (DUO.h * 1.22));
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 2));
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.fov = 2 * Math.atan(h / 2 / k / FAR) / TURN; camera.updateProjectionMatrix();
    draw();
  }
  function tick(t) {
    id = 0;
    if (!on || lost) return;
    if (now !== to) {
      begun ||= t;
      const part = still.matches ? 1 : clamp((t - begun) / LONG, 0, 1);
      now = part === 1 ? to : from + (to - from) * smooth(smooth(part) * 0.4 + part * 0.6);
    }
    draw();
    if (now !== to) ask();
  }
  const ask = () => { if (!id && on) id = requestAnimationFrame(tick); };

  layout();
  table.dataset.solid = "";
  new ResizeObserver(() => { if (!lost && (table.clientWidth !== w || table.clientHeight !== h)) layout(); }).observe(table);
  new IntersectionObserver(([e]) => { on = e.isIntersecting; ask(); }, { rootMargin: "20%" }).observe(table);
  addEventListener("scroll", ask, { passive: true });
  still.addEventListener("change", ask);
  canvas.addEventListener("webglcontextlost", (e) => { e.preventDefault(); lost = true; delete table.dataset.solid; });
  canvas.addEventListener("webglcontextrestored", () => { lost = false; light = room(renderer); scene.environment = light.texture; draw(); table.dataset.solid = ""; });
  return (is) => { from = now; to = is ? 1 : 0; begun = 0; ask(); };
}
