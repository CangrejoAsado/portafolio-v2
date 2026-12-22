import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const { gsap, ScrollTrigger } = window;
gsap.registerPlugin(ScrollTrigger);

const QUIETO = matchMedia('(prefers-reduced-motion: reduce)').matches;
const MQ = matchMedia('(max-width:760px),(max-width:1100px) and (max-aspect-ratio:9/10)'), movil = () => MQ.matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const tramo = (p, a, b) => { const t = clamp((p - a) / (b - a)); return t * t * (3 - 2 * t); };
const HOT = 0xff5a00, PAPEL = 0xf3efe8, TINTA = 0x0b0b0c, AMA = 0xffe600;

/* ---------- scroll suave ---------- */
let lenis = null;
if (!QUIETO) {
  lenis = new Lenis({ duration: 1.15 });
  lenis.on('scroll', ScrollTrigger.update);
}
const irA = destino => lenis ? lenis.scrollTo(destino, { duration: 1.6, force: true }) : $(destino).scrollIntoView();

/* ---------- puntero ---------- */
const raton = { x: 0, y: 0, px: -9999, py: -9999, sx: 0, sy: 0 };
addEventListener('pointermove', e => {
  raton.px = e.clientX; raton.py = e.clientY;
  raton.x = e.clientX / innerWidth * 2 - 1; raton.y = -(e.clientY / innerHeight * 2 - 1);
}, { passive: true });
addEventListener('pointerdown', e => { raton.px = e.clientX; raton.py = e.clientY; raton.x = e.clientX / innerWidth * 2 - 1; raton.y = -(e.clientY / innerHeight * 2 - 1); }, { passive: true });

/* ---------- renderizador único: cada escena se pinta en el hueco de su sección ---------- */
const lienzo = $('#gl');
let R = null, entorno = null;
try {
  R = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, powerPreference: 'high-performance' });
  R.setClearColor(0, 0); R.autoClear = false;
  R.toneMapping = THREE.ACESFilmicToneMapping; R.toneMappingExposure = 1.15;
  const pm = new THREE.PMREMGenerator(R);
  entorno = pm.fromScene(new RoomEnvironment(), .04).texture;
} catch (e) { document.documentElement.classList.add('sin3d'); }

const escenas = {};
let AN = 0, AL = 0;
function medir() {
  AN = innerWidth; AL = lienzo.clientHeight || innerHeight;
  if (R) { R.setPixelRatio(Math.min(devicePixelRatio || 1, movil() ? 1.5 : 1.75)); R.setSize(AN, AL, false); }
}
medir(); addEventListener('resize', medir);

function registrar(nombre, { escena, camara, encaja, pinta }) {
  const el = $(`[data-escena="${nombre}"]`);
  escenas[nombre] = { el, seccion: el.closest('.escena'), escena, camara, encaja, pinta, w: 0, h: 0, p: 0 };
}
function progreso(sec) {
  const r = sec.getBoundingClientRect(), largo = r.height - innerHeight;
  return largo > 4 ? clamp(-r.top / largo) : 0;
}
const reloj = new THREE.Clock(); let T = 0;
function cuadro(ms) {
  lenis?.raf(ms);
  const dt = Math.min(reloj.getDelta(), .05); T += dt;
  raton.sx = lerp(raton.sx, raton.x, .07); raton.sy = lerp(raton.sy, raton.y, .07);
  if (R) { R.setScissorTest(false); R.clear(); R.setScissorTest(true); }
  for (const n in escenas) {
    const s = escenas[n], r = s.el.getBoundingClientRect();
    s.visible = r.bottom > 0 && r.top < innerHeight;
    if (!s.visible) continue;
    const meta = progreso(s.seccion);
    s.p = QUIETO ? 0 : Math.abs(meta - s.p) > .5 ? meta : lerp(s.p, meta, .14);
    if (R && (s.w !== r.width || s.h !== r.height)) {
      s.w = r.width; s.h = r.height; s.camara.aspect = s.w / s.h; s.encaja?.(s.w, s.h); s.camara.updateProjectionMatrix();
    }
    s.pinta(s.p, dt, r);
    if (R) {
      const y = AL - r.bottom;
      R.setViewport(r.left, y, r.width, r.height); R.setScissor(r.left, y, r.width, r.height);
      R.render(s.escena, s.camara);
    }
  }
  requestAnimationFrame(cuadro);
}

/* ==========================================================
   RETRATO EN PEDAZOS
   ========================================================== */
const texturas = new THREE.TextureLoader();
const VERT = /* glsl */`
  attribute vec3 centro; attribute vec4 azar;
  uniform float uE, uT, uHover, uAsp; uniform vec2 uRaton;
  varying vec2 vUv; varying float vE; varying float vLuz;
  mat3 giro(vec3 e, float a){ e = normalize(e); float s = sin(a), c = cos(a), o = 1. - c;
    return mat3(o*e.x*e.x+c, o*e.x*e.y-e.z*s, o*e.z*e.x+e.y*s, o*e.x*e.y+e.z*s, o*e.y*e.y+c, o*e.y*e.z-e.x*s, o*e.z*e.x-e.y*s, o*e.y*e.z+e.x*s, o*e.z*e.z+c); }
  void main(){
    vUv = uv;
    vec3 c = centro, l = position - centro;
    float retraso = azar.x * .45 + (.5 - c.y) * .18;
    float e = clamp((uE * 1.65 - retraso), 0., 1.); float s = e * e * (3. - 2. * e);
    vec2 d = c.xy - uRaton; float h = smoothstep(.17, .0, length(d)) * uHover * (1. - s);
    vec3 dir = normalize(vec3(c.x * 1.7 + azar.y - .5, (c.y + .05) * 1.3 + azar.z - .5, .35 + azar.w));
    float ang = s * (4. + azar.y * 9.) + h * (azar.z - .3) * 3.2;
    l = giro(azar.yzw - .5 + vec3(.01), ang) * l * (1. - s * .25);
    c += dir * s * (1.3 + azar.x * 2.6);
    c.y -= s * s * .5;
    c += vec3(normalize(d + .0001) * .05, .1 + azar.w * .2) * h;
    vec3 n = giro(azar.yzw - .5 + vec3(.01), ang) * vec3(0., 0., 1.);
    vLuz = .62 + .5 * abs(n.z) + max(0., n.y) * .35; vE = max(s, h * .8);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(c + l, 1.);
  }`;
const FRAG = /* glsl */`
  uniform sampler2D uTex; uniform float uApaga; varying vec2 vUv; varying float vE; varying float vLuz;
  void main(){
    vec4 t = texture2D(uTex, vUv); if (t.a < .45) discard;
    float g = dot(t.rgb, vec3(.3, .59, .11));
    float calido = smoothstep(.62, .85, t.r) * smoothstep(.04, .22, t.r - t.b) * smoothstep(.6, .82, g);
    vec3 col = vec3(smoothstep(.02, .86, pow(g, .86)));
    col = mix(col, vec3(1., .52 + g * .42, .12 + g * .3), calido);
    if (!gl_FrontFacing) col = vec3(1., .353, 0.);
    col *= mix(1., vLuz, step(.001, vE));
    gl_FragColor = vec4(col, smoothstep(.45, .62, t.a) * uApaga);
  }`;

function pedazos(tex, asp, cols) {
  const filas = Math.round(cols / asp), pts = [];
  let sem = 7; const rnd = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
  for (let j = 0; j <= filas; j++) for (let i = 0; i <= cols; i++) {
    const b = i === 0 || j === 0 || i === cols || j === filas, k = b ? 0 : .8;
    pts.push([(i + (rnd() - .5) * k) / cols, (j + (rnd() - .5) * k) / filas]);
  }
  const pos = [], uv = [], cen = [], az = [], W = cols + 1;
  const tri = (a, b, c) => {
    const v = [a, b, c].map(i => pts[i]), P = v.map(q => [(q[0] - .5) * asp, q[1] - .5]);
    const cx = (P[0][0] + P[1][0] + P[2][0]) / 3, cy = (P[0][1] + P[1][1] + P[2][1]) / 3, r = [rnd(), rnd(), rnd(), rnd()];
    for (let k = 0; k < 3; k++) { pos.push(P[k][0], P[k][1], 0); uv.push(v[k][0], v[k][1]); cen.push(cx, cy, 0); az.push(...r); }
  };
  for (let j = 0; j < filas; j++) for (let i = 0; i < cols; i++) {
    const a = j * W + i, b = a + 1, c = a + W, d = c + 1;
    if (rnd() > .5) { tri(a, b, d); tri(a, d, c); } else { tri(a, b, c); tri(b, d, c); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('centro', new THREE.Float32BufferAttribute(cen, 3)); g.setAttribute('azar', new THREE.Float32BufferAttribute(az, 4));
  const m = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, alphaToCoverage: true,
    uniforms: { uTex: { value: tex }, uE: { value: 0 }, uT: { value: 0 }, uHover: { value: 0 }, uAsp: { value: asp }, uRaton: { value: new THREE.Vector2(9, 9) }, uApaga: { value: 1 } }
  });
  const malla = new THREE.Mesh(g, m); malla.frustumCulled = false; return malla;
}

/* holograma de puntos con relieve: lo que queda cuando se van los pedazos */
function holograma(img, asp, paso) {
  const c = document.createElement('canvas'), w = c.width = 200, h = c.height = Math.round(200 / asp), x = c.getContext('2d', { willReadFrequently: true });
  x.drawImage(img, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data, pos = [], luz = [], az = [];
  for (let j = 0; j < h; j += paso) for (let i = 0; i < w; i += paso) {
    const k = (j * w + i) * 4; if (d[k + 3] < 140) continue;
    const g = (d[k] * .3 + d[k + 1] * .59 + d[k + 2] * .11) / 255;
    pos.push((i / w - .5) * asp, .5 - j / h, g * .16); luz.push(g); az.push(Math.random());
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('luz', new THREE.Float32BufferAttribute(luz, 1)); g.setAttribute('az', new THREE.Float32BufferAttribute(az, 1));
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uV: { value: 0 }, uT: { value: 0 }, uS: { value: 1 }, uCae: { value: 0 } },
    vertexShader: `attribute float luz, az; uniform float uV,uT,uS,uCae; varying float vL; varying float vV;
      void main(){ vec3 p = position; float o = sin(p.y*26. - uT*2.6); p.z += o*.008; p.x += step(.992, fract(az*7.+floor(uT*9.)*.137))*.03;
        p.y -= uCae*uCae*(1.+az*2.); p.x += (az-.5)*uCae*1.2; vL = luz; vV = uV*(.72+.28*o);
        vec4 mv = modelViewMatrix*vec4(p,1.); gl_PointSize = uS*(.7+pow(luz,.45)*1.75)/-mv.z; gl_Position = projectionMatrix*mv; }`,
    fragmentShader: `varying float vL,vV; void main(){ float d = length(gl_PointCoord-.5); if(d>.5) discard;
      gl_FragColor = vec4(mix(vec3(1.,.25,0.),vec3(1.,.72,.4),smoothstep(.3,.9,vL)), vV*(.42+vL*1.1)); }`
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}

const cargarTex = url => new Promise((ok, no) => texturas.load(url, t => { t.colorSpace = THREE.NoColorSpace; t.anisotropy = 8; ok(t); }, undefined, no));

function escenaRetrato(tex, nombre, opciones) {
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(30, 1, .05, 60); camara.position.z = 5;
  const asp = tex.image.width / tex.image.height, grupo = new THREE.Group(); escena.add(grupo);
  const malla = pedazos(tex, asp, movil() ? 34 : 52); grupo.add(malla);
  const holo = opciones.holo ? holograma(tex.image, asp, movil() ? 2 : 1) : null; if (holo) { holo.position.z = -.03; grupo.add(holo); }
  const u = malla.material.uniforms, plano = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), rayo = new THREE.Raycaster(), pt = new THREE.Vector3(), v2 = new THREE.Vector2();
  let hover = 0, baseX = 0, baseY = 0, esc = 1;
  registrar(nombre, {
    escena, camara,
    encaja(w, h) {
      const H = 2 * Math.tan(Math.PI / 12) * 5, W = H * w / h, m = movil();
      esc = m ? Math.min(W * 1.0 / asp, H * opciones.altoM) : Math.min(H * opciones.alto, W * .46 / asp);
      baseX = m ? 0 : opciones.x * W; baseY = -H / 2 + esc / 2 + (m ? H * opciones.subeM : -.005);
      grupo.scale.setScalar(esc); if (holo) holo.material.uniforms.uS.value = h * R.getPixelRatio() / 200 * esc * (m ? 1.5 : 1.0) * .82;
    },
    pinta(p, dt, r) {
      const o = opciones.anima(p); u.uE.value = o.e; u.uT.value = T;
      grupo.position.set(baseX + (o.x || 0), baseY, 0);
      const k = .5 + o.e; grupo.rotation.y = raton.sx * .13 * k + (o.gy || 0); grupo.rotation.x = -raton.sy * .06 * k;
      v2.set((raton.px - r.left) / r.width * 2 - 1, -((raton.py - r.top) / r.height * 2 - 1)); rayo.setFromCamera(v2, camara);
      const dentro = rayo.ray.intersectPlane(plano, pt); grupo.updateMatrixWorld();
      if (dentro) { grupo.worldToLocal(pt); u.uRaton.value.lerp(v2.set(pt.x, pt.y), .16); }
      hover = lerp(hover, QUIETO ? 0 : 1, .05); u.uHover.value = hover; malla.visible = o.e < .999;
      if (holo) { const q = holo.material.uniforms; q.uV.value = o.holo; q.uT.value = T; q.uCae.value = o.cae || 0; holo.visible = o.holo > .01; }
    }
  });
}

/* ==========================================================
   MODELOS GLB
   ========================================================== */
const glb = new GLTFLoader(); glb.setMeshoptDecoder(MeshoptDecoder);
const cargar = n => glb.loadAsync(`modelos/${n}.glb`).then(g => g.scene);
function luces(escena, fuerte = 1) {
  escena.environment = entorno; escena.environmentIntensity = .55 * fuerte;
  const a = new THREE.DirectionalLight(0xffffff, 2.6 * fuerte); a.position.set(3, 5, 6); escena.add(a);
  const b = new THREE.DirectionalLight(HOT, 5 * fuerte); b.position.set(-6, 1, -2); escena.add(b);
  const c = new THREE.DirectionalLight(0xffb27a, 2 * fuerte); c.position.set(5, -3, -4); escena.add(c);
  return { a, b, c };
}

/* ---------- subwoofer que se desmonta ---------- */
const HUECO = { Etiqueta: -.60, 'Placa trasera': -.52, 'Fondo ventilacion': -.52, 'Funda iman': -.37, 'Placa superior': -.27, Bobina: -.20, 'Anillo separador': -.13, 'Arana trasera': -.09, Arana: -.09, Cubo: .0, Brazos: .0, Soportes: .0, 'Terminales y tuercas': .0, 'Bases terminales': .0, 'Anillos rojos': .0, Trenzas: .0, 'Escalon del aro': .10, Aro: .10, 'Suspension trasera': .20, Suspension: .20, 'Cono trasero': .30, Cono: .34, Costuras: .34, Cupula: .58 };
const MUEVE = new Set(['Cupula', 'Cono', 'Cono trasero', 'Costuras', 'Suspension', 'Suspension trasera', 'Bobina', 'Trenzas']);
let golpe = 0;
async function escenaSub() {
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(28, 1, .1, 80), L = luces(escena, 1.15);
  const modelo = await cargar('subwoofer'), eje = new THREE.Group(), grupo = new THREE.Group();
  modelo.scale.setScalar(8); modelo.position.z = .8; eje.add(modelo); grupo.add(eje); escena.add(grupo);
  const partes = {}; modelo.traverse(o => { const n = (o.name || '').replace(/_/g, ' '); if (n in HUECO && !partes[n]) { partes[n] = o; o.userData.z0 = o.position.z; } });
  const ondas = [...Array(4)].map(() => { const m = new THREE.Mesh(new THREE.RingGeometry(1.62, 1.68, 96), new THREE.MeshBasicMaterial({ color: HOT, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false })); m.userData.t = 9; escena.add(m); return m; });
  const lis = $$('#piezas li'), v = new THREE.Vector3(), caja = new THREE.Box3(), marca = lis.map(l => partes[l.dataset.parte]);
  let dist = 12, vertical = false, onda = 0, armado = true;
  window.__golpe = () => { golpe = 1; ondas[onda++ % 4].userData.t = 0; };
  const intro = $('#subintro'), fin = $('#subfin'), letras = $('#gkletras');
  registrar('sub', {
    escena, camara,
    encaja(w, h) { vertical = movil(); dist = vertical ? 13.5 : Math.max(12, 19 / (w / h)); camara.position.set(0, 0, dist); },
    pinta(p, dt) {
      const abre = tramo(p, .16, .44) * (1 - tramo(p, .76, .9)), gira = tramo(p, .10, .40) * (1 - tramo(p, .78, .93)), entra = tramo(p, 0, .1);
      const late = Math.pow(Math.max(0, Math.sin(T * 6.4)), 10) * .35 * (1 - abre); golpe = Math.max(0, golpe - dt * 3.4);
      const empuje = (late + Math.sin(golpe * 22) * golpe * 1.5) * .016;
      for (const n in partes) partes[n].position.z = partes[n].userData.z0 + HUECO[n] * abre + (MUEVE.has(n) ? empuje : 0);
      if (vertical) { eje.rotation.set(-1.12 * gira, 0, 0); grupo.rotation.set(raton.sy * -.1, raton.sx * .2 + Math.sin(T * .5) * .12, 0); }
      else { eje.rotation.set(0, 1.13 * gira, 0); grupo.rotation.set(.04 - raton.sy * .1, raton.sx * .16 + Math.sin(T * .5) * .05 * (1 - gira), 0); }
      modelo.rotation.z = p * 2.2; modelo.position.z = lerp(.8, vertical ? .75 : 1.15, abre); const cierra = tramo(p, .84, .95);
      const lado = vertical ? 0 : lerp(2.1, 0, tramo(p, .08, .24));
      grupo.position.set(lado + (Math.random() - .5) * golpe * .12, (vertical ? lerp(.55, .75, abre) : 0) + (Math.random() - .5) * golpe * .12, 0);
      camara.position.z = dist * lerp(1, vertical ? 1.5 : 1.1, abre) * lerp(1, .84, cierra * (vertical ? 0 : 1)); L.b.intensity = 5.7 + golpe * 26 + late * 9;
      if (p > .92 && armado) { armado = false; if (!QUIETO) window.__golpe(); } if (p < .8) armado = true;
      ondas.forEach(o => { const t = o.userData.t += dt; o.scale.setScalar(1 + t * 3.2); o.material.opacity = clamp(.9 - t * 1.3); o.visible = t < .8; o.position.copy(grupo.position); });
      /* textos */
      intro.style.opacity = 1 - tramo(p, .10, .17); intro.style.transform = `translateY(${-tramo(p, .10, .18) * 80}px)`;
      const f = tramo(p, .9, .97); fin.style.opacity = f; fin.style.visibility = f > .02 ? 'visible' : 'hidden';
      letras.style.transform = `translateX(${(.5 - p) * 16}vw) scale(${1 + golpe * .05})`;
      const m = movil(), w = innerWidth, h = innerHeight;
      grupo.updateMatrixWorld(true); camara.updateMatrixWorld();
      lis.forEach((li, i) => {
        const a = .38 + i * .045;
        if (m) { const b = .36 + i * .08; li.style.opacity = tramo(p, b, b + .02) * (1 - tramo(p, b + .066, b + .08)); return; }
        caja.setFromObject(marca[i]).getCenter(v); v.project(camara);
        const x = (v.x * .5 + .5) * w, y = (-v.y * .5 + .5) * h, arriba = i % 2 === 0; li.dataset.lado = arriba ? 'arriba' : 'abajo';
        const alto = li.offsetHeight, ly = arriba ? h * .115 : h * .885 - alto, vis = tramo(p, a - .04, a + .02) * (1 - tramo(p, .74, .79));
        li.style.opacity = vis; li.style.transform = `translate(${clamp(x, 24, w - 250)}px,${ly + (1 - vis) * (arriba ? -30 : 30)}px)`;
        li.style.setProperty('--largo', Math.max(20, (arriba ? y - ly - alto - 24 : ly - y - 24) * vis) + 'px');
      });
    }
  });
}

/* ---------- visor de productos ---------- */
async function escenaModelos() {
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(28, 1, .1, 60); luces(escena, 1.25); camara.position.z = 10;
  const DATOS = [['difusor', 'Difusor metálico', 3.5, [.25, -.75]], ['amplificador', 'Hiroshima 3500', 4.1, [.62, -.65]], ['medio', '10 MBV New Hybrid', 3.6, [.15, -.6]], ['driver', 'Chipeo X500', 3.2, [.3, 2.5]]];
  const base = new THREE.Group(); escena.add(base); const items = [];
  const poner = async i => {
    if (items[i]) return items[i]; const [f, , tam, giro] = DATOS[i], g = new THREE.Group(); items[i] = g; g.visible = false; g.userData.giro = giro; base.add(g);
    const m = await cargar(f), c = new THREE.Box3().setFromObject(m), s = c.getSize(new THREE.Vector3()), k = tam / Math.max(s.x, s.y, s.z);
    m.scale.setScalar(k); m.position.copy(c.getCenter(new THREE.Vector3())).multiplyScalar(-k); g.add(m); return g;
  };
  let act = 0, vx = 0, vy = 0, rx = 0, ry = 0, arr = false, ux = 0, uy = 0, ocupado = false;
  const nombre = $('#mnombre'), zona = $('#girar');
  (await poner(0)).visible = true; const colocar = () => { [rx, ry] = items[act].userData.giro; }; colocar();
  const cambia = async d => {
    if (ocupado) return; ocupado = true; const n = (act + d + DATOS.length) % DATOS.length, viejo = items[act], nuevo = await poner(n);
    nombre.textContent = DATOS[n][1];
    gsap.to(viejo.position, { x: -d * 7, duration: .5, ease: 'power3.in' }); gsap.to(viejo.rotation, { z: d * 1.5, duration: .5, ease: 'power3.in' });
    gsap.delayedCall(QUIETO ? 0 : .38, () => {
      act = n; colocar(); nuevo.visible = true;
      gsap.fromTo(nuevo.position, { x: d * 7 }, { x: 0, duration: .95, ease: 'expo.out' }); gsap.fromTo(nuevo.rotation, { z: -d * 1.5 }, { z: 0, duration: .95, ease: 'expo.out' });
      gsap.delayedCall(.3, () => { viejo.visible = false; ocupado = false; });
    });
  };
  $('#mprev').onclick = () => cambia(-1); $('#mnext').onclick = () => cambia(1); [1, 2, 3].forEach(poner);
  zona.addEventListener('pointerdown', e => { arr = true; ux = e.clientX; uy = e.clientY; zona.setPointerCapture(e.pointerId); });
  zona.addEventListener('pointermove', e => { if (!arr) return; vy = (e.clientX - ux) * .009; vx = (e.clientY - uy) * .006; ux = e.clientX; uy = e.clientY; ry += vy; rx += vx; });
  ['pointerup', 'pointercancel'].forEach(t => zona.addEventListener(t, () => arr = false));
  registrar('modelos', {
    escena, camara,
    encaja(w, h) { const m = movil(); base.position.set(m ? 0 : .115 * w / h * 5, m ? -.55 : 0, 0); camara.position.z = m ? 17 : 11.6; },
    pinta(p, dt) {
      if (!arr) { vy = lerp(vy, QUIETO ? 0 : .006, .04); vx *= .94; ry += vy; rx = lerp(rx + vx, items[act].userData.giro[0], .02); }
      const g = items[act]; g.rotation.x = clamp(rx, -1.3, 1.3); g.rotation.y = ry; base.position.y = (movil() ? -.55 : 0) + Math.sin(T * 1.2) * .08;
    }
  });
}

/* ==========================================================
   TECLADO
   ========================================================== */
const TECLAS = [
  ['S', 'Shopify', 'La tienda de GK audio y la de un cliente de Lleida.', 0], ['W', 'WordPress', 'Con Elementor, para la web de Vespera.', 1], ['C', 'Claude Code', 'Con él programo webs como esta.', 2], ['G', 'ChatGPT', 'Para dudas, ideas y textos.', 1],
  ['N', 'n8n', 'Flujos de agentes de IA. Con él hicimos MarIA.', 1], ['B', 'Blender', '34 productos de la tienda modelados en 3D.', 0], ['P', 'Python', 'Lo estoy aprendiendo ahora.', 3], ['V', 'CapCut', 'Vídeos para redes.', 1],
  ['D', 'Canva', 'Presentaciones, pegatinas y banners.', 3], ['O', 'Obsidian', 'Mi segundo cerebro, con cientos de notas.', 1], ['H', 'GitHub', 'Donde publico mis webs.', 2], ['T', 'Ventas', 'Venta técnica en el taller y en clase.', 0]
];
async function escenaTeclado() {
  const escena = new THREE.Scene(), camara = new THREE.PerspectiveCamera(30, 1, .1, 60); luces(escena, .42); escena.environmentIntensity = .34;
  const todo = new THREE.Group(); escena.add(todo); const COL = 4, FIL = 3, P = 1.16;
  const chapa = new THREE.Mesh(new RoundedBoxGeometry(COL * P + .4, .42, FIL * P + .4, 4, .16), new THREE.MeshStandardMaterial({ color: 0x232122, metalness: .6, roughness: .35 })); chapa.position.y = -.42; todo.add(chapa);
  const luzB = new THREE.Mesh(new RoundedBoxGeometry(COL * P + .46, .06, FIL * P + .46, 3, .03), new THREE.MeshBasicMaterial({ color: HOT })); luzB.position.y = -.5; todo.add(luzB);
  const TONOS = [[HOT, '#0b0b0c'], [0x2f2d2f, '#f3efe8'], [PAPEL, '#0b0b0c'], [AMA, '#0b0b0c']], geo = new RoundedBoxGeometry(1.02, .62, 1.02, 5, .15);
  await document.fonts.load('italic 900 100px Archivo').catch(() => { });
  const teclas = TECLAS.map(([letra, nom, , tono], i) => {
    const g = new THREE.Group(), [c, tinta] = TONOS[tono], m = new THREE.Mesh(geo, new THREE.MeshPhysicalMaterial({ color: c, roughness: .42, clearcoat: .5, clearcoatRoughness: .3 }));
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const x = cv.getContext('2d'); x.fillStyle = tinta; x.textAlign = 'center';
    x.font = 'italic 900 132px Archivo, sans-serif'; x.fillText(letra, 122, 142); let t = 44; do { x.font = `800 ${t}px Archivo, sans-serif`; t -= 2; } while (x.measureText(nom).width > 214); x.fillText(nom, 128, 212);
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 8;
    const cara = new THREE.Mesh(new THREE.PlaneGeometry(.9, .9), new THREE.MeshBasicMaterial({ map: tx, transparent: true, toneMapped: false })); cara.rotation.x = -Math.PI / 2; cara.position.y = .313;
    g.add(m, cara); g.position.set((i % COL - (COL - 1) / 2) * P, 0, (Math.floor(i / COL) - (FIL - 1) / 2) * P); m.userData.i = i; g.userData = { y: 0, v: 0, baja: 0 }; todo.add(g); return g;
  });
  /* el de las gafas, asomado detrás del teclado */
  const ts = await cargarTex('img/c-selfie.webp'); ts.colorSpace = THREE.SRGBColorSpace; const as = ts.image.width / ts.image.height;
  const yo = new THREE.Mesh(new THREE.PlaneGeometry(4.3 * as, 4.3), new THREE.MeshBasicMaterial({ map: ts, transparent: true, alphaTest: .3, toneMapped: false })); const colg = new THREE.Group(); colg.add(yo); yo.position.y = .95; escena.add(colg);
  const mallas = teclas.map(t => t.children[0]), rayo = new THREE.Raycaster(), v2 = new THREE.Vector2(), tn = $('#tnombre'), td = $('#tdesc');
  let salto = 0, sobre = -1, usado = false, demo = 0;
  $('#tlista').innerHTML = TECLAS.map(t => `<li>${t[1]}: ${t[2]}</li>`).join('');
  const pulsa = (i, texto = true) => { teclas[i].userData.baja = 1; salto = 1; if (texto) { tn.textContent = TECLAS[i][1]; td.textContent = TECLAS[i][2]; if (!QUIETO) gsap.fromTo(tn, { x: -26, skewX: -14 }, { x: 0, skewX: 0, duration: .5, ease: 'expo.out', overwrite: true }); } clic(); };
  const buscar = r => { v2.set((raton.px - r.left) / r.width * 2 - 1, -((raton.py - r.top) / r.height * 2 - 1)); rayo.setFromCamera(v2, camara); return rayo.intersectObjects(mallas)[0]?.object.userData.i ?? -1; };
  addEventListener('pointerdown', () => { const s = escenas.teclado; if (!s?.visible || abierto()) return; const i = buscar(s.el.getBoundingClientRect()); if (i >= 0) { usado = true; pulsa(i); } });
  addEventListener('keydown', e => { const s = escenas.teclado; if (!s?.visible || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return; const r = s.el.getBoundingClientRect(); if (Math.abs(r.top) > innerHeight * .6) return; const i = TECLAS.findIndex(t => t[0].toLowerCase() === e.key.toLowerCase()); if (i >= 0) { usado = true; pulsa(i); } });
  registrar('teclado', {
    escena, camara,
    encaja(w, h) { const m = movil(); camara.position.set(0, m ? 9.5 : 6.6, m ? 13.5 : 10.4); camara.lookAt(0, m ? .9 : .75, 0); todo.scale.setScalar(m ? .8 : 1); colg.scale.setScalar(m ? .74 : 1); },
    pinta(p, dt, r) {
      const e = QUIETO ? 1 : tramo(clamp(1 - r.top / innerHeight), .25, 1), dx = movil() ? 0 : 1.75;
      todo.position.set(dx, lerp(-5, movil() ? -1.3 : -.55, e), .4); todo.rotation.set(raton.sy * -.07 + (1 - e) * .9, -.42 + raton.sx * .16 + (1 - e) * 2.4 + p * .5, 0);
      salto = Math.max(0, salto - dt * 4); colg.position.set(dx + (movil() ? 0 : .35), lerp(-6, movil() ? -1.55 : -.1, tramo(p, .0, .35)) - salto * .22, -2.7); colg.rotation.z = Math.sin(T * 1.6) * .03 + (sobre >= 0 ? (sobre % COL - 1.5) * -.035 : 0); colg.scale.y = colg.scale.x * (1 - salto * .06);
      const i = matchMedia('(hover:hover)').matches ? buscar(r) : -1; if (i !== sobre) { sobre = i; document.body.style.cursor = i >= 0 && !abierto() ? 'pointer' : ''; }
      demo += dt; if (!usado && !QUIETO && demo > .42 && p > .1) { demo = 0; teclas[Math.random() * teclas.length | 0].userData.baja = .8; salto = .5; }
      teclas.forEach((g, k) => { const u = g.userData; u.baja = Math.max(0, u.baja - dt * 5); const meta = -u.baja * .3 + (k === sobre ? .12 : 0); u.v += (meta - u.y) * 320 * dt; u.v *= Math.exp(-17 * dt); u.y += u.v * dt; g.position.y = u.y; });
    }
  });
}

/* ==========================================================
   SONIDO (solo cuando se pulsa algo)
   ========================================================== */
let ctx = null; const audio = () => { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); return ctx; };
function bombo() { try { const c = audio(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.frequency.setValueAtTime(135, t); o.frequency.exponentialRampToValueAtTime(36, t + .16); g.gain.setValueAtTime(.8, t); g.gain.exponentialRampToValueAtTime(.001, t + .75); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .8); } catch { } }
function clic() { if (!navigator.userActivation?.hasBeenActive) return; try { const c = audio(), o = c.createOscillator(), g = c.createGain(), t = c.currentTime; o.type = 'square'; o.frequency.setValueAtTime(190 + Math.random() * 70, t); g.gain.setValueAtTime(.05, t); g.gain.exponentialRampToValueAtTime(.0008, t + .05); o.connect(g).connect(c.destination); o.start(t); o.stop(t + .06); } catch { } }
$('#bajo').addEventListener('click', () => { bombo(); window.__golpe?.(); if (!QUIETO) gsap.fromTo('#gkaudio .atras', { backgroundColor: '#ff5a00' }, { backgroundColor: '#0b0b0c', duration: .5 }); });

/* ==========================================================
   MENÚ DE PROYECTOS
   ========================================================== */
const PROY = [
  { n: 'MarIA', b: '#ff5a00', b2: '#ffe600', img: 'c-trofeo', alt: 'Kawan levanta el trofeo de los Premios Idea', s: '3.er premio Eduemprende 2026', t: 'Una IA para la pesca gallega que cruza rutas, tiempo, estado del mar y capturas. Proyecto de concurso, en equipo.' },
  { n: "L'oZyra", b: '#f3efe8', b2: '#ff5a00', img: 'c-photocall', alt: 'Kawan en el photocall de InnovaTech FP', s: 'Finalista de InnovaTech FP 2026', t: 'Una IA que atiende mensajes y llamadas de peluquerías y les lleva la agenda. Yo llevé el área comercial.' },
  { n: 'Vespera', b: '#ffe600', b2: '#f3efe8', img: 'c-rio', alt: 'Kawan con los brazos cruzados', s: 'Mi empresa, en preparación', t: 'Automatizaciones y chatbots para empresas. Todavía es un proyecto; quiero constituirla en 2027.' },
  { n: 'La tienda', b: '#ff5a00', b2: '#0b0b0c', img: 'gkaudio-web', corta: 1, alt: 'Portada de gkaudio.es', s: 'gkaudio.es, publicada', t: 'La monté en Shopify en 2022 y la rediseñé en 2026 con Claude Code.', a: 'https://www.gkaudio.es' }
];
const lista = $('#lista'), fondos = $('#fondos'), figura = $('#figura'), ficha = $('#ficha'); let sel = -1;
lista.innerHTML = PROY.map((p, i) => `<li><button aria-pressed="false" data-i="${i}" style="--c:${p.b === '#ff5a00' ? '#ff5a00' : p.b}">${p.n}</button></li>`).join('');
function elegir(i, ya) {
  if (i === sel) return; const p = PROY[i], ant = sel; sel = i;
  $$('button', lista).forEach((b, k) => b.setAttribute('aria-pressed', k === i));
  const f = document.createElement('i'); f.style.background = p.b; f.style.setProperty('--b2', p.b2); fondos.append(f);
  $('.proy').style.setProperty('--t', p.b2 === '#0b0b0c' ? '#f3efe8' : '#0b0b0c'); $('.proy__tit').style.color = 'var(--t)';
  const im = new Image(); im.src = `img/${p.img}.webp`; im.alt = p.alt; if (p.corta) im.className = 'corta';
  const viejas = $$('img', figura); figura.append(im);
  ficha.innerHTML = `<b>${p.s}</b><p>${p.t}</p>${p.a ? `<a href="${p.a}" target="_blank" rel="noopener">Ver la tienda</a>` : ''}`;
  const limpia = () => { [...fondos.children].slice(0, -1).forEach(e => { if (e !== f && f.isConnected && [...fondos.children].indexOf(e) < [...fondos.children].indexOf(f)) e.remove(); }); };
  if (ya || QUIETO) { viejas.forEach(v => v.remove()); limpia(); return; }
  const d = i > ant ? 1 : -1;
  gsap.fromTo(f, { clipPath: d > 0 ? 'polygon(120% 0,120% 0,100% 100%,100% 100%)' : 'polygon(0 0,0 0,-20% 100%,-20% 100%)' }, { clipPath: 'polygon(0 0,120% 0,100% 100%,-20% 100%)', duration: .55, ease: 'expo.out', onComplete: limpia });
  gsap.to(viejas, { x: -d * innerWidth * .5, opacity: 0, duration: .28, ease: 'power3.in', onComplete: () => viejas.forEach(v => v.remove()) });
  gsap.fromTo(im, { x: d * innerWidth * .45, rotation: d * 9, scale: 1.15 }, { x: 0, rotation: 0, scale: 1, duration: .8, delay: .08, ease: 'expo.out' });
  gsap.fromTo(ficha, { x: -120, rotation: -5, opacity: 0 }, { x: 0, rotation: 0, opacity: 1, duration: .6, delay: .1, ease: 'expo.out' });
}
elegir(0, true);
lista.addEventListener('click', e => { const b = e.target.closest('button'); if (b) { elegir(+b.dataset.i); clic(); } });
if (matchMedia('(hover:hover)').matches) lista.addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b) elegir(+b.dataset.i); });
addEventListener('keydown', e => {
  if (abierto() || !['ArrowUp', 'ArrowDown'].includes(e.key)) return; const r = $('#proyectos').getBoundingClientRect();
  if (Math.abs(r.top) > innerHeight * .25) return; const n = sel + (e.key === 'ArrowDown' ? 1 : -1); if (n < 0 || n >= PROY.length) return; e.preventDefault(); elegir(n); clic();
});

/* ---------- menú general ---------- */
const menu = $('#menu'), btn = $('#abrir'); function abierto() { return menu.classList.contains('abierto'); }
function alternar(v) { menu.classList.toggle('abierto', v); menu.inert = !v; btn.setAttribute('aria-expanded', v); btn.textContent = v ? 'Cerrar' : 'Menú'; v ? lenis?.stop() : lenis?.start(); if (v && !QUIETO) gsap.fromTo('.menu a', { x: -140, opacity: 0 }, { x: 0, opacity: 1, duration: .6, stagger: .04, delay: .1, ease: 'expo.out', clearProps: 'transform' }); }
btn.addEventListener('click', () => alternar(!abierto())); addEventListener('keydown', e => { if (e.key === 'Escape' && abierto()) { alternar(false); btn.focus(); } });
$$('a[href^="#"]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); if (abierto()) alternar(false); irA(a.getAttribute('href')); }));

/* ---------- pegatinas ---------- */
let capa = 5;
$$('.peg').forEach(el => {
  const r0 = parseFloat(getComputedStyle(el).getPropertyValue('--r')), s = { x: 0, y: 0, vx: 0, vy: 0, r: r0 }; let d = null; const pon = () => gsap.set(el, { x: s.x, y: s.y, rotation: s.r }); pon();
  el.addEventListener('dragstart', e => e.preventDefault());
  el.addEventListener('pointerdown', e => { d = { x: e.clientX, y: e.clientY }; el.setPointerCapture(e.pointerId); el.style.zIndex = Math.min(8, ++capa); gsap.killTweensOf(s); gsap.to(el, { scale: 1.08, duration: .25 }); });
  el.addEventListener('pointermove', e => { if (!d) return; s.vx = e.clientX - d.x; s.vy = e.clientY - d.y; d = { x: e.clientX, y: e.clientY }; s.x += s.vx; s.y += s.vy; s.r = lerp(s.r, r0 + s.vx * .9, .25); pon(); });
  const suelta = () => { if (!d) return; d = null; gsap.to(el, { scale: 1, duration: .5, ease: 'back.out(2)' }); gsap.to(s, { x: s.x + s.vx * 9, y: s.y + s.vy * 9, r: r0 + clamp(s.vx, -20, 20) * .5, duration: .8, ease: 'expo.out', onUpdate: pon }); };
  el.addEventListener('pointerup', suelta); el.addEventListener('pointercancel', suelta);
});
if (!QUIETO) {
  gsap.from('.peg', { scale: 0, rotation: 60, duration: .8, stagger: .09, ease: 'back.out(1.6)', scrollTrigger: { trigger: '#fuera', start: 'top 45%' } });
  gsap.fromTo('.fuera__t span', { xPercent: i => i ? 22 : -22 }, { xPercent: i => i ? -4 : 4, ease: 'none', scrollTrigger: { trigger: '#fuera', start: 'top bottom', end: 'bottom top', scrub: true } });
  gsap.fromTo('.treinta', { yPercent: 28, scale: .7 }, { yPercent: 0, scale: 1, ease: 'none', scrollTrigger: { trigger: '#modelos', start: 'top bottom', end: 'top top', scrub: true } });
  gsap.from('#lista button', { x: 420, duration: .9, stagger: .07, ease: 'expo.out', scrollTrigger: { trigger: '#proyectos', start: 'top 40%' }, clearProps: 'transform' });
}
/* cinta: se mueve sola y acelera con el scroll */
{ const c = $('.cinta__v'); c.innerHTML = c.innerHTML.repeat(6); let x = 0, y0 = scrollY, vel = 0; if (!QUIETO) gsap.ticker.add(() => { vel = lerp(vel, scrollY - y0, .1); y0 = scrollY; x -= 1.2 + Math.abs(vel) * .45; const an = c.scrollWidth / 6; if (-x > an) x += an; c.style.transform = `translateX(${x}px)`; }); }

/* ==========================================================
   ARRANQUE
   ========================================================== */
const n1 = $('#n1'), n2 = $('#n2'), mancha = $('#mancha'), pie = $('#pie1'), fr = $$('#frase1 span'), fin = $('#fin'), fl = $$('#finletras span');
function heroe(p) {
  const s = tramo(p, .06, .42), m = Math.pow(tramo(p, .10, .46), 1.6);
  n1.style.transform = `translateX(${-s * 62}vw) skewX(${-s * 12}deg)`; n2.style.transform = `translateX(${s * 62}vw) skewX(${-s * 12}deg)`;
  mancha.style.transform = `scale(${m * 13})`; pie.style.opacity = 1 - tramo(p, .03, .12); pie.style.transform = `translateY(${tramo(p, .03, .14) * 70}px)`;
  fr.forEach((e, i) => { const k = tramo(p, .44 + i * .07, .56 + i * .07), f = tramo(p, .88, .98); e.style.opacity = k * (1 - f); e.style.transform = `translateX(${(1 - k) * -16 + f * 30}vw) skewX(${(1 - k) * -26}deg)`; });
  return { e: tramo(p, .10, .74), holo: tramo(p, .16, .5) * (1 - tramo(p, .9, 1)), cae: tramo(p, .84, 1), x: (movil() ? 0 : .72) * tramo(p, .34, .62), gy: Math.sin(T * .7) * .22 * tramo(p, .3, .6) };
}
function final(p) {
  if (QUIETO) p = 1; const k = tramo(p, .1, .8), t = tramo(p, .78, .94);
  fl.forEach((e, i) => { const q = tramo(p, .02 + i * .1, .3 + i * .1); e.style.opacity = q * (1 - .0 * t); e.style.transform = `translateX(${(1 - q) * (i ? 40 : -40)}vw) skewX(${(1 - q) * 20}deg)`; });
  fin.style.opacity = t; fin.style.visibility = t > .02 ? 'visible' : 'hidden'; fin.style.transform = `translateX(${(1 - t) * -60}px)`;
  return { e: 1 - k, holo: 0 };
}
const num = $('.carga b'); let pct = 0; const sube = n => { pct = n; gsap.to(num, { textContent: n, duration: .3, snap: { textContent: 1 }, overwrite: true }); };
function abre() {
  document.documentElement.classList.remove('cargando');
  if (QUIETO) { $('.carga').remove(); return; }
  gsap.timeline({ onComplete: () => $('.carga').remove() })
    .to(num, { yPercent: 120, duration: .35, ease: 'power3.in' })
    .to('.carga i', { yPercent: i => i % 2 ? 102 : -102, duration: .8, stagger: .06, ease: 'expo.inOut' }, '<.1')
    .from('.nombre span', { yPercent: 60, opacity: 0, duration: .9, stagger: .08, ease: 'expo.out', clearProps: 'opacity' }, '<.35')
    .from('.barra', { y: -90, duration: .7, ease: 'expo.out' }, '<.2').from('#pie1 p', { y: 40, opacity: 0, duration: .7, stagger: .08, ease: 'expo.out' }, '<');
}
(async () => {
  if (!R) { heroe(0); final(1); $$('#piezas li').forEach(l => l.style.opacity = 1); requestAnimationFrame(cuadro); abre(); return; }
  sube(30);
  const [a, b] = await Promise.all([cargarTex('img/c-premio.webp'), cargarTex('img/c-trofeo.webp'), document.fonts.load('900 100px Archivo').catch(() => { })]); sube(80);
  escenaRetrato(a, 'retrato', { alto: .9, altoM: .64, subeM: .13, x: 0, holo: true, anima: heroe });
  escenaRetrato(b, 'final', { alto: .92, altoM: .5, subeM: .27, x: .2, holo: false, anima: final });
  requestAnimationFrame(cuadro); sube(100); setTimeout(abre, QUIETO ? 0 : 350);
  for (const f of [escenaSub, escenaModelos, escenaTeclado]) try { await f(); } catch (e) { console.error(e); }
  ScrollTrigger.refresh(); document.documentElement.dataset.listo = '1';
})();
