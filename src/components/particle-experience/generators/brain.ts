import * as THREE from "three";
import type {
  ConnectionSystemData,
  NoiseFn,
  RandomFn,
  Synapse,
  SynapseSystemData,
} from "./types";

export interface BrainParticleData {
  positions: Float32Array;
  colors: Float32Array;
  diamondColors: Float32Array;
  count: number;
}

export interface BrainCounts {
  cerebrum: number;
  cerebellum: number;
  stem: number;
  synapses: number;
}

/** Molds any point roughly onto a stylized human face/head silhouette. */
function applyFaceMolding(x: number, y: number, z: number) {
  let fx = x * 0.95;
  const fy = y;
  let fz = z;

  const normY = fy / 3.0;

  let taper = 1.0;
  if (normY < 0) {
    taper = 1.0 + normY * 0.42;
  } else {
    taper = 1.0 - normY * normY * 0.12;
  }
  fx *= taper;

  if (z > 0) {
    const dx = Math.abs(fx);

    if (dx < 0.65 && fy > -0.4 && fy < 0.8) {
      const nw = Math.cos((dx / 0.65) * (Math.PI / 2));
      const ny = Math.cos(((fy - 0.2) / 0.6) * (Math.PI / 2));
      if (ny > 0) {
        fz += 1.85 * nw * ny;
      }
    }

    const leftEyeDist = Math.sqrt(Math.pow(fx + 0.85, 2) + Math.pow(fy - 0.9, 2) * 1.5);
    const rightEyeDist = Math.sqrt(Math.pow(fx - 0.85, 2) + Math.pow(fy - 0.9, 2) * 1.5);
    if (leftEyeDist < 0.7) {
      fz -= 0.55 * Math.cos((leftEyeDist / 0.7) * (Math.PI / 2));
    }
    if (rightEyeDist < 0.7) {
      fz -= 0.55 * Math.cos((rightEyeDist / 0.7) * (Math.PI / 2));
    }

    const mouthDist = Math.sqrt(fx * fx + Math.pow(fy + 0.5, 2) * 3.5);
    if (mouthDist < 0.72) {
      const lipShape =
        Math.cos((mouthDist / 0.72) * (Math.PI / 2)) * Math.sin(((fy + 0.5) / 0.36) * Math.PI);
      fz += 0.45 * lipShape;
    }

    const chinDist = Math.sqrt(fx * fx + Math.pow(fy + 1.5, 2) * 2.5);
    if (chinDist < 0.65) {
      fz += 0.65 * Math.cos((chinDist / 0.65) * (Math.PI / 2));
    }

    const leftCheekDist = Math.sqrt(Math.pow(fx + 1.25, 2) + Math.pow(fy + 0.1, 2) * 2.0);
    const rightCheekDist = Math.sqrt(Math.pow(fx - 1.25, 2) + Math.pow(fy + 0.1, 2) * 2.0);
    if (leftCheekDist < 0.9) {
      fz += 0.35 * Math.cos((leftCheekDist / 0.9) * (Math.PI / 2));
    }
    if (rightCheekDist < 0.9) {
      fz += 0.35 * Math.cos((rightCheekDist / 0.9) * (Math.PI / 2));
    }
  }

  return { x: fx, y: fy, z: fz };
}

export function generateBrainParticles(
  noise3D: NoiseFn,
  random: RandomFn,
  counts: BrainCounts
): BrainParticleData {
  const tempPositions: number[] = [];
  const tempColors: number[] = [];
  const tempDiamondColors: number[] = [];

  const numSurfacePoints = counts.cerebrum;

  for (let i = 0; i < numSurfacePoints; i++) {
    const phi = Math.acos(1 - (2 * i) / numSurfacePoints);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;

    const sx = Math.sin(phi) * Math.cos(theta);
    const sy = Math.cos(phi);
    const sz = Math.sin(phi) * Math.sin(theta);

    let x = sx * 3.3;
    let y = sy * 2.4 + 0.35;
    let z = sz * 3.8;

    if (z > 0) {
      const frontalTaper = 1.0 - (z / 3.8) * 0.14;
      x *= frontalTaper;
      y *= 1.0 - (z / 3.8) * 0.08;
    }

    if (z < -0.3 && y < 0.4) {
      const factor = Math.min(1.0, (z + 0.3) / -2.5);
      const lift = factor * 0.95;
      y += lift;
    }

    const absX = Math.abs(x);
    if (absX > 0.8 && y > -0.6 && y < 0.8 && z > -0.8 && z < 1.4) {
      const fissureDepth = 0.12 * Math.exp(-2.0 * Math.pow(y - 0.1, 2));
      x -= (x > 0 ? 1 : -1) * fissureDepth;
    }

    const fissureFactor = 1.0 - 0.28 * Math.exp(-6.0 * x * x);
    x *= fissureFactor;

    const molded = applyFaceMolding(x, y, z);
    x = molded.x;
    y = molded.y;
    z = molded.z;

    const n1 = noise3D(x * 0.55, y * 0.55, z * 0.55);
    const n2 = noise3D(x * 1.5, y * 1.5, z * 1.5);
    const foldVal = Math.sin(n1 * 13.0 + n2 * 4.5) * 0.28;

    const rLen = Math.sqrt(x * x + y * y + z * z);
    const nx = x / rLen;
    const ny = y / rLen;
    const nz = z / rLen;

    x += nx * foldVal;
    y += ny * foldVal;
    z += nz * foldVal;

    x += (random() - 0.5) * 0.02;
    y += (random() - 0.5) * 0.02;
    z += (random() - 0.5) * 0.02;

    tempPositions.push(x, y, z);

    const c = new THREE.Color();
    const dc = new THREE.Color();
    const dSeed = random();

    if (foldVal > 0.08) {
      const blend = random();
      c.set(blend < 0.6 ? "#00ffea" : "#a6ffff");
      dc.set(dSeed < 0.7 ? "#ffffff" : "#eaffff");
    } else if (foldVal > -0.05) {
      const blend = random();
      c.set(blend < 0.5 ? "#00a2ff" : "#00ffff");
      dc.set(dSeed < 0.5 ? "#b6f7ff" : "#6bfcff");
    } else {
      const blend = random();
      c.set(blend < 0.6 ? "#0051ff" : "#0026b3");
      if (dSeed < 0.5) dc.set("#0088ff");
      else if (dSeed < 0.8) dc.set("#e8ccff");
      else dc.set("#1a3dfc");
    }
    tempColors.push(c.r, c.g, c.b);
    tempDiamondColors.push(dc.r, dc.g, dc.b);
  }

  const numCerebellumPoints = counts.cerebellum;
  for (let i = 0; i < numCerebellumPoints; i++) {
    const phi = Math.acos(1 - (2 * i) / numCerebellumPoints);
    const theta = Math.PI * (1 + Math.sqrt(5)) * i;

    const sx = Math.sin(phi) * Math.cos(theta);
    const sy = Math.cos(phi);
    const sz = Math.sin(phi) * Math.sin(theta);

    let x = sx * 1.85;
    let y = sy * 0.95 - 0.7;
    let z = sz * 1.45 - 1.4;

    const molded = applyFaceMolding(x, y, z);
    x = molded.x;
    y = molded.y;
    z = molded.z;

    const foliaNoise = noise3D(x * 1.5, y * 3.5, z * 1.5);
    const folia = Math.sin(y * 45.0 + foliaNoise * 1.8) * 0.08;

    const rLen = Math.sqrt(x * x + y * y + z * z);
    x += (x / rLen) * folia;
    y += (y / rLen) * folia;
    z += (z / rLen) * folia;

    x += (random() - 0.5) * 0.02;
    y += (random() - 0.5) * 0.02;
    z += (random() - 0.5) * 0.02;

    tempPositions.push(x, y, z);

    const c = new THREE.Color();
    const dc = new THREE.Color();
    const dSeed = random();
    if (folia > 0.02) {
      c.set("#00ffda");
      dc.set(dSeed < 0.6 ? "#ffffff" : "#a1fff1");
    } else {
      c.set("#0062ff");
      dc.set(dSeed < 0.5 ? "#00a2ff" : "#bbfdff");
    }
    tempColors.push(c.r, c.g, c.b);
    tempDiamondColors.push(dc.r, dc.g, dc.b);
  }

  const numStemPoints = counts.stem;
  for (let i = 0; i < numStemPoints; i++) {
    const t = i / numStemPoints;
    const y = -0.9 - t * 2.2;
    const angle = random() * Math.PI * 2;

    const numStemFacets = 6;
    const quantizedAngle =
      Math.round(angle / ((Math.PI * 2) / numStemFacets)) * ((Math.PI * 2) / numStemFacets);
    const finalAngle = angle + (quantizedAngle - angle) * 0.85;

    const baseRadius = 0.45 * (1.0 - t * 0.95);
    const fiberNoise = Math.sin(angle * 6.0) * 0.04;
    const r = baseRadius + fiberNoise;

    const x = r * Math.cos(finalAngle);
    const z = r * Math.sin(finalAngle) - t * 0.15;

    tempPositions.push(x, y, z);

    const c = new THREE.Color();
    const dc = new THREE.Color();
    const rSeed = random();
    if (rSeed < 0.4) c.set("#00aeff");
    else if (rSeed < 0.8) c.set("#0055ff");
    else c.set("#00ffea");

    const dSeed = random();
    if (dSeed < 0.4) dc.set("#ffffff");
    else if (dSeed < 0.8) dc.set("#9ef4ff");
    else dc.set("#e1ccff");

    tempColors.push(c.r, c.g, c.b);
    tempDiamondColors.push(dc.r, dc.g, dc.b);
  }

  return {
    positions: new Float32Array(tempPositions),
    colors: new Float32Array(tempColors),
    diamondColors: new Float32Array(tempDiamondColors),
    count: tempPositions.length / 3,
  };
}

export function generateBrainSynapses(
  positions: Float32Array,
  count: number,
  random: RandomFn,
  numSynapses: number
): SynapseSystemData {
  const synapsePositions = new Float32Array(numSynapses * 3);
  const originalColors = new Float32Array(numSynapses * 3);
  const diamondColors = new Float32Array(numSynapses * 3);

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

    const c = new THREE.Color("#ffffff");
    originalColors[i * 3] = c.r;
    originalColors[i * 3 + 1] = c.g;
    originalColors[i * 3 + 2] = c.b;

    const dc = new THREE.Color();
    const dSeed = random();
    if (dSeed < 0.6) dc.set("#ffffff");
    else if (dSeed < 0.8) dc.set("#b6ffff");
    else dc.set("#f2d9ff");
    diamondColors[i * 3] = dc.r;
    diamondColors[i * 3 + 1] = dc.g;
    diamondColors[i * 3 + 2] = dc.b;
  }

  return {
    synapses,
    positions: synapsePositions,
    originalColors,
    activeColors: diamondColors,
    count: numSynapses,
  };
}

export function generateBrainConnections(
  synapses: Synapse[],
  random: RandomFn,
  maxConnectDist = 2.1,
  maxPerNode = 3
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
  const diamondLineColors = new Float32Array(connections.length * 6);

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

    const c1 = new THREE.Color("#00ffff");
    const c2 = new THREE.Color("#0055ff");

    originalLineColors[i * 6] = c1.r;
    originalLineColors[i * 6 + 1] = c1.g;
    originalLineColors[i * 6 + 2] = c1.b;
    originalLineColors[i * 6 + 3] = c2.r;
    originalLineColors[i * 6 + 4] = c2.g;
    originalLineColors[i * 6 + 5] = c2.b;

    const dc1 = new THREE.Color();
    const dc2 = new THREE.Color();
    const dSeed = random();
    if (dSeed < 0.4) {
      dc1.set("#ffffff");
      dc2.set("#9bf6ff");
    } else if (dSeed < 0.7) {
      dc1.set("#9bf6ff");
      dc2.set("#ffd1ff");
    } else {
      dc1.set("#00a2ff");
      dc2.set("#ffffff");
    }
    diamondLineColors[i * 6] = dc1.r;
    diamondLineColors[i * 6 + 1] = dc1.g;
    diamondLineColors[i * 6 + 2] = dc1.b;
    diamondLineColors[i * 6 + 3] = dc2.r;
    diamondLineColors[i * 6 + 4] = dc2.g;
    diamondLineColors[i * 6 + 5] = dc2.b;
  }

  return {
    connections,
    linePositions,
    originalLineColors,
    activeLineColors: diamondLineColors,
  };
}
