/**
 * KhaanaHub — UI Enhancement Controller (Unified Search Sync & Carousels)
 */
(() => {
  'use strict';

  function init() {
    const navSearch = document.getElementById('nav-dish-search');
    const navClear = document.getElementById('nav-dish-clear');
    const heroSearch = document.getElementById('hero-search-input');
    const heroBtn = document.getElementById('hero-search-btn');

    if (navSearch && heroSearch) {
      const updateClearBtn = () => {
        if (navClear) {
          navClear.style.display = navSearch.value.trim().length > 0 ? 'inline-flex' : 'none';
        }
      };

      navSearch.addEventListener('input', () => {
        updateClearBtn();
        heroSearch.value = navSearch.value;
        heroSearch.dispatchEvent(new Event('input', { bubbles: true }));
      });

      heroSearch.addEventListener('input', () => {
        if (navSearch.value !== heroSearch.value) {
          navSearch.value = heroSearch.value;
          updateClearBtn();
        }
      });

      navSearch.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          const homePage = document.getElementById('page-home');
          if (homePage && !homePage.classList.contains('active')) {
            document.getElementById('nav-logo')?.click();
          }
          heroSearch.value = navSearch.value;
          heroBtn?.click();
        }
      });

      if (navClear) {
        navClear.addEventListener('click', () => {
          navSearch.value = '';
          heroSearch.value = '';
          updateClearBtn();
          heroSearch.dispatchEvent(new Event('input', { bubbles: true }));
          navSearch.focus();
        });
      }
    }

    // Horizontal Carousel Navigation Buttons
    document.querySelectorAll('.carousel-nav-btn[data-carousel-target]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetId = btn.dataset.carouselTarget;
        const dir = Number(btn.dataset.dir || 1);
        const track = document.getElementById(targetId);
        if (!track) return;
        const step = Math.max(260, Math.round(track.clientWidth * 0.65));
        track.scrollBy({ left: dir * step, behavior: 'smooth' });
      });
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
