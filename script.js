/* ============================================================
   PERMANENT STUDIO — лендинг процедур: темы, анимации, форма
   ============================================================ */

/* Приём заявок: заявки уходят в базу проекта на Vercel (api/lead.js),
   смотреть их — на странице /admin (логин и пароль). Менять адрес не нужно.
   Если однажды понадобится другой приёмник (Formspree и т.п.) — впишите его сюда. */
const PEGAS_CONFIG = {
  formEndpoint: '/api/lead'
};

/* Яндекс.Метрика — id счётчика этого домена. Используется целями ниже
   и не должен расходиться с id в <head> index.html. */
const YM_ID = 111062628;
const ymGoal = (goal, params) => {
  if (typeof window.ym === 'function') window.ym(YM_ID, 'reachGoal', goal, params);
};

/* Google Ads — конверсия «Отправка формы для потенциальных клиентов».
   Сайт одностраничный (без отдельной страницы «Спасибо»), поэтому событие
   шлём в момент успешной отправки формы, а не как статичный сниппет на странице. */
const gadsLeadConversion = () => {
  if (typeof window.gtag === 'function') {
    window.gtag('event', 'conversion', { send_to: 'AW-18058557166/FYCFCI2R_NgcEO7t_qJD' });
  }
};

(function () {
  'use strict';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* — цели по клику: любая ссылка/кнопка с data-ym-goal — */
  document.addEventListener('click', e => {
    const el = e.target.closest('[data-ym-goal]');
    if (!el) return;
    ymGoal(el.dataset.ymGoal, el.dataset.ymLabel ? { label: el.dataset.ymLabel } : undefined);
  });

  /* — шапка при прокрутке — */
  const header = document.querySelector('.header');
  const onScroll = () => header.classList.toggle('scrolled', window.scrollY > 24);
  onScroll();
  window.addEventListener('scroll', onScroll, { passive: true });

  /* — reveal — */
  const revealEls = document.querySelectorAll('.reveal');
  if (!reduced && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (e.isIntersecting) { e.target.classList.add('visible'); io.unobserve(e.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    revealEls.forEach(el => io.observe(el));
  } else {
    revealEls.forEach(el => el.classList.add('visible'));
  }

  /* — анимация счётчиков (10 000 — с пробелом) — */
  const fmt = n => n.toLocaleString('ru-RU').replace(/ /g, ' ');
  const counters = document.querySelectorAll('[data-count]');
  if (counters.length && 'IntersectionObserver' in window) {
    const cio = new IntersectionObserver(entries => {
      entries.forEach(e => {
        if (!e.isIntersecting) return;
        const el = e.target;
        cio.unobserve(el);
        const target = parseInt(el.dataset.count, 10);
        if (reduced) { el.textContent = fmt(target); return; }
        const dur = 1500, start = performance.now();
        const tick = now => {
          const p = Math.min((now - start) / dur, 1);
          el.textContent = fmt(Math.round(target * (1 - Math.pow(1 - p, 3))));
          if (p < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }, { threshold: 0.5 });
    counters.forEach(el => cio.observe(el));
  } else {
    counters.forEach(el => { el.textContent = fmt(parseInt(el.dataset.count, 10)); });
  }

  /* — бесшовные бегущие ленты (текст + галерея) —
     Клонируем набор, пока трек не станет заметно шире экрана, и двигаем
     анимацию ровно на ширину ОДНОГО набора в пикселях. Так цикл всегда
     бесшовный и не оставляет пустоты ни на широких, ни на узких экранах. */
  function initMarquee(track, speed) {
    if (!track || reduced || track.classList.contains('is-animated')) return;
    const items = Array.from(track.children);
    if (!items.length) return;
    const gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 0;
    const oneSet = items.reduce((w, el) => w + el.getBoundingClientRect().width, 0) + gap * items.length;
    if (oneSet < 10) return;
    const target = oneSet + window.innerWidth + 100; // минимум 2 набора и запас на весь экран
    let total = oneSet, guard = 0;
    while (total < target && guard < 24) {
      items.forEach(el => {
        const c = el.cloneNode(true);
        c.setAttribute('aria-hidden', 'true');
        track.appendChild(c);
      });
      total += oneSet;
      guard++;
    }
    track.style.setProperty('--mq-shift', `-${oneSet}px`);
    track.style.animationDuration = Math.max(14, oneSet / speed) + 's';
    track.classList.add('is-animated');
  }
  /* — галерея: настоящая прокрутка пальцем/трекпадом + автодвижение в простое —
     Контейнер прокручивается нативно (свайп работает всегда), а мы каждый кадр
     добавляем несколько пикселей к scrollLeft. Набор клонирован, поэтому позицию
     можно незаметно «перематывать» — лента бесконечна в обе стороны. */
  function initAutoScroller(container, track, speed) {
    if (!container || !track || track.dataset.scroller) return;
    const items = Array.from(track.children);
    if (!items.length) return;
    const gap = parseFloat(getComputedStyle(track).columnGap || getComputedStyle(track).gap) || 0;
    const oneSet = items.reduce((w, el) => w + el.getBoundingClientRect().width, 0) + gap * items.length;
    if (oneSet < 10) return;

    let total = oneSet, guard = 0;
    while (total < oneSet * 2 + container.clientWidth + 100 && guard < 24) {
      items.forEach(el => {
        const c = el.cloneNode(true);
        c.setAttribute('aria-hidden', 'true');
        track.appendChild(c);
      });
      total += oneSet;
      guard++;
    }
    track.dataset.scroller = '1';
    container.scrollLeft = oneSet;

    let holding = false, idleUntil = 0, last = 0;
    const hold = ms => { idleUntil = performance.now() + ms; };
    const wrap = () => {
      if (container.scrollLeft >= oneSet * 2) container.scrollLeft -= oneSet;
      else if (container.scrollLeft < oneSet * 0.5) container.scrollLeft += oneSet;
    };

    container.addEventListener('pointerdown', () => { holding = true; hold(2500); });
    ['pointerup', 'pointercancel'].forEach(ev =>
      container.addEventListener(ev, () => { holding = false; hold(2500); }));
    container.addEventListener('touchstart', () => { holding = true; hold(2500); }, { passive: true });
    container.addEventListener('touchend', () => { holding = false; hold(2500); }, { passive: true });
    container.addEventListener('wheel', () => hold(2000), { passive: true });
    container.addEventListener('mouseenter', () => hold(1e9));
    container.addEventListener('mouseleave', () => hold(300));

    const step = now => {
      const dt = Math.min((now - last) || 16, 50);
      last = now;
      if (!holding) {
        if (now > idleUntil) container.scrollLeft += speed * dt / 1000;
        wrap();
      }
      requestAnimationFrame(step);
    };
    if (!reduced) requestAnimationFrame(step);
    else container.scrollLeft = oneSet;
  }

  function setupMarquees() {
    initMarquee(document.querySelector('.marquee__track'), 60);
    initAutoScroller(document.querySelector('.gallery-marquee'),
      document.querySelector('[data-gallery-track]'), 42);
  }
  // измеряем после загрузки веб-шрифтов — иначе ширина элементов посчитается неверно
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(setupMarquees);
    setTimeout(setupMarquees, 1500); // подстраховка, если fonts.ready не сработает
  } else {
    window.addEventListener('load', setupMarquees);
  }

  /* — карусель клиентских отзывов: свайп + стрелки + точки — */
  const revTrack = document.querySelector('[data-rev-track]');
  if (revTrack) {
    const carousel = revTrack.closest('.rev-carousel');
    const dotsBox = document.querySelector('[data-rev-dots]');
    const slides = Array.from(revTrack.children);
    const gap = parseFloat(getComputedStyle(revTrack).columnGap || getComputedStyle(revTrack).gap) || 0;
    const slideW = () => slides[0].getBoundingClientRect().width + gap;
    const perView = () => Math.max(1, Math.round(revTrack.clientWidth / slideW()));
    const pages = () => Math.max(1, Math.ceil(slides.length / perView()));
    const pageW = () => slideW() * perView();

    const goTo = i => revTrack.scrollTo({ left: i * pageW(), behavior: reduced ? 'auto' : 'smooth' });

    const buildDots = () => {
      if (!dotsBox) return;
      dotsBox.innerHTML = '';
      for (let i = 0; i < pages(); i++) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'rev-dot' + (i === 0 ? ' active' : '');
        b.setAttribute('aria-label', 'Отзыв ' + (i + 1));
        b.addEventListener('click', () => goTo(i));
        dotsBox.appendChild(b);
      }
      dotsBox.hidden = pages() < 2;
    };
    const syncDots = () => {
      if (!dotsBox) return;
      const i = Math.round(revTrack.scrollLeft / pageW());
      Array.from(dotsBox.children).forEach((d, n) => d.classList.toggle('active', n === i));
    };

    buildDots();
    revTrack.addEventListener('scroll', () => {
      clearTimeout(revTrack._t);
      revTrack._t = setTimeout(syncDots, 90);
    }, { passive: true });

    carousel?.querySelector('.rev-nav--prev')?.addEventListener('click', () => {
      const i = Math.round(revTrack.scrollLeft / pageW());
      goTo(i > 0 ? i - 1 : pages() - 1);
    });
    carousel?.querySelector('.rev-nav--next')?.addEventListener('click', () => {
      const i = Math.round(revTrack.scrollLeft / pageW());
      goTo(i < pages() - 1 ? i + 1 : 0);
    });

    let rt;
    window.addEventListener('resize', () => {
      clearTimeout(rt);
      rt = setTimeout(() => { buildDots(); goTo(0); }, 200);
    });
  }

  /* — свечение под курсором на розовых карточках — */
  if (!reduced) {
    document.querySelectorAll('.why-card').forEach(card => {
      card.addEventListener('pointermove', e => {
        const r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  }

  /* — кастомный круглый курсор (десктоп) — */
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (finePointer && !reduced) {
    const dot = document.createElement('div');
    const ring = document.createElement('div');
    dot.className = 'cursor-dot';
    ring.className = 'cursor-ring';
    document.body.append(dot, ring);
    document.body.classList.add('has-cursor');

    let rx = window.innerWidth / 2, ry = window.innerHeight / 2;
    let mx = rx, my = ry, shown = false;

    window.addEventListener('pointermove', e => {
      mx = e.clientX; my = e.clientY;
      dot.style.transform = `translate(${mx}px, ${my}px)`;
      if (!shown) { shown = true; document.body.classList.add('cursor-active'); }
    }, { passive: true });

    const loop = () => {
      rx += (mx - rx) * 0.18;
      ry += (my - ry) * 0.18;
      ring.style.transform = `translate(${rx}px, ${ry}px)`;
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);

    const hoverSel = 'a, button, input, textarea, select, label, .acc__head, .card, .tcard, .why-card, .price-card';
    document.addEventListener('pointerover', e => {
      if (e.target.closest(hoverSel)) ring.classList.add('is-hover');
    });
    document.addEventListener('pointerout', e => {
      if (e.target.closest(hoverSel) && !e.relatedTarget?.closest(hoverSel)) ring.classList.remove('is-hover');
    });
    document.addEventListener('mouseleave', () => document.body.classList.remove('cursor-active'));
    document.addEventListener('mouseenter', () => { if (shown) document.body.classList.add('cursor-active'); });

    // сенсорное устройство — убираем кастомный курсор
    window.addEventListener('touchstart', () => {
      document.body.classList.remove('has-cursor', 'cursor-active');
      dot.remove();
      ring.remove();
    }, { once: true, passive: true });
  }

  /* — аккордеоны — */
  document.querySelectorAll('.acc__head').forEach(head => {
    head.addEventListener('click', () => {
      const acc = head.closest('.acc');
      const open = acc.classList.toggle('open');
      head.setAttribute('aria-expanded', open);
    });
  });

  /* — форма — */
  document.querySelectorAll('form[data-lead]').forEach(form => {
    const status = form.querySelector('.form-status');
    const showStatus = (cls, html) => {
      status.className = 'form-status show ' + cls;
      status.innerHTML = html;
    };
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const phone = form.querySelector('input[name="phone"]');
      if (phone.value.replace(/\D/g, '').length < 9) {
        phone.classList.add('error');
        phone.focus();
        showStatus('form-status--warn', 'Проверьте номер телефона — он выглядит неполным.');
        return;
      }
      phone.classList.remove('error');
      if (!PEGAS_CONFIG.formEndpoint) {
        showStatus('form-status--warn',
          'Форма ещё не подключена к приёму заявок.<br>Позвоните: <a href="tel:+375339939358"><b>+375 33 993-93-58</b></a> или напишите в Instagram <a href="https://instagram.com/studia_pegas" target="_blank" rel="noopener"><b>@studia_pegas</b></a>.');
        return;
      }
      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.style.opacity = '.6';
      try {
        const data = Object.fromEntries(new FormData(form).entries());
        data.page = location.href;
        data.source = form.dataset.lead || 'landing';
        const res = await fetch(PEGAS_CONFIG.formEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(data)
        });
        if (!res.ok) throw new Error('send failed');
        form.reset();
        showStatus('form-status--ok', '<b>Заявка отправлена!</b> Мы свяжемся с вами в ближайшее время.');
        document.dispatchEvent(new CustomEvent('lead:success', {
          detail: { source: data.source, page: data.page, service: data.course || data.service || '' }
        }));
        ymGoal('lead_submit', { source: data.source });
        gadsLeadConversion();
      } catch (err) {
        showStatus('form-status--warn', 'Не получилось отправить заявку. Позвоните: <a href="tel:+375339939358"><b>+375 33 993-93-58</b></a>');
      } finally {
        btn.disabled = false; btn.style.opacity = '';
      }
    });
  });

  /* — год — */
  document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });
})();
