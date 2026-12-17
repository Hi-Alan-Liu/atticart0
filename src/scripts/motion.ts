// 全站動態：GSAP + ScrollTrigger + Lenis。
// 一律用 gsap.matchMedia 判斷，偏好「減少動態」時只顯示最終畫面。
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

const root = document.documentElement;
(window as any).__motionReady = true;

// 導覽列：背景與月相進度（與動畫偏好無關）
const nav = document.querySelector<HTMLElement>('.nav');
const moonShadow = document.querySelector<SVGCircleElement>('.nav__moon-shadow');
const updateNav = () => {
  const max = root.scrollHeight - window.innerHeight;
  const p = max > 0 ? Math.min(window.scrollY / max, 1) : 0;
  moonShadow?.setAttribute('cx', (14 - 23 * p).toFixed(2));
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

/** 開場：logo 一筆一筆畫出 → 化為月亮與屋塔房 → 窗燈亮起 */
function playIntro() {
  const strokes = gsap.utils.toArray<SVGPathElement>('.hero__logo .draw');
  strokes.forEach((p) => {
    const len = p.getTotalLength();
    gsap.set(p, { strokeDasharray: len, strokeDashoffset: len });
  });
  gsap.set('.hero__logo', { opacity: 1 });
  gsap.set('.hero__logotype', { opacity: 0, y: 8 });

  const tl = gsap.timeline({ defaults: { ease: 'power2.out' } });
  tl.to(strokes, { strokeDashoffset: 0, duration: 1.3, stagger: 0.22, ease: 'power1.inOut' })
    .to('.hero__logotype', { opacity: 1, y: 0, duration: 0.6 }, '-=0.5')
    .to('.hero__logo', { opacity: 0, scale: 1.5, duration: 0.9, ease: 'power2.in' }, '+=0.35')
    .to('.hero__scene .scene', { opacity: 1, duration: 1.1 }, '-=0.45')
    .from('.moon', { y: 240, duration: 1.8, ease: 'power3.out' }, '<')
    .from('.house', { y: 50, opacity: 0, duration: 1, ease: 'back.out(1.5)' }, '-=1.1')
    .to('.house .win', { attr: { fill: 'url(#windowLight)' }, duration: 0.01, stagger: 0.32 }, '-=0.2')
    .fromTo(
      '.hero__eyebrow, .hero__title, .hero__lede',
      { opacity: 0, y: 18 },
      { opacity: 1, y: 0, duration: 1, stagger: 0.14 },
      '-=0.9',
    )
    .to('.hero__cue', { opacity: 1, duration: 0.8 }, '-=0.4');

  // 使用者一開始就往下捲，開場加速播完，不讓人等
  const hurry = () => tl.timeScale(4);
  window.addEventListener('wheel', hurry, { once: true, passive: true });
  window.addEventListener('touchmove', hurry, { once: true, passive: true });
  window.addEventListener('keydown', hurry, { once: true });
}

/** 捲動：星空分層視差，鏡頭推進閣樓圓窗，轉進暖色屋內 */
function heroScroll() {
  const tl = gsap.timeline({
    scrollTrigger: { trigger: '.hero', start: 'top top', end: '+=140%', scrub: 0.8, pin: true },
  });
  tl.to('.hero__copy', { opacity: 0, y: -60, duration: 0.25, ease: 'none' }, 0);
  gsap.utils.toArray<SVGGElement>('.stars').forEach((g) => {
    const depth = Number(g.dataset.depth ?? 0.3);
    tl.to(g, { y: -260 * depth, duration: 1, ease: 'none' }, 0);
  });
  // 閣樓圓窗在 SVG 座標 (710, 400)
  tl.to('.hero__scene .scene', { scale: 16, svgOrigin: '710 400', duration: 1, ease: 'power3.in' }, 0.12);
  tl.to('.hero__warm', { opacity: 1, duration: 0.22, ease: 'none' }, 0.9);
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

/** 尾聲：月亮退回遠方的夜空 */
function goodnight() {
  gsap.from('.night__moon', {
    scale: 2.6,
    yPercent: 120,
    ease: 'none',
    scrollTrigger: { trigger: '.night', start: 'top bottom', end: 'center center', scrub: true },
  });
}
