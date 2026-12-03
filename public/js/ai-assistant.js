/**
 * ═══════════════════════════════════════════════════════════════════════════════
 * KhaanaHub — AI Food Recommendation Chatbot & Real-Time DOM Sync Controller
 * ═══════════════════════════════════════════════════════════════════════════════
 * - Isolated Shadow DOM UI inheriting site CSS variables, fonts, and palette
 * - Zero edits to existing CSS stylesheets or core app.js scripts
 * - Real-time site-wide DOM filtering, re-ranking, highlighting & budget badges
 * - One-click combo & dish additions synced with native cart
 */

(() => {
  'use strict';

  if (window.__KH_AI_ASSISTANT_MOUNTED__) return;
  window.__KH_AI_ASSISTANT_MOUNTED__ = true;

  // ─── Reactive State ────────────────────────────────────────────────────────
  function getCustomerSession() {
    try {
      const token = localStorage.getItem('kh_token') || '';
      const user = JSON.parse(localStorage.getItem('kh_user') || 'null');
      const role = String(user?.role || '').toLowerCase();
      if (!token || !user || role !== 'customer') return null;
      const userId = String(user._id || user.id || '');
      if (!userId) return null;
      return { token, user, userId };
    } catch (_) {
      return null;
    }
  }

  function buildWelcomeMessage(user, insights) {
    const firstName = (user?.name || 'there').split(' ')[0];
    const city = getCurrentCity() || 'your city';
    if (insights?.pastOrderCount > 0 && insights?.favoriteDishNames?.length > 0) {
      const favs = insights.favoriteDishNames.slice(0, 2).join(' & ');
      return `Hi **${firstName}**! Based on your **${insights.pastOrderCount} past order${insights.pastOrderCount > 1 ? 's' : ''}** (${favs}), tell me your **budget** or craving in **${city}** — I'll personalize combos and filter the menu live!`;
    }
    return `Hi **${firstName}**! Tell me your **budget** or **craving** in **${city}** (e.g., *"Best combos under ₹250"* or *"High-protein veg meals"*). I’ll suggest dishes and highlight matches live on the page!`;
  }

  const aiState = {
    isOpen: false,
    isLoading: false,
    loadedUserId: null,
    outOfBudgetMode: 'dim', // 'dim' | 'hide'
    activeFilter: null,
    profile: { dietaryPreference: 'any', savedBudget: null, favoriteCuisines: [] },
    insights: { pastOrderCount: 0, favoriteDishNames: [], favoriteCuisines: [] },
    messages: [],
  };

  // ─── Scoped Page-Level Sync Styles (Only .kh-ai-* classes) ─────────────────
  function injectScopedSyncStyles() {
    if (document.getElementById('kh-ai-sync-styles')) return;
    const style = document.createElement('style');
    style.id = 'kh-ai-sync-styles';
    style.textContent = `
      .kh-ai-rest-match {
        outline: 2px solid var(--primary, #ff5722) !important;
        outline-offset: 2px;
        box-shadow: 0 10px 28px rgba(255, 87, 34, 0.16) !important;
        transition: transform 0.25s ease, opacity 0.25s ease, box-shadow 0.25s ease !important;
      }
      .kh-ai-rest-dim {
        opacity: 0.32 !important;
        filter: grayscale(45%) !important;
        transition: opacity 0.28s ease, filter 0.28s ease !important;
      }
      .kh-ai-rest-dim:hover {
        opacity: 0.72 !important;
        filter: grayscale(10%) !important;
      }
      .kh-ai-cat-flex {
        display: flex !important;
        flex-direction: column !important;
      }
      .kh-ai-cat-flex > .menu-category-title {
        order: -1 !important;
      }
      .kh-ai-item-match {
        background: linear-gradient(90deg, rgba(255, 87, 34, 0.06), rgba(255, 171, 64, 0.03)) !important;
        border-left: 3px solid var(--primary, #ff5722) !important;
        border-radius: var(--radius-sm, 8px) !important;
        padding-left: 12px !important;
        transition: opacity 0.25s ease, background 0.25s ease !important;
      }
      .kh-ai-item-dim {
        opacity: 0.30 !important;
        filter: grayscale(45%) !important;
        transition: opacity 0.28s ease, filter 0.28s ease !important;
      }
      .kh-ai-item-dim:hover {
        opacity: 0.75 !important;
        filter: grayscale(10%) !important;
      }
      .kh-ai-hidden {
        display: none !important;
      }
      .kh-ai-badge {
        display: inline-flex;
        align-items: center;
        gap: 4px;
        margin-top: 6px;
        padding: 3px 9px;
        border-radius: 9999px;
        font-family: var(--font-body, sans-serif);
        font-size: 11px;
        font-weight: 700;
        background: linear-gradient(135deg, rgba(255, 87, 34, 0.12), rgba(255, 171, 64, 0.18));
        color: var(--primary-dark, #e64a19);
        border: 1px solid rgba(255, 87, 34, 0.28);
        line-height: 1.3;
        pointer-events: none;
      }
      .kh-ai-sync-banner {
        position: fixed;
        bottom: 24px;
        left: 50%;
        transform: translateX(-50%);
        z-index: 9400;
        display: flex;
        align-items: center;
        gap: 10px;
        padding: 8px 14px;
        background: var(--bg-glass, rgba(255, 255, 255, 0.96));
        backdrop-filter: blur(12px);
        border: 1px solid var(--border-accent, rgba(255, 87, 34, 0.3));
        border-radius: 9999px;
        box-shadow: 0 10px 30px rgba(0, 0, 0, 0.14);
        font-family: var(--font-body, sans-serif);
        font-size: 12.5px;
        color: var(--text-primary, #191c28);
        max-width: calc(100vw - 120px);
        flex-wrap: wrap;
        justify-content: center;
      }
      .kh-ai-sync-banner button {
        border: 1px solid var(--border-light, #dadde5);
        background: var(--bg-elevated, #f4f5f9);
        color: var(--text-primary, #191c28);
        font-family: inherit;
        font-size: 11.5px;
        font-weight: 700;
        padding: 4px 10px;
        border-radius: 9999px;
        cursor: pointer;
        transition: all 0.18s ease;
      }
      .kh-ai-sync-banner button:hover {
        background: var(--primary, #ff5722);
        color: #fff;
        border-color: var(--primary, #ff5722);
      }
      .kh-ai-sync-banner .kh-ai-reset-btn {
        background: rgba(255, 87, 34, 0.1);
        color: var(--primary-dark, #e64a19);
        border-color: rgba(255, 87, 34, 0.25);
      }
      @media (max-width: 720px) {
        .kh-ai-sync-banner {
          bottom: 86px;
          left: 16px;
          right: 16px;
          transform: none;
          max-width: none;
          border-radius: 14px;
        }
      }
    `;
    document.head.appendChild(style);
  }

  // ─── Helpers ───────────────────────────────────────────────────────────────
  function getCurrentCity() {
    return document.getElementById('location-city')?.textContent?.trim() || localStorage.getItem('kh_city') || 'Delhi NCR';
  }

  function isVegOnlyChecked() {
    return Boolean(document.getElementById('veg-toggle')?.checked);
  }

  function getCurrentRestaurantSlug() {
    const hash = window.location.hash || '';
    if (hash.startsWith('#restaurant/')) {
      return decodeURIComponent(hash.replace('#restaurant/', ''));
    }
    return '';
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatInlineMarkdown(str) {
    return escapeHtml(str)
      .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
      .replace(/\*(.+?)\*/g, '<em>$1</em>');
  }

  // ─── DOM Sync Engine ───────────────────────────────────────────────────────
  let isSyncingDom = false;

  function clearPageSync() {
    isSyncingDom = true;
    try {
      document.querySelectorAll('.kh-ai-badge').forEach((el) => el.remove());

      document.querySelectorAll('.restaurant-card').forEach((card) => {
        card.classList.remove('kh-ai-rest-match', 'kh-ai-rest-dim', 'kh-ai-hidden');
        card.style.order = '';
      });

      document.querySelectorAll('.menu-category').forEach((cat) => {
        cat.classList.remove('kh-ai-cat-flex', 'kh-ai-hidden');
      });

      document.querySelectorAll('.menu-item').forEach((itemEl) => {
        itemEl.classList.remove('kh-ai-item-match', 'kh-ai-item-dim', 'kh-ai-hidden');
        itemEl.style.order = '';
      });

      const banner = document.getElementById('kh-ai-sync-banner');
      if (banner) banner.remove();
    } finally {
      isSyncingDom = false;
    }
  }

  function renderSyncBanner() {
    const existing = document.getElementById('kh-ai-sync-banner');
    if (!aiState.activeFilter) {
      if (existing) existing.remove();
      return;
    }

    const { parsed, matchingRestaurantSlugs, matchingItemIdsSet } = aiState.activeFilter;
    const budgetTag = parsed?.maxBudget ? `Under ₹${parsed.maxBudget}` : (parsed?.keywords?.join(', ') || 'AI Filter');
    const modeLabel = aiState.outOfBudgetMode === 'dim' ? '👁️ Dimmed Out-of-Budget' : '🚫 Hidden Out-of-Budget';
    const nextModeText = aiState.outOfBudgetMode === 'dim' ? 'Hide Out-of-Budget' : 'Dim Instead';

    const banner = existing || document.createElement('div');
    banner.id = 'kh-ai-sync-banner';
    banner.className = 'kh-ai-sync-banner';
    banner.innerHTML = `
      <span>🤖 <strong>${escapeHtml(budgetTag)}</strong> • ${matchingItemIdsSet.size} dishes in ${matchingRestaurantSlugs.length} places</span>
      <button type="button" data-action="toggle-mode" title="Toggle Dim vs Hide">${nextModeText}</button>
      <button type="button" class="kh-ai-reset-btn" data-action="reset">✕ Reset</button>
    `;

    banner.querySelector('[data-action="toggle-mode"]').onclick = () => {
      aiState.outOfBudgetMode = aiState.outOfBudgetMode === 'dim' ? 'hide' : 'dim';
      syncPageDOM();
      renderChatUI();
    };
    banner.querySelector('[data-action="reset"]').onclick = () => {
      resetAIFilter();
    };

    if (!existing) document.body.appendChild(banner);
  }

  function syncPageDOM() {
    if (isSyncingDom) return;
    if (!aiState.activeFilter) {
      clearPageSync();
      return;
    }

    isSyncingDom = true;
    try {
      const {
        parsed,
        matchingRestaurantSlugs,
        restaurantScores,
        matchingItemIdsSet,
      } = aiState.activeFilter;

      const slugRankMap = new Map(matchingRestaurantSlugs.map((s, idx) => [s, idx]));
      const hideMode = aiState.outOfBudgetMode === 'hide';

      // 1. Sync Restaurant Cards (#featured-grid & #all-restaurants-grid)
      document.querySelectorAll('.restaurant-card').forEach((card) => {
        const slug = card.dataset.slug || '';
        const oldBadge = card.querySelector('.kh-ai-badge');
        if (oldBadge) oldBadge.remove();

        card.classList.remove('kh-ai-rest-match', 'kh-ai-rest-dim', 'kh-ai-hidden');

        if (slugRankMap.has(slug)) {
          const rank = slugRankMap.get(slug);
          const info = restaurantScores[slug];
          card.style.order = String(rank);
          card.classList.add('kh-ai-rest-match');

          const body = card.querySelector('.rc-body');
          if (body && info) {
            const badge = document.createElement('div');
            badge.className = 'kh-ai-badge';
            const budgetSuffix = parsed?.maxBudget ? ` under ₹${parsed.maxBudget}` : '';
            badge.textContent = `✨ ${info.matchCount} match${info.matchCount > 1 ? 'es' : ''}${budgetSuffix} • From ₹${info.minPrice}`;
            body.appendChild(badge);
          }
        } else {
          card.style.order = '9999';
          card.classList.add(hideMode ? 'kh-ai-hidden' : 'kh-ai-rest-dim');
        }
      });

      // 2. Sync Menu Items (#menu-items-container)
      document.querySelectorAll('.menu-category').forEach((catEl) => {
        const items = Array.from(catEl.querySelectorAll('.menu-item'));
        if (items.length === 0) return;

        catEl.classList.add('kh-ai-cat-flex');
        catEl.classList.remove('kh-ai-hidden');

        let categoryMatches = 0;
        items.forEach((itemEl, idx) => {
          const itemId = itemEl.dataset.itemId || '';
          const oldBadge = itemEl.querySelector('.kh-ai-badge');
          if (oldBadge) oldBadge.remove();

          itemEl.classList.remove('kh-ai-item-match', 'kh-ai-item-dim', 'kh-ai-hidden');

          if (matchingItemIdsSet.has(itemId)) {
            categoryMatches++;
            itemEl.style.order = String(idx);
            itemEl.classList.add('kh-ai-item-match');

            const infoEl = itemEl.querySelector('.mi-info');
            if (infoEl) {
              const badge = document.createElement('span');
              badge.className = 'kh-ai-badge';
              badge.textContent = parsed?.maxBudget ? `✨ AI Budget Fit (≤ ₹${parsed.maxBudget})` : '✨ AI Recommended';
              infoEl.appendChild(badge);
            }
          } else {
            itemEl.style.order = '9999';
            itemEl.classList.add(hideMode ? 'kh-ai-hidden' : 'kh-ai-item-dim');
          }
        });

        if (hideMode && categoryMatches === 0) {
          catEl.classList.add('kh-ai-hidden');
        }
      });

      renderSyncBanner();
    } finally {
      isSyncingDom = false;
    }
  }

  function resetAIFilter() {
    aiState.activeFilter = null;
    clearPageSync();
    renderChatUI();
  }

  // Watch for dynamic re-renders from app.js without interfering
  function setupDOMObservers() {
    const targets = ['featured-grid', 'all-restaurants-grid', 'menu-items-container'];
    let rafPending = false;
    const observer = new MutationObserver(() => {
      if (isSyncingDom || !aiState.activeFilter) return;
      if (rafPending) return;
      rafPending = true;
      requestAnimationFrame(() => {
        rafPending = false;
        syncPageDOM();
      });
    });

    targets.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el, { childList: true, subtree: false });
    });
  }

  // ─── One-Click Cart Integration (Non-Invasive) ─────────────────────────────
  async function waitForMenuItemsReady(slug, timeoutMs = 4500) {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      const hashOk = window.location.hash === `#restaurant/${encodeURIComponent(slug)}` ||
        decodeURIComponent((window.location.hash || '').replace('#restaurant/', '')) === slug;
      const itemsReady = document.querySelectorAll('#menu-items-container .menu-item').length > 0;
      if (hashOk && itemsReady) return true;
      await new Promise((r) => setTimeout(r, 120));
    }
    return false;
  }

  async function addItemsToCart(restaurantSlug, items) {
    if (!items || items.length === 0) return;

    // Check auth via localStorage (mirrors app.js without touching it)
    const token = localStorage.getItem('kh_token');
    const user = localStorage.getItem('kh_user');
    if (!token || !user) {
      const signinBtn = document.getElementById('signin-btn');
      if (signinBtn) signinBtn.click();
      return;
    }

    // Navigate to target restaurant menu if not already there
    const currentSlug = getCurrentRestaurantSlug();
    if (currentSlug !== restaurantSlug || document.querySelectorAll('#menu-items-container .menu-item').length === 0) {
      const newHash = `#restaurant/${encodeURIComponent(restaurantSlug)}`;
      window.history.pushState({ page: 'restaurant', slug: restaurantSlug }, '', newHash);
      window.dispatchEvent(new PopStateEvent('popstate', { state: { page: 'restaurant', slug: restaurantSlug } }));
      const ready = await waitForMenuItemsReady(restaurantSlug);
      if (!ready) return;
    }

    // Click ADD or + for each item in sequence
    for (const item of items) {
      const id = item._id || item;
      const addBtn = document.querySelector(`#menu-items-container [data-add-id="${id}"]`);
      if (addBtn) {
        addBtn.click();
        await new Promise((r) => setTimeout(r, 80));
      } else {
        const incBtn = document.querySelector(`#menu-items-container [data-qty-inc="${id}"]`);
        if (incBtn) {
          incBtn.click();
          await new Promise((r) => setTimeout(r, 80));
        }
      }
    }
  }

  function openRestaurantFromChat(slug) {
    if (!slug) return;
    const newHash = `#restaurant/${encodeURIComponent(slug)}`;
    window.history.pushState({ page: 'restaurant', slug }, '', newHash);
    window.dispatchEvent(new PopStateEvent('popstate', { state: { page: 'restaurant', slug } }));
  }

  // ─── API Query & Per-User Persistent History ──────────────────────────────
  async function loadCustomerChatHistory() {
    const session = getCustomerSession();
    if (!session) return;
    aiState.loadedUserId = session.userId;
    try {
      const res = await fetch('/api/assistant/history', {
        headers: { Authorization: `Bearer ${session.token}` },
      });
      if (!res.ok) throw new Error('Could not load history');
      const data = await res.json();
      if (getCustomerSession()?.userId !== session.userId) return;

      aiState.profile = data.history || { dietaryPreference: 'any', savedBudget: null, favoriteCuisines: [] };
      aiState.insights = data.insights || { pastOrderCount: 0, favoriteDishNames: [], favoriteCuisines: [] };
      const savedMsgs = Array.isArray(data.history?.messages) ? data.history.messages : [];
      aiState.messages = savedMsgs.length > 0
        ? savedMsgs
        : [{ role: 'assistant', text: buildWelcomeMessage(session.user, aiState.insights), combos: [], items: [] }];
    } catch (_) {
      aiState.messages = [{ role: 'assistant', text: buildWelcomeMessage(session.user, null), combos: [], items: [] }];
    }
    renderChatUI();
  }

  async function clearCustomerChatHistory() {
    const session = getCustomerSession();
    if (!session) return;
    try {
      await fetch('/api/assistant/history', {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${session.token}` },
      });
    } catch (_) {}
    aiState.profile = { dietaryPreference: 'any', savedBudget: null, favoriteCuisines: aiState.insights?.favoriteCuisines || [] };
    aiState.messages = [{ role: 'assistant', text: buildWelcomeMessage(session.user, aiState.insights), combos: [], items: [] }];
    resetAIFilter();
    renderChatUI();
  }

  async function sendRecommendationQuery(queryText) {
    const session = getCustomerSession();
    if (!session) return;
    const query = String(queryText || '').trim();
    if (!query || aiState.isLoading) return;

    aiState.messages.push({ role: 'user', text: query, combos: [], items: [] });
    aiState.isLoading = true;
    renderChatUI();

    try {
      const res = await fetch('/api/assistant/recommend', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          query,
          city: getCurrentCity(),
          vegOnly: isVegOnlyChecked(),
          currentRestaurantSlug: getCurrentRestaurantSlug(),
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || 'Could not fetch recommendations');
      }

      if (data.profile) aiState.profile = data.profile;
      if (data.insights) aiState.insights = data.insights;

      if (data.parsed?.isReset) {
        aiState.activeFilter = null;
        clearPageSync();
      } else {
        aiState.activeFilter = {
          query,
          parsed: data.parsed,
          combos: data.combos || [],
          recommendedItems: data.recommendedItems || [],
          matchingRestaurantSlugs: data.matchingRestaurantSlugs || [],
          restaurantScores: data.restaurantScores || {},
          matchingItemIdsSet: new Set(data.matchingItemIds || []),
        };
        syncPageDOM();
      }

      aiState.messages.push({
        role: 'assistant',
        text: data.reply,
        combos: data.combos || [],
        items: data.recommendedItems || [],
      });
    } catch (err) {
      aiState.messages.push({
        role: 'assistant',
        text: `Sorry, something went wrong: ${err.message}`,
        combos: [],
        items: [],
      });
    } finally {
      aiState.isLoading = false;
      renderChatUI();
    }
  }

  // ─── Shadow DOM UI ─────────────────────────────────────────────────────────
  let shadowRoot = null;

  function mountShadowWidget() {
    const host = document.createElement('div');
    host.id = 'khaanahub-ai-root';
    host.style.cssText = 'position: fixed; bottom: 24px; right: 24px; z-index: 9500;';
    document.body.appendChild(host);

    shadowRoot = host.attachShadow({ mode: 'open' });
    shadowRoot.innerHTML = `
      <style>
        :host {
          all: initial;
          font-family: var(--font-body, 'Plus Jakarta Sans', 'Inter', -apple-system, sans-serif);
          color: var(--text-primary, #191c28);
        }
        *, *::before, *::after {
          box-sizing: border-box;
        }
        .fab {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 12px 18px;
          border: none;
          border-radius: 9999px;
          background: var(--gradient-primary, linear-gradient(135deg, #ff5722 0%, #e64a19 100%));
          color: var(--text-inverse, #ffffff);
          font-family: var(--font-display, 'Poppins', sans-serif);
          font-size: 13.5px;
          font-weight: 700;
          cursor: pointer;
          box-shadow: 0 8px 24px rgba(255, 87, 34, 0.38);
          transition: transform 0.2s ease, box-shadow 0.2s ease;
        }
        .fab:hover {
          transform: translateY(-2px);
          box-shadow: 0 12px 30px rgba(255, 87, 34, 0.48);
        }
        .fab-dot {
          width: 8px;
          height: 8px;
          border-radius: 50%;
          background: #4ade80;
          box-shadow: 0 0 0 2px rgba(255,255,255,0.4);
          display: none;
        }
        .fab-dot.active {
          display: inline-block;
        }

        .panel {
          position: fixed;
          bottom: 84px;
          right: 24px;
          width: 380px;
          max-width: calc(100vw - 32px);
          height: 540px;
          max-height: calc(100vh - 110px);
          background: var(--bg-card, #ffffff);
          border: 1px solid var(--border-subtle, #e8eaef);
          border-radius: var(--radius-lg, 20px);
          box-shadow: 0 20px 60px rgba(15, 23, 42, 0.22);
          display: none;
          flex-direction: column;
          overflow: hidden;
          animation: slideUp 0.22s ease;
        }
        .panel.open {
          display: flex;
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(14px) scale(0.98); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }

        .header {
          padding: 14px 16px;
          background: var(--gradient-primary, linear-gradient(135deg, #ff5722 0%, #e64a19 100%));
          color: #ffffff;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }
        .header-left {
          display: flex;
          align-items: center;
          gap: 10px;
        }
        .header-icon {
          width: 34px;
          height: 34px;
          border-radius: 10px;
          background: rgba(255, 255, 255, 0.2);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 18px;
        }
        .header-title {
          font-family: var(--font-display, 'Poppins', sans-serif);
          font-size: 14.5px;
          font-weight: 700;
          margin: 0;
          line-height: 1.2;
        }
        .header-sub {
          font-size: 11px;
          opacity: 0.9;
        }
        .header-actions {
          display: flex;
          align-items: center;
          gap: 6px;
        }
        .icon-btn {
          background: rgba(255, 255, 255, 0.18);
          border: none;
          color: #fff;
          border-radius: 8px;
          padding: 5px 9px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          transition: background 0.15s ease;
        }
        .icon-btn:hover {
          background: rgba(255, 255, 255, 0.3);
        }

        .sync-toolbar {
          padding: 8px 12px;
          background: #fff7ed;
          border-bottom: 1px solid #fed7aa;
          display: none;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          font-size: 11.5px;
          color: #9a3412;
        }
        .sync-toolbar.active {
          display: flex;
        }
        .sync-toolbar-btns {
          display: flex;
          gap: 6px;
        }
        .mini-btn {
          border: 1px solid #fdba74;
          background: #fff;
          color: #c2410c;
          border-radius: 9999px;
          padding: 3px 9px;
          font-size: 11px;
          font-weight: 700;
          cursor: pointer;
        }
        .mini-btn:hover {
          background: var(--primary, #ff5722);
          color: #fff;
          border-color: var(--primary, #ff5722);
        }

        .quick-chips {
          display: flex;
          gap: 6px;
          padding: 8px 12px;
          overflow-x: auto;
          background: var(--bg-elevated, #f4f5f9);
          border-bottom: 1px solid var(--border-subtle, #e8eaef);
          scrollbar-width: none;
        }
        .quick-chips::-webkit-scrollbar { display: none; }
        .q-chip {
          white-space: nowrap;
          border: 1px solid var(--border-light, #dadde5);
          background: #fff;
          color: var(--text-secondary, #585c72);
          border-radius: 9999px;
          padding: 4px 10px;
          font-size: 11.5px;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .q-chip:hover {
          border-color: var(--primary, #ff5722);
          color: var(--primary, #ff5722);
        }

        .messages {
          flex: 1;
          overflow-y: auto;
          padding: 12px;
          display: flex;
          flex-direction: column;
          gap: 10px;
          background: var(--bg-deep, #f8f9fc);
        }
        .msg {
          max-width: 92%;
          padding: 10px 12px;
          border-radius: 14px;
          font-size: 13px;
          line-height: 1.45;
        }
        .msg.user {
          align-self: flex-end;
          background: var(--gradient-primary, linear-gradient(135deg, #ff5722, #e64a19));
          color: #fff;
          border-bottom-right-radius: 4px;
        }
        .msg.assistant {
          align-self: flex-start;
          background: #fff;
          color: var(--text-primary, #191c28);
          border: 1px solid var(--border-subtle, #e8eaef);
          border-bottom-left-radius: 4px;
          box-shadow: 0 2px 6px rgba(0, 0, 0, 0.03);
        }

        .rec-section-title {
          font-size: 11px;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.4px;
          color: var(--text-muted, #8d91a5);
          margin: 10px 0 6px;
        }
        .combo-card, .item-card {
          background: var(--bg-elevated, #f4f5f9);
          border: 1px solid var(--border-subtle, #e8eaef);
          border-radius: 10px;
          padding: 8px 10px;
          margin-bottom: 6px;
        }
        .combo-top {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 8px;
          font-weight: 700;
          font-size: 12.5px;
        }
        .combo-price {
          color: var(--primary-dark, #e64a19);
          font-weight: 800;
          white-space: nowrap;
        }
        .combo-items {
          font-size: 11.5px;
          color: var(--text-secondary, #585c72);
          margin: 4px 0 7px;
        }
        .card-actions {
          display: flex;
          gap: 6px;
          align-items: center;
        }
        .add-one-btn {
          border: none;
          background: var(--primary, #ff5722);
          color: #fff;
          font-size: 11.5px;
          font-weight: 700;
          padding: 5px 10px;
          border-radius: 7px;
          cursor: pointer;
          transition: opacity 0.15s ease;
        }
        .add-one-btn:hover { opacity: 0.9; }
        .view-rest-btn {
          border: 1px solid var(--border-light, #dadde5);
          background: #fff;
          color: var(--text-secondary, #585c72);
          font-size: 11px;
          font-weight: 600;
          padding: 4px 8px;
          border-radius: 7px;
          cursor: pointer;
        }
        .view-rest-btn:hover {
          border-color: var(--primary, #ff5722);
          color: var(--primary, #ff5722);
        }

        .veg-dot {
          display: inline-block;
          width: 8px;
          height: 8px;
          border-radius: 2px;
          margin-right: 4px;
        }
        .veg-dot.veg { background: var(--veg-green, #0f9d58); }
        .veg-dot.nonveg { background: var(--nonveg-red, #e53935); }

        .profile-strip {
          padding: 6px 12px;
          background: #ffffff;
          border-bottom: 1px solid var(--border-subtle, #e8eaef);
          display: flex;
          align-items: center;
          gap: 6px;
          flex-wrap: wrap;
          font-size: 11px;
          color: var(--text-secondary, #585c72);
        }
        .p-badge {
          background: #fff7ed;
          color: #c2410c;
          border: 1px solid #fed7aa;
          border-radius: 9999px;
          padding: 2px 8px;
          font-weight: 700;
        }
        .typing-msg {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          color: var(--text-muted, #8d91a5);
          font-style: italic;
        }
        .typing-dot {
          width: 6px;
          height: 6px;
          border-radius: 50%;
          background: var(--primary, #ff5722);
          display: inline-block;
          animation: aiBounce 1.1s infinite ease-in-out;
        }
        .typing-dot:nth-child(2) { animation-delay: 0.16s; }
        .typing-dot:nth-child(3) { animation-delay: 0.32s; }
        @keyframes aiBounce {
          0%, 80%, 100% { transform: scale(0.6); opacity: 0.4; }
          40% { transform: scale(1); opacity: 1; }
        }

        .input-bar {
          display: flex;
          gap: 8px;
          padding: 10px 12px;
          background: #fff;
          border-top: 1px solid var(--border-subtle, #e8eaef);
        }
        .chat-input {
          flex: 1;
          border: 1px solid var(--border-light, #dadde5);
          border-radius: 9999px;
          padding: 8px 14px;
          font-family: inherit;
          font-size: 13px;
          color: var(--text-primary, #191c28);
          outline: none;
        }
        .chat-input:focus {
          border-color: var(--primary, #ff5722);
        }
        .send-btn {
          border: none;
          border-radius: 9999px;
          padding: 8px 15px;
          background: var(--gradient-primary, linear-gradient(135deg, #ff5722, #e64a19));
          color: #fff;
          font-family: inherit;
          font-size: 13px;
          font-weight: 700;
          cursor: pointer;
        }
        .send-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }
      </style>

      <div class="panel" id="ai-panel" role="dialog" aria-label="KhaanaHub AI Food Assistant">
        <div class="header">
          <div class="header-left">
            <div class="header-icon">🤖</div>
            <div>
              <div class="header-title">KhaanaAI Assistant</div>
              <div class="header-sub">Smart Combos & Live Page Sync</div>
            </div>
          </div>
          <div class="header-actions">
            <button type="button" class="icon-btn" id="ai-clear-chat-btn" title="Clear chat history">🗑️ Clear</button>
            <button type="button" class="icon-btn" id="ai-reset-top" title="Reset page filters">Reset</button>
            <button type="button" class="icon-btn" id="ai-close-btn" title="Minimize">✕</button>
          </div>
        </div>

        <div class="profile-strip" id="ai-profile-strip" style="display: none;"></div>

        <div class="sync-toolbar" id="ai-sync-toolbar">
          <span id="ai-sync-label">Page synced</span>
          <div class="sync-toolbar-btns">
            <button type="button" class="mini-btn" id="ai-mode-toggle">Hide Out-of-Budget</button>
            <button type="button" class="mini-btn" id="ai-sync-reset">Reset</button>
          </div>
        </div>

        <div class="quick-chips" id="ai-quick-chips">
          <button type="button" class="q-chip" data-q="Best combos under ₹250">🔥 Best combos under ₹250</button>
          <button type="button" class="q-chip" data-q="Reorder my favorites">⭐ Reorder my favorites</button>
          <button type="button" class="q-chip" data-q="High-protein veg meals">💪 High-protein veg meals</button>
          <button type="button" class="q-chip" data-q="Spicy momos under ₹200">🥟 Momos ≤ ₹200</button>
        </div>

        <div class="messages" id="ai-messages"></div>

        <form class="input-bar" id="ai-form">
          <input type="text" class="chat-input" id="ai-input" placeholder="e.g. chicken combo under 400..." autocomplete="off" />
          <button type="submit" class="send-btn" id="ai-send-btn">Ask</button>
        </form>
      </div>

      <button type="button" class="fab" id="ai-fab" aria-label="Open KhaanaAI Food Assistant">
        <span>🤖</span>
        <span>KhaanaAI</span>
        <span class="fab-dot" id="ai-fab-dot"></span>
      </button>
    `;

    // Wire events
    shadowRoot.getElementById('ai-fab').addEventListener('click', () => {
      aiState.isOpen = !aiState.isOpen;
      renderChatUI();
      if (aiState.isOpen) {
        setTimeout(() => shadowRoot.getElementById('ai-input')?.focus(), 60);
      }
    });

    shadowRoot.getElementById('ai-close-btn').addEventListener('click', () => {
      aiState.isOpen = false;
      renderChatUI();
    });

    shadowRoot.getElementById('ai-clear-chat-btn').addEventListener('click', clearCustomerChatHistory);
    shadowRoot.getElementById('ai-reset-top').addEventListener('click', resetAIFilter);
    shadowRoot.getElementById('ai-sync-reset').addEventListener('click', resetAIFilter);
    shadowRoot.getElementById('ai-mode-toggle').addEventListener('click', () => {
      aiState.outOfBudgetMode = aiState.outOfBudgetMode === 'dim' ? 'hide' : 'dim';
      syncPageDOM();
      renderChatUI();
    });

    shadowRoot.querySelectorAll('.q-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        sendRecommendationQuery(chip.dataset.q);
      });
    });

    shadowRoot.getElementById('ai-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const input = shadowRoot.getElementById('ai-input');
      const val = input.value.trim();
      if (!val) return;
      input.value = '';
      sendRecommendationQuery(val);
    });

    renderChatUI();
  }

  function renderChatUI() {
    if (!shadowRoot) return;
    const panel = shadowRoot.getElementById('ai-panel');
    const fabDot = shadowRoot.getElementById('ai-fab-dot');
    const toolbar = shadowRoot.getElementById('ai-sync-toolbar');
    const syncLabel = shadowRoot.getElementById('ai-sync-label');
    const modeToggleBtn = shadowRoot.getElementById('ai-mode-toggle');
    const messagesEl = shadowRoot.getElementById('ai-messages');
    const sendBtn = shadowRoot.getElementById('ai-send-btn');
    const profileStrip = shadowRoot.getElementById('ai-profile-strip');
    const session = getCustomerSession();

    if (profileStrip) {
      if (session) {
        const pills = [`<span class="p-badge">👤 ${escapeHtml(session.user.name || 'Customer')}</span>`];
        if (aiState.profile?.savedBudget) pills.push(`<span class="p-badge">💰 Budget ≤ ₹${aiState.profile.savedBudget}</span>`);
        if (aiState.profile?.dietaryPreference === 'veg') pills.push(`<span class="p-badge">🥗 Veg</span>`);
        else if (aiState.profile?.dietaryPreference === 'nonveg') pills.push(`<span class="p-badge">🍗 Non-Veg</span>`);
        if (aiState.insights?.favoriteCuisines?.[0]) pills.push(`<span class="p-badge">❤️ ${escapeHtml(aiState.insights.favoriteCuisines[0])}</span>`);
        profileStrip.innerHTML = pills.join('');
        profileStrip.style.display = 'flex';
      } else {
        profileStrip.style.display = 'none';
      }
    }

    panel.classList.toggle('open', aiState.isOpen);
    fabDot.classList.toggle('active', Boolean(aiState.activeFilter));

    if (aiState.activeFilter) {
      toolbar.classList.add('active');
      const b = aiState.activeFilter.parsed?.maxBudget;
      syncLabel.textContent = b ? `Synced: ≤ ₹${b} (${aiState.activeFilter.matchingItemIdsSet.size} items)` : `Synced (${aiState.activeFilter.matchingItemIdsSet.size} items)`;
      modeToggleBtn.textContent = aiState.outOfBudgetMode === 'dim' ? 'Hide Out-of-Budget' : 'Dim Out-of-Budget';
    } else {
      toolbar.classList.remove('active');
    }

    sendBtn.disabled = aiState.isLoading;
    sendBtn.textContent = aiState.isLoading ? '...' : 'Ask';

    messagesEl.innerHTML = aiState.messages.map((m, mIdx) => {
      if (m.role === 'user') {
        return `<div class="msg user">${escapeHtml(m.text)}</div>`;
      }

      const combosHtml = (m.combos || []).length > 0
        ? `<div class="rec-section-title">🔥 Optimal Meal Combos</div>` +
          m.combos.map((c, cIdx) => `
            <div class="combo-card">
              <div class="combo-top">
                <span>${escapeHtml(c.restaurantName)}</span>
                <span class="combo-price">₹${c.totalPrice}</span>
              </div>
              <div class="combo-items">
                ${c.items.map((it) => `<span class="veg-dot ${it.isVeg ? 'veg' : 'nonveg'}"></span>${escapeHtml(it.name)} (₹${it.price})`).join(' + ')}
              </div>
              <div class="card-actions">
                <button type="button" class="add-one-btn" data-add-combo="${mIdx}:${cIdx}">+ Add Combo</button>
                <button type="button" class="view-rest-btn" data-open-rest="${escapeHtml(c.restaurantSlug)}">View Menu</button>
              </div>
            </div>
          `).join('')
        : '';

      const itemsHtml = (m.items || []).length > 0
        ? `<div class="rec-section-title">🍽️ Top Dish Matches</div>` +
          m.items.slice(0, 4).map((it, iIdx) => `
            <div class="item-card">
              <div class="combo-top">
                <span><span class="veg-dot ${it.isVeg ? 'veg' : 'nonveg'}"></span>${escapeHtml(it.name)}</span>
                <span class="combo-price">₹${it.price}</span>
              </div>
              <div class="combo-items">${escapeHtml(it.restaurantName)} • ${escapeHtml(it.fitLabel || 'Match')}</div>
              <div class="card-actions">
                <button type="button" class="add-one-btn" data-add-item="${mIdx}:${iIdx}">+ Add ₹${it.price}</button>
                <button type="button" class="view-rest-btn" data-open-rest="${escapeHtml(it.restaurantSlug)}">Open Restaurant</button>
              </div>
            </div>
          `).join('')
        : '';

      return `
        <div class="msg assistant">
          <div>${formatInlineMarkdown(m.text)}</div>
          ${combosHtml}
          ${itemsHtml}
        </div>
      `;
    }).join('');

    if (aiState.isLoading) {
      messagesEl.innerHTML += `<div class="msg assistant typing-msg"><span class="typing-dot"></span><span class="typing-dot"></span><span class="typing-dot"></span><span>Personalizing your picks…</span></div>`;
    }

    // Bind combo & item click actions
    messagesEl.querySelectorAll('[data-add-combo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [mIdx, cIdx] = btn.dataset.addCombo.split(':').map(Number);
        const combo = aiState.messages[mIdx]?.combos?.[cIdx];
        if (combo) addItemsToCart(combo.restaurantSlug, combo.items);
      });
    });

    messagesEl.querySelectorAll('[data-add-item]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const [mIdx, iIdx] = btn.dataset.addItem.split(':').map(Number);
        const item = aiState.messages[mIdx]?.items?.[iIdx];
        if (item) addItemsToCart(item.restaurantSlug, [item]);
      });
    });

    messagesEl.querySelectorAll('[data-open-rest]').forEach((btn) => {
      btn.addEventListener('click', () => {
        openRestaurantFromChat(btn.dataset.openRest);
      });
    });

    messagesEl.scrollTop = messagesEl.scrollHeight;
  }

  // ─── Boot & Strict Customer-Home-Only Visibility ───────────────────────────
  function isOverlayOrSecondaryViewOpen() {
    const homeActive = document.getElementById('page-home')?.classList.contains('active');
    if (!homeActive) return true;
    if (document.getElementById('cart-drawer')?.classList.contains('open')) return true;
    if (document.getElementById('cart-overlay')?.classList.contains('open')) return true;
    if (document.querySelector('.auth-modal.open, .auth-overlay.open, .modal.open')) return true;
    return false;
  }

  function syncRoleVisibility() {
    const host = document.getElementById('khaanahub-ai-root');
    if (!host) return;
    const session = getCustomerSession();

    if (!session) {
      host.style.display = 'none';
      aiState.isOpen = false;
      aiState.loadedUserId = null;
      aiState.messages = [];
      aiState.profile = { dietaryPreference: 'any', savedBudget: null, favoriteCuisines: [] };
      aiState.insights = { pastOrderCount: 0, favoriteDishNames: [], favoriteCuisines: [] };
      if (aiState.activeFilter) {
        aiState.activeFilter = null;
        clearPageSync();
      }
      const banner = document.getElementById('kh-ai-sync-banner');
      if (banner) banner.remove();
      renderChatUI();
      return;
    }

    if (aiState.loadedUserId !== session.userId) {
      loadCustomerChatHistory();
    }

    const blockedByViewOrModal = isOverlayOrSecondaryViewOpen();
    host.style.display = blockedByViewOrModal ? 'none' : '';
    const banner = document.getElementById('kh-ai-sync-banner');
    if (banner) {
      banner.style.display = blockedByViewOrModal ? 'none' : '';
    }
    if (blockedByViewOrModal && aiState.isOpen) {
      aiState.isOpen = false;
      renderChatUI();
    }
  }

  function init() {
    injectScopedSyncStyles();
    mountShadowWidget();
    setupDOMObservers();
    syncRoleVisibility();

    const visibilityObserver = new MutationObserver(syncRoleVisibility);
    document.querySelectorAll('.page, #cart-drawer, #cart-overlay, .auth-modal, .auth-overlay').forEach((el) => {
      visibilityObserver.observe(el, { attributes: true, attributeFilter: ['class'] });
    });

    window.addEventListener('kh:auth-changed', syncRoleVisibility);
    window.addEventListener('storage', syncRoleVisibility);
    window.addEventListener('popstate', syncRoleVisibility);
    window.addEventListener('hashchange', syncRoleVisibility);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
