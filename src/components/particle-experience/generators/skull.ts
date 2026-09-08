import * as THREE from "three";
import type {
  ConnectionSystemData,
  NoiseFn,
  RandomFn,
  Synapse,
  SynapseSystemData,
} from "./types";

export interface SkullParticleData {
  positions: Float32Array;
  colors: Float32Array;
  amberColors: Float32Array;
  count: number;
}

function smin(d1: number, d2: number, k: number): number {
  const h = Math.max(k - Math.abs(d1 - d2), 0.0) / k;
  return Math.min(d1, d2) - (h * h * h * k) / 6.0;
}

function smax(d1: number, d2: number, k: number): number {
  const h = Math.max(k - Math.abs(d1 - d2), 0.0) / k;
  return Math.max(d1, d2) + (h * h * h * k) / 6.0;
}

function getSkullSDF(x: number, y: number, z: number): number {
  const craniumScaleX = 1.15;
  const craniumScaleZ = 0.95;
  const dxCran = x * craniumScaleX;
  const dyCran = y - 1.25;
  const dzCran = z * craniumScaleZ;
  const dCran = Math.sqrt(dxCran * dxCran + dyCran * dyCran + dzCran * dzCran) - 3.25;

  const dxMax = x * 1.35;
  const dyMax = y + 0.15;
  const dzMax = z - 0.95;
  const dMax = Math.sqrt(dxMax * dxMax + dyMax * dyMax + dzMax * dzMax) - 1.95;

  const jawTaper = 1.0 - Math.max(0.0, (-y - 0.8) * 0.18);
  const dxJaw = (x * 1.4) / jawTaper;
  const dyJaw = y + 1.85;
  const dzJaw = z - 0.65;
  const dJaw = Math.sqrt(dxJaw * dxJaw + dyJaw * dyJaw + dzJaw * dzJaw) - 1.6;

  const dCheekL =
    Math.sqrt(Math.pow(x + 1.8, 2) + Math.pow(y - 0.05, 2) + Math.pow(z - 0.7, 2)) - 0.75;
  const dCheekR =
    Math.sqrt(Math.pow(x - 1.8, 2) + Math.pow(y - 0.05, 2) + Math.pow(z - 0.7, 2)) - 0.75;

  let d = smin(dCran, dMax, 0.8);
  d = smin(d, dJaw, 0.85);
  d = smin(d, dCheekL, 0.55);
  d = smin(d, dCheekR, 0.55);

  const dEyeL =
    Math.sqrt(Math.pow(x + 1.1, 2) * 1.1 + Math.pow(y - 0.55, 2) * 1.35 + Math.pow(z - 1.8, 2)) -
    0.85;
  const dEyeR =
    Math.sqrt(Math.pow(x - 1.1, 2) * 1.1 + Math.pow(y - 0.55, 2) * 1.35 + Math.pow(z - 1.8, 2)) -
    0.85;
  const dNose =
    Math.sqrt(Math.pow(x, 2) * 2.1 + Math.pow(y + 0.35, 2) * 1.25 + Math.pow(z - 1.9, 2)) - 0.55;

  d = smax(d, -dEyeL, 0.25);
  d = smax(d, -dEyeR, 0.25);
  d = smax(d, -dNose, 0.18);

  if (z > 1.0 && y > -1.75 && y < -0.9) {
    const archZ = 1.7 - x * x * 0.45;
    const distToArch = Math.abs(z - archZ);
    if (distToArch < 0.45 && Math.abs(x) < 1.35) {
      const theta = Math.atan2(x, z - 0.3);
      const toothFrequency = 14.0;
      const wave = Math.sin(theta * toothFrequency) * 0.12;
      const jawSplit = Math.abs(y + 1.35) - 0.05;
      const toothBump =
        -Math.max(0.0, 0.15 - distToArch) * (Math.abs(wave) + Math.max(0.0, 0.08 - jawSplit) * 1.8);
      d += toothBump;
    }
  }

  return d;
}

function projectToSkullSurface(x: number, y: number, z: number, noiseVal: number) {
  let px = x;
  let py = y;
  let pz = z;

  const targetD = -0.12 + noiseVal * 0.16;
  const eps = 0.005;
  for (let iter = 0; iter < 4; iter++) {
    const dVal = getSkullSDF(px, py, pz);
    const gradX = (getSkullSDF(px + eps, py, pz) - getSkullSDF(px - eps, py, pz)) / (2 * eps);
    const gradY = (getSkullSDF(px, py + eps, pz) - getSkullSDF(px, py - eps, pz)) / (2 * eps);
    const gradZ = (getSkullSDF(px, py, pz + eps) - getSkullSDF(px, py, pz - eps)) / (2 * eps);

    const gradLen = Math.sqrt(gradX * gradX + gradY * gradY + gradZ * gradZ);
    if (gradLen < 0.0001) break;

    const nx = gradX / gradLen;
    const ny = gradY / gradLen;
    const nz = gradZ / gradLen;

    const diff = dVal - targetD;
    px -= nx * diff * 0.85;
    py -= ny * diff * 0.85;
    pz -= nz * diff * 0.85;
  }

  return { x: px, y: py, z: pz };
}

export function generateSkullParticles(
  noise3D: NoiseFn,
  random: RandomFn,
  totalPointsTarget: number
): SkullParticleData {
  const tempPositions: number[] = [];
  const tempColors: number[] = [];
  const tempAmberColors: number[] = [];

  let generatedCount = 0;
  let safetyCounter = 0;
  const safetyLimit = totalPointsTarget * 200;

  while (generatedCount < totalPointsTarget && safetyCounter < safetyLimit) {
    safetyCounter++;
    const rx = (random() - 0.5) * 7.5;
    const ry = -3.2 + random() * 7.4;
    const rz = (random() - 0.5) * 6.5;

    const distLeftEye = Math.sqrt(Math.pow(rx + 1.05, 2) + Math.pow(ry - 0.6, 2) * 1.3 + Math.pow(rz - 1.8, 2));
    const distRightEye = Math.sqrt(Math.pow(rx - 1.05, 2) + Math.pow(ry - 0.6, 2) * 1.3 + Math.pow(rz - 1.8, 2));
    if (distLeftEye < 0.82 || distRightEye < 0.82) {
      continue;
    }

    const distNose = Math.sqrt(Math.pow(rx, 2) * 1.8 + Math.pow(ry + 0.35, 2) * 1.1 + Math.pow(rz - 1.9, 2));
    if (distNose < 0.52) {
      continue;
    }

    if (rz > 1.2 && ry > -1.7 && ry < -1.4 && Math.abs(rx) < 1.3) {
      if (random() < 0.6) continue;
    }

    const dVal = getSkullSDF(rx, ry, rz);
    if (dVal < 0.85) {
      const noiseVal = noise3D(rx, ry, rz);
      const pt = projectToSkullSurface(rx, ry, rz, noiseVal);

      const postLeftEye = Math.sqrt(Math.pow(pt.x + 1.05, 2) + Math.pow(pt.y - 0.6, 2) * 1.3 + Math.pow(pt.z - 1.8, 2));
      const postRightEye = Math.sqrt(Math.pow(pt.x - 1.05, 2) + Math.pow(pt.y - 0.6, 2) * 1.3 + Math.pow(pt.z - 1.8, 2));
      const postNose = Math.sqrt(Math.pow(pt.x, 2) * 1.8 + Math.pow(pt.y + 0.35, 2) * 1.1 + Math.pow(pt.z - 1.9, 2));

      if (postLeftEye < 0.55 || postRightEye < 0.55 || postNose < 0.35) {
        continue;
      }

      tempPositions.push(pt.x, pt.y, pt.z);
      generatedCount++;

      const c = new THREE.Color();
      const ac = new THREE.Color();

      const isTeethRegion = pt.z > 1.25 && pt.y > -1.75 && pt.y < -0.95 && Math.abs(pt.x) < 1.35;

      if (isTeethRegion) {
        c.set("#f0ebdd");
        ac.set("#ffffff");
      } else {
        const pSeed = random();
        if (pSeed < 0.45) c.set("#9d4edd");
        else if (pSeed < 0.8) c.set("#c77dff");
        else c.set("#e0aaff");

        const sSeed = random();
        if (sSeed < 0.5) ac.set("#ff00a0");
        else if (sSeed < 0.85) ac.set("#ff5c8a");
        else ac.set("#ffffff");
      }

      tempColors.push(c.r, c.g, c.b);
      tempAmberColors.push(ac.r, ac.g, ac.b);
    }
  }

  return {
    positions: new Float32Array(tempPositions),
    colors: new Float32Array(tempColors),
    amberColors: new Float32Array(tempAmberColors),
    count: generatedCount,
  };
}

export function generateSkullSynapses(
  positions: Float32Array,
  count: number,
  random: RandomFn,
  numSynapses: number
): SynapseSystemData {
  const synapsePositions = new Float32Array(numSynapses * 3);
  const originalColors = new Float32Array(numSynapses * 3);
  const amberColors = new Float32Array(numSynapses * 3);

  const synapses: Synapse[] = [];
  const chosenIndices = new Set<number>();
  while (chosenIndices.size < numSynapses) {
    chosenIndices.add(Math.floor(random() * count));
  }
  const chosenIdxArray = Array.from(chosenIndices);

  for (let i = 0; i < numSynapses; i++) {
    const sIdx = chosenIdxArray[i];
    const px = positions[sIdx * 3];
    const py = positions[sIdx * 3 + 1];
    const pz = positions[sIdx * 3 + 2];

    synapses.push({ x: px, y: py, z: pz, ox: px, oy: py, oz: pz, rx: 0, ry: 0, rz: 0 });

    synapsePositions[i * 3] = px;
    synapsePositions[i * 3 + 1] = py;
    synapsePositions[i * 3 + 2] = pz;

    const c = new THREE.Color("#9d4edd");
    originalColors[i * 3] = c.r;
    originalColors[i * 3 + 1] = c.g;
    originalColors[i * 3 + 2] = c.b;

    const dc = new THREE.Color();
    const dSeed = random();
    if (dSeed < 0.5) dc.set("#ffffff");
    else if (dSeed < 0.85) dc.set("#ff007f");
    else dc.set("#ff80df");
    amberColors[i * 3] = dc.r;
    amberColors[i * 3 + 1] = dc.g;
    amberColors[i * 3 + 2] = dc.b;
  }

  return { synapses, positions: synapsePositions, originalColors, activeColors: amberColors, count: numSynapses };
}

export function generateSkullConnections(
  synapses: Synapse[],
  random: RandomFn,
  maxConnectDist = 1.95,
  maxPerNode = 2
): ConnectionSystemData {
  const connections: { a: number; b: number }[] = [];

  for (let i = 0; i < synapses.length; i++) {
    const s1 = synapses[i];
    const dists = synapses
      .map((s2, idx) => ({
        idx,
        dist: Math.sqrt((s1.ox - s2.ox) ** 2 + (s1.oy - s2.oy) ** 2 + (s1.oz - s2.oz) ** 2),
      }))
      .filter((item) => item.idx !== i);

    dists.sort((a, b) => a.dist - b.dist);

    const numConn = Math.min(maxPerNode, dists.length);
    for (let j = 0; j < numConn; j++) {
      if (dists[j].dist < maxConnectDist) {
        connections.push({ a: i, b: dists[j].idx });
      }
    }
  }

  const linePositions = new Float32Array(connections.length * 6);
  const originalLineColors = new Float32Array(connections.length * 6);
  const amberLineColors = new Float32Array(connections.length * 6);

  for (let i = 0; i < connections.length; i++) {
    const conn = connections[i];
    const sA = synapses[conn.a];
    const sB = synapses[conn.b];

    linePositions[i * 6] = sA.x;
    linePositions[i * 6 + 1] = sA.y;
    linePositions[i * 6 + 2] = sA.z;
    linePositions[i * 6 + 3] = sB.x;
    linePositions[i * 6 + 4] = sB.y;
    linePositions[i * 6 + 5] = sB.z;

    const c1 = new THREE.Color("#7b2cbf");
    const c2 = new THREE.Color("#9d4edd");

    originalLineColors[i * 6] = c1.r;
    originalLineColors[i * 6 + 1] = c1.g;
    originalLineColors[i * 6 + 2] = c1.b;
    originalLineColors[i * 6 + 3] = c2.r;
    originalLineColors[i * 6 + 4] = c2.g;
    originalLineColors[i * 6 + 5] = c2.b;

    const dc1 = new THREE.Color();
    const dc2 = new THREE.Color();
    const dSeed = random();
    if (dSeed < 0.5) {
      dc1.set("#ffffff");
      dc2.set("#ff007f");
    } else {
      dc1.set("#e0aaff");
      dc2.set("#ff5c8a");
    }
    amberLineColors[i * 6] = dc1.r;
    amberLineColors[i * 6 + 1] = dc1.g;
    amberLineColors[i * 6 + 2] = dc1.b;
    amberLineColors[i * 6 + 3] = dc2.r;
    amberLineColors[i * 6 + 4] = dc2.g;
    amberLineColors[i * 6 + 5] = dc2.b;
  }

  return { connections, linePositions, originalLineColors, activeLineColors: amberLineColors };
}
