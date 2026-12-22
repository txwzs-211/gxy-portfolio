/**
 * FM2「三幕导演席」内容数据
 * ------------------------------------------------------------------
 * 素材来自 31 秒成片逐帧核实后的实帧（public/assets/director/fm2/），
 * 两个切点为成片第 221 帧（约 7.37s，切入球员通道）与第 477 帧
 * （约 15.90s，进入球场），按 30fps 换算。
 *
 * 这里只写画面里看得见、以及项目资料已确认的事实：
 * 不写生成参数、不写未核实的分辨率，界面也不显示编造的时间码。
 * `seek` 仅用于用户主动点选时的寻址，是实测帧号换算值。
 */

const frame = (n, suffix = '') => `/assets/director/fm2/f${String(n).padStart(3, '0')}${suffix}.webp`;
const frameSmall = (n) => frame(n, '-s');

export const FM2_CUTS = { tunnel: 221, stadium: 477, fps: 30 };

export const fm2Acts = [
  {
    id: 'act-1',
    num: '01',
    label: '出金预告',
    en: 'THE PULL',
    headline: '先知道抽中了稀有角色，但不知道是谁',
    /** 这一幕让观众知道什么 */
    know: '卡包被撕开，绿色卡背和人物剪影从包里升起。观众先收到「出金了」的信号，身份仍然被藏住。',
    /** 我为什么安排在这里 */
    why: '把「有奖」和「是谁」拆成两件事：第一段只负责把期待感立起来，不给任何可以提前猜出球员的信息。',
    /** 成片哪里能看见 */
    see: '撕开的 FM2 卡包、绿色卡背与剪影，卡面始终没有正面。',
    seek: 1.0,
    frames: [30, 150, 205],
    poster: frame(150),
    next: { label: '看球员卡剪影道具', anchor: 'props' },
  },
  {
    id: 'act-2',
    num: '02',
    label: '通道揭秘',
    en: 'THE CLUES',
    headline: '把国籍、位置、俱乐部拆开出现，让猜测有递进',
    know: '镜头进入球员通道，NED 荷兰国旗、CB 位置、LIV 利物浦队徽依次浮出；球员始终背身，看不到正脸。',
    why: '一次只给一条线索，观众可以边看边收窄猜测范围。身份信息被拆成三段，悬念才不会在亮相前泄掉。',
    see: '通道里的三条信息条与背景大屏：荷兰国旗、POSITION / CB、Liverpool 队徽。',
    seek: FM2_CUTS.tunnel / FM2_CUTS.fps,
    frames: [255, 315, 390, 435],
    poster: frame(255),
    next: { label: '看球员通道场景资产', anchor: 'scenes' },
  },
  {
    id: 'act-3',
    num: '03',
    label: '舞台定格',
    en: 'THE REVEAL',
    headline: '线索收束后给人物完整亮相，镜头停住让身份落地',
    know: '进入球场，聚光把人物完整交给观众：106 OVR、维吉尔·范戴克、CB 中后卫、荷兰、利物浦。',
    why: '三条线索全部对上之后才给正脸，最后用定格把结果看清楚，完成从期待到确认的情绪释放。',
    see: '舞台聚光下的完整亮相，以及右侧球员档案定格。',
    seek: FM2_CUTS.stadium / FM2_CUTS.fps,
    frames: [510, 840],
    poster: frame(510),
    next: { label: '看角色与场景资产', anchor: 'char' },
  },
];

/** 供列表渲染用的实帧地址 */
export const actFrames = (act) => act.frames.map((n) => ({ full: frame(n), small: frameSmall(n), n }));
