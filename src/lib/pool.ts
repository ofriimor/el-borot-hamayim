/**
 * The water of the launch screen, drawn by the graphics chip. One thing happens, twice: a drop falls and its ripple
 * crosses the screen. The first ripple turns the sky into a pool with the name lying in it, the second opens the pool
 * and the app is inside. Everything on the way — the name, the light on the floor — bends with the same waves.
 * Runs in a worker where it can (src/workers/pool.ts), so loading the app never holds a frame.
 */
export interface Pool {
  /** Opens the water from this point (CSS pixels). */
  open: (x: number, y: number) => void;
  stop: () => void;
}
export interface PoolSize {
  w: number;
  h: number;
  dpr: number;
  /** Where the name lies: centre and size, CSS pixels. */
  label: { x: number; y: number; w: number; h: number };
}

/** Seconds: the drop lands, the first ripple has crossed, the water opens by itself, and how long the opening takes. */
export const POOL = { land: 0.3, crossed: 1.35, open: 1.85, opening: 0.95 };

const VERT = `attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}`;
const FRAG = `
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
uniform vec2 uRes, uFrom;
uniform vec4 uBox;
uniform float uPx, uT, uR1, uR2, uCalm;
uniform sampler2D uLabel;
const vec3 SKY = vec3(.776,.890,.945), MID = vec3(.196,.463,.541), DEEP = vec3(.118,.235,.263), CREAM = vec3(.957,.941,.902), GLOW = vec3(.62,.84,.90);

// A front that is water, not a compass circle.
float front(vec2 d, float r){
  float a = atan(d.y, d.x);
  return length(d) - r - min(r, 150. + r*.1) * (.018*sin(3.*a + uT*1.7) + .013*sin(5.*a - uT*2.3) + .009*sin(8.*a + uT*3.1));
}
// The ripple around a front: a crest on it, and smaller ones following behind.
float ripple(float x, float L){
  float k = x / L;
  float e = k > 0. ? exp(-k*k*5.) : exp(k*.62);
  return cos(k*4.6) * e;
}
float still(vec2 p){
  p /= 74.;
  return sin(p.x*1.1 + uT*1.3 + sin(p.y*.9 - uT*.7)) * .5 + sin(p.y*1.5 - uT*1.1 + sin(p.x*.8 + uT*.6)) * .5;
}
float height(vec2 p, vec2 c, float L){
  float h = still(p) * (1.5 + uCalm*2.2);
  float s1 = smoothstep(0., L*2., uR1);
  h += ripple(front(p - c, uR1), L) * 7.5 * s1 * (.35 + .65*uCalm);
  if (uR2 > 0.) h += ripple(front(p - uFrom, uR2), L*1.25) * 9. * smoothstep(0., L*1.5, uR2);
  return h;
}
// Light on the floor of the pool.
float light(vec2 p){
  vec2 q = p / 96.;
  float t = uT * 1.25;
  q += .55 * vec2(sin(q.y*1.3 + t*.8), cos(q.x*1.2 - t*.7));
  q += .35 * vec2(sin(q.y*2.7 - t*1.1), cos(q.x*2.4 + t*.9));
  float v = sin(q.x + t*.3) + sin(q.y*1.1 - t*.4) + sin((q.x + q.y)*.8 + t*.5);
  float w = 1. - min(abs(v) / 1.5, 1.);
  return w * w * (3. - 2.*w);
}
vec4 label(vec2 p){
  vec2 u = (p - uBox.xy) / uBox.zw + .5;
  vec2 k = step(vec2(0.), u) * step(u, vec2(1.));
  return texture2D(uLabel, u) * k.x * k.y;
}
void main(){
  vec2 p = vec2(gl_FragCoord.x, uRes.y*uPx - gl_FragCoord.y) / uPx;
  vec2 c = uBox.xy;
  float U = min(min(uRes.x, uRes.y), 620.), L = U * .105;
  float e = 1.5, h = height(p, c, L);
  vec2 g = vec2(height(p + vec2(e,0.), c, L) - h, height(p + vec2(0.,e), c, L) - h) / e;
  vec2 q = p - g * 30.;

  float d1 = front(p - c, uR1);
  float inside = uR1 > 0. ? 1. - smoothstep(-.8, .8, d1) : 0.;

  // The sky, with the ripple passing over it.
  float shine = dot(g, vec2(-.6, -.8));
  vec3 sky = SKY + shine * .13;

  // The pool.
  float far = length((q - c) / vec2(max(uRes.x, 520.), uRes.y) * vec2(1.05, 1.35));
  vec3 col = mix(MID, DEEP, smoothstep(.02, .78, far));
  col += GLOW * light(q + g*40.) * .10 * (1. - .55*smoothstep(.1, .8, far));
  vec4 t = label(q);
  // Light splits a little where the water is steep.
  vec2 s = g * 2.2;
  t.r = label(q + s).r; t.b = label(q - s).b;
  col = col * (1. - t.a) + t.rgb;
  col += GLOW * max(shine, 0.) * .50 - vec3(.10,.09,.08) * max(-shine, 0.);
  col += CREAM * pow(clamp(shine*2.1, 0., 1.), 4.) * .5;

  col = mix(sky, col, inside);
  // The drop on its way down, and the lit lip of its ripple.
  float k = clamp(uT / ${POOL.land.toFixed(2)}, 0., 1.);
  float dr = mix(U*.085, 2., k*k);
  float drop = (1. - smoothstep(dr - 1., dr + 1., length(p - c))) * step(uT, ${POOL.land.toFixed(2)}) * smoothstep(0., .35, k);
  col = mix(col, MID, drop);
  col += CREAM * exp(-abs(d1 + 1.5) / 1.8) * .30 * step(1., uR1);

  float a = 1.;
  if (uR2 > 0.) {
    float d2 = front(p - uFrom, uR2);
    float hole = 1. - smoothstep(-.8, .8, d2);
    // Just inside the edge the app is seen through a last thin sheet of water.
    float film = exp(d2 / (U*.16)) * hole;
    float crest = pow(clamp(shine*1.5, 0., 1.), 2.) * film;
    col += CREAM * exp(-abs(d2 - 1.5) / 2.2) * .45;
    col = mix(col, mix(GLOW, CREAM, crest), hole);
    a = mix(1., clamp(film*.34 + crest*.6, 0., 1.), hole);
  }
  gl_FragColor = vec4(clamp(col, 0., 1.) * a, a);
}`;

const smooth = (x: number) => x * x * (3 - 2 * x);

/** Draws the scene at any moment. `open` is the seconds since the water started to open, or null. */
export function makePool(canvas: HTMLCanvasElement | OffscreenCanvas, size: PoolSize, label: TexImageSource) {
  const gl = canvas.getContext("webgl", { alpha: true, premultipliedAlpha: true, antialias: false, depth: false, stencil: false, powerPreference: "high-performance" }) as WebGLRenderingContext | null;
  if (!gl) return null;
  const prog = gl.createProgram()!;
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
    const s = gl.createShader(type)!;
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.bindAttribLocation(prog, 0, "a");
  gl.vertexAttribPointer(gl.getAttribLocation(prog, "a"), 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, label);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]] as const) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const at = Object.fromEntries(["uRes", "uFrom", "uBox", "uPx", "uT", "uR1", "uR2", "uCalm"].map((n) => [n, gl.getUniformLocation(prog, n)]));
  const { w, h, label: b } = size;
  gl.uniform2f(at.uRes, w, h);
  gl.uniform4f(at.uBox, b.x, b.y, b.w, b.h);

  const reach = (x: number, y: number) => Math.hypot(Math.max(x, w - x), Math.max(y, h - y)) * 1.08 + 40;
  let px = 0;
  const scale = (next: number) => {
    px = next;
    canvas.width = Math.round(w * px);
    canvas.height = Math.round(h * px);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(at.uPx, canvas.height / h);
  };
  scale(Math.min(size.dpr, 2, Math.sqrt(2.6e6 / (w * h))));

  return {
    /** Fewer pixels, for a phone that cannot keep up. */
    lighter: () => scale(px * 0.7),
    draw(t: number, open: number | null, from: { x: number; y: number }) {
      const a = Math.max(0, Math.min(1, (t - POOL.land) / (POOL.crossed - POOL.land)));
      gl.uniform1f(at.uT, t);
      gl.uniform1f(at.uR1, t > POOL.land ? 2 + reach(b.x, b.y) * 1.25 * a ** 1.3 : 0);
      gl.uniform1f(at.uCalm, Math.exp(-Math.max(0, t - POOL.land - 0.25) * 2.4));
      const o = open == null ? 0 : Math.min(1, open / POOL.opening);
      gl.uniform1f(at.uR2, open == null ? 0 : 1 + reach(from.x, from.y) * (0.35 * o + 0.65 * smooth(o) * o));
      gl.uniform2f(at.uFrom, from.x, from.y);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
    free: () => gl.getExtension("WEBGL_lose_context")?.loseContext(),
  };
}

/** Plays it. A frame that comes late slows the water for a moment; it never jumps. */
export function playPool(canvas: HTMLCanvasElement | OffscreenCanvas, size: PoolSize, label: TexImageSource, on: (e: "ready" | "open" | "done") => void): Pool | null {
  const pool = makePool(canvas, size, label);
  if (!pool) return null;
  let t = 0,
    last = 0,
    frames = 0,
    slow = 0,
    opened: number | null = null,
    raf = 0,
    over = false;
  let from = { x: size.label.x, y: size.label.y };
  const open = (x: number, y: number) => {
    if (opened != null) return;
    from = { x, y };
    opened = 0;
    on("open");
  };
  const stop = () => {
    if (over) return;
    over = true;
    cancelAnimationFrame(raf);
    pool.free();
  };
  const step = (now: number) => {
    if (over) return;
    const dt = last ? Math.min((now - last) / 1000, 1 / 24) : 0;
    if (last && now - last > 26) slow++;
    last = now;
    t += dt;
    if (opened != null) opened += dt;
    else if (t >= POOL.open) open(from.x, from.y);
    if (++frames === 3) on("ready");
    if (frames > 6 && slow >= 5) {
      pool.lighter();
      slow = -12;
    }
    pool.draw(t, opened, from);
    if (opened != null && opened >= POOL.opening) {
      on("done");
      return stop();
    }
    raf = requestAnimationFrame(step);
  };
  raf = requestAnimationFrame(step);
  return { open, stop };
}
