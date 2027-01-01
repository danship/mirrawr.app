/* What is on the demonstration Mac: a 3D project, the study it follows, and the agent between them.
   The study, its numbers and the agent are invented. Distance, rise and time agree with each other. */
const leaps = [
  ["K-07", "Mopane", 9.0, 1.6], ["K-12", "Mopane", 8.4, 1.5], ["R-03", "River", 9.6, 1.8], ["R-09", "River", 7.9, 1.3],
  ["K-15", "Mopane", 8.8, 1.7], ["S-02", "Salt pan", 9.3, 1.4], ["S-05", "Salt pan", 10.1, 1.9], ["R-11", "River", 8.1, 1.6],
  ["K-19", "Mopane", 9.2, 1.7], ["S-08", "Salt pan", 9.9, 1.5], ["R-14", "River", 8.6, 1.4], ["K-21", "Mopane", 9.4, 1.9],
  ["S-11", "Salt pan", 8.9, 1.6], ["R-17", "River", 8.8, 1.5],
].map(([id, herd, far, rise], i) => {
  const time = 2 * Math.sqrt(2 * rise / 9.81), angle = Math.atan(4 * rise / far) * 180 / Math.PI;
  return { id, herd, far, rise, time, angle, speed: Math.hypot(far / time, 9.81 * time / 2), day: 27 - Math.floor(i / 2) };
});
const arc = (far, rise, x, y, s) => `M${x} ${y}Q${(x + far * s / 2).toFixed(1)} ${(y - rise * 2 * s).toFixed(1)} ${(x + far * s).toFixed(1)} ${y}`;
const spark = (seed, w = 74, h = 20) => {
  let d = "", v = 0.5;
  for (let i = 0; i <= 18; i++) { v += (Math.sin(seed * 9.1 + i * 2.3) + Math.sin(seed * 3.7 + i * 0.9)) * 0.13; v = Math.min(0.95, Math.max(0.05, v)); d += `${i ? "L" : "M"}${(i * w / 18).toFixed(1)} ${(h - v * h).toFixed(1)}`; }
  return `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><path d="${d}"/></svg>`;
};
const swing = (phase, size, w = 142, h = 62) => {
  let d = "";
  for (let i = 0; i <= 40; i++) { const t = i / 40, y = h / 2 - size * (Math.sin(t * 6.3 + phase) + 0.4 * Math.sin(t * 12.6 + phase * 2)); d += `${i ? "L" : "M"}${(t * w).toFixed(1)} ${y.toFixed(1)}`; }
  return `<svg viewBox="0 0 ${w} ${h}"><path class="air" d="M${w * 0.24} 0h${w * 0.56}v${h}h-${w * 0.56}z"/><path class="grid" d="M0 ${h / 2}h${w}"/><path class="band" d="${d}"/><path class="mean" d="${d}"/></svg>`;
};
const S = 49, X = 14, Y = 205;
const study = `<div class="site">
<div class="top-line"><b>Open Field</b><span class="on">Motion lab</span><span>Herds</span><span>Papers</span><span>Data</span><i>Live, 9:41</i></div>
<div class="wide">
  <h4>Impala clear nine meters without slowing down</h4>
  <p class="by">14 leaps, 3 herds. Filmed at 240 frames a second. Updated 28 December 2026.</p>
  <figure><svg viewBox="0 0 520 236"><path class="grid" d="M14 156h500M14 107h500M14 58h500M112 20v185M210 20v185M308 20v185M406 20v185M504 20v185"/>
    ${leaps.slice(1).map((l) => `<path class="one" d="${arc(l.far, l.rise, X, Y, S)}"/>`).join("")}<path class="best" d="${arc(9, 1.6, X, Y, S)}"/>
    <path class="axis" d="M14 205h500"/><path class="mark" d="M${X + 4.5 * S} ${Y - 1.6 * S}V${Y}"/><circle cx="${X + 4.5 * S}" cy="${Y - 1.6 * S}" r="5"/>
    <text x="${X + 4.5 * S + 12}" y="${Y - 1.6 * S - 12}" class="big">1.6 m</text><text x="${X + 4.5 * S + 9}" y="${Y - 26}">0.57 s to the top</text><text x="44" y="${Y - 9}">35°</text>
    <text x="14" y="226">0 m</text><text x="200" y="226">4</text><text x="396" y="226">8</text><text x="484" y="226">10 m</text><text x="18" y="52">3 m</text></svg>
    <figcaption>Path of the body. The bright line is K-07.</figcaption></figure>
  <dl><div><dt>Distance</dt><dd>9.0 m</dd></div><div><dt>Rise</dt><dd>1.6 m</dd></div><div><dt>Take-off</dt><dd>35°</dd></div><div><dt>In the air</dt><dd>1.13 s</dd></div><div><dt>Speed</dt><dd>9.7 m/s</dd></div></dl>
  <p>The hind legs do the work. They leave the ground last, 40 ms apart, and then trail until the body is at its highest. The forelegs stay folded until 0.3 s before they land.</p>
  <h5>Joints through the leap</h5>
  <div class="joints">${[["Hip", 0.4, 15], ["Knee", 1.5, 19], ["Hock", 2.4, 17], ["Shoulder", 3.2, 12], ["Elbow", 4.1, 18], ["Neck", 5.2, 8]].map(([n, p, s]) => `<div><b>${n}</b>${swing(p, s)}</div>`).join("")}</div>
  <h5>Every leap</h5>
  <table><thead><tr><th>Animal</th><th>Herd</th><th>Dec</th><th>Far, m</th><th>Rise, m</th><th>Angle</th><th>Air, s</th><th>m/s</th></tr></thead><tbody>${leaps.map((l, i) => `<tr${i ? "" : ' class="on"'}><td>${l.id}</td><td>${l.herd}</td><td>${l.day}</td><td>${l.far.toFixed(1)}</td><td>${l.rise.toFixed(1)}</td><td>${l.angle.toFixed(0)}°</td><td>${l.time.toFixed(2)}</td><td>${l.speed.toFixed(1)}</td></tr>`).join("")}</tbody></table>
  <h5>What to copy in an animation</h5>
  <p>Keep the path of the body a true arc, and let gravity set the time. At 24 frames a second the animal is in the air for 27 frames. Most drawn leaps hang too long at the top.</p>
</div>
<div class="more">
  <h5>Herds now</h5>
  <svg class="map" viewBox="0 0 300 190"><path class="land" d="M-5 40C40 20 90 62 140 44s90-36 170-10M-5 78c60-22 92 30 150 12s100-40 160-14M-5 120c50-16 84 24 140 12s110-30 170-6M-5 160c60-18 100 22 160 8s90-20 150-6"/><path class="river" d="M-5 138C50 120 70 80 130 92s80 62 175 26"/>
    <path class="walk" d="M40 60l18 8 12-6 20 14 16-2 12 12"/><path class="walk" d="M196 150l-14-12 4-14-18-8 2-12"/><path class="walk" d="M262 44l-16 10-4 14-18 2"/><circle cx="118" cy="86" r="6"/><circle cx="170" cy="104" r="6"/><circle cx="224" cy="70" r="6"/><text x="126" y="80">Mopane</text><text x="180" y="116">River</text><text x="222" y="58">Salt pan</text></svg>
  <ul class="herds">${[["Mopane", 41, "grazing", 1], ["River", 26, "at the water", 2], ["Salt pan", 33, "moving north", 3]].map(([n, c, w, s]) => `<li><b>${n}</b><span>${c}, ${w}</span>${spark(s)}</li>`).join("")}</ul>
  <h5>Today</h5>
  <ul class="news"><li><time>9:32</time>Salt pan herd crosses the east track</li><li><time>8:50</time>K-07 leaps a dry channel, 8.7 m</li><li><time>7:15</time>First rain since 3 December, 4 mm</li><li><time>6:02</time>Two new fawns counted at the river</li><li><time>5:40</time>Camera 6 is back after a storm</li></ul>
  <h5>Weather</h5>
  <ul class="sky"><li>31°<span>Now</span></li><li>34°<span>12</span></li><li>35°<span>15</span></li><li>29°<span>18</span></li><li>22°<span>21</span></li></ul>
  <h5>Get the data</h5>
  <ul class="files"><li>leaps.csv<span>14 rows</span></li><li>joints.csv<span>19,320 rows</span></li><li>K-07.fbx<span>8.2 MB</span></li><li>paths.geojson<span>3 herds</span></li></ul>
  <h5>Read next</h5>
  <ul class="news"><li>Why springbok bounce</li><li>Hooves on wet clay</li><li>How a herd picks a direction</li></ul>
</div></div>`;

const play = '<svg viewBox="0 0 24 24"><path d="M7 4.500v15l12.500-7.500Z"/></svg>';
const agent = `<div class="talk">
  <p class="me">Make the leap in Blender match the study.</p>
  <ul class="did"><li><b>Read the study</b><span>Open Field, 14 leaps</span></li><li><b>Measured your scene</b><span>leap_07.blend, 48 frames</span></li><li><b>Moved 6 keys</b><span>Body, hind legs and neck</span></li></ul>
  <table><thead><tr><th></th><th>Yours</th><th>Study</th><th>Now</th></tr></thead><tbody><tr><td>Take-off</td><td>28°</td><td>35°</td><td>35°</td></tr><tr><td>Rise</td><td>1.2 m</td><td>1.6 m</td><td>1.6 m</td></tr><tr><td>In the air</td><td>0.99 s</td><td>1.13 s</td><td>1.13 s</td></tr></tbody></table>
  <p>The render is finished. The body now follows K-07.</p>
  <div class="card"><div class="film render"></div><button class="go" type="button" tabindex="-1">${play}<span>Play</span></button><small>leap_07, 48 frames</small></div>
  <p class="next">Next, I can add dust where the hooves land.</p>
  <div class="ask">Ask about the study or the scene</div></div>`;

const keys = { Body: [1, 8, 12, 25, 39, 48], Neck: [1, 10, 20, 33, 48], "Foreleg L": [1, 7, 11, 17, 32, 40, 48], "Foreleg R": [1, 7, 12, 18, 33, 41, 48], "Hind leg L": [1, 9, 13, 22, 36, 44, 48], "Hind leg R": [1, 9, 14, 23, 37, 45, 48], Tail: [1, 14, 30, 48] };
const blender = `<div class="b3d">
  <div class="b-top"><b>File</b><b>Edit</b><b>Render</b><b>Window</b><b>Help</b><i>Layout</i><i>Modeling</i><i>Shading</i><i class="on">Animation</i><i>Rendering</i><span>Scene</span></div>
  <div class="b-view"><div class="film view"></div><div class="b-head"><i>Object Mode</i><b>View</b><b>Select</b><b>Add</b><b>Object</b><span><i class="on"></i><i></i><i></i></span></div>
    <div class="b-tools">${["M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3", "M5 5l6 15 2-6 6-2Z", "M19 12a7 7 0 1 1-3-5.700M16 2v5h5", "M4 20 20 4M13 4h7v7M4 13v7h7", "M4 20l4-1L20 7l-3-3L5 16Z", "M3 15 15 3l6 6L9 21ZM7 11l2 2M10 8l3 3M13 5l2 2"].map((d, i) => `<i${i ? "" : ' class="on"'}><svg viewBox="0 0 24 24"><path d="${d}"/></svg></i>`).join("")}</div>
    <small>User Perspective<br>(<em class="f-now">48</em>) Collection | Impala</small>
    <svg class="b-gizmo" viewBox="0 0 80 80"><path stroke="#f0455c" d="M40 40 68 48"/><path stroke="#7fbf2a" d="M40 40 22 52"/><path stroke="#3f8cf0" d="M40 40V12"/><circle cx="68" cy="48" r="8" fill="#f0455c"/><circle cx="22" cy="52" r="8" fill="#7fbf2a"/><circle cx="40" cy="12" r="8" fill="#3f8cf0"/><text x="65" y="52">X</text><text x="19" y="56">Y</text><text x="37" y="16">Z</text></svg></div>
  <div class="b-side"><div class="b-tree"><b>Scene Collection</b>${[["Impala", 1, "o", "on"], ["Impala_Rig", 2, "b"], ["Impala_Body", 2, "o"], ["Impala_Horns", 2, "o"], ["Savanna", 1, "c"], ["Dry_Grass", 2, "o"], ["Acacias", 1, "c"], ["Camera_Render", 1, "v"], ["Sun_Low", 1, "l"]].map(([n, d, k, on = ""]) => `<span class="${on}" style="--d:${d}"><i class="${k}"></i>${n}</span>`).join("")}</div>
    <div class="b-props"><b>Impala</b><label>Location X<span>4.64 m</span></label><label>Y<span>0 m</span></label><label>Z<span class="f-high">2.48 m</span></label><label>Rotation Y<span>-4.2°</span></label><label>Scale<span>1.000</span></label><b>Motion Paths</b><label>Frame Start<span>1</span></label><label>End<span>48</span></label><label>Step<span>1</span></label><b>Output</b><label>Resolution X<span>1280 px</span></label><label>Y<span>720 px</span></label><label>Frame Rate<span>24 fps</span></label></div></div>
  <div class="b-time"><div class="b-play"><i>Dope Sheet</i><b>View</b><b>Select</b><b>Key</b><button class="go" type="button" tabindex="-1">${play}</button><span><em class="f-now">48</em></span><span>Start 1</span><span>End 48</span></div>
    <div class="b-keys"><div class="b-names"><span>Summary</span>${Object.keys(keys).map((n) => `<span>${n}</span>`).join("")}</div><div class="b-rows"><div class="b-rule">${[1, 8, 16, 24, 32, 40, 48].map((n) => `<u style="--k:${n}">${n}</u>`).join("")}</div>${[[...new Set(Object.values(keys).flat())], ...Object.values(keys)].map((row, i) => `<div>${row.map((k) => `<u style="--k:${k}"${i === 1 && [8, 12, 25, 39].includes(k) ? ' class="on"' : ""}></u>`).join("")}</div>`).join("")}<div class="b-head-line"><em class="f-now">48</em></div></div></div></div>
  <div class="b-foot"><span>Select</span><span>Pan View</span><span>Animation</span><em>leap_07 | Verts 88,068 | 5.3.0</em></div></div>`;

const win = (name, title, page) => `<div class="win ${name}" data-win="${name}"><header>${title}</header><div class="page">${page}</div></div>`;
export const world = `<div class="wall"></div>
<div class="menu"><b></b><span>File</span><span>Edit</span><span>View</span><span>Window</span><span>Help</span><span>Mon 28 Dec&ensp;9:41</span></div>
${win("agent", "Leap study", agent)}${win("blender", "leap_07.blend", blender)}${win("study", "Open Field: Motion lab", study)}
<div class="dock"></div>
<div class="lock"><small>Mon 28 Dec&ensp;9:41</small><svg width="80" height="80" viewBox="0 0 24 24"><path d="M12 1a11 11 0 1 0 0 22 11 11 0 0 0 0-22Zm0 5a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm0 15a9 9 0 0 1-6.600-2.900c1-2 3.700-3.100 6.600-3.100s5.600 1.100 6.600 3.100A9 9 0 0 1 12 21Z"/></svg><b>Robin</b><span>Enter Password</span></div>
<div class="point"><div class="ring"></div><svg width="40" height="55" viewBox="0 0 22 30"><path d="M1 1v22l5-5 4 9 4-2-4-8h8z"/></svg></div>`;
export const SIZE = { w: 1920, h: 1080 };
export const names = { agent: "Scout", blender: "Blender", study: "Savanna" };
export const FRAMES = 48;
