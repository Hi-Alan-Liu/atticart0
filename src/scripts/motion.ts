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
  },
  (ctx) => {
    const { motion, wide } = ctx.conditions as { motion: boolean; wide: boolean };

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
    heroScroll();
    reveals();
    if (wide) worksClothesline();
    goodnight();

    return () => {
      gsap.ticker.remove(raf);
      lenis.destroy();
    };
  },
);

/** 開場：真實 logo 壓印出來（C 月 → 尖塔屋 → 金箔星芒）→ C 長成大月亮、尖塔屋展開成童話小屋 */
function playIntro() {
  const logo = document.querySelector<HTMLElement>('.hero__logo');
  const ringMark = document.querySelector<SVGSVGElement>('.mark--ring');
  const houseMark = document.querySelector<SVGSVGElement>('.mark--house');
  if (!logo || !ringMark || !houseMark) return;

  // 線條先藏起來，等著一筆筆壓出
  const hideStroke = (p: SVGPathElement) => {
    const len = p.getTotalLength() + 1;
    gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
  };
  const ringPaths = gsap.utils.toArray<SVGPathElement>('.mark--ring .groove-line, .mark--ring .groove-shadow');
  ringPaths.forEach(hideStroke);
  const grooves = gsap.utils.toArray<SVGGElement>('.mark--house .groove');
  grooves.forEach((g) => g.querySelectorAll<SVGPathElement>('path').forEach(hideStroke));
  const sparks = gsap.utils.toArray<SVGGElement>('.mark__spark');
  gsap.set(sparks, { scale: 0, rotation: -70, transformOrigin: '50% 50%' });
  gsap.set(logo, { opacity: 1 });
  gsap.set('.hero__logotype', { opacity: 0 });

  // 把 logo 的 C 對齊到大月亮、logo 的尖塔屋對齊到童話屋（螢幕座標，變身開始時量一次）
  type Fit = { s: number; ox: number; oy: number; dx: number; dy: number };
  const measure = (from: string, to: string, el: Element, anchor: 'center' | 'bottom'): Fit => {
    const a = document.querySelector(from)!.getBoundingClientRect();
    const b = document.querySelector(to)!.getBoundingClientRect();
    const e = el.getBoundingClientRect();
    const s = anchor === 'center' ? b.width / a.width : b.height / a.height;
    const ax = a.left + a.width / 2;
    const ay = anchor === 'center' ? a.top + a.height / 2 : a.bottom;
    const bx = b.left + b.width / 2;
    const by = anchor === 'center' ? b.top + b.height / 2 : b.bottom;
    return { s, ox: ax - e.left, oy: ay - e.top, dx: bx - ax, dy: by - ay };
  };
  let fits: { ring: Fit; house: Fit } | null = null;
  const fit = () =>
    (fits ??= {
      ring: measure('.mark__ref', '.moon__ref', ringMark, 'center'),
      house: measure('.mark__house-ref', '.house__ref', houseMark, 'bottom'),
    });

  const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
  // 1. C 月壓紋：線條沿弧畫出，陰影隨後加深
  tl.to(ringPaths, { strokeDashoffset: 0, duration: 1.5, ease: 'power2.inOut' }, 0.15).fromTo(
    '.mark--ring .groove-shadow',
    { opacity: 0 },
    { opacity: 1, duration: 1.1 },
    0.7,
  );
  // 2. 尖塔屋：A 形尖頂、橫槓、塔身依序壓出
  grooves.forEach((g, i) => {
    tl.to(g.querySelectorAll('path'), { strokeDashoffset: 0, duration: 0.6, ease: 'power2.inOut' }, 0.9 + i * 0.13);
  });
  // 3. 金箔星芒沿著 C 的左緣一顆顆蹦出、閃一下
  sparks.forEach((s, i) => {
    const at = 1.55 + i * 0.12;
    tl.to(s, { scale: 1, rotation: 0, duration: 0.55, ease: 'back.out(2.6)' }, at).fromTo(
      s.querySelector('.glint'),
      { opacity: 0 },
      { opacity: 0.95, duration: 0.14, yoyo: true, repeat: 1, ease: 'sine.inOut' },
      at + 0.2,
    );
  });
  tl.fromTo(
    '.hero__logotype',
    { opacity: 0, letterSpacing: '0.95em', y: 6 },
    { opacity: 1, letterSpacing: '0.55em', y: 0, duration: 1 },
    2.3,
  );

  // 4. 變身：C 放大成月亮，尖塔屋移到月亮上展開成童話屋
  tl.addLabel('morph', 3.7)
    .to('.hero__logotype', { opacity: 0, y: 14, duration: 0.45, ease: 'power2.in' }, 'morph')
    .to(
      ringMark,
      {
        x: () => fit().ring.dx,
        y: () => fit().ring.dy,
        scale: () => fit().ring.s,
        transformOrigin: () => `${fit().ring.ox}px ${fit().ring.oy}px`,
        duration: 1.6,
        ease: 'power3.inOut',
      },
      'morph',
    )
    .to(
      houseMark,
      {
        x: () => fit().house.dx,
        y: () => fit().house.dy,
        scale: () => fit().house.s,
        transformOrigin: () => `${fit().house.ox}px ${fit().house.oy}px`,
        duration: 1.4,
        ease: 'power3.inOut',
      },
      'morph',
    )
    .to('.mark__sparks', { opacity: 0, duration: 0.8 }, 'morph+=0.5')
    .to('.hero__scene .scene', { opacity: 1, duration: 0.7, ease: 'none' }, 'morph+=1.0')
    .to(ringMark, { opacity: 0, duration: 0.5, ease: 'none' }, 'morph+=1.35')
    .to(houseMark, { opacity: 0, duration: 0.45, ease: 'none' }, 'morph+=1.2')
    .set(logo, { autoAlpha: 0 }, 'morph+=1.9')
    // 童話屋一塊塊展開
    .from('.h-tower', { scaleY: 0.25, transformOrigin: '50% 100%', duration: 0.9, ease: 'back.out(1.6)' }, 'morph+=1.15')
    .from('.h-spire', { y: 40, scaleY: 0, transformOrigin: '50% 100%', duration: 0.8, ease: 'back.out(2)' }, 'morph+=1.4')
    .from('.h-annex', { scaleX: 0, transformOrigin: '0% 100%', duration: 0.7, ease: 'back.out(1.8)' }, 'morph+=1.5')
    .from('.h-chimney', { y: 24, opacity: 0, duration: 0.5 }, 'morph+=1.7')
    .from('.h-flag', { scale: 0, transformOrigin: '0% 100%', duration: 0.6, ease: 'back.out(3)' }, 'morph+=1.95')
    .from('.h-balcony, .h-lantern, .h-vine', { opacity: 0, y: -8, duration: 0.6, stagger: 0.1 }, 'morph+=1.8')
    .from('.h-bush', { scale: 0, transformOrigin: '50% 100%', duration: 0.6, ease: 'back.out(2)' }, 'morph+=1.6')
    .from('.cloud', { opacity: 0, duration: 1.2, stagger: 0.12 }, 'morph+=1.4')
    .from('.moon__rim', { opacity: 0, duration: 1 }, 'morph+=1.5')
    .to('.hero__scene .sparks', { opacity: 1, duration: 1.2, stagger: 0.18 }, 'morph+=1.3');
  // 窗燈一盞盞亮起
  gsap.utils.toArray<SVGElement>('.house .win').forEach((w, i) => {
    tl.call(() => w.classList.add('lit'), [], `morph+=${2.2 + i * 0.3}`);
  });
  tl.fromTo(
    '.hero__eyebrow, .hero__title, .hero__lede',
    { opacity: 0, y: 18 },
    { opacity: 1, y: 0, duration: 1, stagger: 0.14 },
    'morph+=1.9',
  ).to('.hero__cue', { opacity: 1, duration: 0.8 }, '-=0.4');

  // 使用者一開始就往下捲，開場加速播完，不讓人等
  const hurry = () => tl.timeScale(4);
  window.addEventListener('wheel', hurry, { once: true, passive: true });
  window.addEventListener('touchmove', hurry, { once: true, passive: true });
  window.addEventListener('keydown', hurry, { once: true });
}

/** 捲動：金箔星芒分層視差，鏡頭推進閣樓圓窗，以珍珠白轉進下一段 */
function heroScroll() {
  const tl = gsap.timeline({
    scrollTrigger: { trigger: '.hero', start: 'top top', end: '+=140%', scrub: 0.8, pin: true },
  });
  tl.to('.hero__copy', { opacity: 0, y: -60, duration: 0.25, ease: 'none' }, 0);
  tl.fromTo('.hero__cue', { opacity: 1 }, { opacity: 0, duration: 0.12, ease: 'none', immediateRender: false }, 0.02);
  gsap.utils.toArray<SVGGElement>('.hero__scene .sparks').forEach((g) => {
    const depth = Number(g.dataset.depth ?? 0.3);
    tl.to(g, { y: -320 * depth, duration: 1, ease: 'none' }, 0);
  });
  // 閣樓圓窗在 SVG 座標 (713.1, 531.2)（HeroMoon.astro：屋子原點 (720,660)、縮放 1.15、圓窗 (-6,-112)）
  tl.to('.hero__scene .scene', { scale: 30, svgOrigin: '713.1 531.2', duration: 1, ease: 'power3.in' }, 0.1);
  tl.to('.hero__warm', { opacity: 1, duration: 0.2, ease: 'none' }, 0.86);
  // 已整片珍珠白時讓 hero 透明，露出疊在下面的 #about（見 global.css），避免多捲一整個空白畫面
  tl.to('.hero', { autoAlpha: 0, duration: 0.04, ease: 'none' }, 1.06);
}

function reveals() {
  gsap.utils.toArray<HTMLElement>('[data-reveal]').forEach((el) => {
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
  gsap.set(frames, { transformOrigin: '50% 0%' });
  const swing = frames.map((f) => gsap.quickTo(f, 'rotation', { duration: 0.8, ease: 'power3.out' }));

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
        const r = gsap.utils.clamp(-6, 6, self.getVelocity() / -250);
        swing.forEach((fn) => fn(r));
      },
      onLeave: () => swing.forEach((fn) => fn(0)),
      onLeaveBack: () => swing.forEach((fn) => fn(0)),
    },
  });
}

/** 尾聲：金箔新月落進紙雕城市，窗燈亮起 */
function goodnight() {
  const footer = document.querySelector<HTMLElement>('.goodnight');
  if (!footer) return;
  const st = { trigger: footer, start: 'top bottom', end: 'center center', scrub: 0.6 };
  // 金箔新月從右上方緩緩落定、微微轉正
  gsap.from('.goodnight__moon', { yPercent: -70, xPercent: 30, rotation: -28, scale: 1.35, opacity: 0, ease: 'none', scrollTrigger: st });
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
