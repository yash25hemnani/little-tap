// The app's three starter feelings; each step is [ms, strength], strength 0 is a pause
const FEELINGS = {
  miss: {
    title: 'Miss you', icon: 'favorite',
    steps: [[80, 180], [100, 0], [140, 255], [300, 0], [80, 150], [100, 0], [140, 220]],
  },
  thinking: {
    title: 'Thinking of you', icon: 'local_florist',
    steps: [[250, 80], [150, 0], [250, 120], [150, 0], [350, 160]],
  },
  here: {
    title: 'Here for you', icon: 'wb_sunny',
    steps: [[150, 90], [150, 140], [150, 190], [400, 240], [200, 0], [300, 150]],
  },
};

const $ = (sel, root = document) => root.querySelector(sel);
const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const total = (steps) => steps.reduce((sum, [ms]) => sum + ms, 0);

// Browsers can't set strength, so back-to-back buzzes join into one
function buzzDevice(steps) {
  if (!navigator.vibrate) return;
  const pattern = [];
  steps.forEach(([ms, amp], i) => {
    const joins = i > 0 && (steps[i - 1][1] > 0) === (amp > 0);
    if (joins) pattern[pattern.length - 1] += ms;
    else pattern.push(ms);
  });
  navigator.vibrate(pattern);
}

// Shakes an element along the pattern: the stronger the step, the wider the shake
function shake(el, steps, width = 5) {
  if (calm.matches) return;
  const length = total(steps);
  const frames = [{ translate: '0', offset: 0 }];
  let at = 0;
  let side = 1;
  for (const [ms, amp] of steps) {
    for (let t = 0; t < ms; t += 25) {
      frames.push({ translate: `${((side * amp) / 255) * width}px`, offset: (at + t) / length });
      side = -side;
    }
    at += ms;
  }
  frames.push({ translate: '0', offset: 1 });
  el.animate(frames, length);
}

// Hero: pick a feeling, tap the heart, the other phone feels it
const hero = $('.hero');
const tap = $('#tap');
const sending = $('.sending');
const received = $('.received');
let current = 'miss';
let busy = false;

function setIcon(root, icon) {
  $('use', root).setAttribute('href', `#${icon}`);
}

function pick(key) {
  const feeling = FEELINGS[key];
  current = key;
  hero.dataset.feeling = key;
  tap.setAttribute('aria-label', `Send a tap: ${feeling.title}`);
  [tap, sending, received].forEach((el) => setIcon(el, feeling.icon));
  [$('.yours .home .feeling-name'), $('.feeling-name', sending), $('.feeling-name', received)]
    .forEach((el) => { el.textContent = feeling.title; });
  hero.querySelectorAll('[data-pick]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.pick === key));
}

// The icon arcs over the headline to the other phone
async function fly(icon) {
  if (calm.matches) return wait(500);
  const from = $('.heart', sending).getBoundingClientRect();
  const to = $('#their-phone').getBoundingClientRect();
  const x1 = from.left + from.width / 2 - 24;
  const y1 = from.top + from.height / 2 - 24;
  const x2 = to.left + to.width / 2 - 24;
  const y2 = to.top + to.height / 2 - 24;
  const lift = Math.min(260, 60 + (x2 - x1) * 0.25);

  const flyer = document.createElement('span');
  flyer.className = 'flyer';
  flyer.innerHTML = `<svg aria-hidden="true"><use href="#${icon}"/></svg>`;
  hero.append(flyer);

  const frames = Array.from({ length: 21 }, (_, i) => {
    const t = i / 20;
    const x = x1 + (x2 - x1) * t;
    const y = y1 + (y2 - y1) * t - Math.sin(Math.PI * t) * lift;
    return { transform: `translate(${x}px, ${y}px) scale(${1 - Math.sin(Math.PI * t) * 0.35})` };
  });
  await flyer.animate(frames, { duration: 900, easing: 'cubic-bezier(.45, 0, .3, 1)' }).finished;
  flyer.remove();
}

async function send() {
  if (busy) return;
  busy = true;
  const key = current;
  const { title, icon, steps } = FEELINGS[key];
  const status = $('.status', sending);

  status.textContent = 'Sending to Alex';
  sending.classList.add('on');
  await wait(400);
  await fly(icon);

  status.textContent = 'Sent to Alex';
  $('#announce').textContent = `${title} sent to Alex`;
  received.classList.add('on');
  buzzDevice(steps);
  shake($('#their-phone'), steps);

  const dot = $('.last .dot');
  dot.className = `dot ${key}`;
  setIcon(dot, icon);
  $('#last-tap').textContent = `${title} • Just now`;

  await wait(Math.max(1600, total(steps) + 300));
  sending.classList.remove('on');
  received.classList.remove('on');
  await wait(300);
  busy = false;
}

tap.addEventListener('click', send);
hero.querySelectorAll('[data-pick]').forEach((b) => {
  b.addEventListener('click', () => { if (!busy) pick(b.dataset.pick); });
});

// Feelings: play a pattern along its bars
document.querySelectorAll('.band').forEach((band) => {
  const { steps } = FEELINGS[band.dataset.band];
  const wave = $('.wave', band);
  wave.style.setProperty('--total', `${total(steps)}ms`);
  wave.style.setProperty('--end', `${total(steps) / 20}%`);

  $('.play', band).addEventListener('click', () => {
    wave.classList.remove('playing');
    void wave.offsetWidth; // restarts the playhead
    wave.classList.add('playing');
    buzzDevice(steps);
    shake($('.mark svg', band), steps, 7);
  });
});

if (navigator.vibrate && matchMedia('(pointer: coarse)').matches) $('.buzz-note').hidden = false;
