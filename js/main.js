/* ==========================================================
   Portafolio · Kawan Álvarez Nascimento
   GSAP + ScrollTrigger + Lenis (+ escenas 3D en three-scenes.js)
   ========================================================== */
(() => {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const isDesktop = () => matchMedia('(min-width: 901px)').matches;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  const K3 = window.KAN3D || {};

  if (typeof window.gsap === 'undefined') {
    document.body.classList.remove('is-loading');
    document.querySelector('.loader')?.remove();
    document.querySelectorAll('.reveal-clip').forEach(el => el.style.clipPath = 'none');
    return;
  }
  gsap.registerPlugin(ScrollTrigger);

  /* ---------- Partir textos ---------- */
  function split(root, mode) {
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT), nodes = [];
    while (w.nextNode()) nodes.push(w.currentNode);
    nodes.forEach(node => {
      const frag = document.createDocumentFragment();
      node.textContent.split(/(\s+)/).forEach(part => {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(' ')); return; }
        if (mode === 'words') {
          const s = document.createElement('span'); s.className = 'word'; s.textContent = part; frag.appendChild(s);
        } else {
          const wrap = document.createElement('span'); wrap.className = 'wrap-line';
          [...part].forEach(ch => { const c = document.createElement('span'); c.className = 'char'; c.textContent = ch; wrap.appendChild(c); });
          frag.appendChild(wrap);
        }
      });
      node.parentNode.replaceChild(frag, node);
    });
  }
  document.querySelectorAll('.split-chars').forEach(el => split(el, 'chars'));
  document.querySelectorAll('.split-words').forEach(el => split(el, 'words'));

  // "VESPERA" en degradado blanco → naranja McLaren → rojo
  const vChars = document.querySelectorAll('.vespera__title .char');
  const vCol = gsap.utils.interpolate(['#f2f2f2', '#ffb35c', '#ff8000', '#ff3d00']);
  vChars.forEach((c, i) => c.style.color = vCol(i / Math.max(1, vChars.length - 1)));
  document.querySelectorAll('.mega, .award__title, .card h3, .offer__list b').forEach(el => el.classList.add('glitch'));

  /* ---------- Texto que se descifra ---------- */
  const GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+/<>_';
  function scramble(el, dur = .8) {
    if (!el) return;
    const text = el.dataset.text || el.textContent; el.dataset.text = text;
    const o = { p: 0 };
    gsap.to(o, {
      p: 1, duration: dur, ease: 'none', overwrite: true,
      onUpdate: () => {
        const n = Math.floor(o.p * text.length);
        el.textContent = text.split('').map((ch, i) => i < n || ch === ' ' ? ch : GLYPHS[(Math.random() * GLYPHS.length) | 0]).join('');
      },
      onComplete: () => el.textContent = text
    });
  }
  document.querySelectorAll('[data-scramble]').forEach(el => {
    const host = el.closest('a') || el;
    host.addEventListener('mouseenter', () => scramble(el, .5));
    ScrollTrigger.create({ trigger: el, start: 'top 90%', once: true, onEnter: () => scramble(el, 1) });
  });

  /* ---------- Scroll suave ---------- */
  let lenis = null;
  if (window.Lenis && !reduce) {
    lenis = new Lenis({ duration: 1.25, easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)) });
    lenis.stop();
    lenis.on('scroll', ScrollTrigger.update);
    gsap.ticker.add(t => lenis.raf(t * 1000));
    gsap.ticker.lagSmoothing(0);
  }
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener('click', e => {
    const t = document.querySelector(a.getAttribute('href')); if (!t) return;
    e.preventDefault(); lenis ? lenis.scrollTo(t, { duration: 1.8 }) : t.scrollIntoView({ behavior: 'smooth' });
  }));

  /* ---------- Cursor ---------- */
  const cursor = document.querySelector('.cursor');
  if (fine && cursor) {
    const dot = cursor.querySelector('.cursor__dot'), ring = cursor.querySelector('.cursor__ring');
    const p = { x: innerWidth / 2, y: innerHeight / 2 }, r = { ...p };
    addEventListener('mousemove', e => { p.x = e.clientX; p.y = e.clientY; });
    gsap.ticker.add(() => {
      r.x += (p.x - r.x) * .16; r.y += (p.y - r.y) * .16;
      dot.style.transform = `translate(${p.x}px,${p.y}px) translate(-50%,-50%)`;
      ring.style.transform = `translate(${r.x}px,${r.y}px) translate(-50%,-50%)`;
    });
    document.querySelectorAll('a,[data-cursor],.card,.panel').forEach(el => {
      el.addEventListener('mouseenter', () => cursor.classList.add('is-hover'));
      el.addEventListener('mouseleave', () => cursor.classList.remove('is-hover'));
    });
    document.querySelectorAll('figure:not(.hero__figure):not(.award__cut):not(.contact__cut)').forEach(el => {
      el.addEventListener('mouseenter', () => cursor.classList.add('is-img'));
      el.addEventListener('mouseleave', () => cursor.classList.remove('is-img'));
    });
  }

  /* ---------- Reloj de la portada ---------- */
  const clock = document.querySelector('.js-clock');
  if (clock) setInterval(() => clock.textContent = new Date().toLocaleTimeString('es-ES', { timeZone: 'Europe/Madrid' }), 1000);

  /* ---------- Profundidad con el ratón ---------- */
  if (fine) {
    const layers = [...document.querySelectorAll('[data-depth]')].map(el => ({
      d: +el.dataset.depth,
      x: gsap.quickTo(el, 'x', { duration: 1, ease: 'power3.out' }),
      y: gsap.quickTo(el, 'y', { duration: 1, ease: 'power3.out' })
    }));
    addEventListener('mousemove', e => {
      const mx = e.clientX / innerWidth - .5, my = e.clientY / innerHeight - .5;
      layers.forEach(l => { l.x(mx * l.d * 2); l.y(my * l.d); });
    });
  }

  /* ---------- Carga ---------- */
  function loader() {
    const n = document.querySelector('.js-count'), o = { v: 0 };
    scramble(document.querySelector('.loader .js-scramble'), 1.6);
    gsap.timeline({ onComplete: intro })
      .to(o, { v: 100, duration: reduce ? .2 : 2.2, ease: 'power3.inOut', onUpdate: () => n.textContent = Math.round(o.v) })
      .to('.loader__bar i', { width: '100%', duration: reduce ? .2 : 2.2, ease: 'power3.inOut' }, 0)
      .to('.loader__count', { yPercent: -30, opacity: 0, duration: .6, ease: 'expo.in' })
      .to('.loader', { clipPath: 'polygon(0 0,100% 0,100% 0,0 0)', duration: 1, ease: 'expo.inOut' }, '-=.15')
      .set('.loader', { display: 'none' });
  }
  function intro() {
    document.body.classList.remove('is-loading');
    lenis && lenis.start();
    gsap.timeline()
      .from('.hero__name--back .char', { yPercent: 115, duration: 1.3, stagger: .06, ease: 'expo.out' })
      .from('.hero__glow', { scale: 0, opacity: 0, duration: 1.6, ease: 'expo.out' }, .1)
      .from('.hero__figure', { yPercent: 40, opacity: 0, filter: 'blur(20px)', duration: 1.6, ease: 'expo.out', clearProps: 'filter' }, .25)
      .from('.hero__name--front .char', { yPercent: -115, opacity: 0, duration: 1.2, stagger: .05, ease: 'expo.out' }, .55)
      .from('.hud, .nav', { opacity: 0, y: 16, duration: 1, stagger: .05, ease: 'power3.out' }, .8);
    ScrollTrigger.refresh();
  }

  /* ---------- Scroll ---------- */
  function scrollAnims() {
    gsap.to('.nav__progress i', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: true } });

    // Túnel 3D: avanza con todo el scroll de la página
    ScrollTrigger.create({ start: 0, end: 'max', onUpdate: s => K3.tunnel && K3.tunnel.setProgress(s.progress, s.getVelocity() / 3000) });
    gsap.to('#bg3d', { opacity: .45, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });

    // Portada
    gsap.timeline({ scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } })
      .to('.hero__name--back', { scale: 1.35, yPercent: -20, opacity: .2, ease: 'none' }, 0)
      .to('.hero__name--front', { letterSpacing: '.18em', opacity: 0, ease: 'none' }, 0)
      .to('.hero__figure', { yPercent: 18, scale: 1.12, ease: 'none' }, 0)
      .to('.hero__glow', { scale: 2, opacity: .2, ease: 'none' }, 0)
      .to('.hero__hud', { opacity: 0, ease: 'none' }, 0);

    // Cintas infinitas que aceleran con el scroll
    const tracks = [...document.querySelectorAll('.tape__track, .contact__track')];
    const loops = tracks.map((t, i) => i === 1
      ? gsap.fromTo(t, { xPercent: -50 }, { xPercent: 0, duration: 22, ease: 'none', repeat: -1 })
      : gsap.fromTo(t, { xPercent: 0 }, { xPercent: -50, duration: i === 2 ? 16 : 22, ease: 'none', repeat: -1 }));
    ScrollTrigger.create({
      onUpdate: s => {
        const v = Math.max(1, Math.abs(s.getVelocity() / 250));
        loops.forEach(l => { gsap.to(l, { timeScale: v, duration: .2, overwrite: true }); gsap.to(l, { timeScale: 1, duration: 1, delay: .2 }); });
      }
    });

    // Textos que se encienden
    document.querySelectorAll('.split-words').forEach(el => gsap.to(el.querySelectorAll('.word'), {
      opacity: 1, stagger: .1, ease: 'none', scrollTrigger: { trigger: el, start: 'top 80%', end: 'bottom 45%', scrub: true }
    }));
    // Títulos gigantes
    document.querySelectorAll('.mega, .vespera__title').forEach(t => gsap.from(t.querySelectorAll('.char'), {
      yPercent: 120, rotate: 8, duration: 1.2, stagger: .04, ease: 'expo.out', scrollTrigger: { trigger: t, start: 'top 85%' }
    }));

    // Cifras
    document.querySelectorAll('.js-counter').forEach(el => {
      const o = { v: 0 };
      gsap.to(o, { v: +el.dataset.to, duration: 2, ease: 'power3.out', onUpdate: () => el.textContent = Math.round(o.v), scrollTrigger: { trigger: el, start: 'top 88%' } });
    });
    gsap.from('.stat', { y: 80, opacity: 0, duration: 1.2, stagger: .1, ease: 'expo.out', scrollTrigger: { trigger: '.stats', start: 'top 85%' } });
    ScrollTrigger.create({ trigger: '.langs', start: 'top 85%', onEnter: () => document.querySelector('.langs').classList.add('is-in') });
    gsap.from('.about__grid .panel', { y: 80, rotateX: 25, opacity: 0, duration: 1.2, stagger: .12, ease: 'expo.out', scrollTrigger: { trigger: '.about__grid', start: 'top 85%' } });

    // Vespera
    ScrollTrigger.create({ trigger: '.vespera', start: 'top bottom', end: 'bottom top', onUpdate: s => K3.brain && K3.brain.setProgress(s.progress) });
    document.querySelectorAll('.reveal-clip').forEach(el => {
      gsap.to(el, { clipPath: 'inset(0% 0 0 0 round 14px)', duration: 1.5, ease: 'expo.inOut', scrollTrigger: { trigger: el, start: 'top 80%' } });
      gsap.from(el.querySelector('img'), { scale: 1.35, duration: 2, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 80%' } });
    });
    gsap.from('.fact', { x: 60, opacity: 0, duration: 1, stagger: .1, ease: 'expo.out', scrollTrigger: { trigger: '.vespera__facts', start: 'top 80%' } });

    // Premios
    gsap.fromTo('.award__big', { yPercent: -30 }, { yPercent: -70, ease: 'none', scrollTrigger: { trigger: '.award--idea', start: 'top bottom', end: 'bottom top', scrub: true } });
    gsap.from('.award__cut img', { y: 200, opacity: 0, duration: 1.6, ease: 'expo.out', scrollTrigger: { trigger: '.award--idea', start: 'top 70%' } });
    document.querySelectorAll('.award__text').forEach(t => gsap.from(t.children, { y: 50, opacity: 0, duration: 1.1, stagger: .1, ease: 'expo.out', scrollTrigger: { trigger: t, start: 'top 80%' } }));
    gsap.fromTo('.cards3d', { rotateY: 35, rotateX: 10 }, { rotateY: -25, rotateX: -6, ease: 'none', scrollTrigger: { trigger: '.cards3d', start: 'top bottom', end: 'bottom top', scrub: true } });

    // Proyectos
    gsap.from('.card', { y: 120, rotateX: 18, opacity: 0, duration: 1.3, stagger: .15, ease: 'expo.out', scrollTrigger: { trigger: '.projects__grid', start: 'top 80%' } });

    // Cómo trabajo: se enciende una palabra cada vez
    const words = gsap.utils.toArray('.pw');
    ScrollTrigger.create({
      trigger: '.process', start: 'top top', end: () => '+=' + innerHeight * 2.2, pin: '.process__pin',
      onUpdate: s => {
        const idx = Math.min(words.length - 1, Math.floor(s.progress * words.length));
        words.forEach((w, i) => w.classList.toggle('is-on', i === idx));
      }
    });

    // Qué aporto
    document.querySelectorAll('.offer__list').forEach(l => gsap.from(l.children, { y: 40, opacity: 0, duration: 1, stagger: .08, ease: 'expo.out', scrollTrigger: { trigger: l, start: 'top 85%' } }));

    // Anillo 3D de fotos
    const spin = document.querySelector('.ring__spin');
    const items = gsap.utils.toArray('.ring__item');
    const layoutRing = () => {
      const w = spin.offsetWidth, n = items.length, rad = (w / 2) / Math.tan(Math.PI / n) * 1.25;
      items.forEach((it, i) => it.style.transform = `rotateY(${i * 360 / n}deg) translateZ(${rad}px)`);
    };
    layoutRing(); addEventListener('resize', layoutRing);
    gsap.timeline({ scrollTrigger: { trigger: '.life', start: 'top top', end: () => '+=' + innerHeight * 2, pin: '.life__pin', scrub: 1 } })
      .fromTo(spin, { rotateY: 0, rotateX: -8 }, { rotateY: -360, rotateX: 8, ease: 'none' }, 0)
      .fromTo('.life__title', { scale: .8, opacity: .4 }, { scale: 1.15, opacity: 1, ease: 'none' }, 0);

    // Contacto
    gsap.from('.contact__cut img', { yPercent: 40, opacity: 0, ease: 'none', scrollTrigger: { trigger: '.contact', start: 'top bottom', end: 'top 20%', scrub: true } });
    gsap.from('.contact__box > *', { y: 50, opacity: 0, duration: 1, stagger: .1, ease: 'expo.out', scrollTrigger: { trigger: '.contact__box', start: 'top 85%' } });
  }

  /* ---------- GK audio en horizontal ---------- */
  function horizontal() {
    const mm = gsap.matchMedia();
    mm.add('(min-width: 901px)', () => {
      const track = document.querySelector('.gk__track');
      const dist = () => track.scrollWidth - innerWidth;
      const tween = gsap.to(track, {
        x: () => -dist(), ease: 'none',
        scrollTrigger: {
          trigger: '.gk', start: 'top top', end: () => '+=' + dist(), pin: '.gk__pin', scrub: 1, invalidateOnRefresh: true, anticipatePin: 1,
          onUpdate: s => K3.speaker && K3.speaker.setProgress(s.progress)
        }
      });
      gsap.to('.gk__line i', { scaleX: 1, ease: 'none', scrollTrigger: { trigger: '.gk__steps', containerAnimation: tween, start: 'left 80%', end: 'right 60%', scrub: true } });
      gsap.utils.toArray('.gk__step').forEach(s => gsap.from(s, { y: 80, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: s, containerAnimation: tween, start: 'left 88%' } }));
      gsap.utils.toArray('.gk__photo img').forEach(img => gsap.to(img, { xPercent: -10, ease: 'none', scrollTrigger: { trigger: img.parentElement, containerAnimation: tween, start: 'left right', end: 'right left', scrub: true } }));
      gsap.from('.gk__intro p, .gk__intro .gk__hint', { y: 40, opacity: 0, duration: 1, stagger: .1, ease: 'expo.out', scrollTrigger: { trigger: '.gk', start: 'top 70%' } });
    });
    mm.add('(max-width: 900px)', () => {
      ScrollTrigger.create({ trigger: '.gk__speaker', start: 'top bottom', end: 'bottom top', onUpdate: s => K3.speaker && K3.speaker.setProgress(s.progress) });
      gsap.to('.gk__line i', { scaleX: 1, scaleY: 1, ease: 'none', scrollTrigger: { trigger: '.gk__steps', start: 'top 75%', end: 'bottom 60%', scrub: true } });
      gsap.utils.toArray('.gk__step').forEach(s => gsap.from(s, { y: 40, opacity: 0, duration: 1, ease: 'expo.out', scrollTrigger: { trigger: s, start: 'top 85%' } }));
    });
  }

  /* ---------- Inclinación 3D y botones magnéticos ---------- */
  function interactions() {
    if (!fine) return;
    document.querySelectorAll('[data-tilt]').forEach(c => {
      c.addEventListener('mousemove', e => {
        const b = c.getBoundingClientRect(), px = (e.clientX - b.left) / b.width, py = (e.clientY - b.top) / b.height;
        c.style.setProperty('--mx', px * 100 + '%'); c.style.setProperty('--my', py * 100 + '%');
        gsap.to(c, { rotateY: (px - .5) * 12, rotateX: (.5 - py) * 12, duration: .6, ease: 'power3.out' });
      });
      c.addEventListener('mouseleave', () => gsap.to(c, { rotateX: 0, rotateY: 0, duration: 1.2, ease: 'elastic.out(1,.5)' }));
    });
    document.querySelectorAll('.magnetic').forEach(b => {
      b.addEventListener('mousemove', e => {
        const r = b.getBoundingClientRect();
        gsap.to(b, { x: (e.clientX - r.left - r.width / 2) * .4, y: (e.clientY - r.top - r.height / 2) * .4, duration: .6, ease: 'power3.out' });
      });
      b.addEventListener('mouseleave', () => gsap.to(b, { x: 0, y: 0, duration: 1, ease: 'elastic.out(1,.4)' }));
    });
  }

  horizontal();
  scrollAnims();
  interactions();
  loader();
  addEventListener('load', () => ScrollTrigger.refresh());
})();
