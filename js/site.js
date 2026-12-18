const progress = document.querySelector('#progress');
const nav = document.querySelector('#primaryNav');
const toggle = document.querySelector('#menuToggle');
const frame = document.querySelector('#gameFrame');
const topbar = document.querySelector('.topbar');
const sections = [...document.querySelectorAll('main section[id]')];
const navLinks = [...(nav?.querySelectorAll('a[href^="#"]') || [])];

// Reveal is progressive enhancement: content remains visible if JS/observer is unavailable.
document.documentElement.classList.add('js-reveal');
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const observer = new IntersectionObserver((entries, current) => {
    entries.forEach(({isIntersecting, target}) => {
      if (isIntersecting) {
        target.classList.add('visible');
        target.closest('.chapter')?.classList.add('in-view');
        current.unobserve(target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -5% 0px' });
  document.querySelectorAll('.reveal').forEach((item) => observer.observe(item));
} else {
  document.querySelectorAll('.reveal').forEach((item) => item.classList.add('visible'));
}

let ticking = false;
window.addEventListener('scroll', () => {
  if (ticking) return;
  ticking = true;
  requestAnimationFrame(() => {
    const max = document.documentElement.scrollHeight - innerHeight;
    if (progress) progress.style.width = `${max > 0 ? scrollY / max * 100 : 0}%`;
    topbar?.classList.toggle('scrolled', scrollY > 24);
    ticking = false;
  });
}, { passive: true });

toggle?.addEventListener('click', () => {
  const open = toggle.getAttribute('aria-expanded') !== 'true';
  toggle.setAttribute('aria-expanded', String(open));
  toggle.setAttribute('aria-label', open ? 'Zapri navigacijo' : 'Odpri navigacijo');
  nav?.classList.toggle('open', open);
});
nav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
  nav.classList.remove('open'); toggle?.setAttribute('aria-expanded', 'false');
}));

// Keep the current chapter reflected in the navigation without polling scroll position.
if ('IntersectionObserver' in window && sections.length) {
  const sectionObserver = new IntersectionObserver((entries) => {
    entries.forEach(({isIntersecting, target}) => {
      if (!isIntersecting) return;
      navLinks.forEach((link) => {
        if (link.getAttribute('href') === `#${target.id}`) link.setAttribute('aria-current', 'location');
        else link.removeAttribute('aria-current');
      });
    });
  }, { rootMargin: '-35% 0px -55% 0px', threshold: 0 });
  sections.forEach((section) => sectionObserver.observe(section));
}
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && nav?.classList.contains('open')) {
    nav.classList.remove('open'); toggle?.setAttribute('aria-expanded', 'false'); toggle?.focus();
  }
});

// Lazy-load the game document only when the player approaches its section.
if (frame) {
  frame.addEventListener('load', () => frame.classList.add('loaded'), { once: true });
}

if (frame && 'IntersectionObserver' in window) {
  const gameObserver = new IntersectionObserver(([entry], observer) => {
    if (entry.isIntersecting) { frame.src = frame.dataset.src || frame.getAttribute('src'); observer.disconnect(); }
  }, { rootMargin: '250px' });
  const src = frame.getAttribute('src'); frame.dataset.src = src; frame.removeAttribute('src');
  gameObserver.observe(frame);
}
