import { useEffect, useMemo, useState } from 'react';
import { getProjectBySlug, getAdjacentProjects } from '../data/projects';
import { directorFor } from '../data/director';
import { dimsOf, thumb } from '../lib/media';
import AssetGroup from './AssetGroup';
import ChapterNav from './ChapterNav';
import DirectorSeat from './DirectorSeat';

// 没有分段数据的成片：普通原生播放器，加载失败时显示海报兜底，而不是黑屏
function Film({ v, multi }) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [v.src]);

  if (failed) {
    return (
      <figure className={`detail-film-wrap${v.portrait ? ' is-portrait' : ''}`}>
        {multi && (
          <figcaption>{v.label}{v.duration ? ` · ${v.duration}` : ''}</figcaption>
        )}
        <div className="detail-film-fail" role="alert">
          {v.poster ? <img src={v.poster} alt={v.label || '视频海报'} /> : null}
          <p>视频暂时无法加载，请稍后再试</p>
        </div>
      </figure>
    );
  }

  return (
    <figure className={`detail-film-wrap${v.portrait ? ' is-portrait' : ''}`}>
      {multi && (
        <figcaption>{v.label}{v.duration ? ` · ${v.duration}` : ''}</figcaption>
      )}
      <video
        className={`detail-film${v.portrait ? ' detail-film--portrait' : ''}`}
        controls playsInline preload="none"
        controlsList="nodownload noremoteplayback"
        disablePictureInPicture
        poster={v.poster || undefined}
        onContextMenu={(e) => e.preventDefault()}
        onError={() => setFailed(true)}
      >
        <source src={v.src} type="video/mp4" onError={() => setFailed(true)} />
        您的浏览器不支持视频播放。
      </video>
    </figure>
  );
}

/**
 * 详情页统一阅读顺序：概述 → 导演席（成片 + 分段拆解）→ 我的贡献 → 制作流程 → 资产 → 项目切换
 * 有视频才出成片，有 steps 才出流程，有 assetGroups 才出资产；目录只收录页面上真实存在的栏目。
 */
export default function ProjectDetail({ slug }) {
  const project = getProjectBySlug(slug);
  const { prev, next } = getAdjacentProjects(slug);

  // 页面切到后台时暂停本页所有视频：避免看不见还在播
  useEffect(() => {
    const onVisibility = () => {
      if (!document.hidden) return;
      document.querySelectorAll('.detail-page video').forEach((v) => v.pause());
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, []);

  const videos = useMemo(
    () => (project?.videos || []).filter((v) => v?.src?.trim()),
    [project],
  );
  const hasFilm = videos.length > 0;
  // 有分段数据的成片进导演席：成片和拆解共用一台播放器
  const seatFilms = useMemo(() => {
    const list = videos.map((v) => ({ ...v, acts: directorFor(v.src) }));
    return list.some((f) => f.acts) ? list : null;
  }, [videos]);
  const hasSteps = !!project?.steps?.length;
  const assetGroups = project?.assetGroups || [];
  const hasAssets = assetGroups.length > 0;

  // 目录与正文共用显示条件，资产组保留各自的直达锚点
  const sections = useMemo(() => {
    if (!project) return [];
    const arr = [{ id: 'overview', label: '概述' }];
    if (hasFilm) arr.push({ id: 'film', label: '成片' });
    arr.push({ id: 'contribution', label: '我的贡献' });
    if (hasSteps) arr.push({ id: 'process', label: '制作流程' });
    if (hasAssets) {
      arr.push({ id: 'assets', label: '资产' });
      assetGroups.forEach((g) => arr.push({ id: g.id, label: g.title }));
    }
    return arr;
  }, [project, hasFilm, hasSteps, hasAssets, assetGroups]);

  if (!project) {
    return (
      <div className="detail-notfound">
        <p>未找到该项目。</p>
        <a href="#/projects" className="detail-back-link">← 返回全部作品</a>
      </div>
    );
  }

  const sectionNumber = (id) => String(sections.findIndex((s) => s.id === id) + 1).padStart(2, '0');
  const coverDims = project.cover ? dimsOf(project.cover) : {};

  return (
    <div className="detail-page">
      <ChapterNav sections={sections} />

      <article className="detail-container" id="main" tabIndex={-1}>
        {/* 概述 */}
        <section id="overview" className="detail-hero">
          <p className="detail-eyebrow">
            <span>{project.num}</span> · {project.eyebrow}
          </p>
          <h1 className="detail-title">{project.title}</h1>

          {project.role && (
            <p className="detail-roleline">
              <span><i>我的职责</i>{project.role}</span>
            </p>
          )}

          {!seatFilms && project.cover && (
            <figure className="detail-cover">
              <img
                src={thumb(project.cover)}
                alt={`${project.title} 封面`}
                width={coverDims.width}
                height={coverDims.height}
                fetchpriority="high"
                decoding="async"
              />
            </figure>
          )}
        </section>

        {/* 导演席独立成段，避免与概述嵌套导致章节进度错乱 */}
        {seatFilms && (
          <section id="film" className="detail-section">
            <DirectorSeat films={seatFilms} title={project.title} anchors={assetGroups.map((g) => g.id)} />
          </section>
        )}

        {/* 导演席已提供 #film 和播放器，这里只留给没有分段数据的成片 */}
        {hasFilm && !seatFilms && (
          <section id="film" className="detail-section">
            <h2 className="detail-section-title"><span>{sectionNumber('film')}</span>成片视频</h2>
            <div className="detail-films">
              {videos.map((v) => (
                <Film key={v.src} v={v} multi={videos.length > 1} />
              ))}
            </div>
          </section>
        )}

        {/* 我的贡献 */}
        <section id="contribution" className="detail-section">
          <h2 className="detail-section-title"><span>{sectionNumber('contribution')}</span>我的贡献</h2>
          {project.desc && <p className="detail-desc">{project.desc}</p>}
          {hasAssets && (
            <nav className="detail-outputs" aria-label="查看本项目的制作成果">
              {assetGroups.map((group) => (
                <a
                  key={group.id}
                  href={`#${group.id}`}
                  onClick={(e) => {
                    const section = document.getElementById(group.id);
                    if (!section) return;
                    e.preventDefault();
                    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
                    section.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
                  }}
                >{group.title}</a>
              ))}
            </nav>
          )}
          <dl className="detail-facts">
            {project.year && <div><dt>年份</dt><dd>{project.year}</dd></div>}
            {!!project.tools?.length && <div><dt>工具栈</dt><dd>{project.tools.join(' / ')}</dd></div>}
          </dl>
          <div className="detail-tags">
            {(project.meta || []).map((m, i) => <span key={i}>{m}</span>)}
          </div>
        </section>

        {/* 制作流程 */}
        {hasSteps && (
          <section id="process" className="detail-section">
            <h2 className="detail-section-title"><span>{sectionNumber('process')}</span>制作流程</h2>
            <ol className="detail-steps">
              {project.steps.map((s, i) => (
                <li className="detail-step" key={i}>
                  <div className="detail-step-index">{String(i + 1).padStart(2, '0')}</div>
                  <div>
                    <h3>{s.title}</h3>
                    <p>{s.desc}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* 资产分区：标题锚点与各资产组平级，避免嵌套影响章节进度 */}
        {hasAssets && (
          <div className="detail-assets">
            <h2 className="detail-section-title detail-assets-head" id="assets"><span>{sectionNumber('assets')}</span>资产</h2>
            {assetGroups.map((g) => <AssetGroup group={g} key={g.id} />)}
          </div>
        )}

        {/* 上一 / 下一 */}
        <nav className="detail-pager">
          {prev ? (
            <a className="detail-pager-item" href={`#/work/${prev.slug}`}>
              <span className="detail-pager-dir">← 上一项目</span>
              <span className="detail-pager-name">{prev.title}</span>
            </a>
          ) : <span className="detail-pager-item is-disabled"><span className="detail-pager-dir">已是第一个</span></span>}

          <a className="detail-pager-all" href="#/projects">全部作品</a>

          {next ? (
            <a className="detail-pager-item detail-pager-item--right" href={`#/work/${next.slug}`}>
              <span className="detail-pager-dir">下一项目 →</span>
              <span className="detail-pager-name">{next.title}</span>
            </a>
          ) : <span className="detail-pager-item is-disabled detail-pager-item--right"><span className="detail-pager-dir">已是最后一个</span></span>}
        </nav>
      </article>
    </div>
  );
}
