import { scrollToId } from '../motion.js';

// Top-nav hover menus: after a click the menu closes, and links to a part of the page
// you are already on (e.g. Bangalore > Past events while on /space/bangalore) scroll smoothly.
export function connectNavMenus() {
  const off = [];
  const touch = !window.matchMedia?.('(hover: hover)').matches;
  const closeAll = (except) => document.querySelectorAll('.pcw-nav-dd.is-open').forEach((x) => x !== except && x.classList.remove('is-open'));
  if (touch) {
    const outside = (e) => !e.target.closest('.pcw-nav-dd') && closeAll();
    document.addEventListener('click', outside);
    off.push(() => document.removeEventListener('click', outside));
  }
  document.querySelectorAll('.pcw-nav-dd').forEach((dd) => {
    const toggleLink = dd.querySelector('.pcw-nav-dd-toggle');
    if (touch && toggleLink) {
      // no hover on touch screens: the first tap opens the menu, a second tap opens the page
      const tap = (e) => {
        if (dd.classList.contains('is-open')) return;
        e.preventDefault();
        closeAll(dd);
        dd.classList.remove('is-closed');
        dd.classList.add('is-open');
      };
      toggleLink.addEventListener('click', tap);
      off.push(() => toggleLink.removeEventListener('click', tap));
    }
    const reopen = () => dd.classList.remove('is-closed');
    dd.addEventListener('mouseleave', reopen);
    off.push(() => dd.removeEventListener('mouseleave', reopen));
    dd.querySelectorAll('.pcw-nav-dd-menu a').forEach((a) => {
      const click = (e) => {
        dd.classList.remove('is-open');
        dd.classList.add('is-closed');
        a.blur();
        if (a.pathname === window.location.pathname && a.hash) {
          e.preventDefault();
          window.history.replaceState(null, '', a.hash);
          scrollToId(decodeURIComponent(a.hash.slice(1)));
          window.dispatchEvent(new HashChangeEvent('hashchange'));
        }
      };
      a.addEventListener('click', click);
      off.push(() => a.removeEventListener('click', click));
    });
  });
  // phone menu: the arrow next to Recordings / Bangalore / Guwahati opens their pages
  const closePhoneMenu = () => {
    document.querySelector('.hamburger-wrapper')?.classList.remove('active');
    document.querySelector('.hamburgercontent')?.classList.remove('active');
    document.body.classList.remove('nooverflow');
  };
  document.querySelectorAll('.pcw-mdd').forEach((dd) => {
    const btn = dd.querySelector('.pcw-mdd-toggle');
    const menu = dd.querySelector('.pcw-mdd-menu');
    if (!btn || !menu) return;
    const flip = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const open = btn.getAttribute('aria-expanded') !== 'true';
      btn.setAttribute('aria-expanded', String(open));
      menu.hidden = !open;
    };
    btn.addEventListener('click', flip);
    off.push(() => btn.removeEventListener('click', flip));
    menu.querySelectorAll('a').forEach((a) => {
      const click = (e) => {
        closePhoneMenu();
        if (a.pathname === window.location.pathname && a.hash) {
          e.preventDefault();
          window.history.replaceState(null, '', a.hash);
          setTimeout(() => scrollToId(decodeURIComponent(a.hash.slice(1))), 50);
        }
      };
      a.addEventListener('click', click);
      off.push(() => a.removeEventListener('click', click));
    });
  });
  return () => off.forEach((f) => f());
}
