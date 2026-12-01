const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const behavior = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');

const header = $('.top');
const banner = $('.banner');
const panel = $('#painting-info');
const layers = $$('.layer');
let index = 0;
let open = false;
let anchorY = null;
let anchorTimer;

const size = () => {
  let height = '18px';
  let width = '100%';
  if (open) {
    const ratio = Number(layers[index].dataset.ar);
    const maxHeight = Math.max(240, Math.min(innerHeight - 150, 820));
    const w = Math.min(header.clientWidth, maxHeight * ratio);
    height = `${Math.round(w / ratio)}px`;
    width = `${Math.round(w)}px`;
  }
  header.style.setProperty('--ban-h', height);
  header.style.setProperty('--ban-w', width);
};

const anchor = delay => {
  clearTimeout(anchorTimer);
  anchorY = null;
  anchorTimer = setTimeout(() => { anchorY = scrollY; }, delay);
};

const loadSmall = () => layers.forEach(l => {
  if (l.dataset.small && !l.getAttribute('src')?.includes('-s.')) l.src = l.dataset.small;
});
addEventListener('load', () => (window.requestIdleCallback || setTimeout)(loadSmall));

const upgrade = (layer, delay) => {
  const url = innerWidth <= 760 ? layer.dataset.mid : layer.dataset.full;
  if (layer.getAttribute('src') === url) return;
  setTimeout(() => { layer.src = url; }, delay);
};

const show = i => {
  const count = layers.length;
  index = (i + count) % count;
  layers.forEach((layer, j) => {
    const active = j === index;
    const near = [0, 1, count - 1].includes((j - index + count) % count);
    if (!layer.getAttribute('src')) layer.src = layer.dataset.small;
    layer.classList.toggle('on', active);
    layer.alt = active ? layer.dataset.caption : '';
    if (open && near) upgrade(layer, active ? 0 : 1200);
  });
  $('#caption').textContent = layers[index].dataset.caption;
  $('#counter').textContent = `${index + 1}/${count}`;
  document.body.dataset.art = index;
  size();
};

const step = direction => {
  if (open) anchor(900);
  show(index + direction);
};

const setOpen = value => {
  open = value;
  banner.setAttribute('aria-expanded', open);
  banner.setAttribute('aria-label', open ? 'Close the painting' : 'Open the painting to see it whole');
  panel.classList.toggle('open', open);
  if (open) show(index);
  if (open) {
    scrollTo({ top: 0, behavior: behavior() });
    anchor(1200);
  } else {
    clearTimeout(anchorTimer);
    anchorY = null;
  }
  size();
};

banner.addEventListener('click', () => {
  if (!dragged) setOpen(!open);
});
$('.close').addEventListener('click', () => setOpen(false));
$('.arrow.prev').addEventListener('click', () => step(-1));
$('.arrow.next').addEventListener('click', () => step(1));

addEventListener('scroll', () => {
  if (open && anchorY !== null && Math.abs(scrollY - anchorY) > 160) setOpen(false);
}, { passive: true });

let resizeTimer;
addEventListener('resize', () => {
  clearTimeout(resizeTimer);
  resizeTimer = setTimeout(() => {
    size();
    if (current) showTopic(current);
  }, 120);
});

let dragStart = null;
let dragged = false;
banner.addEventListener('pointerdown', e => {
  dragStart = open ? { x: e.clientX, y: e.clientY } : null;
});
banner.addEventListener('pointerup', e => {
  if (!dragStart) return;
  const dx = e.clientX - dragStart.x;
  const dy = e.clientY - dragStart.y;
  dragStart = null;
  if (Math.hypot(dx, dy) > 5) {
    dragged = true;
    setTimeout(() => { dragged = false; });
  }
  if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
});
banner.addEventListener('dragstart', e => e.preventDefault());
banner.addEventListener('pointercancel', () => { dragStart = null; });

let lastWheel = 0;
banner.addEventListener('wheel', e => {
  if (!open || Math.abs(e.deltaX) <= Math.abs(e.deltaY) || Math.abs(e.deltaX) < 4) return;
  e.preventDefault();
  const now = Date.now();
  if (now - lastWheel > 120) step(e.deltaX > 0 ? 1 : -1);
  lastWheel = now;
}, { passive: false });

const examples = $('#examples');
const chips = $$('.chip');
let current = null;

const showTopic = topic => {
  const topics = $$('.topic');
  topics.forEach(t => {
    t.hidden = false;
    t.style.minHeight = '';
  });
  const height = Math.max(...topics.map(t => t.offsetHeight));
  topics.forEach(t => {
    t.style.minHeight = `${height}px`;
    t.hidden = t.id !== `topic-${topic}`;
  });
};

const followBottom = () => {
  const end = performance.now() + 700;
  const tick = () => {
    scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
    if (performance.now() < end) requestAnimationFrame(tick);
  };
  tick();
};

const select = topic => {
  const atBottom = scrollY + innerHeight >= document.documentElement.scrollHeight - 60;
  const opening = Boolean(topic) && !examples.classList.contains('open');
  current = topic;
  chips.forEach(chip => {
    const active = chip.dataset.topic === topic;
    chip.classList.toggle('on', active);
    chip.setAttribute('aria-expanded', active);
  });
  if (topic) {
    showTopic(topic);
    $('.car', $(`#topic-${topic}`)).scrollLeft = 0;
  }
  examples.classList.toggle('open', Boolean(topic));
  if (opening && atBottom) followBottom();
};

chips.forEach(chip => chip.addEventListener('click', () => {
  select(chip.dataset.topic === current ? null : chip.dataset.topic);
}));

const setupCarousel = topic => {
  const car = $('.car', topic);
  let grab = null;
  let samples = [];
  let inertia = null;

  const coast = velocity => {
    let previous = performance.now();
    const tick = now => {
      const dt = now - previous;
      previous = now;
      car.scrollLeft += velocity * dt;
      velocity *= Math.exp(-dt / 250);
      inertia = Math.abs(velocity) > 0.02 ? requestAnimationFrame(tick) : null;
    };
    inertia = requestAnimationFrame(tick);
  };

  car.addEventListener('pointerdown', e => {
    cancelAnimationFrame(inertia);
    if (e.pointerType !== 'mouse' || e.button !== 0) return;
    grab = { x: e.clientX, left: car.scrollLeft };
    samples = [];
  });
  car.addEventListener('pointermove', e => {
    if (!grab) return;
    car.classList.add('dragging');
    car.setPointerCapture(e.pointerId);
    car.scrollLeft = grab.left - (e.clientX - grab.x);
    samples = [...samples.filter(s => e.timeStamp - s.time < 100), { x: e.clientX, time: e.timeStamp }];
  });
  car.addEventListener('pointerup', e => {
    const first = samples[0];
    const last = samples.at(-1);
    if (grab && last && last !== first && e.timeStamp - last.time < 80 && behavior() === 'smooth') {
      coast(-(last.x - first.x) / (last.time - first.time));
    }
    grab = null;
    car.classList.remove('dragging');
  });
  car.addEventListener('pointercancel', () => {
    grab = null;
    car.classList.remove('dragging');
  });
  car.addEventListener('dragstart', e => e.preventDefault());

  $$('.prev, .next', topic).forEach(button => button.addEventListener('click', () => {
    const direction = button.classList.contains('next') ? 1 : -1;
    car.scrollBy({ left: direction * Math.min(car.clientWidth, 872) * 0.8, behavior: behavior() });
  }));
};

$$('.topic').forEach(setupCarousel);

$('#year').textContent = new Date().getFullYear();
