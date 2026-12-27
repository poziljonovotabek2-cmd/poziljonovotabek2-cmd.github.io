import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";

export function prefersReducedMotion(): boolean {
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
export function scrollBehaviour(): ScrollBehavior {
  return prefersReducedMotion() ? "auto" : "smooth";
}

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

/** Moves a short vector of numbers to its target; jumps when motion is unwelcome. */
export function useTween(target: number[], ms: number): number[] {
  const [value, setValue] = useState(target);
  const current = useRef(target);
  const key = target.join();

  useEffect(() => {
    const to = key.split(",").map(Number);
    const from = current.current;
    const set = (v: number[]) => {
      current.current = v;
      setValue(v);
    };
    if (from.join() === key) return;
    if (prefersReducedMotion() || from.length !== to.length) {
      set(to);
      return;
    }
    const start = performance.now();
    let frame = requestAnimationFrame(function tick(now) {
      const t = Math.min(1, Math.max(0, (now - start) / ms));
      set(t === 1 ? to : to.map((v, i) => from[i]! + (v - from[i]!) * ease(t)));
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => cancelAnimationFrame(frame);
  }, [key, ms]);

  return value.length === target.length ? value : target;
}

export function useSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0, rem: 16 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w === 0) return; // Hidden while printing: keep the last size so the tree survives it.
      const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      setSize((s) => (s.w === w && s.h === h && s.rem === rem ? s : { w, h, rem }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

export interface Path { branch: string | null; project: string | null }

function readPath(): Path {
  const q = new URLSearchParams(window.location.search);
  return { branch: q.get("branch"), project: q.get("project") };
}

/** The route through the tree lives in the address bar, so Back undoes a step and a path can be shared. */
export function usePath(): [Path, (next: Path) => void] {
  const [path, setPath] = useState(readPath);
  useEffect(() => {
    const sync = () => setPath(readPath());
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  const go = useCallback((next: Path) => {
    const q = new URLSearchParams();
    if (next.branch) q.set("branch", next.branch);
    if (next.project) q.set("project", next.project);
    const search = q.toString();
    const url = window.location.pathname + (search ? `?${search}` : "");
    if (url !== window.location.pathname + window.location.search) window.history.pushState(null, "", url);
    setPath(next);
  }, []);
  return [path, go];
}

/** Follows the device until the visitor picks a theme. The colours are light-dark() pairs in base.css. */
export function useTheme(): ["light" | "dark", () => void] {
  const [theme, setTheme] = useState<"light" | "dark">(() => {
    try {
      const saved = localStorage.getItem("theme");
      if (saved === "light" || saved === "dark") return saved;
    } catch { /* storage is blocked */ }
    return window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light";
  });
  useLayoutEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);
  const toggle = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem("theme", next);
    } catch { /* the choice lasts until the page is closed */ }
  };
  return [theme, toggle];
}
