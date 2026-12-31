/* What the page's devices are made of: their shapes, their materials, the light they stand in, and
   the two iPhones. One unit is a centimetre. */
import * as THREE from "./three.js";

export const TURN = Math.PI / 180;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (v) => v * v * (3 - 2 * v);


export const PHONE = { w: 7.19, h: 15.0, d: 0.88, r: 1.2, rim: 0.105, bezel: 0.145 };
export const GLASS = { w: PHONE.w - 2 * (PHONE.rim + PHONE.bezel), h: PHONE.h - 2 * (PHONE.rim + PHONE.bezel), r: PHONE.r - PHONE.rim - PHONE.bezel };

export function rounded(target, x, y, w, h, radius) {
  const r = Math.min(radius, w / 2, h / 2);
  target.moveTo(x + r, y);
  target.lineTo(x + w - r, y); target.absarc(x + w - r, y + r, r, -Math.PI / 2, 0, false);
  target.lineTo(x + w, y + h - r); target.absarc(x + w - r, y + h - r, r, 0, Math.PI / 2, false);
  target.lineTo(x + r, y + h); target.absarc(x + r, y + h - r, r, Math.PI / 2, Math.PI, false);
  target.lineTo(x, y + r); target.absarc(x + r, y + r, r, Math.PI, Math.PI * 1.5, false);
  return target;
}
export const plate = (w, h, r) => rounded(new THREE.Shape(), -w / 2, -h / 2, w, h, r);

/* A phone's corners start to turn earlier than an arc does, and turn more slowly. r is one radius,
   or four: top right, top left, bottom left, bottom right. */
export function soft(w, h, r) {
  const shape = new THREE.Shape(), steps = 20, radii = [r].flat();
  [[1, 1, 0], [-1, 1, 1], [-1, -1, 0], [1, -1, 1]].forEach(([sx, sy, back], c) => {
    const reach = Math.min((radii[c] ?? radii[0]) * 1.28, w / 2);
    for (let i = 0; i <= steps; i++) {
      const a = (back ? steps - i : i) / steps * Math.PI / 2, n = 2 / 2.55;
      const x = sx * (w / 2 - reach + reach * Math.cos(a) ** n), y = sy * (h / 2 - reach + reach * Math.sin(a) ** n);
      if (c || i) shape.lineTo(x, y); else shape.moveTo(x, y);
    }
  });
  return shape;
}

export function extruded(shape, thick, bevel, segments = 5) {
  const g = new THREE.ExtrudeGeometry(shape, { depth: thick - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: segments, curveSegments: 20 });
  g.translate(0, 0, bevel);
  return g;
}
/* A flat slab with its underside at y = 0. The bevel is inside the width and depth. */
export function slab(w, d, thick, r, bevel, hole) {
  const shape = plate(w - bevel * 2, d - bevel * 2, r - bevel);
  if (hole) shape.holes.push(rounded(new THREE.Path(), hole.x - hole.w / 2, -hole.z - hole.d / 2, hole.w, hole.d, hole.r));
  return extruded(shape, thick, bevel).rotateX(-Math.PI / 2);
}

export function drawing(w, h, draw, space = THREE.NoColorSpace) {
  const canvas = document.createElement("canvas");
  canvas.width = w; canvas.height = h;
  draw(canvas.getContext("2d"), w, h);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = space; texture.anisotropy = 8;
  return texture;
}
export const glow = (stops) => drawing(256, 256, (c) => {
  const g = c.createRadialGradient(128, 128, 0, 128, 128, 128);
  for (const [at, v] of stops) g.addColorStop(at, `rgb(${v},${v},${v})`);
  c.fillStyle = g; c.fillRect(0, 0, 256, 256);
});

/* A dark studio: a wide soft box above, a tall one at each side, and a low one behind the camera. */
export function room(renderer) {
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

/* Glass over a screen. It keeps the reflection and clears the rest, so the page shows through. */
export function window_(options) {
  const m = new THREE.MeshPhysicalMaterial({ color: 0x000000, transparent: true, blending: THREE.NoBlending, ...options });
  m.onBeforeCompile = (s) => {
    // Only the room shows in it. A lamp would leave a spot on the page.
    s.fragmentShader = s.fragmentShader.replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\nreflectedLight.directSpecular = vec3(0.);").replace("#include <dithering_fragment>", "gl_FragColor.a = clamp(max(max(gl_FragColor.r, gl_FragColor.g), gl_FragColor.b), 0., 1.);");
  };
  return m;
}

export function materials() {
  const grain = drawing(256, 256, (c, w, h) => {
    const image = c.createImageData(w, h);
    for (let i = 0; i < image.data.length; i += 4) { image.data.fill(205 + Math.random() * 50, i, i + 3); image.data[i + 3] = 255; }
    c.putImageData(image, 0, 0);
  });
  grain.wrapS = grain.wrapT = THREE.RepeatWrapping; grain.repeat.set(0.25, 0.25);
  const metal = (color, roughness, more) => new THREE.MeshPhysicalMaterial({ color, metalness: 1, roughness, ...more });
  const plain = (color, roughness, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const over = { blending: THREE.NormalBlending, premultipliedAlpha: true, depthWrite: false };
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
    hingeCover: metal(0x9d968c, 0.42),
    duoWindow: window_({ roughness: 0.1, envMapIntensity: 0.32, ...over }),
    phoneWindow: window_({ roughness: 0.08, envMapIntensity: 0.36 }),
  };
}

export const put = (parent, geometry, material, at = [0, 0, 0], cast) => {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(...at); m.castShadow = m.receiveShadow = !!cast;
  parent.add(m);
  return m;
};

export function handset(m) {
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


/* A picture on a screen, x and y from the middle of the mesh. part says which part of the
   picture's width is in it. The glass over it lets the picture through. */
export function picture(parent, shape, texture, glass, at, [from, to] = [0, 1]) {
  const g = new THREE.ShapeGeometry(shape, 24), p = g.attributes.position, uv = g.attributes.uv;
  g.computeBoundingBox();
  const { min, max } = g.boundingBox;
  for (let i = 0; i < p.count; i++) uv.setXY(i, from + (to - from) * (p.getX(i) - min.x) / (max.x - min.x), (p.getY(i) - min.y) / (max.y - min.y));
  const screen = put(parent, g, new THREE.MeshBasicMaterial({ map: texture, toneMapped: false }), at);
  put(screen, g, glass, [0, 0, 0.004]);
  return screen;
}

/* iPhone Duo, in centimetres. Open it is 16.46 by 11.78 by 0.52, and folded 8.41 by 11.78 by 1.13.
   The outer screen has corners of 8 points at the hinge and 59 on the other side. The inner one has
   55 all round. A point is 1/60 cm.

   The right half stays. The left half turns on the hinge and lies on top of it, and its back is the
   outer screen. fold(0) is open and fold(180) is folded. */
export const DUO = { w: 16.46, h: 11.78, folded: 8.41 };
export function duo(m, { inner, outer }) {
  const all = new THREE.Group(), left = new THREE.Group(), right = new THREE.Group(), spine = new THREE.Group();
  const w = DUO.w / 2, h = DUO.h, d = 0.52, gap = 0.045, b = 0.13, big = 1.22, small = 0.2;
  const point = 1 / 60, seen = { w: 15.77 / 2, h: 11.09 }, front = { w: 7.77, h: 11.3 };
  for (const g of [left, right, spine]) { g.position.z = gap; all.add(g); }
  for (const [half, side] of [[left, -1], [right, 1]]) {
    const corners = (r, q) => (side > 0 ? [r, q, q, r] : [q, r, r, q]);
    put(half, extruded(soft(w - b * 2, h - b * 2, corners(big - b, small - b)), d, b, 7), m.titanium, [side * w / 2, 0, -d - gap], true);
    put(half, new THREE.ShapeGeometry(soft(w - 0.1, h - 0.2, corners(big - 0.1, 0.02))), m.face, [side * (w - 0.1) / 2, 0, 0.003 - gap]);
    if (inner) picture(half, soft(seen.w, seen.h, corners(55 * point, 0.001)), inner, m.duoWindow, [side * seen.w / 2, 0, 0.008 - gap], side > 0 ? [0.5, 1] : [0, 0.5]);
    for (const y of [-1, 1]) put(half, new THREE.RoundedBoxGeometry(0.1, 0.02, d - 0.06, 1, 0.004), m.seam, [side * (w - 1.9), y * (h / 2 - 0.006), -d / 2 - gap]);
  }
  // The buttons are on the half that stays: volume above, and the side button on the edge.
  for (const x of [w - 3.2, w - 4.75]) put(right, new THREE.RoundedBoxGeometry(1.25, 0.1, 0.24, 4, 0.045), m.titanium, [x, h / 2, -d / 2 - gap]);
  put(right, new THREE.RoundedBoxGeometry(0.1, 1.7, 0.24, 4, 0.045), m.titanium, [w, 2.6, -d / 2 - gap]);
  put(right, new THREE.RoundedBoxGeometry(0.03, 1.6, 0.26, 4, 0.012), m.seam, [w, -1.6, -d / 2 - gap]);
  // The back of the left half. From behind, its left is the hinge.
  const cover = new THREE.Group();
  cover.position.set(0, 0, -d - gap); cover.rotation.y = Math.PI; left.add(cover);
  put(cover, extruded(soft(w - 0.24, h - 0.24, [big - 0.12, small, small, big - 0.12]), 0.05, 0.03, 4), m.face, [w / 2 + 0.02, 0, -0.02]);
  const middle = w - 0.24 - front.w / 2;
  if (outer) picture(cover, soft(front.w, front.h, [59 * point, 8 * point, 8 * point, 59 * point]), outer, m.duoWindow, [middle, 0, 0.034]);
  const eye = [middle + front.w / 2 - 0.8, front.h / 2 - 0.795];
  put(cover, new THREE.CircleGeometry(0.308, 40), new THREE.MeshBasicMaterial({ color: 0x000000 }), [...eye, 0.042]);
  put(cover, new THREE.CircleGeometry(0.11, 32), new THREE.MeshBasicMaterial({ color: 0x0b0e16 }), [...eye, 0.045]);
  // The hinge's cover is out of sight while the phone is open.
  put(spine, new THREE.RoundedBoxGeometry(0.12, h - 0.04, 2 * (d + gap) - 0.02, 6, 0.055), m.hingeCover, [-0.12, 0, 0], true);
  // The hinge is a little before the screen, so a half that turns also moves in, and no line shows.
  const fold = (angle) => { left.rotation.y = angle * TURN; left.position.x = 0.04 * Math.sin(angle * TURN) * (1 - angle / 180); spine.rotation.y = (angle / 2 - 90) * TURN; };
  fold(0);
  return { all, fold };
}
