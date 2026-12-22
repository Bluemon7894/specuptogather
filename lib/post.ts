import * as THREE from "three";

/* 렌즈: 밝은 곳의 번짐, 빛줄기, 가장자리 색 번짐, 비네트, 필름 입자.
   장면은 선형 HDR로 그린 뒤 마지막에 한 번만 sRGB로 바꾼다. */
const VERT = "varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";

export function createLens(renderer: THREE.WebGLRenderer, small: boolean) {
  const opts = { type: THREE.HalfFloatType, depthBuffer: false } as const;
  const main = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: small ? 2 : 4 });
  const LEVELS = 5;
  const down = Array.from({ length: LEVELS }, () => new THREE.WebGLRenderTarget(4, 4, opts));
  const up = Array.from({ length: LEVELS - 1 }, () => new THREE.WebGLRenderTarget(4, 4, opts));
  const rays = new THREE.WebGLRenderTarget(4, 4, opts);

  const make = (uniforms: Record<string, THREE.IUniform>, fragmentShader: string) =>
    new THREE.ShaderMaterial({ uniforms, vertexShader: VERT, fragmentShader: `varying vec2 v;\n${fragmentShader}`, depthTest: false, depthWrite: false });
  const downMat = make({ t: { value: null }, px: { value: new THREE.Vector2() }, first: { value: 1 } }, `
    uniform sampler2D t; uniform vec2 px; uniform float first;
    vec3 s(vec2 o){ vec3 c = min(texture2D(t, v + o * px).rgb, 12.0); if (first > 0.5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(0.92, 1.5, l); } return c; }
    void main(){ gl_FragColor = vec4(s(vec2(0.0)) * 0.25 + (s(vec2(1.0, 1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, -1.0))) * 0.125 + (s(vec2(2.0, 0.0)) + s(vec2(-2.0, 0.0)) + s(vec2(0.0, 2.0)) + s(vec2(0.0, -2.0))) * 0.0625, 1.0); }`);
  const upMat = make({ t: { value: null }, b: { value: null }, px: { value: new THREE.Vector2() } }, `
    uniform sampler2D t; uniform sampler2D b; uniform vec2 px;
    vec3 s(vec2 o){ return texture2D(t, v + o * px).rgb; }
    void main(){ vec3 c = s(vec2(0.0)) * 4.0 + (s(vec2(1.0, 0.0)) + s(vec2(-1.0, 0.0)) + s(vec2(0.0, 1.0)) + s(vec2(0.0, -1.0))) * 2.0 + s(vec2(1.0, 1.0)) + s(vec2(-1.0, 1.0)) + s(vec2(1.0, -1.0)) + s(vec2(-1.0, -1.0));
      gl_FragColor = vec4(c / 16.0 + texture2D(b, v).rgb, 1.0); }`);
  const rayMat = make({ t: { value: null }, light: { value: new THREE.Vector2(0.5, 0.5) }, time: { value: 0 } }, `
    uniform sampler2D t; uniform vec2 light; uniform float time;
    void main(){ vec2 d = (light - v) / 36.0; float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233)) + time) * 43758.5453);
      vec2 p = v + d * j; vec3 c = vec3(0.0); float w = 1.0;
      for (int i = 0; i < 36; i++) { c += min(texture2D(t, p).rgb, 3.0) * w; w *= 0.955; p += d; }
      gl_FragColor = vec4(c / 22.0, 1.0); }`);
  const outMat = make({ scene: { value: null }, bloom: { value: null }, rays: { value: null }, glow: { value: 0.3 }, shaft: { value: 0.5 }, speed: { value: 0 }, vignette: { value: 0.5 }, time: { value: 0 } }, `
    uniform sampler2D scene; uniform sampler2D bloom; uniform sampler2D rays; uniform float glow, shaft, speed, vignette, time;
    float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main(){
      vec2 c = v - 0.5; float r = dot(c, c);
      vec2 o = c * r * (0.004 + speed * 0.05);
      vec3 col = vec3(texture2D(scene, v - o).r, texture2D(scene, v).g, texture2D(scene, v + o).b);
      col += texture2D(bloom, v).rgb * glow + texture2D(rays, v).rgb * shaft;
      col *= 1.0 - vignette * smoothstep(0.12, 0.72, r * 1.35);
      col = mix(col, 1.0 - exp(-(col - 0.8) * 5.0) * 0.2, step(0.8, col));
      col = mix(col * 12.92, 1.055 * pow(max(col, 0.0), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, col));
      gl_FragColor = vec4(col + (h(gl_FragCoord.xy + fract(time) * 91.7) - 0.5) * 0.013, 1.0);
    }`);

  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  quad.frustumCulled = false;
  const stage = new THREE.Scene(), eye = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  stage.add(quad);
  const pass = (mat: THREE.ShaderMaterial, to: THREE.WebGLRenderTarget | null) => { quad.material = mat; renderer.setRenderTarget(to); renderer.render(stage, eye); };

  return {
    out: outMat.uniforms, light: rayMat.uniforms.light.value as THREE.Vector2,
    resize(w: number, h: number) {
      main.setSize(w, h);
      down.forEach((t, i) => t.setSize(Math.max(2, w >> (i + 1)), Math.max(2, h >> (i + 1))));
      up.forEach((t, i) => t.setSize(down[i].width, down[i].height));
      rays.setSize(down[1].width, down[1].height);
    },
    render(scene: THREE.Scene, camera: THREE.Camera, time: number) {
      renderer.setRenderTarget(main); renderer.render(scene, camera);
      let src: THREE.WebGLRenderTarget = main;
      down.forEach((to, i) => { downMat.uniforms.t.value = src.texture; downMat.uniforms.px.value.set(1 / src.width, 1 / src.height); downMat.uniforms.first.value = i === 0 ? 1 : 0; pass(downMat, to); src = to; });
      for (let i = LEVELS - 2; i >= 0; i--) { upMat.uniforms.t.value = src.texture; upMat.uniforms.b.value = down[i].texture; upMat.uniforms.px.value.set(1 / src.width, 1 / src.height); pass(upMat, up[i]); src = up[i]; }
      rayMat.uniforms.t.value = down[1].texture; rayMat.uniforms.time.value = time % 10; pass(rayMat, rays);
      outMat.uniforms.scene.value = main.texture; outMat.uniforms.bloom.value = up[0].texture; outMat.uniforms.rays.value = rays.texture; outMat.uniforms.time.value = time % 100;
      pass(outMat, null);
    },
    dispose() { [main, rays, ...down, ...up].forEach((t) => t.dispose()); [downMat, upMat, rayMat, outMat].forEach((m) => m.dispose()); quad.geometry.dispose(); },
  };
}
