import { useEffect, useRef, useState } from 'react';

const pad = (n) => String(n).padStart(2, '0');
const reduceMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * 详情页章节导航（替代原「横排文字 tab + 整页 2px 进度条」）
 * ------------------------------------------------------------------
 * 三段，各司其职：
 *   1. 顶部：每章一段的进度条，随滚动逐段填满；触底一次置满
 *   2. 右上角胶囊「03 / 06 · 章节名」→ 紧贴自身弹出小下拉目录
 *   3. 右侧竖排刻度 → 在刻度那一列原地展开完整目录卡
 * 进度用 ref 直写 transform，滚动时只有「当前章节变化」才触发重渲染。
 * 不改动任何文案与数据，纯导航层。
 */
export default function ChapterNav({ sections }) {
  const [active, setActive] = useState(sections[0]?.id || '');
  const [menuOpen, setMenuOpen] = useState(false);
  const [tocOpen, setTocOpen] = useState(false);
  const segRefs = useRef([]);
  const btnRef = useRef(null);
  const menuRef = useRef(null);
  const tocRef = useRef(null);

  const total = sections.length;
  const index = Math.max(0, sections.findIndex((s) => s.id === active));
  const current = sections[index] || sections[0];

  useEffect(() => {
    let raf = 0;
    const sync = () => {
      raf = 0;
      const vh = window.innerHeight;
      const line = window.scrollY + vh * 0.34;
      /* 触底判定：到底时最后一段永远算不满（阅读线还停在章内），
         所以到底就整体置满，并把当前章节锁到末节 */
      const maxScroll = document.documentElement.scrollHeight - vh;
      const atEnd = maxScroll > 0 && window.scrollY >= maxScroll - 2;
      const tops = sections.map((s) => {
        const el = document.getElementById(s.id);
        return el ? el.getBoundingClientRect().top + window.scrollY : null;
      });
      const pageBottom = document.documentElement.scrollHeight;
      let cur = sections[0]?.id || '';
      sections.forEach((s, i) => {
        const top = tops[i];
        const seg = segRefs.current[i];
        if (top == null || !seg) return;
        // 进度区间取本章顶部到下一章顶部，避免章节自身高度（含嵌套/懒加载图）把进度算乱
        let nextTop = pageBottom;
        for (let j = i + 1; j < tops.length; j += 1) {
          if (tops[j] != null && tops[j] > top) { nextTop = tops[j]; break; }
        }
        const span = Math.max(1, nextTop - top);
        const p = atEnd ? 1 : Math.min(1, Math.max(0, (line - top) / span));
        seg.style.transform = `scaleX(${p.toFixed(4)})`;
        if (atEnd || p > 0.015) cur = s.id;
      });
      setActive((prev) => (prev === cur ? prev : cur));
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(sync); };
    sync();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      if (raf) cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, [sections]);

  const anyOpen = menuOpen || tocOpen;

  // Esc 关闭、点外部关闭（胶囊与刻度本身算内部，否则点一下先被关掉再打开）
  useEffect(() => {
    if (!anyOpen) return undefined;
    const closeAll = () => { setMenuOpen(false); setTocOpen(false); };
    const onKey = (e) => {
      if (e.key === 'Escape') { closeAll(); btnRef.current?.focus(); }
    };
    const onDown = (e) => {
      const t = e.target;
      if (menuRef.current?.contains(t)) return;
      if (tocRef.current?.contains(t)) return;
      if (btnRef.current?.contains(t)) return;
      if (t.closest && t.closest('.detail-rail')) return;
      closeAll();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
    };
  }, [anyOpen]);

  useEffect(() => {
    if (menuOpen) menuRef.current?.querySelector('a')?.focus({ preventScroll: true });
  }, [menuOpen]);
  useEffect(() => {
    if (tocOpen) tocRef.current?.querySelector('a')?.focus({ preventScroll: true });
  }, [tocOpen]);

  const jump = (id) => {
    setMenuOpen(false);
    setTocOpen(false);
    document.getElementById(id)?.scrollIntoView({
      behavior: reduceMotion() ? 'auto' : 'smooth',
      block: 'start',
    });
  };

  const renderList = () => (
    <ol className="detail-toc-list">
      {sections.map((s, i) => (
        <li key={s.id}>
          <a
            href={`#${s.id}`}
            className={s.id === active ? 'is-active' : undefined}
            aria-current={s.id === active ? 'true' : undefined}
            onClick={(e) => { e.preventDefault(); jump(s.id); }}
          >
            <span className="detail-toc-num">{pad(i + 1)}</span>
            <span className="detail-toc-label">{s.label}</span>
          </a>
        </li>
      ))}
    </ol>
  );

  return (
    <>
      <header className="detail-nav">
        <a href="#/projects" className="detail-nav-back">← 全部作品</a>

        {/* 入口一：胶囊 + 贴自己的小下拉 */}
        <div className="detail-chapter">
          <button
            type="button"
            ref={btnRef}
            className={`detail-chapter-btn${menuOpen ? ' is-open' : ''}`}
            aria-expanded={menuOpen}
            aria-controls="detail-menu"
            aria-haspopup="true"
            onClick={() => { setTocOpen(false); setMenuOpen((v) => !v); }}
          >
            <span className="detail-chapter-num">{pad(index + 1)}<i>/</i>{pad(total)}</span>
            <span className="detail-chapter-name">{current?.label || ''}</span>
            <i className="detail-chapter-caret" aria-hidden="true">▾</i>
          </button>

          <div
            className={`detail-menu${menuOpen ? ' is-open' : ''}`}
            id="detail-menu"
            ref={menuRef}
            aria-hidden={!menuOpen}
            inert={!menuOpen ? '' : undefined}
          >
            {renderList()}
          </div>
        </div>

        {/* 分段进度：每章一段，滚动到位即填满 */}
        <div className="detail-progress" aria-hidden="true">
          {sections.map((s, i) => (
            <span key={s.id} className="detail-progress-seg">
              <i ref={(el) => { segRefs.current[i] = el; }} />
            </span>
          ))}
        </div>
      </header>

      {/* 入口二：右侧刻度，点一下在刻度那一列原地展开完整目录 */}
      <aside className="detail-rail" aria-label="章节刻度">
        {sections.map((s, i) => (
          <button
            type="button"
            key={s.id}
            className={`detail-rail-item${s.id === active ? ' is-active' : ''}`}
            data-label={`${pad(i + 1)} ${s.label}`}
            aria-label={`展开目录，第 ${i + 1} 节：${s.label}`}
            aria-haspopup="dialog"
            aria-expanded={tocOpen}
            onClick={() => { setMenuOpen(false); setTocOpen((v) => !v); }}
          />
        ))}
      </aside>

      <div
        className={`detail-toc${tocOpen ? ' is-open' : ''}`}
        id="detail-toc"
        ref={tocRef}
        role="dialog"
        aria-label="本页目录"
        aria-hidden={!tocOpen}
        inert={!tocOpen ? '' : undefined}
      >
        <p className="detail-toc-title">本页目录 · {total} 节</p>
        {renderList()}
      </div>
    </>
  );
}
