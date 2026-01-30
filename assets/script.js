/* Judwa interactions:
   - Mobile nav toggle
   - Reveal-on-scroll
   - Subtle motion blur tied to scroll velocity (fancy, but safe)
*/

(function(){
  const root = document.documentElement;
  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Mobile nav (simple overlay via toggling a class + cloning links)
  const navBtn = document.querySelector('[data-navbtn]');
  const nav = document.querySelector('.nav');
  let sheet;

  function buildSheet(){
    if (sheet) return;
    sheet = document.createElement('div');
    sheet.className = 'sheet';
    sheet.innerHTML = `
      <div class="sheet__backdrop" data-sheet-close></div>
      <div class="sheet__panel" role="dialog" aria-modal="true" aria-label="Menu">
        <div class="sheet__head">
          <div class="brand brand--mini"><span class="brand__mark"></span><span class="brand__text">Judwa</span></div>
          <button class="sheet__close" data-sheet-close aria-label="Close menu">✕</button>
        </div>
        <div class="sheet__links"></div>
      </div>
    `;
    document.body.appendChild(sheet);

    const links = sheet.querySelector('.sheet__links');
    if (nav) {
      nav.querySelectorAll('a').forEach(a => {
        const c = a.cloneNode(true);
        c.classList.add('sheet__link');
        links.appendChild(c);
      });
    }

    sheet.querySelectorAll('[data-sheet-close]').forEach(el=>{
      el.addEventListener('click', closeSheet);
    });
  }

  function openSheet(){
    buildSheet();
    sheet.classList.add('is-open');
    navBtn && navBtn.setAttribute('aria-expanded', 'true');
    document.body.style.overflow = 'hidden';
  }
  function closeSheet(){
    if (!sheet) return;
    sheet.classList.remove('is-open');
    navBtn && navBtn.setAttribute('aria-expanded', 'false');
    document.body.style.overflow = '';
  }

  if (navBtn){
    navBtn.addEventListener('click', ()=>{
      const expanded = navBtn.getAttribute('aria-expanded') === 'true';
      expanded ? closeSheet() : openSheet();
    });
  }

  // Reveal (trigger early so you don't see blank panels while swiping)
  const revealEls = Array.from(document.querySelectorAll('.reveal'));
  const snapScroller = document.querySelector('[data-snap]');
  const io = new IntersectionObserver((entries)=>{
    entries.forEach(e=>{
      if (e.isIntersecting) e.target.classList.add('is-in');
    });
  }, {
    root: snapScroller || null,
    threshold: 0.01,
    rootMargin: '20% 0px -10% 0px'
  });
  revealEls.forEach(el=> io.observe(el));

  // Motion blur based on scroll velocity
  // IMPORTANT: the story page scrolls inside .snap, not the window.
  // We apply motion blur only to the background (blobs/grid), keeping text crisp.
  if (!prefersReduced){
    const scroller = document.querySelector('[data-snap]') || window;
    let lastY = (scroller === window) ? window.scrollY : scroller.scrollTop;
    let lastT = performance.now();
    let raf = 0;
    let endTimer = 0;

    function setBlur(px){
      root.style.setProperty('--motion', px.toFixed(2) + 'px');
      document.body.classList.add('is-scrolling');
      clearTimeout(endTimer);
      endTimer = setTimeout(()=>{
        // ease back to 0 quickly after scroll stops
        root.style.setProperty('--motion', '0px');
        document.body.classList.remove('is-scrolling');
      }, 120);
    }

    function tick(){
      raf = 0;
      const y = (scroller === window) ? window.scrollY : scroller.scrollTop;
      const t = performance.now();
      const dy = Math.abs(y - lastY);
      const dt = Math.max(16, t - lastT);
      const v = dy / dt; // px per ms

      // Subtle background smear only (0..14px)
      const blur = Math.min(14, Math.max(0, v * 80));
      setBlur(blur);

      lastY = y;
      lastT = t;
    }

    const onScroll = ()=>{
      if (!raf) raf = requestAnimationFrame(tick);
    };

    if (scroller === window){
      window.addEventListener('scroll', onScroll, { passive: true });
    } else {
      scroller.addEventListener('scroll', onScroll, { passive: true });
    }

    // initialize
    root.style.setProperty('--motion', '0px');
  } else {
    root.style.setProperty('--motion', '0px');
  }


  // Cursor glow (desktop + mobile touch)
  const cursor = document.querySelector('[data-cursor]');
  if (cursor && !prefersReduced){
    const move = (x,y)=>{
      cursor.style.left = (x - 260) + 'px';
      cursor.style.top  = (y - 260) + 'px';
    };
    const onMove = (e)=>{
      document.body.classList.add('has-cursor');
      move(e.clientX, e.clientY);
    };
    window.addEventListener('mousemove', onMove, { passive:true });
    window.addEventListener('touchstart', (e)=>{
      const t = e.touches && e.touches[0];
      if (!t) return;
      document.body.classList.add('has-cursor');
      move(t.clientX, t.clientY);
    }, { passive:true });
    window.addEventListener('touchmove', (e)=>{
      const t = e.touches && e.touches[0];
      if (!t) return;
      move(t.clientX, t.clientY);
    }, { passive:true });
  }

  // Crossfade between snap panels (continuous, no blank space)
  const snap = document.querySelector('[data-snap]');
  const panels = snap ? Array.from(snap.querySelectorAll('[data-panel]')) : [];
  function applyCrossfade(){
    if (!snap || panels.length === 0) return;
    const vh = snap.clientHeight || window.innerHeight;
    const mid = vh * 0.5;

    for (const p of panels){
      const wrap = p.querySelector('.wrap');
      if (!wrap) continue;
      const r = p.getBoundingClientRect();
      const center = r.top + (r.height * 0.5);
      const dist = Math.abs(center - mid);
      const norm = Math.min(1, dist / (vh * 0.8));
      const opacity = 1 - (norm ** 1.25);
      const shift = (norm * 18);
      const scale = 1 - (norm * 0.02);
      const blur  = Math.min(6, norm * 5);

      wrap.style.setProperty('--panelOpacity', opacity.toFixed(3));
      wrap.style.setProperty('--panelShift', (shift).toFixed(2) + 'px');
      wrap.style.setProperty('--panelScale', scale.toFixed(3));
      wrap.style.setProperty('--panelBlur', blur.toFixed(2) + 'px');
    }
  }
  if (snap && !prefersReduced){
    applyCrossfade();
    snap.addEventListener('scroll', ()=> requestAnimationFrame(applyCrossfade), { passive:true });
    window.addEventListener('resize', ()=> requestAnimationFrame(applyCrossfade), { passive:true });
  }

  // Signup demo handler
  window.JUDWA = window.JUDWA || {};
  window.JUDWA.handleSignup = function(ev){
    ev.preventDefault();
    const form = ev.target;
    const status = document.getElementById('formStatus');
    const email = (form.email?.value || '').trim();
    if (!email){
      status && (status.textContent = 'Please enter your email.');
      return false;
    }
    status && (status.textContent = 'Thanks — you\'re on the list (demo). Hook this up to your backend.');
    form.reset();
    return false;
  };

  // Inject sheet styles (kept in JS to keep CSS file clean)
  const sheetCSS = document.createElement('style');
  sheetCSS.textContent = `
    .sheet{ position:fixed; inset:0; z-index:80; display:none; }
    .sheet.is-open{ display:block; }
    .sheet__backdrop{ position:absolute; inset:0; background: rgba(0,0,0,.55); backdrop-filter: blur(10px); }
    .sheet__panel{
      position:absolute; right: 12px; left: 12px; top: 74px;
      border-radius: 22px;
      border: 1px solid rgba(255,255,255,.14);
      background: rgba(10,14,24,.78);
      backdrop-filter: blur(16px);
      box-shadow: 0 30px 90px rgba(0,0,0,.55);
      overflow:hidden;
      transform: translateY(-8px);
      animation: sheetIn .25s cubic-bezier(.2,.9,.2,1) forwards;
    }
    @keyframes sheetIn{ to { transform: translateY(0); } }
    .sheet__head{
      display:flex; align-items:center; justify-content:space-between;
      padding: 14px 14px 10px;
      border-bottom: 1px solid rgba(255,255,255,.08);
    }
    .sheet__close{
      width: 38px; height: 38px;
      border-radius: 999px;
      border: 1px solid rgba(255,255,255,.14);
      background: rgba(255,255,255,.06);
      color: rgba(255,255,255,.9);
      cursor:pointer;
    }
    .sheet__links{ padding: 10px; display:grid; gap: 8px; }
    .sheet__link{
      display:flex;
      padding: 12px 12px;
      border-radius: 16px;
      border: 1px solid rgba(255,255,255,.12);
      background: rgba(255,255,255,.05);
      color: rgba(255,255,255,.86);
      font-weight: 750;
    }
    .sheet__link:hover{ background: rgba(255,255,255,.07); }
  `;
  document.head.appendChild(sheetCSS);
})();
