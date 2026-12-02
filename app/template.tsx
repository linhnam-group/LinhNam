"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { motion, useReducedMotion } from "framer-motion";
import { useNavTransition } from "@/components/providers/nav-transition";
import { getMotionTokens } from "@/lib/motion-tokens";

/**
 * Template remount ở mỗi lần điều hướng. Chỉ làm 2 việc:
 *  1. Fade-in nhẹ (opacity) cho trang mới - không blur riêng, vì phần
 *     blur/che đã do Dissolve overlay đảm nhiệm.
 *  2. Báo cho NavTransitionProvider biết route mới đã mount.
 *
 * Lưu ý: KHÔNG bọc AnimatePresence quanh trang. App Router gỡ trang cũ
 * ngay khi router.push, nên không thể chạy exit animation cho trang.
 */

// Lần render đầu tiên (hard load / hydrate) không fade để tránh nội dung
// bị ẩn trong HTML SSR; các lần remount sau (điều hướng) mới fade-in.
let hasMountedOnce = false;

export default function Template({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const reduced = useReducedMotion() ?? false;
  const { notifyRouteMounted } = useNavTransition();
  const tokens = getMotionTokens(reduced);

  // Giữ giá trị này ổn định trong suốt vòng đời của instance template.
  const skipInitial = !hasMountedOnce;

  useEffect(() => {
    hasMountedOnce = true;
  }, []);

  // Tín hiệu route-ready #2: trang mới đã mount.
  useEffect(() => {
    notifyRouteMounted(pathname);
  }, [pathname, notifyRouteMounted]);

  return (
    <motion.div
      initial={skipInitial ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={tokens.pageFade}
    >
      {children}
    </motion.div>
  );
}
