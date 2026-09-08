export type RandomFn = () => number;
export type NoiseFn = (x: number, y: number, z: number) => number;

/** A neuron-like hotspot connected to its neighbors by glowing lines. */
export interface Synapse {
  x: number;
  y: number;
  z: number;
  ox: number;
  oy: number;
  oz: number;
  rx: number;
  ry: number;
  rz: number;
}

export interface SynapseConnection {
  a: number;
  b: number;
}

export interface ParticleSystemData {
  positions: Float32Array;
  colors: Float32Array;
  count: number;
}

export interface SynapseSystemData {
  synapses: Synapse[];
  positions: Float32Array;
  originalColors: Float32Array;
  activeColors: Float32Array;
  count: number;
}

export interface ConnectionSystemData {
  connections: SynapseConnection[];
  linePositions: Float32Array;
  originalLineColors: Float32Array;
  activeLineColors: Float32Array;
}
