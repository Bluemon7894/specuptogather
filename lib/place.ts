import * as THREE from "three";

/* 장소: 산으로 둘러싸인 호수, 그 위의 하늘, 그리고 공고 수천 장이 도는 회오리.
   하늘·물·산·종이가 같은 빛(등불과 해)을 받도록 uniform을 함께 쓴다. */
export const TAN = Math.tan((20 * Math.PI) / 180);
export const WATER = -1.75;

const NOISE = `
  float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
  float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * noise(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= 0.5; } return s; }`;

export function createShared() {
  const c = (r = 0, g = 0, b = 0) => ({ value: new THREE.Color(r, g, b) }), n = (v = 0) => ({ value: v }), v2 = () => ({ value: new THREE.Vector2() }), v3 = () => ({ value: new THREE.Vector3() });
  return { time: n(), top: c(), bottom: c(), sun: v2(), sunCol: c(1, 0.72, 0.45), sunI: n(), core: v3(), coreQ: v2(), coreR: v2(), coreCol: c(1, 0.62, 0.3), coreI: n(1), pitch: n(), aspect: n(1), night: n(1), travel: n() };
}
export type Shared = ReturnType<typeof createShared>;

export function createSky(U: Shared) {
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: U, depthTest: false, depthWrite: false,
    vertexShader: "varying vec2 n; void main(){ n = position.xy; gl_Position = vec4(position.xy, 1.0, 1.0); }",
    fragmentShader: `varying vec2 n; uniform vec3 top, bottom, sunCol, coreCol; uniform vec2 sun, coreQ, coreR; uniform float time, sunI, coreI, pitch, aspect, night, travel;
      ${NOISE}
      vec3 skyAt(vec2 q){
        vec3 c = mix(bottom, top, smoothstep(-0.03, 0.44, q.y));
        float cloud = smoothstep(0.42, 0.95, fbm(vec2(q.x * 3.2 + time * 0.008, q.y * 11.0 - time * 0.004) + 3.0)) * smoothstep(0.02, 0.16, q.y);
        float d = length(q - sun);
        c = mix(c, mix(bottom * 1.05, sunCol, 0.35 * exp(-d * 3.0) * min(sunI, 1.0)), cloud * 0.55);
        c += sunCol * sunI * (exp(-d * 6.5) * 0.42 + exp(-d * 24.0) * 0.8 + smoothstep(0.034, 0.028, d) * 3.0);
        return c;
      }
      float star(vec2 q){ vec2 g = q * 95.0, i = floor(g); float r = hash(i); vec2 o = vec2(hash(i + 7.0), hash(i + 13.0)) * 0.6 + 0.2;
        return step(0.955, r) * smoothstep(0.13, 0.0, length(fract(g) - o)) * (0.55 + 0.45 * sin(time * (1.0 + r * 2.0) + r * 90.0)); }
      void main(){
        vec2 q = vec2(n.x * aspect, n.y) * ${TAN.toFixed(5)}; q.y += pitch;
        vec3 c;
        if (q.y >= 0.0) {
          float d = length(q - coreQ);
          c = skyAt(q) + night * star(q) * smoothstep(0.02, 0.2, q.y) * 0.9;
          c += coreCol * coreI * (exp(-d * 9.0) * 0.2 + exp(-d * 34.0) * 1.3 + exp(-d * d * 5200.0) * 5.0);
        } else {
          float e = -q.y; vec2 w = vec2(q.x, 1.0) * 1.75 / max(e, 0.006); w.y += travel;
          float far = smoothstep(0.004, 0.07, e);
          vec2 r = vec2(fbm(w * vec2(1.1, 0.8) + time * 0.22), fbm(w * vec2(1.3, 0.9) - time * 0.19 + 9.0)) - 0.47;
          vec2 m = vec2(q.x + r.x * 0.05 * far, e + r.y * (0.05 + e * 0.75) * far);
          c = skyAt(vec2(m.x, abs(m.y))) * mix(0.96, mix(0.72, 0.5, night), smoothstep(0.0, 0.36, e));
          vec2 k = vec2(m.x - coreR.x, (m.y - coreR.y) * 0.42); float d = length(k);
          c += coreCol * coreI * (exp(-d * 11.0) * 0.4 + exp(-d * 42.0) * 1.4);
          c += bottom * 0.10 * smoothstep(0.12, 0.42, r.x + r.y) * far;
        }
        c = mix(c, bottom * 1.12, exp(-abs(q.y) * 55.0) * 0.5);
        gl_FragColor = vec4(c, 1.0);
      }`,
  }));
  mesh.frustumCulled = false; mesh.renderOrder = -10;
  return mesh;
}

const h2 = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x: number, y: number) {
  const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g);
  return (h2(i, j) * (1 - f) + h2(i + 1, j) * f) * (1 - g) + (h2(i, j + 1) * (1 - f) + h2(i + 1, j + 1) * f) * g;
}
const sm = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

export function createMountains(U: Shared, small: boolean) {
  const W = 190, D = 150, geo = new THREE.PlaneGeometry(W, D, small ? 130 : 240, small ? 100 : 180);
  geo.rotateX(-Math.PI / 2); geo.translate(0, 0, -D / 2 - 6);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    let h = 0, a = 1, f = 0.032;
    for (let o = 0; o < 7; o++) { const r = 1 - Math.abs(vnoise(x * f + 40 + o * 9, z * f + 17) * 2 - 1); h += r * r * a; a *= 0.47; f *= 2.05; }
    const shore = 13 + vnoise(z * 0.09, 3) * 13 + Math.max(0, -z - 30) * 0.05;
    const side = sm(shore, shore + 34, Math.abs(x)), back = sm(88, 128, -z);
    pos.setY(i, Math.max(side, back) * (h * 15 - 4.6) * (1 + back * 0.5) - 0.4);
  }
  geo.computeVertexNormals();
  const make = (flip: number) => {
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { ...U, flip: { value: flip } }, side: THREE.DoubleSide,
      vertexShader: `uniform float flip, time; varying vec3 vN, vP, vW; varying float vH;
        void main(){ vN = normal; vP = position; vH = position.y; vec3 p = position;
          p.y = ${WATER.toFixed(2)} + p.y * flip; vec4 w = modelMatrix * vec4(p, 1.0);
          if (flip < 0.0) w.x += sin(w.y * 7.0 + time * 1.4) * 0.05 * -w.y; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `uniform float flip, time, sunI, coreI, night; uniform vec3 top, bottom, sunCol, coreCol, core; uniform vec2 sun; varying vec3 vN, vP, vW; varying float vH;
        ${NOISE}
        void main(){
          if (vH < 0.0) discard;
          vec2 u = vP.xz * 1.7; float e = 0.12, a = fbm(u), ax = fbm(u + vec2(e, 0.0)), ay = fbm(u + vec2(0.0, e));
          vec3 N = normalize(vN + vec3(a - ax, 0.0, a - ay) * 4.2);
          vec3 L = normalize(vec3(sun.x, max(sun.y, 0.05) + 0.12, -0.72)), M = normalize(vec3(-0.5, 0.75, 0.35));
          vec3 rock = mix(vec3(0.17, 0.20, 0.27), vec3(0.62, 0.68, 0.80), smoothstep(0.45, 0.85, N.y + (a - 0.5) * 0.5));
          vec3 c = rock * (top * 0.9 + bottom * 0.35) * (0.45 + 0.55 * N.y);
          c += rock * vec3(0.30, 0.44, 0.88) * pow(max(dot(N, M), 0.0), 1.5) * 0.62 * night;
          c += rock * sunCol * sunI * pow(max(dot(N, L) * 0.5 + 0.5, 0.0), 2.0) * 0.55;
          vec3 K = core - vW; float d2 = dot(K, K);
          c += rock * coreCol * coreI * max(dot(N, normalize(K)) * 0.6 + 0.4, 0.0) * 34.0 / (28.0 + d2);
          float dist = length(vW - vec3(0.0, 0.0, 10.0));
          float fog = 1.0 - exp(-dist * 0.0125) * mix(0.55, 1.0, smoothstep(0.0, 5.0, vH));
          vec2 q = vec2(vW.x, vW.y) / max(10.0 - vW.z, 0.1);
          vec3 air = mix(bottom, top, 0.16) + sunCol * sunI * exp(-length(q - sun) * 6.0) * 0.38;
          c = mix(c, air, clamp(fog, 0.0, 1.0));
          if (flip < 0.0) c = mix(c * 0.7, mix(bottom, top, 0.35) * 0.75, 0.3);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    mesh.frustumCulled = false; mesh.renderOrder = -5;
    return mesh;
  };
  const group = new THREE.Group();
  group.add(make(-1), make(1));
  return group;
}

/* 회오리 → 지나가는 터널 → 고른 공고를 도는 고리 → 하늘로 흩어짐. 위치는 모두 GPU가 계산한다. */
export function createSwarm(U: Shared, count: number) {
  const base = new THREE.PlaneGeometry(1, 0.72, 4, 2), geo = new THREE.InstancedBufferGeometry();
  geo.index = base.index; geo.attributes.position = base.attributes.position; geo.attributes.uv = base.attributes.uv;
  const seed = new Float32Array(count * 4);
  for (let i = 0; i < seed.length; i++) seed[i] = h2(i * 0.731, i % 97);
  geo.setAttribute("seed", new THREE.InstancedBufferAttribute(seed, 4)); geo.instanceCount = count;
  const own = { foot: { value: new THREE.Vector3() }, size: { value: 1 }, gather: { value: 0 }, ring: { value: 0 }, leave: { value: 0 }, tunnel: { value: 0 }, spin: { value: 0 }, center: { value: new THREE.Vector3() }, fit: { value: 1 }, pointer: { value: new THREE.Vector2(9, 9) }, wide: { value: 5 }, enter: { value: 0 }, pulse: { value: 0 } };
  const make = (flip: number) => {
    const mesh = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: { ...U, ...own, flip: { value: flip } }, side: THREE.DoubleSide,
      vertexShader: `attribute vec4 seed; uniform float flip, time, size, gather, ring, leave, tunnel, spin, fit, wide, enter, pulse; uniform vec3 foot, center; uniform vec2 pointer; varying vec2 vUv; varying vec3 vP; varying float vS;
        mat3 rot(vec3 a, float t){ float s = sin(t), c = cos(t), o = 1.0 - c; return mat3(o*a.x*a.x+c, o*a.x*a.y-a.z*s, o*a.z*a.x+a.y*s, o*a.x*a.y+a.z*s, o*a.y*a.y+c, o*a.y*a.z-a.x*s, o*a.z*a.x-a.y*s, o*a.y*a.z+a.x*s, o*a.z*a.z+c); }
        void main(){
          float T = 6.28318, h = pow(seed.x, 0.8);
          float stray = step(0.86, seed.w);
          float R = (0.22 + 3.5 * pow(h, 1.9)) * (0.72 + 0.5 * seed.z) * (1.0 + stray * (0.5 + seed.y)) * mix(3.4, 1.0, enter);
          float a = seed.y * T + spin * (1.5 - h) + h * 5.5;
          vec3 A = foot + vec3(cos(a) * R + sin(h * 4.0 + time * 0.5) * 0.35 * h, h * 5.6 + sin(time * 0.6 + seed.z * 20.0) * 0.12, sin(a) * R) * size;
          float len = 46.0, bz = mod(seed.x * len + tunnel * (0.75 + seed.z * 0.5), len) - len + 9.0;
          float b = seed.y * T + time * (0.05 + seed.z * 0.05) + bz * 0.05, br = 6.4 + seed.z * 8.0;
          vec3 B = vec3(cos(b) * br * max(1.0, wide / 5.0), sin(b) * br * 0.74, bz);
          float c = seed.y * T + spin * (0.55 + 0.4 * seed.z), cr = (2.75 + seed.z * seed.z * 1.5 + pulse * (0.3 + seed.w * 1.3)) * fit;
          vec3 C = center + vec3(cos(c) * cr, sin(c) * cr, -1.6 + (seed.x - 0.5) * 2.4 + sin(c * 2.0 + time) * 0.35);
          float g = smoothstep(seed.w * 0.45, seed.w * 0.45 + 0.55, gather), k = smoothstep(seed.z * 0.4, seed.z * 0.4 + 0.6, ring) * step(seed.x, 0.62);
          vec3 P = mix(mix(A, B, g), C, k);
          P += vec3(sin(g * 3.14) * cos(a), sin(g * 3.14) * 1.2, sin(g * 3.14) * 3.0);
          P += vec3((seed.y - 0.1) * 11.0, 6.0 + seed.z * 12.0, 4.0 * seed.x) * leave * leave;
          vec2 pv = P.xy - pointer * (10.0 - P.z) * ${TAN.toFixed(5)} * vec2(1.0, 1.0); float pd = length(pv);
          P.xy += pv / max(pd, 0.05) * exp(-pd * pd * 0.55) * 1.3;
          float sc = mix(mix(0.13 + 0.17 * seed.z, 0.24 + 0.42 * seed.w, g) * mix(size, 1.0, g), (0.10 + 0.16 * seed.w) * fit, k) * (1.0 - leave) * smoothstep(8.8, 6.2, P.z);
          if (flip < 0.0) sc *= 1.0 - smoothstep(0.0, 0.35, gather);
          vec3 q = position; q.z += 0.16 * sin(q.x * 3.2 + time * 1.6 + seed.y * 20.0);
          q = rot(normalize(seed.xyz - 0.5 + 0.001), time * (0.5 + seed.w * 1.3) + seed.x * 40.0 + spin * 0.4) * q * sc;
          vec3 W = P + q;
          if (flip < 0.0) { W.y = ${(2 * WATER).toFixed(2)} - W.y; W.x += sin(W.y * 9.0 + time * 2.2) * 0.07; }
          vUv = uv; vP = W; vS = seed.w; gl_Position = projectionMatrix * viewMatrix * vec4(W, 1.0);
        }`,
      fragmentShader: `uniform float flip, coreI, sunI, night; uniform vec3 core, coreCol, sunCol, top, bottom; varying vec2 vUv; varying vec3 vP; varying float vS;
        void main(){
          if (flip < 0.0 && vP.y > ${WATER.toFixed(2)}) discard;
          vec3 N = normalize(cross(dFdx(vP), dFdy(vP)));
          vec3 K = (flip < 0.0 ? vec3(core.x, ${(2 * WATER).toFixed(2)} - core.y, core.z) : core) - vP; float d2 = dot(K, K); K /= sqrt(d2);
          float line = step(0.12, vUv.x) * step(vUv.x, 0.5 + 0.38 * fract(floor(vUv.y * 7.0) * 0.37 + vS)) * step(0.45, fract(vUv.y * 7.0)) * step(0.14, vUv.y) * step(vUv.y, 0.86);
          vec3 ink = vUv.y > 0.71 ? vec3(0.10, 0.18, 0.62) : vec3(0.42, 0.47, 0.57);
          vec3 paper = mix(vec3(0.95, 0.94, 0.92), ink, line * (1.0 - smoothstep(0.03, 0.12, fwidth(vUv.y))) * 0.7);
          float through = abs(dot(N, K));
          vec3 c = paper * (top * 1.6 + bottom * 0.55 + vec3(0.05, 0.075, 0.15) * night);
          c += paper * vec3(0.32, 0.42, 0.75) * abs(dot(N, normalize(vec3(-0.5, 0.6, 0.6)))) * 0.42;
          c += paper * coreCol * coreI * (0.25 + through) * 5.2 / (1.4 + d2);
          c += paper * sunCol * sunI * 0.35;
          float fog = smoothstep(12.0, 42.0, 10.0 - vP.z);
          c = mix(c, mix(bottom, top, 0.4), fog * 0.85);
          if (flip < 0.0) c = mix(c * 0.55, bottom * 0.5, 0.35);
          gl_FragColor = vec4(c, 1.0);
        }`,
    }));
    mesh.frustumCulled = false;
    return mesh;
  };
  const front = make(1), mirror = make(-1);
  return { front, mirror, u: own };
}
