import { useEffect } from 'react';
import Header from './Header';
import Hero from './Hero';
import About from './About';
import Projects from './Projects';
import Strengths from './Strengths';
import Footer from './Footer';
import ScrollProgress from './ScrollProgress';
import { takePendingAnchor, getSavedHomeScroll } from '../hooks/useHashRoute';

/**
 * 首页：纵向叙事  Hero → About → Projects → Strengths → Footer(Contact)
 * 首页的滚动定位只在这里负责（App 不再参与）：
 *   - 地址是 #/<区块>（如 #/projects）→ 定位到该区块
 *   - 从详情页返回 → 恢复进入详情前的位置，位置为 0 也照样回顶
 */
export default function Home() {
  useEffect(() => {
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const hash = window.location.hash || '';
    const anchor = takePendingAnchor() || (hash.match(/^#\/?([a-z][\w-]*)$/) || [])[1];

    if (anchor) {
      requestAnimationFrame(() => {
        const el = document.getElementById(anchor);
        if (el) el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' });
        else window.scrollTo({ top: 0, left: 0, behavior: 'instant' });
      });
      return undefined;
    }

    const y = Math.max(0, getSavedHomeScroll());
    const settle = () => window.scrollTo({ top: y, left: 0, behavior: 'instant' });
    settle();
    if (y === 0) return undefined;

    // 首页海报 / 缩略图加载会改变文档高度，位置可能被钳位：在用户动手之前持续校正
    let ro = null;
    let timer = 0;
    const stop = () => {
      clearTimeout(timer);
      ro?.disconnect();
      ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((t) => window.removeEventListener(t, stop));
    };
    if ('ResizeObserver' in window) {
      ro = new ResizeObserver(() => {
        if (Math.abs(window.scrollY - y) > 1) settle();
      });
      ro.observe(document.body);
      ['wheel', 'touchstart', 'pointerdown', 'keydown'].forEach((t) => window.addEventListener(t, stop, { passive: true }));
      timer = setTimeout(stop, 2000);
    }
    return stop;
  }, []);

  return (
    <>
      {/* 背景氛围层 */}
      <div className="bg-grid"></div>
      <div className="bg-glow"></div>
      <div className="bg-noise"></div>

      <ScrollProgress />
      <Header />

      <main id="main" tabIndex={-1}>
        <Hero />
        <About />
        <Projects />
        <Strengths />
      </main>

      <Footer />
    </>
  );
}
