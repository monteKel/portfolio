// Camada 3D low poly por baixo do ASCII: a tela é coberta por uma malha de triângulos e cada
// triângulo recebe UMA cor, a de um raio de luz lançado do centro dele e curvado pela gravidade
// (mesma física do buraco dos projetos). O resultado tem a forma real de um buraco negro (sombra,
// anel de fótons, disco passando por cima e por baixo) com cara facetada de low poly.
// Alinhado ao motor ASCII: sombra com o raio R0 do anel de caracteres, mesma inclinação e giro.
// Roda no worker ou na thread principal.
import { R0, R_OUT, TILT } from './core';

type Surface = HTMLCanvasElement | OffscreenCanvas;

export interface LowPolyState {
  t: number;
  /** zoom total (cena x câmera) */
  zoom: number;
  /** centro do buraco em unidades de Y (y para baixo) */
  cx: number;
  cy: number;
  inc: number;
  /** velocidade base do disco (spin do motor ASCII) */
  w: number;
  /** 0-1: anel se desenhando no começo */
  ringK: number;
  /** 0-1: disco aceso */
  diskK: number;
  /** meia-largura até onde o disco já abriu (unidades de Y, como no ASCII) */
  span: number;
  flash: number;
  /** visibilidade geral (buraco pequeno aparecendo no modo órbita) */
  alpha: number;
  /** posição da grade ASCII: origem (px CSS) e px por unidade */
  ox: number;
  oy: number;
  unit: number;
  width: number;
  height: number;
}

// raio da sombra em unidades de Schwarzschild (parâmetro de impacto crítico 3√3/2)
const SHADOW = 2.598;
const ROUT = (R_OUT / R0) * SHADOW; // borda externa do disco igual à do ASCII

const VERT = `
precision highp float;
attribute vec2 aPos;  // vértice (px CSS)
attribute vec2 aCen;  // centro do triângulo (px CSS): os 3 vértices iguais = cor chapada
attribute vec3 aBary;
uniform vec2 uSize;
uniform vec2 uCenter;  // centro do buraco (px CSS)
uniform float uPxPerRs;
uniform float uEl;
uniform float uTilt;
uniform float uSpin;
uniform float uSpan;   // em unidades de Schwarzschild
uniform float uDiskK;
uniform float uRingK;
uniform float uFlash;
varying vec4 vCol;
varying vec3 vBary;

const float RIN = 3.0;
const float ROUT = ${ROUT.toFixed(3)};

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 heat(float x) {
  x = clamp(x, 0.0, 1.0) * 4.0;
  vec3 c0 = vec3(1.0, 0.29, 0.11);
  vec3 c1 = vec3(1.0, 0.48, 0.11);
  vec3 c2 = vec3(1.0, 0.68, 0.20);
  vec3 c3 = vec3(1.0, 0.86, 0.50);
  vec3 c4 = vec3(1.0, 0.97, 0.93);
  if (x < 1.0) return mix(c0, c1, x);
  if (x < 2.0) return mix(c1, c2, x - 1.0);
  if (x < 3.0) return mix(c2, c3, x - 2.0);
  return mix(c3, c4, x - 3.0);
}

void main() {
  vBary = aBary;
  vCol = vec4(0.0);
  // tela (y para baixo) -> plano da imagem alinhado ao disco, em unidades de Schwarzschild
  vec2 d = (aCen - uCenter) / uPxPerRs;
  float u = d.x * cos(uTilt) + d.y * sin(uTilt);
  float v = -d.x * sin(uTilt) + d.y * cos(uTilt);
  // longe do buraco: triângulo some (nem rasteriza)
  if (abs(u) > ROUT * 1.2 || abs(v) > ROUT * 0.62) {
    gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
    return;
  }
  // câmera ortográfica (raios paralelos, como o ASCII) afastada, olhando o centro
  float D = 40.0;
  vec3 fwd = vec3(0.0, -sin(uEl), cos(uEl));
  vec3 up = vec3(0.0, cos(uEl), sin(uEl));
  vec3 right = vec3(1.0, 0.0, 0.0);
  vec3 pos = -fwd * D + right * u + up * (-v);
  vec3 vel = fwd;
  vec3 hv = cross(pos, vel);
  float h2 = dot(hv, hv);
  vec3 col = vec3(0.0);
  float alpha = 0.0;
  for (int i = 0; i < 150; i++) {
    float r2 = dot(pos, pos);
    float r = sqrt(r2);
    if (r < 1.0) {
      alpha = 1.0;
      break;
    }
    if (r > D + 2.0 && dot(pos, vel) > 0.0) break;
    float dt = clamp(0.08 * r, 0.035, 1.6);
    vec3 prev = pos;
    vel += -1.5 * h2 * pos / (r2 * r2 * r) * dt;
    pos += vel * dt;
    if (prev.y * pos.y < 0.0) {
      vec3 p = mix(prev, pos, prev.y / (prev.y - pos.y));
      float rc = length(p.xz);
      if (rc > RIN && rc < ROUT && abs(p.x) < uSpan) {
        float a = atan(p.z, p.x) - uSpin * 3.2 / pow(rc, 1.5);
        vec2 q = vec2(cos(a), sin(a)) * rc;
        float n = noise(q * 1.5) * 0.6 + noise(q * 3.7 + 7.0) * 0.4;
        float rings = 0.75 + 0.25 * sin(rc * 5.0 + n * 3.0);
        float temp = pow(RIN / rc, 1.1);
        float vo = sqrt(0.5 / rc);
        vec3 vdir = normalize(vec3(-p.z, 0.0, p.x));
        float gam = 1.0 / sqrt(1.0 - vo * vo);
        float dop = 1.0 / (gam * (1.0 - vo * dot(vdir, -normalize(vel))));
        float g = dop * sqrt(1.0 - 1.0 / rc);
        float I = temp * pow(g, 2.2) * rings * (0.5 + 0.8 * n) * 1.6 * uDiskK * (1.0 + 1.2 * uFlash);
        float edge = smoothstep(RIN, RIN + 0.4, rc) * (1.0 - smoothstep(ROUT - 4.0, ROUT, rc));
        float aa = (1.0 - exp(-I * 2.4)) * edge;
        vec3 c = heat(1.0 - exp(-I * 0.9)) * (0.55 + 0.6 * (1.0 - exp(-I)));
        col += (1.0 - alpha) * c * aa;
        alpha += (1.0 - alpha) * aa;
        if (alpha > 0.98) break;
      }
    }
  }
  // sombra aparece junto com o anel do ASCII no começo
  vCol = vec4(col, alpha * mix(uRingK, 1.0, step(0.001, length(col))));
  gl_Position = vec4(aPos.x / uSize.x * 2.0 - 1.0, 1.0 - aPos.y / uSize.y * 2.0, 0.0, 1.0);
}
`;

const FRAG = (deriv: boolean) => `
${deriv ? '#extension GL_OES_standard_derivatives : enable' : ''}
precision mediump float;
uniform float uAlpha;
varying vec4 vCol;
varying vec3 vBary;
void main() {
  float e = min(min(vBary.x, vBary.y), vBary.z);
  ${deriv ? 'float fw = fwidth(e) * 1.1;' : 'float fw = 0.05;'}
  float line = 1.0 - smoothstep(0.0, fw, e);
  // arestas um pouco mais escuras: as facetas aparecem
  vec3 c = vCol.rgb * (1.0 - 0.4 * line);
  float a = vCol.a * uAlpha;
  gl_FragColor = vec4(c * uAlpha, a);
}
`;

/** malha de triângulos irregulares cobrindo a tela; por vértice: pos(2) centro(2) bary(3) */
function buildMesh(width: number, height: number): Float32Array {
  const cell = width < 700 ? 11 : 14;
  const cols = Math.ceil(width / cell) + 1;
  const rows = Math.ceil(height / cell) + 1;
  const jit = (i: number, j: number, k: number) => {
    const s = Math.sin(i * 127.1 + j * 311.7 + k * 74.7) * 43758.5453;
    return (s - Math.floor(s) - 0.5) * cell * 0.7;
  };
  const P = (i: number, j: number): [number, number] => {
    const edge = i === 0 || j === 0 || i === cols || j === rows;
    return [i * cell + (edge ? 0 : jit(i, j, 1)), j * cell + (edge ? 0 : jit(i, j, 2))];
  };
  const out = new Float32Array(cols * rows * 2 * 3 * 7);
  let o = 0;
  const tri = (a: [number, number], b: [number, number], c: [number, number]) => {
    const cx = (a[0] + b[0] + c[0]) / 3;
    const cy = (a[1] + b[1] + c[1]) / 3;
    const pts = [a, b, c];
    for (let k = 0; k < 3; k++) {
      out[o++] = pts[k]![0];
      out[o++] = pts[k]![1];
      out[o++] = cx;
      out[o++] = cy;
      out[o++] = k === 0 ? 1 : 0;
      out[o++] = k === 1 ? 1 : 0;
      out[o++] = k === 2 ? 1 : 0;
    }
  };
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const a = P(i, j);
      const b = P(i + 1, j);
      const c = P(i, j + 1);
      const d = P(i + 1, j + 1);
      // diagonal alternada: facetas sem direção dominante
      if ((i + j) & 1) {
        tri(a, b, d);
        tri(a, d, c);
      } else {
        tri(a, b, c);
        tri(b, d, c);
      }
    }
  }
  return out.subarray(0, o);
}

export interface LowPoly {
  resize(width: number, height: number, dpr: number): void;
  render(s: LowPolyState): void;
}

export function createLowPoly(canvas: Surface): LowPoly | null {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: true,
    depth: false,
    powerPreference: 'low-power',
  }) as WebGLRenderingContext | null;
  if (!gl) return null;
  const deriv = !!gl.getExtension('OES_standard_derivatives');
  const sh = (type: number, src: string) => {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    return gl.getShaderParameter(s, gl.COMPILE_STATUS) ? s : null;
  };
  const vs = sh(gl.VERTEX_SHADER, VERT);
  const fs = sh(gl.FRAGMENT_SHADER, FRAG(deriv));
  if (!vs || !fs) return null;
  const prog = gl.createProgram()!;
  gl.attachShader(prog, vs);
  gl.attachShader(prog, fs);
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);

  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  const attr = (name: string, size: number, offset: number) => {
    const loc = gl.getAttribLocation(prog, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 28, offset * 4);
  };
  attr('aPos', 2, 0);
  attr('aCen', 2, 2);
  attr('aBary', 3, 4);
  const U = (n: string) => gl.getUniformLocation(prog, n);
  const u = {
    size: U('uSize'),
    center: U('uCenter'),
    pxPerRs: U('uPxPerRs'),
    el: U('uEl'),
    tilt: U('uTilt'),
    spin: U('uSpin'),
    span: U('uSpan'),
    diskK: U('uDiskK'),
    ringK: U('uRingK'),
    flash: U('uFlash'),
    alpha: U('uAlpha'),
  };
  let count = 0;
  let meshW = 0;
  let meshH = 0;

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  return {
    resize(width, height, dpr) {
      const d = Math.min(dpr, 1.5);
      canvas.width = Math.max(1, Math.round(width * d));
      canvas.height = Math.max(1, Math.round(height * d));
      gl.viewport(0, 0, canvas.width, canvas.height);
      if (width !== meshW || height !== meshH) {
        const mesh = buildMesh(width, height);
        gl.bufferData(gl.ARRAY_BUFFER, mesh, gl.STATIC_DRAW);
        count = mesh.length / 7;
        meshW = width;
        meshH = height;
      }
    },
    render(s) {
      gl.clear(gl.COLOR_BUFFER_BIT);
      if (s.alpha < 0.01 || !count) return;
      const pxPerRs = (R0 * s.zoom * s.unit) / SHADOW;
      gl.uniform2f(u.size, s.width, s.height);
      gl.uniform2f(u.center, s.ox + s.cx * s.unit, s.oy + s.cy * s.unit);
      gl.uniform1f(u.pxPerRs, pxPerRs);
      gl.uniform1f(u.el, Math.PI / 2 - s.inc);
      gl.uniform1f(u.tilt, TILT);
      gl.uniform1f(u.spin, s.w * s.t * 1.6);
      gl.uniform1f(u.span, (s.span / R0) * SHADOW);
      gl.uniform1f(u.diskK, s.diskK);
      gl.uniform1f(u.ringK, s.ringK);
      gl.uniform1f(u.flash, s.flash);
      gl.uniform1f(u.alpha, s.alpha);
      gl.drawArrays(gl.TRIANGLES, 0, count);
    },
  };
}
