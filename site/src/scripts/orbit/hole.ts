// Buraco negro de Schwarzschild em WebGL: cada pixel lança um raio que a gravidade curva
// (aceleração -3/2 h² r/|r|^5, unidades com raio de Schwarzschild = 1). O raio atravessa o
// disco de acreção quantas vezes a curva mandar, então o disco aparece por cima e por baixo
// da sombra, como nas imagens de simulação. Fundo transparente: a página aparece em volta.

const VERT = `
attribute vec2 aPos;
void main() { gl_Position = vec4(aPos, 0.0, 1.0); }
`;

const FRAG = `
precision highp float;
uniform vec2 uRes;
uniform float uSpin;
uniform float uAz;
uniform float uEl;
uniform float uZoom;

const float RIN = 3.0;
const float ROUT = 9.5;

float hash(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float noise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash(i);
  float b = hash(i + vec2(1.0, 0.0));
  float c = hash(i + vec2(0.0, 1.0));
  float d = hash(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// rampa de calor do site: #ff4a1c -> #ff7b1c -> #ffad33 -> #ffdb80 -> #fff8ec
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
  vec2 uv = (gl_FragCoord.xy - 0.5 * uRes) / uRes.y;

  float D = 30.0;
  vec3 cam = D * vec3(sin(uAz) * cos(uEl), sin(uEl), -cos(uAz) * cos(uEl));
  vec3 fwd = normalize(-cam);
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), fwd));
  vec3 up = cross(fwd, right);
  vec3 vel = normalize(fwd + (uv.x * right + uv.y * up) / uZoom);
  vec3 pos = cam;
  vec3 hv = cross(pos, vel);
  float h2 = dot(hv, hv);

  vec3 col = vec3(0.0);
  float alpha = 0.0;

  for (int i = 0; i < 180; i++) {
    float r2 = dot(pos, pos);
    float r = sqrt(r2);
    if (r < 1.0) {
      alpha = 1.0; // horizonte: o que sobrou do raio é preto
      break;
    }
    if (r > D + 2.0 && dot(pos, vel) > 0.0) break; // escapou
    float dt = clamp(0.07 * r, 0.03, 1.5);
    vec3 prev = pos;
    vel += -1.5 * h2 * pos / (r2 * r2 * r) * dt;
    pos += vel * dt;

    if (prev.y * pos.y < 0.0) {
      vec3 p = mix(prev, pos, prev.y / (prev.y - pos.y));
      float rc = length(p.xz);
      if (rc > RIN && rc < ROUT) {
        // rotação diferencial: o lado de dentro gira mais rápido (Kepler)
        float a = atan(p.z, p.x) - uSpin * 3.2 / pow(rc, 1.5);
        vec2 q = vec2(cos(a), sin(a)) * rc;
        float n = noise(q * 1.7) * 0.6 + noise(q * 4.3 + 7.0) * 0.4;
        float rings = 0.75 + 0.25 * sin(rc * 6.0 + n * 3.0);
        float temp = pow(RIN / rc, 1.1);

        // Doppler relativístico: o lado que vem na direção da câmera brilha mais
        float v = sqrt(0.5 / rc);
        vec3 vdir = normalize(vec3(-p.z, 0.0, p.x));
        float gamma = 1.0 / sqrt(1.0 - v * v);
        float dop = 1.0 / (gamma * (1.0 - v * dot(vdir, -normalize(vel))));
        float g = dop * sqrt(1.0 - 1.0 / rc);

        float I = temp * pow(g, 2.2) * rings * (0.5 + 0.8 * n) * 1.6;
        float edge = smoothstep(RIN, RIN + 0.4, rc) * (1.0 - smoothstep(ROUT - 4.0, ROUT, rc));
        float aa = (1.0 - exp(-I * 2.4)) * edge;
        vec3 c = heat(1.0 - exp(-I * 0.9)) * (0.55 + 0.6 * (1.0 - exp(-I)));
        col += (1.0 - alpha) * c * aa;
        alpha += (1.0 - alpha) * aa;
        if (alpha > 0.985) break;
      }
    }
  }
  gl_FragColor = vec4(col, alpha);
}
`;

export interface HoleView {
  /** fase do disco (radianos acumulados) */
  spin: number;
  /** azimute e elevação da câmera, em radianos */
  az: number;
  el: number;
}

export interface Hole {
  render(view: HoleView): void;
  /** redimensiona para o tamanho CSS atual do canvas */
  resize(): void;
  /** fração da resolução CSS usada no render (o canvas é ampliado pelo CSS) */
  setScale(s: number): void;
  scale(): number;
}

function compile(gl: WebGLRenderingContext, type: number, src: string): WebGLShader {
  const sh = gl.createShader(type)!;
  gl.shaderSource(sh, src);
  gl.compileShader(sh);
  if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) throw new Error('shader');
  return sh;
}

/** null quando não há WebGL (a página mostra o buraco desenhado em CSS) */
export function createHole(canvas: HTMLCanvasElement, zoom: () => number): Hole | null {
  const gl = canvas.getContext('webgl', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    stencil: false,
    powerPreference: 'low-power',
  });
  if (!gl) return null;
  let prog: WebGLProgram;
  try {
    prog = gl.createProgram()!;
    gl.attachShader(prog, compile(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  } catch {
    return null;
  }
  gl.useProgram(prog);
  const buf = gl.createBuffer();
  gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, 'aPos');
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const u = {
    res: gl.getUniformLocation(prog, 'uRes'),
    spin: gl.getUniformLocation(prog, 'uSpin'),
    az: gl.getUniformLocation(prog, 'uAz'),
    el: gl.getUniformLocation(prog, 'uEl'),
    zoom: gl.getUniformLocation(prog, 'uZoom'),
  };

  let scale = 0.55;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr * scale));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr * scale));
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    gl.viewport(0, 0, w, h);
  };
  resize();

  return {
    render(view) {
      gl.uniform2f(u.res, canvas.width, canvas.height);
      gl.uniform1f(u.spin, view.spin);
      gl.uniform1f(u.az, view.az);
      gl.uniform1f(u.el, view.el);
      gl.uniform1f(u.zoom, zoom());
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    resize,
    setScale(s) {
      scale = s;
      resize();
    },
    scale: () => scale,
  };
}
