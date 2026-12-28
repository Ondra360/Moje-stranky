'use strict';

const mene = matchMedia('(prefers-reduced-motion: reduce)');
const omez = (v, min, max) => Math.min(max, Math.max(min, v));

/* ---------- Pružná písmena: roztahují se pod kurzorem ---------- */
for (const nadpis of document.querySelectorAll('[data-pruzne]')) pruzneNadpis(nadpis);

function pruzneNadpis(nadpis) {
  if (mene.matches) return;
  const ZAKLAD = 92, MAX = 125;
  const pismena = [];

  // Čtečky dostanou celý text, vizuální písmena jsou jen pro oči.
  nadpis.setAttribute('aria-label', nadpis.textContent.replace(/\s+/g, ' ').trim());
  for (const radek of nadpis.querySelectorAll('.radek')) {
    const text = radek.textContent;
    radek.textContent = '';
    radek.setAttribute('aria-hidden', 'true');
    for (const znak of text) {
      if (znak === ' ') { radek.append(' '); continue; }
      const s = document.createElement('span');
      s.textContent = znak;
      radek.append(s);
      pismena.push({ el: s, sirka: ZAKLAD, x: 0, y: 0 });
    }
  }

  let kurzor = null, vlna = -1, bezi = false, r = 1;

  function zmer() {
    const o = nadpis.getBoundingClientRect();
    r = parseFloat(getComputedStyle(nadpis).fontSize) * 1.25;
    for (const p of pismena) {
      const b = p.el.getBoundingClientRect();
      p.x = b.left - o.left + b.width / 2;
      p.y = b.top - o.top + b.height / 2;
    }
  }

  function krok() {
    let klid = true;
    if (vlna >= 0) { vlna += 0.42; if (vlna > pismena.length + 8) vlna = -1; }
    pismena.forEach((p, i) => {
      let sila = 0;
      if (kurzor) sila = Math.exp(-((p.x - kurzor.x) ** 2 + (p.y - kurzor.y) ** 2) / (r * r));
      if (vlna >= 0) sila = Math.max(sila, Math.exp(-((i - vlna) ** 2) / 9));
      const cil = ZAKLAD + (MAX - ZAKLAD) * sila;
      p.sirka += (cil - p.sirka) * 0.18;
      if (Math.abs(cil - p.sirka) > 0.15) klid = false;
      p.el.style.fontStretch = p.sirka.toFixed(1) + '%';
    });
    if (klid && vlna < 0) { bezi = false; return; }
    requestAnimationFrame(krok);
  }
  const spust = () => { if (!bezi) { bezi = true; requestAnimationFrame(krok); } };

  nadpis.addEventListener('pointerenter', zmer);
  nadpis.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;
    const o = nadpis.getBoundingClientRect();
    kurzor = { x: e.clientX - o.left, y: e.clientY - o.top };
    spust();
  });
  nadpis.addEventListener('pointerleave', () => { kurzor = null; spust(); });
  nadpis.addEventListener('click', () => { vlna = 0; spust(); });

  // Jedna vlna, když je nadpis poprvé vidět.
  new IntersectionObserver((zaznamy, o) => {
    if (!zaznamy[0].isIntersecting) return;
    o.disconnect();
    document.fonts.ready.then(() => { vlna = 0; spust(); });
  }, { threshold: 0.5 }).observe(nadpis);
}

/* ---------- Okna v úvodu: chytit, táhnout, hodit ---------- */
{
  const uvod = document.getElementById('uvod');
  let vrstva = 10;

  for (const okno of document.querySelectorAll('[data-okno]')) {
    let x = 0, y = 0, vx = 0, vy = 0, start = null, tahne = false, posunuto = false, smycka = 0;

    const vykresli = () => {
      const naklon = mene.matches ? 0 : omez(vx * 0.22, -7, 7);
      okno.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(${naklon}deg)`;
    };
    const meze = () => ({
      l: -okno.offsetLeft - okno.offsetWidth * 0.35,
      p: uvod.clientWidth - okno.offsetLeft - okno.offsetWidth * 0.65,
      n: -(okno.offsetTop + okno.offsetParent.offsetTop) + 4,
      d: uvod.clientHeight - okno.offsetTop - okno.offsetParent.offsetTop - okno.offsetHeight * 0.6,
    });

    function let_() {
      const m = meze();
      vx *= 0.94; vy *= 0.94; x += vx; y += vy;
      if (x < m.l || x > m.p) { x = omez(x, m.l, m.p); vx *= -0.5; }
      if (y < m.n || y > m.d) { y = omez(y, m.n, m.d); vy *= -0.5; }
      if (Math.hypot(vx, vy) < 0.15) { vx = vy = 0; vykresli(); return; }
      vykresli();
      smycka = requestAnimationFrame(let_);
    }

    okno.addEventListener('pointerdown', e => {
      if (e.button !== 0) return;
      cancelAnimationFrame(smycka);
      start = { px: e.clientX, py: e.clientY, x, y, id: e.pointerId, t: e.timeStamp, lx: e.clientX, ly: e.clientY };
      vx = vy = 0; tahne = false; posunuto = false;
      okno.style.zIndex = ++vrstva;
    });
    okno.addEventListener('pointermove', e => {
      if (!start || e.pointerId !== start.id) return;
      const dx = e.clientX - start.px, dy = e.clientY - start.py;
      if (!tahne) {
        if (Math.hypot(dx, dy) < 6) return;
        tahne = posunuto = true;
        okno.setPointerCapture(e.pointerId);
        okno.classList.add('drzeno');
      }
      const dt = Math.max(1, e.timeStamp - start.t) / 16.7;
      vx = vx * 0.6 + (e.clientX - start.lx) / dt * 0.4;
      vy = vy * 0.6 + (e.clientY - start.ly) / dt * 0.4;
      start.lx = e.clientX; start.ly = e.clientY; start.t = e.timeStamp;
      const m = meze();
      x = omez(start.x + dx, m.l, m.p);
      y = omez(start.y + dy, m.n, m.d);
      vykresli();
    });
    const pust = e => {
      if (!start || e.pointerId !== start.id) return;
      const stal = e.timeStamp - start.t > 90;
      start = null;
      okno.classList.remove('drzeno');
      if (!tahne) return;
      tahne = false;
      if (mene.matches || stal) { vx = vy = 0; vykresli(); return; }
      vx = omez(vx, -45, 45); vy = omez(vy, -45, 45);
      smycka = requestAnimationFrame(let_);
    };
    okno.addEventListener('pointerup', pust);
    okno.addEventListener('pointercancel', pust);
    okno.addEventListener('dragstart', e => e.preventDefault());
    // Po tažení se odkaz neotevře, po obyčejném kliknutí ano.
    okno.addEventListener('click', e => { if (posunuto) { e.preventDefault(); posunuto = false; } }, true);
    addEventListener('resize', () => { cancelAnimationFrame(smycka); x = y = vx = vy = 0; vykresli(); });
  }
}

/* ---------- Weby v rámech se posouvají spolu se stránkou ---------- */
{
  const ramy = [...document.querySelectorAll('[data-posun]')].map(el => ({ el, img: el.querySelector('img'), druh: el.dataset.posun }));
  const pripnuta = document.querySelector('[data-pripnout]');
  const scena = pripnuta.firstElementChild;
  const fakta = [...pripnuta.querySelectorAll('.fakta li')];
  let ceka = false;

  function posun() {
    ceka = false;
    const vh = innerHeight;
    const pin = getComputedStyle(scena).position === 'sticky';
    const pr = pripnuta.getBoundingClientRect();
    const postup = pin ? omez(-pr.top / (pr.height - vh), 0, 1) : 0;

    for (const { el, img, druh } of ramy) {
      if (mene.matches) { img.style.transform = ''; continue; }
      const b = el.getBoundingClientRect();
      if (b.bottom < -200 || b.top > vh + 200) continue;
      let p;
      if (druh === 'pripnuto' && pin) p = omez((postup - 0.04) / 0.92, 0, 1);
      else p = omez((vh * 0.75 - b.top) / (vh * 0.75 + b.height), 0, 1) * 0.6;
      img.style.transform = `translate3d(0, ${-p * Math.max(0, img.offsetHeight - el.clientHeight)}px, 0)`;
    }
    const aktivni = Math.min(fakta.length - 1, Math.floor(postup * fakta.length));
    fakta.forEach((li, i) => li.classList.toggle('aktivni', !pin || i === aktivni));
  }
  const naplanuj = () => { if (!ceka) { ceka = true; requestAnimationFrame(posun); } };
  addEventListener('scroll', naplanuj, { passive: true });
  addEventListener('resize', naplanuj);
  addEventListener('load', naplanuj);
  posun();
}

/* ---------- Bicí automat ---------- */
{
  const mrizka = document.getElementById('mrizka');
  const tlacitko = document.getElementById('hrat');
  const tempo = document.getElementById('tempo');
  const hodnota = document.getElementById('tempo-hodnota');
  const nahled = document.getElementById('bici-nahled');
  const KROKU = 8;
  const stopy = [
    { nazev: 'Hi-hat', barva: '#97700c', zvuk: hihat, vzor: [1, 1, 1, 1, 1, 1, 1, 1] },
    { nazev: 'Malý buben', barva: '#cf2e1b', zvuk: maly, vzor: [0, 0, 1, 0, 0, 0, 1, 0] },
    { nazev: 'Basový buben', barva: '#14181a', zvuk: basovy, vzor: [1, 0, 0, 0, 1, 1, 0, 0] },
  ];

  for (const stopa of stopy) {
    const popisek = document.createElement('div');
    popisek.className = 'stopa';
    popisek.textContent = stopa.nazev;
    mrizka.append(popisek);
    stopa.pole = stopa.vzor.map((zap, i) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'pole';
      b.style.setProperty('--barva', stopa.barva);
      b.setAttribute('aria-pressed', String(!!zap));
      b.setAttribute('aria-label', `${stopa.nazev}, krok ${i + 1}`);
      b.addEventListener('click', () => {
        stopa.vzor[i] = stopa.vzor[i] ? 0 : 1;
        b.setAttribute('aria-pressed', String(!!stopa.vzor[i]));
        if (stopa.vzor[i] && !casovac) { priprav(); stopa.zvuk(zvuk.currentTime + 0.01); }
      });
      mrizka.append(b);
      return b;
    });
  }

  let zvuk = null, vystup = null, sum = null, casovac = 0, dalsi = 0, krok = 0;

  function priprav() {
    if (!zvuk) {
      zvuk = new (window.AudioContext || window.webkitAudioContext)();
      vystup = zvuk.createDynamicsCompressor();
      const hlasitost = zvuk.createGain();
      hlasitost.gain.value = 0.7;
      vystup.connect(hlasitost).connect(zvuk.destination);
      sum = zvuk.createBuffer(1, zvuk.sampleRate * 0.3, zvuk.sampleRate);
      const d = sum.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (zvuk.state === 'suspended') zvuk.resume();
  }
  function obalka(t, sila, delka) {
    const g = zvuk.createGain();
    g.gain.setValueAtTime(sila, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + delka);
    g.connect(vystup);
    return g;
  }
  function sumem(t, typ, hz, sila, delka) {
    const s = zvuk.createBufferSource(), f = zvuk.createBiquadFilter();
    s.buffer = sum; f.type = typ; f.frequency.value = hz;
    s.connect(f).connect(obalka(t, sila, delka));
    s.start(t); s.stop(t + delka);
  }
  function ton(t, od, doHz, sila, delka) {
    const o = zvuk.createOscillator();
    o.frequency.setValueAtTime(od, t);
    o.frequency.exponentialRampToValueAtTime(doHz, t + delka * 0.6);
    o.connect(obalka(t, sila, delka));
    o.start(t); o.stop(t + delka);
  }
  function hihat(t) { sumem(t, 'highpass', 8000, 0.28, 0.06); }
  function maly(t) { sumem(t, 'highpass', 1500, 0.7, 0.19); ton(t, 220, 150, 0.45, 0.12); }
  function basovy(t) { ton(t, 150, 42, 1.1, 0.32); }

  function planuj() {
    while (dalsi < zvuk.currentTime + 0.12) {
      const i = krok, t = dalsi;
      for (const s of stopy) if (s.vzor[i]) s.zvuk(t);
      setTimeout(() => ukaz(i), Math.max(0, (t - zvuk.currentTime) * 1000));
      dalsi += 30 / Number(tempo.value);
      krok = (krok + 1) % KROKU;
    }
  }
  function ukaz(i) {
    if (!casovac) return;
    for (const s of stopy) s.pole.forEach((p, j) => p.classList.toggle('ted', j === i));
    if (!mene.matches && (stopy[1].vzor[i] || stopy[2].vzor[i])) {
      nahled.animate([{ transform: `translateY(-7px) rotate(${stopy[1].vzor[i] ? 0.7 : -0.5}deg)` }, { transform: 'none' }], { duration: 190, easing: 'ease-out' });
    }
  }
  function stop() {
    clearInterval(casovac); casovac = 0;
    tlacitko.textContent = 'Hrát';
    for (const s of stopy) s.pole.forEach(p => p.classList.remove('ted'));
  }
  tlacitko.addEventListener('click', () => {
    if (casovac) return stop();
    priprav();
    krok = 0; dalsi = zvuk.currentTime + 0.06;
    casovac = setInterval(planuj, 25);
    tlacitko.textContent = 'Zastavit';
  });
  tempo.addEventListener('input', () => { hodnota.textContent = tempo.value; });
  document.getElementById('smazat').addEventListener('click', () => {
    for (const s of stopy) { s.vzor.fill(0); s.pole.forEach(p => p.setAttribute('aria-pressed', 'false')); }
  });
  document.addEventListener('visibilitychange', () => { if (document.hidden && casovac) stop(); });
}

/* ---------- Ukázka hledání (skutečné výsledky z 28. 12. 2026) ---------- */
{
  const vysledky = {
    zuzana: {
      dotaz: 'zuzana krásová terapie dobříš',
      adresa: 'https://zuzanaterapie.cz',
      odkaz: 'https://zuzanaterapie.cz/',
      titulek: 'Zuzana Krásová — Terapie a workshopy',
      popis: 'Terapeutická setkání s dětmi, dospívajícími a mladými dospělými, podpora rodičů a workshopy Zuzany Krásové na Dobříši.',
    },
    labelle: {
      dotaz: 'la belle boutique praha',
      adresa: 'https://labelleboutique.cz › o-butiku',
      odkaz: 'https://labelleboutique.cz/o-butiku/',
      titulek: 'O butiku - La Belle Boutique — Praha',
      popis: 'Poznejte La Belle Boutique v Praze 1: vintage móda, kabelky a doplňky v osobitém prostředí.',
    },
  };
  const hledani = document.querySelector('.hledani');
  const pole = document.getElementById('dotaz');
  const volby = [...hledani.querySelectorAll('[data-dotaz]')];
  let casovac = 0;

  function ukaz(klic) {
    const v = vysledky[klic];
    clearInterval(casovac);
    volby.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.dotaz === klic)));
    const hotovo = () => {
      hledani.querySelector('.v-adresa').textContent = v.adresa;
      const a = hledani.querySelector('.v-titulek a');
      a.textContent = v.titulek; a.href = v.odkaz;
      hledani.querySelector('.v-popis').textContent = v.popis;
      document.getElementById('zkusit').href = 'https://www.google.com/search?q=' + encodeURIComponent(v.dotaz);
      hledani.classList.remove('pise');
    };
    if (mene.matches) { pole.textContent = v.dotaz; hotovo(); return; }
    hledani.classList.add('pise');
    let i = 0;
    pole.textContent = '';
    casovac = setInterval(() => {
      pole.textContent = v.dotaz.slice(0, ++i);
      if (i >= v.dotaz.length) { clearInterval(casovac); setTimeout(hotovo, 250); }
    }, 45);
  }
  volby.forEach(b => b.addEventListener('click', () => ukaz(b.dataset.dotaz)));
  new IntersectionObserver((z, o) => { if (z[0].isIntersecting) { o.disconnect(); ukaz('zuzana'); } }, { threshold: 0.6 }).observe(hledani);
}

/* ---------- Kopírování e-mailu ---------- */
{
  const b = document.getElementById('kopirovat');
  const puvodni = b.textContent;
  b.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(b.dataset.text); b.textContent = 'Zkopírováno'; }
    catch { b.textContent = 'Nejde zkopírovat, označte adresu ručně'; }
    setTimeout(() => { b.textContent = puvodni; }, 2500);
  });
}
