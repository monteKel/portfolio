// Camada 3D low poly por baixo do ASCII: esfera do horizonte (facetada, arestas acesas como
// gráfico vetorial de terminal), disco de acreção em anéis que giram em velocidades diferentes
// (Kepler) e o arco do lado de trás do disco curvado por cima da sombra. Mesmo sistema de
// coordenadas do motor ASCII (unidades de Y, inclinação INC, giro TILT), então os caracteres
// orbitam exatamente em cima da geometria. Roda no worker ou na thread principal.
import { R0, R_IN, R_OUT, TILT } from './core';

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
  /** 0-1: arestas da esfera acendendo (anel se desenhando) */
  ringK: number;
  /** 0-1: disco aberto / aceso */
  diskK: number;
  /** meia-largura até onde o disco já abriu (unidades do disco) */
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

const VERT = `
attribute vec3 aPos;
attribute vec3 aBary;
attribute vec4 aMeta; // tipo (0 esfera, 1 disco, 2 arco), velocidade, calor, ruído
uniform float uZoom;
uniform vec2 uCenter;
uniform float uInc;
uniform float uTilt;
uniform vec2 uOrigin;
uniform float uUnit;
uniform vec2 uSize;
uniform float uDiskT;
uniform float uSphereT;
varying vec3 vBary;
varying vec4 vMeta;
varying float vU;
varying float vDop;
void main() {
  vec3 p = aPos;
  float kind = aMeta.x;
  float u;
  float v;
  float depth;
  if (kind < 1.5) {
    // esfera gira devagar; cada anel do disco gira na própria velocidade
    float a = kind < 0.5 ? uSphereT : -uDiskT * aMeta.y;
    float ca = cos(a);
    float sa = sin(a);
    p = vec3(p.x * ca - p.y * sa, p.x * sa + p.y * ca, p.z);
    u = p.x;
    v = p.y * cos(uInc) - p.z * sin(uInc);
    depth = p.y * sin(uInc) + p.z * cos(uInc);
  } else {
    // arco: fica no plano da tela, atrás de tudo
    u = p.x;
    v = p.y;
    depth = -1.6;
  }
  vU = u;
  float rho = max(length(p.xy), 1e-4);
  vDop = 1.0 - 0.22 * p.x / rho; // lado que vem na sua direção (esquerda) mais claro
  vec2 sp = vec2(u * cos(uTilt) - v * sin(uTilt), u * sin(uTilt) + v * cos(uTilt));
  vec2 px = uOrigin + (uCenter + uZoom * sp) * uUnit;
  gl_Position = vec4(px.x / uSize.x * 2.0 - 1.0, 1.0 - px.y / uSize.y * 2.0, -depth * 0.25, 1.0);
  vBary = aBary;
  vMeta = aMeta;
}
`;

const FRAG = (deriv: boolean) => `
${deriv ? '#extension GL_OES_standard_derivatives : enable' : ''}
precision mediump float;
uniform float uRingK;
uniform float uDiskK;
uniform float uSpan;
uniform float uFlash;
uniform float uAlpha;
varying vec3 vBary;
varying vec4 vMeta;
varying float vU;
varying float vDop;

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
  float e = min(min(vBary.x, vBary.y), vBary.z);
  ${deriv ? 'float fw = fwidth(e) * 1.3;' : 'float fw = 0.04;'}
  float line = 1.0 - smoothstep(0.0, fw, e);
  float kind = vMeta.x;
  float boost = 1.0 + 1.4 * uFlash;
  vec3 col;
  float a;
  if (kind < 0.5) {
    // esfera: faces quase pretas (tapa o que está atrás), arestas âmbar
    vec3 face = vec3(0.018, 0.014, 0.01) * (0.6 + 0.8 * vMeta.w);
    vec3 edge = vec3(1.0, 0.48, 0.11) * 0.75 * uRingK * boost;
    col = mix(face, edge, line * uRingK);
    a = 1.0;
  } else if (kind < 1.5) {
    // disco: faces translúcidas, arestas acesas (o texto da página continua legível por cima)
    float h = vMeta.z * vDop;
    float k = uDiskK * smoothstep(0.0, ${(0.6 * R0).toFixed(3)}, uSpan - abs(vU));
    float face = (0.05 + 0.13 * h) * (0.7 + 0.6 * vMeta.w);
    float edgeA = 0.25 + 0.45 * h;
    a = clamp(mix(face, edgeA, line), 0.0, 1.0) * k;
    col = heat(h) * boost;
  } else {
    // arco de trás do disco: forte em cima da sombra, some nos lados, fino embaixo
    float h = vMeta.z;
    float face = h * (0.75 + 0.5 * vMeta.w);
    a = clamp(mix(face, face * 1.35 + 0.05 * h, line), 0.0, 1.0) * uDiskK;
    col = heat(0.25 + 0.6 * h) * boost;
  }
  a *= uAlpha;
  gl_FragColor = vec4(col * a, a);
}
`;

// ---------- geometria ----------
type Tri = { p: number[][]; kind: number; speed: number; heat: number; noise: number };

function hash(n: number): number {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
}

function icosphere(r: number): number[][][] {
  const t = (1 + Math.sqrt(5)) / 2;
  let v = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ].map((p) => norm(p));
  let f = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ];
  // uma subdivisão: 80 faces (ainda bem facetado)
  const mid = new Map<string, number>();
  const half = (a: number, b: number) => {
    const key = a < b ? `${a}_${b}` : `${b}_${a}`;
    let i = mid.get(key);
    if (i === undefined) {
      i = v.length;
      v.push(norm([(v[a]![0]! + v[b]![0]!) / 2, (v[a]![1]! + v[b]![1]!) / 2, (v[a]![2]! + v[b]![2]!) / 2]));
      mid.set(key, i);
    }
    return i;
  };
  const nf: number[][] = [];
  for (const [a, b, c] of f) {
    const ab = half(a!, b!);
    const bc = half(b!, c!);
    const ca = half(c!, a!);
    nf.push([a!, ab, ca], [b!, bc, ab], [c!, ca, bc], [ab, bc, ca]);
  }
  f = nf;
  v = v.map((p) => p.map((x) => x * r));
  return f.map((tri) => tri.map((i) => v[i]!));
}
function norm(p: number[]): number[] {
  const l = Math.hypot(p[0]!, p[1]!, p[2]!);
  return [p[0]! / l, p[1]! / l, p[2]! / l];
}

function build(): Float32Array {
  const tris: Tri[] = [];
  // esfera do horizonte (um pouco menor que a sombra do ASCII, para o anel de caracteres ficar por fora)
  icosphere(R0 * 0.94).forEach((p, i) => tris.push({ p, kind: 0, speed: 0, heat: 0, noise: hash(i) }));

  // disco: anéis com vértices irregulares (low poly), cada anel gira na sua velocidade
  const bands = 4;
  const segs = 34;
  for (let b = 0; b < bands; b++) {
    const r0 = R_IN + ((R_OUT - R_IN) * b) / bands;
    const r1 = R_IN + ((R_OUT - R_IN) * (b + 1)) / bands;
    const rm = (r0 + r1) / 2;
    const speed = Math.pow(R_IN / rm, 1.5) * 1.6;
    const heat = Math.min(1, 0.85 * Math.pow(R_IN / rm, 1.6));
    const jr = (r1 - r0) * 0.22;
    const pts = (r: number, s: number, salt: number) => {
      const a = (s / segs) * Math.PI * 2 + (hash(s * 7 + salt) - 0.5) * 0.06;
      const rr = r + (hash(s * 13 + salt) - 0.5) * jr;
      return [rr * Math.cos(a), rr * Math.sin(a), (hash(s * 3 + salt) - 0.5) * 0.012];
    };
    for (let s = 0; s < segs; s++) {
      const s1 = (s + 1) % segs;
      const a = pts(r0, s, b * 100);
      const bq = pts(r0, s1, b * 100);
      const c = pts(r1, s, b * 100 + 50);
      const d = pts(r1, s1, b * 100 + 50);
      tris.push({ p: [a, bq, c], kind: 1, speed, heat, noise: hash(b * 1000 + s) });
      tris.push({ p: [bq, d, c], kind: 1, speed, heat: heat * 0.92, noise: hash(b * 1000 + s + 500) });
    }
  }

  // arco de trás (lente): anel no plano da tela, mais largo em cima, fino nos lados
  const asegs = 40;
  const ring = (k: number, outer: boolean): number[] => {
    const a = (k / asegs) * Math.PI * 2; // o giro TILT entra no shader
    const top = 0.5 - 0.5 * Math.sin(a); // 1 em cima (y para baixo)
    const side = Math.pow(Math.abs(Math.cos(a)), 6);
    const r = outer ? R0 * (1.1 + 0.4 * top * top + 0.04 * (1 - top) - 0.06 * side) : R0 * 1.04;
    return [r * Math.cos(a), r * Math.sin(a), 0];
  };
  for (let k = 0; k < asegs; k++) {
    const a = ring(k, false);
    const b = ring(k + 1, false);
    const c = ring(k, true);
    const d = ring(k + 1, true);
    const am = ((k + 0.5) / asegs) * Math.PI * 2;
    const top = 0.5 - 0.5 * Math.sin(am);
    const side = Math.pow(Math.abs(Math.cos(am)), 3);
    // intensidade do arco: alta em cima, quase nada nos lados, um fio embaixo
    const heat = Math.max(0, 0.8 * top * top + 0.22 * (1 - top) - 0.35 * side);
    tris.push({ p: [a, b, c], kind: 2, speed: 0, heat, noise: hash(k + 9000) });
    tris.push({ p: [b, d, c], kind: 2, speed: 0, heat: heat * 0.9, noise: hash(k + 9500) });
  }

  // por vértice: pos(3) bary(3) meta(4)
  const out = new Float32Array(tris.length * 3 * 10);
  const bary = [
    [1, 0, 0],
    [0, 1, 0],
    [0, 0, 1],
  ];
  let o = 0;
  for (const t of tris) {
    for (let k = 0; k < 3; k++) {
      out.set(t.p[k]!, o);
      out.set(bary[k]!, o + 3);
      out.set([t.kind, t.speed, t.heat, t.noise], o + 6);
      o += 10;
    }
  }
  return out;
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
    depth: true,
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

  const data = build();
  const count = data.length / 10;
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
  const attr = (name: string, size: number, offset: number) => {
    const loc = gl.getAttribLocation(prog, name);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 40, offset * 4);
  };
  attr('aPos', 3, 0);
  attr('aBary', 3, 3);
  attr('aMeta', 4, 6);
  const U = (n: string) => gl.getUniformLocation(prog, n);
  const u = {
    zoom: U('uZoom'),
    center: U('uCenter'),
    inc: U('uInc'),
    tilt: U('uTilt'),
    origin: U('uOrigin'),
    unit: U('uUnit'),
    size: U('uSize'),
    diskT: U('uDiskT'),
    sphereT: U('uSphereT'),
    ringK: U('uRingK'),
    diskK: U('uDiskK'),
    span: U('uSpan'),
    flash: U('uFlash'),
    alpha: U('uAlpha'),
  };
  // ordem de desenho: arco (fundo), esfera (opaca, escreve profundidade), disco (transparente)
  const nSphere = 80 * 3;
  const nDisk = 4 * 34 * 2 * 3;
  const nArc = count - nSphere - nDisk;

  gl.enable(gl.BLEND);
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.enable(gl.DEPTH_TEST);
  gl.depthFunc(gl.LEQUAL);
  gl.clearColor(0, 0, 0, 0);

  return {
    resize(width, height, dpr) {
      const d = Math.min(dpr, 1.5);
      canvas.width = Math.max(1, Math.round(width * d));
      canvas.height = Math.max(1, Math.round(height * d));
      gl.viewport(0, 0, canvas.width, canvas.height);
    },
    render(s) {
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      if (s.alpha < 0.01) return;
      gl.uniform1f(u.zoom, s.zoom);
      gl.uniform2f(u.center, s.cx, s.cy);
      gl.uniform1f(u.inc, s.inc);
      gl.uniform1f(u.tilt, TILT);
      gl.uniform2f(u.origin, s.ox, s.oy);
      gl.uniform1f(u.unit, s.unit);
      gl.uniform2f(u.size, s.width, s.height);
      gl.uniform1f(u.diskT, s.w * s.t);
      gl.uniform1f(u.sphereT, s.t * 0.12);
      gl.uniform1f(u.ringK, s.ringK);
      gl.uniform1f(u.diskK, s.diskK);
      gl.uniform1f(u.span, s.span);
      gl.uniform1f(u.flash, s.flash);
      gl.uniform1f(u.alpha, s.alpha);
      // arco e disco não escrevem profundidade (transparentes); a esfera escreve
      gl.depthMask(false);
      gl.drawArrays(gl.TRIANGLES, nSphere + nDisk, nArc);
      gl.depthMask(true);
      gl.drawArrays(gl.TRIANGLES, 0, nSphere);
      gl.depthMask(false);
      gl.drawArrays(gl.TRIANGLES, nSphere, nDisk);
      gl.depthMask(true);
    },
  };
}
