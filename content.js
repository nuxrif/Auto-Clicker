/**
 * Multi-Point Auto Clicker — Content Script
 * v2: Continuous multi-select mode + clicks open in new tab
 */

(function () {
  'use strict';

  if (window.__acClickerLoaded) return;
  window.__acClickerLoaded = true;

  // ── State ──────────────────────────────────────────────
  let panelOpen = false;
  let selectingMode = false;
  let points = [];
  let running = false;
  let countdownIntervals = {};
  let markers = {};
  let countdownEls = {};

  // ── Session persistence ────────────────────────────────
  async function saveSession() {
    try {
      await chrome.runtime.sendMessage({
        action: 'saveSession',
        session: { running, panelOpen, points: points.map(p => ({ ...p })), savedAt: Date.now() }
      });
    } catch (e) {}
  }

  async function clearSession() {
    try { await chrome.runtime.sendMessage({ action: 'clearSession' }); } catch (e) {}
  }

  // ── Sound ──────────────────────────────────────────────
  function playBeep() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = ctx.createOscillator(), gain = ctx.createGain();
      osc.connect(gain); gain.connect(ctx.destination);
      osc.type = 'sine';
      osc.frequency.setValueAtTime(880, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.3);
      gain.gain.setValueAtTime(0.4, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.4);
      osc.start(ctx.currentTime); osc.stop(ctx.currentTime + 0.4);
    } catch (e) {}
  }

  function playDone() {
    try {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      [523, 659, 784].forEach((freq, i) => {
        const osc = ctx.createOscillator(), gain = ctx.createGain();
        osc.connect(gain); gain.connect(ctx.destination);
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.3, ctx.currentTime + i * 0.12);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + i * 0.12 + 0.25);
        osc.start(ctx.currentTime + i * 0.12);
        osc.stop(ctx.currentTime + i * 0.12 + 0.25);
      });
    } catch (e) {}
  }

  // ── Build Panel ────────────────────────────────────────
  function buildPanel() {
    if (document.getElementById('ac-panel')) return;

    const overlay = document.createElement('div');
    overlay.id = 'ac-blur-overlay';
    document.body.appendChild(overlay);

    const panel = document.createElement('div');
    panel.id = 'ac-panel';
    panel.innerHTML = `
      <div class="ac-header">
        <div class="ac-header-top">
          <div class="ac-title">
            <span class="ac-title-dot"></span>
            Auto Clicker
          </div>
          <button class="ac-close" id="ac-close-btn" title="Close">&#x2715;</button>
        </div>
        <div class="ac-subtitle">Multi-Point Timer Control</div>
      </div>

      <div class="ac-select-bar" id="ac-select-bar">
        <button class="ac-add-btn" id="ac-add-btn">
          <span id="ac-add-icon">&#xFF0B;</span>
          <span id="ac-add-text">Select Points</span>
        </button>
        <button class="ac-done-btn" id="ac-done-btn" style="display:none;">
          &#x2713; Done
        </button>
      </div>

      <div class="ac-select-hint" id="ac-select-hint" style="display:none;">
        Click anywhere on the page to add points. Click "Done" when finished.
      </div>

      <div class="ac-points-container" id="ac-points-list">
        <div class="ac-empty" id="ac-empty-msg">
          <span class="ac-empty-icon">&#x1F3AF;</span>
          No points yet.<br>Press "Select Points" and click<br>as many spots as you want.
        </div>
      </div>

      <div class="ac-footer">
        <button class="ac-start-btn" id="ac-start-btn" disabled>&#x25B6; Start Countdown</button>
        <button class="ac-stop-btn" id="ac-stop-btn">&#x25A0; Stop</button>
        <div class="ac-footer-info" id="ac-footer-info">Add at least one point to begin</div>
      </div>
    `;
    document.body.appendChild(panel);

    document.getElementById('ac-close-btn').addEventListener('click', closePanel);
    document.getElementById('ac-add-btn').addEventListener('click', enterSelectMode);
    document.getElementById('ac-done-btn').addEventListener('click', () => { exitSelectMode(); renderPoints(); });
    document.getElementById('ac-start-btn').addEventListener('click', startCountdowns);
    document.getElementById('ac-stop-btn').addEventListener('click', stopAll);
  }

  // ── Panel ──────────────────────────────────────────────
  function openPanel() {
    buildPanel();
    setTimeout(() => document.getElementById('ac-panel')?.classList.add('open'), 10);
    panelOpen = true;
    renderPoints();
  }

  function closePanel() {
    document.getElementById('ac-panel')?.classList.remove('open');
    panelOpen = false;
    exitSelectMode();
  }

  function togglePanel() {
    panelOpen ? closePanel() : openPanel();
    return panelOpen;
  }

  // ── Select Mode — CONTINUOUS (click many, Done to finish) ──
  function enterSelectMode() {
    if (running) return;
    selectingMode = true;
    document.body.classList.add('ac-selecting-mode');

    const addBtn = document.getElementById('ac-add-btn');
    const doneBtn = document.getElementById('ac-done-btn');
    const hint = document.getElementById('ac-select-hint');

    if (addBtn) addBtn.style.display = 'none';
    if (doneBtn) doneBtn.style.display = 'flex';
    if (hint) hint.style.display = 'block';

    document.addEventListener('click', onPageClick, true);
  }

  function exitSelectMode() {
    selectingMode = false;
    document.body.classList.remove('ac-selecting-mode');

    const addBtn = document.getElementById('ac-add-btn');
    const doneBtn = document.getElementById('ac-done-btn');
    const hint = document.getElementById('ac-select-hint');

    if (addBtn) addBtn.style.display = 'flex';
    if (doneBtn) doneBtn.style.display = 'none';
    if (hint) hint.style.display = 'none';

    document.removeEventListener('click', onPageClick, true);
  }

  function onPageClick(e) {
    // Ignore clicks inside our panel or on markers
    if (e.target.closest('#ac-panel') || e.target.closest('.ac-marker') || e.target.id === 'ac-blur-overlay') return;

    e.preventDefault();
    e.stopPropagation();

    const x = e.clientX;
    const y = e.clientY;
    const id = Date.now();

    points.push({ id, x, y, h: 0, m: 0, s: 10, remaining: null });
    placeMarker(id, x, y, points.length);
    renderPoints();
    // Keep selecting mode ON — user clicks more points
    saveSession();
  }

  // ── Markers ────────────────────────────────────────────
  function placeMarker(id, x, y, num) {
    const el = document.createElement('div');
    el.className = 'ac-marker';
    el.id = 'ac-marker-' + id;
    el.textContent = num;
    el.style.left = x + 'px';
    el.style.top = y + 'px';
    document.body.appendChild(el);
    markers[id] = el;
  }

  function removeMarker(id) {
    if (markers[id]) { markers[id].remove(); delete markers[id]; }
    if (countdownEls[id]) { countdownEls[id].remove(); delete countdownEls[id]; }
  }

  function removeAllMarkers() {
    Object.keys(markers).forEach(id => removeMarker(Number(id)));
  }

  function renumberMarkers() {
    points.forEach((pt, i) => {
      const el = document.getElementById('ac-marker-' + pt.id);
      if (el) el.textContent = i + 1;
    });
  }

  // ── Render Panel Points ────────────────────────────────
  function renderPoints() {
    const list = document.getElementById('ac-points-list');
    const emptyMsg = document.getElementById('ac-empty-msg');
    const startBtn = document.getElementById('ac-start-btn');
    const footerInfo = document.getElementById('ac-footer-info');
    if (!list) return;

    list.querySelectorAll('.ac-point-card').forEach(c => c.remove());

    if (points.length === 0) {
      if (emptyMsg) emptyMsg.style.display = 'block';
      if (startBtn) startBtn.disabled = true;
      if (footerInfo) footerInfo.textContent = 'Add at least one point to begin';
      return;
    }

    if (emptyMsg) emptyMsg.style.display = 'none';
    // Start is only disabled when already running — selecting mode is OK, we auto-exit on Start
    if (startBtn) startBtn.disabled = running;
    if (footerInfo) footerInfo.textContent = running
      ? 'Running\u2026 clicks open in new tab'
      : selectingMode
        ? 'Keep clicking\u2026 press Done or Start when finished'
        : points.length + ' point' + (points.length > 1 ? 's' : '') + ' ready \u2014 set timers below';

    points.forEach((pt, i) => {
      const card = document.createElement('div');
      card.className = 'ac-point-card';
      card.dataset.id = pt.id;
      card.innerHTML =
        '<div class="ac-point-header">' +
          '<div class="ac-point-label">' +
            '<div class="ac-point-badge">' + (i + 1) + '</div>' +
            '<div>' +
              '<div class="ac-point-name">Point ' + (i + 1) + '</div>' +
              '<div class="ac-point-coords">x: ' + Math.round(pt.x) + '  y: ' + Math.round(pt.y) + '</div>' +
            '</div>' +
          '</div>' +
          '<button class="ac-point-remove" data-id="' + pt.id + '" ' + (running ? 'disabled' : '') + '>\u2715</button>' +
        '</div>' +
        '<div class="ac-timer-row">' +
          '<div class="ac-timer-field"><div class="ac-timer-label">Hours</div>' +
            '<input class="ac-timer-input" type="number" min="0" max="99" value="' + pt.h + '" data-id="' + pt.id + '" data-unit="h" ' + (running ? 'disabled' : '') + '></div>' +
          '<div class="ac-timer-field"><div class="ac-timer-label">Minutes</div>' +
            '<input class="ac-timer-input" type="number" min="0" max="59" value="' + pt.m + '" data-id="' + pt.id + '" data-unit="m" ' + (running ? 'disabled' : '') + '></div>' +
          '<div class="ac-timer-field"><div class="ac-timer-label">Seconds</div>' +
            '<input class="ac-timer-input" type="number" min="0" max="59" value="' + pt.s + '" data-id="' + pt.id + '" data-unit="s" ' + (running ? 'disabled' : '') + '></div>' +
        '</div>';
      list.appendChild(card);
    });

    list.querySelectorAll('.ac-timer-input').forEach(input => {
      input.addEventListener('change', e => {
        const id = parseInt(e.target.dataset.id);
        const unit = e.target.dataset.unit;
        const val = Math.max(0, parseInt(e.target.value) || 0);
        e.target.value = val;
        const pt = points.find(p => p.id === id);
        if (pt) { pt[unit] = val; saveSession(); }
      });
    });

    list.querySelectorAll('.ac-point-remove').forEach(btn => {
      btn.addEventListener('click', e => removePoint(parseInt(e.target.dataset.id)));
    });
  }

  function removePoint(id) {
    points = points.filter(p => p.id !== id);
    removeMarker(id);
    renumberMarkers();
    renderPoints();
    saveSession();
  }

  // ── Countdowns ─────────────────────────────────────────
  function startCountdowns() {
    if (points.length === 0 || running) return;
    exitSelectMode();
    running = true;
    saveSession();
    setRunningUI();
    runAllTimers();
  }

  function setRunningUI() {
    const overlay = document.getElementById('ac-blur-overlay');
    if (overlay) overlay.classList.add('active');
    const startBtn = document.getElementById('ac-start-btn');
    const stopBtn = document.getElementById('ac-stop-btn');
    const addBtn = document.getElementById('ac-add-btn');
    if (startBtn) startBtn.disabled = true;
    if (stopBtn) stopBtn.classList.add('visible');
    if (addBtn) addBtn.disabled = true;
    const footerInfo = document.getElementById('ac-footer-info');
    if (footerInfo) footerInfo.textContent = 'Counting down\u2026 each click opens in a new tab';
  }

  function runAllTimers() {
    const pending = points.filter(pt => pt.remaining !== -1);
    if (pending.length === 0) { finishAll(); return; }

    let doneCount = 0;
    const total = pending.length;

    pending.forEach(pt => {
      let remaining = (pt.remaining !== null && pt.remaining !== undefined && pt.remaining > 0)
        ? pt.remaining
        : (pt.h * 3600 + pt.m * 60 + pt.s);
      if (remaining <= 0) remaining = 1;

      // Ensure marker on page
      if (!document.getElementById('ac-marker-' + pt.id)) {
        placeMarker(pt.id, pt.x, pt.y, points.indexOf(pt) + 1);
      }

      // Countdown bubble above marker
      if (!document.getElementById('ac-countdown-' + pt.id)) {
        const bubble = document.createElement('div');
        bubble.className = 'ac-marker-countdown';
        bubble.id = 'ac-countdown-' + pt.id;
        bubble.style.left = pt.x + 'px';
        bubble.style.top = pt.y + 'px';
        bubble.textContent = formatTime(remaining);
        document.body.appendChild(bubble);
        countdownEls[pt.id] = bubble;
      }

      const interval = setInterval(() => {
        remaining--;
        pt.remaining = remaining;
        const el = document.getElementById('ac-countdown-' + pt.id);
        if (el) el.textContent = formatTime(remaining);
        if (remaining % 5 === 0) saveSession();

        if (remaining <= 0) {
          clearInterval(interval);
          delete countdownIntervals[pt.id];

          pt.remaining = 0;
          saveSession();

          // Flash marker
          const markerEl = document.getElementById('ac-marker-' + pt.id);
          if (markerEl) {
            markerEl.style.background = '#fff';
            markerEl.style.transform = 'translate(-50%, -50%) scale(1.4)';
          }

          // ── Open in NEW TAB instead of clicking current page ──
          openInNewTab(pt.x, pt.y);
          playBeep();

          pt.remaining = -1;
          saveSession();

          setTimeout(() => {
            removeMarker(pt.id);
            doneCount++;
            if (doneCount === total) {
              const stillPending = points.filter(p => p.remaining !== -1);
              if (stillPending.length === 0) {
                setTimeout(() => { finishAll(); playDone(); }, 500);
              }
            }
          }, 400);
        }
      }, 1000);

      countdownIntervals[pt.id] = interval;
    });
  }

  // ── Open link at position in a NEW TAB ─────────────────
  function openInNewTab(x, y) {
    const el = document.elementFromPoint(x, y);
    if (!el) return;

    // Find closest anchor tag
    const anchor = el.closest('a');
    if (anchor && anchor.href) {
      // It's a link — open in new tab directly
      chrome.runtime.sendMessage({ action: 'openTab', url: anchor.href });
    } else {
      // Not a link — simulate click events but open any resulting navigation in new tab
      // We intercept beforeunload / click and redirect
      const handler = (e) => {
        if (e.target.href) {
          e.preventDefault();
          chrome.runtime.sendMessage({ action: 'openTab', url: e.target.href });
        }
      };
      document.addEventListener('click', handler, { capture: true, once: true });

      // Dispatch the click
      ['mouseover', 'mousedown', 'mouseup', 'click'].forEach(type => {
        el.dispatchEvent(new MouseEvent(type, {
          bubbles: true, cancelable: true,
          clientX: x, clientY: y, view: window
        }));
      });

      // Remove handler after brief delay if click didn't trigger navigation
      setTimeout(() => document.removeEventListener('click', handler, true), 200);
    }
  }

  // ── Resume after navigation ────────────────────────────
  function resumeSession(session) {
    points = session.points.filter(p => p.remaining !== -1);
    running = true;
    panelOpen = session.panelOpen;

    buildPanel();
    if (panelOpen) {
      setTimeout(() => document.getElementById('ac-panel')?.classList.add('open'), 50);
    }

    setRunningUI();
    renderPoints();

    const footerInfo = document.getElementById('ac-footer-info');
    if (footerInfo) footerInfo.textContent = '\u21BA Resumed \u2014 continuing countdown\u2026';

    const elapsed = Math.floor((Date.now() - session.savedAt) / 1000);
    points.forEach(pt => {
      if (pt.remaining !== null && pt.remaining > 0) {
        pt.remaining = Math.max(1, pt.remaining - elapsed);
      }
    });

    saveSession();
    runAllTimers();
  }

  function stopAll() {
    Object.values(countdownIntervals).forEach(iv => clearInterval(iv));
    countdownIntervals = {};
    running = false;
    clearSession();

    const overlay = document.getElementById('ac-blur-overlay');
    if (overlay) overlay.classList.remove('active');
    const startBtn = document.getElementById('ac-start-btn');
    const stopBtn = document.getElementById('ac-stop-btn');
    const addBtn = document.getElementById('ac-add-btn');
    if (startBtn) startBtn.disabled = points.length === 0;
    if (stopBtn) stopBtn.classList.remove('visible');
    if (addBtn) addBtn.disabled = false;

    Object.keys(countdownEls).forEach(id => {
      if (countdownEls[id]) countdownEls[id].remove();
    });
    countdownEls = {};
    points.forEach(pt => { pt.remaining = null; });
    renderPoints();

    const footerInfo = document.getElementById('ac-footer-info');
    if (footerInfo) footerInfo.textContent = 'Stopped. Points preserved \u2014 start again anytime.';
  }

  function finishAll() {
    Object.values(countdownIntervals).forEach(iv => clearInterval(iv));
    countdownIntervals = {};
    running = false;
    clearSession();

    const overlay = document.getElementById('ac-blur-overlay');
    if (overlay) overlay.classList.remove('active');

    removeAllMarkers();
    points = [];

    const startBtn = document.getElementById('ac-start-btn');
    const stopBtn = document.getElementById('ac-stop-btn');
    const addBtn = document.getElementById('ac-add-btn');
    if (startBtn) startBtn.disabled = true;
    if (stopBtn) stopBtn.classList.remove('visible');
    if (addBtn) addBtn.disabled = false;

    renderPoints();
    const footerInfo = document.getElementById('ac-footer-info');
    if (footerInfo) footerInfo.textContent = '\u2713 All done! New tabs opened for each point.';
  }

  // ── Helpers ────────────────────────────────────────────
  function formatTime(s) {
    if (s < 0) s = 0;
    const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), sec = s % 60;
    return h > 0 ? pad(h) + ':' + pad(m) + ':' + pad(sec) : pad(m) + ':' + pad(sec);
  }
  function pad(n) { return String(n).padStart(2, '0'); }

  // ── Message Listener ───────────────────────────────────
  chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (msg.action === 'togglePanel') {
      sendResponse({ panelOpen: togglePanel() });
    } else if (msg.action === 'getState') {
      sendResponse({ panelOpen });
    } else if (msg.action === 'resumeSession') {
      resumeSession(msg.session);
      sendResponse({ ok: true });
    }
    return true;
  });

})();
