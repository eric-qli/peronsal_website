import * as THREE from "three";
import type { RandomFn } from "./types";

export interface OuterCloudData {
  positions: Float32Array;
  originalPositions: Float32Array;
  colors: Float32Array;
  originalColors: Float32Array;
  diamondColors: Float32Array;
  amberColors: Float32Array;
  purpleColors: Float32Array;
  count: number;
}

/**
 * Large ambient halo/cloud of particles surrounding the main shapes, with a
 * hollow center so the primary object stays visually distinct. Each particle
 * carries four color variants (cyan, diamond, amber, purple) that are
 * cross-faded during scroll to match the active phase.
 */
export function generateOuterCloud(random: RandomFn, particleCount: number): OuterCloudData {
  const positions = new Float32Array(particleCount * 3);
  const originalPositions = new Float32Array(particleCount * 3);
  const colors = new Float32Array(particleCount * 3);
  const originalColors = new Float32Array(particleCount * 3);
  const diamondColors = new Float32Array(particleCount * 3);
  const amberColors = new Float32Array(particleCount * 3);
  const purpleColors = new Float32Array(particleCount * 3);

  const coreColor = new THREE.Color("#00ffc8");
  const outerColor = new THREE.Color("#062d30");
  const maxRadius = 15;
  const hollowGapRadius = 3.5 + 1.4;

  for (let i = 0; i < particleCount; i++) {
    const theta = random() * Math.PI * 2;
    const phi = Math.acos(random() * 2 - 1);
    let r = 0;

    const distributionSeed = random();
    if (distributionSeed < 0.55) {
      const u1 = random() || 0.0001;
      const u2 = random();
      const stdNormal = Math.sqrt(-2.0 * Math.log(u1)) * Math.sin(2.0 * Math.PI * u2);
      r = maxRadius * (0.55 + stdNormal * 0.08);
    } else {
      r = hollowGapRadius + (maxRadius - hollowGapRadius) * Math.pow(random(), 1.5);
    }

    r = Math.max(r, hollowGapRadius);

    const x = r * Math.sin(phi) * Math.cos(theta);
    const y = r * Math.sin(phi) * Math.sin(theta);
    const z = r * Math.cos(phi);

    const rRatio = Math.min(r / maxRadius, 1.0);
    const particleColor = new THREE.Color();

    if (rRatio < 0.45) {
      const t = rRatio / 0.45;
      particleColor.lerpColors(coreColor, coreColor.clone().lerp(outerColor, 0.45), t);
    } else {
      const t = (rRatio - 0.45) / 0.55;
      particleColor.lerpColors(coreColor.clone().lerp(outerColor, 0.45), outerColor, t);
    }

    particleColor.r += (random() - 0.5) * 0.03;
    particleColor.g += (random() - 0.5) * 0.03;
    particleColor.b += (random() - 0.5) * 0.03;

    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;

    originalPositions[i * 3] = x;
    originalPositions[i * 3 + 1] = y;
    originalPositions[i * 3 + 2] = z;

    colors[i * 3] = THREE.MathUtils.clamp(particleColor.r, 0, 1);
    colors[i * 3 + 1] = THREE.MathUtils.clamp(particleColor.g, 0, 1);
    colors[i * 3 + 2] = THREE.MathUtils.clamp(particleColor.b, 0, 1);

    originalColors[i * 3] = colors[i * 3];
    originalColors[i * 3 + 1] = colors[i * 3 + 1];
    originalColors[i * 3 + 2] = colors[i * 3 + 2];

    const dc = new THREE.Color();
    const dSeed = random();
    if (dSeed < 0.1) dc.set("#ffffff");
    else if (dSeed < 0.4) dc.set("#c9faff");
    else if (dSeed < 0.7) dc.set("#00ffd5");
    else if (dSeed < 0.85) dc.set("#e8ccff");
    else dc.set("#031d24");
    diamondColors[i * 3] = dc.r;
    diamondColors[i * 3 + 1] = dc.g;
    diamondColors[i * 3 + 2] = dc.b;

    const ac = new THREE.Color();
    const aSeed = random();
    if (aSeed < 0.1) ac.set("#ffffff");
    else if (aSeed < 0.4) ac.set("#ff4d6d");
    else if (aSeed < 0.7) ac.set("#ff003c");
    else if (aSeed < 0.85) ac.set("#cc0000");
    else ac.set("#1a0003");
    amberColors[i * 3] = ac.r;
    amberColors[i * 3 + 1] = ac.g;
    amberColors[i * 3 + 2] = ac.b;

    const pc = new THREE.Color();
    const pSeed = random();
    if (pSeed < 0.1) pc.set("#ffffff");
    else if (pSeed < 0.4) pc.set("#e0aaff");
    else if (pSeed < 0.7) pc.set("#9d4edd");
    else if (pSeed < 0.85) pc.set("#ff00aa");
    else pc.set("#10001a");
    purpleColors[i * 3] = pc.r;
    purpleColors[i * 3 + 1] = pc.g;
    purpleColors[i * 3 + 2] = pc.b;
  }

  return {
    positions,
    originalPositions,
    colors,
    originalColors,
    diamondColors,
    amberColors,
    purpleColors,
    count: particleCount,
  };
}
