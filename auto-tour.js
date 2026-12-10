/**
 * Vendreel auto-tour — portable ▶ button that scrolls the page for the visitor.
 * Vanilla JS, no deps, no build step. The React twin lives in the showcase/barber
 * templates as `src/AutoTour.tsx` — keep behaviour identical.
 *
 * Drop into any static site:
 *   <script>window.AUTO_TOUR = { accent: '#c9a24b', railSide: 'right' }</script>
 *   <script src="auto-tour.js" defer></script>
 *
 * Options (all optional, window.AUTO_TOUR):
 *   speed      0.13   viewport-heights per second through PINNED blocks (a tall
 *                     section whose sticky child renders one screen — there the
 *                     scroll distance IS film time, so it must stay slow)
 *   contentBoost 2.4  multiplier for ordinary sections; at the film pace they crawl.
 *                     Or set `contentSpeed` directly in viewport-heights per second.
 *   beats      []     DIRECTED STOPS. The tour is not a constant scroll: it holds
 *                     at the things worth showing and performs them. Declare them
 *                     in the MARKUP so they travel with the page:
 *                       data-tour-hold="2000"      pause here, ms
 *                       data-tour-walk=".menu li"  hover each match in turn (scoped
 *                                                  to this element)
 *                       data-tour-step="900"       ms per walked item
 *                       data-tour-click=".btn"     click on arrival, click again on leave
 *                       data-tour-align="top"      default is centre
 *                     ⚠ A pure CSS `:hover` effect CANNOT be synthesised — no script
 *                     can create a real hover state. The director adds `.at-demo` to
 *                     the element as well, so every hover effect you want the tour to
 *                     show must also answer to `.at-demo` in the site's CSS.
 *   rail       true   chapter dots + "02 / 06" counter (hidden under 768px)
 *   railSide   'right' | 'left'   (use 'left' when floating socials sit right)
 *   chapters   [{ label, id }] or [{ label, at: 0..1 }]
 *              omitted → auto-derived from every <section id> / [data-chapter]
 *   labels     { play: 'Play the tour', stop: 'Tap to take control' }
 *   accent     CSS colour for the active dot + progress line
 *   fg / bg    HUD text / pill background (defaults read the page's own colours)
 *
 * Behaviour contract (same as the React one):
 *   - real user input (wheel / touch / mousedown / arrows / space / Esc) stops it
 *   - hidden tab stops it; 0.7s ease-in so the start never jerks
 *   - reduced-motion only drops the pulsing ring, the button still works
 */
(function () {
  'use strict'
  if (window.__vendreelAutoTour) return
  window.__vendreelAutoTour = true

  var O = window.AUTO_TOUR || {}
  if (O.enabled === false) return

  var SPEED = typeof O.speed === 'number' ? O.speed : 0.13
  var CONTENT_SPEED = typeof O.contentSpeed === 'number' ? O.contentSpeed
    : SPEED * (typeof O.contentBoost === 'number' ? O.contentBoost : 2.4)
  var EASE_IN_MS = 700
  var LABELS = Object.assign({ play: 'Play the tour', stop: 'Tap to take control' }, O.labels || {})
  var RAIL_LEFT = O.railSide === 'left'

  function ready(fn) {
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fn)
    else fn()
  }

  function prettify(id) {
    return id.replace(/[-_]+/g, ' ').replace(/\b\w/g, function (m) { return m.toUpperCase() })
  }

  function collectChapters() {
    if (Array.isArray(O.chapters) && O.chapters.length) return O.chapters
    var out = [{ label: 'Top', at: 0 }]
    document.querySelectorAll('section[id], [data-chapter]').forEach(function (el) {
      var label = el.getAttribute('data-chapter') || (el.id ? prettify(el.id) : '')
      if (!label) return
      if (el.id) out.push({ label: label, id: el.id })
    })
    return out
  }

  ready(function () {
    var chapters = collectChapters()
    var showRail = O.rail !== false && chapters.length > 1

    // ---- styles -------------------------------------------------------
    var css = document.createElement('style')
    css.textContent = [
      ':root{--at-accent:' + (O.accent || '#c9a24b') + ';--at-fg:' + (O.fg || 'currentColor') + ';--at-bg:' + (O.bg || 'rgba(12,10,9,.85)') + '}',
      // HOUSE RULE: the tour button belongs at the START of the page and never
      // rides along over the sections. It is placed INSIDE the hero (`anchor`),
      // so on a sticky/pinned hero it sits perfectly still against the artwork
      // and leaves together with it. Only when there is no anchor does it fall
      // back to being pinned one viewport down the document.
      '.at-pill{position:absolute;top:calc(100svh - 74px);left:20px;z-index:9990;display:flex;align-items:center;gap:10px;',
      'padding:9px 14px;border-radius:999px;border:1px solid rgba(128,128,128,.35);background:var(--at-bg);',
      'color:var(--at-fg);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);cursor:pointer;',
      'font:inherit;font-size:10px;letter-spacing:.22em;text-transform:uppercase;opacity:.8;transition:opacity .2s,border-color .2s}',
      '.at-pill:hover{opacity:1;border-color:var(--at-accent)}',
      '@media(min-width:640px){.at-pill{top:calc(100svh - 88px);left:28px}}',
      // inside the hero the offset is measured from the hero's own bottom
      '.at-pill.at-in{top:auto;bottom:20px;left:20px}',
      '@media(min-width:640px){.at-pill.at-in{bottom:28px;left:28px}}',
      '.at-ic{position:relative;display:grid;place-items:center;width:24px;height:24px;border-radius:999px;border:1px solid rgba(128,128,128,.45)}',
      '.at-ic svg{width:9px;height:9px;fill:currentColor}',
      '.at-ring{position:absolute;inset:-1px;border-radius:999px;border:1px solid var(--at-accent);animation:at-ping 1.6s cubic-bezier(0,0,.2,1) infinite}',
      '@keyframes at-ping{75%,100%{transform:scale(1.7);opacity:0}}',
      '@media(prefers-reduced-motion:reduce){.at-ring{display:none}}',
      '.at-rail{pointer-events:none;position:fixed;top:50%;transform:translateY(-50%);z-index:9990;display:none;flex-direction:column;gap:12px;',
      RAIL_LEFT ? 'left:24px;align-items:flex-start}' : 'right:24px;align-items:flex-end}',
      '@media(min-width:768px){.at-rail{display:flex}}',
      '.at-count{font-size:10px;letter-spacing:.2em;opacity:.4;margin-bottom:4px;font-variant-numeric:tabular-nums;color:var(--at-fg)}',
      '.at-ch{pointer-events:auto;display:flex;align-items:center;gap:10px;background:none;border:0;padding:0;cursor:pointer;color:var(--at-fg);font:inherit;',
      RAIL_LEFT ? 'flex-direction:row-reverse}' : '}',
      '.at-ch span{font-size:9px;letter-spacing:.2em;text-transform:uppercase;white-space:nowrap;opacity:0;transition:opacity .2s}',
      '.at-ch:hover span{opacity:.45}.at-ch.is-on span{opacity:.7}',
      '.at-ch i{width:6px;height:6px;border-radius:999px;background:currentColor;opacity:.25;transition:all .2s}',
      '.at-ch.is-on i{opacity:1;background:var(--at-accent);transform:scale(1.25)}',
      '.at-bar{position:fixed;left:0;right:0;bottom:0;height:1px;z-index:9990;background:rgba(128,128,128,.2);display:none}',
      '.at-bar>i{display:block;height:100%;width:0;background:var(--at-accent)}',
    ].join('')
    document.head.appendChild(css)

    // ---- DOM ----------------------------------------------------------
    var root = document.createElement('div')
    root.className = 'at-root'

    var pill = document.createElement('button')
    pill.type = 'button'
    pill.className = 'at-pill'
    pill.innerHTML =
      '<span class="at-ic"><svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg></span><b style="font-weight:inherit"></b>'
    var icon = pill.querySelector('.at-ic')
    var text = pill.querySelector('b')
    text.textContent = LABELS.play
    pill.setAttribute('aria-label', LABELS.play)
    // A sticky hero keeps its artwork pinned while the page scrolls; a pill
    // anchored to the DOCUMENT then slides upward across a picture that is not
    // moving, which reads as broken. Living inside the hero fixes both: it
    // holds its place, and it leaves when the hero does.
    function findAnchor() {
      if (O.anchor === false) return null
      if (O.anchor) return document.querySelector(O.anchor)
      var named = document.querySelector('.hero-sticky, [data-tour-anchor]')
      if (named) return named
      // Otherwise look for a STICKY block that fills the first screen. Only
      // sticky: a `fixed` element at the top is a nav bar, not a hero, and
      // hanging the pill off a nav would make it follow the whole page again.
      var nodes = document.querySelectorAll('header, section, div')
      for (var i = 0; i < nodes.length && i < 400; i++) {
        var el = nodes[i]
        if (getComputedStyle(el).position !== 'sticky') continue
        var r = el.getBoundingClientRect()
        if (r.top <= 4 && r.height >= innerHeight * 0.7 && r.width >= innerWidth * 0.7) return el
      }
      return null
    }
    var anchorEl = findAnchor()
    if (anchorEl) {
      if (getComputedStyle(anchorEl).position === 'static') anchorEl.style.position = 'relative'
      pill.classList.add('at-in')
      anchorEl.appendChild(pill)
    } else {
      root.appendChild(pill)
    }

    var rail, count, dots = []
    var autoChapters = !(Array.isArray(O.chapters) && O.chapters.length)

    function buildRail() {
      showRail = O.rail !== false && chapters.length > 1
      if (rail) { rail.remove(); rail = null; dots = [] }
      if (!showRail) return
      rail = document.createElement('div')
      rail.className = 'at-rail'
      count = document.createElement('div')
      count.className = 'at-count'
      rail.appendChild(count)
      chapters.forEach(function (c) {
        var b = document.createElement('button')
        b.type = 'button'
        b.className = 'at-ch'
        b.setAttribute('aria-label', c.label)
        b.innerHTML = '<span></span><i></i>'
        b.querySelector('span').textContent = c.label
        b.addEventListener('click', function () { stop(); goTo(c) })
        rail.appendChild(b)
        dots.push(b)
      })
      root.appendChild(rail)
      onScroll()
    }

    // SPA builds (React/Vue) render their sections after this script runs — re-scan
    function resync() {
      if (!autoChapters) return
      var next = collectChapters()
      if (next.length !== chapters.length) { chapters = next; buildRail() }
    }

    var bar = document.createElement('div')
    bar.className = 'at-bar'
    bar.innerHTML = '<i></i>'
    var barFill = bar.querySelector('i')
    root.appendChild(bar)
    document.body.appendChild(root)

    // ---- geometry -----------------------------------------------------
    function maxScroll() { return document.documentElement.scrollHeight - window.innerHeight }
    function chapterTop(c) {
      if (typeof c.at === 'number') return c.at * maxScroll()
      var el = c.id && document.getElementById(c.id)
      return el ? el.getBoundingClientRect().top + window.scrollY : null
    }
    function goTo(c) {
      var top = chapterTop(c)
      if (top === null) return
      window.scrollTo({ top: top, behavior: 'smooth' })
    }

    // ---- the tour loop -------------------------------------------------
    var raf = 0, playing = false, pos = 0, lastTs = 0, startTs = 0, startedAt = 0

    function setIcon(p) {
      icon.innerHTML = p
        ? '<svg viewBox="0 0 24 24"><path d="M6 5h4v14H6zM14 5h4v14h-4z"/></svg><span class="at-ring"></span>'
        : '<svg viewBox="0 0 24 24"><path d="M8 5v14l11-7z"/></svg>'
    }

    function start() {
      if (playing) return
      playing = true
      startedAt = performance.now()
      pos = window.scrollY
      measurePinned()
      beats = collectBeats()
      beatIdx = 0; holdUntil = 0
      while (beats[beatIdx] && beatY(beats[beatIdx]) < pos) beatIdx++
      rate = isPinned(pos + window.innerHeight * 0.5) ? SPEED : CONTENT_SPEED
      lastTs = 0
      startTs = 0
      document.documentElement.style.scrollBehavior = 'auto' // a global smooth-scroll would fight us
      setIcon(true)
      text.textContent = LABELS.stop
      pill.setAttribute('aria-label', LABELS.stop)
      pill.setAttribute('aria-pressed', 'true')
      bar.style.display = 'block'
      raf = requestAnimationFrame(step)
    }

    function stop() {
      if (!playing) return
      playing = false
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      // the visitor took over mid-performance — drop every demo hover state,
      // otherwise a card stays lit under a pointer that is not there
      holdUntil = 0
      clearDemo()
      document.documentElement.style.scrollBehavior = ''
      setIcon(false)
      text.textContent = LABELS.play
      pill.setAttribute('aria-label', LABELS.play)
      pill.setAttribute('aria-pressed', 'false')
      bar.style.display = 'none'
    }

    /* Regions where SCROLL IS TIME: a tall block whose sticky child renders one
       screen (VELARE's 340vh hero over a 100vh camera flight). There the base
       speed is the film's pace and must not change. Everywhere else the same
       pace is a crawl — an ordinary section is read in a second, not in eight. */
    var pinned = []
    function measurePinned() {
      pinned = []
      var nodes = document.querySelectorAll('header, section, div')
      for (var i = 0; i < nodes.length && i < 400; i++) {
        var el = nodes[i]
        if (getComputedStyle(el).position !== 'sticky') continue
        var host = el.parentElement
        if (!host) continue
        var r = host.getBoundingClientRect()
        if (r.height < window.innerHeight * 1.5) continue   // not scroll-driven
        pinned.push([r.top + window.scrollY, r.bottom + window.scrollY])
      }
    }
    function isPinned(y) {
      for (var i = 0; i < pinned.length; i++) if (y >= pinned[i][0] && y < pinned[i][1]) return true
      return false
    }
    window.addEventListener('resize', measurePinned)

    var rate = SPEED                                    // eased so the change is never a jolt

    /* ---- the director -------------------------------------------------
       A tour that only scrolls shows the page but not the WORK: the hover
       states, the reveals, the effects we built. So the tour stops at the
       beats, performs them, and moves on. */
    var beats = [], beatIdx = 0, holdUntil = 0, walkT0 = 0, walkIdx = -1, walkItems = []

    function collectBeats() {
      var out = []
      ;(Array.isArray(O.beats) ? O.beats : []).forEach(function (b) {
        var el = b.at && document.querySelector(b.at)
        if (el) out.push({ el: el, hold: b.hold || 0, walk: b.walk || null, step: b.step || 800,
                           click: b.click || null, align: b.align || 'center' })
      })
      document.querySelectorAll('[data-tour-hold],[data-tour-walk],[data-tour-click]').forEach(function (el) {
        out.push({
          el: el,
          hold: parseInt(el.getAttribute('data-tour-hold'), 10) || 0,
          walk: el.getAttribute('data-tour-walk') || null,
          step: parseInt(el.getAttribute('data-tour-step'), 10) || 800,
          click: el.getAttribute('data-tour-click') || null,
          align: el.getAttribute('data-tour-align') || 'center'
        })
      })
      out.forEach(function (b) {
        if (!b.walk) return
        var n = b.el.querySelectorAll(b.walk).length
        b.hold = Math.max(b.hold, n * b.step + 500)     // the walk must fit inside the hold
      })
      out.sort(function (a, b) { return beatY(a) - beatY(b) })
      return out
    }
    function beatY(b) {
      var r = b.el.getBoundingClientRect()
      var top = r.top + window.scrollY
      // never park a beat under the floating nav — centring a tall block would
      // otherwise put its first line behind the pill
      var top_guard = typeof O.beatTop === 'number' ? O.beatTop : 120
      var off = b.align === 'top' ? top_guard : Math.max(top_guard, (window.innerHeight - r.height) / 2)
      return Math.max(0, Math.min(maxScroll(), Math.round(top - off)))
    }

    /* A script cannot create a real `:hover`. What it CAN do is fire the pointer
       events JS listens for, and mark the element so CSS can mirror its own
       hover rules — hence `.at-demo`. Enter/leave do not bubble, so they are
       dispatched up the ancestor chain the way a real pointer would. */
    function pev(el, type, x, y, bubbles) {
      var C = window.PointerEvent && type.indexOf('pointer') === 0 ? PointerEvent : MouseEvent
      el.dispatchEvent(new C(type, { bubbles: bubbles, cancelable: true, clientX: x, clientY: y,
                                     pointerType: 'mouse', view: window }))
    }
    function demoEnter(el, deep) {
      if (!el) return
      var r = el.getBoundingClientRect()
      var x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2)
      el.classList.add('at-demo')
      pev(el, 'pointerover', x, y, true); pev(el, 'mouseover', x, y, true)
      var n = el, k = 0
      while (n && k++ < 6) { pev(n, 'pointerenter', x, y, false); pev(n, 'mouseenter', x, y, false); if (!deep) break; n = n.parentElement }
      pev(el, 'pointermove', x, y, true); pev(el, 'mousemove', x, y, true)
    }
    function demoLeave(el, deep) {
      if (!el) return
      var r = el.getBoundingClientRect()
      var x = Math.round(r.left + r.width / 2), y = Math.round(r.top + r.height / 2)
      el.classList.remove('at-demo')
      pev(el, 'pointerout', x, y, true); pev(el, 'mouseout', x, y, true)
      var n = el, k = 0
      while (n && k++ < 6) { pev(n, 'pointerleave', x, y, false); pev(n, 'mouseleave', x, y, false); if (!deep) break; n = n.parentElement }
    }
    function clearDemo() {
      // a tapped item is left OPEN; tapping it again closes what the tour opened
      if (TOUCH && tapped) { try { tapped.click() } catch (e) { } tapped = null }
      document.querySelectorAll('.at-demo').forEach(function (el) { demoLeave(el, true) })
      walkItems = []; walkIdx = -1
    }

    function enterBeat(b, ts) {
      holdUntil = ts + b.hold
      if (b.click) { var c = document.querySelector(b.click); if (c) c.click() }
      if (b.walk) {
        walkItems = Array.prototype.slice.call(b.el.querySelectorAll(b.walk))
        walkIdx = -1; walkT0 = ts
      }
    }
    /* On a touch device hover does not exist, so demoing an item means TAPPING it
       — that is the interaction a phone visitor actually has. Guarded: never
       click something that would navigate away and end the tour. */
    var TOUCH = matchMedia('(hover: none)').matches
    var tapped = null
    function safeTap(el) {
      if (!el) return
      if (el.closest('a[href]')) return
      var a = el.querySelector('a[href]')
      if (a && (a.getAttribute('href') || '').charAt(0) !== '#') return
      el.click(); tapped = el
    }
    function runWalk(b, ts) {
      if (!walkItems.length) return
      var want = Math.floor((ts - walkT0) / b.step)
      if (want === walkIdx || want >= walkItems.length) return
      if (walkIdx >= 0) demoLeave(walkItems[walkIdx], false)
      walkIdx = want
      demoEnter(walkItems[walkIdx], true)
      if (TOUCH) safeTap(walkItems[walkIdx])
    }
    function leaveBeat(b) {
      if (b && b.click) { var c = document.querySelector(b.click); if (c) c.click() }
      clearDemo()
    }
    /* Test hooks. `__ATSTEP` lets a harness pump the director frame by frame:
       headless Chrome only produces frames when something damages the screen, so
       deep in a static page rAF stalls and the choreography cannot be exercised
       any other way. Costs one function reference in production. */
    window.__ATSTEP = function (ts) { return step(ts) }
    window.__AT = function () {
      return { playing: playing, pos: Math.round(pos), beats: beats.length, idx: beatIdx,
               hold: Math.round(holdUntil), now: Math.round(performance.now()),
               walk: walkIdx + '/' + walkItems.length, frames: frames,
               nextY: beats[beatIdx] ? beatY(beats[beatIdx]) : null }
    }

    var frames = 0
    function step(ts) {
      frames++
      if (!playing) return
      if (!startTs) startTs = ts
      var dt = Math.min(0.1, (ts - (lastTs || ts)) / 1000)
      lastTs = ts
      var ease = Math.min(1, (ts - startTs) / EASE_IN_MS)
      var cur = beats[beatIdx]

      if (holdUntil) {                                   // standing still, performing
        window.scrollTo(0, pos)                          // stay locked while sections re-render
        runWalk(cur, ts)
        if (ts >= holdUntil) { leaveBeat(cur); holdUntil = 0; beatIdx++ }
        raf = requestAnimationFrame(step)
        return
      }

      var target = isPinned(pos + window.innerHeight * 0.5) ? SPEED : CONTENT_SPEED
      rate += (target - rate) * Math.min(1, dt * 3.5)    // ~0.3s to change gear
      pos += rate * window.innerHeight * ease * dt

      while (cur && beatY(cur) < pos - window.innerHeight) { beatIdx++; cur = beats[beatIdx] }
      if (cur) {
        var y = beatY(cur)
        if (pos >= y) { pos = y; window.scrollTo(0, pos); enterBeat(cur, ts); raf = requestAnimationFrame(step); return }
      }

      var max = maxScroll()
      if (pos >= max) { window.scrollTo(0, max); stop(); return }
      window.scrollTo(0, pos)
      raf = requestAnimationFrame(step)
    }

    pill.addEventListener('click', function () { playing ? stop() : start() })

    // ---- hand control back ---------------------------------------------
    function bail(e) {
      if (!playing || performance.now() - startedAt < 150) return
      if (e.target instanceof Node && root.contains(e.target)) return
      stop()
    }
    window.addEventListener('wheel', bail, { passive: true })
    window.addEventListener('touchstart', bail, { passive: true })
    window.addEventListener('mousedown', bail)
    window.addEventListener('keydown', function (e) {
      if (['ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Escape'].indexOf(e.key) >= 0) bail(e)
    })
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop() })

    // ---- progress + active chapter --------------------------------------
    var sraf = 0
    function onScroll() {
      if (sraf) return
      sraf = requestAnimationFrame(function () {
        sraf = 0
        var max = maxScroll()
        var p = max > 0 ? Math.max(0, Math.min(1, window.scrollY / max)) : 0
        barFill.style.width = (p * 100).toFixed(2) + '%'
        if (!showRail) return
        var line = window.innerHeight * 0.45
        var idx = 0
        chapters.forEach(function (c, i) {
          var top = chapterTop(c)
          if (top !== null && top - window.scrollY <= line) idx = i
        })
        dots.forEach(function (d, i) { d.classList.toggle('is-on', i === idx) })
        count.textContent = String(idx + 1).padStart(2, '0') + ' / ' + String(chapters.length).padStart(2, '0')
      })
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    buildRail()
    onScroll()
    ;[400, 1200, 3000].forEach(function (ms) { setTimeout(resync, ms) })
    window.addEventListener('load', resync)
  })
})()
