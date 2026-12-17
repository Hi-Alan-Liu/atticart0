// 全站動態：GSAP + ScrollTrigger + Lenis。
// 一律用 gsap.matchMedia 判斷，偏好「減少動態」時只顯示最終畫面。
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

const root = document.documentElement;
(window as any).__motionReady = true;

// 導覽列：背景與 logo 進度（小 logo 的 C 以金箔描邊隨捲動畫滿；與動畫偏好無關）
const nav = document.querySelector<HTMLElement>('.nav');
const navProgress = document.querySelector<SVGPathElement>('.nav__progress');
const updateNav = () => {
  const max = root.scrollHeight - window.innerHeight;
  const p = max > 0 ? Math.min(window.scrollY / max, 1) : 0;
  if (navProgress) navProgress.style.strokeDashoffset = (1 - p).toFixed(4);
  nav?.classList.toggle('is-scrolled', window.scrollY > 40);
};
window.addEventListener('scroll', updateNav, { passive: true });
updateNav();

const mm = gsap.matchMedia();

mm.add(
  {
    motion: '(prefers-reduced-motion: no-preference)',
    wide: '(min-width: 768px)',
    // 平板直／橫（768–1100）與手機直式：上文下月；矮橫向（手機橫放）：不 pin、不推進
    stacked: '(max-width: 1100px) and (min-height: 501px)',
    short: '(orientation: landscape) and (max-height: 500px)',
  },
  (ctx) => {
    const { motion, wide, stacked, short } = ctx.conditions as { motion: boolean; wide: boolean; stacked: boolean; short: boolean };

    if (!motion) {
      root.classList.remove('js-motion');
      return;
    }
    root.classList.add('js-motion');

    // 平滑捲動
    const lenis = new Lenis({ anchors: true, lerp: 0.1 });
    lenis.on('scroll', ScrollTrigger.update);
    const raf = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(raf);
    gsap.ticker.lagSmoothing(0);

    playIntro();
    const undoStack = short ? unstackHero() : null;
    const heroPinned = short ? false : heroScroll(!wide, stacked);
    reveals(heroPinned);
    if (wide) worksClothesline();
    goodnight();

    return () => {
      undoStack?.();
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  },
);

/** 開場（約 2.8s）：logo 就在月牙原位壓印（C ＋尖塔屋同時畫線 → 星芒）→ C 旋轉 -25° 原地長大、
 *  月牙厚度從外緣長出 → logo 屋線稿交叉淡入成童話屋。h1 第 0 幀即可見，只把顏色由金收斂到墨色。
 *  模式由 Base.astro 首繪前的 inline script 決定：html[data-intro="full|skip"]；結束後改成 "done"。 */
function playIntro() {
  const skipBtn = document.querySelector<HTMLButtonElement>('.intro-skip');
  const h1 = document.querySelector<HTMLElement>('.hero__title');
  const wins = gsap.utils.toArray<SVGElement>('.house .win');
  try { sessionStorage.setItem('atticart:intro', '1'); } catch { /* 無痕模式等：只是下次再播一次 */ }

  const finish = () => {
    skipBtn?.remove();
    wins.forEach((w) => w.classList.add('lit'));
    if (root.dataset.intro === 'full') root.dataset.intro = 'done';
  };
  if (root.dataset.intro !== 'full' || !document.querySelector('.moonset')) {
    finish();
    return;
  }

  // 起點：logo C 半徑 = 0.42R（logo ×0.5）、不旋轉；屋線稿跟著 logo 一起（底邊中點在 (20,165)）
  // （直接寫 transform 屬性：GSAP 的 svgOrigin + smoothOrigin 會在既有 transform 上補位移，位置會跑掉）
  const ringEl = document.querySelector<SVGGElement>('.logo-ring');
  const houseEl = document.querySelector<SVGGElement>('.logo-house');
  const ring = { rot: 0, s: 0.5 };
  const houseMark = { x: 20, y: 165, s: 0.5 };
  const drawRing = () => ringEl?.setAttribute('transform', `rotate(${ring.rot.toFixed(3)}) scale(${ring.s.toFixed(4)})`);
  const drawHouseMark = () =>
    houseEl?.setAttribute('transform', `translate(${houseMark.x.toFixed(2)} ${houseMark.y.toFixed(2)}) scale(${houseMark.s.toFixed(4)})`);
  drawRing();
  drawHouseMark();
  gsap.set('.moon__cut, .moon__inner', { attr: { cx: 0, cy: 0, r: 412 } });
  gsap.set('.moon__rim', { opacity: 1 });
  const sparks = gsap.utils.toArray<SVGGElement>('.mark__spark');
  gsap.set(sparks, { scale: 0, rotation: -70, transformOrigin: '50% 50%' });
  const textColor = getComputedStyle(root).getPropertyValue('--text').trim() || '#3b3226';

  const tl = gsap.timeline({ defaults: { ease: 'power2.out' }, onComplete: done });
  // 1. 壓紋線：C 月與尖塔屋同時畫出（線寬不隨縮放變粗：vector-effect non-scaling-stroke）
  tl.to('.logo-groove path', { strokeDashoffset: 0, duration: 0.9, ease: 'power2.inOut' }, 0.1);
  gsap.utils.toArray<SVGGElement>('.logo-house .groove').forEach((g, i) => {
    tl.to(g.querySelectorAll('path'), { strokeDashoffset: 0, duration: 0.5, ease: 'power2.inOut' }, 0.2 + i * 0.05);
  });
  // 2. 星芒沿 C 左緣蹦出、閃一下（它們就是最終的月面金箔，之後不再淡出）
  sparks.forEach((s, i) => {
    const at = 0.8 + i * 0.045;
    tl.to(s, { scale: 1, rotation: 0, duration: 0.45, ease: 'back.out(2.6)' }, at).fromTo(
      s.querySelector('.glint'),
      { opacity: 0 },
      { opacity: 0.95, duration: 0.14, yoyo: true, repeat: 1, ease: 'sine.inOut' },
      at + 0.15,
    );
  });
  tl.fromTo('.logo-type', { opacity: 0, letterSpacing: '0.95em' }, { opacity: 1, letterSpacing: '0.55em', duration: 0.5 }, 0.9)
    .to('.logo-type', { opacity: 0, y: 10, duration: 0.25, ease: 'power2.in' }, 1.6);

  // 3. 變身：C 旋轉 -25°（開口 -10° → -35°）原地長大；屋線稿移到場景屋的位置
  tl.to(ring, { rot: -25, s: 400 / 336, duration: 0.8, ease: 'power2.inOut', onUpdate: drawRing }, 1.2)
    .to(houseMark, { x: 70, y: 292, s: 0.7, duration: 0.8, ease: 'power2.inOut', onUpdate: drawHouseMark }, 1.2)
    // 「往下滑」提示出場前先把略過鍵收掉，兩者不重疊（播完才從 DOM 移除）
    .to('.intro-skip', { autoAlpha: 0, duration: 0.2, ease: 'none' }, 2.4)
    .to('.moon, .moon__halo', { opacity: 1, duration: 0.3, ease: 'none' }, 1.7)
    // 月牙厚度從外緣長出：遮罩內圓由「蓋住整個外圓」移到最終位置
    .to('.moon__cut, .moon__inner', { attr: { cx: 98.3, cy: -68.9, r: 360 }, duration: 0.6, ease: 'power2.out' }, 1.8)
    .to('.logo-groove', { opacity: 0, duration: 0.3, ease: 'none' }, 2.1)
    // 屋：線稿與童話屋交叉淡入（不放大）
    .to('.logo-house', { opacity: 0, duration: 0.4, ease: 'none' }, 2.0)
    .to('.house', { opacity: 1, duration: 0.4, ease: 'none' }, 2.0)
    .from('.h-spire', { y: 40, scaleY: 0, transformOrigin: '50% 100%', duration: 0.4, ease: 'back.out(1.8)' }, 2.2)
    .from('.h-annex', { scaleX: 0, transformOrigin: '0% 100%', duration: 0.4, ease: 'back.out(1.8)' }, 2.28)
    .from('.h-bush', { scale: 0, transformOrigin: '50% 100%', duration: 0.4, ease: 'back.out(1.8)' }, 2.3)
    .from('.h-chimney', { y: 24, opacity: 0, duration: 0.4 }, 2.35)
    .from('.h-flag', { scale: 0, transformOrigin: '0% 100%', duration: 0.4, ease: 'back.out(3)' }, 2.45)
    .from('.h-balcony, .h-lantern, .h-vine', { opacity: 0, y: -8, duration: 0.35, stagger: 0.06 }, 2.35)
    .to('.cloud, .hero__scene .sparks', { opacity: 1, duration: 0.5, stagger: 0.1, ease: 'none' }, 2.0)
    // 標題：顏色收斂；次要文字淡入
    .to(h1, { color: textColor, duration: 0.5, ease: 'power1.out' }, 2.2)
    .fromTo('.hero__eyebrow, .hero__lede', { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.1 }, 2.2)
    .to('.hero__cue', { opacity: 1, duration: 0.3, ease: 'none' }, 2.6);
  wins.forEach((w, i) => tl.call(() => w.classList.add('lit'), [], 2.4 + i * 0.15));

  function done() {
    finish();
    gsap.set(h1, { clearProps: 'color' });
    removeListeners();
  }

  // 略過：按鈕或 Esc → 直接最終畫面，焦點移到 h1
  const skip = () => {
    tl.progress(1);
    if (h1) {
      h1.setAttribute('tabindex', '-1');
      h1.focus({ preventScroll: true });
    }
  };
  const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') skip(); };
  // 使用者一開始就往下捲，開場加速播完，不讓人等
  const hurry = () => tl.timeScale(4);
  const removeListeners = () => {
    window.removeEventListener('keydown', onKey);
    window.removeEventListener('wheel', hurry);
    window.removeEventListener('touchmove', hurry);
  };
  skipBtn?.addEventListener('click', skip);
  window.addEventListener('keydown', onKey);
  window.addEventListener('wheel', hurry, { once: true, passive: true });
  window.addEventListener('touchmove', hurry, { once: true, passive: true });
}

/** 捲動：鏡頭沿月牙內弧滑向閣樓圓窗（x 用 sine.out、y 用 sine.in 合成弧線）並推進，暖金光從窗心擴散，接 #about。
 *  回傳 false 表示這個版面不推進（矮橫向手機）。 */
function heroScroll(small: boolean, stacked: boolean): boolean {
  const hero = document.querySelector<HTMLElement>('.hero');
  const moonset = document.querySelector<SVGGElement>('.moonset');
  if (!hero || !moonset) return false;
  const Z = small ? 8 : 14;
  // 圓窗中心：moonset 本地 (63.1, 163.2) 經 CSS transform（依版面而不同）換算成 viewBox 座標
  const win = () => {
    const t = getComputedStyle(moonset).transform;
    const m = new DOMMatrix(t && t !== 'none' ? t : undefined);
    return { x: m.a * 63.1 + m.c * 163.2 + m.e, y: m.b * 63.1 + m.d * 163.2 + m.f };
  };

  const tl = gsap.timeline({
    scrollTrigger: {
      trigger: hero,
      start: 'top top',
      end: '+=110%',
      scrub: 0.8,
      pin: true,
      invalidateOnRefresh: true,
      // 紙雕陰影先在推進中段漸淡到 0（見下方 #hmLift），淡完才停用濾鏡：省效能、也避免高倍率下的濾鏡裁切框
      onUpdate: (self) => hero.classList.toggle('is-zooming', self.progress > 0.52),
      onLeave: () => hero.classList.add('is-gone'),
      onEnterBack: () => hero.classList.remove('is-gone'),
    },
  });
  tl.to('.hero__copy', stacked ? { opacity: 0, y: -60, duration: 0.15, ease: 'none' } : { opacity: 0, x: 40, y: -30, duration: 0.15, ease: 'none' }, 0);
  tl.fromTo('.hero__cue', { opacity: 1 }, { opacity: 0, duration: 0.08, ease: 'none', immediateRender: false }, 0.02);
  gsap.utils.toArray<SVGGElement>('.hero__scene .sparks').forEach((g) => {
    const depth = Number(g.dataset.depth ?? 0.3);
    tl.to(g, { y: -120 * depth, duration: 0.35, ease: 'none' }, 0);
  });
  // 起點寫死 1：開場期間它們被 CSS 隱藏，若讓 ScrollTrigger refresh 時去讀，會把 0 記成起點、開場後又被蓋回 0
  // 星芒隨視差慢慢淡出；雲跟著鏡頭放大往外飄，晚一點、慢一點才淡掉
  tl.fromTo('.hero__scene .sparks', { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.4, ease: 'power1.in', immediateRender: false }, 0.08);
  tl.fromTo('.hero__scene .cloud', { autoAlpha: 1 }, { autoAlpha: 0, duration: 0.4, ease: 'power1.in', immediateRender: false }, 0.3);
  // hero 專用的紙雕投影：屋子放大到滿版前漸淡，之後 is-zooming 再關濾鏡就看不出切換
  tl.to('#hmLift feDropShadow', { attr: { 'flood-opacity': 0 }, duration: 0.2, ease: 'sine.inOut' }, 0.3);
  tl.to('.scene-cam', { x: () => 720 - win().x, duration: 0.6, ease: 'sine.out' }, 0.1);
  tl.to('.scene-cam', { y: () => 450 - win().y, duration: 0.6, ease: 'sine.in' }, 0.1);
  tl.to('.hero__scene .scene', { scale: Z, svgOrigin: () => `${win().x} ${win().y}`, duration: 0.85, ease: 'power2.inOut' }, 0.1);
  tl.fromTo('.hero__warm', { opacity: 0, scale: 0.3 }, { opacity: 1, scale: 1.4, duration: 0.3, ease: 'power1.in' }, small ? 0.55 : 0.6);
  // #about 只有這一套淡入（reveals() 會排除它）
  tl.fromTo('#about [data-reveal]', { opacity: 0, y: 16 }, { opacity: 1, y: 0, duration: 0.12, ease: 'none' }, 0.88);
  // 整片暖光時讓 hero 透明（visibility:hidden），露出疊在下面的 #about（見 global.css），下方連結才點得到
  tl.to(hero, { autoAlpha: 0, duration: 0.12, ease: 'none' }, 0.88);
  return true;
}

/** 不推進的版面（矮橫向手機）：hero 與 #about 正常堆疊 */
function unstackHero() {
  const about = document.querySelector<HTMLElement>('#about');
  if (about) about.style.marginTop = '0';
  return () => about?.style.removeProperty('margin-top');
}

function reveals(excludeAbout: boolean) {
  gsap.utils
    .toArray<HTMLElement>('[data-reveal]')
    .filter((el) => !(excludeAbout && el.closest('#about')))
    .forEach((el) => {
      gsap.to(el, {
        opacity: 1,
        y: 0,
        duration: 1.1,
        ease: 'power3.out',
        scrollTrigger: { trigger: el, start: 'top 88%', once: true },
      });
    });
}

/** 作品：固定畫面改為橫向移動，捲得越快畫框擺得越大 */
function worksClothesline() {
  const section = document.querySelector<HTMLElement>('.works');
  const track = document.querySelector<HTMLElement>('.works__track');
  if (!section || !track) return;
  section.classList.add('is-pinned');

  // 畫框靠 transform 橫移進畫面，原生 lazy 可能來不及判斷：快捲到作品區時整排先載
  ScrollTrigger.create({
    trigger: section,
    start: 'top bottom+=800',
    once: true,
    onEnter: () => track.querySelectorAll('img').forEach((img) => { img.loading = 'eager'; }),
  });

  const frames = gsap.utils.toArray<HTMLElement>('.work figure');
  const cards = gsap.utils.toArray<HTMLElement>('.work');
  gsap.set(frames, { transformOrigin: '50% 0%' });
  const swing = frames.map((f) => gsap.quickTo(f, 'rotation', { duration: 0.8, ease: 'power3.out' }));

  // 停止落定：pin 區內容一直在動，hover 不可靠；捲動停下（scrub 追上後再等 150ms）時，
  // 最靠近畫面中央的那張轉正、陰影加深（.is-settled）。純視覺，不動焦點。
  let settleTimer = 0;
  const unsettle = () => {
    window.clearTimeout(settleTimer);
    cards.forEach((c) => c.classList.remove('is-settled'));
  };
  const settle = () => {
    swing.forEach((fn) => fn(0)); // 捲動停了，擺盪也回正
    const mid = window.innerWidth / 2;
    let best: HTMLElement | null = null;
    let bestD = Infinity;
    cards.forEach((c) => {
      const r = c.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - mid);
      if (d < bestD) { bestD = d; best = c; }
    });
    (best as HTMLElement | null)?.classList.add('is-settled');
  };

  const distance = () => track.scrollWidth - window.innerWidth;
  gsap.to(track, {
    x: () => -distance(),
    ease: 'none',
    scrollTrigger: {
      trigger: '.works__pin',
      start: 'top top',
      end: () => `+=${distance()}`,
      pin: true,
      scrub: 0.6,
      invalidateOnRefresh: true,
      onUpdate: (self) => {
        const r = gsap.utils.clamp(-4, 4, self.getVelocity() / -350);
        swing.forEach((fn) => fn(r));
        unsettle();
        if (self.isActive) settleTimer = window.setTimeout(settle, 750);
      },
      onToggle: (self) => { if (self.isActive) settleTimer = window.setTimeout(settle, 750); },
      onLeave: () => { swing.forEach((fn) => fn(0)); unsettle(); },
      onLeaveBack: () => { swing.forEach((fn) => fn(0)); unsettle(); },
    },
  });
}

/** 尾聲：金箔新月落進紙雕城市，窗燈亮起 */
function goodnight() {
  const footer = document.querySelector<HTMLElement>('.goodnight');
  if (!footer) return;
  const st = { trigger: footer, start: 'top bottom', end: 'center center', scrub: 0.6 };
  // 月牙（與 hero 同角度）從右上方緩緩落定，-12° 轉回 0
  gsap.from('.goodnight__moon', { yPercent: -60, xPercent: 25, rotation: -12, scale: 1.2, opacity: 0, ease: 'none', scrollTrigger: st });
  // 紙雕城市分層視差：後景慢、前景快
  gsap.from('.skyline__back', { y: 40, ease: 'none', scrollTrigger: st });
  gsap.from('.skyline__mid', { y: 24, ease: 'none', scrollTrigger: st });
  // 窗燈一盞盞亮起
  gsap.from('.skyline__lit', {
    opacity: 0,
    duration: 0.5,
    stagger: { each: 0.08, from: 'random' },
    scrollTrigger: { trigger: '.skyline', start: 'top 92%', once: true },
  });
}

/* ===== 互動回饋（與 matchMedia 無關，只綁一次；事件發生時才檢查「減少動態」） ===== */
const prefersReduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** 主 CTA（導覽列「預約課程」）按下時，從右上象限迸出 3 顆 logo 四芒星（5／7／9px，平滑金，400ms） */
function ctaSparks() {
  const cta = document.querySelector<HTMLElement>('.nav__cta');
  if (!cta) return;
  const burst = [
    { s: 9, a: -18, d: 20 },
    { s: 7, a: -52, d: 24 },
    { s: 5, a: -84, d: 17 },
  ];
  cta.addEventListener('pointerdown', () => {
    if (prefersReduced()) return;
    burst.forEach(({ s, a, d }, i) => {
      const el = document.createElement('span');
      el.className = 'cta-spark';
      el.setAttribute('aria-hidden', 'true');
      el.style.setProperty('--s', `${s}px`);
      el.style.right = `${10 - s / 2}px`;
      el.style.top = `${4 - s / 2}px`;
      cta.appendChild(el);
      const rad = (a * Math.PI) / 180;
      const x = Math.cos(rad) * d;
      const y = Math.sin(rad) * d;
      el.animate(
        [
          { transform: 'translate(0, 0) scale(0) rotate(-45deg)', opacity: 0 },
          { transform: `translate(${x * 0.6}px, ${y * 0.6}px) scale(1.15) rotate(0deg)`, opacity: 1, offset: 0.45 },
          { transform: `translate(${x}px, ${y}px) scale(0) rotate(30deg)`, opacity: 0 },
        ],
        { duration: 400, delay: i * 40, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' },
      ).onfinish = () => el.remove();
    });
  });
}

/** 觸控裝置：按下時加 .is-pressed（:active 在 iOS／部分 WebView 不可靠），金鈕放開後補一次光掃（.is-released，700ms） */
function touchFeedback() {
  if (!matchMedia('(hover: none)').matches) return;
  const PRESSABLE = '.btn, .lantern a';
  let pressed: HTMLElement | null = null;
  const release = () => { pressed?.classList.remove('is-pressed'); pressed = null; };
  document.addEventListener('pointerdown', (e) => {
    pressed = (e.target as Element | null)?.closest?.<HTMLElement>(PRESSABLE) ?? null;
    pressed?.classList.add('is-pressed');
  }, { passive: true });
  document.addEventListener('pointercancel', release, { passive: true });
  document.addEventListener('pointerup', (e) => {
    release();
    const btn = (e.target as Element | null)?.closest?.<HTMLElement>('.btn--gold');
    if (!btn || prefersReduced()) return;
    btn.classList.remove('is-released');
    void btn.offsetWidth; // 重播動畫
    btn.classList.add('is-released');
    window.setTimeout(() => btn.classList.remove('is-released'), 700);
  }, { passive: true });
}

/** 小舖漂浮：區段不在畫面附近時暫停，省電 */
function pauseShopFloat() {
  const shop = document.querySelector<HTMLElement>('.shop');
  if (!shop || !('IntersectionObserver' in window)) return;
  new IntersectionObserver(([e]) => shop.classList.toggle('is-offscreen', !e.isIntersecting), { rootMargin: '200px 0px' }).observe(shop);
}

ctaSparks();
touchFeedback();
pauseShopFloat();
