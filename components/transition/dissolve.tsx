"use client";

import { motion } from "framer-motion";
import { getMotionTokens } from "@/lib/motion-tokens";

export type DissolveVariant = "black" | "gold" | "void";

interface DissolveProps {
  variant?: DissolveVariant;
  /** `prefers-reduced-motion`: chỉ fade opacity, không blur. */
  reduced?: boolean;
  /** Cho phép blur khi reveal (tắt trên profile hiệu năng thấp). */
  blur?: boolean;
  /** Gọi khi overlay đã phủ kín (cover animation hoàn tất). */
  onCovered?: () => void;
}

const colors: Record<DissolveVariant, string> = {
  black: "#050507",
  gold: "#C6A972",
  void: "#030303",
};

/**
 * Overlay full-viewport nằm trên mọi nội dung trang.
 * Phải được render bên trong <AnimatePresence> (xem nav-transition.tsx)
 * để `exit` chạy khi bị gỡ khỏi cây.
 */
export default function Dissolve({
  variant = "black",
  reduced = false,
  blur = true,
  onCovered,
}: DissolveProps) {
  const tokens = getMotionTokens(reduced);
  const exitBlur = blur && !reduced ? tokens.revealBlur : 0;

  return (
    <motion.div
      initial={{ opacity: 0, filter: "blur(0px)" }}
      animate={{
        opacity: 1,
        filter: "blur(0px)",
        transition: tokens.cover,
      }}
      exit={{
        opacity: 0,
        filter: `blur(${exitBlur}px)`,
        // Chặn click trong lúc phủ; thả ra ngay khi bắt đầu mở.
        pointerEvents: "none",
        transition: tokens.reveal,
      }}
      onAnimationComplete={onCovered}
      className="fixed inset-0 z-[200]"
      style={{ backgroundColor: colors[variant] }}
      aria-hidden
    />
  );
}
