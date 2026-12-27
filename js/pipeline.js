/* The pipeline simulator: a small model of how IPTCVD moves a feature. */
(() => {
  const root = document.getElementById('sim');
  if (!root || !window.anime || document.documentElement.dataset.view === 'clean') return;
  const { animate, stagger } = anime;
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const phases = [...root.querySelectorAll('.phase')];
  const packet = root.querySelector('.packet'), board = root;
  const log = document.getElementById('simLog'), status = document.getElementById('simStatus');
  const runBtn = document.getElementById('simRun'), skipBtn = document.getElementById('simSkip');
  let run = 0; // a newer run cancels the older one

  const wait = (ms) => new Promise((r) => setTimeout(r, calm.matches ? Math.min(ms, 60) : ms));
  const spot = (i) => {
    const b = board.getBoundingClientRect(), g = phases[i].querySelector('.gate').getBoundingClientRect();
    return { x: g.left - b.left + g.width / 2, y: g.top - b.top + g.height / 2 };
  };
  const move = (i, ms, ease = 'inOut(3)') => {
    const { x, y } = spot(i);
    return animate(packet, { x, y, duration: calm.matches ? 1 : ms, ease });
  };
  const say = (text, kind = '') => {
    const li = document.createElement('li');
    li.className = kind;
    const [who, ...rest] = text.split(/\s{2,}/);
    li.append(Object.assign(document.createElement('b'), { textContent: who }), rest.join(' '));
    log.append(li);
    while (log.children.length > 9) log.firstChild.remove();
    if (!calm.matches) animate(li, { opacity: [0, 1], x: [-10, 0], duration: 300, ease: 'out(3)' });
  };
  const reset = () => {
    phases.forEach((p) => p.classList.remove('active', 'done', 'blocked'));
    log.replaceChildren(); status.textContent = '';
    packet.classList.remove('hit');
  };
  const work = (p) => !calm.matches && animate(p.querySelectorAll('.agent'), {
    scale: [1, 1.06, 1], duration: 520, delay: stagger(70), ease: 'inOut(2)',
  });

  const STORY = [
    ['idea      product-analyst writes problem.md', 'gate  problem stated'],
    ['plan      red-team-critic files 3 findings', 'gate  every finding answered'],
    ['test      test-designer writes failing tests', 'gate  red run recorded, exit 1'],
    ['create    engineers build until the same tests pass', 'gate  same run, exit 0'],
    ['verify    5 auditors read the diff in parallel', 'gate  reports on file'],
    ['document  docs updated, code graph rebuilt', 'shipped    the next plan starts smarter'],
  ];

  async function feature() {
    const me = ++run; reset();
    for (let i = 0; i < 6; i++) {
      await move(i, i ? 620 : 1);
      if (me !== run) return;
      phases[i].classList.add('active'); work(phases[i]); say(STORY[i][0]);
      await wait(760);
      if (me !== run) return;
      phases[i].classList.replace('active', 'done'); say(STORY[i][1], 'ok');
      await wait(200);
      if (me !== run) return;
    }
    status.textContent = 'Shipped. Six gates, six pieces of evidence.';
  }

  async function skip() {
    const me = ++run; reset();
    phases[0].classList.add('done'); phases[1].classList.add('done');
    await move(1, 1); say('agent     "This change is tiny, I will just write it."');
    await wait(700); if (me !== run) return;
    say('agent     edit src/checkout.ts');
    await move(3, 420, 'in(3)'); if (me !== run) return;
    phases[3].classList.add('blocked'); packet.classList.add('hit');
    say('BLOCKED   no failing test on record', 'bad');
    if (!calm.matches) animate(phases[3], { x: [0, -9, 8, -6, 4, 0], duration: 460, ease: 'out(2)' });
    await wait(650); if (me !== run) return;
    say('agent     sed -i "s/old/new/" src/checkout.ts');
    await wait(560); if (me !== run) return;
    say('BLOCKED   same file, same answer', 'bad');
    await move(2, 700, 'outElastic(1, .6)'); if (me !== run) return;
    packet.classList.remove('hit'); phases[2].classList.add('active'); work(phases[2]);
    say('test      back to the test phase', 'ok');
    status.textContent = 'The agent had no way through, so it went back and wrote the test.';
  }

  runBtn.addEventListener('click', feature);
  skipBtn.addEventListener('click', skip);
  addEventListener('resize', () => { run++; reset(); move(0, 1); });
  root.classList.add('ready');
  new IntersectionObserver(([e], io) => { if (e.isIntersecting) { io.disconnect(); feature(); } }, { threshold: .35 }).observe(board);
})();
