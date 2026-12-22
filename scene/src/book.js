// The book: a coverless ring of old leaves turning round a spine, under one clock that can be stopped.
// Day: aged paper with gilt edges in front of a drawn clock dial, in falling mist.
// Night: charred pages with red ink and red edges in smoke, torn now and then by a short glitch.
import * as THREE from "three";
import { drawFaces, FACES, COLS, ROWS } from "./pages.js";

const LEAVES = 40, R0 = .15, R1 = 1.3, H = 2.3;             // spine radius, leaf reach, leaf height
const BEND = 1, LINER = .014, HEM = .007;                    // how far a leaf curls round the spine; the gilt at its fore-edge, and along top and foot
const TAU = Math.PI * 2, TOP = 2.4, SPIN = .32;              // half the height of the air around it; radians a second
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const lerp = (a, b, m) => a + (b - a) * m;
const rand = (a, b) => a + Math.random() * (b - a);

export async function createBook({ stage, night, chapters, onFirstFrame, onLost }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.domElement.setAttribute("aria-hidden", "true");
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(32, 1, .1, 100);
  const coarse = matchMedia("(pointer: coarse)").matches;

  const words = document.getElementById("main").innerText.replace(/\s+/g, " ").trim().split(" ");
  const { map, glow } = await drawFaces(words, await new THREE.ImageLoader().loadAsync("assets/leaf.webp"));

  // ---- leaves. Old paper is never flat or square: each design has its own cockle and an uneven, hand-cut edge
  const surface = (ph) => (u, v) => {
    const cockle = u * (.05 * Math.sin(v * 5.3 + ph) + .02 * Math.sin(v * 13 + u * 7 + ph * 2));
    const ragged = 1 + u * u * (.012 * Math.sin(v * 37 + ph) + .008 * Math.sin(v * 91 + ph * 3));
    const r = (R0 + u * (R1 - R0)) * ragged, a = BEND * u * u + cockle;
    return [r * Math.cos(a), (v - .5) * H * (1 + .006 * Math.sin(u * 31 + ph)), r * Math.sin(a)];
  };
  // strips of a surface as one geometry; a turned strip faces the other way
  function strips(surf, list, uvOf = (u, v) => [u, v]) {
    const pos = [], uv = [], idx = [];
    for (const [u0, u1, v0, v1, nu, nv, turned] of list) {
      const base = pos.length / 3;
      for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
        const u = lerp(u0, u1, i / nu), v = lerp(v0, v1, j / nv);
        pos.push(...surf(u, v)); uv.push(...uvOf(u, v, turned));
      }
      for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
        const a = base + j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1;
        idx.push(...(turned ? [a, c, b, b, c, d] : [a, b, c, b, d, c]));
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const cell = (f, u, v) => [(f % COLS + .003 + u * .994) / COLS, 1 - (Math.floor(f / COLS) + 1 - (.003 + v * .994)) / ROWS];
  const paper = new THREE.MeshStandardMaterial({ map, emissiveMap: glow, roughness: .92 });
  const gilt = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: .32, metalness: .55 });
  const metal = new THREE.MeshStandardMaterial({ roughness: .35, metalness: .6 });
  const book = new THREE.Group(), sets = [];
  for (let f = 0; f < FACES; f++) {
    const surf = surface(f * 1.7 + .4), count = Math.ceil((LEAVES - f) / FACES), back = (f * 3 + 1) % 4;      // the back of every leaf is running text
    // both sides of the leaf are printed, so the back is a second sheet with its own page the right way round
    const pages = new THREE.InstancedMesh(strips(surf, [[0, 1, 0, 1, 14, 12], [0, 1, 0, 1, 14, 12, true]], (u, v, turned) => turned ? cell(back, 1 - u, v) : cell(f, u, v)), paper, count);
    const edges = new THREE.InstancedMesh(strips(surf, [[1, 1 + LINER, -HEM, 1 + HEM, 1, 12], [0, 1, 1, 1 + HEM, 14, 1], [0, 1, -HEM, 0, 14, 1]]), gilt, count);
    pages.frustumCulled = edges.frustumCulled = false;
    sets.push([pages, edges]); book.add(pages, edges);
  }
  book.add(new THREE.Mesh(new THREE.CylinderGeometry(R0, R0, H * .97, 16), metal));
  const tilt = new THREE.Group(); tilt.rotation.set(.16, 0, -.07); tilt.add(book); scene.add(tilt);

  // ---- the dial, drawn in line. Its numbers drift round, and both hands keep the reader's own time against them
  const dial = new THREE.Group();
  const rings = [0, 1, 2, 3].map((kind) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(5.3, 5.3), new THREE.MeshBasicMaterial({ map: dialTexture(kind), color: 0x8a6207, transparent: true, depthWrite: false }));
    m.position.z = kind * .01; dial.add(m); return m;
  });
  dial.position.z = -1.9; scene.add(dial);

  // ---- air: motes, falling streaks, smoke
  const soft = softTexture();
  const M = coarse ? 70 : 150, mote = new Float32Array(M * 3), moteV = [];
  for (let i = 0; i < M; i++) { const a = rand(0, TAU), r = rand(1.5, 3.2); mote.set([Math.cos(a) * r, rand(-TOP, TOP), Math.sin(a) * r], i * 3); moteV.push(rand(.05, .17)); }
  const moteGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(mote, 3));
  const moteMat = new THREE.PointsMaterial({ map: soft, transparent: true, opacity: .9, depthWrite: false });
  const K = coarse ? 36 : 80, streak = new Float32Array(K * 6), streakV = [];
  for (let i = 0; i < K; i++) {
    const a = rand(0, TAU), r = rand(.9, 3.4), y = rand(-TOP, TOP), x = Math.cos(a) * r, z = Math.sin(a) * r;
    streak.set([x, y, z, x, y - rand(.12, .34), z], i * 6); streakV.push(rand(.9, 1.9));
  }
  const streakGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(streak, 3));
  const streakMat = new THREE.LineBasicMaterial({ color: 0xa9803a, transparent: true, depthWrite: false });
  const motes = new THREE.Points(moteGeo, moteMat), streaks = new THREE.LineSegments(streakGeo, streakMat);
  motes.frustumCulled = streaks.frustumCulled = false; scene.add(motes, streaks);
  const smoke = Array.from({ length: coarse ? 8 : 14 }, () => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: soft, transparent: true, depthWrite: false })), a = rand(0, TAU), r = rand(.5, 2), k = rand(1.3, 2.7);
    s.position.set(Math.cos(a) * r, rand(-1.8, 1.8), Math.sin(a) * r); s.scale.set(k, k * 1.25, 1);
    s.userData = { x: s.position.x, sway: rand(.2, .6), ph: rand(0, TAU), v: rand(.1, .24), o: rand(.6, 1) };
    scene.add(s); return s;
  });

  // ---- the glitch: lightning, bars, and the picture drawn in bands that slip sideways
  const BOLTS = 9, SEG = 7, bolt = new Float32Array(BOLTS * SEG * 6);
  const boltGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(bolt, 3));
  const bolts = new THREE.LineSegments(boltGeo, new THREE.LineBasicMaterial({ color: 0xff1030, transparent: true, opacity: .95 }));
  bolts.visible = bolts.frustumCulled = false; scene.add(bolts);
  let bands = [], bars = [];
  const RED = new THREE.Color(0xff2a3a), BLACK = new THREE.Color(0x050304);
  function shuffle() {
    const w = stage.clientWidth, h = stage.clientHeight;
    bands = []; for (let y = 0; y < h;) { const b = Math.min(h - y, Math.round(rand(9, 65)) * 2); bands.push([y, b, Math.random() < .5 ? Math.round(rand(-.09, .09) * w) : 0]); y += b; }
    // thin on purpose: together they stay well under the area at which flashing red can harm someone
    bars = Array.from({ length: 5 }, (_, i) => { const b = rand(.12, .5) * w; return [rand(0, w - b), rand(.1, .9) * h, b, rand(2, i % 2 ? 11 : 8), i % 2 ? BLACK : RED]; });
    for (let b = 0; b < BOLTS; b++) {
      const a = rand(0, TAU), r = rand(.8, 1.5), dy = rand(-.12, .12); let p = [Math.cos(a) * r, rand(-1.3, 1.3), Math.sin(a) * r];
      for (let s = 0; s < SEG; s++) {
        const q = [p[0] + Math.cos(a) * .2 + rand(-.16, .16), p[1] + dy + rand(-.22, .22), p[2] + Math.sin(a) * .2 + rand(-.16, .16)];
        bolt.set([...p, ...q], (b * SEG + s) * 6); p = q;
      }
    }
    boltGeo.attributes.position.needsUpdate = true;
  }
  function renderTorn() {
    const w = stage.clientWidth, h = stage.clientHeight;
    renderer.setScissorTest(true);
    for (const [y, b, dx] of bands) { camera.setViewOffset(w, h, dx, 0, w, h); renderer.setScissor(0, y, w, b); renderer.render(scene, camera); }
    camera.clearViewOffset();
    for (const [x, y, b, k, c] of bars) { renderer.setScissor(x, y, b, k); renderer.setClearColor(c, 1); renderer.clear(); }
    renderer.setClearColor(0, 0); renderer.setScissorTest(false);
  }

  // ---- the two looks, blended by m: 0 is day, 1 is night
  const C = (h) => new THREE.Color().setHex(h, THREE.LinearSRGBColorSpace);      // light amounts, not screen colours
  const LOOK = {
    page: [C(0xffffff), C(0x2a1712)], pageGlow: [C(0), C(0xc0140e)], edge: [C(0xb8780c), C(0xb81408)], edgeGlow: [C(0x5c3400), C(0xe0120c)],
    metal: [C(0xcf9d2a), C(0x1a0507)], metalGlow: [C(0x5a3c00), C(0x4d000a)], mote: [C(0x8a6420), C(0xc8101e)], smoke: [C(0xe8d3a0), C(0x70081e)],
    sky: [C(0xfffaf0), C(0x3a1016)], ground: [C(0xe6d6b4), C(0x050305)], key: [C(0xfff6e6), C(0xb03030)], core: [C(0xffeccb), C(0xc00018)],
  };
  const hemi = new THREE.HemisphereLight(), key = new THREE.DirectionalLight(), core = new THREE.PointLight(0xffffff, 1, 7, 0);
  key.position.set(3, 4, 5); core.position.set(0, 0, .9); scene.add(hemi, key, core);
  const mix = (c, k, m) => c.lerpColors(LOOK[k][0], LOOK[k][1], m);
  function look(m) {
    mix(paper.color, "page", m); mix(paper.emissive, "pageGlow", m); paper.emissiveIntensity = 1.6 * m;
    mix(gilt.color, "edge", m); mix(gilt.emissive, "edgeGlow", m); gilt.emissiveIntensity = lerp(.55, 1, m);
    mix(metal.color, "metal", m); mix(metal.emissive, "metalGlow", m); metal.emissiveIntensity = lerp(.5, 1, m);
    mix(moteMat.color, "mote", m); moteMat.size = lerp(.06, .045, m); streakMat.opacity = Math.max(0, .5 - m * 1.2); streaks.visible = streakMat.opacity > 0;
    for (const s of smoke) { mix(s.material.color, "smoke", m); s.material.opacity = s.userData.o * lerp(.2, .5, m); }
    mix(hemi.color, "sky", m); mix(hemi.groundColor, "ground", m); hemi.intensity = lerp(.95, .5, m) * Math.PI;
    mix(key.color, "key", m); key.intensity = lerp(.5, .55, m) * Math.PI; mix(core.color, "core", m); core.intensity = lerp(.4, 1.7, m) * Math.PI;
    const d = Math.max(0, 1 - m * 2.5); dial.visible = d > 0; rings.forEach((r, k) => { r.material.opacity = d * (k < 2 ? .6 : .75); });
  }

  // ---- size
  let dirty = true, visible = true;
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setPixelRatio(Math.min(devicePixelRatio, coarse ? 1.5 : 1.75)); renderer.setSize(w, h, false);
    camera.aspect = w / h; const half = Math.tan(camera.fov * Math.PI / 360);
    camera.userData.z = Math.max(2.9 / half, 2.55 / (half * camera.aspect)); camera.updateProjectionMatrix(); dirty = true;
  }
  new ResizeObserver(resize).observe(stage);

  // ---- the reader: a new chapter gives the ring a push, a drag turns it by hand
  let chapter = 0, push = 0, grip = null;
  addEventListener("scroll", () => {
    const line = innerHeight * .62; let now = 0; chapters.forEach((c, i) => { if (c.getBoundingClientRect().top < line) now = i + 1; });
    if (now !== chapter) { push += now > chapter ? 2.6 : -2.6; chapter = now; } dirty = true;
  }, { passive: true });
  const pointer = new THREE.Vector2(), lean = new THREE.Vector2();
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") pointer.set(e.clientX / innerWidth - .5, e.clientY / innerHeight - .5); }, { passive: true });
  stage.addEventListener("pointerdown", (e) => { if (e.button || grip) return; grip = { id: e.pointerId, x: e.clientX }; stage.setPointerCapture(e.pointerId); stage.classList.add("is-held"); });
  stage.addEventListener("pointermove", (e) => { if (e.pointerId !== grip?.id) return; const dx = e.clientX - grip.x; grip.x = e.clientX; book.rotation.y += dx * .006; push = dx * .35; dirty = true; });
  const letGo = (e) => { if (e.pointerId === grip?.id) { grip = null; stage.classList.remove("is-held"); } };
  stage.addEventListener("pointerup", letGo); stage.addEventListener("pointercancel", letGo);

  // ---- one clock drives everything
  let toNight = night ? 1 : 0, m = toNight, stopped = false, rate = 1, rewind = 0, t = 0, still = 0, first = true, last = performance.now(), raf = 0;
  let nextTear = 2.5, tears = 0, tearAt = 0;
  const pose = new THREE.Object3D();
  const loop = (y, by) => { y += by; return y > TOP ? y - 2 * TOP : y < -TOP ? y + 2 * TOP : y; };
  look(m);

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!visible) return;
    if (rewind > 0) rewind -= dt;
    rate = damp(rate, stopped ? 0 : rewind > 0 ? -7 : 1, stopped ? 4 : 5, dt);
    const d = dt * rate; t += d;
    if (m !== toNight) { m = damp(m, toNight, 3, dt); if (Math.abs(m - toNight) < .001) m = toNight; look(m); dirty = true; }

    if (!grip) book.rotation.y += (SPIN + push) * d;
    push *= Math.exp(-dt * 2.2);
    tilt.position.y = .07 * Math.sin(t * .9);
    for (let i = 0; i < LEAVES; i++) {                      // each leaf breathes slightly out of step
      pose.rotation.y = i / LEAVES * TAU + .03 * Math.sin(t * 1.1 + i * 1.7); pose.position.y = .012 * Math.sin(t * 1.6 + i); pose.updateMatrix();
      for (const mesh of sets[i % FACES]) mesh.setMatrixAt(Math.floor(i / FACES), pose.matrix);
    }
    for (const pair of sets) for (const mesh of pair) mesh.instanceMatrix.needsUpdate = true;

    const time = new Date(), minutes = time.getHours() % 12 * 60 + time.getMinutes() + time.getSeconds() / 60;
    rings[0].rotation.z = -t * .05; rings[1].rotation.z = t * .09;
    rings[2].rotation.z = rings[0].rotation.z - TAU * (minutes % 60) / 60; rings[3].rotation.z = rings[0].rotation.z - TAU * minutes / 720;

    for (let i = 0; i < M; i++) mote[i * 3 + 1] = loop(mote[i * 3 + 1], lerp(-5, 1, m) * moteV[i] * d);      // down as mist by day, up as embers by night
    moteGeo.attributes.position.needsUpdate = true;
    if (streaks.visible) { for (let i = 0; i < K; i++) { const y = streak[i * 6 + 1], to = loop(y, -streakV[i] * d); streak[i * 6 + 1] = to; streak[i * 6 + 4] += to - y; } streakGeo.attributes.position.needsUpdate = true; }
    for (const s of smoke) { const u = s.userData; s.position.y = loop(s.position.y, lerp(-u.v, u.v * .5, m) * d); s.position.x = u.x + Math.sin(t * .3 + u.ph) * u.sway; }

    // three pictures a tear and seconds between tears, so it never flashes more than three times a second
    if (m > .7 && !stopped) { nextTear -= dt; if (nextTear < 0) { nextTear = rand(3, 6.5); tears = 3; tearAt = 0; } }
    if (stopped) tears = 0;
    if (tears && (tearAt -= dt) < 0) { if (bolts.visible) tears--; if (tears) shuffle(); tearAt = .12; }
    const torn = tears > 0; bolts.visible = torn;

    lean.x = damp(lean.x, pointer.x, 3, dt); lean.y = damp(lean.y, pointer.y, 3, dt);
    const way = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);       // the eye swings round the book as the page goes by
    camera.position.set(lean.x * 1.2 + Math.sin(way * TAU) * .9, .55 - lean.y * .7 + Math.sin(way * Math.PI) * .8, camera.userData.z ?? 11);
    camera.lookAt(0, 0, 0);

    const moving = Math.abs(rate) > .002 || Math.abs(lean.x - pointer.x) + Math.abs(lean.y - pointer.y) > .002;
    if (!moving && !dirty && (still += dt) < 20) return;     // time stopped and nobody moving: draw nothing, but let the hands keep time
    dirty = false; still = 0;
    if (torn) renderTorn(); else renderer.render(scene, camera);
    if (first) { first = false; stage.append(renderer.domElement); onFirstFrame(); }
  }

  resize();
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(stage);
  document.addEventListener("visibilitychange", () => { last = performance.now(); });
  renderer.domElement.addEventListener("webglcontextlost", () => { cancelAnimationFrame(raf); onLost(); });
  raf = requestAnimationFrame(frame);

  return {
    setStopped(s) { if (!s && stopped) rewind = .55; stopped = s; dirty = true; },
    setNight(n) { toNight = n ? 1 : 0; if (n) nextTear = Math.min(nextTear, .9); dirty = true; },
  };
}

function canvasOf(size) { const c = Object.assign(document.createElement("canvas"), { width: size, height: size }); return [c, c.getContext("2d")]; }

function softTexture() {
  const [c, x] = canvasOf(128), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.35, "rgba(255,255,255,.45)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c);
}

// 0: hours and minutes; 1: an inner ring of twenty-four; 2: the minute hand; 3: the hour hand
function dialTexture(kind) {
  const S = 1024, [c, x] = canvasOf(S); x.translate(S / 2, S / 2); x.strokeStyle = x.fillStyle = "#fff"; x.lineCap = "round";
  const ring = (r, w) => { x.lineWidth = w; x.beginPath(); x.arc(0, 0, r * S, 0, TAU); x.stroke(); };
  const tick = (a, r0, r1, w) => { x.lineWidth = w; x.beginPath(); x.moveTo(Math.sin(a) * r0 * S, -Math.cos(a) * r0 * S); x.lineTo(Math.sin(a) * r1 * S, -Math.cos(a) * r1 * S); x.stroke(); };
  if (kind === 0) {
    ring(.485, 3); ring(.455, 2); ring(.365, 2);
    for (let i = 0; i < 60; i++) tick(i * TAU / 60, i % 5 ? .467 : .455, .485, i % 5 ? 2 : 5);
    x.font = "600 46px Georgia, 'Times New Roman', serif"; x.textAlign = "center"; x.textBaseline = "middle";
    ["XII", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI"].forEach((n, i) => { x.save(); x.rotate(i * TAU / 12); x.fillText(n, 0, -.41 * S); x.restore(); });
  } else if (kind === 1) {
    ring(.33, 2); ring(.3, 2); ring(.07, 2);
    for (let i = 0; i < 24; i++) tick(i * TAU / 24, .3, i % 2 ? .315 : .33, i % 6 ? 2 : 5);
    for (let i = 0; i < 8; i++) tick(i * TAU / 8, .07, .3, 1.2);
  } else {
    const len = kind === 2 ? .44 : .3, w = kind === 2 ? .012 : .02;
    x.beginPath(); x.moveTo(0, .05 * S); x.lineTo(w * S, 0); x.lineTo(0, -len * S); x.lineTo(-w * S, 0); x.closePath(); x.fill();
  }
  const t = new THREE.CanvasTexture(c); t.anisotropy = 8; return t;
}
