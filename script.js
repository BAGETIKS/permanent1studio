/* ============================================================
   PERMANENT STUDIO — лендинг процедур: темы, анимации, форма
   ============================================================ */

/* Приём заявок.
   Вариант 1 — Telegram-бот (папка bot/ проекта): укажите 'https://домен/lead'.
   Вариант 2 — Google-таблица через Apps Script: укажите URL веб-приложения
   вида 'https://script.google.com/macros/s/…/exec'.
   Пока адрес пуст, форма показывает посетителю телефон и Instagram. */
const PEGAS_CONFIG = {
  formEndpoint: ''
};

(function () {
  'use strict';

  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
  function setupMarquees() {
    initMarquee(document.querySelector('.marquee__track'), 60);
    initMarquee(document.querySelector('[data-gallery-track]'), 48);
  }
  // измеряем после загрузки веб-шрифтов — иначе ширина элементов посчитается неверно
  if (document.fonts && document.fonts.ready) {
    document.fonts.ready.then(setupMarquees);
    setTimeout(setupMarquees, 1500); // подстраховка, если fonts.ready не сработает
  } else {
    window.addEventListener('load', setupMarquees);
  }

  /* — галерея на телефоне: тап ставит ленту на паузу, чтобы рассмотреть фото — */
  const galleryEl = document.querySelector('.gallery-marquee');
  if (galleryEl && window.matchMedia('(pointer: coarse)').matches) {
    galleryEl.addEventListener('click', () => galleryEl.classList.toggle('is-paused'));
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
          'Форма ещё не подключена к приёму заявок.<br>Позвоните: <a href="tel:+375298359939"><b>+375 29 835-99-39</b></a> или напишите в Instagram <a href="https://instagram.com/studia_pegas" target="_blank" rel="noopener"><b>@studia_pegas</b></a>.');
        return;
      }
      const btn = form.querySelector('button[type="submit"]');
      btn.disabled = true; btn.style.opacity = '.6';
      try {
        const fd = new FormData(form);
        fd.append('page', location.href);
        const res = await fetch(PEGAS_CONFIG.formEndpoint, { method: 'POST', headers: { 'Accept': 'application/json' }, body: fd });
        if (!res.ok) throw new Error('send failed');
        form.reset();
        showStatus('form-status--ok', '<b>Заявка отправлена!</b> Мы свяжемся с вами в ближайшее время.');
      } catch (err) {
        showStatus('form-status--warn', 'Не получилось отправить заявку. Позвоните: <a href="tel:+375298359939"><b>+375 29 835-99-39</b></a>');
      } finally {
        btn.disabled = false; btn.style.opacity = '';
      }
    });
  });

  /* — год — */
  document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });
})();
