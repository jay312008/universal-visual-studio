import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import type { UniversalScene } from '@studio/shared-types';

interface Viewport3DProps {
  scene: UniversalScene;
  timeMs: number;
}

export const Viewport3D: React.FC<Viewport3DProps> = ({ scene, timeMs }) => {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const meshMapRef = useRef<Map<string, THREE.Object3D>>(new Map());
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const threeSceneRef = useRef<THREE.Scene | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);

  useEffect(() => {
    const container = hostRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 360;

    const threeScene = new THREE.Scene();
    threeScene.background = new THREE.Color(scene.backgroundColor || '#090d16');

    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 2.2, 6);
    camera.lookAt(0, 0.8, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'low-power' });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const grid = new THREE.GridHelper(10, 10, 0x334155, 0x1e293b);
    threeScene.add(grid);

    const ambient = new THREE.AmbientLight(0x93c5fd, 0.8);
    threeScene.add(ambient);
    const dir = new THREE.DirectionalLight(0xffffff, 1.5);
    dir.position.set(4, 6, 4);
    threeScene.add(dir);

    const map = new Map<string, THREE.Object3D>();
    for (const node of scene.nodes) {
      if (node.type !== 'mesh') continue;
      let geom: THREE.BufferGeometry;
      switch (node.meshKind) {
        case 'sphere':
          geom = new THREE.SphereGeometry(0.8, 24, 24);
          break;
        case 'cylinder':
          geom = new THREE.CylinderGeometry(0.6, 0.6, 1.4, 24);
          break;
        case 'torus':
          geom = new THREE.TorusGeometry(0.9, 0.28, 16, 48);
          break;
        case 'cone':
          geom = new THREE.ConeGeometry(0.7, 1.4, 24);
          break;
        default:
          geom = new THREE.BoxGeometry(1, 1, 1);
      }
      const mat = new THREE.MeshStandardMaterial({
        color: node.material?.color ?? '#38bdf8',
        metalness: node.material?.metalness ?? 0.2,
        roughness: node.material?.roughness ?? 0.45,
        wireframe: node.material?.wireframe ?? false,
      });
      const mesh = new THREE.Mesh(geom, mat);
      mesh.position.set(node.transform.x, node.transform.y, node.transform.z);
      mesh.scale.set(node.transform.scaleX, node.transform.scaleY, node.transform.scaleZ);
      threeScene.add(mesh);
      map.set(node.id, mesh);
    }

    meshMapRef.current = map;
    rendererRef.current = renderer;
    threeSceneRef.current = threeScene;
    cameraRef.current = camera;

    renderer.render(threeScene, camera);

    return () => {
      renderer.dispose();
      map.clear();
    };
  }, [scene]);

  useEffect(() => {
    const renderer = rendererRef.current;
    const threeScene = threeSceneRef.current;
    const camera = cameraRef.current;
    if (!renderer || !threeScene || !camera) return;

    const t = scene.durationMs > 0 ? (timeMs % scene.durationMs) / scene.durationMs : 0;
    for (const node of scene.nodes) {
      const obj = meshMapRef.current.get(node.id);
      if (!obj) continue;
      obj.rotation.y = t * Math.PI * 2;
      obj.position.y = node.transform.y + Math.sin(t * Math.PI * 2) * 0.22;
    }
    renderer.render(threeScene, camera);
  }, [scene, timeMs]);

  return (
    <div
      ref={hostRef}
      style={{ width: '100%', height: '100%', minHeight: 300, borderRadius: 8, overflow: 'hidden' }}
      aria-label="3D Three.js Viewport"
    />
  );
};
