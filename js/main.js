(() => {
  const { animate, stagger, svg } = window.anime || {};
  const root = document.documentElement;
  const $ = (s, el = document) => el.querySelector(s), $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const clean = root.dataset.view === 'clean'; // the clean view keeps the words and drops the show
  const moving = () => !!animate && !calm.matches && !clean;
  const fine = matchMedia('(hover: hover) and (pointer: fine)').matches && !clean;
  const seen = (els, fn, threshold = .15) => {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); fn(e.target); } }), { threshold });
    els.forEach((el) => io.observe(el));
  };

  /* Theme: the new colours spread out from the button */
  const dark = matchMedia('(prefers-color-scheme: dark)');
  const paint = (t) => root.setAttribute('data-theme', t);
  dark.addEventListener('change', (e) => { if (!localStorage.getItem('themeChoice')) paint(e.matches ? 'dark' : 'light'); });
  $('#themeToggle').addEventListener('click', (e) => {
    const next = root.dataset.theme === 'dark' ? 'light' : 'dark';
    localStorage.setItem('themeChoice', next);
    if (!document.startViewTransition || calm.matches) return paint(next);
    const b = e.currentTarget.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    root.classList.add('repaint');
    const change = document.startViewTransition(() => paint(next));
    change.finished.finally(() => root.classList.remove('repaint'));
    change.ready.then(() => root.animate(
      { clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
      { duration: 650, easing: 'cubic-bezier(.6,0,.2,1)', pseudoElement: '::view-transition-new(root)' }));
  });

  /* Navigation */
  const nav = $('.nav'), bar = $('.progress'), toggle = $('.nav-toggle');
  const links = $$('.nav-link'), sections = $$('section[id]');
  const menu = (open) => { document.body.classList.toggle('menu-open', open); toggle.setAttribute('aria-expanded', open); };
  toggle.addEventListener('click', () => menu(!document.body.classList.contains('menu-open')));
  $$('.mobile-link').forEach((a) => a.addEventListener('click', () => menu(false)));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') menu(false); });
  let lastY = scrollY;
  const onScroll = () => {
    const y = scrollY;
    nav.classList.toggle('scrolled', y > 100);
    nav.classList.toggle('hidden', !clean && y > lastY && y > 500);
    lastY = y;
    bar.style.transform = `scaleX(${y / Math.max(root.scrollHeight - innerHeight, 1)})`;
    const now = sections.filter((s) => s.getBoundingClientRect().top < innerHeight * .4).pop();
    links.forEach((l) => l.classList.toggle('active', l.hash === `#${now?.id || 'home'}`));
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Full or clean: the other view opens at the section being read */
  const view = $('#viewToggle');
  view.textContent = clean ? 'Full view' : 'Clean view';
  view.addEventListener('click', (e) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    const here = $('.nav-link.active')?.hash || '';
    location.replace(`?view=${clean ? 'full' : 'clean'}${here === '#home' ? '' : here}`);
  });
  view.href = `?view=${clean ? 'full' : 'clean'}`;

  /* Text: titles arrive letter by letter, screen readers get the whole title */
  const split = (el) => {
    const label = el.innerText.replace(/\s+/g, ' ').trim(), chars = [];
    const walk = (node) => [...node.childNodes].forEach((n) => {
      if (n.nodeType === 1) return walk(n);
      const frag = document.createDocumentFragment();
      n.textContent.split(/(\s+)/).forEach((word) => {
        if (!word.trim()) return frag.append(word ? ' ' : '');
        const w = Object.assign(document.createElement('span'), { className: 'word' });
        [...word].forEach((c) => { const s = Object.assign(document.createElement('span'), { className: 'char', textContent: c }); w.append(s); chars.push(s); });
        frag.append(w);
      });
      n.replaceWith(frag);
    });
    walk(el);
    const inner = Object.assign(document.createElement('span'), { ariaHidden: 'true' });
    inner.append(...el.childNodes);
    el.append(inner, Object.assign(document.createElement('span'), { className: 'sr-only', textContent: label }));
    return chars;
  };
  const rise = (chars, delay = 0) => animate(chars, {
    y: ['110%', '0%'], rotate: [8, 0], opacity: [0, 1], duration: 900, delay: stagger(24, { start: delay }), ease: 'out(4)',
  });

  if (moving()) {
    const heading = split($('.hero-name'));
    animate(heading, { opacity: 0, duration: 0 });
    rise(heading, 250);
    animate('.hero-text > :not(.hero-name)', { opacity: [0, 1], y: [18, 0], duration: 800, delay: stagger(90, { start: 500 }), ease: 'out(3)' });
    $$('.section-title, .contact-title').forEach((el) => {
      const chars = split(el);
      chars.forEach((c) => { c.style.opacity = 0; });
      seen([el], () => rise(chars), .3);
    });
    const blocks = $$('.reveal').filter((el) => el.getBoundingClientRect().top > innerHeight);
    blocks.forEach((el) => { el.style.opacity = 0; });
    seen(blocks, (el) => animate(el, { opacity: [0, 1], y: [36, 0], duration: 900, ease: 'out(4)', onComplete: () => { el.style.transform = ''; } }), .08);
    seen($$('[data-count]'), (el) => {
      const end = +el.dataset.count, o = { v: 0 }, tail = el.dataset.tail || '';
      animate(o, { v: end, duration: 1800, delay: 600, ease: 'out(4)', onUpdate: () => { el.textContent = Math.round(o.v).toLocaleString('en') + tail; } });
    });
    seen($$('.art'), (el) => {
      animate(svg.createDrawable($$('.ln', el)), { draw: ['0 0', '0 1'], duration: 1500, delay: stagger(70), ease: 'inOut(3)' });
      const dots = $$('.dot', el);
      if (dots.length) animate(dots, { scale: [0, 1], duration: 700, delay: stagger(60, { start: 500 }), ease: 'outBack(2)' });
    }, .3);
  }

  /* The name is set in a variable font: letters widen as the pointer nears */
  const letters = $$('.hero-name .char');
  if (fine && letters.length) {
    const w = letters.map(() => 0);
    let px = -9999, py = -9999, busy = false;
    const stretch = () => {
      const rects = letters.map((l) => l.getBoundingClientRect());
      let rest = true;
      letters.forEach((l, i) => {
        const r = rects[i], d = Math.hypot(px - r.left - r.width / 2, (py - r.top - r.height / 2) * 1.3);
        const goal = Math.max(0, 1 - d / 230);
        w[i] += (goal - w[i]) * .14;
        if (Math.abs(goal - w[i]) > .004) rest = false;
        l.style.fontVariationSettings = `"wdth" ${(100 + w[i] * 50).toFixed(1)}, "wght" ${(850 - w[i] * 250).toFixed(0)}`;
      });
      busy = !rest;
      if (busy) requestAnimationFrame(stretch);
    };
    addEventListener('pointermove', (e) => {
      px = e.clientX; py = e.clientY;
      if (!busy && scrollY < innerHeight) { busy = true; requestAnimationFrame(stretch); }
    }, { passive: true });
  }

  /* The projects sit on a cylinder, and scrolling turns it */
  const work = $('#work'), grid = $('.projects-grid'), cards = $$('.project-card'), count = $('#cardNow');
  const drum = matchMedia(clean ? 'not all' : '(min-width: 900px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)');
  const STEP = 27, spot = { v: 0 };
  let spinning = false;
  const goal = () => {
    const r = work.getBoundingClientRect();
    return Math.min(Math.max(-r.top / (r.height - innerHeight), 0), 1) * (cards.length - 1);
  };
  const turn = () => {
    const g = goal(), gap = g - spot.v;
    spot.v += gap * .1;
    const radius = cards[0].offsetWidth / 2 / Math.tan(STEP * Math.PI / 360) + 26;
    cards.forEach((c, i) => {
      const off = i - spot.v, a = off * STEP, far = Math.abs(a) > 88;
      c.style.opacity = far ? 0 : '';
      c.style.pointerEvents = far ? 'none' : '';
      if (far) return;
      // the drum leans with speed, and the front card steps out of it
      const front = Math.max(0, 1 - Math.abs(off));
      c.style.transform = `translateZ(${-radius}px) rotateZ(${gap * -1.6}deg) rotateY(${a}deg) translateZ(${radius + front * 70}px)`;
      c.style.zIndex = 100 - Math.round(Math.abs(off) * 10);
      c.style.setProperty('--pop', front.toFixed(3));
    });
    count.textContent = Math.round(spot.v) + 1;
    spinning = Math.abs(gap) > .002;
    if (spinning && drum.matches) requestAnimationFrame(turn);
  };
  const spin = () => { if (drum.matches && !spinning) { spinning = true; requestAnimationFrame(turn); } };
  const setDrum = () => {
    root.classList.toggle('drum', drum.matches);
    cards.forEach((c) => { c.style.cssText = ''; });
    if (drum.matches) { spot.v = goal(); spin(); }
  };
  drum.addEventListener('change', setDrum);
  addEventListener('resize', spin);
  addEventListener('scroll', spin, { passive: true });
  setDrum();
  const bring = (i) => {
    const r = work.getBoundingClientRect();
    scrollTo({ top: scrollY + r.top + (r.height - innerHeight) * i / (cards.length - 1) });
  };
  cards.forEach((c, i) => {
    c.addEventListener('focusin', () => { if (drum.matches && c.querySelector(':focus-visible')) bring(i); });
    c.addEventListener('click', (e) => { if (drum.matches && Math.round(spot.v) !== i) { e.preventDefault(); bring(i); } });
  });

  /* Sections flood the page with their own colour */
  const flood = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) root.dataset.ground = e.target.dataset.ground || 'open';
  }), { rootMargin: '-50% 0px -50% 0px' });
  if (!clean) sections.forEach((s) => flood.observe(s));

  /* Buttons are slightly magnetic */
  if (fine && moving()) $$('.btn').forEach((b) => {
    b.addEventListener('pointermove', (e) => {
      const r = b.getBoundingClientRect();
      b.style.translate = `${(e.clientX - r.left - r.width / 2) * .22}px ${(e.clientY - r.top - r.height / 2) * .3}px`;
    });
    b.addEventListener('pointerleave', () => {
      const [x = 0, y = 0] = b.style.translate.split(' ').map(parseFloat), o = { k: 1 };
      animate(o, { k: 0, duration: 800, ease: 'outElastic(1, .4)', onUpdate: () => { b.style.translate = `${x * o.k}px ${y * o.k}px`; } });
    });
  });

  /* How it works: live numbers from the particle field */
  const hood = $('#hood'), hoodBtn = $('#hoodBtn');
  hoodBtn.addEventListener('click', () => hood.showModal());
  $('#hoodClose').addEventListener('click', () => hood.close());
  hood.addEventListener('click', (e) => { if (e.target === hood) hood.close(); });
  setInterval(() => {
    if (!hood.open) return;
    const f = window.field, on = root.classList.contains('has-field');
    $('#hPoints').textContent = on ? f.points.toLocaleString('en') : 'off';
    $('#hFps').textContent = on ? f.fps : 'off';
    $('#hShape').textContent = on ? f.shape : 'photo';
  }, 250);

  /* Cursor: the dot snaps to the pointer, the ring eases after it */
  const dot = $('.cursor-dot'), ring = $('.cursor-outline');
  let mx = 0, my = 0, rx = 0, ry = 0, prev = 0, started = false;
  const follow = (now) => {
    const dt = prev ? Math.min(now - prev, 64) : 16; prev = now;
    const k = calm.matches ? 1 : 1 - Math.exp(-dt / 55);
    rx += (mx - rx) * k; ry += (my - ry) * k;
    dot.style.transform = `translate3d(${mx}px,${my}px,0) translate(-50%,-50%)`;
    ring.style.transform = `translate3d(${rx}px,${ry}px,0) translate(-50%,-50%)`;
    requestAnimationFrame(follow);
  };
  addEventListener('mousemove', (e) => {
    mx = e.clientX; my = e.clientY;
    if (!started) { started = true; rx = mx; ry = my; dot.classList.add('ready'); ring.classList.add('ready'); requestAnimationFrame(follow); }
    ring.classList.toggle('hover', !!e.target.closest?.('a, button, .project-card'));
  });

  /* Touch: taps ripple, drags leave a trail */
  const fx = (cls, x, y) => {
    const el = Object.assign(document.createElement('div'), { className: `touch-fx ${cls}` });
    el.style.setProperty('--x', `${x}px`); el.style.setProperty('--y', `${y}px`);
    el.addEventListener('animationend', () => el.remove(), { once: true });
    document.body.append(el);
  };
  let tx = 0, ty = 0;
  addEventListener('touchstart', (e) => {
    if (calm.matches) return;
    const t = e.touches[e.touches.length - 1]; tx = t.clientX; ty = t.clientY;
    fx('touch-ripple', tx, ty); fx('touch-ripple echo', tx, ty); fx('touch-tap', tx, ty);
  }, { passive: true });
  addEventListener('touchmove', (e) => {
    const t = e.touches[0];
    if (calm.matches || Math.hypot(t.clientX - tx, t.clientY - ty) < 16) return;
    tx = t.clientX; ty = t.clientY; fx('touch-trail', tx, ty);
  }, { passive: true });
})();
