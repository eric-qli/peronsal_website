"use client";

import { useEffect, useRef } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { createNoise3D } from "simplex-noise";

import { useDeviceTier } from "@/hooks/use-device-tier";
import { useScrollPhaseProgress } from "@/hooks/use-scroll-phase-progress";
import { createGlowTexture, createRingTexture } from "./textures";
import { createSeededRandom } from "./seeded-random";
import { clamp01, lerp } from "./math-utils";
import { generateMaskParticles } from "./generators/mask";
import {
  generateBrainConnections,
  generateBrainParticles,
  generateBrainSynapses,
} from "./generators/brain";
import {
  generateBoneConnections,
  generateBoneParticles,
  generateBoneSynapses,
} from "./generators/bone";
import {
  generateSkullConnections,
  generateSkullParticles,
  generateSkullSynapses,
} from "./generators/skull";
import { generateOuterCloud } from "./generators/outer-cloud";
import type { Synapse, SynapseConnection } from "./generators/types";

// Relative position (0..1) within each phase's own scroll span where its
// fade-in completes / its "hold at full opacity" stage ends, mirroring the
// pacing of the original reference (which used fixed 0.26-0.98 breakpoints)
// but expressed as fractions of the *real* section span so it lines up with
// this site's actual Hero/About/Experience/Projects layout.
const BRAIN_FADE_IN_FRAC = 0.474;
const BRAIN_HOLD_END_FRAC = 0.684;
const BONE_FADE_IN_FRAC = 0.533;
const BONE_HOLD_END_FRAC = 0.733;
const SKULL_FADE_IN_FRAC = 0.8;

function hasWebGL(): boolean {
  if (typeof document === "undefined") return false;
  try {
    const canvas = document.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") || canvas.getContext("webgl"));
  } catch {
    return false;
  }
}

export function ParticleExperience() {
  const containerRef = useRef<HTMLDivElement>(null);
  const quality = useDeviceTier();
  const breakpointsRef = useScrollPhaseProgress();

  useEffect(() => {
    const container = containerRef.current;
    if (!container || !hasWebGL()) return;

    const width = container.clientWidth;
    const height = container.clientHeight;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#000000");

    const camera = new THREE.PerspectiveCamera(60, width / height, 0.1, 100);
    camera.position.z = 24;

    const renderer = new THREE.WebGLRenderer({
      antialias: true,
      powerPreference: "high-performance",
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, quality.dpr));
    container.appendChild(renderer.domElement);

    const renderPass = new RenderPass(scene, camera);
    const bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      quality.bloom.strength,
      quality.bloom.radius,
      quality.bloom.threshold
    );
    const composer = new EffectComposer(renderer);
    composer.addPass(renderPass);
    composer.addPass(bloomPass);

    const glowTexture = createGlowTexture();
    const ringTexture = createRingTexture();

    const randomMask = createSeededRandom(1);
    const randomBrain = createSeededRandom(2);
    const randomBone = createSeededRandom(3);
    const randomSkull = createSeededRandom(4);
    const randomCloud = createSeededRandom(5);
    const noiseBrain = createNoise3D(createSeededRandom(6));
    const noiseBone = createNoise3D(createSeededRandom(7));
    const noiseSkull = createNoise3D(createSeededRandom(8));
    const noiseDrift = createNoise3D(createSeededRandom(9));

    const counts = quality.counts;

    // --- Phase 1: Cyber mask ---
    const mask = generateMaskParticles(randomMask, counts.maskCols, counts.maskRows);
    const maskGeometry = new THREE.BufferGeometry();
    maskGeometry.setAttribute("position", new THREE.BufferAttribute(mask.positions.slice(), 3));
    maskGeometry.setAttribute("color", new THREE.BufferAttribute(mask.colors, 3));
    const maskMaterial = new THREE.PointsMaterial({
      size: 0.16,
      map: ringTexture,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.9,
    });
    const maskPoints = new THREE.Points(maskGeometry, maskMaterial);
    scene.add(maskPoints);
    const originalMaskPositions = mask.positions.slice();
    const maskRepulsionOffsets = new Float32Array(mask.count * 3);

    // --- Phase 2: Brain ---
    const brain = generateBrainParticles(noiseBrain, randomBrain, {
      cerebrum: counts.cerebrum,
      cerebellum: counts.cerebellum,
      stem: counts.stem,
      synapses: counts.brainSynapses,
    });
    const brainGeometry = new THREE.BufferGeometry();
    brainGeometry.setAttribute("position", new THREE.BufferAttribute(brain.positions.slice(), 3));
    brainGeometry.setAttribute("color", new THREE.BufferAttribute(brain.colors.slice(), 3));
    const brainMaterial = new THREE.PointsMaterial({
      size: 0.09,
      map: ringTexture,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.0,
    });
    const brainPoints = new THREE.Points(brainGeometry, brainMaterial);
    const originalBrainPositions = brain.positions.slice();
    const brainRepulsionOffsets = new Float32Array(brain.count * 3);

    const brainSynapseData = generateBrainSynapses(
      brain.positions,
      brain.count,
      randomBrain,
      counts.brainSynapses
    );
    const synapseGeometry = new THREE.BufferGeometry();
    synapseGeometry.setAttribute(
      "position",
      new THREE.BufferAttribute(brainSynapseData.positions.slice(), 3)
    );
    synapseGeometry.setAttribute(
      "color",
      new THREE.BufferAttribute(brainSynapseData.originalColors.slice(), 3)
    );
    const synapseMaterial = new THREE.PointsMaterial({
      size: 0.42,
      map: glowTexture,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.0,
    });
    const synapsePoints = new THREE.Points(synapseGeometry, synapseMaterial);

    const brainConnections = generateBrainConnections(brainSynapseData.synapses, randomBrain);
    const lineGeometry = new THREE.BufferGeometry();
    lineGeometry.setAttribute(
      "position",
      new THREE.BufferAttribute(brainConnections.linePositions.slice(), 3)
    );
    lineGeometry.setAttribute(
      "color",
      new THREE.BufferAttribute(brainConnections.originalLineColors.slice(), 3)
    );
    const lineMaterial = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const neuralLines = new THREE.LineSegments(lineGeometry, lineMaterial);

    const brainGroup = new THREE.Group();
    brainGroup.add(brainPoints);
    brainGroup.add(synapsePoints);
    brainGroup.add(neuralLines);
    brainGroup.rotation.y = -Math.PI / 4.5;
    brainGroup.rotation.x = 0.08;
    brainGroup.scale.setScalar(0.1);
    scene.add(brainGroup);

    // --- Phase 3: Bone ---
    const bone = generateBoneParticles(noiseBone, randomBone, counts.bone);
    const boneGeometry = new THREE.BufferGeometry();
    boneGeometry.setAttribute("position", new THREE.BufferAttribute(bone.positions.slice(), 3));
    boneGeometry.setAttribute("color", new THREE.BufferAttribute(bone.colors.slice(), 3));
    const boneMaterial = new THREE.PointsMaterial({
      size: 0.11,
      map: ringTexture,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.0,
    });
    const bonePoints = new THREE.Points(boneGeometry, boneMaterial);
    const originalBonePositions = bone.positions.slice();
    const boneRepulsionOffsets = new Float32Array(bone.count * 3);

    const boneSynapseData = generateBoneSynapses(
      bone.positions,
      bone.count,
      randomBone,
      counts.boneSynapses
    );
    const boneSynapseGeometry = new THREE.BufferGeometry();
    boneSynapseGeometry.setAttribute(
      "position",
      new THREE.BufferAttribute(boneSynapseData.positions.slice(), 3)
    );
    boneSynapseGeometry.setAttribute(
      "color",
      new THREE.BufferAttribute(boneSynapseData.originalColors.slice(), 3)
    );
    const boneSynapseMaterial = new THREE.PointsMaterial({
      size: 0.42,
      map: glowTexture,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.0,
    });
    const boneSynapsePoints = new THREE.Points(boneSynapseGeometry, boneSynapseMaterial);

    const boneConnections = generateBoneConnections(boneSynapseData.synapses, randomBone);
    const boneLineGeometry = new THREE.BufferGeometry();
    boneLineGeometry.setAttribute(
      "position",
      new THREE.BufferAttribute(boneConnections.linePositions.slice(), 3)
    );
    boneLineGeometry.setAttribute(
      "color",
      new THREE.BufferAttribute(boneConnections.originalLineColors.slice(), 3)
    );
    const boneLineMaterial = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const boneNeuralLines = new THREE.LineSegments(boneLineGeometry, boneLineMaterial);

    const boneGroup = new THREE.Group();
    boneGroup.add(bonePoints);
    boneGroup.add(boneSynapsePoints);
    boneGroup.add(boneNeuralLines);
    boneGroup.rotation.y = Math.PI / 6;
    boneGroup.rotation.x = 0.1;
    boneGroup.scale.setScalar(0.1);
    scene.add(boneGroup);

    // --- Phase 4: Skull ---
    const skull = generateSkullParticles(noiseSkull, randomSkull, counts.skull);
    const skullGeometry = new THREE.BufferGeometry();
    skullGeometry.setAttribute("position", new THREE.BufferAttribute(skull.positions.slice(), 3));
    skullGeometry.setAttribute("color", new THREE.BufferAttribute(skull.colors.slice(), 3));
    const skullMaterial = new THREE.PointsMaterial({
      size: 0.11,
      map: ringTexture,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.0,
    });
    const skullPoints = new THREE.Points(skullGeometry, skullMaterial);
    const originalSkullPositions = skull.positions.slice();
    const skullRepulsionOffsets = new Float32Array(skull.count * 3);

    const skullSynapseData = generateSkullSynapses(
      skull.positions,
      skull.count,
      randomSkull,
      counts.skullSynapses
    );
    const skullSynapseGeometry = new THREE.BufferGeometry();
    skullSynapseGeometry.setAttribute(
      "position",
      new THREE.BufferAttribute(skullSynapseData.positions.slice(), 3)
    );
    skullSynapseGeometry.setAttribute(
      "color",
      new THREE.BufferAttribute(skullSynapseData.originalColors.slice(), 3)
    );
    const skullSynapseMaterial = new THREE.PointsMaterial({
      size: 0.42,
      map: glowTexture,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.0,
    });
    const skullSynapsePoints = new THREE.Points(skullSynapseGeometry, skullSynapseMaterial);

    const skullConnections = generateSkullConnections(skullSynapseData.synapses, randomSkull);
    const skullLineGeometry = new THREE.BufferGeometry();
    skullLineGeometry.setAttribute(
      "position",
      new THREE.BufferAttribute(skullConnections.linePositions.slice(), 3)
    );
    skullLineGeometry.setAttribute(
      "color",
      new THREE.BufferAttribute(skullConnections.originalLineColors.slice(), 3)
    );
    const skullLineMaterial = new THREE.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const skullNeuralLines = new THREE.LineSegments(skullLineGeometry, skullLineMaterial);

    const skullGroup = new THREE.Group();
    skullGroup.add(skullPoints);
    skullGroup.add(skullSynapsePoints);
    skullGroup.add(skullNeuralLines);
    skullGroup.rotation.y = -Math.PI / 6;
    skullGroup.rotation.x = 0.05;
    skullGroup.scale.setScalar(0.1);
    scene.add(skullGroup);

    // --- Outer ambient cloud ---
    const cloud = generateOuterCloud(randomCloud, counts.outerCloud);
    const cloudGeometry = new THREE.BufferGeometry();
    cloudGeometry.setAttribute("position", new THREE.BufferAttribute(cloud.positions.slice(), 3));
    cloudGeometry.setAttribute("color", new THREE.BufferAttribute(cloud.colors.slice(), 3));
    const cloudMaterial = new THREE.PointsMaterial({
      size: 0.26,
      map: glowTexture,
      vertexColors: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.95,
    });
    const cloudPoints = new THREE.Points(cloudGeometry, cloudMaterial);
    scene.add(cloudPoints);
    const cloudRepulsionOffsets = new Float32Array(cloud.count * 3);

    // --- Mouse + scroll interaction state ---
    const mouse2D = new THREE.Vector2(-9999, -9999);
    const mouse3D = new THREE.Vector3(-9999, -9999, -9999);
    let isMouseActive = false;

    const onMouseMove = (event: MouseEvent) => {
      const rect = renderer.domElement.getBoundingClientRect();
      mouse2D.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouse2D.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      isMouseActive = true;
    };
    const onMouseLeave = () => {
      isMouseActive = false;
      mouse2D.set(-9999, -9999);
    };

    if (quality.enableMouseRotation || quality.enableRepulsion) {
      window.addEventListener("mousemove", onMouseMove);
      renderer.domElement.addEventListener("mouseleave", onMouseLeave);
    }

    let targetScrollProgress = 0;
    let currentScrollProgress = 0;
    const onScroll = () => {
      const bp = breakpointsRef.current;
      targetScrollProgress = clamp01(window.scrollY / bp.maxScroll);
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    const timer = new THREE.Timer();
    let animationFrameId: number;
    let lastColorProgress = -1;

    const reusableVec = new THREE.Vector3();

    const animate = () => {
      animationFrameId = requestAnimationFrame(animate);

      currentScrollProgress = quality.reducedMotion
        ? targetScrollProgress
        : currentScrollProgress + (targetScrollProgress - currentScrollProgress) * 0.08;

      const bp = breakpointsRef.current;
      const heroEnd = bp.heroEnd;
      const aboutEnd = bp.aboutEnd;
      const experienceEnd = bp.experienceEnd;

      // --- Phase 1: mask ---
      const maskScaleT = clamp01(currentScrollProgress / Math.max(0.001, heroEnd));
      let maskScale = 1.0 + maskScaleT * 6.5;
      const maskFadeStart = heroEnd * 0.5;
      let currentMaskOpacity = 0;
      if (currentScrollProgress < maskFadeStart) {
        currentMaskOpacity = 0.9;
      } else if (currentScrollProgress < heroEnd) {
        const t = (currentScrollProgress - maskFadeStart) / Math.max(0.001, heroEnd - maskFadeStart);
        currentMaskOpacity = 0.9 * (1 - t);
      }
      if (quality.reducedMotion) {
        maskScale = currentMaskOpacity > 0.02 ? 2.5 : 1.0;
      }
      maskPoints.scale.setScalar(maskScale);
      maskMaterial.opacity = currentMaskOpacity;

      // --- Phase 2: brain ---
      const brainSpan = Math.max(0.001, aboutEnd - heroEnd);
      const brainFadeInEnd = heroEnd + brainSpan * BRAIN_FADE_IN_FRAC;
      const brainHoldEnd = heroEnd + brainSpan * BRAIN_HOLD_END_FRAC;
      let brainProgress = 0;
      let brainOpacity = 0;
      let brainScale = 0.1;
      let brainColorT = -1;
      if (currentScrollProgress >= heroEnd && currentScrollProgress < brainFadeInEnd) {
        const t = (currentScrollProgress - heroEnd) / (brainFadeInEnd - heroEnd);
        brainProgress = t;
        brainOpacity = 0.9 * t;
        brainScale = 0.1 + t * 1.65;
        brainColorT = t;
      } else if (currentScrollProgress >= brainFadeInEnd && currentScrollProgress < brainHoldEnd) {
        brainProgress = 1;
        brainOpacity = 0.9;
        brainScale = 1.75;
      } else if (currentScrollProgress >= brainHoldEnd && currentScrollProgress < aboutEnd) {
        const t = (currentScrollProgress - brainHoldEnd) / Math.max(0.001, aboutEnd - brainHoldEnd);
        brainProgress = 1 - t;
        brainOpacity = 0.9 * (1 - t);
        brainScale = 1.75 + t * 4.5;
      } else if (currentScrollProgress >= aboutEnd) {
        brainScale = 6.25;
      }
      if (quality.reducedMotion) {
        brainScale = brainOpacity > 0.02 ? 1.75 : 0.1;
      }
      brainGroup.scale.setScalar(brainScale);
      brainMaterial.opacity = brainOpacity;
      synapseMaterial.opacity = brainProgress;
      lineMaterial.opacity = 0.55 * brainProgress;

      // --- Phase 3: bone ---
      const boneSpan = Math.max(0.001, experienceEnd - aboutEnd);
      const boneFadeInEnd = aboutEnd + boneSpan * BONE_FADE_IN_FRAC;
      const boneHoldEnd = aboutEnd + boneSpan * BONE_HOLD_END_FRAC;
      let boneProgress = 0;
      let boneOpacity = 0;
      let boneScale = 0.1;
      let boneColorT = -1;
      if (currentScrollProgress >= aboutEnd && currentScrollProgress < boneFadeInEnd) {
        const t = (currentScrollProgress - aboutEnd) / (boneFadeInEnd - aboutEnd);
        boneProgress = t;
        boneOpacity = 0.95 * t;
        boneScale = 0.1 + t * 1.55;
        boneColorT = t;
      } else if (currentScrollProgress >= boneFadeInEnd && currentScrollProgress < boneHoldEnd) {
        boneProgress = 1;
        boneOpacity = 0.95;
        boneScale = 1.65;
      } else if (currentScrollProgress >= boneHoldEnd && currentScrollProgress < experienceEnd) {
        const t = (currentScrollProgress - boneHoldEnd) / Math.max(0.001, experienceEnd - boneHoldEnd);
        boneProgress = 1 - t;
        boneOpacity = 0.95 * (1 - t);
        boneScale = 1.65 + t * 4.5;
      } else if (currentScrollProgress >= experienceEnd) {
        boneScale = 6.15;
      }
      if (quality.reducedMotion) {
        boneScale = boneOpacity > 0.02 ? 1.65 : 0.1;
      }
      boneGroup.scale.setScalar(boneScale);
      boneMaterial.opacity = boneOpacity;
      boneSynapseMaterial.opacity = boneProgress;
      boneLineMaterial.opacity = 0.55 * boneProgress;

      // --- Phase 4: skull ---
      const skullSpan = Math.max(0.001, 1 - experienceEnd);
      const skullFadeInEnd = experienceEnd + skullSpan * SKULL_FADE_IN_FRAC;
      let skullProgress = 0;
      let skullOpacity = 0;
      let skullScale = 0.1;
      let skullColorT = -1;
      if (currentScrollProgress >= experienceEnd && currentScrollProgress < skullFadeInEnd) {
        const t = (currentScrollProgress - experienceEnd) / (skullFadeInEnd - experienceEnd);
        skullProgress = t;
        skullOpacity = 0.95 * t;
        skullScale = 0.1 + t * 1.6;
        skullColorT = t;
      } else if (currentScrollProgress >= skullFadeInEnd) {
        skullProgress = 1;
        skullOpacity = 0.95;
        skullScale = 1.7;
      }
      if (quality.reducedMotion) {
        skullScale = skullOpacity > 0.02 ? 1.7 : 0.1;
      }
      skullGroup.scale.setScalar(skullScale);
      skullMaterial.opacity = skullOpacity;
      skullSynapseMaterial.opacity = skullProgress;
      skullLineMaterial.opacity = 0.55 * skullProgress;

      // --- Color morphing (outer cloud + per-phase fade-in tint) ---
      if (Math.abs(currentScrollProgress - lastColorProgress) > 0.001) {
        lastColorProgress = currentScrollProgress;

        const oColArr = cloudGeometry.attributes.color.array as Float32Array;
        if (currentScrollProgress < heroEnd) {
          oColArr.set(cloud.originalColors);
        } else if (currentScrollProgress < brainFadeInEnd) {
          const t = (currentScrollProgress - heroEnd) / Math.max(0.001, brainFadeInEnd - heroEnd);
          for (let i = 0; i < oColArr.length; i++) {
            oColArr[i] = lerp(cloud.originalColors[i], cloud.diamondColors[i], t);
          }
        } else if (currentScrollProgress < boneFadeInEnd) {
          oColArr.set(cloud.diamondColors);
        } else if (currentScrollProgress < experienceEnd) {
          const t = clamp01(
            (currentScrollProgress - boneFadeInEnd) / Math.max(0.001, experienceEnd - boneFadeInEnd)
          );
          for (let i = 0; i < oColArr.length; i++) {
            oColArr[i] = lerp(cloud.diamondColors[i], cloud.amberColors[i], t);
          }
        } else if (currentScrollProgress < skullFadeInEnd) {
          const t = (currentScrollProgress - experienceEnd) / Math.max(0.001, skullFadeInEnd - experienceEnd);
          for (let i = 0; i < oColArr.length; i++) {
            oColArr[i] = lerp(cloud.amberColors[i], cloud.purpleColors[i], t);
          }
        } else {
          oColArr.set(cloud.purpleColors);
        }
        cloudGeometry.attributes.color.needsUpdate = true;

        if (brainColorT >= 0) {
          const bColArr = brainGeometry.attributes.color.array as Float32Array;
          for (let i = 0; i < bColArr.length; i++) {
            bColArr[i] = lerp(brain.colors[i], brain.diamondColors[i], brainColorT);
          }
          brainGeometry.attributes.color.needsUpdate = true;

          const sColArr = synapseGeometry.attributes.color.array as Float32Array;
          for (let i = 0; i < sColArr.length; i++) {
            sColArr[i] = lerp(
              brainSynapseData.originalColors[i],
              brainSynapseData.activeColors[i],
              brainColorT
            );
          }
          synapseGeometry.attributes.color.needsUpdate = true;

          const lColArr = lineGeometry.attributes.color.array as Float32Array;
          for (let i = 0; i < lColArr.length; i++) {
            lColArr[i] = lerp(
              brainConnections.originalLineColors[i],
              brainConnections.activeLineColors[i],
              brainColorT
            );
          }
          lineGeometry.attributes.color.needsUpdate = true;
        }

        if (boneColorT >= 0) {
          const boneColArr = boneGeometry.attributes.color.array as Float32Array;
          for (let i = 0; i < boneColArr.length; i++) {
            boneColArr[i] = lerp(bone.colors[i], bone.amberColors[i], boneColorT);
          }
          boneGeometry.attributes.color.needsUpdate = true;

          const bsColArr = boneSynapseGeometry.attributes.color.array as Float32Array;
          for (let i = 0; i < bsColArr.length; i++) {
            bsColArr[i] = lerp(
              boneSynapseData.originalColors[i],
              boneSynapseData.activeColors[i],
              boneColorT
            );
          }
          boneSynapseGeometry.attributes.color.needsUpdate = true;

          const blColArr = boneLineGeometry.attributes.color.array as Float32Array;
          for (let i = 0; i < blColArr.length; i++) {
            blColArr[i] = lerp(
              boneConnections.originalLineColors[i],
              boneConnections.activeLineColors[i],
              boneColorT
            );
          }
          boneLineGeometry.attributes.color.needsUpdate = true;
        }

        if (skullColorT >= 0) {
          const skullColArr = skullGeometry.attributes.color.array as Float32Array;
          for (let i = 0; i < skullColArr.length; i++) {
            skullColArr[i] = lerp(skull.colors[i], skull.amberColors[i], skullColorT);
          }
          skullGeometry.attributes.color.needsUpdate = true;

          const sksColArr = skullSynapseGeometry.attributes.color.array as Float32Array;
          for (let i = 0; i < sksColArr.length; i++) {
            sksColArr[i] = lerp(
              skullSynapseData.originalColors[i],
              skullSynapseData.activeColors[i],
              skullColorT
            );
          }
          skullSynapseGeometry.attributes.color.needsUpdate = true;

          const sklColArr = skullLineGeometry.attributes.color.array as Float32Array;
          for (let i = 0; i < sklColArr.length; i++) {
            sklColArr[i] = lerp(
              skullConnections.originalLineColors[i],
              skullConnections.activeLineColors[i],
              skullColorT
            );
          }
          skullLineGeometry.attributes.color.needsUpdate = true;
        }
      }

      if (!quality.reducedMotion) {
        cloudPoints.rotation.y += 0.001;
      }

      if (quality.enableMouseRotation) {
        if (currentMaskOpacity > 0.01) {
          const targetY = isMouseActive ? mouse2D.x * 0.22 : 0;
          const targetX = isMouseActive ? -mouse2D.y * 0.22 : 0;
          maskPoints.rotation.y += (targetY - maskPoints.rotation.y) * 0.06;
          maskPoints.rotation.x += (targetX - maskPoints.rotation.x) * 0.06;
          maskPoints.rotation.z += (0 - maskPoints.rotation.z) * 0.06;
        }
        if (brainProgress > 0.01) {
          const baseRotY = -Math.PI / 4.5;
          const baseRotX = 0.08;
          const targetY = baseRotY + (isMouseActive ? mouse2D.x * 0.3 : 0);
          const targetX = baseRotX + (isMouseActive ? -mouse2D.y * 0.3 : 0);
          brainGroup.rotation.y += (targetY - brainGroup.rotation.y) * 0.06;
          brainGroup.rotation.x += (targetX - brainGroup.rotation.x) * 0.06;
        }
        if (boneProgress > 0.01) {
          const baseRotY = Math.PI / 6;
          const baseRotX = 0.1;
          const targetY = baseRotY + (isMouseActive ? mouse2D.x * 0.35 : 0);
          const targetX = baseRotX + (isMouseActive ? -mouse2D.y * 0.35 : 0);
          boneGroup.rotation.y += (targetY - boneGroup.rotation.y) * 0.06;
          boneGroup.rotation.x += (targetX - boneGroup.rotation.x) * 0.06;
        }
        if (skullProgress > 0.01) {
          const baseRotY = -Math.PI / 6;
          const baseRotX = 0.05;
          const targetY = baseRotY + (isMouseActive ? mouse2D.x * 0.35 : 0);
          const targetX = baseRotX + (isMouseActive ? -mouse2D.y * 0.35 : 0);
          skullGroup.rotation.y += (targetY - skullGroup.rotation.y) * 0.06;
          skullGroup.rotation.x += (targetX - skullGroup.rotation.x) * 0.06;
        }
      }

      if (isMouseActive && quality.enableRepulsion) {
        reusableVec.set(mouse2D.x, mouse2D.y, 0.5);
        reusableVec.unproject(camera);
        const dir = reusableVec.sub(camera.position).normalize();
        const distance = -camera.position.z / dir.z;
        const targetMouse3D = camera.position.clone().add(dir.multiplyScalar(distance));
        mouse3D.lerp(targetMouse3D, 0.1);
      } else {
        mouse3D.lerp(new THREE.Vector3(-9999, -9999, -9999), 0.1);
      }

      timer.update();
      const elapsed = timer.getElapsed();

      if (quality.enableRepulsion) {
        if (currentMaskOpacity > 0.01) {
          applyRepulsion(
            maskPoints,
            maskGeometry,
            originalMaskPositions,
            maskRepulsionOffsets,
            mask.count,
            mouse3D,
            elapsed,
            6.0
          );
        }

        if (brainProgress > 0.01) {
          applyRepulsion(
            brainPoints,
            brainGeometry,
            originalBrainPositions,
            brainRepulsionOffsets,
            brain.count,
            mouse3D,
            elapsed,
            6.0
          );
          applySynapseRepulsion(
            synapsePoints,
            synapseGeometry,
            brainSynapseData.synapses,
            lineGeometry,
            brainConnections.connections,
            mouse3D,
            elapsed,
            6.0
          );
        }

        if (boneProgress > 0.01) {
          applyRepulsion(
            bonePoints,
            boneGeometry,
            originalBonePositions,
            boneRepulsionOffsets,
            bone.count,
            mouse3D,
            elapsed,
            6.0
          );
          applySynapseRepulsion(
            boneSynapsePoints,
            boneSynapseGeometry,
            boneSynapseData.synapses,
            boneLineGeometry,
            boneConnections.connections,
            mouse3D,
            elapsed,
            6.0
          );
        }

        if (skullProgress > 0.01) {
          applyRepulsion(
            skullPoints,
            skullGeometry,
            originalSkullPositions,
            skullRepulsionOffsets,
            skull.count,
            mouse3D,
            elapsed,
            6.0
          );
          applySynapseRepulsion(
            skullSynapsePoints,
            skullSynapseGeometry,
            skullSynapseData.synapses,
            skullLineGeometry,
            skullConnections.connections,
            mouse3D,
            elapsed,
            6.0
          );
        }
      }

      // --- Outer cloud drift + repulsion ---
      const localMouse3D = reusableVec.copy(mouse3D);
      cloudPoints.worldToLocal(localMouse3D);

      const tOffset = quality.reducedMotion ? 0 : elapsed * 0.25;
      const posArray = cloudGeometry.attributes.position.array as Float32Array;
      const noiseScale = 0.085;
      const drift = quality.reducedMotion ? 0 : 0.35;
      const maxRepulsionDist = 9.0;
      const spreadFactor = quality.reducedMotion ? 1.0 : 1.0 + currentScrollProgress * 1.6;

      for (let i = 0; i < cloud.count; i++) {
        const idx = i * 3;
        const ox = cloud.originalPositions[idx];
        const oy = cloud.originalPositions[idx + 1];
        const oz = cloud.originalPositions[idx + 2];

        const baseOx = ox * spreadFactor;
        const baseOy = oy * spreadFactor;
        const baseOz = oz * spreadFactor;

        const dx = drift === 0 ? 0 : noiseDrift(baseOx * noiseScale, baseOy * noiseScale, baseOz * noiseScale + tOffset) * drift;
        const dy =
          drift === 0
            ? 0
            : noiseDrift(baseOy * noiseScale, baseOz * noiseScale, baseOx * noiseScale + tOffset * 1.15) * drift;
        const dz =
          drift === 0
            ? 0
            : noiseDrift(baseOz * noiseScale, baseOx * noiseScale, baseOy * noiseScale + tOffset * 0.9) * drift;

        const ax = baseOx + dx;
        const ay = baseOy + dy;
        const az = baseOz + dz;

        let targetRx = 0;
        let targetRy = 0;
        let targetRz = 0;

        if (quality.enableRepulsion) {
          const vx = ax - localMouse3D.x;
          const vy = ay - localMouse3D.y;
          const vz = az - localMouse3D.z;
          const dist = Math.sqrt(vx * vx + vy * vy + vz * vz);

          if (dist < maxRepulsionDist && dist > 0.01) {
            const force = 1.0 - dist / maxRepulsionDist;
            const strength = force * force * 7.5;
            const wave = Math.sin(elapsed * 5.0 + dist * 3.0) * 0.55 * force;
            targetRx = (vx / dist) * (strength + wave);
            targetRy = (vy / dist) * (strength + wave);
            targetRz = (vz / dist) * (strength + wave);
          }
        }

        const lerpFactor = 0.08;
        cloudRepulsionOffsets[idx] += (targetRx - cloudRepulsionOffsets[idx]) * lerpFactor;
        cloudRepulsionOffsets[idx + 1] += (targetRy - cloudRepulsionOffsets[idx + 1]) * lerpFactor;
        cloudRepulsionOffsets[idx + 2] += (targetRz - cloudRepulsionOffsets[idx + 2]) * lerpFactor;

        posArray[idx] = ax + cloudRepulsionOffsets[idx];
        posArray[idx + 1] = ay + cloudRepulsionOffsets[idx + 1];
        posArray[idx + 2] = az + cloudRepulsionOffsets[idx + 2];
      }
      cloudGeometry.attributes.position.needsUpdate = true;

      composer.render();
    };

    animate();

    const handleResize = (entries: ResizeObserverEntry[]) => {
      for (const entry of entries) {
        const { width: newWidth, height: newHeight } = entry.contentRect;
        if (newWidth <= 0 || newHeight <= 0) continue;

        camera.aspect = newWidth / newHeight;
        camera.updateProjectionMatrix();

        renderer.setSize(newWidth, newHeight);
        composer.setSize(newWidth, newHeight);
      }
    };

    const resizeObserver = new ResizeObserver((entries) => {
      window.requestAnimationFrame(() => handleResize(entries));
    });
    resizeObserver.observe(container);

    return () => {
      cancelAnimationFrame(animationFrameId);
      resizeObserver.disconnect();
      window.removeEventListener("mousemove", onMouseMove);
      renderer.domElement.removeEventListener("mouseleave", onMouseLeave);
      window.removeEventListener("scroll", onScroll);

      renderer.domElement.remove();

      glowTexture.dispose();
      ringTexture.dispose();

      maskGeometry.dispose();
      maskMaterial.dispose();
      brainGeometry.dispose();
      brainMaterial.dispose();
      synapseGeometry.dispose();
      synapseMaterial.dispose();
      lineGeometry.dispose();
      lineMaterial.dispose();
      boneGeometry.dispose();
      boneMaterial.dispose();
      boneSynapseGeometry.dispose();
      boneSynapseMaterial.dispose();
      boneLineGeometry.dispose();
      boneLineMaterial.dispose();
      skullGeometry.dispose();
      skullMaterial.dispose();
      skullSynapseGeometry.dispose();
      skullSynapseMaterial.dispose();
      skullLineGeometry.dispose();
      skullLineMaterial.dispose();
      cloudGeometry.dispose();
      cloudMaterial.dispose();

      renderPass.dispose();
      bloomPass.dispose();
      composer.dispose();
      renderer.dispose();
      timer.dispose();
    };
  }, [quality, breakpointsRef]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 -z-10 h-screen w-screen overflow-hidden">
      <div ref={containerRef} className="h-full w-full" />
    </div>
  );
}

function applyRepulsion(
  points: THREE.Points,
  geometry: THREE.BufferGeometry,
  originalPositions: Float32Array,
  repulsionOffsets: Float32Array,
  count: number,
  mouse3D: THREE.Vector3,
  elapsed: number,
  maxDist: number
) {
  const localMouse = new THREE.Vector3().copy(mouse3D);
  points.worldToLocal(localMouse);

  const positionAttr = geometry.attributes.position;
  const posArray = positionAttr.array as Float32Array;

  for (let i = 0; i < count; i++) {
    const idx = i * 3;
    const ox = originalPositions[idx];
    const oy = originalPositions[idx + 1];
    const oz = originalPositions[idx + 2];

    const vx = ox - localMouse.x;
    const vy = oy - localMouse.y;
    const vz = oz - localMouse.z;
    const dist = Math.sqrt(vx * vx + vy * vy + vz * vz);

    let targetRx = 0;
    let targetRy = 0;
    let targetRz = 0;

    if (dist < maxDist && dist > 0.01) {
      const force = 1.0 - dist / maxDist;
      const strength = force * force * 3.2;
      const wave = Math.sin(elapsed * 7.5 + dist * 4.0) * 0.35 * force;
      targetRx = (vx / dist) * (strength + wave);
      targetRy = (vy / dist) * (strength + wave);
      targetRz = (vz / dist) * (strength + wave);
    }

    const lerpFactor = 0.12;
    repulsionOffsets[idx] += (targetRx - repulsionOffsets[idx]) * lerpFactor;
    repulsionOffsets[idx + 1] += (targetRy - repulsionOffsets[idx + 1]) * lerpFactor;
    repulsionOffsets[idx + 2] += (targetRz - repulsionOffsets[idx + 2]) * lerpFactor;

    posArray[idx] = ox + repulsionOffsets[idx];
    posArray[idx + 1] = oy + repulsionOffsets[idx + 1];
    posArray[idx + 2] = oz + repulsionOffsets[idx + 2];
  }
  positionAttr.needsUpdate = true;
}

function applySynapseRepulsion(
  synapsePoints: THREE.Points,
  synapseGeometry: THREE.BufferGeometry,
  synapses: Synapse[],
  lineGeometry: THREE.BufferGeometry,
  connections: SynapseConnection[],
  mouse3D: THREE.Vector3,
  elapsed: number,
  maxDist: number
) {
  const localMouse = new THREE.Vector3().copy(mouse3D);
  synapsePoints.worldToLocal(localMouse);

  const positionAttr = synapseGeometry.attributes.position;
  const posArray = positionAttr.array as Float32Array;
  const linePositionAttr = lineGeometry.attributes.position;
  const linePosArray = linePositionAttr.array as Float32Array;

  for (let i = 0; i < synapses.length; i++) {
    const s = synapses[i];
    const vx = s.ox - localMouse.x;
    const vy = s.oy - localMouse.y;
    const vz = s.oz - localMouse.z;
    const dist = Math.sqrt(vx * vx + vy * vy + vz * vz);

    let targetRx = 0;
    let targetRy = 0;
    let targetRz = 0;

    if (dist < maxDist && dist > 0.01) {
      const force = 1.0 - dist / maxDist;
      const strength = force * force * 3.2;
      const wave = Math.sin(elapsed * 7.5 + dist * 4.0) * 0.35 * force;
      targetRx = (vx / dist) * (strength + wave);
      targetRy = (vy / dist) * (strength + wave);
      targetRz = (vz / dist) * (strength + wave);
    }

    const lerpFactor = 0.12;
    s.rx += (targetRx - s.rx) * lerpFactor;
    s.ry += (targetRy - s.ry) * lerpFactor;
    s.rz += (targetRz - s.rz) * lerpFactor;

    s.x = s.ox + s.rx;
    s.y = s.oy + s.ry;
    s.z = s.oz + s.rz;

    posArray[i * 3] = s.x;
    posArray[i * 3 + 1] = s.y;
    posArray[i * 3 + 2] = s.z;
  }
  positionAttr.needsUpdate = true;

  for (let i = 0; i < connections.length; i++) {
    const conn = connections[i];
    const sA = synapses[conn.a];
    const sB = synapses[conn.b];

    linePosArray[i * 6] = sA.x;
    linePosArray[i * 6 + 1] = sA.y;
    linePosArray[i * 6 + 2] = sA.z;
    linePosArray[i * 6 + 3] = sB.x;
    linePosArray[i * 6 + 4] = sB.y;
    linePosArray[i * 6 + 5] = sB.z;
  }
  linePositionAttr.needsUpdate = true;
}
