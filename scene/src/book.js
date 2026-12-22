// The book: a ring of leaves turning round a spine, in front of a brass dial, under one clock that can be stopped.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { drawFaces, ROWS } from "./pages.js";

const LEAVES = 44, WIDTH = 1.72, HEIGHT = 2.55, TAU = Math.PI * 2, STEP = TAU / LEAVES;
const CHAPTER_LEAF = [5, 14, 23, 32, 41];                      // which leaf carries each chapter's plate
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));

export async function createBook({ stage, night, chapters, onFirstFrame, onLost }) {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.domElement.setAttribute("aria-hidden", "true");
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 1, 60);
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), .03).texture;
  pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffe7b8, 2.4); key.position.set(-4, 5, 7);
  const rim = new THREE.PointLight(0xff2a24, 0, 14, 1.6); rim.position.set(2.6, -1.8, 1.4);
  scene.add(key, rim);

  const words = document.getElementById("main").innerText.replace(/\s+/g, " ").trim().split(" ");
  const [gltf, faces] = await Promise.all([new GLTFLoader().loadAsync("assets/dial.glb"), drawFaces(night, words)]);

  // ---- dial
  const dial = new THREE.Group(), parts = Object.fromEntries(["Limb", "Rete", "Gear", "Hand", "Pin", "Hoop"].map((n) => [n, gltf.scene.getObjectByName(n)]));
  dial.add(parts.Limb, parts.Rete, parts.Gear, parts.Hand, parts.Pin);
  dial.rotation.x = Math.PI / 2; dial.position.z = -2.35; dial.scale.setScalar(1.16);
  parts.Limb.traverse((o) => { if (o.material?.name === "Enamel") { o.material.envMapIntensity = .22; o.material.color.set(0x0b0706); } });
  const handMat = new THREE.MeshStandardMaterial({ metalness: .35, roughness: .3 });
  parts.Hand.traverse((o) => { if (o.isMesh) o.material = handMat; }); parts.Hand.scale.setScalar(1.1); parts.Hand.position.y += .05;
  const hoop = parts.Hoop; hoop.scale.setScalar(1.06);
  const tilt = new THREE.Group(); tilt.add(hoop); tilt.rotation.set(.2, 0, .1);
  const spine = new THREE.Mesh(
    new THREE.LatheGeometry([[0, -1.72], [.05, -1.66], [.13, -1.54], [.05, -1.44], [.09, -1.38], [.07, -1.3], [.07, 1.3], [.09, 1.38], [.05, 1.44], [.13, 1.54], [.05, 1.66], [0, 1.72]].map(([x, y]) => new THREE.Vector2(x, y)), 24),
    new THREE.MeshStandardMaterial({ color: 0xb88416, metalness: 1, roughness: .28 }));
  const book = new THREE.Group();

  // ---- leaves: one bent sheet, instanced; the vertex shader hinges and curls it
  const sheet = new THREE.PlaneGeometry(1, 1, 22, 9).translate(.5, 0, 0);
  const angle = new THREE.InstancedBufferAttribute(new Float32Array(LEAVES), 1).setUsage(THREE.DynamicDrawUsage);
  const curl = new THREE.InstancedBufferAttribute(new Float32Array(LEAVES), 1).setUsage(THREE.DynamicDrawUsage);
  const face = new THREE.InstancedBufferAttribute(new Float32Array(LEAVES * 2), 2);
  for (let i = 0; i < LEAVES; i++) {
    const c = CHAPTER_LEAF.indexOf(i);
    face.setXY(i, c >= 0 ? 5 + c : i % 11 === 0 ? 4 : i % 4, (i * 3 + 1) % 4);
  }
  sheet.setAttribute("aAngle", angle); sheet.setAttribute("aCurl", curl); sheet.setAttribute("aFace", face);
  const uniforms = { uGlitch: { value: 0 }, uSeed: { value: 0 }, uEdge: { value: new THREE.Color() } };
  const paper = new THREE.MeshStandardMaterial({ map: faces, side: THREE.DoubleSide, roughness: .86, metalness: 0, envMapIntensity: .5 });
  paper.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms);
    s.vertexShader = s.vertexShader
      .replace("#include <common>", `#include <common>
        attribute float aAngle, aCurl; attribute vec2 aFace; varying vec2 vPage; varying vec2 vFace; uniform float uGlitch, uSeed;
        float hash1(float n) { return fract(sin(n * 91.17) * 4375.85); }`)
      .replace("#include <beginnormal_vertex>", `
        float s1 = position.x, wave = .05 * sin(position.y * 5. + aAngle * 7.) * s1 * s1;
        float a1 = aAngle + aCurl * s1 * s1 + wave, da = 2. * aCurl * s1 + 2. * wave / max(s1, .05);
        float rad = .06 + s1 * ${WIDTH.toFixed(2)};
        vec2 dir = vec2(cos(a1), -sin(a1)), tng = ${WIDTH.toFixed(2)} * dir + rad * da * vec2(-sin(a1), -cos(a1));
        vec3 objectNormal = normalize(vec3(-tng.y, 0., tng.x));
        vPage = vec2(position.x, position.y + .5); vFace = aFace;`)
      .replace("#include <begin_vertex>", `
        vec3 transformed = vec3(dir.x * rad, position.y * ${HEIGHT.toFixed(2)} * (1. - .012 * s1 * hash1(aFace.x + aAngle * .01)), dir.y * rad);
        float band = floor((position.y + .5) * 9.);
        transformed.x += uGlitch * .34 * (hash1(band + uSeed) - .5) * step(.55, hash1(band * 3. + uSeed));`);
    s.fragmentShader = s.fragmentShader
      .replace("#include <common>", `#include <common>
        varying vec2 vPage; varying vec2 vFace; uniform vec3 uEdge; uniform float uGlitch;`)
      .replace("#include <map_fragment>", `
        float side = gl_FrontFacing ? vFace.x : vFace.y;
        vec2 pg = vec2(gl_FrontFacing ? vPage.x : 1. - vPage.x, vPage.y);
        vec2 cell = vec2(mod(side + .01, 4.), floor((side + .01) / 4.)); cell.x = floor(cell.x);
        vec2 at = vec2((cell.x + clamp(pg.x, .004, .996)) / 4., 1. - (cell.y + 1. - clamp(pg.y, .004, .996)) / ${ROWS}.);
        diffuseColor *= texture2D(map, at);
        float rimE = smoothstep(.985, .996, vPage.x) + smoothstep(.99, .997, abs(vPage.y - .5) * 2.);
        diffuseColor.rgb = mix(diffuseColor.rgb, uEdge, clamp(rimE, 0., 1.));
        diffuseColor.rgb *= mix(.55, 1., smoothstep(0., .22, vPage.x));`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += uEdge * (rimE * .35 + uGlitch * .12);`);
  };
  const leaves = new THREE.InstancedMesh(sheet, paper, LEAVES);
  const I = new THREE.Matrix4(); for (let i = 0; i < LEAVES; i++) leaves.setMatrixAt(i, I);
  leaves.frustumCulled = false;
  book.add(leaves, spine);
  book.rotation.x = .1;

  // ---- dust that hangs in the air when time stops
  const N = 170, dustGeo = new THREE.BufferGeometry(), seeds = new Float32Array(N * 3);
  for (let i = 0; i < seeds.length; i++) seeds[i] = Math.random();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(seeds, 3));
  const dustMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uT: { value: 0 }, uPx: { value: 1 }, uColor: { value: new THREE.Color() } },
    vertexShader: `uniform float uT, uPx; varying float vA;
      void main() { float t = uT * (.02 + .03 * position.z) + position.y; float a = 6.283 * position.x + uT * .12 * (position.z - .3), r = 1.2 + 2.9 * position.z;
        vec4 mv = modelViewMatrix * vec4(cos(a) * r, fract(t) * 6.4 - 3.2, sin(a) * r * .6, 1.); gl_Position = projectionMatrix * mv;
        vA = sin(3.1416 * fract(t)); gl_PointSize = uPx * (4. + 13. * fract(position.x * 37.)) / -mv.z; }`,
    fragmentShader: `uniform vec3 uColor; varying float vA; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(uColor, vA * smoothstep(1., .1, d) * .85); }`,
  });
  const dust = new THREE.Points(dustGeo, dustMat); dust.frustumCulled = false;

  const world = new THREE.Group(); world.add(dial, tilt, book, dust); scene.add(world);

  // ---- look
  let lookId = 0;
  function look(n) {
    renderer.toneMappingExposure = n ? .92 : .98;
    scene.environmentIntensity = n ? .5 : .95;
    key.intensity = n ? 1.1 : 1.5; key.color.set(n ? 0xffd9b0 : 0xffe7b8); rim.intensity = n ? 42 : 0;
    paper.color.set(n ? 0xffffff : 0xf3e3c0); handMat.color.set(n ? 0xf2e6cf : 0x7a0c0c);
    uniforms.uEdge.value.set(n ? 0xc4161c : 0xd79a17);
    dustMat.uniforms.uColor.value.set(n ? 0xff4a3c : 0x9a6a10);
  }
  look(night);

  // ---- layout
  let phone = false, dirty = true, visible = true;
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    phone = matchMedia("(max-width: 60rem)").matches;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75)); renderer.setSize(w, h, false);
    dustMat.uniforms.uPx.value = renderer.getPixelRatio() * h / 100;
    camera.aspect = w / h;
    const need = phone ? 7.7 : 7.5, half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    camera.userData.z = Math.max(need / 2 / half, need / 2 / half / (camera.aspect * (phone ? 1 : 1.08))) + 1;
    camera.updateProjectionMatrix(); dirty = true;
  }
  new ResizeObserver(resize).observe(stage);

  // ---- where the reader is: 0 = title page, 1..5 = chapters
  let target = 0, openTo = 0;
  function readScroll() {
    if (phone) { openTo = clamp((scrollY - 20) / (stage.clientHeight * .45), 0, 1); target = 1; if (openTo < .05) target = 0; return; }
    const line = innerHeight * .62; target = 0;
    chapters.forEach((c, i) => { if (c.getBoundingClientRect().top < line) target = i + 1; });
    const last = chapters.at(-1).getBoundingClientRect(); if (last.bottom < innerHeight * .4) target = 0;
    openTo = target ? 1 : 0;
  }
  addEventListener("scroll", () => { readScroll(); dirty = true; }, { passive: true }); 
  const pointer = new THREE.Vector2(), lean = new THREE.Vector2();
  addEventListener("pointermove", (e) => { if (e.pointerType === "mouse") pointer.set(e.clientX / innerWidth - .5, e.clientY / innerHeight - .5); }, { passive: true });

  // ---- one clock drives everything
  let stopped = false, rate = 1, t = 0, rewind = 0, rot = 0, spin = 0, turned = 0, shown = 0, open = 0, handA = 0, glitch = 0, nextGlitch = 5, first = true, last = performance.now(), raf = 0;
  const hourAngle = () => { const d = new Date(); return TAU * ((d.getHours() % 12) + d.getMinutes() / 60) / 12; };
  handA = hourAngle();
  const wrap = (x) => { x = (x + Math.PI) % TAU; return (x < 0 ? x + TAU : x) - Math.PI; };

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(.05, (now - last) / 1000); last = now;
    if (!visible) return;
    if (rewind > 0) rewind -= dt;
    rate = damp(rate, stopped ? 0 : rewind > 0 ? -7 : 1, stopped ? 4 : 5, dt);
    const before = rot + open + handA;
    t += dt * rate;

    // turning to a chapter still works while time is stopped: the reader moves, the world does not
    open = damp(open, openTo, 3.4, dt);
    // the book never stops turning while time runs: a chapter riffles to its plate, then turns on from there
    if (target !== shown) { shown = target; turned = 0; }
    // slower over the plate itself, so there is time to look at it while it goes by
    turned += dt * rate * (target && turned < STEP * .5 ? .024 : .16);
    if (target) rot += wrap(CHAPTER_LEAF[target - 1] * STEP + STEP * .5 + turned - rot) * (1 - Math.exp(-3.2 * dt));
    else rot += dt * rate * .16;
    handA += wrap((target ? TAU * target / 12 : hourAngle()) - handA) * (1 - Math.exp(-3 * dt));
    if (target === 0 && rewind > 0) handA -= dt * 3;

    for (let i = 0; i < LEAVES; i++) {
      const d = wrap(rot - i * STEP);                  // 0 = pointing at the reader
      const spread = d * (1 - open) + open * (1.28 * Math.tanh(d / .05) + d * (1 - 1.28 / Math.PI));
      angle.setX(i, spread - Math.PI / 2);             // reader is +z
      curl.setX(i, .16 * Math.sin(t * .7 + i * .9) * (1 - open * .8) - open * .42 * Math.tanh(d / .05) * Math.exp(-Math.abs(d) * .9) - .12 * (1 - open));
    }
    angle.needsUpdate = curl.needsUpdate = true;

    spin += dt * rate;
    parts.Rete.rotation.y = spin * -.045; parts.Gear.rotation.y = spin * .22; parts.Hand.rotation.y = -handA;
    tilt.rotation.y = spin * .12; tilt.children[0].rotation.y = spin * -.2;
    book.position.y = .05 * Math.sin(t * .8); dustMat.uniforms.uT.value = t;

    // night: a short tear through the pages, at most once every few seconds
    if (nightNow && !stopped) { nextGlitch -= dt; if (nextGlitch < 0) { nextGlitch = 5 + Math.random() * 5; glitch = 1; uniforms.uSeed.value = Math.random() * 40; } }
    glitch = Math.max(0, glitch - dt * 3.2); uniforms.uGlitch.value = glitch * glitch;

    lean.x = damp(lean.x, pointer.x, 3, dt); lean.y = damp(lean.y, pointer.y, 3, dt);
    const z = camera.userData.z ?? 16;
    camera.position.set(lean.x * 1.6 - .9 * (1 - open), .7 - lean.y * .9 + open * .55, z - open * (phone ? .6 : 1.4));
    // the journey: the eye swings round and over the book as the page goes by
    const way = scrollY / Math.max(1, document.documentElement.scrollHeight - innerHeight);
    camera.position.x += Math.sin(way * TAU) * (phone ? .5 : 1.5); camera.position.y += Math.sin(way * Math.PI) * 1.1;
    camera.lookAt(phone ? 0 : .1, 0, -.4);

    const moving = Math.abs(rate) > .002 || Math.abs(rot + open + handA - before) > 1e-5 || Math.abs(lean.x - pointer.x) + Math.abs(lean.y - pointer.y) > .002;
    if (!moving && !dirty) return;                     // time stopped and nobody reading on: draw nothing
    dirty = false;
    renderer.render(scene, camera);
    if (first) { first = false; stage.append(renderer.domElement); onFirstFrame(); }
  }
  let nightNow = night;

  resize(); readScroll(); open = openTo;
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(stage);
  document.addEventListener("visibilitychange", () => { last = performance.now(); });
  renderer.domElement.addEventListener("webglcontextlost", () => { cancelAnimationFrame(raf); onLost(); });
  raf = requestAnimationFrame(frame);

  return {
    setStopped(s) { if (!s && stopped) rewind = .55; stopped = s; dirty = true; },
    async setNight(n) {
      if (n === nightNow) return;
      nightNow = n; const id = ++lookId;
      await drawFaces(n, words, faces); if (id !== lookId) return;
      look(n); dirty = true;
    },
  };
}
