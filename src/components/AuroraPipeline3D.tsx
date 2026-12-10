import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

export type PipelineStageId = 'raw' | 'verified' | 'questions' | 'brief';

export interface PipelineStageInfo {
  id: PipelineStageId;
  step: string;
  label: string;
  title: string;
  summary: string;
  accentClass: string;
  badgeText: string;
  sampleSnippet: string;
}

export const PIPELINE_STAGES: PipelineStageInfo[] = [
  {
    id: 'raw',
    step: '01',
    label: 'Raw Request',
    title: 'Unstructured Client Message',
    summary: 'Raw email or chat message locked as an immutable snapshot with exact character offsets.',
    accentClass: 'text-cyan-400',
    badgeText: 'Immutable Source v1',
    sampleSnippet:
      '“Build a modern website for my bakery. Show our menu… My budget is around ₹15,000… Add online payments if it is easy.”',
  },
  {
    id: 'verified',
    step: '02',
    label: 'Verified Scope',
    title: 'Evidence-Grounded Extraction',
    summary: 'Separates Confirmed deliverables, Unclear wording, and Missing decisions with verbatim quotes.',
    accentClass: 'text-emerald-400',
    badgeText: 'Confirmed · Unclear · Missing',
    sampleSnippet:
      'Confirmed: “Show our menu” · Approximate: “around ₹15,000” · Conditional blocked: “Add online payments if it is easy”',
  },
  {
    id: 'questions',
    step: '03',
    label: 'Clarification Qs',
    title: '5-Tier Clarification Engine',
    summary: 'Surfaces scope-changing and unschedulable questions first while suppressing duplicates.',
    accentClass: 'text-violet-400',
    badgeText: 'Impact-Ranked Queue',
    sampleSnippet:
      'Q1 (Scope): Must online payments be included at launch? · Q2 (Deadline): What exact calendar date is the festival launch?',
  },
  {
    id: 'brief',
    step: '04',
    label: 'Validated Brief',
    title: 'Protected Brief & Checklist',
    summary: 'Builds an editable brief where missing decisions stay To be confirmed and edits flag safely.',
    accentClass: 'text-indigo-400',
    badgeText: 'Scope Protection Active',
    sampleSnippet:
      'Confirmed Checklist: Bakery website, Menu display, WhatsApp enquiry · Open Decisions: Page count, Acceptance criteria',
  },
];

interface AuroraPipeline3DProps {
  activeStage: PipelineStageId;
  onSelectStage: (stageId: PipelineStageId) => void;
}

// Reusable math temporaries at module scope (zero GC inside animation tick)
const _dummy = new THREE.Object3D();
const _vecA = new THREE.Vector3();
const _vecB = new THREE.Vector3();
const _mouse = new THREE.Vector2();

const NODE_POSITIONS: Array<[number, number, number]> = [
  [-3.5, 0.32, -0.3],
  [-1.18, -0.22, 0.48],
  [1.18, 0.34, 0.16],
  [3.5, -0.14, -0.24],
];

const NODE_COLORS = [0x22d3ee, 0x10b981, 0x8b5cf6, 0x6366f1];

function detectSoftwareWebGL(): boolean {
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  } catch {
    return true;
  }
}

export function AuroraPipeline3D({ activeStage, onSelectStage }: AuroraPipeline3DProps) {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const activeStageRef = useRef<PipelineStageId>(activeStage);
  const onSelectStageRef = useRef(onSelectStage);
  const requestRenderRef = useRef<(() => void) | null>(null);
  const [webglFailed, setWebglFailed] = useState(false);

  useEffect(() => {
    activeStageRef.current = activeStage;
    requestRenderRef.current?.();
  }, [activeStage]);

  useEffect(() => {
    onSelectStageRef.current = onSelectStage;
  }, [onSelectStage]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const reducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    const isSoftwareGl = detectSoftwareWebGL();
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
        alpha: false,
      });
    } catch {
      setWebglFailed(true);
      return;
    }

    const width = Math.max(300, container.clientWidth || 640);
    const height = Math.max(260, container.clientHeight || 340);

    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.18;
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(width, height);
    renderer.setClearColor(0x050916, 1);

    const canvas = renderer.domElement;
    canvas.style.display = 'block';
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    container.innerHTML = '';
    container.appendChild(canvas);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x050916);
    scene.fog = new THREE.FogExp2(0x050916, 0.052);

    const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 100);
    camera.position.set(0, 0.78, 8.75);
    camera.lookAt(0, 0, 0);

    // Studio environment reflection via RoomEnvironment
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTarget = pmrem.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = envTarget.texture;
    pmrem.dispose();

    // Warm/cool balanced 3-point lighting rig
    const hemiLight = new THREE.HemisphereLight(0x67e8f9, 0x1e1b4b, 1.15);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xe0e7ff, 2.25);
    keyLight.position.set(5, 7, 6);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x8b5cf6, 1.75);
    rimLight.position.set(-6, -3, -4);
    scene.add(rimLight);

    // Subtle spatial horizon floor grid
    const gridHelper = new THREE.GridHelper(20, 26, 0x3730a3, 0x131d3b);
    gridHelper.position.set(0, -1.78, 0);
    if (Array.isArray(gridHelper.material)) {
      gridHelper.material.forEach((m) => {
        m.transparent = true;
        m.opacity = 0.36;
      });
    } else {
      gridHelper.material.transparent = true;
      gridHelper.material.opacity = 0.36;
    }
    scene.add(gridHelper);

    const disposables: Array<{ dispose: () => void }> = [];

    // Shared geometries for composite 5-part holographic stage nodes + orbiting satellites
    const coreGeo = new THREE.OctahedronGeometry(0.44, 0);
    const innerGeo = new THREE.IcosahedronGeometry(0.22, 0);
    const outerRingGeo = new THREE.TorusGeometry(0.76, 0.028, 12, 48);
    const innerRingGeo = new THREE.TorusGeometry(0.59, 0.018, 10, 40);
    const energyRingGeo = new THREE.TorusGeometry(0.94, 0.012, 8, 56);
    const haloGeo = new THREE.RingGeometry(0.84, 0.94, 40);
    const satGeo = new THREE.OctahedronGeometry(0.068, 0);
    const proxyGeo = new THREE.SphereGeometry(0.98, 12, 12);
    const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
    disposables.push(
      coreGeo,
      innerGeo,
      outerRingGeo,
      innerRingGeo,
      energyRingGeo,
      haloGeo,
      satGeo,
      proxyGeo,
      proxyMat
    );

    const nodeGroups: THREE.Group[] = [];
    const nodeOuterRings: THREE.Mesh[] = [];
    const nodeInnerRings: THREE.Mesh[] = [];
    const nodeEnergyRings: THREE.Mesh[] = [];
    const nodeCores: THREE.Mesh[] = [];
    const nodeSatellites: Array<{ mesh: THREE.Mesh; radius: number; speed: number; tilt: number; phase: number }> = [];
    const clickProxies: THREE.Mesh[] = [];
    const nodeBaseMaterials: THREE.MeshPhysicalMaterial[] = [];

    PIPELINE_STAGES.forEach((stage, i) => {
      const group = new THREE.Group();
      const [nx, ny, nz] = NODE_POSITIONS[i];
      group.position.set(nx, ny, nz);

      const accentColor = NODE_COLORS[i];

      const coreMat = new THREE.MeshPhysicalMaterial({
        color: accentColor,
        emissive: accentColor,
        emissiveIntensity: 0.45,
        metalness: 0.35,
        roughness: 0.18,
        clearcoat: 1.0,
      });

      const metalRingMat = new THREE.MeshStandardMaterial({
        color: 0xcbd5e1,
        emissive: accentColor,
        emissiveIntensity: 0.24,
        metalness: 0.88,
        roughness: 0.2,
      });

      const innerCrystalMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: accentColor,
        emissiveIntensity: 0.85,
        metalness: 0.1,
        roughness: 0.1,
      });

      const energyRingMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.34,
      });

      const haloMat = new THREE.MeshBasicMaterial({
        color: accentColor,
        transparent: true,
        opacity: 0.28,
        side: THREE.DoubleSide,
      });

      const satMat = new THREE.MeshBasicMaterial({ color: 0xe0f2fe });

      disposables.push(coreMat, metalRingMat, innerCrystalMat, energyRingMat, haloMat, satMat);
      nodeBaseMaterials.push(coreMat);

      const coreMesh = new THREE.Mesh(coreGeo, coreMat);
      const innerMesh = new THREE.Mesh(innerGeo, innerCrystalMat);

      const outerRing = new THREE.Mesh(outerRingGeo, metalRingMat);
      outerRing.rotation.x = Math.PI * 0.35;
      outerRing.rotation.y = i * 0.45;

      const innerRing = new THREE.Mesh(innerRingGeo, metalRingMat);
      innerRing.rotation.x = -Math.PI * 0.3;
      innerRing.rotation.z = i * 0.5;

      const energyRing = new THREE.Mesh(energyRingGeo, energyRingMat);
      energyRing.rotation.x = Math.PI * 0.48;
      energyRing.rotation.y = (i % 2 === 0 ? 1 : -1) * 0.28;

      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.rotation.x = Math.PI * 0.5;
      halo.position.y = -0.86;

      // Two orbiting satellite nodes per stage
      const satA = new THREE.Mesh(satGeo, satMat);
      const satB = new THREE.Mesh(satGeo, satMat);
      group.add(satA, satB);
      nodeSatellites.push(
        { mesh: satA, radius: 0.94, speed: 1.15, tilt: 0.42, phase: i * 1.4 },
        { mesh: satB, radius: 0.78, speed: -0.92, tilt: -0.55, phase: i * 1.4 + Math.PI }
      );

      const proxy = new THREE.Mesh(proxyGeo, proxyMat);
      proxy.layers.set(1);
      proxy.userData.stageId = stage.id;

      group.add(coreMesh, innerMesh, outerRing, innerRing, energyRing, halo, proxy);
      scene.add(group);

      nodeGroups.push(group);
      nodeCores.push(coreMesh);
      nodeOuterRings.push(outerRing);
      nodeInnerRings.push(innerRing);
      nodeEnergyRings.push(energyRing);
      clickProxies.push(proxy);
    });

    // Active-stage glowing focus beacon ring that smoothly glides between stages
    const focusGeo = new THREE.TorusGeometry(1.12, 0.016, 8, 64);
    const focusMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.65,
    });
    disposables.push(focusGeo, focusMat);
    const focusBeacon = new THREE.Mesh(focusGeo, focusMat);
    focusBeacon.position.set(...NODE_POSITIONS[0]);
    focusBeacon.rotation.x = Math.PI * 0.16;
    scene.add(focusBeacon);

    // Subtle background holographic concentric rings behind the pipeline
    const backdropRingGeoA = new THREE.TorusGeometry(3.4, 0.012, 8, 96);
    const backdropRingGeoB = new THREE.TorusGeometry(4.35, 0.01, 8, 96);
    const backdropRingMat = new THREE.MeshBasicMaterial({
      color: 0x4f46e5,
      transparent: true,
      opacity: 0.22,
    });
    disposables.push(backdropRingGeoA, backdropRingGeoB, backdropRingMat);
    const backdropRingA = new THREE.Mesh(backdropRingGeoA, backdropRingMat);
    backdropRingA.position.set(0, 0.1, -1.9);
    const backdropRingB = new THREE.Mesh(backdropRingGeoB, backdropRingMat);
    backdropRingB.position.set(0, 0.1, -2.2);
    backdropRingB.rotation.z = 0.4;
    scene.add(backdropRingA, backdropRingB);

    // Primary connecting spline conduits + traveling signal packets
    const curves: THREE.CatmullRomCurve3[] = [];
    const pulseOrbs: THREE.Mesh[] = [];
    const pulseGeo = new THREE.SphereGeometry(0.085, 12, 12);
    disposables.push(pulseGeo);

    for (let i = 0; i < NODE_POSITIONS.length - 1; i++) {
      const p0 = new THREE.Vector3(...NODE_POSITIONS[i]);
      const p2 = new THREE.Vector3(...NODE_POSITIONS[i + 1]);
      const mid = new THREE.Vector3().addVectors(p0, p2).multiplyScalar(0.5);
      mid.y += i % 2 === 0 ? 0.56 : -0.44;
      mid.z += 0.45;

      const curve = new THREE.CatmullRomCurve3([p0, mid, p2]);
      curves.push(curve);

      const tubeGeo = new THREE.TubeGeometry(curve, 32, 0.024, 8, false);
      const tubeMat = new THREE.MeshStandardMaterial({
        color: 0x4f46e5,
        emissive: NODE_COLORS[i + 1],
        emissiveIntensity: 0.5,
        metalness: 0.4,
        roughness: 0.28,
        transparent: true,
        opacity: 0.85,
      });
      disposables.push(tubeGeo, tubeMat);
      scene.add(new THREE.Mesh(tubeGeo, tubeMat));

      const orbMat = new THREE.MeshBasicMaterial({ color: NODE_COLORS[i + 1] });
      disposables.push(orbMat);
      const orb = new THREE.Mesh(pulseGeo, orbMat);
      orb.position.copy(p0);
      scene.add(orb);
      pulseOrbs.push(orb);
    }

    // Secondary neural cross-bridge filaments connecting non-adjacent reasoning paths
    const crossPairs: Array<[number, number, number]> = [
      [0, 2, 1.05],
      [1, 3, -0.95],
    ];
    crossPairs.forEach(([aIdx, bIdx, arcHeight]) => {
      const pa = new THREE.Vector3(...NODE_POSITIONS[aIdx]);
      const pb = new THREE.Vector3(...NODE_POSITIONS[bIdx]);
      const mid = new THREE.Vector3().addVectors(pa, pb).multiplyScalar(0.5);
      mid.y += arcHeight;
      mid.z -= 0.75;
      const neuralCurve = new THREE.CatmullRomCurve3([pa, mid, pb]);
      const neuralGeo = new THREE.TubeGeometry(neuralCurve, 28, 0.009, 6, false);
      const neuralMat = new THREE.MeshBasicMaterial({
        color: 0x22d3ee,
        transparent: true,
        opacity: 0.22,
      });
      disposables.push(neuralGeo, neuralMat);
      scene.add(new THREE.Mesh(neuralGeo, neuralMat));
    });

    // Instanced 3D Particle-Wave lattice underneath & behind nodes (112 instances, 1 draw call)
    const WAVE_COLS = 16;
    const WAVE_ROWS = 7;
    const PARTICLE_COUNT = WAVE_COLS * WAVE_ROWS;
    const particleGeo = new THREE.OctahedronGeometry(0.032, 0);
    const particleMat = new THREE.MeshBasicMaterial({
      color: 0x67e8f9,
      transparent: true,
      opacity: 0.58,
    });
    disposables.push(particleGeo, particleMat);

    const particles = new THREE.InstancedMesh(particleGeo, particleMat, PARTICLE_COUNT);
    particles.frustumCulled = false;

    const particleMeta = Array.from({ length: PARTICLE_COUNT }, (_, idx) => {
      const col = idx % WAVE_COLS;
      const row = Math.floor(idx / WAVE_COLS);
      return {
        x: (col / (WAVE_COLS - 1) - 0.5) * 10.6,
        yBase: -1.42 + row * 0.14,
        z: -2.6 + row * 0.52,
        phase: col * 0.42 + row * 0.65,
      };
    });

    particleMeta.forEach((p, idx) => {
      _dummy.position.set(p.x, p.yBase, p.z);
      _dummy.scale.setScalar(0.7 + (idx % 3) * 0.25);
      _dummy.updateMatrix();
      particles.setMatrixAt(idx, _dummy.matrix);
    });
    particles.instanceMatrix.needsUpdate = true;
    particles.computeBoundingSphere();
    scene.add(particles);

    // Raycasting on dedicated proxy layer (throttled pointermove + click)
    const raycaster = new THREE.Raycaster();
    raycaster.layers.set(1);

    let pointerTargetX = 0;
    let pointerTargetY = 0;
    let hoveredStage: PipelineStageId | null = null;
    let lastRaycast = 0;

    const updateMouseCoords = (e: PointerEvent | MouseEvent) => {
      const rect = canvas.getBoundingClientRect();
      _mouse.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      _mouse.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
      pointerTargetX = _mouse.x * 0.45;
      pointerTargetY = _mouse.y * 0.24;
    };

    const handlePointerMove = (e: PointerEvent) => {
      updateMouseCoords(e);
      const now = performance.now();
      if (now - lastRaycast < 50) return;
      lastRaycast = now;
      raycaster.setFromCamera(_mouse, camera);
      const hits = raycaster.intersectObjects(clickProxies, false);
      if (hits.length > 0) {
        const hitStage = hits[0].object.userData.stageId as PipelineStageId | undefined;
        hoveredStage = hitStage ?? null;
        canvas.style.cursor = 'pointer';
      } else {
        hoveredStage = null;
        canvas.style.cursor = 'default';
      }
      if (reducedMotion) requestRender();
    };

    const handleClick = (e: MouseEvent) => {
      updateMouseCoords(e);
      raycaster.setFromCamera(_mouse, camera);
      const hits = raycaster.intersectObjects(clickProxies, false);
      if (hits.length > 0) {
        const hitStage = hits[0].object.userData.stageId as PipelineStageId | undefined;
        if (hitStage) {
          onSelectStageRef.current(hitStage);
        }
      }
    };

    canvas.addEventListener('pointermove', handlePointerMove, { passive: true });
    canvas.addEventListener('click', handleClick);

    const handleResize = () => {
      if (!container) return;
      const nextW = Math.max(300, container.clientWidth || 640);
      const nextH = Math.max(260, container.clientHeight || 340);
      camera.aspect = nextW / nextH;
      camera.updateProjectionMatrix();
      renderer.setSize(nextW, nextH);
      if (reducedMotion) requestRender();
    };
    window.addEventListener('resize', handleResize);

    // Clock & Software-WebGL loop discipline
    let frameId = 0;
    let disposed = false;
    let elapsed = 0;
    let lastTime = performance.now();
    let renderBusy = false;
    let renderDirty = false;

    const updateSceneState = (dt: number) => {
      if (!reducedMotion) {
        elapsed += dt;
      }

      const activeIdx = Math.max(
        0,
        PIPELINE_STAGES.findIndex((s) => s.id === activeStageRef.current)
      );
      const targetCamX = NODE_POSITIONS[activeIdx][0] * 0.16 + pointerTargetX;
      const targetCamY = 0.76 + pointerTargetY;
      camera.position.x = THREE.MathUtils.damp(camera.position.x, targetCamX, 4.5, dt);
      camera.position.y = THREE.MathUtils.damp(camera.position.y, targetCamY, 4.5, dt);
      camera.lookAt(0, 0, 0);

      // Smoothly glide focus beacon to active node
      const activePos = NODE_POSITIONS[activeIdx];
      focusBeacon.position.x = THREE.MathUtils.damp(focusBeacon.position.x, activePos[0], 5.5, dt);
      focusBeacon.position.y = THREE.MathUtils.damp(focusBeacon.position.y, activePos[1], 5.5, dt);
      focusBeacon.position.z = THREE.MathUtils.damp(focusBeacon.position.z, activePos[2], 5.5, dt);
      if (!reducedMotion) {
        focusBeacon.rotation.z += dt * 0.55;
        backdropRingA.rotation.z += dt * 0.08;
        backdropRingB.rotation.z -= dt * 0.06;
      }

      nodeGroups.forEach((group, idx) => {
        const stageId = PIPELINE_STAGES[idx].id;
        const isActive = stageId === activeStageRef.current;
        const isHovered = stageId === hoveredStage;
        const targetScale = isActive ? 1.22 : isHovered ? 1.12 : 0.94;
        const nextScale = THREE.MathUtils.damp(group.scale.x, targetScale, 6, dt);
        group.scale.setScalar(nextScale);

        const baseY = NODE_POSITIONS[idx][1];
        group.position.y = baseY + (reducedMotion ? 0 : Math.sin(elapsed * 1.35 + idx * 1.2) * 0.08);

        nodeCores[idx].rotation.y += reducedMotion ? 0 : dt * (isActive ? 1.05 : 0.42);
        nodeOuterRings[idx].rotation.z += reducedMotion ? 0 : dt * (isActive ? 0.85 : 0.28);
        nodeInnerRings[idx].rotation.y -= reducedMotion ? 0 : dt * (isActive ? 1.1 : 0.36);
        nodeEnergyRings[idx].rotation.z -= reducedMotion ? 0 : dt * (isActive ? 0.65 : 0.2);

        const targetEmissive = isActive ? 0.98 : isHovered ? 0.68 : 0.36;
        nodeBaseMaterials[idx].emissiveIntensity = THREE.MathUtils.damp(
          nodeBaseMaterials[idx].emissiveIntensity,
          targetEmissive,
          6,
          dt
        );
      });

      // Orbiting micro-satellites around each stage node
      nodeSatellites.forEach((sat) => {
        const angle = (reducedMotion ? 0.6 : elapsed * sat.speed) + sat.phase;
        sat.mesh.position.set(
          Math.cos(angle) * sat.radius,
          Math.sin(angle) * sat.radius * Math.sin(sat.tilt),
          Math.sin(angle) * sat.radius * Math.cos(sat.tilt)
        );
      });

      if (!reducedMotion) {
        curves.forEach((curve, idx) => {
          const t = (elapsed * 0.38 + idx * 0.33) % 1;
          curve.getPointAt(t, _vecA);
          pulseOrbs[idx].position.copy(_vecA);
        });

        particleMeta.forEach((p, idx) => {
          const waveY =
            Math.sin(p.x * 0.72 + elapsed * 1.15 + p.phase) * 0.22 +
            Math.cos(p.z * 0.9 - elapsed * 0.85) * 0.12;
          _vecB.set(p.x, p.yBase + waveY, p.z);
          _dummy.position.copy(_vecB);
          _dummy.rotation.y = elapsed * 0.35 + p.phase;
          _dummy.scale.setScalar(0.7 + (idx % 3) * 0.28);
          _dummy.updateMatrix();
          particles.setMatrixAt(idx, _dummy.matrix);
        });
        particles.instanceMatrix.needsUpdate = true;
      }
    };

    function afterDraw(cb: () => void) {
      if (disposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (typeof gl.fenceSync === 'function') {
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) return;
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      } else {
        frameId = window.setTimeout(cb, 80);
      }
    }

    function requestRender() {
      if (disposed) return;
      if (renderBusy) {
        renderDirty = true;
        return;
      }
      renderBusy = true;
      frameId = requestAnimationFrame(() => {
        if (disposed) return;
        renderDirty = false;
        const now = performance.now();
        const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
        lastTime = now;
        updateSceneState(dt);
        renderer.render(scene, camera);
        const done = () => {
          renderBusy = false;
          if (renderDirty && !disposed) requestRender();
        };
        if (isSoftwareGl) afterDraw(done);
        else done();
      });
    }
    requestRenderRef.current = requestRender;

    function tick() {
      if (disposed) return;
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
      lastTime = now;
      updateSceneState(dt);
      renderer.render(scene, camera);
      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (reducedMotion) {
      requestRender();
    } else {
      tick();
    }

    return () => {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      window.removeEventListener('resize', handleResize);
      canvas.removeEventListener('pointermove', handlePointerMove);
      canvas.removeEventListener('click', handleClick);
      envTarget.dispose();
      disposables.forEach((d) => d.dispose());
      renderer.dispose();
    };
  }, []);

  const currentStage = PIPELINE_STAGES.find((s) => s.id === activeStage) ?? PIPELINE_STAGES[0];

  return (
    <div className="relative overflow-hidden rounded-2xl border border-indigo-500/30 bg-[#050916] shadow-[0_24px_70px_-18px_rgba(59,130,246,0.28)]">
      {/* Isolated WebGL Viewport (zero backdrop-blur overlays over WebGL) */}
      <div className="relative h-[280px] sm:h-[330px] w-full">
        {webglFailed ? (
          <div className="flex h-full items-center justify-center px-6 text-center">
            <div className="grid w-full max-w-xl grid-cols-2 gap-3 sm:grid-cols-4">
              {PIPELINE_STAGES.map((stage) => (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => onSelectStage(stage.id)}
                  className={`rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                    activeStage === stage.id
                      ? 'border-cyan-400 bg-indigo-950/70'
                      : 'border-slate-800 bg-slate-900/70 hover:border-indigo-500/50'
                  }`}
                >
                  <div className={`font-mono text-xs font-semibold ${stage.accentClass}`}>{stage.step}</div>
                  <div className="mt-1 font-display text-xs font-semibold text-white">{stage.label}</div>
                </button>
              ))}
            </div>
          </div>
        ) : (
          <div
            ref={mountRef}
            aria-label="Interactive 3D requirement transformation pipeline"
            className="h-full w-full"
          />
        )}

        {/* Holographic Corner Reticles & Subtle Scanning Sweep (solid/rgba only, zero backdrop-blur) */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden" aria-hidden="true">
          <div className="holo-scan-line absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-transparent via-cyan-400/[0.06] to-transparent" />
          <div className="absolute left-3 top-3 h-3.5 w-3.5 border-l border-t border-cyan-400/55" />
          <div className="absolute right-3 top-3 h-3.5 w-3.5 border-r border-t border-indigo-400/55" />
          <div className="absolute bottom-3 left-3 h-3.5 w-3.5 border-b border-l border-violet-400/55" />
          <div className="absolute bottom-3 right-3 h-3.5 w-3.5 border-b border-r border-cyan-400/55" />

          {/* Faint Holographic Workflow Sequence Header (top edge of canvas, non-blocking) */}
          <div className="absolute inset-x-6 top-3 flex items-center justify-center text-[10px] font-mono tracking-wide text-cyan-200/70">
            <span className="truncate">Raw Request → Verified Scope → Clarification Qs → Validated Brief</span>
          </div>
        </div>
      </div>

      {/* Solid Docked Control Strip & Stage Readout (below WebGL canvas) */}
      <div className="border-t border-indigo-500/25 bg-[#070C1C] px-4 py-3.5 sm:px-5">
        <div
          role="tablist"
          aria-label="3D pipeline stages"
          className="grid grid-cols-2 gap-1.5 sm:grid-cols-4"
        >
          {PIPELINE_STAGES.map((stage) => {
            const selected = stage.id === activeStage;
            return (
              <button
                key={stage.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => onSelectStage(stage.id)}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  selected
                    ? 'border-cyan-400/75 bg-indigo-950/85 text-white shadow-sm shadow-cyan-500/15'
                    : 'border-slate-800/90 bg-slate-950/60 text-slate-400 hover:border-indigo-500/45 hover:text-slate-200'
                }`}
              >
                <span className={`font-mono text-[11px] font-semibold ${stage.accentClass}`}>{stage.step}</span>
                <span>{stage.label}</span>
              </button>
            );
          })}
        </div>

        <div className="mt-3 flex flex-col gap-1.5 border-t border-slate-800/80 pt-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-display font-semibold text-white">{currentStage.title}</span>
            <span className={`font-mono text-[11px] font-medium ${currentStage.accentClass}`}>
              {currentStage.badgeText}
            </span>
          </div>
          <p className="text-xs leading-relaxed text-slate-300">{currentStage.summary}</p>
          <div className="rounded-lg border border-slate-800 bg-[#040712] px-3 py-2 font-mono text-[11px] leading-relaxed text-cyan-200/90">
            {currentStage.sampleSnippet}
          </div>
        </div>
      </div>
    </div>
  );
}
