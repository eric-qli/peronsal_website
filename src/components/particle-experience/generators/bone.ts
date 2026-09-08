import * as THREE from "three";
import type {
  ConnectionSystemData,
  NoiseFn,
  RandomFn,
  Synapse,
  SynapseSystemData,
} from "./types";

export interface BoneParticleData {
  positions: Float32Array;
  colors: Float32Array;
  amberColors: Float32Array;
  count: number;
}

function smin(d1: number, d2: number, k: number): number {
  const h = Math.max(k - Math.abs(d1 - d2), 0.0) / k;
  return Math.min(d1, d2) - (h * h * h * k) / 6.0;
}

/** Signed distance field for a classic symmetrical long-bone (femur-like) shape. */
function getBoneSDF(x: number, y: number, z: number): number {
  const absY = Math.abs(y);
  const rShaft = 0.48 + 0.12 * Math.pow(absY / 3.8, 2) + 0.3 * Math.pow(absY / 3.8, 6);

  const hShaft = Math.max(0.0, Math.min(1.0, (y + 3.8) / 7.6));
  const projY = -3.8 + hShaft * 7.6;

  const dxShaft = x;
  const dyShaft = y - projY;
  const dzShaft = z;
  const distToShaftCenter = Math.sqrt(dxShaft * dxShaft + dyShaft * dyShaft + dzShaft * dzShaft);
  const dShaft = distToShaftCenter - rShaft;

  const dTopLeft =
    Math.sqrt(Math.pow(x + 0.6, 2) + Math.pow(y - 3.7, 2) + z * z) - 0.78;
  const dTopRight =
    Math.sqrt(Math.pow(x - 0.6, 2) + Math.pow(y - 3.7, 2) + z * z) - 0.78;
  const dBotLeft =
    Math.sqrt(Math.pow(x + 0.6, 2) + Math.pow(y + 3.7, 2) + z * z) - 0.78;
  const dBotRight =
    Math.sqrt(Math.pow(x - 0.6, 2) + Math.pow(y + 3.7, 2) + z * z) - 0.78;

  let d = dShaft;
  d = smin(d, dTopLeft, 0.65);
  d = smin(d, dTopRight, 0.65);
  d = smin(d, dBotLeft, 0.65);
  d = smin(d, dBotRight, 0.65);

  return d;
}

function projectToBoneSurface(x: number, y: number, z: number, noiseVal: number) {
  const dVal = getBoneSDF(x, y, z);
  const targetD = -0.12 + noiseVal * 0.18;

  const eps = 0.005;
  const gx =
    (getBoneSDF(x + eps, y, z) - getBoneSDF(x - eps, y, z)) / (2 * eps);
  const gy =
    (getBoneSDF(x, y + eps, z) - getBoneSDF(x, y - eps, z)) / (2 * eps);
  const gz =
    (getBoneSDF(x, y, z + eps) - getBoneSDF(x, y, z - eps)) / (2 * eps);

  const len = Math.sqrt(gx * gx + gy * gy + gz * gz);
  let nx = 0;
  let ny = 1;
  let nz = 0;
  if (len > 0.0001) {
    nx = gx / len;
    ny = gy / len;
    nz = gz / len;
  }

  const correction = dVal - targetD;
  return {
    x: x - nx * correction,
    y: y - ny * correction,
    z: z - nz * correction,
  };
}

export function generateBoneParticles(
  noise3D: NoiseFn,
  random: RandomFn,
  totalBonePoints: number
): BoneParticleData {
  const tempPositions: number[] = [];
  const tempColors: number[] = [];
  const tempAmberColors: number[] = [];

  for (let i = 0; i < totalBonePoints; i++) {
    let x = 0;
    let y = 0;
    let z = 0;
    const seg = random();

    if (seg < 0.5) {
      y = -3.4 + random() * 6.8;
      const theta = random() * Math.PI * 2;
      const r = 0.48 + 0.12 * Math.pow(Math.abs(y) / 3.8, 2);
      x = r * Math.cos(theta);
      z = r * Math.sin(theta);
    } else if (seg < 0.75) {
      const isLeft = random() < 0.5;
      const cx = isLeft ? -0.6 : 0.6;
      const cy = 3.7;
      const phi = Math.acos(1 - 2 * random());
      const theta = random() * Math.PI * 2;
      const r = 0.78;
      x = cx + r * Math.sin(phi) * Math.cos(theta);
      y = cy + r * Math.cos(phi);
      z = r * Math.sin(phi) * Math.sin(theta);
    } else {
      const isLeft = random() < 0.5;
      const cx = isLeft ? -0.6 : 0.6;
      const cy = -3.7;
      const phi = Math.acos(1 - 2 * random());
      const theta = random() * Math.PI * 2;
      const r = 0.78;
      x = cx + r * Math.sin(phi) * Math.cos(theta);
      y = cy + r * Math.cos(phi);
      z = r * Math.sin(phi) * Math.sin(theta);
    }

    const noiseVal = noise3D(x, y, z);
    const pt = projectToBoneSurface(x, y, z, noiseVal);

    tempPositions.push(pt.x, pt.y, pt.z);
  }

  for (let i = 0; i < totalBonePoints; i++) {
    const c = new THREE.Color();
    const ac = new THREE.Color();

    const redSeed = random();
    if (redSeed < 0.4) c.set("#ff1a40");
    else if (redSeed < 0.8) c.set("#ff002c");
    else c.set("#ff4d6d");

    const sparkSeed = random();
    if (sparkSeed < 0.5) ac.set("#ff0022");
    else if (sparkSeed < 0.8) ac.set("#ff3355");
    else ac.set("#ffffff");

    tempColors.push(c.r, c.g, c.b);
    tempAmberColors.push(ac.r, ac.g, ac.b);
  }

  return {
    positions: new Float32Array(tempPositions),
    colors: new Float32Array(tempColors),
    amberColors: new Float32Array(tempAmberColors),
    count: totalBonePoints,
  };
}

export function generateBoneSynapses(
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

    const c = new THREE.Color("#ff1a40");
    originalColors[i * 3] = c.r;
    originalColors[i * 3 + 1] = c.g;
    originalColors[i * 3 + 2] = c.b;

    const dc = new THREE.Color();
    const dSeed = random();
    if (dSeed < 0.5) dc.set("#ffffff");
    else if (dSeed < 0.85) dc.set("#ff1a40");
    else dc.set("#ff8093");
    amberColors[i * 3] = dc.r;
    amberColors[i * 3 + 1] = dc.g;
    amberColors[i * 3 + 2] = dc.b;
  }

  return { synapses, positions: synapsePositions, originalColors, activeColors: amberColors, count: numSynapses };
}

export function generateBoneConnections(
  synapses: Synapse[],
  random: RandomFn,
  maxConnectDist = 2.4,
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

    const c1 = new THREE.Color("#ff002c");
    const c2 = new THREE.Color("#ff3355");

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
      dc2.set("#ff0000");
    } else {
      dc1.set("#ff1a40");
      dc2.set("#ff8093");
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
