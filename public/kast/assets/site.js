(() => {
  "use strict";

  function initialize() {
    const sections = Array.from(document.querySelectorAll("section.slide[id]"));
    if (!sections.length) return;
    const header = document.querySelector(".site-header");
    const progress = document.getElementById("reading-progress");
    const menu = document.getElementById("site-menu");
    const menuButton = document.querySelector("[data-menu]");
    const card = document.querySelector("[data-kast-card]");
    const filmDialog = document.getElementById("film-dialog");
    const film = document.getElementById("brand-film");
    const filmClose = filmDialog?.querySelector("[data-film-close]");
    const showroom = document.querySelector(".showroom");
    const scene = document.getElementById("pass-scene");
    const passButton = showroom?.querySelector("[data-pass]");
    const views = Array.from(showroom?.querySelectorAll("[data-view]") || []);
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const navigation = Array.from(header?.querySelectorAll('a[href^="#"]') || []);
    const root = document.documentElement;
    let scrollFrame = 0;
    let current = null;
    let cardVisible = false;
    let cardNear = false;
    let cardRequested = false;
    let cardActive = null;
    let passRound = 0;
    let passTimer = 0;
    let menuOpen = false;
    let filmTrigger = null;

    function loadCard() {
      if (!card || !cardNear || cardRequested || motion.matches || document.hidden || window.KastCard) return;
      cardRequested = true;
      const bundle = document.createElement("script");
      bundle.src = card.dataset.cardScript || "assets/kast-card.js";
      bundle.async = true;
      bundle.addEventListener("load", () => {
        cardActive = null;
        updateCard();
      }, { once: true });
      document.head.appendChild(bundle);
    }

    function updateCard() {
      loadCard();
      const active = cardVisible && !document.hidden && !motion.matches && !filmDialog?.open;
      if (window.KastCard && cardActive !== active) {
        cardActive = active;
        window.KastCard?.setActive(active);
      }
    }

    function updateLocation() {
      scrollFrame = 0;
      const viewport = window.innerHeight;
      const documentHeight = (document.scrollingElement || root).scrollHeight;
      const distance = Math.max(0, documentHeight - viewport);
      const fraction = distance ? Math.min(1, Math.max(0, window.scrollY / distance)) : 1;
      if (progress) {
        progress.style.transform = "scaleX(" + fraction + ")";
        progress.style.setProperty("--progress", String(fraction));
        if (progress.getAttribute("role") === "progressbar") {
          progress.setAttribute("aria-valuenow", String(Math.round(fraction * 100)));
        }
      }
      const cue = viewport * 0.12;
      let active = sections[0];
      for (const section of sections) {
        if (section.getBoundingClientRect().top > cue) break;
        active = section;
      }
      if (distance && fraction >= 0.999) active = sections[sections.length - 1];
      if (active === current) return;
      current = active;
      if (header) header.dataset.theme = active.dataset.theme || (active.classList.contains("dark") ? "dark" : "light");
      for (const anchor of navigation) {
        if (anchor.hash === "#" + active.id) anchor.setAttribute("aria-current", "location");
        else anchor.removeAttribute("aria-current");
      }
    }

    function queueLocationUpdate() {
      if (!scrollFrame) scrollFrame = requestAnimationFrame(updateLocation);
    }

    function toggleMenu(open, returnFocus = false) {
      if (!menu || !menuButton) return;
      menuOpen = open;
      menu.hidden = !open;
      menuButton.setAttribute("aria-expanded", String(open));
      if (header) header.classList.toggle("menu-open", open);
      if (open) menu.querySelector("a[href],button")?.focus({ preventScroll: true });
      else if (returnFocus) menuButton.focus({ preventScroll: true });
    }

    if (menu && menuButton) {
      menuButton.setAttribute("aria-controls", menu.id);
      toggleMenu(false);
      menuButton.addEventListener("click", () => toggleMenu(!menuOpen, menuOpen));
      document.addEventListener("keydown", event => {
        if (event.key !== "Escape" || !menuOpen) return;
        event.preventDefault();
        toggleMenu(false, true);
      });
      document.addEventListener("click", event => {
        if (!menuOpen || menuButton.contains(event.target)) return;
        if (!menu.contains(event.target) || event.target.closest("a[href]")) toggleMenu(false);
      });
      menu.addEventListener("focusout", event => {
        if (event.relatedTarget && !menu.contains(event.relatedTarget) && !menuButton.contains(event.relatedTarget)) {
          toggleMenu(false);
        }
      });
    }

    if (filmDialog && film) {
      function showFilm(trigger) {
        if (filmDialog.open) return;
        filmTrigger = trigger;
        filmDialog.showModal();
        document.body.classList.add("film-open");
        filmClose?.focus({ preventScroll: true });
        for (const source of [film, ...film.querySelectorAll("source[data-src]")]) {
          if (source.dataset.src && !source.hasAttribute("src")) source.src = source.dataset.src;
        }
        if (film.networkState === HTMLMediaElement.NETWORK_EMPTY) film.load();
        film.controls = true;
        // Browsers can require a second tap to play video. Native controls stay available.
        film.play().catch(() => {});
        updateCard();
      }
      for (const trigger of document.querySelectorAll("[data-film]")) {
        trigger.setAttribute("aria-haspopup", "dialog");
        trigger.setAttribute("aria-controls", filmDialog.id);
        trigger.addEventListener("click", event => {
          event.preventDefault();
          showFilm(trigger);
        });
      }
      filmClose?.addEventListener("click", () => filmDialog.close());
      filmDialog.addEventListener("close", () => {
        film.pause();
        document.body.classList.remove("film-open");
        if (filmTrigger?.isConnected) filmTrigger.focus({ preventScroll: true });
        filmTrigger = null;
        updateCard();
      });
      filmDialog.addEventListener("click", event => {
        if (event.target !== filmDialog) return;
        const rect = filmDialog.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) filmDialog.close();
      });
    }

    function showAngle(angle, running = false) {
      if (!showroom) return;
      showroom.dataset.angle = angle;
      for (const button of views) {
        button.setAttribute("aria-pressed", String(!running && button.dataset.view === angle));
      }
      passButton?.setAttribute("aria-pressed", String(running));
    }

    function stopPass() {
      passRound++;
      clearTimeout(passTimer);
      scene?.classList.remove("running");
      if (showroom) showAngle(showroom.dataset.angle || "profile");
    }

    function startPass() {
      if (!scene || !showroom) return;
      stopPass();
      const round = passRound;
      void scene.offsetWidth;
      scene.classList.add("running");
      showAngle(showroom.dataset.angle, true);
      const finish = () => { if (round === passRound) stopPass(); };
      const travel = scene.querySelector(".car-pass");
      const animations = travel?.getAnimations?.().filter(animation => {
        const end = animation.effect?.getComputedTiming().endTime;
        return Number.isFinite(end) && end > 0;
      }) || [];
      if (animations.length) {
        Promise.allSettled(animations.map(animation => animation.finished)).then(finish);
      } else {
        passTimer = setTimeout(finish, motion.matches ? 1000 : 4500);
      }
    }

    if (showroom) {
      showAngle(showroom.dataset.angle === "hood" ? "hood" : "profile");
      for (const button of views) {
        button.addEventListener("click", () => {
          stopPass();
          showAngle(button.dataset.view === "hood" ? "hood" : "profile");
        });
      }
      passButton?.addEventListener("click", startPass);
    }

    function setMotionPreference() {
      root.style.scrollBehavior = motion.matches ? "auto" : "smooth";
      if (motion.matches && scene?.classList.contains("running")) stopPass();
      updateCard();
    }

    // Anchors, history, wheel, touch and keyboard scrolling remain native.
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        const visible = entry.isIntersecting && entry.intersectionRect.height > 0;
        if (entry.target === card) {
          cardVisible = visible;
          updateCard();
        } else if (visible) {
          entry.target.classList.add("in-view");
        } else if (entry.target === showroom && scene?.classList.contains("running")) {
          stopPass();
        }
      }
    }, { threshold: [0, 0.001] });
    for (const section of sections) observer.observe(section);
    if (card) {
      observer.observe(card);
      const preload = new IntersectionObserver(entries => {
        cardNear = entries.some(entry => entry.isIntersecting);
        loadCard();
        if (cardRequested || window.KastCard) preload.disconnect();
      }, { rootMargin: "250px 0px" });
      preload.observe(card);
    }

    if (progress) {
      progress.style.transformOrigin = "left center";
      if (progress.getAttribute("role") === "progressbar") {
        progress.setAttribute("aria-valuemin", "0");
        progress.setAttribute("aria-valuemax", "100");
      }
    }
    window.addEventListener("scroll", queueLocationUpdate, { passive: true });
    window.addEventListener("resize", () => {
      if (menuOpen) {
        const focusInPanel = menu.contains(document.activeElement);
        toggleMenu(false, focusInPanel && Boolean(menuButton.getClientRects().length));
      }
      queueLocationUpdate();
    });
    window.addEventListener("load", queueLocationUpdate, { once: true });
    document.addEventListener("visibilitychange", () => {
      if (document.hidden && scene?.classList.contains("running")) stopPass();
      updateCard();
    });
    motion.addEventListener("change", setMotionPreference);
    setMotionPreference();
    updateLocation();
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", initialize, { once: true });
  else initialize();
})();
