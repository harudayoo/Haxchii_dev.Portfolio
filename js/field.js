/* The particle field: one WebGL2 draw call, no 3D library.
   Every point stores a place in four shapes. Scrolling picks two neighbouring
   shapes and the vertex shader flies each point from one to the other. */
(() => {
  if (document.documentElement.dataset.view === 'clean') return;
  const canvas = document.getElementById('field');
  const anchors = [...document.querySelectorAll('[data-shape]')];
  const photo = document.querySelector('.hero-image');
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const gl = canvas && !calm.matches && canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true });
  if (!gl || anchors.length !== 4) return;

  const SIDE = innerWidth < 700 ? 120 : 185;
  const N = SIDE * SIDE;
  const state = { points: N, fps: 0, shape: 'portrait', morph: 0, intro: 0 };
  window.field = state;

  const VERT = `#version 300 es
  precision highp float;
  layout(location=0) in vec3 p0; layout(location=1) in vec3 p1;
  layout(location=2) in vec3 p2; layout(location=3) in vec3 p3;
  layout(location=4) in vec3 tint; layout(location=5) in vec4 rnd;
  uniform vec2 view; uniform vec3 mouse; uniform vec4 box[4];
  uniform int from, to; uniform float mixT, time, intro, dpr, side;
  uniform vec3 accent, ink; uniform vec2 look;
  out vec4 col;
  vec3 spin(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(c*p.x+s*p.z, p.y, c*p.z-s*p.x); }
  vec3 tip(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(p.x, c*p.y-s*p.z, s*p.y+c*p.z); }
  vec3 place(int i){
    vec3 p;
    if(i==0) p = tip(spin(p0, look.x*.35), look.y*.25);
    else if(i==1) p = tip(spin(p1, time*.22 + look.x*.4), .25 + look.y*.3);
    else if(i==2){
      p = p2;
      if(p.y > .28) p.y += .022*sin(p.x*9.+time*1.6) + .018*sin(p.z*11.-time*1.2);
      p = tip(spin(p, time*.12 + look.x*.4), -.5);
    }
    else { p = p3; p.y += .03*sin(p.x*4.+time*1.8); }
    float persp = 1./(1.+p.z*.28);
    return vec3(box[i].xy + p.xy*box[i].z*persp, persp);
  }
  vec4 paint(int i){
    if(i==0) return vec4(tint, 1.);
    float d = i==1 ? clamp(.75-p1.z*.45,.25,1.) : i==2 ? clamp(.8-p2.z*.3,.3,1.) : 1.;
    vec3 c = i==2 && p2.y < .2 ? mix(ink, accent, .35) : mix(accent, ink, step(.86, rnd.x)*.6);
    return vec4(c, d);
  }
  void main(){
    float lag = rnd.y*.45;
    float t = smoothstep(lag, lag+.55, mixT);
    vec3 a = place(from), b = place(to), p = mix(a, b, t);
    float air = sin(t*3.14159);
    p.xy += air*vec2(sin(rnd.z*40.+p.y*.006+time*.5), cos(rnd.w*40.+p.x*.006))*view.x*.09;
    float s = smoothstep(rnd.y*.5, rnd.y*.5+.5, intro);
    vec2 cloud = box[0].xy + (rnd.zw-.5)*view*1.5;
    p.xy = mix(cloud, p.xy, s);
    vec2 d = p.xy - mouse.xy; float len = length(d)+.001;
    float push = exp(-len*len/(2.*62.*62.))*mouse.z;
    p.xy += d/len*push*(46.+rnd.x*46.);
    vec4 c = mix(paint(from), paint(to), t);
    c.rgb = mix(c.rgb, accent, clamp(push*.9 + air*.8 + (1.-s), 0., 1.));
    c.a *= mix(1., .4, air)*mix(.35, 1., s);
    gl_Position = vec4(p.x/view.x*2.-1., 1.-p.y/view.y*2., 0., 1.);
    float grid = box[0].z*2./side*1.7;
    float loose = 1.5 + rnd.x*1.1;
    float w0 = (from==0 ? 1.-t : 0.) + (to==0 ? t : 0.);
    gl_PointSize = max(1., mix(loose*p.z, grid*p.z, min(w0,1.)*s))*dpr;
    col = vec4(c.rgb*c.a, c.a);
  }`;
  const FRAG = `#version 300 es
  precision mediump float; in vec4 col; out vec4 o;
  void main(){ vec2 q=gl_PointCoord-.5; float r=dot(q,q); if(r>.25) discard; o=col*smoothstep(.25,.16,r); }`;

  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    gl.attachShader(prog, s);
  }
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { console.warn(gl.getProgramInfoLog(prog)); return; }
  gl.useProgram(prog);
  const U = Object.fromEntries(['view', 'mouse', 'box', 'from', 'to', 'mixT', 'time', 'intro', 'dpr', 'side', 'accent', 'ink', 'look']
    .map((n) => [n, gl.getUniformLocation(prog, n)]));

  /* ── shapes, each inside a -1..1 box ── */
  const R = Math.random;
  const sampler = (w, h, draw) => {
    const c = Object.assign(document.createElement('canvas'), { width: w, height: h });
    const x = c.getContext('2d', { willReadFrequently: true });
    draw(x);
    return x.getImageData(0, 0, w, h).data;
  };

  function portrait() {
    const px = sampler(SIDE, SIDE, (x) => x.drawImage(photo, 0, 0, SIDE, SIDE));
    const pos = new Float32Array(N * 3), tint = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const cx = i % SIDE, cy = (i / SIDE) | 0;
      const [r, g, b] = [px[i * 4] / 255, px[i * 4 + 1] / 255, px[i * 4 + 2] / 255];
      let u = (cx + .5) / SIDE * 2 - 1, v = (cy + .5) / SIDE * 2 - 1;
      // points in the four corners fold inwards, which rounds the frame
      const ex = Math.max(Math.abs(u) - .86, 0), ey = Math.max(Math.abs(v) - .86, 0), e = Math.hypot(ex, ey);
      if (e > .14) { u = Math.sign(u) * (.86 + ex / e * .14); v = Math.sign(v) * (.86 + ey / e * .14); }
      const lum = r * .3 + g * .59 + b * .11;
      pos.set([u, v, .03 - lum * .06], i * 3);
      tint.set([r, g, b], i * 3);
    }
    return [pos, tint];
  }

  function graph() {
    const nodes = Array.from({ length: 46 }, (_, i) => {
      const y = 1 - (i + .5) / 46 * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996, k = .62 + (i * 37 % 10) / 26;
      return [Math.cos(a) * r * k, y * k, Math.sin(a) * r * k];
    });
    const edges = [];
    nodes.forEach((n, i) => nodes.map((m, j) => [Math.hypot(n[0] - m[0], n[1] - m[1], n[2] - m[2]), j])
      .sort((a, b) => a[0] - b[0]).slice(1, 4).forEach(([, j]) => i < j && edges.push([i, j])));
    const out = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      if (R() < .42) {
        const n = nodes[(R() * nodes.length) | 0], a = R() * 6.283, z = R() * 2 - 1, q = Math.sqrt(1 - z * z), r = .055 * Math.cbrt(R());
        out.set([n[0] + Math.cos(a) * q * r, n[1] + Math.sin(a) * q * r, n[2] + z * r], i * 3);
      } else {
        const [a, b] = edges[(R() * edges.length) | 0], t = R();
        out.set([0, 1, 2].map((k) => nodes[a][k] * (1 - t) + nodes[b][k] * t + (R() - .5) * .008), i * 3);
      }
    }
    return out;
  }

  function island() {
    const bump = (x, z, a, b, s, h) => h * Math.exp(-((x - a) ** 2 + (z - b) ** 2) / s);
    const height = (x, z) => {
      const d = Math.hypot(x + .15, z), cone = Math.max(0, .95 - d * 1.55);
      const crater = d < .13 ? (.13 - d) * 2.6 : 0;
      return cone - crater + bump(x, z, .62, .25, .02, .38) + bump(x, z, .42, -.5, .012, .24)
        + (cone > 0 ? .035 * Math.sin(Math.atan2(z, x + .15) * 13) * Math.min(d * 3, 1) : 0);
    };
    const out = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const land = R() < .62;
      let x, z, h, n = 0;
      do { const a = R() * 6.283, r = Math.sqrt(R()) * (land ? .85 : 1.05); x = Math.cos(a) * r; z = Math.sin(a) * r; h = height(x, z); } while (land && h < .05 && ++n < 30);
      if (land) h = Math.round(h * 26) / 26; // contour lines, like a survey map
      out.set([x, .32 - Math.max(h, 0), z], i * 3);
    }
    return out;
  }

  function greeting() {
    const W = 420, H = 200;
    const px = sampler(W, H, (x) => {
      x.font = '850 150px "Anybody", sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
      x.fillText('hello', W / 2, H / 2, W - 10);
    });
    const hits = [];
    for (let i = 0; i < W * H; i++) if (px[i * 4 + 3] > 128) hits.push(i);
    const out = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const h = hits[(R() * hits.length) | 0];
      out.set([((h % W) + R()) / W * 2 - 1, (((h / W) | 0) + R() - H / 2) / W * 2, (R() - .5) * .12], i * 3);
    }
    return out;
  }

  const attr = (loc, data, size) => {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
    gl.enableVertexAttribArray(loc);
    gl.vertexAttribPointer(loc, size, gl.FLOAT, false, 0, 0);
  };

  /* ── per-frame ── */
  const mouse = { x: -999, y: -999, power: 0, want: 0 }, look = [0, 0];
  let dpr = 1, goal = [[0, 0, 0], [0, 0, 0]], colors = null;
  const rgb = (name) => {
    const hex = getComputedStyle(document.documentElement).getPropertyValue(name).trim().slice(1);
    return [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  };
  const recolor = () => { goal = [rgb('--dust'), rgb('--dust-2')]; colors ||= goal.map((c) => [...c]); };
  const resize = () => {
    dpr = Math.min(devicePixelRatio || 1, 2);
    canvas.width = innerWidth * dpr; canvas.height = innerHeight * dpr;
    gl.viewport(0, 0, canvas.width, canvas.height);
  };
  const point = (e) => { mouse.x = e.clientX; mouse.y = e.clientY; mouse.want = 1; };
  addEventListener('pointermove', point, { passive: true });
  addEventListener('pointerdown', point, { passive: true });
  addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') mouse.want = 0; });
  addEventListener('pointercancel', () => { mouse.want = 0; });
  document.documentElement.addEventListener('mouseleave', () => { mouse.want = 0; });
  addEventListener('resize', resize);
  new MutationObserver(recolor).observe(document.documentElement, { attributeFilter: ['data-theme', 'data-ground'] });

  let last = 0, frames = 0, tick = 0, running = false;
  function frame(now) {
    if (document.hidden) { running = false; return; }
    const dt = Math.min(now - last, 64); last = now;
    if (++frames && now - tick > 500) { state.fps = Math.round(frames * 1000 / (now - tick)); tick = now; frames = 0; }
    mouse.power += (mouse.want - mouse.power) * (1 - Math.exp(-dt / 140));
    const k = 1 - Math.exp(-dt / 200);
    look[0] += ((mouse.want ? mouse.x / innerWidth * 2 - 1 : 0) - look[0]) * k;
    look[1] += ((mouse.want ? mouse.y / innerHeight * 2 - 1 : 0) - look[1]) * k;

    const ease = 1 - Math.exp(-dt / 220);
    colors.forEach((c, j) => c.forEach((v, q) => { c[q] += (goal[j][q] - v) * ease; }));

    const rects = anchors.map((a) => a.getBoundingClientRect());
    const mids = rects.map((r) => r.top + r.height / 2), eye = innerHeight / 2;
    let i = 0;
    while (i < 2 && mids[i + 1] < eye) i++;
    // hold each shape while it is on screen, fly during the gap between them
    const raw = (eye - mids[i]) / Math.max(mids[i + 1] - mids[i], 1);
    const hold = Math.min(.42, innerHeight * .3 / Math.max(mids[i + 1] - mids[i], 1));
    const t = Math.min(Math.max((raw - hold) / (1 - 2 * hold), 0), 1);
    state.morph = t; state.shape = anchors[t < .5 ? i : i + 1].dataset.shape;

    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
    gl.uniform2f(U.view, innerWidth, innerHeight);
    gl.uniform3f(U.mouse, mouse.x, mouse.y, mouse.power);
    gl.uniform4fv(U.box, rects.flatMap((r) => [r.left + r.width / 2, r.top + r.height / 2, r.width / 2, 0]));
    gl.uniform1i(U.from, i); gl.uniform1i(U.to, i + 1);
    gl.uniform1f(U.mixT, t); gl.uniform1f(U.time, now / 1000);
    gl.uniform1f(U.intro, state.intro); gl.uniform1f(U.dpr, dpr); gl.uniform1f(U.side, SIDE);
    gl.uniform3fv(U.accent, colors[0]); gl.uniform3fv(U.ink, colors[1]); gl.uniform2fv(U.look, look);
    gl.drawArrays(gl.POINTS, 0, N);
    requestAnimationFrame(frame);
  }
  const play = () => { if (!running && !document.hidden) { running = true; last = tick = performance.now(); frames = 0; requestAnimationFrame(frame); } };
  document.addEventListener('visibilitychange', play);
  const giveUp = () => document.documentElement.classList.remove('has-field');
  canvas.addEventListener('webglcontextlost', giveUp);

  Promise.all([photo.decode(), document.fonts.load('850 150px "Anybody"').catch(() => {})]).then(() => {
    const [pos, tint] = portrait(); // throws on file://, where browsers block pixel reads
    [pos, graph(), island(), greeting()].forEach((d, i) => attr(i, d, 3));
    attr(4, tint, 3);
    attr(5, Float32Array.from({ length: N * 4 }, R), 4);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    recolor(); resize();
    document.documentElement.classList.add('has-field');
    play();
    anime.animate(state, { intro: 1, duration: 2600, delay: 200, ease: 'inOut(2)' });
  }).catch(giveUp);
})();
