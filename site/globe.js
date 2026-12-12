// Living World: the globe. No libraries. One full-screen WebGL2 pass draws the Earth as it is lit right now, its night lights,
// the air and the stars; the places are ordinary links laid over it.
const DATA = JSON.parse(document.getElementById('data').textContent);
const PLACES = DATA.cities;
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, attrs = {}, ...kids) => {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null && v !== false) n.setAttribute(k, v === true ? '' : v);
  for (const k of kids.flat()) if (k != null && k !== false) n.append(k);
  return n;
};
const RAD = Math.PI / 180, TAN = Math.tan(15 * RAD);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t, ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const unit = (lat, lon) => { const p = lat * RAD, l = lon * RAD, c = Math.cos(p); return [c * Math.sin(l), Math.sin(p), c * Math.cos(l)]; };
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const wrap = (lon) => ((lon + 540) % 360 + 360) % 360 - 180;

// ?t=2026-06-21T18:00Z shows the globe at another moment
const T0 = Date.parse(new URLSearchParams(location.search).get('t') ?? ''), SKEW = Number.isNaN(T0) ? 0 : T0 - Date.now();
const now = () => Date.now() + SKEW;

/** Where the sun is overhead, from the low-precision formulas of the Astronomical Almanac (good to about a hundredth of a degree). */
function subsolar(ms) {
  const n = ms / 864e5 + 2440587.5 - 2451545, g = (357.528 + 0.9856003 * n) * RAD;
  const lam = (280.46 + 0.9856474 * n + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * RAD, eps = (23.439 - 4e-7 * n) * RAD;
  const ra = Math.atan2(Math.cos(eps) * Math.sin(lam), Math.cos(lam)), gmst = 18.697374558 + 24.06570982441908 * n;
  return { lat: Math.asin(Math.sin(eps) * Math.sin(lam)) / RAD, lon: wrap(ra / RAD - gmst * 15) };
}

for (const p of PLACES) {
  p.u = unit(p.lat, p.lon);
  p.living = p.projects.some((j) => j.kind === 'living');
  p.look = p.status === 'wanted' ? 'wanted' : p.status === 'building' ? 'building' : p.living ? 'living' : 'related';
  p.rank = { living: 0, related: 1, building: 2, wanted: 3 }[p.look];
}
const byId = new Map(PLACES.map((p) => [p.id, p]));
const TOUR = PLACES.filter((p) => p.status === 'live').sort((a, b) => a.lon - b.lon);

// ---------------------------------------------------------------- view
const view = { lat: 24, lon: -40, dist: 5.2, sx: 0, sy: 0, tsx: 0, tsy: 0, vlon: 0, vlat: 0 };
let W = 1, H = 1, scale = 1, selected = null, ambient = null, fly = null, idleAt = 0, wide = 5.2, near = 2.35, room = [0, 0, 1, 1];
const canvas = $('#globe'), pins = $('#pins'), card = $('#card'), how = $('#start'), mast = $('.mast'), nav = $('#places'), cap = $('#cap');
const phone = () => innerWidth < 760;

/** The part of the window the globe has to itself, and the distances that fit it. */
function frame() {
  W = innerWidth; H = innerHeight;
  const sheet = selected ? card : how, open = !sheet.hidden && !ambient;
  let l = 0, r = W, t = 0, b = H;
  if (ambient) { /* the whole window */ } else if (phone()) { t = mast.offsetTop + mast.offsetHeight + 6; b = open ? H - Math.min(H * 0.82, sheet.offsetHeight || H * 0.5) : H - 56; } else { l = Math.min(300, nav.offsetWidth + 28); r = open ? W - 420 : W; }
  const fw = Math.max(120, r - l), fh = Math.max(120, b - t), a = W / H; room = [l, t, r, b];
  view.tsx = ((l + r) / W) - 1; view.tsy = 1 - (t + b) / H;
  const rad = Math.min(0.8 * fh / H, 0.86 * a * fw / W);
  wide = Math.sqrt(1 + 1 / (rad * TAN) ** 2); near = clamp(Math.sqrt(1 + 1 / (Math.min(1.75, rad * 2.6) * TAN) ** 2), 1.9, wide);
}

function basis() {
  const c = unit(view.lat, view.lon), f = [-c[0], -c[1], -c[2]], r = norm(cross(f, [0, 1, 0])), u = cross(r, f);
  return { c: [c[0] * view.dist, c[1] * view.dist, c[2] * view.dist], f, r, u, n: c };
}

function goto(to, secs) {
  idleAt = performance.now() + 9000;
  if (still || secs === 0) { Object.assign(view, { lat: to.lat, lon: to.lon, dist: to.dist, vlon: 0, vlat: 0 }); fly = null; return; }
  const a = unit(view.lat, view.lon), b = unit(to.lat, to.lon), ang = Math.acos(clamp(dot(a, b), -1, 1));
  fly = { a, b, ang, d0: view.dist, d1: to.dist, t: 0, T: secs ?? clamp(1.1 + ang * 1.1, 1.2, 3.4), hop: Math.min(1.6, ang * 0.9) };
  view.vlon = view.vlat = 0;
}
const whole = () => ({ lat: clamp(view.lat * 0.6, -40, 40), lon: view.lon, dist: wide });

function step(dt, t) {
  view.sx = mix(view.sx, view.tsx, 1 - Math.exp(-dt * 4)); view.sy = mix(view.sy, view.tsy, 1 - Math.exp(-dt * 4));
  if (fly) {
    fly.t = Math.min(1, fly.t + dt / fly.T); const e = ease(fly.t), s = Math.sin(fly.ang);
    const p = s < 1e-4 ? fly.b : norm(fly.a.map((x, i) => (Math.sin((1 - e) * fly.ang) * x + Math.sin(e * fly.ang) * fly.b[i]) / s));
    view.lat = clamp(Math.asin(clamp(p[1], -1, 1)) / RAD, -84, 84); view.lon = Math.atan2(p[0], p[2]) / RAD;
    view.dist = mix(fly.d0, fly.d1, e) + fly.hop * Math.sin(Math.PI * e) * Math.max(0, wide - Math.max(fly.d0, fly.d1)) / Math.max(wide - 1, 1);
    if (fly.t >= 1) fly = null;
    return;
  }
  if (drag) return;
  view.lon = wrap(view.lon + view.vlon * dt); view.lat = clamp(view.lat + view.vlat * dt, -84, 84);
  const k = Math.exp(-dt * 2.6); view.vlon *= k; view.vlat *= k;
  // left alone, the globe turns slowly
  if (!still && !selected && !ambient && t > idleAt) view.lon = wrap(view.lon + dt * 2.2 * Math.min(1, (t - idleAt) / 3000));
  if (ambient) view.lon = wrap(view.lon + dt * (ambient.at ? 0.5 : 3));
}

// ---------------------------------------------------------------- drawing
const VERT = `#version 300 es
void main(){ gl_Position=vec4(vec2(gl_VertexID==1?3.:-1., gl_VertexID==2?3.:-1.),0.,1.); }`;
const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes, uShift;
uniform vec3 uCam, uR, uU, uF, uSun, uSelP;
uniform float uTan, uTime, uReady, uPinK, uSel;
uniform sampler2D uDay, uNight;
uniform vec4 uPts[64], uCol[64];
uniform int uN;
out vec4 o;
const vec3 AIR=vec3(.24,.5,1.);
float h1(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float h2(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
vec3 stars(vec3 d){
  vec3 s=vec3(0.);
  for(int i=0;i<2;i++){
    float sc=i==0?80.:170.; vec3 q=d*sc, c=floor(q), f=fract(q)-.5; float h=h1(c);
    if(h>.968){
      vec3 off=(vec3(h1(c+7.1),h1(c+3.3),h1(c+5.7))-.5)*.6; float b=(h-.968)/.032;
      float tw=.82+.18*sin(uTime*(.7+b*2.)+h*60.);
      s+=mix(vec3(.72,.84,1.),vec3(1.,.9,.74),h1(c+1.9))*smoothstep(.12,0.,length(f-off))*(.2+.8*b*b)*tw*(i==0?1.:.55);
    }
  }
  return s;
}
vec3 earth(vec3 n, vec3 rd){
  float lon=atan(n.x,n.z), lat=asin(clamp(n.y,-1.,1.));
  // two ways to unwrap longitude; taking derivatives from whichever is smooth here hides the seam at the date line
  vec2 uv=vec2(lon*.15915494+.5,.5-lat*.31830989), ub=vec2(fract(uv.x+.5)-.5,uv.y);
  bool a=fwidth(uv.x)<=fwidth(ub.x);
  vec2 dx=a?dFdx(uv):dFdx(ub), dy=a?dFdy(uv):dFdy(ub);
  vec3 day=pow(textureGrad(uDay,uv,dx,dy).rgb,vec3(2.2))*uReady;
  vec3 ngt=pow(textureGrad(uNight,uv,dx,dy).rgb,vec3(2.2))*uReady;
  float ndl=dot(n,uSun), dayK=smoothstep(-.1,.2,ndl), diff=max(ndl,0.);
  day=mix(vec3(dot(day,vec3(.2126,.7152,.0722))),day,.92);
  vec3 warm=mix(vec3(1.,.5,.26),vec3(1.),smoothstep(0.,.32,ndl));
  vec3 c=day*(diff*3.1*warm+.05*dayK)+vec3(.004,.008,.02)*(1.-uReady);
  float nl=max(ngt.r,max(ngt.g,ngt.b));
  c+=(mix(vec3(dot(ngt,vec3(.3,.5,.2))),ngt,.55)*1.05+vec3(1.,.72,.4)*smoothstep(.015,.45,nl)*nl*7.)*(1.-dayK);
  float fr=pow(1.-max(dot(n,-rd),0.),3.);
  c+=AIR*fr*(.035+.95*smoothstep(-.25,.3,ndl))+AIR*.045*diff;
  for(int i=0;i<64;i++){
    if(i>=uN) break;
    float k=1.-dot(n,uPts[i].xyz), w=uPts[i].w;
    float pulse=.8+.2*sin(uTime*1.7+float(i)*1.9);
    c+=uCol[i].rgb*uCol[i].a*(exp(-k*uPinK)*.85*pulse+exp(-k*uPinK*.2)*.07)*w;
  }
  if(uSel>0.){
    float th=acos(clamp(dot(n,uSelP),-1.,1.)), s=inversesqrt(uPinK), ph=fract(uTime*.33);
    float ring=exp(-pow((th-s*(1.5+6.*ph))/(s*.35),2.));
    c+=vec3(1.,.8,.5)*ring*(1.-ph)*.3*uSel;
  }
  return c;
}
void main(){
  vec2 p=gl_FragCoord.xy/uRes*2.-1.-uShift;
  vec3 rd=normalize(uF+p.x*(uRes.x/uRes.y)*uTan*uR+p.y*uTan*uU);
  float tca=dot(-uCam,rd), d2=dot(uCam,uCam)-tca*tca, d=sqrt(max(d2,0.));
  float h=max(d-1.,0.);
  vec3 col=stars(rd)*smoothstep(.0,.16,h);
  // the air seen edge-on, lit where the sun reaches it
  float lit=smoothstep(-.4,.3,dot(normalize(uCam+rd*tca),uSun));
  col+=AIR*(exp(-h*52.)*.7+exp(-h*9.)*.07)*(.05+lit)*step(0.,tca);
  float cov=clamp((1.-d)/max(fwidth(d),1e-5)+.5,0.,1.);
  if(cov>0.&&tca>0.) col=mix(col,earth(normalize(uCam+rd*(tca-sqrt(max(1.-d2,0.)))),rd),cov);
  vec2 q=gl_FragCoord.xy/uRes*2.-1.;
  col*=1.-.16*dot(q,q);
  col=pow(1.-exp(-col*1.7),vec3(.4545));
  o=vec4(col+(h2(gl_FragCoord.xy+fract(uTime))-.5)/255.,1.);
}`;

let gl = null, U = {}, ready = 0, readyTo = 0;
const COL = { living: [1, 0.7, 0.3, 1], related: [0.55, 0.78, 1, 0.85], building: [1, 0.7, 0.3, 0.42], wanted: [0.7, 0.8, 1, 0.16] };

function compile(type, src) { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); return s; }
function texture(unit, src) {
  return new Promise((ok, no) => {
    const im = new Image(); im.decoding = 'async';
    im.onload = () => {
      if (!gl || gl.isContextLost()) return no(new Error('context lost'));
      const t = gl.createTexture(); gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, im); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      const an = gl.getExtension('EXT_texture_filter_anisotropic'); if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(an.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
      ok();
    };
    im.onerror = () => no(new Error('could not load ' + src)); im.src = src;
  });
}
function start() {
  gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL 2 is not available');
  const pr = gl.createProgram(); gl.attachShader(pr, compile(gl.VERTEX_SHADER, VERT)); gl.attachShader(pr, compile(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr); gl.bindVertexArray(gl.createVertexArray());
  U = {}; for (const n of ['uRes', 'uShift', 'uCam', 'uR', 'uU', 'uF', 'uSun', 'uSelP', 'uTan', 'uTime', 'uReady', 'uPinK', 'uSel', 'uDay', 'uNight', 'uPts', 'uCol', 'uN']) U[n] = gl.getUniformLocation(pr, n);
  gl.uniform1i(U.uDay, 0); gl.uniform1i(U.uNight, 1); gl.uniform1f(U.uTan, TAN);
  const list = PLACES.slice(0, 64);
  gl.uniform1i(U.uN, list.length); gl.uniform4fv(U.uPts, list.flatMap((p) => [...p.u, 1])); gl.uniform4fv(U.uCol, list.flatMap((p) => COL[p.look]));
  // a small pair first so the globe appears quickly, then the detailed pair where the screen can show it
  const big = Math.max(screen.width, screen.height) * devicePixelRatio > 1300 && gl.getParameter(gl.MAX_TEXTURE_SIZE) >= 4096 && !navigator.connection?.saveData;
  ready = readyTo = 0;
  Promise.all([texture(0, canvas.dataset.day2), texture(1, canvas.dataset.night2)]).then(() => { readyTo = 1; if (big) return Promise.all([texture(0, canvas.dataset.day4), texture(1, canvas.dataset.night4)]); }).catch((e) => console.warn(e.message));
}

let slow = 0;
function draw(t, dt) {
  const dpr = Math.min(devicePixelRatio || 1, 2) * scale, w = Math.round(W * dpr), h = Math.round(H * dpr);
  if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
  // shed resolution on a device that cannot keep up
  slow = dt > 0.034 ? slow + dt : Math.max(0, slow - dt * 0.5); if (slow > 1.5 && scale > 0.5) { scale *= 0.8; slow = 0; }
  ready = mix(ready, readyTo, 1 - Math.exp(-dt * 2.5));
  const b = basis(), s = subsolar(now());
  gl.viewport(0, 0, w, h);
  gl.uniform2f(U.uRes, w, h); gl.uniform2f(U.uShift, view.sx, view.sy); gl.uniform3fv(U.uCam, b.c); gl.uniform3fv(U.uR, b.r); gl.uniform3fv(U.uU, b.u); gl.uniform3fv(U.uF, b.f);
  gl.uniform3fv(U.uSun, unit(s.lat, s.lon)); gl.uniform1f(U.uTime, still ? 0 : (t / 1000) % 3600); gl.uniform1f(U.uReady, ready);
  // the glow under a place keeps about the same size on screen however far out the view is
  const sig = clamp(8 / (H * 0.5 / (TAN * Math.sqrt(view.dist * view.dist - 1))), 0.004, 0.09); gl.uniform1f(U.uPinK, 1 / (sig * sig));
  gl.uniform1f(U.uSel, selected && !still ? 1 : 0); if (selected) gl.uniform3fv(U.uSelP, selected.u);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  return b;
}

// ---------------------------------------------------------------- places on the globe
for (const p of PLACES) {
  p.pin = el('a', { class: 'pin p-' + p.look, href: '#' + p.id, 'aria-label': `${p.name}, ${p.place}` }, el('i'), el('span', {}, p.name));
  pins.append(p.pin);
}
function place(b) {
  const a = W / H, rad = 1 / (TAN * Math.sqrt(view.dist * view.dist - 1)), close = rad > 1.15, taken = [];
  const order = [...PLACES].sort((x, y) => (y === selected) - (x === selected) || x.rank - y.rank);
  for (const p of order) {
    const facing = dot(p.u, b.n) - 1 / view.dist, v = [p.u[0] - b.c[0], p.u[1] - b.c[1], p.u[2] - b.c[2]], z = dot(v, b.f);
    const x = (dot(v, b.r) / (z * TAN * a) + view.sx + 1) * 0.5 * W, y = (1 - (dot(v, b.u) / (z * TAN) + view.sy)) * 0.5 * H;
    // nothing is drawn under the list or the card
    const on = facing > 0 && x > room[0] - 6 && x < room[2] + 6 && y > -20 && y < room[3] + 6, s = p.pin.style;
    if (!on) { if (!p.off) { s.visibility = 'hidden'; p.off = true; } continue; }
    if (p.off) { s.visibility = ''; p.off = false; }
    s.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`; s.opacity = clamp(facing / 0.12, 0, 1).toFixed(2);
    // a label shows when it has room; the places that matter most choose first
    let label = p === selected || p.status === 'live' || close || (p.status === 'building' && !ambient);
    if (ambient && p !== ambient.at) label = false;
    if (label) {
      p.lw ??= p.pin.lastChild.offsetWidth + 6;
      const r = [x + 8, y - 11, x + 14 + p.lw, y + 11];
      if (p !== selected && taken.some((q) => r[0] < q[2] && r[2] > q[0] && r[1] < q[3] && r[3] > q[1])) label = false; else taken.push(r);
    }
    if (p.label !== label) { p.pin.classList.toggle('named', label); p.label = label; }
  }
}

// ---------------------------------------------------------------- words
const clock = (tz) => { try { return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: tz }).format(now()); } catch { return ''; } };
function sky(p) {
  const s = subsolar(now()), up = dot(p.u, unit(s.lat, s.lon));
  return up > 0.05 ? 'daylight' : up < -0.12 ? 'night' : wrap(p.lon - s.lon) < 0 ? 'dawn' : 'dusk';
}
const when = (p) => [p.tz ? clock(p.tz) : '', sky(p)].filter(Boolean).join(' · ');
const people = (j) => (j.maintainers ?? []).flatMap((m, i) => {
  const to = m.url ?? (m.github ? 'https://github.com/' + m.github : null), label = m.name ?? m.github;
  return [i ? ', ' : '', to ? el('a', { href: to, rel: 'noopener' }, label) : label];
});
const ORDER = (a, b) => (a.kind === 'living' ? 0 : 1) - (b.kind === 'living' ? 0 : 1) || (a.status === 'live' ? 0 : 1) - (b.status === 'live' ? 0 : 1);

function project(j) {
  const by = people(j);
  return el('article', { class: 'proj k-' + j.kind },
    el('h3', {}, j.title, j.kind === 'related' ? el('em', {}, 'related') : null, j.status === 'building' ? el('em', {}, 'being built') : null),
    j.summary ? el('p', {}, j.summary) : null,
    el('p', { class: 'acts' },
      j.url ? el('a', { class: 'go', href: j.url, rel: 'noopener' }, 'Visit') : null,
      j.repo ? el('a', { href: j.repo, rel: 'noopener' }, 'Code') : null,
      by.length ? el('span', {}, 'by ', by) : null));
}
function renderCard(p) {
  const img = p.projects.find((j) => j.image)?.image;
  const body = p.projects.length ? [...p.projects].sort(ORDER).map(project)
    : [el('p', { class: 'ask' }, 'Someone asked for this one and nobody has started. It is yours to take.'), el('p', { class: 'acts' }, el('a', { class: 'go', href: '#start' }, 'Start this city'))];
  card.replaceChildren(...[
    el('a', { class: 'x', href: '#', 'aria-label': 'Close' }, '×'),
    img ? el('img', { class: 'shot', src: img, alt: '', loading: 'lazy' }) : null,
    el('p', { class: 'kick' }, p.place), el('h2', {}, p.name), el('p', { class: 'when', 'data-when': p.id }, when(p)), ...body].filter(Boolean));
  card.hidden = false; card.scrollTop = 0;
}
function tick() {
  const d = new Date(now());
  $('#now').textContent = `${d.toISOString().slice(11, 16)} UTC · lit by the sun as it is now`;
  for (const n of document.querySelectorAll('[data-tz]')) n.textContent = clock(n.dataset.tz);
  for (const n of document.querySelectorAll('[data-when]')) { const p = byId.get(n.dataset.when); if (p) n.textContent = when(p); }
}

// ---------------------------------------------------------------- choosing a place
function select(p, move = true) {
  if (ambient && p) stopAmbient();
  selected = p ?? null;
  for (const a of nav.querySelectorAll('a[data-id]')) a.classList.toggle('on', a.dataset.id === p?.id);
  for (const q of PLACES) q.pin.classList.toggle('on', q === p);
  if (p) renderCard(p); else { card.hidden = true; card.replaceChildren(); }
  document.body.classList.toggle('picked', !!p); document.body.classList.remove('listing');
  frame();
  if (p && move) goto({ lat: clamp(p.lat, -80, 80), lon: p.lon, dist: near }); else if (!p && move) goto(whole(), 1.4);
}
// How to start a city: a panel where the card goes, at world.pja.fyi/#start. It is in the page already; this shows and hides it.
let opener = null;
function begin(on) {
  if (on === !how.hidden) return;
  how.hidden = !on; document.body.classList.toggle('picked', on || !!selected);
  if (on) document.body.classList.remove('listing');
  frame();
  // reading moves to the panel when it opens, and back to the link that opened it when it closes
  if (on) { how.scrollTop = 0; $('#start-h').focus({ preventScroll: true }); }
  else if ((document.activeElement === document.body || how.contains(document.activeElement)) && opener?.isConnected) opener.focus();
}
addEventListener('click', (e) => { const a = e.target.closest?.('a[href="#start"]'); if (a) opener = a; });
function route() {
  const id = decodeURIComponent(location.hash.slice(1));
  if (id === 'ambient') return startAmbient();
  const on = id === 'start', p = on ? null : byId.get(id) ?? null;
  if (on && ambient) stopAmbient();
  if (p !== selected) select(p, !on);
  begin(on);
}

// ---------------------------------------------------------------- ambient: a slow tour of the places that are live
function caption(p) {
  cap.classList.remove('in');
  setTimeout(() => {
    if (!ambient) return;
    if (p) { const j = [...p.projects].sort(ORDER)[0]; const img = p.projects.find((q) => q.image)?.image; cap.replaceChildren(...[img ? el('img', { class: 'view', src: img, alt: '' }) : null, el('p', { class: 'kick' }, p.place), el('h2', {}, p.name), el('p', { class: 'when', 'data-when': p.id }, when(p)), el('p', { class: 'what' }, el('b', {}, j.title), j.summary ? ' ' + j.summary : '')].filter(Boolean)); }
    else { const n = (s) => PLACES.filter((q) => q.status === s).length; cap.replaceChildren(el('p', { class: 'kick' }, 'world.pja.fyi'), el('h2', {}, 'Living World'), el('p', { class: 'what' }, `${n('live')} places live, ${n('building')} being built, ${n('wanted')} wanted.`)); }
    cap.classList.add('in');
  }, 700);
}
function nextStop() {
  if (!ambient) return;
  ambient.i = (ambient.i + 1) % (TOUR.length + 1); const p = TOUR[ambient.i] ?? null; ambient.at = null;
  goto(p ? { lat: clamp(p.lat - 6, -80, 80), lon: p.lon - 8, dist: mix(near, wide, 0.3) } : { lat: 18, lon: view.lon + 40, dist: wide * 1.08 }, still ? 0 : p ? 7 : 6);
  ambient.timer = setTimeout(() => { if (!ambient) return; ambient.at = p; caption(p); ambient.timer = setTimeout(nextStop, p ? 15000 : 11000); }, still ? 0 : (p ? 6200 : 5200));
}
function startAmbient() {
  if (ambient || !TOUR.length) return;
  select(null, false); if (!how.hidden) { begin(false); history.replaceState(null, '', location.pathname + location.search); }
  ambient = { i: -1, at: null, timer: 0 }; document.body.classList.add('ambient'); cap.hidden = false; frame();
  nextStop();
}
function stopAmbient() {
  if (!ambient) return;
  clearTimeout(ambient.timer); ambient = null; document.body.classList.remove('ambient'); cap.classList.remove('in'); cap.hidden = true;
  if (location.hash === '#ambient') history.replaceState(null, '', location.pathname + location.search);
  frame(); goto(whole(), 1.6);
}

// ---------------------------------------------------------------- hands
let drag = null; const touches = new Map();
canvas.addEventListener('pointerdown', (e) => {
  if (ambient) return stopAmbient();
  touches.set(e.pointerId, [e.clientX, e.clientY]); canvas.setPointerCapture(e.pointerId); fly = null;
  drag = { x: e.clientX, y: e.clientY, t: performance.now(), pinch: 0 }; view.vlon = view.vlat = 0; canvas.classList.add('held');
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || !touches.has(e.pointerId)) return;
  touches.set(e.pointerId, [e.clientX, e.clientY]);
  if (touches.size === 2) {
    const [a, b] = [...touches.values()], gap = Math.hypot(a[0] - b[0], a[1] - b[1]);
    if (drag.pinch) view.dist = clamp(1 + (view.dist - 1) * drag.pinch / gap, 1.9, wide * 1.25); drag.pinch = gap; return;
  }
  const t = performance.now(), dt = Math.max(1, t - drag.t) / 1000, k = (2 * TAN / H) * (view.dist - 1) / RAD * 1.15;
  const dlon = -(e.clientX - drag.x) * k / Math.max(0.3, Math.cos(view.lat * RAD)), dlat = (e.clientY - drag.y) * k;
  view.lon = wrap(view.lon + dlon); view.lat = clamp(view.lat + dlat, -84, 84);
  view.vlon = mix(view.vlon, dlon / dt, 0.5); view.vlat = mix(view.vlat, dlat / dt, 0.5);
  drag.x = e.clientX; drag.y = e.clientY; drag.t = t; idleAt = t + 9000;
});
const lift = (e) => { touches.delete(e.pointerId); if (drag) drag.pinch = 0; if (!touches.size) { if (drag && performance.now() - drag.t > 120) view.vlon = view.vlat = 0; drag = null; canvas.classList.remove('held'); } else { const [a] = [...touches.values()]; drag.x = a[0]; drag.y = a[1]; } };
canvas.addEventListener('pointerup', lift); canvas.addEventListener('pointercancel', lift);
canvas.addEventListener('wheel', (e) => { e.preventDefault(); if (ambient) return; fly = null; view.dist = clamp(1 + (view.dist - 1) * Math.exp(clamp(e.deltaY, -120, 120) * 0.0016), 1.9, wide * 1.25); idleAt = performance.now() + 9000; }, { passive: false });
addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
  const k = e.key.toLowerCase();
  if (ambient) { if (k !== 'shift') { stopAmbient(); e.preventDefault(); } return; }
  if (k === 'm') startAmbient();
  else if (k === 'escape') { if (document.body.classList.contains('listing')) document.body.classList.remove('listing'); else if (selected || !how.hidden) location.hash = ''; }
  else if (k.startsWith('arrow')) { const s = (view.dist - 1) * 14; fly = null; if (k === 'arrowleft') view.vlon = -s * 1.2; if (k === 'arrowright') view.vlon = s * 1.2; if (k === 'arrowup') view.vlat = s; if (k === 'arrowdown') view.vlat = -s; idleAt = performance.now() + 9000; e.preventDefault(); }
  else if (k === '+' || k === '=') view.dist = clamp(1 + (view.dist - 1) * 0.8, 1.9, wide * 1.25);
  else if (k === '-') view.dist = clamp(1 + (view.dist - 1) * 1.25, 1.9, wide * 1.25);
});
$('#b-amb').addEventListener('click', () => (ambient ? stopAmbient() : startAmbient()));
$('#b-list').addEventListener('click', () => document.body.classList.toggle('listing'));
cap.addEventListener('click', stopAmbient);
addEventListener('hashchange', route); addEventListener('resize', frame);
canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); gl = null; });
canvas.addEventListener('webglcontextrestored', () => { try { start(); } catch (e) { console.warn(e); } });

// ---------------------------------------------------------------- go
try { start(); document.body.classList.add('gl'); } catch (e) { console.warn('globe off:', e.message); document.body.classList.add('no-gl'); }
frame(); view.dist = wide; view.sx = view.tsx; view.sy = view.tsy;
// open on the side of the world where most of the live places are having their day, or failing that, on the first of them
{ const s = subsolar(now()), lit = TOUR.filter((p) => dot(p.u, unit(s.lat, s.lon)) > -0.1), pick = lit.length ? lit : TOUR; if (pick.length) { const m = norm(pick.reduce((a, p) => [a[0] + p.u[0], a[1] + p.u[1], a[2] + p.u[2]], [0, 0, 0])); view.lon = Math.atan2(m[0], m[2]) / RAD; view.lat = clamp(Math.asin(m[1]) / RAD * 0.7, -40, 40); } }
tick(); setInterval(tick, 15000); route(); if (selected) goto({ lat: selected.lat, lon: selected.lon, dist: near }, 0);
idleAt = performance.now() + 2500;
let last = performance.now();
requestAnimationFrame(function loop(t) {
  const dt = Math.min(0.1, (t - last) / 1000); last = t;
  step(dt, t);
  const b = gl ? draw(t, dt) : basis();
  if (document.body.classList.contains('gl')) place(b);
  requestAnimationFrame(loop);
});
