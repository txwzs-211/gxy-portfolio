import { projects, categories, countAssets, readyVideoCount } from '../data/projects';
import { useScrollReveal } from '../hooks/useScrollReveal';
import { thumb } from '../lib/media';

/* bento 跨度按该组实际分组件数分配：每行 7+5 或 5+7 交替，末位落一张通栏，
   保证任何件数（1/2/3/4/5…）都不留半行空洞 */
const SIZE = { lg: 'lg', sm: 'sm', wide: 'wide' };

function layoutFor(n) {
  if (!n) return [];
  const out = [];
  let i = 0;
  let flip = false;
  while (n - i >= 2) {
    out.push(flip ? SIZE.sm : SIZE.lg, flip ? SIZE.lg : SIZE.sm);
    i += 2;
    flip = !flip;
  }
  if (i < n) out.push(SIZE.wide);
  return out;
}

function BentoCell({ p, span }) {
  const total = (p.videos || []).length;
  const ready = readyVideoCount(p);
  const assetN = countAssets(p);
  const sub = [
    total ? `成片 ${ready}/${total}` : `${assetN} 张视觉资产`,
    assetN && total ? `${assetN} 项资产` : null,
  ].filter(Boolean).join(' · ');

  return (
    <a
      className={`bento-cell bento-cell--${span}`}
      href={`#/work/${p.slug}`}
    >
      <img className="bento-img" src={thumb(p.cover)} alt={p.title} loading="lazy" draggable="false" />
      <div className="bento-veil"></div>
      <span className="bento-tag">{p.eyebrow.split(' / ')[0]}</span>
      <span className="bento-num">{p.num}</span>
      <div className="bento-body">
        <h3>{p.title}</h3>
        <p>{(p.meta || []).slice(0, 3).join(' · ')} · {sub}</p>
      </div>
      <span className="bento-go" aria-hidden="true">↗</span>
    </a>
  );
}

export default function Projects() {
  const ref = useScrollReveal();

  return (
    <section id="projects" className="works-x section" ref={ref}>
      <div className="sec-head">
        <h2 className="sec-title">SELECTED WORKS<span className="sec-arrow">↘</span></h2>
        <p className="sec-sub">精选作品</p>
        <p className="sec-note">按方向分类 · 点击进入项目详情（成片 / 角色 / 场景 / 关键帧）</p>
      </div>

      {categories.map((cat) => {
        const list = projects.filter((p) => p.category === cat.id);
        if (!list.length) return null;
        return (
          <div className="bento-group" key={cat.id}>
            <div className="bento-group-label">
              <span className="bento-group-bar"></span>
              <h4>{cat.label}</h4>
              <span className="bento-group-en">{cat.en}</span>
              <span className="bento-group-n">{list.length}</span>
            </div>
            <div className="bento-grid">
              {layoutFor(list.length).map((span, i) => (
                <BentoCell p={list[i]} span={span} key={list[i].slug} />
              ))}
            </div>
          </div>
        );
      })}
    </section>
  );
}
