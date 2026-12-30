/* ACTools — carrousel de captures d'écran et visionneuse plein écran.
   Sans dépendance, compatible avec la CSP du site (aucun script ni attribut style en ligne).
   Amélioration progressive : sans JavaScript, les captures restent affichées en grille.

   Utilisation (réutilisable avec n'importe quelle liste d'images) :
     <div class="gallery" data-carousel data-interval="5000" aria-label="…">
       <figure class="shot">
         <div class="window">[barre de fenêtre facultative]<img src="…" srcset="…" alt="…" width="…" height="…"></div>
         <figcaption><strong>Titre</strong> <span>Description</span></figcaption>
       </figure>
       …
     </div>

   Défilement automatique (5 s par défaut) tant que personne n'interagit ; en pause au survol, au focus,
   hors de l'écran et onglet masqué ; arrêté définitivement par une flèche, un indicateur, un glissement,
   un clic sur l'image ou l'ouverture de la visionneuse (le bouton Lecture le relance à la demande).
   Désactivé si le système demande de réduire les animations. */
(() => {
  'use strict';

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const PATHS = {
    prev: '<path d="m14.5 5.5-6.5 6.5 6.5 6.5"/>',
    next: '<path d="m9.5 5.5 6.5 6.5-6.5 6.5"/>',
    close: '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
    expand: '<path d="M14 4h6v6M10 20H4v-6M20 4l-6.5 6.5M4 20l6.5-6.5"/>',
    pause: '<path d="M9 6v12M15 6v12"/>',
    play: '<path d="M8 5.5v13l10.5-6.5z"/>',
    zoomIn: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8M10.5 7.5v6M7.5 10.5h6"/>',
    zoomOut: '<circle cx="10.5" cy="10.5" r="6.5"/><path d="m20 20-4.8-4.8M7.5 10.5h6"/>',
  };
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  function icon(name) {
    const svg = document.createElementNS(SVG_NS, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.innerHTML = PATHS[name];
    return svg;
  }

  function el(tag, attrs = {}, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value === null || value === undefined || value === false) continue;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else node.setAttribute(key, value === true ? '' : value);
    }
    node.append(...children.filter(Boolean));
    return node;
  }

  const wrap = (i, n) => ((i % n) + n) % n;
  const label = (prefix, slide) => (slide.title ? `${prefix} : ${slide.title}` : prefix);

  /** Met de côté src/srcset d'une image pour ne la charger qu'au besoin. */
  function defer(img) {
    if (!img.getAttribute('src')) return;
    img.dataset.src = img.getAttribute('src');
    if (img.hasAttribute('srcset')) { img.dataset.srcset = img.getAttribute('srcset'); img.removeAttribute('srcset'); }
    img.removeAttribute('src');
  }
  function load(img) {
    if (!img.dataset.src) return;
    if (img.dataset.srcset) img.setAttribute('srcset', img.dataset.srcset);
    img.setAttribute('src', img.dataset.src);
    delete img.dataset.src;
    delete img.dataset.srcset;
  }

  /** Défilement de la page bloqué pendant la visionneuse, sans décalage dû à la barre de défilement. */
  function lockScroll(on) {
    const html = document.documentElement;
    if (on) {
      html.style.setProperty('--scrollbar', `${Math.max(0, window.innerWidth - html.clientWidth)}px`);
      html.classList.add('is-locked');
    } else {
      html.classList.remove('is-locked');
    }
  }

  // ---------------------------------------------------------------- visionneuse plein écran (partagée)
  const Lightbox = {
    dialog: null,

    build() {
      if (this.dialog) return;
      this.img = el('img', { class: 'lightbox-img', alt: '', draggable: 'false' });
      this.stage = el('div', { class: 'lightbox-stage', tabindex: '-1' }, this.img);
      this.count = el('span', { class: 'lightbox-count', 'aria-hidden': 'true' });
      this.zoomBtn = el('button', { type: 'button', class: 'lightbox-btn', onclick: () => this.toggleZoom() });
      this.closeBtn = el('button', { type: 'button', class: 'lightbox-btn', 'aria-label': 'Fermer la visionneuse', title: 'Fermer (Échap)', onclick: () => this.dialog.close() }, icon('close'));
      this.prevBtn = el('button', { type: 'button', class: 'lightbox-arrow lightbox-prev', 'aria-label': 'Capture précédente', title: 'Précédente (←)', onclick: () => this.step(-1) }, icon('prev'));
      this.nextBtn = el('button', { type: 'button', class: 'lightbox-arrow lightbox-next', 'aria-label': 'Capture suivante', title: 'Suivante (→)', onclick: () => this.step(1) }, icon('next'));
      this.title = el('strong');
      this.desc = el('span');
      this.caption = el('p', { class: 'lightbox-caption', id: 'lightbox-caption' }, this.title, this.desc);
      this.live = el('p', { class: 'sr-only', 'aria-live': 'polite', 'aria-atomic': 'true' });
      this.dialog = el('dialog', { class: 'lightbox', 'aria-label': 'Visionneuse de captures', 'aria-describedby': 'lightbox-caption' },
        el('div', { class: 'lightbox-top' }, this.count, el('div', { class: 'lightbox-tools' }, this.zoomBtn, this.closeBtn)),
        this.stage, this.prevBtn, this.nextBtn, this.caption, this.live);
      document.body.append(this.dialog);

      this.dialog.addEventListener('close', () => this.closed());
      this.dialog.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey) return;
        if (this.zoomed && e.key.startsWith('Arrow')) return; // flèches : défilement de l'image agrandie
        if (e.key === 'ArrowLeft') { e.preventDefault(); this.step(-1); }
        else if (e.key === 'ArrowRight') { e.preventDefault(); this.step(1); }
      });
      this.img.addEventListener('load', () => { this.img.classList.remove('is-loading'); this.updateZoom(); });
      this.img.addEventListener('error', () => this.img.classList.remove('is-loading'));
      window.addEventListener('resize', () => { if (this.dialog.open) this.updateZoom(); });

      // Clic : sur l'image, agrandir à 100 % ; à côté, fermer. Glissement : image suivante ou précédente.
      // Image agrandie : glisser à la souris pour la déplacer (au doigt, défilement natif).
      let drag = null;
      this.stage.addEventListener('pointerdown', e => {
        if (e.button !== 0) return;
        drag = { x: e.clientX, y: e.clientY, left: this.stage.scrollLeft, top: this.stage.scrollTop, id: e.pointerId, moved: false, type: e.pointerType };
      });
      this.stage.addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (Math.abs(dx) > 6 || Math.abs(dy) > 6) drag.moved = true;
        if (this.zoomed && drag.type === 'mouse' && drag.moved) {
          this.stage.classList.add('is-panning');
          this.stage.scrollLeft = drag.left - dx;
          this.stage.scrollTop = drag.top - dy;
        }
      });
      const end = e => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag;
        drag = null;
        this.stage.classList.remove('is-panning');
        if (e.type !== 'pointerup') return;
        const dx = e.clientX - d.x, dy = e.clientY - d.y;
        if (!this.zoomed && Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.2) { this.step(dx < 0 ? 1 : -1); return; }
        if (d.moved) return;
        if (e.target === this.img) { if (this.zoomable || this.zoomed) this.toggleZoom(e); }
        else if (!this.zoomed) this.dialog.close();
      };
      this.stage.addEventListener('pointerup', end);
      this.stage.addEventListener('pointercancel', end);
    },

    open(carousel, index, opener) {
      if (typeof HTMLDialogElement !== 'function' || !HTMLDialogElement.prototype.showModal) {
        window.open(carousel.slides[index].full, '_blank', 'noopener');
        return;
      }
      this.build();
      this.carousel = carousel;
      this.slides = carousel.slides;
      this.opener = opener || document.activeElement;
      this.dialog.classList.toggle('is-single', this.slides.length < 2);
      lockScroll(true);
      this.dialog.showModal();
      this.show(index);
      this.closeBtn.focus();
    },

    show(i, announce = false) {
      const n = this.slides.length;
      this.index = wrap(i, n);
      const slide = this.slides[this.index];
      this.setZoom(false);
      if (this.img.getAttribute('src') !== slide.full) {
        this.img.classList.add('is-loading');
        this.img.src = slide.full;
        if (this.img.complete && this.img.naturalWidth) this.img.classList.remove('is-loading');
      }
      this.img.alt = slide.alt;
      this.title.textContent = slide.title;
      this.desc.textContent = slide.desc;
      this.caption.hidden = !slide.title && !slide.desc;
      this.count.textContent = n > 1 ? `${this.index + 1} / ${n}` : '';
      if (announce) this.live.textContent = `${label(`Capture ${this.index + 1} sur ${n}`, slide)}`;
      // Préchargement des voisines : la navigation reste instantanée.
      if (n > 1) for (const k of [1, -1]) new Image().src = this.slides[wrap(this.index + k, n)].full;
      this.updateZoom();
    },

    step(d) { if (this.slides.length > 1) this.show(this.index + d, true); },

    updateZoom() {
      const img = this.img;
      this.zoomable = !this.zoomed && img.naturalWidth > 0 && (img.naturalWidth > img.clientWidth * 1.12 || img.naturalHeight > img.clientHeight * 1.12);
      const show = this.zoomable || this.zoomed;
      this.zoomBtn.hidden = !show;
      this.zoomBtn.replaceChildren(icon(this.zoomed ? 'zoomOut' : 'zoomIn'));
      this.zoomBtn.setAttribute('aria-label', this.zoomed ? 'Ajuster à l’écran' : 'Afficher en taille réelle');
      this.zoomBtn.title = this.zoomed ? 'Ajuster à l’écran' : 'Taille réelle';
      this.stage.classList.toggle('is-zoomable', this.zoomable);
    },

    setZoom(on) {
      this.zoomed = on;
      this.stage.classList.toggle('is-zoomed', on);
      this.dialog?.classList.toggle('is-zoomed', on);
    },

    /** Taille réelle, centrée sur le point cliqué (ou le centre au clavier). */
    toggleZoom(e) {
      if (this.zoomed) { this.setZoom(false); this.updateZoom(); return; }
      const rect = this.img.getBoundingClientRect();
      const fx = e && e.clientX ? (e.clientX - rect.left) / rect.width : 0.5;
      const fy = e && e.clientY ? (e.clientY - rect.top) / rect.height : 0.5;
      this.setZoom(true);
      this.updateZoom();
      const s = this.stage;
      s.scrollLeft = this.img.offsetLeft + fx * this.img.offsetWidth - s.clientWidth / 2;
      s.scrollTop = this.img.offsetTop + fy * this.img.offsetHeight - s.clientHeight / 2;
      if (!e || !e.clientX) s.focus({ preventScroll: true });
    },

    closed() {
      this.setZoom(false);
      lockScroll(false);
      const carousel = this.carousel;
      if (!carousel) return;
      if (carousel.index !== this.index) carousel.go(this.index, { instant: true });
      // Focus rendu à l'élément d'origine, ou au bouton Agrandir de la capture affichée.
      const opener = this.opener;
      const target = opener && opener.isConnected && !opener.closest('[inert]') ? opener : carousel.slides[carousel.index].expand;
      target.focus({ preventScroll: true });
    },
  };

  // ---------------------------------------------------------------- carrousel
  class Carousel {
    constructor(root) {
      this.root = root;
      this.slides = [...root.children].filter(c => c.matches('figure')).map(f => this.read(f)).filter(Boolean);
      if (!this.slides.length) return;
      this.index = 0;
      this.interval = Math.max(2000, Number(root.dataset.interval) || 5000);
      this.playing = false;
      this.pauses = new Set();
      this.build();
      this.bind();
      this.show(0, { instant: true });
      this.setPlaying(!reducedMotion.matches && this.slides.length > 1);
      root.classList.add('is-ready');
    }

    read(figure) {
      const img = figure.querySelector('.window > img') || figure.querySelector('img');
      if (!img) return null;
      const caption = figure.querySelector('figcaption');
      const strong = caption && caption.querySelector('strong');
      const title = strong ? strong.textContent.trim() : '';
      const desc = caption ? caption.textContent.replace(title, '').trim().replace(/^[:·—-]\s*/, '') : '';
      return { figure, img, title, desc, alt: img.getAttribute('alt') || '', full: img.dataset.full || img.getAttribute('src') };
    }

    build() {
      const root = this.root, n = this.slides.length;
      root.classList.add('carousel');
      root.setAttribute('role', 'region');
      root.setAttribute('aria-roledescription', 'carrousel');
      if (!root.hasAttribute('aria-label') && !root.hasAttribute('aria-labelledby')) root.setAttribute('aria-label', 'Captures d’écran');
      root.style.setProperty('--interval', `${this.interval}ms`);
      const w = Number(this.slides[0].img.getAttribute('width')), h = Number(this.slides[0].img.getAttribute('height'));
      if (w > 0 && h > 0) { root.style.setProperty('--ratio', `${w} / ${h}`); root.style.setProperty('--ratio-num', (w / h).toFixed(4)); }

      this.viewport = el('div', { class: 'carousel-viewport' });
      this.slides.forEach((s, i) => {
        const fig = s.figure;
        fig.classList.add('carousel-slide');
        fig.setAttribute('role', 'group');
        fig.setAttribute('aria-roledescription', 'diapositive');
        fig.setAttribute('aria-label', label(`${i + 1} sur ${n}`, s));
        // Cadre aux proportions fixes : aucune image n'est déformée ni recadrée, aucun saut de mise en page.
        s.media = el('div', { class: 'carousel-media' });
        s.img.replaceWith(s.media);
        s.img.draggable = false;
        s.img.decoding = 'async';
        if (s.img.hasAttribute('srcset')) s.img.sizes = '(max-width: 1100px) 100vw, 1032px';
        s.expand = el('button', { type: 'button', class: 'carousel-expand', 'aria-label': label('Agrandir la capture', s), title: 'Agrandir', onclick: () => this.openLightbox(s.expand) }, icon('expand'));
        s.media.append(s.img, s.expand);
        const settle = () => s.media.classList.remove('is-loading');
        s.img.addEventListener('load', settle);
        s.img.addEventListener('error', settle);
        // Seules l'image affichée et ses voisines sont chargées ; les autres le seront au besoin.
        if (n > 2 && i > 1 && i < n - 1) defer(s.img);
        if (!(s.img.complete && s.img.naturalWidth)) s.media.classList.add('is-loading');
        fig.inert = true;
        fig.setAttribute('aria-hidden', 'true');
        this.viewport.append(fig);
      });

      const arrow = (dir, extra = '') => el('button', {
        type: 'button', class: `carousel-arrow carousel-${dir} ${extra}`.trim(),
        'aria-label': dir === 'prev' ? 'Capture précédente' : 'Capture suivante',
        onclick: () => { this.interact(); this.step(dir === 'prev' ? -1 : 1, { announce: true }); },
      }, icon(dir));
      this.stage = el('div', { class: 'carousel-stage' }, this.viewport, arrow('prev'), arrow('next'));
      this.dots = this.slides.map((s, i) => el('button', {
        type: 'button', class: 'carousel-dot', 'aria-label': label(`Capture ${i + 1}`, s),
        onclick: () => { this.interact(); this.go(i, { announce: true }); },
      }, el('span', { class: 'carousel-dot-bar' }, el('span', { class: 'carousel-dot-fill' }))));
      this.playBtn = el('button', { type: 'button', class: 'carousel-play', onclick: () => this.setPlaying(!this.playing, true) });
      this.count = el('span', { class: 'carousel-count', 'aria-hidden': 'true' });
      this.live = el('p', { class: 'sr-only', 'aria-live': 'polite', 'aria-atomic': 'true' });
      const controls = el('div', { class: 'carousel-controls' },
        arrow('prev', 'carousel-arrow-inline'), this.playBtn,
        el('div', { class: 'carousel-dots', role: 'group', 'aria-label': 'Choisir une capture' }, ...this.dots),
        this.count, arrow('next', 'carousel-arrow-inline'));
      root.replaceChildren(this.stage, controls, this.live);
      root.classList.toggle('is-single', n < 2);
    }

    bind() {
      const root = this.root;
      // Clavier : ← → (et Début / Fin) quand le focus est dans le carrousel.
      root.addEventListener('keydown', e => {
        if (e.altKey || e.ctrlKey || e.metaKey || this.slides.length < 2) return;
        const moves = { ArrowLeft: () => this.step(-1, { announce: true }), ArrowRight: () => this.step(1, { announce: true }), Home: () => this.go(0, { announce: true }), End: () => this.go(this.slides.length - 1, { announce: true }) };
        if (!moves[e.key]) return;
        e.preventDefault();
        this.interact();
        const onDot = this.dots.includes(document.activeElement);
        moves[e.key]();
        if (onDot) this.dots[this.index].focus();
      });
      // Pauses temporaires : survol à la souris, focus clavier, hors de l'écran, onglet masqué.
      root.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') this.pause('hover'); });
      root.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') this.resume('hover'); });
      root.addEventListener('focusin', () => this.pause('focus'));
      root.addEventListener('focusout', e => { if (!root.contains(e.relatedTarget)) this.resume('focus'); });
      document.addEventListener('visibilitychange', () => (document.hidden ? this.pause('hidden') : this.resume('hidden')));
      if ('IntersectionObserver' in window) {
        this.pause('offscreen');
        new IntersectionObserver(([entry]) => (entry.isIntersecting ? this.resume('offscreen') : this.pause('offscreen')), { threshold: 0.5 }).observe(root);
      }
      reducedMotion.addEventListener?.('change', () => { if (reducedMotion.matches) this.setPlaying(false); });
      // La barre de progression de l'indicateur actif rythme le défilement (elle se met en pause avec lui).
      root.addEventListener('animationend', e => {
        if (e.animationName === 'carousel-progress' && this.playing) this.step(1, { auto: true });
      });
      // Glisser (doigt ou souris) pour changer d'image ; un simple clic sur l'image l'agrandit.
      const vp = this.viewport;
      let drag = null;
      vp.addEventListener('pointerdown', e => {
        if (e.button !== 0 || e.target.closest('button')) return;
        drag = { x: e.clientX, y: e.clientY, dx: 0, id: e.pointerId, moved: false, t: performance.now() };
      });
      vp.addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
        if (!drag.moved) {
          if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { drag = null; return; } // défilement vertical de la page
          if (Math.abs(dx) < 8) return;
          drag.moved = true;
          vp.setPointerCapture?.(e.pointerId);
          root.classList.add('is-dragging');
          this.interact();
        }
        drag.dx = dx;
        if (this.slides.length > 1) this.slides[this.index].figure.style.transform = `translateX(${dx * 0.55}px)`;
      });
      const end = e => {
        if (!drag || e.pointerId !== drag.id) return;
        const d = drag;
        drag = null;
        root.classList.remove('is-dragging');
        this.slides[this.index].figure.style.transform = '';
        if (!d.moved) {
          if (e.type === 'pointerup' && e.target.closest('.carousel-media')) this.openLightbox(this.slides[this.index].expand);
          return;
        }
        const fast = Math.abs(d.dx) / Math.max(1, performance.now() - d.t) > 0.45;
        if (this.slides.length > 1 && (Math.abs(d.dx) > 60 || (fast && Math.abs(d.dx) > 24))) this.step(d.dx < 0 ? 1 : -1, { announce: true });
      };
      vp.addEventListener('pointerup', end);
      vp.addEventListener('pointercancel', end);
      vp.addEventListener('dragstart', e => e.preventDefault());
      // Flèches latérales centrées sur l'image (pas sur la légende).
      if ('ResizeObserver' in window) new ResizeObserver(() => this.placeArrows()).observe(this.stage);
    }

    placeArrows() {
      const media = this.slides[this.index].media;
      const y = media.getBoundingClientRect().top - this.stage.getBoundingClientRect().top + media.offsetHeight / 2;
      if (y > 0) this.root.style.setProperty('--arrow-y', `${Math.round(y)}px`);
    }

    go(i, opts = {}) {
      const n = this.slides.length;
      const target = wrap(i, n);
      if (target === this.index && !opts.instant) return;
      this.show(target, { dir: target > this.index ? 1 : -1, ...opts });
    }

    step(d, opts = {}) { this.go(this.index + d, { ...opts, dir: d }); }

    show(i, { dir = 1, instant = false, announce = false } = {}) {
      const n = this.slides.length;
      const prev = this.slides[this.index], next = this.slides[i];
      const hadFocus = prev !== next && prev.figure.contains(document.activeElement);
      if (prev !== next) {
        prev.figure.classList.remove('is-active');
        prev.figure.dataset.out = dir > 0 ? 'left' : 'right';
        prev.figure.inert = true;
        prev.figure.setAttribute('aria-hidden', 'true');
      }
      const fig = next.figure;
      delete fig.dataset.out;
      if (!instant) {
        // L'image entrante part du côté d'où l'on vient, sans animation, puis glisse en place.
        fig.classList.add('no-anim', dir > 0 ? 'from-right' : 'from-left');
        void fig.offsetWidth;
        fig.classList.remove('no-anim', 'from-right', 'from-left');
      }
      fig.classList.add('is-active');
      fig.inert = false;
      fig.removeAttribute('aria-hidden');
      this.index = i;
      load(next.img);
      if (n > 1) { load(this.slides[wrap(i + 1, n)].img); load(this.slides[wrap(i - 1, n)].img); }
      this.dots.forEach((d, k) => (k === i ? d.setAttribute('aria-current', 'true') : d.removeAttribute('aria-current')));
      this.count.textContent = `${i + 1} / ${n}`;
      if (announce) this.live.textContent = label(`Capture ${i + 1} sur ${n}`, next);
      if (hadFocus) next.expand.focus({ preventScroll: true });
      this.placeArrows();
    }

    setPlaying(on, byUser = false) {
      this.playing = Boolean(on) && this.slides.length > 1;
      this.root.classList.toggle('is-playing', this.playing);
      if (byUser && this.playing) { this.pauses.delete('hover'); this.pauses.delete('focus'); this.syncPause(); }
      this.playBtn.replaceChildren(icon(this.playing ? 'pause' : 'play'));
      const text = this.playing ? 'Mettre en pause le défilement automatique' : 'Lancer le défilement automatique';
      this.playBtn.setAttribute('aria-label', text);
      this.playBtn.title = this.playing ? 'Pause' : 'Lecture';
    }

    /** Interaction volontaire : l'utilisateur garde la main, le défilement ne reprend pas tout seul. */
    interact() { if (this.playing) this.setPlaying(false); }

    pause(reason) { this.pauses.add(reason); this.syncPause(); }
    resume(reason) { this.pauses.delete(reason); this.syncPause(); }
    syncPause() { this.root.classList.toggle('is-paused', this.pauses.size > 0); }

    openLightbox(opener) {
      this.interact();
      Lightbox.open(this, this.index, opener);
    }
  }

  // Styles absents ou périmés (cache du navigateur) : ne rien transformer, la grille d'origine reste lisible.
  const styled = root => getComputedStyle(root).getPropertyValue('--carousel-css').trim() === '2';
  const init = () => document.querySelectorAll('[data-carousel]').forEach(root => { if (!root.classList.contains('carousel') && styled(root)) new Carousel(root); });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
