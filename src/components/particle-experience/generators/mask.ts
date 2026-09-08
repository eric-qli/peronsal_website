import * as THREE from "three";
import type { ParticleSystemData, RandomFn } from "./types";

/**
 * Glowing cyber-mask particle grid (Phase 1 shape). Sculpted from a curved
 * lat/long-style grid with eye and mouth cutouts, a raised nose bridge, and
 * lip contouring, colored in cyan/teal tones.
 */
export function generateMaskParticles(
  random: RandomFn,
  cols: number,
  rows: number
): ParticleSystemData {
  const maskRadius = 4.0;
  const tempPositions: number[] = [];
  const tempColors: number[] = [];

  for (let rIndex = 0; rIndex < rows; rIndex++) {
    const v = (rIndex / (rows - 1)) * 2.0 - 1.0;
    for (let cIndex = 0; cIndex < cols; cIndex++) {
      const u = (cIndex / (cols - 1)) * 2.0 - 1.0;

      const theta = u * (Math.PI / 2.6);
      const phi = v * (Math.PI / 2.8);

      const baseRadius = maskRadius * (1.05 - 0.12 * v * v);
      let x = baseRadius * Math.sin(theta);
      let y = maskRadius * 1.25 * Math.sin(phi);
      let z = baseRadius * Math.cos(theta) * 0.72;

      if (v < -0.2) {
        const taper = 1.0 - Math.abs(v + 0.2) * 0.45;
        x *= taper;
      }

      const distFromCenter = Math.abs(theta);
      let isNose = false;
      if (distFromCenter < 0.26 && v > -0.25 && v < 0.45) {
        const nw = 1.0 - distFromCenter / 0.26;
        const nh = Math.cos(((v - 0.1) / 0.35) * (Math.PI / 2));
        if (nh > 0) {
          z += 1.15 * nw * nh;
          isNose = true;
        }
      }

      if (v > 0.5) {
        const foreheadCurve = Math.pow((v - 0.5) / 0.5, 2) * 0.45;
        z -= foreheadCurve;
      }

      const leftEyeX = -0.42;
      const rightEyeX = 0.42;
      const eyeY = 0.22;
      const eyeWidth = 0.22;
      const eyeHeight = 0.14;

      const distLeftEye = Math.sqrt(
        Math.pow((u - leftEyeX) / eyeWidth, 2) + Math.pow((v - eyeY) / eyeHeight, 2)
      );
      const distRightEye = Math.sqrt(
        Math.pow((u - rightEyeX) / eyeWidth, 2) + Math.pow((v - eyeY) / eyeHeight, 2)
      );

      if (distLeftEye < 0.85 || distRightEye < 0.85) {
        continue;
      }

      const mouthX = 0.0;
      const mouthY = -0.42;
      const distMouth = Math.sqrt(
        Math.pow((u - mouthX) / 0.34, 2) + Math.pow((v - mouthY) / 0.06, 2)
      );
      if (distMouth < 0.7) {
        continue;
      }

      if (v > -0.55 && v < -0.3 && distFromCenter < 0.4) {
        const lipFactor = (1.0 - distFromCenter / 0.4) * 0.25 * Math.sin((v + 0.42) * 10.0);
        z += lipFactor;
      }

      const jitter = 0.015;
      x += (random() - 0.5) * jitter;
      y += (random() - 0.5) * jitter;
      z += (random() - 0.5) * jitter;

      tempPositions.push(x, y, z);

      const c = new THREE.Color();
      const edgeLeftEye = Math.abs(distLeftEye - 1.0);
      const edgeRightEye = Math.abs(distRightEye - 1.0);
      const isNearEyeBorder = edgeLeftEye < 0.18 || edgeRightEye < 0.18;

      if (isNearEyeBorder) {
        c.set("#ffffff");
      } else if (isNose) {
        c.set("#00ffff");
      } else if (Math.abs(u) > 0.85 || Math.abs(v) > 0.85) {
        c.set("#00a390");
      } else {
        const blend = random();
        if (blend < 0.35) c.set("#00ffd1");
        else if (blend < 0.7) c.set("#00ffff");
        else c.set("#00aaff");
      }

      tempColors.push(c.r, c.g, c.b);
    }
  }

  return {
    positions: new Float32Array(tempPositions),
    colors: new Float32Array(tempColors),
    count: tempPositions.length / 3,
  };
}
