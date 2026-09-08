"use client";

import { useEffect, useMemo, useState } from "react";

export type DeviceTier = "mobile" | "tablet" | "desktop";

export interface ParticleCounts {
  maskCols: number;
  maskRows: number;
  cerebrum: number;
  cerebellum: number;
  stem: number;
  brainSynapses: number;
  bone: number;
  boneSynapses: number;
  skull: number;
  skullSynapses: number;
  outerCloud: number;
}

export interface BloomSettings {
  strength: number;
  radius: number;
  threshold: number;
}

export interface ParticleQuality {
  tier: DeviceTier;
  reducedMotion: boolean;
  dpr: number;
  bloom: BloomSettings;
  counts: ParticleCounts;
  enableRepulsion: boolean;
  enableMouseRotation: boolean;
}

const COUNTS_BY_TIER: Record<DeviceTier, ParticleCounts> = {
  desktop: {
    maskCols: 90,
    maskRows: 90,
    cerebrum: 9000,
    cerebellum: 2400,
    stem: 1200,
    brainSynapses: 220,
    bone: 7000,
    boneSynapses: 140,
    skull: 7000,
    skullSynapses: 170,
    outerCloud: 8000,
  },
  tablet: {
    maskCols: 70,
    maskRows: 70,
    cerebrum: 4500,
    cerebellum: 1200,
    stem: 600,
    brainSynapses: 130,
    bone: 3600,
    boneSynapses: 80,
    skull: 3600,
    skullSynapses: 100,
    outerCloud: 4200,
  },
  mobile: {
    maskCols: 54,
    maskRows: 54,
    cerebrum: 2100,
    cerebellum: 560,
    stem: 280,
    brainSynapses: 70,
    bone: 1700,
    boneSynapses: 45,
    skull: 1700,
    skullSynapses: 55,
    outerCloud: 2000,
  },
};

const BLOOM_BY_TIER: Record<DeviceTier, BloomSettings> = {
  desktop: { strength: 0.55, radius: 0.18, threshold: 0.35 },
  tablet: { strength: 0.5, radius: 0.16, threshold: 0.38 },
  mobile: { strength: 0.42, radius: 0.14, threshold: 0.4 },
};

function getTier(): DeviceTier {
  if (typeof window === "undefined") return "desktop";
  if (window.matchMedia("(min-width: 1024px)").matches) return "desktop";
  if (window.matchMedia("(min-width: 600px)").matches) return "tablet";
  return "mobile";
}

function getReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/**
 * Reports the current responsive tier + motion preference and derives a
 * stable ParticleQuality config (particle counts, bloom, and which
 * interactive behaviors are enabled). Only reacts to real breakpoint
 * crossings, not every resize pixel, so the WebGL scene isn't rebuilt
 * unnecessarily.
 */
export function useDeviceTier(): ParticleQuality {
  const [tier, setTier] = useState<DeviceTier>(getTier);
  const [reducedMotion, setReducedMotion] = useState<boolean>(getReducedMotion);

  useEffect(() => {
    const desktopQuery = window.matchMedia("(min-width: 1024px)");
    const tabletQuery = window.matchMedia("(min-width: 600px)");
    const motionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

    const updateTier = () => setTier(getTier());
    const onMotionChange = (event: MediaQueryListEvent) => setReducedMotion(event.matches);

    desktopQuery.addEventListener("change", updateTier);
    tabletQuery.addEventListener("change", updateTier);
    motionQuery.addEventListener("change", onMotionChange);

    return () => {
      desktopQuery.removeEventListener("change", updateTier);
      tabletQuery.removeEventListener("change", updateTier);
      motionQuery.removeEventListener("change", onMotionChange);
    };
  }, []);

  return useMemo<ParticleQuality>(
    () => ({
      tier,
      reducedMotion,
      dpr: tier === "mobile" ? 1.5 : 2,
      bloom: BLOOM_BY_TIER[tier],
      counts: COUNTS_BY_TIER[tier],
      enableRepulsion: tier === "desktop" && !reducedMotion,
      enableMouseRotation: tier === "desktop" && !reducedMotion,
    }),
    [tier, reducedMotion]
  );
}
