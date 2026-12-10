// Page behaviour: fit the name to the width, assemble the first screen, run the pinned chapters
// (each one re-forms the universe), slot section parts in as they arrive, the project index, the
// logbook filter and the Ansan clock. three.js loads lazily with the universe.

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;

function fit(el: HTMLElement) {
  const box = el.parentElement as HTMLElement;
  const cs = getComputedStyle(box);
  const avail = box.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  let size = 100;
  for (let k = 0; k < 3; k++) {
    el.style.fontSize = `${size}px`;
    const w = el.getBoundingClientRect().width;
    if (!w) return;
    size = (size * avail) / w;
  }
  el.style.fontSize = `${Math.floor(size * 100) / 100}px`;
}

function fitAll() {
  document.querySelectorAll<HTMLElement>('[data-fit]').forEach((el) => {
    el.style.fontSize = '';
    fit(el);
    const host = el.parentElement as HTMLElement;
    host.style.fontSize = el.style.fontSize;
    el.style.fontSize = '';
  });
}

function assemble(word: HTMLElement, delay = 0) {
  word.style.setProperty('--d', `${delay}ms`);
  word.classList.remove('wait');
  word.classList.add('go');
  const n = word.querySelectorAll('.L').length;
  setTimeout(() => word.classList.replace('go', 'done'), delay + 1300 + n * 48);
}

type Listener = (i: number) => void;

function chapters() {
  const hero = document.querySelector<HTMLElement>('.hero');
  const listeners: Listener[] = [];
  if (!hero) return (fn: Listener) => void fn;
  const caps = [...hero.querySelectorAll<HTMLElement>('.cap > *')];
  const n = caps.length;
  let cur = 0;
  const set = (i: number) => {
    if (i === cur) return;
    caps.forEach((c, k) => c.classList.toggle('is-on', k === i));
    hero.dataset.ch = String(i);
    cur = i;
    listeners.forEach((fn) => fn(i));
  };
  // commit a chapter once the scroll has rested in it for a moment, so a fast scroll does not
  // start a chain of half-finished transitions
  let pending = -1, timer = 0;
  const tick = () => {
    const r = hero.getBoundingClientRect();
    const total = hero.offsetHeight - innerHeight;
    const p = Math.min(0.9999, Math.max(0, -r.top / Math.max(1, total)));
    const want = Math.min(n - 1, Math.floor(p * n));
    if (want === cur) { pending = -1; clearTimeout(timer); return; }
    if (want === pending) return;
    pending = want;
    clearTimeout(timer);
    timer = window.setTimeout(() => { pending = -1; set(want); }, 180);
  };
  let queued = false;
  addEventListener('scroll', () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; tick(); });
  }, { passive: true });
  tick();
  return (fn: Listener) => { listeners.push(fn); fn(cur); };
}

function parts() {
  const els = [...document.querySelectorAll<HTMLElement>('[data-part]')];
  if (reduce || !('IntersectionObserver' in window)) return;
  els.forEach((el) => el.classList.add('wait'));
  const io = new IntersectionObserver((list) => {
    const arriving = list.filter((e) => e.isIntersecting).map((e) => e.target as HTMLElement);
    arriving.sort((a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top);
    arriving.forEach((el, k) => {
      el.style.setProperty('--delay', `${k * 75}ms`);
      el.classList.remove('wait');
      io.unobserve(el);
      setTimeout(() => el.style.removeProperty('--delay'), 1200 + k * 75);
    });
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
  els.forEach((el) => io.observe(el));
  setTimeout(() => {
    els.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) el.classList.remove('wait');
    });
  }, 4000);
}

function projectIndex() {
  const data = JSON.parse(document.getElementById('projects-data')?.textContent || '[]') as { summary: string; url?: string }[];
  const names = [...document.querySelectorAll<HTMLAnchorElement>('.pname')];
  const imgs = [...document.querySelectorAll<HTMLImageElement>('.pframe img')];
  const desc = document.querySelector<HTMLElement>('.pdesc');
  const link = document.querySelector<HTMLAnchorElement>('.plink');
  const note = document.querySelector<HTMLElement>('.pnote');
  const show = (i: number) => {
    names.forEach((a, k) => a.classList.toggle('is-active', k === i));
    imgs.forEach((im, k) => im.classList.toggle('is-on', k === i));
    if (desc) desc.textContent = data[i]?.summary ?? '';
    if (link) { link.hidden = !data[i]?.url; if (data[i]?.url) link.href = data[i].url!; }
    if (note) note.hidden = !!data[i]?.url;
  };
  names.forEach((a, i) => {
    a.addEventListener('pointerenter', () => show(i));
    a.addEventListener('focus', () => show(i));
    if (a.getAttribute('aria-disabled')) a.addEventListener('click', (e) => { e.preventDefault(); show(i); });
  });
}

function logFilter() {
  const buttons = [...document.querySelectorAll<HTMLButtonElement>('.filters .chip')];
  const items = [...document.querySelectorAll<HTMLElement>('.entries li')];
  buttons.forEach((b) => b.addEventListener('click', () => {
    const k = b.dataset.k;
    buttons.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    let n = 0;
    items.forEach((li) => {
      const on = k === 'all' || li.dataset.kind === k;
      li.hidden = !on;
      if (on && !reduce) {
        li.animate([{ opacity: 0, transform: 'translateX(-40px)' }, { opacity: 1, transform: 'none' }],
          { duration: 600, delay: n++ * 60, easing: 'cubic-bezier(0.2, 1.3, 0.35, 1)', fill: 'backwards' });
      }
    });
  }));
}

function clocks() {
  const els = [...document.querySelectorAll<HTMLElement>('.clock')];
  if (!els.length) return;
  const fmt = new Intl.DateTimeFormat('en-GB', { timeZone: els[0].dataset.tz, hour: '2-digit', minute: '2-digit' });
  const tick = () => { const s = fmt.format(new Date()); els.forEach((el) => (el.textContent = s)); };
  tick();
  setInterval(tick, 15000);
}

function universe(onChapter: (fn: Listener) => void) {
  const host = document.querySelector<HTMLElement>('[data-cosmos]');
  const hero = document.querySelector<HTMLElement>('.hero');
  if (!host || !hero) return;
  const formations = JSON.parse(hero.dataset.formations || '[]') as string[];
  const hudF = hero.querySelector<HTMLElement>('.hud-f');
  const hudN = hero.querySelector<HTMLElement>('.hud-n');
  const hudFps = hero.querySelector<HTMLElement>('.hud-fps');
  const start = async () => {
    const { mountCosmos } = await import('./cosmos');
    const u = mountCosmos(host, {
      onStats: (fps, n) => {
        if (hudFps) hudFps.textContent = String(fps);
        if (hudN) hudN.textContent = n.toLocaleString('en-US');
      },
    });
    if (!u) return;
    onChapter((i) => {
      u.setChapter(i);
      if (hudF && formations[i] && hudF.textContent !== formations[i]) {
        hudF.textContent = formations[i];
        if (!reduce) hudF.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 500, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
      }
    });
  };
  start();
}

export function initPage() {
  const heroWord = document.querySelector<HTMLElement>('.name .word');
  const footWord = document.querySelector<HTMLElement>('[data-assemble]');
  if (!reduce) {
    heroWord?.classList.add('wait');
    footWord?.classList.add('wait');
  }
  const ready = () => {
    fitAll();
    if (!reduce && heroWord) assemble(heroWord, 380);
    setTimeout(() => document.documentElement.classList.remove('intro'), 3000);
  };
  Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 900))]).then(ready);
  document.fonts.ready.then(() => requestAnimationFrame(fitAll));
  let rt = 0;
  addEventListener('resize', () => { clearTimeout(rt); rt = window.setTimeout(fitAll, 120); });

  if (footWord && !reduce) {
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { assemble(footWord, 100); io.disconnect(); }
    }, { threshold: 0.4 });
    io.observe(footWord);
  }

  const onChapter = chapters();
  parts();
  projectIndex();
  logFilter();
  clocks();
  universe(onChapter);
}
