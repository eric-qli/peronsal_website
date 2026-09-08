"use client";

import { useEffect, useRef, type RefObject } from "react";
import { clamp } from "@/components/particle-experience/math-utils";

export interface ScrollPhaseBreakpoints {
  /** Fraction of total page scroll where Hero ends / About begins. */
  heroEnd: number;
  /** Fraction of total page scroll where About ends / Experience begins. */
  aboutEnd: number;
  /** Fraction of total page scroll where Experience ends / Projects begins. */
  experienceEnd: number;
  /** Total scrollable distance in pixels (documentHeight - viewportHeight). */
  maxScroll: number;
}

const DEFAULT_BREAKPOINTS: ScrollPhaseBreakpoints = {
  heroEnd: 0.2,
  aboutEnd: 0.45,
  experienceEnd: 0.7,
  maxScroll: 1,
};

/**
 * Measures the real on-page offsets of the About / Experience / Projects
 * sections and exposes them as normalized scroll-progress breakpoints via a
 * ref (not React state) so the WebGL animate loop can read them every frame
 * without triggering re-renders. Re-measures on resize/layout changes.
 */
export function useScrollPhaseProgress(): RefObject<ScrollPhaseBreakpoints> {
  const breakpointsRef = useRef<ScrollPhaseBreakpoints>(DEFAULT_BREAKPOINTS);

  useEffect(() => {
    const measure = () => {
      const aboutTop = document.getElementById("about")?.getBoundingClientRect().top;
      const experienceTop = document.getElementById("experience")?.getBoundingClientRect().top;
      const projectsTop = document.getElementById("projects")?.getBoundingClientRect().top;

      const maxScroll = Math.max(
        1,
        document.documentElement.scrollHeight - window.innerHeight
      );
      const scrollY = window.scrollY;

      const toFraction = (viewportTop: number | undefined, fallback: number) =>
        viewportTop === undefined
          ? fallback
          : clamp((viewportTop + scrollY) / maxScroll, 0.05, 0.96);

      const heroEnd = toFraction(aboutTop, DEFAULT_BREAKPOINTS.heroEnd);
      const aboutEnd = clamp(
        toFraction(experienceTop, DEFAULT_BREAKPOINTS.aboutEnd),
        heroEnd + 0.05,
        0.97
      );
      const experienceEnd = clamp(
        toFraction(projectsTop, DEFAULT_BREAKPOINTS.experienceEnd),
        aboutEnd + 0.05,
        0.98
      );

      breakpointsRef.current = { heroEnd, aboutEnd, experienceEnd, maxScroll };
    };

    measure();

    const resizeObserver = new ResizeObserver(() => measure());
    resizeObserver.observe(document.body);
    window.addEventListener("resize", measure);
    // Layout can still shift slightly after fonts/images settle; one more
    // pass shortly after mount keeps the breakpoints accurate.
    const settleTimeout = window.setTimeout(measure, 600);

    return () => {
      resizeObserver.disconnect();
      window.removeEventListener("resize", measure);
      window.clearTimeout(settleTimeout);
    };
  }, []);

  return breakpointsRef;
}
