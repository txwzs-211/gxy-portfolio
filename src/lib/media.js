/**
 * 图片资源工具
 * ------------------------------------------------------------------
 * 列表 / 网格 / 轮播一律用 /assets/thumbs/ 下的缩略图（宽 760，体积约为原图 1/4），
 * 灯箱与大图仍用原图 —— 浏览快，想「批量扒图」拿到的也只是缩略图。
 * 缩略图与原图同名，镜像放在 /assets/thumbs/<原路径> 下。
 */
import IMAGE_DIMS from '../data/image-dims.json';

const THUMB_PREFIXES = ['/assets/covers/', '/assets/gallery/'];

export function thumb(src) {
  if (!src || typeof src !== 'string') return src;
  if (!THUMB_PREFIXES.some((p) => src.startsWith(p))) return src;
  return src.replace('/assets/', '/assets/thumbs/');
}

/**
 * 原图真实宽高，用于给 <img> 补 width/height。
 * 不补的话懒加载图在加载前占位高度为 0，格子在视口判定里可能永不进入，
 * 表现就是图集整片空白。
 */
export function dimsOf(src) {
  const d = src && IMAGE_DIMS[src];
  return d ? { width: d[0], height: d[1] } : {};
}
