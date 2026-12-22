import { useEffect, useRef, useState } from 'react';

const reduceMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * 导演席：一台播放器，两种看法
 * ------------------------------------------------------------------
 *   - 成片：默认海报，访客主动点播放；原生控件可用
 *   - 拆解：默认暂停，点选分段先出实帧，再跳到成片对应位置，不擅自播放
 *
 * 一个项目有多支成片时，上方可以切换成片；同一时间页面上只有一台播放器。
 * 每支成片的分段来自 data/director.js，没有分段数据的成片只显示播放器。
 *
 * 边界规则：
 *   - 只有用户点选分段才会发起 seek；播放进度只更新高亮和说明
 *   - 媒体未就绪时只保留最后一次 seek 请求，画面到位后才撤掉实帧
 *   - 离屏、切到后台、切换成片或离开页面时暂停并清理
 *
 * anchors：本页真实存在的资产分区 id。分段末尾的「看某某资产」只在本页
 * 确有该分区时出现，避免跳到不存在的位置。
 */
export default function DirectorSeat({ films, title, anchors }) {
  const [index, setIndex] = useState(0);
  const film = films[index] || films[0];

  return (
    <section id="film" className="director-seat" aria-label="成片与分段拆解">
      {films.length > 1 && (
        <div className="ds-films" role="group" aria-label="选择成片">
          {films.map((f, i) => (
            <button
              type="button"
              key={f.src}
              className={i === index ? 'is-active' : undefined}
              aria-pressed={i === index}
              onClick={() => setIndex(i)}
            >
              {f.label}{f.duration ? <span>{f.duration}</span> : null}
            </button>
          ))}
        </div>
      )}
      {/* 换成片时整台播放器重新挂载，上一支的播放和 seek 状态不会带过来 */}
      <Seat
        key={film.src}
        film={film}
        title={films.length > 1 ? `${title} · ${film.label}` : title}
        anchors={anchors}
      />
    </section>
  );
}

function Seat({ film, title, anchors }) {
  const acts = film.acts || [];
  const hasActs = acts.length > 0;
  const filmPoster = film.poster || acts[0]?.poster;

  const [mode, setMode] = useState('film'); // 'film' | 'acts'
  const [active, setActive] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showStill, setShowStill] = useState(true);

  const videoRef = useRef(null);
  const stageRef = useRef(null);
  const tabRefs = useRef([]);
  // 与 active 同步的即时值：快速连按方向键时不能依赖异步的 state
  const activeRef = useRef(0);
  // 请求在元数据就绪前也要保留；play 事件可能先于 loadedmetadata 到达。
  const latestSeek = useRef(null);

  const act = acts[active] || acts[0];
  const inActs = mode === 'acts' && hasActs;
  const poster = inActs ? act.poster : filmPoster;
  const next = act?.next && (!anchors || anchors.includes(act.next.anchor)) ? act.next : null;

  const applyPendingSeek = () => {
    const v = videoRef.current;
    const request = latestSeek.current;
    if (!v || !request || request.sent || v.readyState < 1 || v.error) return;
    try {
      v.currentTime = request.target;
      request.sent = true;
    } catch {
      latestSeek.current = null;
      v.pause();
      setFailed(true);
    }
  };

  const requestSeek = (target) => {
    latestSeek.current = { target, sent: false };
    const v = videoRef.current;
    // preload="none" 的视频在播放前不会取元数据；直接进拆解模式时要主动加载，否则永远停在实帧上
    if (v && v.readyState < 1 && !v.error) v.load();
    applyPendingSeek();
  };

  const onSeeked = (e) => {
    const request = latestSeek.current;
    const v = e.currentTarget;
    if (!request?.sent || v.seeking || v.readyState < 2) return;
    if (Math.abs(v.currentTime - request.target) > 0.1) return;
    latestSeek.current = null;
    setShowStill(false);
  };

  /** 切段：等待最新 seek 完成后露出成片静帧，不播放 */
  const selectAct = (i) => {
    if (i === activeRef.current) return;
    activeRef.current = i;
    const v = videoRef.current;
    if (v) v.pause();
    setActive(i);
    setShowStill(true);
    requestSeek(acts[i].seek);
  };

  const switchMode = (nextMode) => {
    if (nextMode === mode) return;
    const v = videoRef.current;
    if (v) v.pause();
    latestSeek.current = null;
    setMode(nextMode);
    if (nextMode === 'acts') {
      setShowStill(true);
      requestSeek(acts[active].seek);
    } else {
      setShowStill(false);
    }
  };

  const play = () => {
    const v = videoRef.current;
    if (!v || failed) return;
    // 键盘启动后，播放按钮会卸载。先把焦点交给原生播放控件。
    v.focus({ preventScroll: true });
    v.play().catch((error) => {
      if (error.name !== 'AbortError' && videoRef.current === v && v.paused) {
        setFailed(true);
        setPlaying(false);
        setShowStill(true);
      }
    });
  };

  // 离屏 / 切页暂停；卸载时清理监听
  useEffect(() => {
    const v = videoRef.current;
    const stage = stageRef.current;
    if (!v || !stage) return undefined;

    const onVisibility = () => { if (document.hidden) v.pause(); };
    document.addEventListener('visibilitychange', onVisibility);

    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => { if (en.intersectionRatio < 0.2) v.pause(); });
    }, { threshold: [0, 0.2, 0.5, 1] });
    io.observe(stage);

    return () => {
      v.pause();
      latestSeek.current = null;
      io.disconnect();
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  // tablist 键盘：方向键 / Home / End 切换，只改状态与实帧，不自动播放
  const onTabKeyDown = (e) => {
    const last = acts.length - 1;
    let i = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') i = activeRef.current === last ? 0 : activeRef.current + 1;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') i = activeRef.current === 0 ? last : activeRef.current - 1;
    else if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = last;
    if (i == null) return;
    e.preventDefault();
    selectAct(i);
    tabRefs.current[i]?.focus({ preventScroll: true });
  };

  // 播放进度只更新高亮和说明，不回调 seek
  const onTimeUpdate = (e) => {
    if (!hasActs || latestSeek.current) return; // 切段期间忽略旧位置的进度事件
    const t = e.currentTarget.currentTime;
    let i = 0;
    for (let k = 0; k < acts.length; k += 1) if (t >= acts[k].seek) i = k;
    if (i !== activeRef.current) { activeRef.current = i; setActive(i); }
  };

  // 本站是 hash 路由，href="#xxx" 不能交给浏览器（会被当成路由），一律拦截后原地滚动
  const jump = (e, anchor) => {
    e.preventDefault();
    const el = document.getElementById(anchor);
    if (!el) return;
    el.scrollIntoView({ behavior: reduceMotion() ? 'auto' : 'smooth', block: 'start' });
  };

  const stillSize = film.portrait ? { width: 240, height: 427 } : { width: 360, height: 203 };

  return (
    <>
      {hasActs && (
        <div className="ds-head">
          <div className="ds-head-id">
            <span className="ds-eyebrow">导演席 / 片段拆解</span>
            <span className="ds-count">{String(active + 1).padStart(2, '0')} <i>/</i> {String(acts.length).padStart(2, '0')}</span>
          </div>
          <div className="ds-modes" role="group" aria-label="观看模式">
            <button
              type="button"
              className={mode === 'film' ? 'is-active' : undefined}
              aria-pressed={mode === 'film'}
              onClick={() => switchMode('film')}
            >看成片{film.duration && ` · ${film.duration}`}</button>
            <button
              type="button"
              className={mode === 'acts' ? 'is-active' : undefined}
              aria-pressed={mode === 'acts'}
              onClick={() => switchMode('acts')}
            >{acts.length === 3 ? '拆解三幕' : `拆解 ${acts.length} 段`}</button>
          </div>
        </div>
      )}

      <div className={`ds-stage${film.portrait ? ' is-portrait' : ''}`} ref={stageRef}>
        <video
          ref={videoRef}
          className="ds-video"
          controls
          playsInline
          preload="none"
          controlsList="nodownload noremoteplayback"
          disablePictureInPicture
          poster={poster || undefined}
          aria-label={title}
          onContextMenu={(e) => e.preventDefault()}
          onLoadedMetadata={applyPendingSeek}
          onSeeked={onSeeked}
          onCanPlay={onSeeked}
          onTimeUpdate={onTimeUpdate}
          onPlay={(e) => {
            if (document.hidden || e.currentTarget.paused) {
              e.currentTarget.pause();
              return;
            }
            setPlaying(true);
            if (!latestSeek.current) setShowStill(false);
          }}
          onPlaying={(e) => {
            // 解码恢复后可能已越过目标帧，避免低帧率下实帧一直遮住播放画面。
            const v = e.currentTarget;
            const request = latestSeek.current;
            if (request?.sent && !v.paused && !v.seeking && v.readyState >= 2 &&
                v.currentTime >= request.target - 0.1 && v.currentTime < request.target + 1) {
              latestSeek.current = null;
              setShowStill(false);
            }
          }}
          onPause={() => setPlaying(false)}
          onError={() => {
            latestSeek.current = null;
            setPlaying(false);
            setFailed(true);
            setShowStill(true);
          }}
        >
          <source src={film.src} type="video/mp4" />
          您的浏览器不支持视频播放。
        </video>

        {showStill && !failed && poster && (
          <img
            className="ds-still"
            src={poster}
            alt={inActs ? `${act.label} · 成片实帧` : `${title} 成片海报`}
          />
        )}

        {!playing && !failed && (!inActs || showStill) && (
          <button type="button" className={`ds-play${inActs ? ' ds-play--act' : ''}`} onClick={play}>
            <span aria-hidden="true">▶</span> {inActs ? '从这一段播放' : '播放成片'}
          </button>
        )}

        {failed && (
          <div className="ds-fail" role="alert">
            {poster && <img src={poster} alt="" />}
            <p>成片暂时无法加载{hasActs ? '，可先看实帧与下方拆解' : ''}</p>
            <button type="button" onClick={() => {
              const v = videoRef.current;
              if (!v) return;
              latestSeek.current = inActs ? { target: act.seek, sent: false } : null;
              setFailed(false);
              setShowStill(true);
              v.load();
              v.focus({ preventScroll: true });
            }}>重试</button>
          </div>
        )}
      </div>

      {inActs && (
        <>
          <div
            className="ds-tabs"
            role="tablist"
            aria-label="分段"
            style={{ '--ds-n': acts.length }}
            onKeyDown={onTabKeyDown}
          >
            {acts.map((a, i) => (
              <button
                type="button"
                key={a.id}
                ref={(el) => { tabRefs.current[i] = el; }}
                role="tab"
                id={`ds-tab-${i}`}
                aria-controls="ds-panel"
                aria-selected={i === active}
                tabIndex={i === active ? 0 : -1}
                className={i === active ? 'is-active' : undefined}
                onClick={() => selectAct(i)}
              >
                <span className="ds-tab-num">{a.num}</span>
                <span className="ds-tab-label">{a.label}</span>
                {a.en && <span className="ds-tab-en">{a.en}</span>}
              </button>
            ))}
          </div>

          <div className="ds-panel" id="ds-panel" role="tabpanel" aria-labelledby={`ds-tab-${active}`}>
            <h3 className="ds-headline">{act.headline}</h3>
            <dl className="ds-notes" style={{ '--ds-n': act.notes.length }}>
              {act.notes.map(([label, text]) => (
                <div key={label}><dt>{label}</dt><dd>{text}</dd></div>
              ))}
            </dl>

            <div
              className={`ds-frames${film.portrait ? ' is-portrait' : ''}`}
              role="region"
              tabIndex={0}
              aria-label={`${act.label} 成片实帧`}
            >
              {act.stills.map((s) => (
                <figure key={s.src}>
                  <img src={s.src} alt={`${act.label} · 成片 ${s.cap} 处的画面`} loading="lazy" decoding="async" {...stillSize} />
                  <figcaption>实帧 · {s.cap}</figcaption>
                </figure>
              ))}
            </div>

            {next && (
              <a className="ds-next" href={`#${next.anchor}`} onClick={(e) => jump(e, next.anchor)}>
                {next.label} →
              </a>
            )}
          </div>
        </>
      )}
    </>
  );
}
