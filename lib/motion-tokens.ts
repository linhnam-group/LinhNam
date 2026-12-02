/**
 * Motion tokens dùng chung cho hiệu ứng chuyển trang
 * (Dissolve overlay + app/template.tsx).
 *
 * Đơn vị: giây (framer-motion). Riêng các hằng số *_MS là mili-giây.
 */

export type Bezier = [number, number, number, number];

export interface MotionToken {
  duration: number;
  ease: Bezier;
}

export interface NavMotionTokens {
  /** Overlay phủ kín trang (phase `covering`). */
  cover: MotionToken;
  /** Overlay mở ra để lộ trang mới (phase `revealing`). */
  reveal: MotionToken;
  /** Fade-in nhẹ của trang mới trong template.tsx. */
  pageFade: MotionToken;
  /** Độ blur (px) của overlay khi reveal; 0 = không blur. */
  revealBlur: number;
}

const EASE_IN_OUT: Bezier = [0.45, 0, 0.55, 1];
const EASE_OUT: Bezier = [0.22, 1, 0.36, 1];

export const motionTokens: NavMotionTokens = {
  cover: { duration: 0.6, ease: EASE_IN_OUT },
  reveal: { duration: 0.7, ease: EASE_IN_OUT },
  pageFade: { duration: 0.4, ease: EASE_OUT },
  revealBlur: 20,
};

/** `prefers-reduced-motion`: chỉ fade opacity ngắn, không blur. */
export const reducedMotionTokens: NavMotionTokens = {
  cover: { duration: 0.15, ease: EASE_IN_OUT },
  reveal: { duration: 0.2, ease: EASE_IN_OUT },
  pageFade: { duration: 0.15, ease: EASE_IN_OUT },
  revealBlur: 0,
};

export function getMotionTokens(reduced: boolean): NavMotionTokens {
  return reduced ? reducedMotionTokens : motionTokens;
}

/**
 * Fallback an toàn: nếu sau chừng này ms mà overlay chưa có đủ
 * (cover xong + route mới đã mount) thì ép overlay mở ra để không bao giờ
 * bị kẹt (router.push lỗi, trang mới không mount, tab bị throttle...).
 */
export const NAV_FALLBACK_MS = 4000;

/** Fallback cho pha `revealing`: nếu exit animation không báo hoàn tất. */
export const NAV_REVEAL_FALLBACK_MS = 1500;
