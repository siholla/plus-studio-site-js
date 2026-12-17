// Progress navigation (was inline in Webflow's footer).
//
// Changes from the original:
//  - The address bar shows real anchors (/#product) instead of /Product.
//    The old paths did not exist on the server, so a refresh or a shared
//    link returned 404 and the 404 page bounced visitors to the homepage.
//  - Scrolling goes through the shared Lenis instance (the original used the
//    browser's own smooth scroll, which fought Lenis).
//  - Opening the page with #section scrolls there after layout is ready;
//    Back/Forward move between sections.
//  - Indicator re-measures on ScrollTrigger refresh, not on every resize event.

const TOP_ZONE_MAX = 220;

export default {
  name: 'nav-progress',
  selector: '[data-progress-nav-list]',

  init({ ScrollTrigger, scroll }) {
    const nav = document.querySelector('[data-progress-nav-list]');
    let indicator = nav.querySelector('.progress-nav__indicator');
    if (!indicator) {
      indicator = document.createElement('div');
      indicator.className = 'progress-nav__indicator';
      nav.appendChild(indicator);
    }

    const links = [...nav.querySelectorAll('[data-progress-nav-target]')];
    const slots = [...nav.querySelectorAll('.progress-nav__btn')];
    const slotOf = (el) => el?.closest('.progress-nav__btn') || el;
    const firstIdx = slots.indexOf(slotOf(links[0]));
    const lastIdx = slots.indexOf(slotOf(links[links.length - 1]));
    const ghostBefore = firstIdx > 0 ? slots[firstIdx - 1] : null;
    const ghostAfter = lastIdx >= 0 && lastIdx < slots.length - 1 ? slots[lastIdx + 1] : null;

    const idOf = (link) => (link.getAttribute('data-progress-nav-target') || '').replace('#', '');
    let activeId = null;
    let clickTarget = null;

    // ---------- indicator ----------
    function moveTo(el, instant = false) {
      if (!el) return;
      const pw = nav.offsetWidth;
      const pr = nav.getBoundingClientRect();
      const r = el.getBoundingClientRect();
      if (instant) indicator.style.transition = 'none';
      indicator.style.left = `${((r.left - pr.left) / pw) * 100}%`;
      indicator.style.top = '8.5%';
      indicator.style.width = `${(r.width / pw) * 100}%`;
      indicator.style.height = '82%';
      if (instant) {
        void indicator.offsetHeight;
        indicator.style.transition = '';
      }
    }

    function setActive(id) {
      const link = nav.querySelector(`[data-progress-nav-target="#${id}"]`);
      if (!link) return;
      activeId = id;
      links.forEach((l) => {
        const on = l === link;
        l.classList.toggle('is--active', on);
        if (on) l.setAttribute('aria-current', 'location');
        else l.removeAttribute('aria-current');
      });
      moveTo(link);
    }

    function clearActive(edge) {
      activeId = null;
      links.forEach((l) => {
        l.classList.remove('is--active');
        l.removeAttribute('aria-current');
      });
      const ghost = edge === 'before' ? ghostBefore : ghostAfter;
      if (ghost) moveTo(ghost);
      else if (edge === 'before') indicator.style.left = `-${(indicator.offsetWidth / nav.offsetWidth) * 100}%`;
      else indicator.style.left = '100%';
    }

    // ---------- address bar ----------
    function setHash(id, push) {
      const url = `${location.pathname}${location.search}#${id}`;
      if (location.hash === `#${id}`) return;
      history[push ? 'pushState' : 'replaceState']({ section: id }, '', url);
    }

    // ---------- section triggers ----------
    const anchors = [...document.querySelectorAll('[data-progress-nav-anchor]')].filter((a) => a.id);
    anchors.forEach((anchor, i) => {
      const id = anchor.id;
      const isLast = i === anchors.length - 1;
      const enter = () => {
        setActive(id);
        if (clickTarget === null) setHash(id, false);
        if (clickTarget === id) clickTarget = null;
      };
      ScrollTrigger.create({
        trigger: anchor,
        start: 'top 50%',
        end: 'bottom 50%',
        onEnter: enter,
        onEnterBack: enter,
        onLeave: () => {
          if (isLast) clearActive('after');
        }
      });
    });

    // Small zone at the very top, so "Home" deselects while scrolling up.
    let passedTop = false;
    ScrollTrigger.create({
      start: 0,
      end: () => Math.min(window.innerHeight * 0.2, TOP_ZONE_MAX),
      invalidateOnRefresh: true,
      onLeave: () => {
        passedTop = true;
        setActive('home');
      },
      onEnterBack: () => {
        if (passedTop) clearActive('before');
      }
    });

    // ---------- clicks ----------
    function go(id, push = true) {
      const section = document.getElementById(id);
      if (!section) return;
      clickTarget = id;
      setHash(id, push);
      scroll.scrollTo(section, { onComplete: () => (clickTarget = null) });
    }

    links.forEach((link) => {
      const a = link.tagName === 'A' ? link : link.closest('a') || link.querySelector('a');
      if (a) a.setAttribute('href', `#${idOf(link)}`);
    });

    const onClick = (e) => {
      const link = e.target.closest('[data-progress-nav-target]');
      if (!link || !nav.contains(link)) return;
      e.preventDefault();
      e.stopImmediatePropagation(); // keep Webflow's anchor handler out of it
      go(idOf(link));
    };
    nav.addEventListener('click', onClick, true);

    const logoLink = (() => {
      const logo = document.querySelector('.progress-nav__logo');
      if (!logo) return null;
      return logo.tagName === 'A' ? logo : logo.closest('a') || logo.querySelector('a');
    })();
    const onLogo = (e) => {
      e.preventDefault();
      e.stopImmediatePropagation();
      go('home');
    };
    if (logoLink) {
      logoLink.setAttribute('href', '#home');
      logoLink.addEventListener('click', onLogo, true);
    }

    // ---------- back / forward, and arriving with #section ----------
    const onPop = () => {
      const id = history.state?.section || location.hash.slice(1);
      if (id && document.getElementById(id)) {
        clickTarget = id;
        scroll.scrollTo(document.getElementById(id), { onComplete: () => (clickTarget = null) });
      }
    };
    window.addEventListener('popstate', onPop);

    const arrivalId = location.hash.slice(1);
    if (arrivalId && document.getElementById(arrivalId)) {
      // Wait for pins and fonts to settle, then jump without animation.
      ScrollTrigger.addEventListener('refresh', function once() {
        ScrollTrigger.removeEventListener('refresh', once);
        scroll.scrollTo(document.getElementById(arrivalId), { immediate: true });
      });
    } else if (window.scrollY < 10 && ghostBefore) {
      moveTo(ghostBefore, true);
      requestAnimationFrame(() => requestAnimationFrame(() => setActive('home')));
    }

    // Keep the indicator aligned after layout changes.
    const realign = () => {
      const link = activeId && nav.querySelector(`[data-progress-nav-target="#${activeId}"]`);
      if (link) moveTo(link, true);
    };
    ScrollTrigger.addEventListener('refresh', realign);

    return () => {
      nav.removeEventListener('click', onClick, true);
      logoLink?.removeEventListener('click', onLogo, true);
      window.removeEventListener('popstate', onPop);
      ScrollTrigger.removeEventListener('refresh', realign);
    };
  }
};
