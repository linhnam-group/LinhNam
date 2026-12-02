"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, useReducedMotion } from "framer-motion";
import Dissolve, { type DissolveVariant } from "@/components/transition/dissolve";
import { useLenis } from "@/components/providers/lenis-provider";
import { usePerformance } from "@/components/providers/performance-provider";
import { NAV_FALLBACK_MS, NAV_REVEAL_FALLBACK_MS } from "@/lib/motion-tokens";

type TransitionVariant = DissolveVariant;

/**
 * idle → covering → navigating → revealing → idle
 *
 * - covering:   overlay đang phủ kín trang (Lenis đã stop).
 * - navigating: overlay đã phủ kín, đã gọi router.push, chờ route mới mount.
 * - revealing:  overlay đang mở ra (exit animation) để lộ trang mới.
 */
export type NavPhase = "idle" | "covering" | "navigating" | "revealing";

interface NavState {
  phase: NavPhase;
  /** Tăng mỗi lần bắt đầu chuyển trang; dùng làm key của overlay. */
  navId: number;
  href: string;
  fromPath: string;
  variant: TransitionVariant;
  /** Overlay đã check-in: cover animation hoàn tất. */
  coverDone: boolean;
  /** Route mới đã mount (pathname đổi / template.tsx mount). */
  routeReady: boolean;
  /** Bị ép reveal bởi fallback (không phải đường đi bình thường). */
  timedOut: boolean;
}

type NavAction =
  | { type: "START"; href: string; fromPath: string; variant: TransitionVariant }
  | { type: "COVER_DONE"; navId: number }
  | { type: "ROUTE_READY"; pathname: string }
  | { type: "FALLBACK" }
  | { type: "REVEAL_DONE" };

const initialState: NavState = {
  phase: "idle",
  navId: 0,
  href: "",
  fromPath: "",
  variant: "black",
  coverDone: false,
  routeReady: false,
  timedOut: false,
};

/** Chỉ reveal khi CẢ HAI cờ đã bật. */
function settle(state: NavState): NavState {
  if (
    (state.phase === "covering" || state.phase === "navigating") &&
    state.coverDone &&
    state.routeReady
  ) {
    return { ...state, phase: "revealing" };
  }
  return state;
}

function reducer(state: NavState, action: NavAction): NavState {
  switch (action.type) {
    case "START":
      // Bỏ qua điều hướng mới nếu chưa idle.
      if (state.phase !== "idle") return state;
      return {
        ...initialState,
        phase: "covering",
        navId: state.navId + 1,
        href: action.href,
        fromPath: action.fromPath,
        variant: action.variant,
      };

    case "COVER_DONE":
      if (state.phase !== "covering" || action.navId !== state.navId) {
        return state;
      }
      return settle({ ...state, phase: "navigating", coverDone: true });

    case "ROUTE_READY":
      if (state.phase !== "covering" && state.phase !== "navigating") {
        return state;
      }
      // Chấp nhận mọi pathname khác trang xuất phát (kể cả khi bị redirect
      // sang route khác target).
      if (action.pathname === state.fromPath) return state;
      return settle({ ...state, routeReady: true });

    case "FALLBACK":
      if (state.phase === "covering" || state.phase === "navigating") {
        return { ...state, phase: "revealing", timedOut: true };
      }
      if (state.phase === "revealing") {
        return { ...state, phase: "idle" };
      }
      return state;

    case "REVEAL_DONE":
      return state.phase === "revealing" ? { ...state, phase: "idle" } : state;

    default:
      return state;
  }
}

interface NavTransitionContextValue {
  navigate: (href: string, variant?: TransitionVariant) => void;
  isTransitioning: boolean;
  phase: NavPhase;
  /**
   * Báo route mới đã mount (gọi từ app/template.tsx).
   * An toàn khi gọi nhiều lần / khi đang idle.
   */
  notifyRouteMounted: (pathname: string) => void;
}

const NavTransitionCtx = createContext<NavTransitionContextValue | null>(null);

export function useNavTransition() {
  const ctx = useContext(NavTransitionCtx);
  if (!ctx)
    throw new Error("useNavTransition must be used within NavTransitionProvider");
  return ctx;
}

const realmVariants: Record<string, TransitionVariant> = {
  "u-minh": "black",
  "thien-gioi": "gold",
  "thuy-phu": "void",
  "son-hai": "void",
};

export function NavTransitionProvider({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const perf = usePerformance();
  const reduced = useReducedMotion() ?? false;
  const { lenis } = useLenis();

  const [state, dispatch] = useReducer(reducer, initialState);
  const { phase, navId, href, timedOut } = state;

  const pathnameRef = useRef(pathname);
  useEffect(() => {
    pathnameRef.current = pathname;
  }, [pathname]);

  const navigate = useCallback((to: string, v?: TransitionVariant) => {
    const url = new URL(to, window.location.origin);

    // Link ngoài: không có route mới để chờ -> điều hướng thường.
    if (url.origin !== window.location.origin) {
      window.location.assign(to);
      return;
    }
    // Đang ở đúng trang đích: không chạy transition.
    if (url.pathname === pathnameRef.current) return;

    const slug = url.pathname.split("/")[1] ?? "";
    dispatch({
      type: "START",
      href: url.pathname + url.search + url.hash,
      fromPath: pathnameRef.current,
      variant: v ?? realmVariants[slug] ?? "black",
    });
  }, []);

  const notifyRouteMounted = useCallback((p: string) => {
    dispatch({ type: "ROUTE_READY", pathname: p });
  }, []);

  // Tín hiệu route-ready #1: pathname đổi (bao phủ cả trường hợp
  // template.tsx không remount, ví dụ /a → /a/b).
  useEffect(() => {
    dispatch({ type: "ROUTE_READY", pathname });
  }, [pathname]);

  // covering → navigating: overlay đã phủ kín thì mới điều hướng.
  useEffect(() => {
    if (phase === "navigating") router.push(href);
  }, [phase, navId, href, router]);

  // Lenis: dừng khi covering; sau điều hướng về đầu trang rồi start lại.
  const lenisRef = useRef(lenis);
  useEffect(() => {
    lenisRef.current = lenis;
  }, [lenis]);

  useEffect(() => {
    const l = lenisRef.current;
    if (!l) return;
    if (phase === "covering" || phase === "navigating") {
      l.stop();
    } else if (phase === "revealing") {
      // Fallback (timedOut) = vẫn ở trang cũ, không nhảy lên đầu trang.
      if (!timedOut) l.scrollTo(0, { immediate: true, force: true });
      l.start();
    }
  }, [phase, timedOut, lenis]);

  // Không để Lenis bị stop vĩnh viễn nếu provider unmount giữa chừng.
  useEffect(() => {
    return () => lenisRef.current?.start();
  }, []);

  // Fallback timer: không bao giờ để overlay kẹt.
  const stage =
    phase === "idle" ? "idle" : phase === "revealing" ? "reveal" : "active";
  useEffect(() => {
    if (stage === "idle") return;
    const ms = stage === "active" ? NAV_FALLBACK_MS : NAV_REVEAL_FALLBACK_MS;
    const t = window.setTimeout(() => dispatch({ type: "FALLBACK" }), ms);
    return () => window.clearTimeout(t);
  }, [stage, navId]);

  // Overlay chỉ hiện ở covering/navigating; sang revealing thì bị gỡ khỏi
  // AnimatePresence -> exit animation chạy -> onExitComplete -> idle.
  const showOverlay = phase === "covering" || phase === "navigating";

  const value = useMemo<NavTransitionContextValue>(
    () => ({
      navigate,
      isTransitioning: phase !== "idle",
      phase,
      notifyRouteMounted,
    }),
    [navigate, phase, notifyRouteMounted]
  );

  return (
    <NavTransitionCtx.Provider value={value}>
      {children}
      <AnimatePresence
        mode="wait"
        onExitComplete={() => dispatch({ type: "REVEAL_DONE" })}
      >
        {showOverlay && (
          <Dissolve
            key={navId}
            variant={state.variant}
            reduced={reduced}
            blur={perf.pageTransitionBlur}
            onCovered={() => dispatch({ type: "COVER_DONE", navId })}
          />
        )}
      </AnimatePresence>
    </NavTransitionCtx.Provider>
  );
}
