import { useRef, useEffect, useCallback, useState } from 'react';
import ForceGraph3D from 'react-force-graph-3d';
import * as THREE from 'three';

const CLUSTER_POSITIONS = {
  0: { x:  150, y:  100, z:  80  },  // Optimists
  1: { x: -150, y:  100, z:  80  },  // Pessimists
  2: { x:    0, y: -130, z: -80  },  // Academic
  3: { x:   80, y:  -80, z:  150 },  // Conspiracy
};

export default function Graph3D({ nodes, links, duplicateLinks = [], activeCluster, onNodeHover, onNodeClick, onNodeDblClick }) {
  const fgRef        = useRef();
  const lightsAdded  = useRef(false);  // prevent light accumulation
  const initDone     = useRef(false);  // prevent repeated reheat
  const tickCount    = useRef(0);      // limit cluster force to initial ticks
  const [dims, setDims] = useState({
    width:  window.innerWidth * 0.7,
    height: window.innerHeight - 58,
  });

  // Resize handler
  useEffect(() => {
    const onResize = () =>
      setDims({ width: window.innerWidth * 0.7, height: window.innerHeight - 58 });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Reset init flags when a new dataset arrives
  useEffect(() => {
    lightsAdded.current = false;
    initDone.current    = false;
    tickCount.current   = 0;
    // Unfreeze any pinned positions so physics can settle fresh
    nodes.forEach(node => {
      delete node.fx;
      delete node.fy;
      delete node.fz;
    });
  }, [nodes]);

  // One-time setup: lights + cluster force + camera
  useEffect(() => {
    if (!fgRef.current || nodes.length === 0 || initDone.current) return;
    initDone.current = true;
    const fg = fgRef.current;

    // ── Lights (add once only) ──────────────────────────────────────
    if (!lightsAdded.current) {
      lightsAdded.current = true;
      const scene = fg.scene();
      if (scene) {
        scene.add(new THREE.AmbientLight(0xffffff, 1.0));
        const p1 = new THREE.PointLight(0xffffff, 2.0, 1200);
        p1.position.set(300, 300, 300);
        scene.add(p1);
        const p2 = new THREE.PointLight(0x4466ff, 1.0, 800);
        p2.position.set(-300, -200, -300);
        scene.add(p2);
      }
    }

    // ── Cluster attraction force (only fires for first 80 ticks) ────
    // After that nodes stay where they settled — no more drift
    fg.d3Force('cluster', () => {
      if (tickCount.current > 80) return;  // stop pulling after initial settle
      tickCount.current++;
      nodes.forEach(node => {
        const target = CLUSTER_POSITIONS[node.cluster];
        if (!target) return;
        node.vx = (node.vx || 0) + (target.x - (node.x || 0)) * 0.018;
        node.vy = (node.vy || 0) + (target.y - (node.y || 0)) * 0.018;
        node.vz = (node.vz || 0) + (target.z - (node.z || 0)) * 0.018;
      });
    });

    // Camera fly-in after a brief delay
    setTimeout(() => {
      fg.cameraPosition({ x: 0, y: 0, z: 380 }, { x: 0, y: 0, z: 0 }, 2000);
    }, 600);
  }, [nodes]);

  // ── Node builder ─────────────────────────────────────────────────
  const buildNode = useCallback((node) => {
    const group       = new THREE.Group();
    const highlighted = activeCluster === null || node.cluster === activeCluster;
    const radius      = node.size || 5;
    const color       = new THREE.Color(node.color);

    // Core sphere (MeshBasicMaterial = always visible, no lights needed)
    const core = new THREE.Mesh(
      new THREE.SphereGeometry(radius, 24, 24),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: highlighted ? 0.95 : 0.15 })
    );
    group.add(core);

    if (highlighted) {
      // Soft outer glow
      group.add(new THREE.Mesh(
        new THREE.SphereGeometry(radius * 2.0, 16, 16),
        new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.08, side: THREE.BackSide })
      ));
      // Bright white specular highlight
      group.add(new THREE.Mesh(
        new THREE.SphereGeometry(radius * 0.32, 10, 10),
        new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.70 })
      ));
    }

    return group;
  }, [activeCluster]);

  // ── Link colour ────────────────────────────────────────────────
  const linkColor = useCallback((link) => {
    // Syndicated story: always amber/orange
    if (link.type === 'duplicate') return `rgba(251,191,36,${activeCluster === null ? 0.9 : 0.4})`;
    const src = typeof link.source === 'object' ? link.source : null;
    if (!src) return 'rgba(255,255,255,0.04)';
    const hl = activeCluster === null || src.cluster === activeCluster;
    return hl ? src.color + '99' : 'rgba(255,255,255,0.02)';
  }, [activeCluster]);

  // ── Link width (duplicate links thicker) ───────────────────────────
  const linkWidth = useCallback((link) => {
    return link.type === 'duplicate' ? 1.2 : 0.4;
  }, []);

  // ── Link particles (duplicates get more fast particles) ───────────────
  const linkParticles = useCallback((link) => {
    return link.type === 'duplicate' ? 5 : 2;
  }, []);

  const linkParticleSpeed = useCallback((link) => {
    return link.type === 'duplicate' ? 0.008 : 0.003;
  }, []);

  const linkParticleWidth = useCallback((link) => {
    return link.type === 'duplicate' ? 2.0 : 1.2;
  }, []);

  // ── Engine stop: pin all nodes so graph is perfectly static ──────
  // ForceGraph3D mutates node objects in-place with x/y/z coords,
  // so we can pin directly from the nodes array already in scope.
  const handleEngineStop = useCallback(() => {
    nodes.forEach(node => {
      if (node.x !== undefined) {
        node.fx = node.x;
        node.fy = node.y;
        node.fz = node.z;
      }
    });
  }, [nodes]);

  // ── Hover / Click ────────────────────────────────────────────────
  const handleHover = useCallback((node) => {
    document.body.style.cursor = node ? 'pointer' : 'default';
    onNodeHover(node || null);
  }, [onNodeHover]);

  const handleClick = useCallback((node) => {
    onNodeClick(node);
    if (fgRef.current && node) {
      const dist  = 80;
      const mag   = Math.hypot(node.x || 1, node.y || 1, node.z || 1) || 1;
      const ratio = 1 + dist / mag;
      fgRef.current.cameraPosition(
        { x: node.x * ratio, y: node.y * ratio, z: node.z * ratio },
        node,
        1200
      );
    }
  }, [onNodeClick]);

  // Right-click OR double-click opens the Explain Panel
  const handleRightClick = useCallback((node) => {
    if (node && onNodeDblClick) onNodeDblClick(node);
  }, [onNodeDblClick]);

  if (nodes.length === 0) return null;

  const allLinks = [...links, ...duplicateLinks];

  return (
    <ForceGraph3D
      ref={fgRef}
      graphData={{ nodes, links: allLinks }}
      width={dims.width}
      height={dims.height}
      backgroundColor="#030712"
      // ── Physics ─────────────────────────────────────────────────
      d3AlphaDecay={0.04}
      d3VelocityDecay={0.85}
      cooldownTime={2000}
      // ── Nodes ─────────────────────────────────────────────────
      nodeThreeObject={buildNode}
      nodeThreeObjectExtend={false}
      nodeLabel={(node) => node.title ? node.title.slice(0, 60) : ''}
      // ── Links ─────────────────────────────────────────────────
      linkColor={linkColor}
      linkWidth={linkWidth}
      linkOpacity={0.6}
      linkDirectionalParticles={linkParticles}
      linkDirectionalParticleWidth={linkParticleWidth}
      linkDirectionalParticleSpeed={linkParticleSpeed}
      linkDirectionalParticleColor={linkColor}
      // ── Events ────────────────────────────────────────────────
      onNodeHover={handleHover}
      onNodeClick={handleClick}
      onNodeRightClick={handleRightClick}
      onEngineStop={handleEngineStop}
      // ── Misc ──────────────────────────────────────────────────
      showNavInfo={false}
      rendererConfig={{ antialias: true, alpha: false }}
    />
  );
}
