// @ts-nocheck — plain DOM animation code, ported from the standalone hero file.
/* Teardown-and-upcycle hero engine.
   A single timeline value T (0 → 1) drives everything: parts fly apart
   (0 → .40), get refreshed (.42 → .58), and go back together (.60 → 1).
   Dragging, the slider, the keyboard and autoplay all just set T, so every
   effect scrubs forwards and backwards. */

export function initUpcycle(): () => void {
  let cleanupIO: IntersectionObserver | null = null;
  let startTimer = 0;
  var SVGNS = 'http://www.w3.org/2000/svg';
  var stage = document.getElementById('stage');
  var track = document.getElementById('track');
  var knob = document.getElementById('knob');
  var scrub = document.getElementById('scrub');
  var chip = document.getElementById('chip');
  var replayBtn = document.getElementById('replay');
  var halo = document.getElementById('halo');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (!stage || !knob) return function () {};

  /* ---------------- The parts ----------------
     a = assembled pose, e = taken-apart pose: [x, y, rotation, scale].
     s = start offset (stagger). hide = sits inside the laptop when assembled.
     label = [old text, new text, dx, dy] shown next to the taken-apart part. */
  var DECK_Y = 352;
  var PARTS = [
    { id:'lid',     a:[400,214,0,1],        e:[400,104,-3,.5],   s:.00, label:['Screen: cracked','Screen: replaced',0,84] },
    { id:'deck',    a:[400,DECK_Y,0,1],     e:[590,476,3,.55],   s:.03, label:['Case: scratched','Case: refinished',0,38] },
    { id:'board',   a:[400,DECK_Y,0,.12],   e:[400,292,0,.95],   s:.06, hide:true, label:['Logic board: dusty','Logic board: cleaned',0,96] },
    { id:'ram1',    a:[400,DECK_Y,0,.12],   e:[140,236,-8,.85],  s:.09, hide:true },
    { id:'ram2',    a:[400,DECK_Y,0,.12],   e:[140,296,6,.85],   s:.10, hide:true, label:['Memory','Memory: tested',0,44] },
    { id:'ssd',     a:[400,DECK_Y,0,.12],   e:[662,232,4,1],     s:.12, hide:true, label:['Drive: your data','Drive: wiped',0,66] },
    { id:'fan',     a:[400,DECK_Y,0,.12],   e:[662,352,0,.9],    s:.13, hide:true, label:['Fan: clogged','Fan: cleaned',0,66] },
    { id:'battery', a:[400,DECK_Y,0,.12],   e:[210,476,-3,.9],   s:.15, hide:true, label:['Battery: swollen','Battery: replaced',0,52] },
    { id:'sc1',     a:[205,DECK_Y+10,0,.8], e:[58,92,190,1],     s:.02, hide:true },
    { id:'sc2',     a:[595,DECK_Y+10,0,.8], e:[742,92,-160,1],   s:.03, hide:true },
    { id:'sc3',     a:[300,DECK_Y+10,0,.8], e:[58,520,120,1],    s:.04, hide:true },
    { id:'sc4',     a:[500,DECK_Y+10,0,.8], e:[742,520,-210,1],  s:.05, hide:true }
  ];

  var labelsLayer = document.getElementById('labels');
  labelsLayer.innerHTML = '';
  PARTS.forEach(function (p) {
    p.el = document.getElementById('p-' + p.id);
    p.oldLooks = p.el.querySelectorAll('.old-look');
    p.newLooks = p.el.querySelectorAll('.new-look');
    if (p.label) {
      var g = document.createElementNS(SVGNS, 'g');
      g.setAttribute('class', 'lbl');
      g.setAttribute('aria-hidden', 'true');
      var x = p.e[0] + p.label[2], y = p.e[1] + p.label[3];
      ['old', 'new'].forEach(function (k, i) {
        var t = document.createElementNS(SVGNS, 'text');
        t.setAttribute('class', k);
        t.setAttribute('x', x); t.setAttribute('y', y);
        t.setAttribute('text-anchor', 'middle');
        t.textContent = p.label[i];
        g.appendChild(t);
      });
      labelsLayer.appendChild(g);
      p.lbl = g; p.lblOld = g.children[0]; p.lblNew = g.children[1];
    }
  });

  var fanBlades = document.getElementById('fan-blades');
  var ssdBar = document.getElementById('ssd-bar');
  var batOld = document.getElementById('bat-old');
  var batNew = document.getElementById('bat-new');
  var fan = PARTS.filter(function (p) { return p.id === 'fan'; })[0];
  var ssd = PARTS.filter(function (p) { return p.id === 'ssd'; })[0];

  // Deterministic effect particles, so they scrub backwards and forwards too.
  var sparksLayer = document.getElementById('fx-sparks');
  var dustLayer = document.getElementById('fx-dust');
  sparksLayer.innerHTML = ''; dustLayer.innerHTML = '';
  var SPARKS = [], DUST = [];
  for (var i = 0; i < 16; i++) {
    var r = document.createElementNS(SVGNS, 'rect');
    var sz = 3 + (i % 4);
    r.setAttribute('width', sz); r.setAttribute('height', sz);
    r.setAttribute('fill', ['#56b0e8', '#ffffff', '#1c8fd6', '#8cc832'][i % 4]);
    sparksLayer.appendChild(r);
    SPARKS.push({ el: r, ang: i * 2.399, off: (i * 0.37) % 1 });
  }
  for (var j = 0; j < 14; j++) {
    var c = document.createElementNS(SVGNS, 'circle');
    c.setAttribute('r', 2 + (j % 3) * 1.5);
    c.setAttribute('fill', '#8b8f86');
    dustLayer.appendChild(c);
    DUST.push({ el: c, dx: ((j * 37) % 90) - 45, dy: ((j * 23) % 40) - 20, fall: 80 + (j * 17) % 90, drift: ((j * 13) % 30) - 15 });
  }

  /* ---------------- Timeline math ---------------- */
  function clamp(v, a, b) { return Math.max(a === undefined ? 0 : a, Math.min(b === undefined ? 1 : b, v)); }
  function lerp(a, b, k) { return a + (b - a) * k; }
  function ease(k) { return k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; }

  // 0 → .40 take apart · .42 → .58 refresh parts · .60 → 1 put back together
  function apart(t, s) {
    var out = ease(clamp((t - s) / 0.24));
    var back = ease(clamp((t - 0.6 - s * 0.8) / 0.24));
    return out * (1 - back);
  }
  function refresh(t) { return clamp((t - 0.42) / 0.16); }

  var STAGES = [
    [0.08, 'Old device'],
    [0.40, 'Taking it apart'],
    [0.59, 'Wiping and refreshing parts'],
    [0.97, 'Putting it back together'],
    [1.01, 'Upcycled']
  ];
  function stageName(t) {
    for (var k = 0; k < STAGES.length; k++) if (t < STAGES[k][0]) return STAGES[k][1];
    return 'Upcycled';
  }

  var T = 0;
  function render(t) {
    T = clamp(t);
    var q = refresh(T);

    PARTS.forEach(function (p) {
      var f = apart(T, p.s);
      var lift = Math.sin(f * Math.PI) * 18;                   // a little arc in flight
      var x = lerp(p.a[0], p.e[0], f);
      var y = lerp(p.a[1], p.e[1], f) - lift;
      var rot = lerp(p.a[2], p.e[2], f) + Math.sin(f * Math.PI) * (p.hide ? 10 : 4);
      var sc = lerp(p.a[3], p.e[3], f);
      p.el.setAttribute('transform', 'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ') rotate(' + rot.toFixed(2) + ') scale(' + sc.toFixed(3) + ')');
      if (p.hide) p.el.setAttribute('opacity', clamp(f * 3.5).toFixed(3));
      for (var a = 0; a < p.oldLooks.length; a++) p.oldLooks[a].setAttribute('opacity', (1 - q).toFixed(3));
      for (var b = 0; b < p.newLooks.length; b++) p.newLooks[b].setAttribute('opacity', q.toFixed(3));
      if (p.lbl) {
        var lo = clamp((f - 0.7) / 0.3);
        p.lbl.setAttribute('opacity', lo.toFixed(3));
        // swap the label text halfway through the refresh, not a muddy cross-fade
        p.lblOld.setAttribute('opacity', clamp((0.5 - q) * 5).toFixed(3));
        p.lblNew.setAttribute('opacity', clamp((q - 0.5) * 5).toFixed(3));
      }
    });

    // Fan spins as it travels; dust falls off it while it's being cleaned.
    fanBlades.setAttribute('transform', 'rotate(' + (T * 900).toFixed(1) + ')');
    var ff = apart(T, fan.s);
    var fx = lerp(fan.a[0], fan.e[0], ff), fy = lerp(fan.a[1], fan.e[1], ff) - Math.sin(ff * Math.PI) * 18;
    DUST.forEach(function (d) {
      var o = ff > 0.95 ? (1 - q) : 0;
      d.el.setAttribute('cx', (fx + d.dx + d.drift * q).toFixed(1));
      d.el.setAttribute('cy', (fy + d.dy + d.fall * q).toFixed(1));
      d.el.setAttribute('opacity', o.toFixed(3));
    });

    // Drive wipe: progress bar fills, sparks fly while it runs.
    ssdBar.setAttribute('width', (124 * q).toFixed(1));
    ssdBar.setAttribute('fill', q >= 1 ? '#8cc832' : '#1c8fd6');
    var sf = apart(T, ssd.s);
    var sx = lerp(ssd.a[0], ssd.e[0], sf), sy = lerp(ssd.a[1], ssd.e[1], sf);
    var running = q > 0 && q < 1 && sf > 0.95;
    SPARKS.forEach(function (s) {
      var ph = (q * 4 + s.off) % 1;
      var dist = 40 + ph * 70;
      s.el.setAttribute('x', (sx + Math.cos(s.ang) * dist).toFixed(1));
      s.el.setAttribute('y', (sy + Math.sin(s.ang) * dist * 0.7).toFixed(1));
      s.el.setAttribute('opacity', running ? (1 - ph).toFixed(3) : '0');
    });

    // Battery swap
    batOld.setAttribute('transform', 'translate(0 ' + (q * 46).toFixed(1) + ')');
    batOld.setAttribute('opacity', (1 - q).toFixed(3));
    batNew.setAttribute('transform', 'translate(0 ' + ((1 - q) * -46).toFixed(1) + ')');
    batNew.setAttribute('opacity', q.toFixed(3));

    // Finished device glows
    halo.setAttribute('opacity', clamp((T - 0.9) / 0.1).toFixed(3));

    // UI
    var pct = Math.round(T * 100);
    var name = stageName(T);
    stage.style.setProperty('--t-pct', pct + '%');
    scrub.style.setProperty('--t-pct', (T * 100) + '%');
    chip.textContent = name;
    chip.classList.toggle('done', T >= 0.97);
    knob.setAttribute('aria-valuenow', String(pct));
    knob.setAttribute('aria-valuetext', name);
    var spans = scrub.querySelectorAll('.scrub-labels span');
    var on = T < 0.25 ? 0 : T < 0.75 ? 1 : 2;
    for (var k = 0; k < spans.length; k++) spans[k].classList.toggle('on', k === on);
  }

  /* ---------------- Autoplay (once, when it comes into view) ---------------- */
  var playId = 0, playing = false;
  function play(from) {
    cancelAnimationFrame(playId);
    playing = true;
    replayBtn.classList.remove('show');
    var start = performance.now(), t0 = from || 0, dur = 7200 * (1 - t0);
    function step(now) {
      if (!playing) return;
      var k = clamp((now - start) / dur);
      render(lerp(t0, 1, k));
      if (k < 1) playId = requestAnimationFrame(step);
      else { playing = false; replayBtn.classList.add('show'); }
    }
    playId = requestAnimationFrame(step);
  }
  function stopPlay() {
    if (!playing) return;
    playing = false;
    cancelAnimationFrame(playId);
    replayBtn.classList.add('show');
  }
  replayBtn.addEventListener('click', function () {
    if (reduceMotion.matches) { render(0.58); return; }
    play(0);
  });

  /* ---------------- Dragging ----------------
     On the picture: touch-action pan-y keeps vertical swipes scrolling the page,
     only sideways drags scrub, and dragging is relative (no jump on touch).
     On the slider track: tap or drag sets the position directly. */
  function bindDrag(el, relative) {
    var active = false, startX = 0, startT = 0;
    el.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.target.closest && e.target.closest('.replay')) return;
      stopPlay();
      active = true; startX = e.clientX; startT = T;
      el.classList.add('dragging'); if (el === track) scrub.classList.add('dragging');
      try { el.setPointerCapture(e.pointerId); } catch (_) {}
      if (!relative) render(fromTrack(e));
    });
    el.addEventListener('pointermove', function (e) {
      if (!active) return;
      if (relative) {
        var w = el.getBoundingClientRect().width;
        render(startT + (e.clientX - startX) / w);
      } else render(fromTrack(e));
    });
    function end() { active = false; el.classList.remove('dragging'); scrub.classList.remove('dragging'); }
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', end);
    el.addEventListener('lostpointercapture', end);
  }
  function fromTrack(e) {
    var r = track.getBoundingClientRect();
    return (e.clientX - r.left) / r.width;
  }
  bindDrag(stage, true);
  bindDrag(track, false);

  /* ---------------- Keyboard (WAI-ARIA slider) ---------------- */
  knob.addEventListener('keydown', function (e) {
    var step = e.shiftKey ? 0.1 : 0.02, next = null;
    switch (e.key) {
      case 'ArrowLeft': case 'ArrowDown': next = T - step; break;
      case 'ArrowRight': case 'ArrowUp': next = T + step; break;
      case 'PageDown': next = T - 0.1; break;
      case 'PageUp': next = T + 0.1; break;
      case 'Home': next = 0; break;
      case 'End': next = 1; break;
    }
    if (next !== null) { e.preventDefault(); stopPlay(); render(next); }
  });

  /* ---------------- Start ----------------
     Reduced motion: no autoplay. It opens on the taken-apart, refreshed view,
     which tells the whole story in one still frame; dragging still works. */
  if (reduceMotion.matches) {
    render(0.58);
  } else {
    render(0);
    if ('IntersectionObserver' in window) {
      var started = false;
      var io = new IntersectionObserver(function (entries) {
        if (!started && entries[0].intersectionRatio >= 0.55) {
          started = true; io.disconnect();
          startTimer = window.setTimeout(function () { if (T === 0) play(0); }, 400);
        }
      }, { threshold: [0, 0.55] });
      io.observe(stage);
      cleanupIO = io;
    } else {
      render(1);
    }
  }
  function onMotionChange() { if (reduceMotion.matches) { stopPlay(); render(0.58); } }
  if (reduceMotion.addEventListener) reduceMotion.addEventListener('change', onMotionChange);

  return function cleanup() {
    playing = false;
    cancelAnimationFrame(playId);
    clearTimeout(startTimer);
    if (cleanupIO) cleanupIO.disconnect();
    if (reduceMotion.removeEventListener) reduceMotion.removeEventListener('change', onMotionChange);
  };
}
