// Eve Machine download site. No build step, no dependencies: everything here is optional polish
// on top of a page that reads fine with JavaScript off (the Download button is a plain link).
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;
  root.classList.add('js');
  if (reduce) root.classList.add('reduce');

  function $(sel, el) { return (el || doc).querySelector(sel); }
  function $$(sel, el) { return Array.prototype.slice.call((el || doc).querySelectorAll(sel)); }
  function clamp(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  // ---- Reveal on scroll -------------------------------------------------------------------
  // .reveal starts hidden (only once .js is on <html>) and gets .in the first time it shows.
  (function reveal() {
    var items = $$('.reveal');
    if (!hasIO || reduce) { items.forEach(function (el) { el.classList.add('in'); }); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('in');
        io.unobserve(e.target);
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    items.forEach(function (el) { io.observe(el); });
  })();

  // ---- Scroll-linked progress -------------------------------------------------------------
  // Every [data-scroll] element gets two custom properties while it is near the viewport:
  //   --p  0 when its top reaches the bottom of the window, 1 when its bottom leaves the top
  //   --e  0 at the same start, 1 once its top has risen to 30% of the window ("has arrived")
  // The CSS turns those into transforms. Nothing is set under reduced motion.
  (function scrollLinked() {
    var bar = $('.progress');
    var tracked = $$('[data-scroll]');
    var near = [];
    var ticking = false;

    function update() {
      ticking = false;
      var vh = window.innerHeight;
      if (bar) {
        var max = doc.documentElement.scrollHeight - vh;
        bar.style.transform = 'scaleX(' + (max > 0 ? clamp(window.scrollY / max) : 0) + ')';
      }
      root.classList.toggle('scrolled', window.scrollY > 8);
      if (reduce) return;
      for (var i = 0; i < near.length; i++) {
        var el = near[i];
        var r = el.getBoundingClientRect();
        el.style.setProperty('--p', clamp((vh - r.top) / (vh + r.height)).toFixed(4));
        el.style.setProperty('--e', clamp((vh - r.top) / (vh * 0.7)).toFixed(4));
      }
    }
    function request() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }

    if (hasIO && !reduce) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) {
          var at = near.indexOf(e.target);
          if (e.isIntersecting && at < 0) near.push(e.target);
          else if (!e.isIntersecting && at >= 0) near.splice(at, 1);
        });
        request();
      }, { rootMargin: '20% 0px 20% 0px' });
      tracked.forEach(function (el) { io.observe(el); });
    }
    window.addEventListener('scroll', request, { passive: true });
    window.addEventListener('resize', request);
    update();
  })();

  // ---- Section links in the top bar -------------------------------------------------------
  (function navSpy() {
    var links = $$('.nav-links a[href^="#"]');
    if (!hasIO || !links.length) return;
    var byId = {};
    links.forEach(function (a) { byId[a.getAttribute('href').slice(1)] = a; });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        links.forEach(function (a) { a.classList.remove('on'); });
        var a = byId[e.target.id];
        if (a) {
          a.classList.add('on');
          var bar = a.parentNode;
          if (bar.scrollWidth > bar.clientWidth) bar.scrollTo({ left: a.offsetLeft - bar.clientWidth / 2 + a.offsetWidth / 2, behavior: reduce ? 'auto' : 'smooth' });
        }
      });
    }, { rootMargin: '-45% 0px -50% 0px' });
    Object.keys(byId).forEach(function (id) { var s = doc.getElementById(id); if (s) io.observe(s); });
  })();

  // ---- Starfields (hero, floating-tools scene, closing call) -------------------------------
  $$('.stars').forEach(function starfield(canvas) {
    if (!canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    var stars = [], w = 0, h = 0, dpr = 1, running = false, last = 0;

    function seed() {
      var count = Math.round(Math.min(420, (w * h) / 4200));
      stars = [];
      for (var i = 0; i < count; i++) {
        stars.push({
          x: Math.random() * w, y: Math.random() * h,
          z: 0.15 + Math.random() * 0.85,          // depth: near stars are bigger and move more
          tw: Math.random() * Math.PI * 2,         // twinkle phase
          warm: Math.random() < 0.12,
        });
      }
    }
    function resize() {
      var r = canvas.getBoundingClientRect();
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = Math.max(1, r.width); h = Math.max(1, r.height);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      seed();
      draw(0);
    }
    function draw(dt) {
      ctx.clearRect(0, 0, w, h);
      var cx = w / 2, cy = h * 0.42;
      for (var i = 0; i < stars.length; i++) {
        var s = stars[i];
        if (dt) {
          // Drift slowly outwards from a point behind the headline, as if flying forward.
          var dx = s.x - cx, dy = s.y - cy;
          var v = 0.000018 * dt * (0.3 + s.z * s.z * 2.2);
          s.x += dx * v; s.y += dy * v; s.tw += dt * 0.0012 * (0.4 + s.z);
          if (s.x < -4 || s.x > w + 4 || s.y < -4 || s.y > h + 4) {
            s.x = cx + (Math.random() - 0.5) * w * 0.5; s.y = cy + (Math.random() - 0.5) * h * 0.5; s.z = 0.15 + Math.random() * 0.85;
          }
        }
        var a = (0.25 + 0.75 * s.z) * (0.72 + 0.28 * Math.sin(s.tw));
        ctx.globalAlpha = a;
        ctx.fillStyle = s.warm ? '#ffc2ad' : '#cfe3ff';
        var size = 0.5 + s.z * 1.25;
        ctx.beginPath(); ctx.arc(s.x, s.y, size, 0, 6.2832); ctx.fill();
      }
      ctx.globalAlpha = 1;
    }
    function frame(t) {
      if (!running) return;
      var dt = last ? Math.min(60, t - last) : 16;
      last = t;
      draw(dt);
      requestAnimationFrame(frame);
    }
    function setRunning(on) {
      if (reduce || on === running) return;
      running = on; last = 0;
      if (on) requestAnimationFrame(frame);
    }

    resize();
    var pending = 0;
    window.addEventListener('resize', function () { clearTimeout(pending); pending = setTimeout(resize, 150); });
    if (hasIO) new IntersectionObserver(function (e) { setRunning(e[0].isIntersecting && !doc.hidden); }).observe(canvas);
    else setRunning(true);
    doc.addEventListener('visibilitychange', function () {
      var r = canvas.getBoundingClientRect();
      setRunning(!doc.hidden && r.bottom > 0 && r.top < window.innerHeight);
    });
  });

  // ---- Highlights carousel ----------------------------------------------------------------
  (function carousel() {
    $$('.carousel').forEach(function (car) {
      var track = $('.track', car);
      var slides = $$('.slide', car);
      var dotsEl = $('.dots', car);
      var playBtn = $('.play', car);
      if (!track || !slides.length) return;
      var index = 0, timer = 0, inView = false, hovering = false;
      var playing = !reduce;
      var HOLD = 5200;

      var dots = slides.map(function (_, i) {
        var b = doc.createElement('button');
        b.type = 'button'; b.className = 'dot';
        b.setAttribute('aria-label', 'Show highlight ' + (i + 1) + ' of ' + slides.length);
        b.innerHTML = '<span></span>';
        b.addEventListener('click', function () { go(i, true); });
        if (dotsEl) dotsEl.appendChild(b);
        return b;
      });

      function mark() {
        slides.forEach(function (s, i) { s.classList.toggle('on', i === index); });
        dots.forEach(function (d, i) {
          d.classList.toggle('on', i === index);
          d.classList.remove('run');
          if (i === index) d.setAttribute('aria-current', 'true'); else d.removeAttribute('aria-current');
        });
        if (playing && inView && !hovering) { void dots[index].offsetWidth; dots[index].classList.add('run'); }
      }
      function go(i, user) {
        index = (i + slides.length) % slides.length;
        var s = slides[index];
        track.scrollTo({ left: s.offsetLeft - (track.clientWidth - s.offsetWidth) / 2, behavior: reduce ? 'auto' : 'smooth' });
        mark();
        if (user) schedule();
      }
      function schedule() {
        clearTimeout(timer);
        mark();
        if (playing && inView && !hovering) timer = setTimeout(function () { go(index + 1); schedule(); }, HOLD);
      }
      function setPlaying(on) {
        playing = on;
        if (playBtn) {
          playBtn.classList.toggle('paused', !on);
          playBtn.setAttribute('aria-label', on ? 'Pause the highlights' : 'Play the highlights');
        }
        schedule();
      }

      // Follow manual scrolling (touch, trackpad): the slide nearest the middle is current.
      var settle = 0;
      track.addEventListener('scroll', function () {
        clearTimeout(settle);
        settle = setTimeout(function () {
          var mid = track.scrollLeft + track.clientWidth / 2, best = 0, bestD = Infinity;
          slides.forEach(function (s, i) {
            var d = Math.abs(s.offsetLeft + s.offsetWidth / 2 - mid);
            if (d < bestD) { bestD = d; best = i; }
          });
          if (best !== index) { index = best; schedule(); }
        }, 120);
      }, { passive: true });

      var prev = $('.prev', car), next = $('.next', car);
      if (prev) prev.addEventListener('click', function () { go(index - 1, true); });
      if (next) next.addEventListener('click', function () { go(index + 1, true); });
      if (playBtn) playBtn.addEventListener('click', function () { setPlaying(!playing); });
      car.addEventListener('mouseenter', function () { hovering = true; schedule(); });
      car.addEventListener('mouseleave', function () { hovering = false; schedule(); });
      car.addEventListener('focusin', function () { hovering = true; schedule(); });
      car.addEventListener('focusout', function () { hovering = false; schedule(); });
      car.addEventListener('keydown', function (e) {
        if (e.key === 'ArrowLeft') { go(index - 1, true); e.preventDefault(); }
        if (e.key === 'ArrowRight') { go(index + 1, true); e.preventDefault(); }
      });
      if (hasIO) new IntersectionObserver(function (e) { inView = e[0].isIntersecting; schedule(); }, { threshold: 0.5 }).observe(car);
      else inView = true;
      setPlaying(playing);
    });
  })();

  // ---- Sticky stories: the picture changes as the steps scroll past -----------------------
  (function stories() {
    $$('.story').forEach(function (story) {
      var steps = $$('.step', story);
      var frames = $$('.stage .frame', story);
      var pips = $$('.stage .pip', story);
      function activate(i) {
        steps.forEach(function (s, n) { s.classList.toggle('on', n === i); });
        frames.forEach(function (f, n) { f.classList.toggle('on', n === i); });
        pips.forEach(function (p, n) { p.classList.toggle('on', n === i); });
      }
      activate(0);
      if (!hasIO) return;
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (e) { if (e.isIntersecting) activate(steps.indexOf(e.target)); });
      }, { rootMargin: '-48% 0px -48% 0px' });
      steps.forEach(function (s) { io.observe(s); });
    });
  })();

  // ---- Numbers that count up --------------------------------------------------------------
  (function counters() {
    var items = $$('[data-count]');
    if (!items.length) return;
    function fmt(el, v) {
      var d = parseInt(el.getAttribute('data-decimals') || '0', 10);
      el.textContent = (el.getAttribute('data-prefix') || '') + v.toFixed(d) + (el.getAttribute('data-suffix') || '');
    }
    function run(el) {
      var to = parseFloat(el.getAttribute('data-count'));
      var from = parseFloat(el.getAttribute('data-from') || '0');
      var start = 0, dur = 1500;
      function tick(t) {
        if (!start) start = t;
        var k = clamp((t - start) / dur);
        fmt(el, from + (to - from) * (1 - Math.pow(1 - k, 4)));
        if (k < 1) requestAnimationFrame(tick);
      }
      requestAnimationFrame(tick);
    }
    if (!hasIO || reduce) return; // the HTML already holds the final numbers
    items.forEach(function (el) { fmt(el, parseFloat(el.getAttribute('data-from') || '0')); });
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        io.unobserve(e.target);
        run(e.target);
      });
    }, { threshold: 0.6 });
    items.forEach(function (el) { io.observe(el); });
  })();

  // ---- Search views demo: types a few searches into a copy of the app's palette -----------
  (function paletteDemo() {
    var el = $('.palette');
    if (!el) return;
    var typed = $('.palette-typed', el);
    var ghost = $('.palette-ghost', el);
    var list = $('.palette-results', el);
    // The searches and what the app really answers after each keystroke (taken from the app's
    // own matcher): { entries: [[title, tab, description]], empty: [entry…], runs: [{ q, steps }] },
    // where steps[n - 1] lists the top entries once n letters are typed.
    var data;
    try { data = JSON.parse($('#palette-script').textContent); } catch (err) { return; }
    if (!typed || !list || !data || !data.runs || !data.runs.length) return;
    var script = data.runs;

    function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
    function rows(ids, picked) {
      list.innerHTML = ids.map(function (id, i) {
        var r = data.entries[id];
        return '<div class="palette-row' + (i === 0 ? ' on' : '') + (i === 0 && picked ? ' picked' : '') + '">' +
          '<span class="palette-ico" aria-hidden="true"></span>' +
          '<span class="palette-text"><span class="palette-title">' + esc(r[0]) + (r[1] ? ' <em>' + esc(r[1]) + '</em>' : '') + '</span>' +
          '<span class="palette-desc">' + esc(r[2]) + '</span></span>' +
          (i === 0 ? '<kbd>Enter</kbd>' : '') + '</div>';
      }).join('');
    }
    function show(item, n, picked) {
      var q = item.q.slice(0, n);
      var ids = n ? item.steps[n - 1] : data.empty;
      var top = data.entries[ids[0]][0];
      typed.textContent = q;
      ghost.textContent = n && top.toLowerCase().indexOf(q.toLowerCase()) === 0 ? top.slice(q.length) : '';
      rows(ids, picked);
    }
    if (reduce || !hasIO) { show(script[0], script[0].q.length, false); return; }

    var at = 0, n = 0, timer = 0, visible = false, phase = 'type';
    function step() {
      var item = script[at];
      var wait;
      if (phase === 'type') {
        n++;
        show(item, n, false);
        wait = 70 + Math.random() * 90;
        if (n >= item.q.length) { phase = 'hold'; wait = 1100; }
      } else if (phase === 'hold') {
        show(item, n, true);
        phase = 'clear'; wait = 1300;
      } else {
        at = (at + 1) % script.length; n = 0; phase = 'type';
        show(script[at], 0, false);
        wait = 700;
      }
      timer = setTimeout(function () { if (visible) step(); }, wait);
    }
    show(script[0], 0, false);
    new IntersectionObserver(function (e) {
      var now = e[0].isIntersecting;
      if (now && !visible) { visible = true; clearTimeout(timer); step(); }
      else if (!now) { visible = false; clearTimeout(timer); }
    }, { threshold: 0.35 }).observe(el);
  })();

  // ---- Cards light up under the pointer ---------------------------------------------------
  (function spotlight() {
    if (reduce || !window.matchMedia('(hover: hover)').matches) return;
    $$('.card, .tile').forEach(function (card) {
      card.addEventListener('pointermove', function (e) {
        var r = card.getBoundingClientRect();
        card.style.setProperty('--mx', (e.clientX - r.left) + 'px');
        card.style.setProperty('--my', (e.clientY - r.top) + 'px');
      });
    });
  })();

  // ---- Click a screenshot to see it full size ---------------------------------------------
  (function lightbox() {
    var dialog = $('#zoom');
    if (!dialog || typeof dialog.showModal !== 'function') return; // the links still open the image
    var img = $('img', dialog);
    var cap = $('.zoom-caption', dialog);
    doc.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[data-zoom]') : null;
      if (!a || e.ctrlKey || e.metaKey || e.shiftKey || e.button) return;
      e.preventDefault();
      var thumb = $('img', a);
      img.src = a.getAttribute('href');
      img.alt = thumb ? thumb.alt : '';
      cap.textContent = a.getAttribute('data-zoom') || '';
      dialog.classList.remove('tall');
      dialog.showModal();
      dialog.scrollTop = 0;
    });
    // A picture much taller than it is wide scrolls inside the dialog instead of shrinking.
    img.addEventListener('load', function () {
      dialog.classList.toggle('tall', img.naturalHeight > img.naturalWidth * 1.15);
    });
    dialog.addEventListener('click', function () { dialog.close(); });
    dialog.addEventListener('close', function () { img.removeAttribute('src'); });
  })();

  // ---- Latest release: version, date, checksum and notes from GitHub ----------------------
  // The page works without it: the Download buttons always point at the newest release's
  // EveMachine-Setup.exe.
  (function release() {
    var API = 'https://api.github.com/repos/PeytonSch/EveMachine-releases/releases/latest';
    var RELEASES = 'https://github.com/PeytonSch/EveMachine-releases/releases';
    var notesEl = doc.getElementById('notes');
    var moreBtn = doc.getElementById('notes-more');

    function esc(s) {
      return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    }
    function inline(s) {
      return esc(s)
        .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
        .replace(/`([^`]+)`/g, '<code>$1</code>')
        .replace(/\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g, '<a href="$2">$1</a>');
    }
    // Just enough Markdown for CHANGELOG.md sections: headings, bullets, paragraphs.
    function renderNotes(md) {
      var out = [], inList = false;
      md.replace(/\r/g, '').split('\n').forEach(function (line) {
        var t = line.trim();
        var bullet = /^[-*]\s+(.*)$/.exec(t);
        if (bullet) {
          if (!inList) { out.push('<ul>'); inList = true; }
          out.push('<li>' + inline(bullet[1]) + '</li>');
          return;
        }
        if (inList) { out.push('</ul>'); inList = false; }
        var heading = /^#{1,6}\s+(.*)$/.exec(t);
        if (heading) out.push('<h3>' + inline(heading[1]) + '</h3>');
        else if (t) out.push('<p>' + inline(t) + '</p>');
      });
      if (inList) out.push('</ul>');
      return out.join('');
    }
    function showNotesFallback() {
      if (notesEl) notesEl.innerHTML = '<p class="loading">Release notes are on the <a href="' + RELEASES + '">releases page</a>.</p>';
    }
    if (moreBtn && notesEl) {
      moreBtn.addEventListener('click', function () {
        var open = notesEl.classList.toggle('open');
        moreBtn.textContent = open ? 'Show less' : 'Show all the notes';
        moreBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
        if (!open) notesEl.scrollIntoView({ block: 'nearest' });
      });
    }
    if (!window.fetch) { showNotesFallback(); return; }

    fetch(API, { headers: { Accept: 'application/vnd.github+json' } })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (rel) {
        var version = String(rel.tag_name || '').replace(/^v/, '');
        var date = rel.published_at ? new Date(rel.published_at).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' }) : '';
        var assets = rel.assets || [];
        var installer = assets.filter(function (a) { return a.name === 'EveMachine-Setup.exe'; })[0];
        var sizeMb = installer ? Math.round(installer.size / 1048576) + ' MB' : '';

        if (version) {
          $$('[data-release="meta"]').forEach(function (el) {
            el.innerHTML = '<strong>Version ' + esc(version) + '</strong>' + (date ? ' · ' + esc(date) : '') +
              (sizeMb ? ' · ' + sizeMb : '') + ' · Windows 10 and 11, 64-bit · Free';
          });
          $$('[data-release="version"]').forEach(function (el) { el.textContent = 'v' + version; el.hidden = false; });
          var title = doc.getElementById('notes-title');
          if (title) title.textContent = 'Eve Machine ' + version + (date ? ', released ' + date : '') + '.';
        }
        if (installer && typeof installer.digest === 'string' && installer.digest.indexOf('sha256:') === 0) {
          doc.getElementById('checksum-file').textContent = installer.name;
          doc.getElementById('checksum').textContent = installer.digest.slice(7).toUpperCase();
          doc.getElementById('checksum-note').hidden = false;
        }
        if (notesEl && rel.body && rel.body.trim()) {
          notesEl.innerHTML = renderNotes(rel.body);
          // Long notes fold to a preview with a button; short ones show whole.
          if (moreBtn && notesEl.scrollHeight > 560) { notesEl.classList.add('clamped'); moreBtn.hidden = false; }
        } else showNotesFallback();
      })
      .catch(showNotesFallback);
  })();
})();
