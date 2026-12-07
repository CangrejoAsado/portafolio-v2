/* ==========================================================
   Escenas 3D (Three.js r128)
   1. Túnel de fondo que se recorre con el scroll
   2. Subwoofer en 3D (GK audio)
   3. Red neuronal en esfera (Vespera)
   ========================================================== */
window.KAN3D = (() => {
  if (typeof THREE === 'undefined') return null;

  const HOT = new THREE.Color('#ff8000');
  const WHITE = new THREE.Color('#f2f2f2');
  const dpr = Math.min(window.devicePixelRatio || 1, 1.6);
  const mouse = { x: 0, y: 0, tx: 0, ty: 0 };
  window.addEventListener('mousemove', e => {
    mouse.tx = (e.clientX / innerWidth) * 2 - 1;
    mouse.ty = (e.clientY / innerHeight) * 2 - 1;
  });

  function makeRenderer(canvas, alpha = true) {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'high-performance' });
    r.setPixelRatio(dpr);
    r.setClearColor(0x000000, 0);
    return r;
  }
  function fit(renderer, camera, canvas) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  function whenVisible(el, cb) {
    const io = new IntersectionObserver(es => es.forEach(e => cb(e.isIntersecting)), { rootMargin: '200px' });
    io.observe(el);
  }

  /* ---------- 1. Túnel ---------- */
  const tunnel = (() => {
    const canvas = document.getElementById('bg3d');
    if (!canvas) return null;
    const renderer = makeRenderer(canvas);
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(0x050505, 10, 90);
    const camera = new THREE.PerspectiveCamera(70, 1, .1, 200);
    const group = new THREE.Group(); scene.add(group);

    const LEN = 420, RINGS = 120, R = 9;
    const rings = [];
    for (let i = 0; i < RINGS; i++) {
      const sides = i % 6 === 0 ? 64 : 6;
      const pts = [];
      for (let s = 0; s <= sides; s++) {
        const a = (s / sides) * Math.PI * 2 + (sides === 6 ? Math.PI / 6 : 0);
        pts.push(new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 0));
      }
      const g = new THREE.BufferGeometry().setFromPoints(pts);
      const hot = i % 6 === 0;
      const m = new THREE.LineBasicMaterial({ color: hot ? HOT : WHITE, transparent: true, opacity: hot ? .9 : .18 });
      const line = new THREE.Line(g, m);
      line.position.z = -i * (LEN / RINGS);
      line.rotation.z = i * .035;
      group.add(line); rings.push(line);
    }
    // Líneas longitudinales
    for (let s = 0; s < 6; s++) {
      const a = (s / 6) * Math.PI * 2 + Math.PI / 6;
      const g = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, 5),
        new THREE.Vector3(Math.cos(a) * R, Math.sin(a) * R, -LEN)
      ]);
      group.add(new THREE.Line(g, new THREE.LineBasicMaterial({ color: WHITE, transparent: true, opacity: .1 })));
    }
    // Polvo / estrellas
    const N = 1600, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const r = Math.random() * R * .9, a = Math.random() * Math.PI * 2;
      pos[i * 3] = Math.cos(a) * r; pos[i * 3 + 1] = Math.sin(a) * r; pos[i * 3 + 2] = -Math.random() * LEN;
      const c = Math.random() < .25 ? HOT : WHITE;
      col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const points = new THREE.Points(pg, new THREE.PointsMaterial({ size: .07, vertexColors: true, transparent: true, opacity: .9, blending: THREE.AdditiveBlending, depthWrite: false }));
    group.add(points);

    let progress = 0, smooth = 0, speed = 0;
    const resize = () => fit(renderer, camera, canvas);
    resize(); window.addEventListener('resize', resize);
    const clock = new THREE.Clock();
    function tick() {
      const t = clock.getElapsedTime();
      smooth += (progress - smooth) * .06;
      mouse.x += (mouse.tx - mouse.x) * .05; mouse.y += (mouse.ty - mouse.y) * .05;
      camera.position.z = 4 - smooth * (LEN - 40);
      camera.position.x = mouse.x * 1.6; camera.position.y = -mouse.y * 1.2;
      camera.lookAt(mouse.x * .8, -mouse.y * .6, camera.position.z - 20);
      camera.rotation.z += Math.sin(t * .2) * .02 + speed * .02;
      group.rotation.z = t * .04 + smooth * 3;
      rings.forEach((rg, i) => { if (i % 6 === 0) rg.material.opacity = .5 + Math.sin(t * 3 + i) * .4; });
      renderer.render(scene, camera);
      requestAnimationFrame(tick);
    }
    tick();
    return {
      setProgress(p, v = 0) { progress = p; speed = Math.max(-1, Math.min(1, v)); },
      canvas
    };
  })();

  /* ---------- 2. Subwoofer ---------- */
  const speaker = (() => {
    const canvas = document.getElementById('speaker3d');
    if (!canvas) return null;
    const renderer = makeRenderer(canvas);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(35, 1, .1, 100);
    camera.position.set(0, 0, 15);

    scene.add(new THREE.AmbientLight(0xffffff, .25));
    const key = new THREE.DirectionalLight(0xffffff, 1.4); key.position.set(4, 6, 8); scene.add(key);
    const rim = new THREE.PointLight(0xff8000, 3.2, 40); rim.position.set(-6, -2, 4); scene.add(rim);
    const back = new THREE.PointLight(0xff8000, 2, 30); back.position.set(0, 0, -6); scene.add(back);

    const sub = new THREE.Group(); scene.add(sub);
    const metal = new THREE.MeshStandardMaterial({ color: 0x1a1a1a, metalness: .85, roughness: .32 });
    const rubber = new THREE.MeshStandardMaterial({ color: 0x0b0b0b, metalness: .1, roughness: .55 });
    const coneMat = new THREE.MeshStandardMaterial({ color: 0x121212, metalness: .4, roughness: .45, side: THREE.DoubleSide });
    const glow = new THREE.MeshBasicMaterial({ color: 0xff8000 });

    // Marco frontal
    const frame = new THREE.Mesh(new THREE.TorusGeometry(3.25, .22, 24, 128), metal); sub.add(frame);
    const plate = new THREE.Mesh(new THREE.RingGeometry(2.95, 3.6, 128), metal); plate.position.z = -.05; sub.add(plate);
    // Tornillos
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * Math.PI * 2;
      const b = new THREE.Mesh(new THREE.CylinderGeometry(.12, .12, .14, 20), new THREE.MeshStandardMaterial({ color: 0x8a8a8a, metalness: 1, roughness: .2 }));
      b.rotation.x = Math.PI / 2; b.position.set(Math.cos(a) * 3.4, Math.sin(a) * 3.4, .12); sub.add(b);
    }
    // Suspensión
    const surround = new THREE.Mesh(new THREE.TorusGeometry(2.62, .3, 32, 128), rubber); surround.position.z = .05;
    // Cono
    const pts = [];
    for (let i = 0; i <= 20; i++) { const t = i / 20; pts.push(new THREE.Vector2(.9 + t * 1.45, -1.1 + Math.pow(t, .8) * 1.1)); }
    const cone = new THREE.Mesh(new THREE.LatheGeometry(pts, 96), coneMat); cone.rotation.x = Math.PI / 2;
    // Guardapolvo
    const cap = new THREE.Mesh(new THREE.SphereGeometry(.95, 48, 24, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x0e0e0e, metalness: .6, roughness: .18 }));
    cap.rotation.x = Math.PI / 2; cap.scale.set(1, .45, 1); cap.position.z = -1.1;
    const moving = new THREE.Group(); moving.add(surround, cone, cap); sub.add(moving);
    // Anillos de luz
    const ring1 = new THREE.Mesh(new THREE.TorusGeometry(3.5, .025, 8, 160), glow); ring1.position.z = .15; sub.add(ring1);
    const ring2 = new THREE.Mesh(new THREE.TorusGeometry(.98, .02, 8, 96), glow); ring2.position.z = -1.05; moving.add(ring2);
    // Cesta y motor
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(3.1, 1.8, 2.2, 64, 1, true), new THREE.MeshStandardMaterial({ color: 0x151515, metalness: .9, roughness: .35, side: THREE.DoubleSide }));
    basket.rotation.x = Math.PI / 2; basket.position.z = -1.2; sub.add(basket);
    const magnet = new THREE.Mesh(new THREE.CylinderGeometry(2, 2, 1.3, 64), metal); magnet.rotation.x = Math.PI / 2; magnet.position.z = -2.9; sub.add(magnet);
    const magRing = new THREE.Mesh(new THREE.TorusGeometry(2.02, .03, 8, 128), glow); magRing.position.z = -2.3; sub.add(magRing);

    // Ondas de sonido
    const waves = [];
    for (let i = 0; i < 4; i++) {
      const w = new THREE.Mesh(new THREE.RingGeometry(3.6, 3.66, 128), new THREE.MeshBasicMaterial({ color: 0xff8000, transparent: true, opacity: 0, side: THREE.DoubleSide }));
      w.userData.off = i / 4; sub.add(w); waves.push(w);
    }

    let visible = false, progress = 0;
    whenVisible(canvas, v => visible = v);
    const resize = () => fit(renderer, camera, canvas);
    resize(); window.addEventListener('resize', resize);
    new ResizeObserver(resize).observe(canvas);
    const clock = new THREE.Clock();
    function tick() {
      requestAnimationFrame(tick);
      if (!visible) return;
      const t = clock.getElapsedTime();
      const beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * 1.05)), 8);
      moving.position.z = beat * .55;
      ring1.scale.setScalar(1 + beat * .03);
      rim.intensity = 2.2 + beat * 4;
      waves.forEach(w => {
        const k = (t * .6 + w.userData.off) % 1;
        w.scale.setScalar(1 + k * 1.2); w.position.z = .2 + k * 2; w.material.opacity = (1 - k) * .5;
      });
      sub.rotation.y = -.55 + progress * 1.1 + mouse.x * .25;
      sub.rotation.x = .15 + mouse.y * .15 + Math.sin(t * .6) * .05;
      sub.position.y = Math.sin(t * .8) * .15;
      renderer.render(scene, camera);
    }
    tick();
    return { setProgress(p) { progress = p; } };
  })();

  /* ---------- 3. Red neuronal ---------- */
  const brain = (() => {
    const canvas = document.getElementById('brain3d');
    if (!canvas) return null;
    const renderer = makeRenderer(canvas);
    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, 1, .1, 100);
    camera.position.set(0, 0, 18);
    const g = new THREE.Group(); scene.add(g);

    const N = 520, R = 6, pos = [], arr = new Float32Array(N * 3), col = new Float32Array(N * 3), heat = new Float32Array(N);
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), th = Math.PI * (3 - Math.sqrt(5)) * i;
      const jitter = 1 + (Math.random() - .5) * .12;
      const v = new THREE.Vector3(Math.cos(th) * r * R * jitter, y * R * jitter, Math.sin(th) * r * R * jitter);
      pos.push(v); arr.set([v.x, v.y, v.z], i * 3);
    }
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    pg.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.add(new THREE.Points(pg, new THREE.PointsMaterial({ size: .16, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })));

    const lines = [];
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) {
      if (pos[i].distanceTo(pos[j]) < 1.25) lines.push(pos[i].x, pos[i].y, pos[i].z, pos[j].x, pos[j].y, pos[j].z);
    }
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));
    g.add(new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ color: 0xff8000, transparent: true, opacity: .16, blending: THREE.AdditiveBlending, depthWrite: false })));
    // Núcleo
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(2.2, 1), new THREE.MeshBasicMaterial({ color: 0xff8000, wireframe: true, transparent: true, opacity: .35 }));
    g.add(core);
    // Órbitas
    const orbits = [];
    for (let i = 0; i < 3; i++) {
      const o = new THREE.Mesh(new THREE.TorusGeometry(7.6 + i * .7, .012, 6, 200), new THREE.MeshBasicMaterial({ color: i === 1 ? 0xff8000 : 0xf2f2f2, transparent: true, opacity: .35 }));
      o.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, 0); scene.add(o); orbits.push(o);
    }

    let visible = false, progress = 0;
    whenVisible(canvas, v => visible = v);
    const resize = () => fit(renderer, camera, canvas);
    resize(); window.addEventListener('resize', resize);
    const clock = new THREE.Clock();
    function tick() {
      requestAnimationFrame(tick);
      if (!visible) return;
      const t = clock.getElapsedTime();
      // Neuronas que se encienden
      for (let k = 0; k < 4; k++) heat[(Math.random() * N) | 0] = 1;
      for (let i = 0; i < N; i++) {
        heat[i] *= .955;
        const h = heat[i];
        col[i * 3] = .35 + h * .65; col[i * 3 + 1] = .35 + h * .15; col[i * 3 + 2] = .35 - h * .35;
      }
      pg.attributes.color.needsUpdate = true;
      g.rotation.y = t * .12 + mouse.x * .4 + progress * 2;
      g.rotation.x = mouse.y * .25;
      core.rotation.x = t * .3; core.rotation.y = -t * .4;
      orbits.forEach((o, i) => { o.rotation.z = t * (.1 + i * .05); });
      renderer.render(scene, camera);
    }
    tick();
    return { setProgress(p) { progress = p; } };
  })();

  return { tunnel, speaker, brain };
})();
