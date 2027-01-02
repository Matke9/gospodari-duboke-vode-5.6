// The tutorial on screen: runs the game from /shared/tutorial.js in this browser, without the server, and points at what each step is about.
import { tutorial } from '/shared/tutorial.js';
import { say, view, actor, RuleError } from '/shared/engine.js';
import { COACH, BOX, LOC } from '/theme/layout.js';

// ui: name, show(room message), toast, rich(text), picked() -> { spot, site }, aim({ panel, box }), done() once it is over.
export function startTutorial(ui) {
  const t = tutorial(ui.name || undefined), box = document.createElement('section'), ring = document.createElement('div'); let timer = 0, frame = 0, was = '', aimed = '', shown = -1, on = true;
  box.className = 'coach'; box.setAttribute('aria-live', 'polite'); box.setAttribute('aria-label', 'Tutorial'); ring.className = 'coachring'; ring.setAttribute('aria-hidden', 'true'); document.body.append(ring, box);
  // On a narrow window the side panel lies over the board; what it covers does not count as on screen.
  const visible = e => { if (!e.offsetParent) return false; const s = document.querySelector('.side'); if (!e.closest('.world') || !s?.offsetParent) return true; const a = e.getBoundingClientRect(), b = s.getBoundingClientRect(), x = (a.left + a.right) / 2; return x < b.left || x > b.right; };
  // Whether a step happens in the side panel (true), on the board (false) or elsewhere (null), and which part of the board.
  function where() {
    const s = t.step; if (!s) return { panel: null }; if (s.spot) return { panel: false, box: LOC[s.spot] }; if (s.build) return ui.picked().site === null ? { panel: true } : { panel: false, box: BOX.plots };
    const q = s.at?.[0]; return { panel: !q ? null : /^\.(side|now)/.test(q) ? true : q.startsWith('.trk') ? false : null, box: q?.startsWith('.trk') ? BOX.roundTrack : undefined };
  }
  // What the current step points at: one rectangle round every element that matches the first selector with something on screen.
  function target() {
    const s = t.step; if (!s || s.move && !t.mine) return null;
    const { spot, site } = ui.picked(), at = s.spot ? [...(spot === s.spot ? ['.sendit'] : []), `.loc[data-id="${s.spot}"]`] : s.build ? (site === null ? ['.lsites', '.now .narrow'] : ['.node.plot.can']) : s.at || [];
    for (const q of at) { const all = [...document.querySelectorAll(q)].filter(visible); if (all.length) return s.build && site !== null ? all : [all[0]]; }
    return null;
  }
  function place() {
    if (!on) return; frame = requestAnimationFrame(place); const go = where(), to = t.i + JSON.stringify(go); if (to !== aimed) { aimed = to; ui.aim(go); } const els = target(), W = innerWidth, H = innerHeight, w = box.offsetWidth, h = box.offsetHeight, m = COACH.gap; let r = null;
    if (els) { const b = els.map(e => e.getBoundingClientRect()); r = { l: Math.min(...b.map(x => x.left)), t: Math.min(...b.map(x => x.top)), r: Math.max(...b.map(x => x.right)), b: Math.max(...b.map(x => x.bottom)) }; }
    const key = JSON.stringify([r, W, H, w, h, t.i, t.mine]); if (key === was) return; was = key;
    ring.hidden = !r; const fit = (v, size, max) => Math.max(m, Math.min(max - size - m, v));
    if (!r) { box.style.transform = `translate(${(W - w) / 2}px,${t.step?.move ? fit(COACH.top, h, H) : (H - h) / 2}px)`; return; }
    const p = COACH.pad; Object.assign(ring.style, { transform: `translate(${r.l - p}px,${r.t - p}px)`, width: r.r - r.l + 2 * p + 'px', height: r.b - r.t + 2 * p + 'px' });
    // Beside the target where there is room, else the corner that covers least of it.
    const cx = fit((r.l + r.r - w) / 2, w, W), cy = fit((r.t + r.b - h) / 2, h, H), spots = [[r.r + m + p, cy], [r.l - w - m - p, cy], [cx, r.b + m + p], [cx, r.t - h - m - p]];
    const ok = spots.find(([x, y]) => x >= m && y >= m && x + w <= W - m && y + h <= H - m), cover = ([x, y]) => Math.max(0, Math.min(x + w, r.r) - Math.max(x, r.l)) * Math.max(0, Math.min(y + h, r.b) - Math.max(y, r.t));
    const [x, y] = ok || [[m, m], [W - w - m, m], [m, H - h - m], [W - w - m, H - h - m]].sort((a, b) => cover(a) - cover(b))[0]; box.style.transform = `translate(${x}px,${y}px)`;
  }
  function card() {
    const s = t.step; box.hidden = ring.hidden = !s; if (!s) return; const wait = s.move && !t.mine;
    box.innerHTML = `<h2>${wait ? 'The rival plays' : s.title}</h2><p>${wait ? 'Play passes round the table, one crew at a time.' : ui.rich(s.text)}</p><div class="row">${s.last ? '<button class="btn go" data-a="tutplay">Play on</button><button class="btn" data-a="tutend">Finish</button>' : `${s.move ? '' : '<button class="btn go" data-a="tutnext">Next</button>'}<button class="btn" data-a="tutend">Skip tutorial</button>`}<span class="n">${t.i + 1} of ${t.count}</span></div>`;
    if (shown !== t.i) { shown = t.i; requestAnimationFrame(() => target()?.[0].closest('.body,.now,.lsites')?.contains(target()[0]) && target()[0].scrollIntoView({ block: 'nearest' })); if (!s.move) box.querySelector('.go').focus({ preventScroll: true }); }
  }
  function update() {
    if (!on) return;
    ui.show({ t: 'room', code: '', me: 0, host: 0, opts: { ...t.S.opts }, left: null, seats: t.S.players.map((p, i) => ({ name: p.name, color: i, online: true, bot: i ? 'easy' : null })), game: view(t.S, 0) });
    card(); clearTimeout(timer); if (actor(t.S) === 1) timer = setTimeout(() => { t.rival(); update(); }, COACH.rivalMs);
  }
  requestAnimationFrame(place); update();
  return {
    send(m) {
      try {
        if (m.t === 'move') { if (!t.mine) throw new RuleError('It is not your turn'); const why = t.play(m.move); if (why) { ui.toast(why); return; } }
        else if (m.t === 'chat') say(t.S, 0, m.text); else if (m.t === 'start') t.again(); else if (m.t === 'lobby') { ui.done(); return; }
        update();
      } catch (e) { if (!(e instanceof RuleError)) console.error(e); ui.toast(e instanceof RuleError ? e.message : 'Something went wrong'); }
    },
    next() { t.next(); card(); }, playOn() { t.playOn(); update(); },
    stop() { on = false; clearTimeout(timer); cancelAnimationFrame(frame); box.remove(); ring.remove(); },
  };
}
