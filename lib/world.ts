import * as THREE from "three";
import { createLens } from "./post";
import { TAN, WATER, createMountains, createShared, createSky, createSwarm } from "./place";
import { CHECKS, HERO, LETTER, POSTS, story } from "./story";

/* 사이트 전체 뒤에 놓이는 하나의 하늘.
   밤 호수 위 등불을 감싼 공고 회오리 → 그 속에서 나온 공고 정렬 → 전공만 앞으로 → 뒤집혀 분석표 → 자소서 → 해가 뜨고 종이비행기.
   소개가 아닌 화면에서는 이야기가 끝난 뒤의 아침 하늘이 이어진다. */

type RGB = [number, number, number];
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255) as RGB;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const seg = (v: number, a: number, b: number) => { const t = clamp01((v - a) / (b - a)); return t * t * t * (t * (t * 6 - 15) + 10); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
const rand = (seed: number) => { const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); };

const SKY: [number, RGB, RGB][] = [
  [0, hex("#050914"), hex("#17295c")],
  [0.36, hex("#070f28"), hex("#1f3a86")],
  [0.58, hex("#132655"), hex("#4a66b8")],
  [0.7, hex("#5a78bd"), hex("#f3b592")],
  [0.82, hex("#9dbbe6"), hex("#f8cfae")],
  [1, hex("#b9d0ee"), hex("#f7dcc6")],
];
function sky(p: number): [RGB, RGB] {
  let i = 1;
  while (i < SKY.length - 1 && p > SKY[i][0]) i++;
  const [a, at, ab] = SKY[i - 1], [b, bt, bb] = SKY[i];
  const t = clamp01((p - a) / (b - a));
  const m = (x: RGB, y: RGB) => x.map((v, k) => mix(v, y[k], t)) as RGB;
  return [m(at, bt), m(ab, bb)];
}

function paper(opts: { map?: THREE.Texture; side?: THREE.Side; bend: { value: number }; time: { value: number }; seed: number; instanced?: boolean }) {
  const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", map: opts.map ?? null, side: opts.side ?? THREE.FrontSide, roughness: 0.82, metalness: 0 });
  const seed = `${opts.seed.toFixed(3)}${opts.instanced ? " + float(gl_InstanceID) * 1.7" : ""}`;
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = opts.time;
    s.uniforms.uBend = opts.bend;
    s.vertexShader = s.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;\nuniform float uBend;")
      .replace("#include <beginnormal_vertex>", `
        float sd = ${seed};
        float wa = position.x * 1.6 + uTime * 1.3 + sd;
        float wb = position.x * 0.9 - position.y * 1.9 + uTime * 0.9 + sd;
        vec3 objectNormal = normalize(vec3(-uBend * (0.8 * cos(wa) + 0.45 * cos(wb)), uBend * 0.95 * cos(wb), 1.0));`)
      .replace("#include <begin_vertex>", "vec3 transformed = position;\ntransformed.z += uBend * 0.5 * (sin(wa) + sin(wb));");
  };
  mat.customProgramCacheKey = () => `paper-${seed}`;
  return mat;
}

function makeCanvas(w: number, h: number) {
  const el = document.createElement("canvas");
  el.width = w; el.height = h;
  const ctx = el.getContext("2d")!;
  const tex = new THREE.CanvasTexture(el);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return { ctx, tex, w, h };
}
type Sheet = ReturnType<typeof makeCanvas>;
const SANS = '"Pretendard Variable", Pretendard, sans-serif';

function drawPost(s: Sheet, [field, title, due]: readonly [string, string, string]) {
  const { ctx, w, h } = s, own = field === "전기·전자";
  ctx.fillStyle = "#fefdfb"; ctx.fillRect(0, 0, w, h);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = own ? "#2747c7" : "#53617a"; ctx.font = `700 46px ${SANS}`; ctx.fillText(field, 58, 106);
  ctx.fillStyle = "#101b2d"; ctx.font = `800 72px ${SANS}`; ctx.fillText(title, 56, 208);
  ctx.fillStyle = "#d3dbe6"; ctx.fillRect(58, h - 158, w - 116, 3);
  ctx.fillStyle = "#53617a"; ctx.font = `500 42px ${SANS}`; ctx.fillText("고졸 가능", 58, h - 70);
  ctx.fillStyle = "#101b2d"; ctx.font = `800 50px ${SANS}`; ctx.textAlign = "right"; ctx.fillText(due, w - 58, h - 68); ctx.textAlign = "left";
}
function drawReport(s: Sheet, t: number, display: string) {
  const { ctx, w, h } = s;
  ctx.fillStyle = "#fefdfb"; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#101b2d"; ctx.font = `700 44px ${SANS}`; ctx.fillText("내 스펙과 비교", 72, 118);
  const score = String(Math.round(72 * clamp01(t * 1.25)));
  ctx.font = `600 210px ${display}`; ctx.fillText(score, 62, 322);
  const sw = ctx.measureText(score).width;
  ctx.fillStyle = "#53617a"; ctx.font = `500 46px ${SANS}`; ctx.fillText("/ 100", 84 + sw, 318);
  CHECKS.forEach(([name, state, color, amount], i) => {
    const y = 440 + i * 138, k = clamp01(t * 2.2 - i * 0.28);
    ctx.fillStyle = "#101b2d"; ctx.font = `600 42px ${SANS}`; ctx.fillText(name, 72, y);
    ctx.globalAlpha = k; ctx.fillStyle = color; ctx.font = `800 42px ${SANS}`; ctx.textAlign = "right"; ctx.fillText(state, w - 72, y); ctx.textAlign = "left"; ctx.globalAlpha = 1;
    ctx.fillStyle = "#e3e9f1"; ctx.fillRect(72, y + 32, w - 144, 10);
    ctx.fillStyle = color; ctx.fillRect(72, y + 32, (w - 144) * amount * k, 10);
  });
}
function drawLetter(s: Sheet, t: number, display: string) {
  const { ctx, w, h } = s;
  ctx.fillStyle = "#fffdf9"; ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = "#2747c7"; ctx.font = `700 44px ${SANS}`; ctx.fillText("지원동기", 76, 124);
  ctx.fillStyle = "#101b2d"; ctx.font = `600 53px ${display}`;
  const lines: string[] = [];
  let line = "";
  for (const word of LETTER.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width > w - 152) { lines.push(line); line = word; } else line = next;
  }
  lines.push(line);
  let left = Math.round(LETTER.length * clamp01(t));
  lines.forEach((l, i) => {
    if (left <= 0) return;
    const part = l.slice(0, left), y = 246 + i * 96;
    ctx.fillText(part, 76, y);
    if (left < l.length) { ctx.fillStyle = "#2747c7"; ctx.fillRect(82 + ctx.measureText(part).width, y - 46, 5, 58); ctx.fillStyle = "#101b2d"; }
    left -= l.length + 1;
  });
  ctx.fillStyle = "#d3dbe6"; ctx.fillRect(76, h - 142, w - 152, 3);
  ctx.fillStyle = "#53617a"; ctx.font = `500 36px ${SANS}`; ctx.fillText("내 경험으로 쓴 초안 예시", 76, h - 74);
}

// 앞코가 +z를 향하는 종이비행기
function planeGeometry() {
  const n = [0, 0, 1.15], lt = [-0.62, 0.13, -0.8], li = [-0.07, 0.1, -0.8], k = [0, -0.3, -0.72], ri = [0.07, 0.1, -0.8], rt = [0.62, 0.13, -0.8];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute([n, li, lt, n, k, li, n, ri, k, n, rt, ri].flat(), 3));
  g.computeVertexNormals();
  return g;
}

export async function createWorld(canvas: HTMLCanvasElement, small: boolean) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: "high-performance" });
  renderer.toneMapping = THREE.NoToneMapping;
  const lens = createLens(renderer, small);
  const scene = new THREE.Scene();
  const fog = (scene.fog = new THREE.Fog("#000", 11, 34));
  const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 80);
  const CAM = 10;

  const display = `${getComputedStyle(document.documentElement).getPropertyValue("--font-hahmlet") || "serif"}, ${SANS}`;
  const words = POSTS.flat().join("") + CHECKS.map((c) => c[0] + c[1]).join("") + LETTER + "고졸 가능내 스펙과 비교지원동기내 경험으로 쓴 초안 예시/0123456789D-";
  await Promise.race([
    Promise.all([...[500, 700, 800].map((w) => document.fonts.load(`${w} 40px "Pretendard Variable"`, words)), document.fonts.load(`600 40px ${display.split(",")[0]}`, words)]).catch(() => {}),
    new Promise((r) => setTimeout(r, 2500)),
  ]);

  const U = createShared(), time = U.time;

  // 하늘과 호수, 산, 회오리
  const land = new THREE.Group(), hills = createMountains(U, small);
  land.position.z = CAM; land.add(hills);
  const swarm = createSwarm(U, small ? 1300 : 4200);
  scene.add(createSky(U), land, swarm.mirror, swarm.front);

  const ambient = new THREE.HemisphereLight("#dfe8ff", "#8fa0cc", 1.7);
  const key = new THREE.DirectionalLight("#ffffff", 2);
  key.position.set(3, 5, 8);
  const rim = new THREE.PointLight("#ffb066", 60, 30, 1.8);
  scene.add(ambient, key, rim);

  // 글자가 있는 공고 12장
  const cardGeo = new THREE.PlaneGeometry(1.76, 1.24, 20, 14);
  const cards = POSTS.map((post, i) => {
    const s = makeCanvas(880, 620); drawPost(s, post);
    const bend = { value: 0.14 }, group = new THREE.Group();
    group.add(new THREE.Mesh(cardGeo, paper({ map: s.tex, bend, time, seed: i * 2.1 })), new THREE.Mesh(cardGeo, paper({ side: THREE.BackSide, bend, time, seed: i * 2.1 })));
    scene.add(group);
    return { group, bend, keep: post[0] === "전기·전자" };
  });

  // 분석표와 자소서
  const bigGeo = new THREE.PlaneGeometry(3.2, 4.05, 24, 30);
  const big = (seed: number) => {
    const s = makeCanvas(small ? 800 : 960, small ? 1012 : 1215), bend = { value: 0.03 }, group = new THREE.Group();
    s.ctx.scale(s.w / 800, s.h / 1012);
    const face = { ...s, w: 800, h: 1012 };
    group.add(new THREE.Mesh(bigGeo, paper({ map: s.tex, bend, time, seed })), new THREE.Mesh(bigGeo, paper({ side: THREE.BackSide, bend, time, seed })));
    scene.add(group);
    return { face, tex: s.tex, bend, group, step: -1 };
  };
  const report = big(3.3), letter = big(7.9);

  // 종이비행기
  const M = small ? 26 : 60;
  const planes = new THREE.InstancedMesh(planeGeometry(), new THREE.MeshStandardMaterial({ color: "#ffffff", side: THREE.DoubleSide, flatShading: true, roughness: 0.85 }), M);
  planes.frustumCulled = false;
  scene.add(planes);

  // 빛가루
  const D = small ? 140 : 360, dustPos = new Float32Array(D * 3);
  for (let i = 0; i < D; i++) { dustPos[i * 3] = (rand(i) - 0.5) * 26; dustPos[i * 3 + 1] = (rand(i + 500) - 0.5) * 15; dustPos[i * 3 + 2] = -rand(i + 900) * 20 + 5; }
  const dot = makeCanvas(64, 64), grad = dot.ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, "rgba(255,255,255,1)"); grad.addColorStop(0.3, "rgba(255,255,255,.5)"); grad.addColorStop(1, "rgba(255,255,255,0)");
  dot.ctx.fillStyle = grad; dot.ctx.fillRect(0, 0, 64, 64);
  const dustMat = new THREE.PointsMaterial({ map: dot.tex, size: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: "#ffc58a", fog: false });
  const dust = new THREE.Points(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(dustPos, 3)), dustMat);
  scene.add(dust);
  let halfW = 5, halfH = 3.64, calm = false, p = 0, exit = 0, flight = 0, spin = 0, speed = 0, slow = 0, ratio = 1, wind = 0, tunnel = 0, intro = 0, raf = 0, last = 0, tone = "", frame = 0, dead = false;
  const nightSky = new THREE.Color("#dfe8ff"), nightGround = new THREE.Color("#8fa0cc"), daySky = new THREE.Color("#ffffff"), dayGround = new THREE.Color("#b9c6e4");
  const pointer = { x: 0, y: 0, sx: 0, sy: 0, seen: false };
  const o = new THREE.Object3D(), ahead = new THREE.Vector3(), here = new THREE.Vector3(), fogColor: RGB = [0, 0, 0];

  function resize() {
    const w = window.innerWidth, h = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio, small ? 1.6 : 1.5) * ratio;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false);
    lens.resize(Math.round(w * dpr), Math.round(h * dpr));
    camera.aspect = U.aspect.value = w / h;
    camera.updateProjectionMatrix();
    halfH = Math.tan((20 * Math.PI) / 180) * CAM; halfW = halfH * camera.aspect;
  }

  function flightPath(i: number, u: number, out: THREE.Vector3) {
    const z = -2.5 - rand(i + 40) * 15, depth = (CAM - z) / CAM, lane = rand(i + 80);
    return out.set(mix(-1.35, 1.35, u) * halfW * depth, (-1.08 + lane * 0.5 + 1.65 * Math.pow(u, 2.7) + 0.03 * Math.sin(u * 9 + i)) * halfH * depth, z + Math.sin(u * 5 + i) * 0.8);
  }

  function draw() {
    const t = time.value, narrow = halfW < 3.4;
    const [top, bottom] = sky(p);
    U.top.value.setRGB(...top, THREE.SRGBColorSpace); U.bottom.value.setRGB(...bottom, THREE.SRGBColorSpace);
    const dawn = seg(p, 0.6, 0.86), settled = seg(p, 0.88, 1);
    for (let k = 0; k < 3; k++) fogColor[k] = mix(bottom[k], top[k], 0.5);
    fog.color.setRGB(...fogColor, THREE.SRGBColorSpace);
    ambient.color.lerpColors(nightSky, daySky, dawn); ambient.groundColor.lerpColors(nightGround, dayGround, dawn);
    ambient.intensity = mix(1.2, 2.25, dawn); key.intensity = mix(1.75, 1.35, dawn);
    key.color.setRGB(1, mix(0.98, 0.93, dawn), mix(1, 0.85, dawn));

    camera.position.set(pointer.sx * 0.4, pointer.sy * 0.22, CAM);

    // 이야기의 중심점: 넓은 화면은 오른쪽, 휴대폰은 아래쪽
    const cx = narrow ? 0 : halfW * 0.43, cy = narrow ? -0.95 : -0.12, fit = narrow ? Math.min(0.62, halfW / 2.75) : Math.min(1, halfW / 6.1);
    const lift = exit * halfH * 2.1;
    const gather = seg(p, 0.13, 0.31), pick = seg(p, 0.33, 0.45), focus = seg(p, 0.47, 0.56), turn = seg(p, 0.52, 0.63);
    const arrive = 1 - Math.pow(1 - clamp01(intro), 4);

    // 호수 위를 날아간다. 고개를 들수록 수평선이 내려간다.
    const pitch = mix(narrow ? 0.0 : 0.03, 0.13, seg(p, 0.55, 0.95)) - seg(p, 0.1, 0.4) * (narrow ? 0 : 0.012);
    U.pitch.value = pitch; land.rotation.x = -Math.atan(pitch);
    const travel = p * 26; hills.position.z = travel; U.travel.value = travel;
    const vs = narrow ? 0.62 : 1, foot = swarm.u.foot.value.set(narrow ? 0 : halfW * 0.5, WATER, -5 + gather * 4);
    const flash = Math.exp(-Math.pow((p - 0.578) / 0.02, 2));
    U.core.value.set(mix(foot.x, cx, gather), mix(foot.y + 3.1 * vs, cy, gather) + lift, mix(foot.z, -3.2, gather));
    const cd = CAM - U.core.value.z, qx = (U.core.value.x - camera.position.x) / cd, qy = (U.core.value.y - camera.position.y) / cd;
    U.coreQ.value.set(qx, qy + pitch); U.coreR.value.set(qx, (U.core.value.y - 2 * WATER) / cd);
    const flicker = 1 + Math.sin(t * 2.3) * 0.05 + Math.sin(t * 5.1) * 0.03;
    U.coreI.value = (mix(narrow ? 0.36 : 0.46, 0.2, gather) + focus * 0.42 + flash * 0.75) * flicker * (1 - seg(p, 0.6, 0.72)) * arrive;
    U.night.value = 1 - dawn;
    U.sun.value.set((narrow ? 0.28 : 0.42) * halfW / CAM, mix(-0.09, 0.075, dawn) + settled * 0.02); U.sunI.value = dawn * mix(1, 0.62, settled);
    rim.position.copy(U.core.value).add(ahead.set(-1.2, 0.4, 4.2)); rim.intensity = 24 * U.coreI.value * (1 - gather * 0.8 + focus * 0.6);
    swarm.u.size.value = vs; swarm.u.gather.value = gather; swarm.u.ring.value = seg(p, 0.34, 0.5); swarm.u.leave.value = seg(p, 0.6, 0.76); swarm.u.tunnel.value = tunnel; swarm.u.spin.value = spin;
    swarm.u.center.value.set(cx, cy + lift, 0); swarm.u.fit.value = fit; swarm.u.wide.value = halfW; swarm.u.enter.value = arrive; swarm.u.pulse.value = seg(p, 0.555, 0.64);
    swarm.u.pointer.value.set(pointer.seen ? pointer.sx * camera.aspect : 9, pointer.sy);
    swarm.front.visible = swarm.u.leave.value < 1; swarm.mirror.visible = gather < 0.4;
    const sun = dawn > 0.02;
    lens.light.set(0.5 + (sun ? U.sun.value.x : qx) / (2 * TAN * camera.aspect), 0.5 + (sun ? U.sun.value.y - pitch : qy) / (2 * TAN));
    lens.out.glow.value = mix(0.13, 0.09, dawn) + flash * 0.08; lens.out.shaft.value = mix(0.34, 0.22, dawn) + flash * 0.4;
    lens.out.vignette.value = mix(0.62, 0.1, dawn); lens.out.speed.value = Math.min(1, speed + wind * 0.5);

    cards.forEach((c, i) => {
      const h = 0.3 + 0.68 * ((i * 5) % 12) / 11, a = i * 2.4 + spin * 0.34, r0 = (1.7 + 1.9 * h) * vs * mix(3, 1, arrive);
      const z0 = foot.z + Math.sin(a) * r0 + 1.2, sx = foot.x + Math.cos(a) * r0, sy = WATER + h * 5 * vs + Math.sin(t * 0.7 + i) * 0.1;
      const cols = narrow ? 3 : 4, rows = 12 / cols, col = (i % cols) - (cols - 1) / 2, row = (rows - 1) / 2 - Math.floor(i / cols);
      const grid = fit * (narrow ? 0.84 : 0.8), th = col * 0.285, R = 7 * grid;
      let x = mix(sx, cx + Math.sin(th) * R, gather), y = mix(sy, cy + row * 1.42 * grid, gather), z = mix(z0, R - Math.cos(th) * R, gather) + Math.sin(gather * Math.PI) * (1.6 + rand(i + 70) * 1.6);
      let rX = mix((rand(i + 11) - 0.5) * 1.1 + Math.sin(t * 0.5 + i) * 0.08, 0, gather), rY = mix((rand(i + 21) - 0.5) * 1.5 + Math.cos(t * 0.4 + i) * 0.1, -th, gather), rZ = mix((rand(i + 31) - 0.5) * 0.9, 0, gather);
      let s = mix(0.5 * vs + 0.1, mix(grid, fit, c.keep ? pick : 0), gather);
      if (c.keep) {
        const k = i === 0 ? -1 : i === HERO ? 1 : 0;
        x = mix(x, cx + k * 1.15 * fit, pick); y = mix(y, cy - k * 1.42 * fit, pick); z = mix(z, 1.5 + k * 0.35, pick); rY = mix(rY, -0.16, pick);
        if (i !== HERO) { x += focus * (k || 0.7) * halfW * 2; y += focus * 1.5; z -= focus * 5; rZ += focus * k; }
        else { x = mix(x, cx, focus); y = mix(y, cy, focus); z = mix(z, 1.2, focus); s = mix(s, fit * 1.75, focus); rY = mix(rY, 0, focus) + turn * Math.PI; }
      } else {
        const fall = clamp01(pick * 1.5 - rand(i + 60) * 0.5);
        y -= fall * fall * halfH * 3.4; z -= fall * 3; rX += fall * (2 + rand(i) * 2); rZ += fall * (rand(i + 5) - 0.5) * 3;
      }
      c.bend.value = mix(0.17, c.keep ? 0.035 : 0.05, gather) + pick * (c.keep ? 0 : 0.2);
      c.group.position.set(x, y + lift, z); c.group.rotation.set(rX, rY, rZ); c.group.scale.setScalar(s);
      c.group.visible = i === HERO ? turn < 0.5 : c.keep ? focus < 0.99 : pick < 0.995;
    });

    // 카드가 옆으로 선 순간 세로 분석표로 바뀌어 마저 돌아온다.
    const grow = clamp01((turn - 0.5) * 2), slide = seg(p, 0.72, 0.84), rs = mix((1.24 * 1.75) / 4.05, 1, grow) * fit;
    report.group.visible = turn >= 0.5;
    report.group.position.set(cx - slide * 1.75 * fit, cy + slide * 0.2 + lift * 1.12, 1.2 - slide * 1.9);
    report.group.rotation.set(0, -Math.PI + turn * Math.PI - 0 + slide * 0.32 + (1 - slide) * Math.sin(t * 0.6) * 0.03, slide * 0.1);
    report.group.scale.setScalar(rs);
    report.bend.value = 0.02 + (1 - grow) * 0.14 + slide * 0.03;
    const rStep = Math.round(seg(p, 0.6, 0.69) * 30);
    if (report.group.visible && rStep !== report.step) { report.step = rStep; drawReport(report.face, rStep / 30, display); report.tex.needsUpdate = true; }

    const rise = seg(p, 0.71, 0.85);
    letter.group.visible = rise > 0.001;
    letter.group.position.set(cx + rise * 0.5 * fit, mix(-halfH * 2.6, cy, rise) + lift, mix(-3, 1.5, rise));
    letter.group.rotation.set(mix(1.5, 0, rise), mix(-1.1, -0.13, rise) + Math.sin(t * 0.55) * 0.025, mix(0.6, -0.05, rise));
    letter.group.scale.setScalar(fit);
    letter.bend.value = mix(0.4, 0.035, rise);
    const lStep = Math.round(clamp01((p - 0.8) / 0.16) * LETTER.length);
    if (letter.group.visible && lStep !== letter.step) { letter.step = lStep; drawLetter(letter.face, lStep / LETTER.length, display); letter.tex.needsUpdate = true; }

    const launch = seg(p, 0.8, 0.98);
    planes.visible = launch > 0;
    if (planes.visible) {
      for (let i = 0; i < M; i++) {
        const u = (rand(i + 20) + flight * (0.012 + rand(i + 30) * 0.012)) % 1;
        flightPath(i, u, here); flightPath(i, u + 0.01, ahead);
        o.position.copy(here); o.lookAt(ahead); o.rotateZ(Math.sin(t * 0.8 + i) * 0.35 - 0.25);
        o.scale.setScalar(launch * (0.3 + rand(i + 50) * 0.3));
        o.updateMatrix(); planes.setMatrixAt(i, o.matrix);
      }
      planes.instanceMatrix.needsUpdate = true;
    }
    dust.rotation.z = t * 0.012; dust.position.y = p * 3;
    dustMat.opacity = 0.7 * (1 - dawn);

    const next = p < 0.71 ? "dark" : "light";
    if (next !== tone) document.documentElement.dataset.tone = tone = next;
    lens.render(scene, camera, t);
  }

  function tick(now: number) {
    raf = requestAnimationFrame(tick);
    frame++;
    const idle = calm && p > 0.999 && wind < 0.05;
    if (idle && frame % 2) return; // 읽는 화면에서는 절반 속도로 그려 배터리를 아낀다.
    const raw = (now - last) / 1000 || 0.016, dt = Math.min(0.05, raw); last = now;
    // 느린 기기에서는 해상도를 낮춰 움직임을 지킨다.
    if (!idle && raw < 0.25) { slow = slow * 0.96 + (raw > 0.024 ? 0.04 : 0); if (slow > 0.6 && ratio > 0.5) { ratio *= 0.82; slow = 0; resize(); } }
    const goal = calm ? 1 : story.progress, gap = goal - p;
    p = !calm && Math.abs(gap) < 0.05 ? goal : p + gap * (1 - Math.exp(-dt * 3.6));
    if (calm && p > 0.9995) p = 1;
    const exitGoal = calm ? 1.6 : story.exit;
    exit = calm ? exit + (exitGoal - exit) * (1 - Math.exp(-dt * 9)) : Math.abs(exitGoal - exit) < 0.3 ? exitGoal : exit + (exitGoal - exit) * (1 - Math.exp(-dt * 6));
    wind *= Math.exp(-dt * 1.5);
    time.value += dt * (1 + wind * 0.5);
    flight += dt * (1 + wind * 9);
    tunnel += dt * (0.5 + wind * 4) + Math.abs(gap) * dt * 8;
    speed += (Math.min(1, Math.abs(gap) * 9) - speed) * (1 - Math.exp(-dt * 6));
    spin += dt * (0.55 + speed * 2.4 + wind);
    intro += dt / 2.8;
    pointer.sx += (pointer.x - pointer.sx) * (1 - Math.exp(-dt * 3)); pointer.sy += (pointer.y - pointer.sy) * (1 - Math.exp(-dt * 3));
    draw();
  }
  const onPointer = (e: PointerEvent) => { if (e.pointerType === "mouse") { pointer.x = (e.clientX / innerWidth) * 2 - 1; pointer.y = 1 - (e.clientY / innerHeight) * 2; pointer.seen = true; } };
  window.addEventListener("pointermove", onPointer, { passive: true });

  return {
    canvas,
    resize() { resize(); if (!raf && !dead) draw(); },
    setCalm(v: boolean) { calm = v; if (!raf && !dead) draw(); },
    // 처음 켤 때는 이동 연출 없이 그 화면의 하늘에서 시작한다.
    jump() { p = calm ? 1 : story.progress; exit = calm ? 1.6 : story.exit; },
    gust() { wind = 1; },
    play() { if (!raf && !dead) { last = performance.now(); raf = requestAnimationFrame(tick); } },
    still() { cancelAnimationFrame(raf); raf = 0; p = 1; exit = 1.6; intro = 1; flight = 12; if (!dead) draw(); },
    dispose() {
      dead = true; cancelAnimationFrame(raf); raf = 0;
      window.removeEventListener("pointermove", onPointer);
      scene.traverse((x) => {
        const m = x as THREE.Mesh;
        m.geometry?.dispose();
        for (const mat of [m.material].flat()) if (mat) { (mat as THREE.MeshStandardMaterial).map?.dispose(); mat.dispose(); }
      });
      lens.dispose(); renderer.dispose();
    },
  };
}
export type World = Awaited<ReturnType<typeof createWorld>>;
