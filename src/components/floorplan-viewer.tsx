'use client';

import React, { useRef, useEffect, useState, useCallback } from 'react';
import * as THREE from 'three';
import { createProceduralObject } from '@/lib/three-utils';
import { modelLibrary } from '@/lib/models';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { VRButton } from 'three/examples/jsm/webxr/VRButton.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { LoadingSpinner } from './loading-spinner';
import ViewerToolbar from './viewer-toolbar';
import WalkInstructions from './walk-instructions';

interface FloorplanViewerProps {
  floorplanData: string;
  isLoading: boolean;
}

type ControlMode = 'orbit' | 'walk' | 'vr';

const FloorplanViewer: React.FC<FloorplanViewerProps> = ({ floorplanData: dataString, isLoading }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [controlMode, setControlMode] = useState<ControlMode>('orbit');
  const [showInstructions, setShowInstructions] = useState(false);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const vrButtonRef = useRef<HTMLElement | null>(null);
  const controlsRef = useRef<{
    orbit: OrbitControls | null;
    pointer: PointerLockControls | null;
  }>({ orbit: null, pointer: null });

  const setupScene = useCallback(() => {
    if (!mountRef.current || !dataString) return { cleanup: () => {} };
    
    const container = mountRef.current!;
    const data = JSON.parse(dataString);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf5f5f5);

    const camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 0.1, 1000);
    
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.xr.enabled = true;
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    const vrButton = VRButton.createButton(renderer);
    vrButtonRef.current = vrButton;
    vrButton.style.display = 'none'; // We'll trigger it from our own button
    container.appendChild(vrButton);

    const orbitControls = new OrbitControls(camera, renderer.domElement);
    orbitControls.enableDamping = true;
    controlsRef.current.orbit = orbitControls;

    const pointerControls = new PointerLockControls(camera, renderer.domElement);
    const onLock = () => setShowInstructions(false);
    const onUnlock = () => {
      setControlMode('orbit');
      setShowInstructions(false);
    };
    pointerControls.addEventListener('lock', onLock);
    pointerControls.addEventListener('unlock', onUnlock);
    controlsRef.current.pointer = pointerControls;
    scene.add(pointerControls.getObject());

    // --- Improved Lighting Setup ---
    const hemisphereLight = new THREE.HemisphereLight(0xffffff, 0x8D8D8D, 1.5);
    scene.add(hemisphereLight);

    const mainLight = new THREE.DirectionalLight(0xffffff, 1.0);
    mainLight.position.set(10, 20, 10);
    mainLight.castShadow = true;
    mainLight.shadow.mapSize.set(4096, 4096);
    mainLight.shadow.camera.left = -30;
    mainLight.shadow.camera.right = 30;
    mainLight.shadow.camera.top = 30;
    mainLight.shadow.camera.bottom = -30;
    mainLight.shadow.bias = -0.001;
    scene.add(mainLight);

    const fillLight1 = new THREE.DirectionalLight(0xffffff, 0.6);
    fillLight1.position.set(-10, 15, 10);
    scene.add(fillLight1);

    const fillLight2 = new THREE.DirectionalLight(0xffffff, 0.4);
    fillLight2.position.set(0, 15, -10);
    scene.add(fillLight2);

    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    data.walls.forEach((w: any) => {
      w.path.forEach((point: number[]) => {
        minX = Math.min(minX, point[0]);
        maxX = Math.max(maxX, point[0]);
        minZ = Math.min(minZ, point[1]);
        maxZ = Math.max(maxZ, point[1]);
      });
    });

    const houseWidth = maxX - minX;
    const houseDepth = maxZ - minZ;
    const centerX = (minX + maxX) / 2;
    const centerZ = (minZ + maxZ) / 2;

    const floorGeo = new THREE.PlaneGeometry(houseWidth + 4, houseDepth + 4);
    const floorMat = new THREE.MeshStandardMaterial({ color: 0xD2B48C, roughness: 0.8 });
    const floor = new THREE.Mesh(floorGeo, floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(centerX, 0, centerZ);
    floor.receiveShadow = true;
    scene.add(floor);
      
    camera.position.set(centerX, Math.max(houseWidth, houseDepth) * 1.5, centerZ + houseDepth);
    orbitControls.target.set(centerX, 0, centerZ);
    orbitControls.update();

    const wallsById: Record<string, any> = {};
    const group = new THREE.Group();
    scene.add(group);

    const matWall = new THREE.MeshLambertMaterial({ color: 0xf8f8f8, side: THREE.DoubleSide });
    const matFallback = new THREE.MeshLambertMaterial({ color: 0x9ca3af });

    const createBox = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, rotY: number = 0) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };

    data.walls.forEach((w: any) => {
        const dx = w.path[1][0] - w.path[0][0];
        const dz = w.path[1][1] - w.path[0][1];
        const len = Math.sqrt(dx * dx + dz * dz);
        const ang = Math.atan2(dz, dx);
        
        wallsById[w.id] = { x1: w.path[0][0], z1: w.path[0][1], angle: ang, thickness: w.thickness, length: len };

        const wallOpenings = (data.openings || []).filter((op: any) => op.host === w.id).sort((a: any, b: any) => a.at - b.at);
        let currentX = 0;

        wallOpenings.forEach((op: any) => {
          const opStart = op.at - (op.width / 2);
          const opEnd = op.at + (op.width / 2);

          if (opStart > currentX) {
            const segLen = opStart - currentX;
            const segMid = currentX + segLen / 2;
            const mx = w.path[0][0] + Math.cos(ang) * segMid;
            const mz = w.path[0][1] + Math.sin(ang) * segMid;
            group.add(createBox(segLen, w.height, w.thickness, matWall, mx, w.height / 2, mz, -ang));
          }

          if (op.type === 'window' && op.sill > 0) {
            const mx = w.path[0][0] + Math.cos(ang) * op.at;
            const mz = w.path[0][1] + Math.sin(ang) * op.at;
            group.add(createBox(op.width, op.sill, w.thickness, matWall, mx, op.sill / 2, mz, -ang));
          }

          const lintelY = (op.sill || 0) + op.height;
          const lintelHeight = w.height - lintelY;
          if (lintelHeight > 0.01) {
            const mx = w.path[0][0] + Math.cos(ang) * op.at;
            const mz = w.path[0][1] + Math.sin(ang) * op.at;
            const ly = lintelY + lintelHeight / 2;
            group.add(createBox(op.width, lintelHeight, w.thickness, matWall, mx, ly, mz, -ang));
          }
          currentX = opEnd;
        });

        if (currentX < len) {
          const segLen = len - currentX;
          const segMid = currentX + segLen / 2;
          const mx = w.path[0][0] + Math.cos(ang) * segMid;
          const mz = w.path[0][1] + Math.sin(ang) * segMid;
          group.add(createBox(segLen, w.height, w.thickness, matWall, mx, w.height / 2, mz, -ang));
        }
      });
      
    const loader = new GLTFLoader();
    const loadItem = (item: any, type: 'furniture' | 'opening') => {
      const rotY = (item.rotation || 0) * Math.PI / 180;
      let posX = 0, posY = 0, posZ = 0, rot = 0;
      let dimX = 0, dimY = 0, dimZ = 0;

      if (type === 'furniture') {
        [posX, posZ] = item.position;
        [dimX, dimZ] = item.dimensions;
        dimY = item.height || 0.8;
        posY = 0;
        rot = rotY;
      } else { // opening
        const wall = wallsById[item.host];
        if (!wall) return;
        posX = wall.x1 + Math.cos(wall.angle) * item.at;
        posZ = wall.z1 + Math.sin(wall.angle) * item.at;
        dimY = item.height;
        posY = (item.sill || 0);
        rot = -wall.angle;
        dimX = item.width;
        dimZ = wall.thickness;
      }
      
      const url = modelLibrary[item.category || item.type];
      if (url) {
        loader.load(url, (gltf) => {
          const model = gltf.scene;
          const wrapper = new THREE.Group();
          wrapper.position.set(posX, posY , posZ);
          wrapper.rotation.y = rot;

          const box = new THREE.Box3().setFromObject(model);
          const size = box.getSize(new THREE.Vector3());
          const center = box.getCenter(new THREE.Vector3());
          
          let scaleX = dimX / size.x;
          let scaleY = dimY / size.y;
          let scaleZ = dimZ / size.z;

          if (type === 'furniture') {
            model.position.sub(center).add(new THREE.Vector3(0, size.y / 2, 0));
          } else { // doors/windows align differently
            scaleZ = dimZ / size.z;
            
            if (item.type === 'door') {
              model.position.sub(center).add(new THREE.Vector3(0, size.y / 2, 0));
            } else {
              model.position.sub(center).add(new THREE.Vector3(0, size.y / 2, 0));
            }
          }
          
          model.scale.set(scaleX, scaleY, scaleZ);

          model.traverse(n => { if (n instanceof THREE.Mesh) { n.castShadow = true; n.receiveShadow = true; }});
          wrapper.add(model);
          group.add(wrapper);
        }, undefined, () => {
          group.add(createBox(dimX, dimY, dimZ, matFallback, posX, posY + dimY / 2, posZ, rot));
        });
        return;
      }

      const proceduralObj = createProceduralObject(item.category, dimX, dimZ, dimY);
      if (proceduralObj) {
          proceduralObj.position.set(posX, posY, posZ);
          proceduralObj.rotation.y = rot;
          group.add(proceduralObj);
          return;
      }

      group.add(createBox(dimX, dimY, dimZ, matFallback, posX, posY + dimY / 2, posZ, rot));
    };

    if (data.openings) data.openings.forEach((op: any) => loadItem(op, 'opening'));
    if (data.furniture) data.furniture.forEach((f: any) => loadItem(f, 'furniture'));

    const handleResize = () => {
      camera.aspect = container.clientWidth / container.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(container.clientWidth, container.clientHeight);
    };
    window.addEventListener('resize', handleResize);

    return {
      renderer,
      scene,
      camera,
      cleanup: () => {
        window.removeEventListener('resize', handleResize);
        pointerControls.removeEventListener('lock', onLock);
        pointerControls.removeEventListener('unlock', onUnlock);
        pointerControls.dispose();
        orbitControls.dispose();
        if (vrButton && vrButton.parentNode) {
            vrButton.parentNode.removeChild(vrButton);
        }
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
        scene.traverse(object => {
          if (object instanceof THREE.Mesh) {
            object.geometry.dispose();
            if (Array.isArray(object.material)) {
              object.material.forEach(material => material.dispose());
            } else {
              object.material.dispose();
            }
          }
        });
        renderer.dispose();
      }
    };
  }, [dataString]);

  useEffect(() => {
    const { renderer, scene, camera, cleanup } = setupScene();

    if (!renderer || !scene || !camera) return cleanup;

    let moveForward = false, moveBackward = false, moveLeft = false, moveRight = false;
    const onKeyDown = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW': case 'ArrowUp': moveForward = true; break;
        case 'KeyA': case 'ArrowLeft': moveLeft = true; break;
        case 'KeyS': case 'ArrowDown': moveBackward = true; break;
        case 'KeyD': case 'ArrowRight': moveRight = true; break;
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW': case 'ArrowUp': moveForward = false; break;
        case 'KeyA': case 'ArrowLeft': moveLeft = false; break;
        case 'KeyS': case 'ArrowDown': moveBackward = false; break;
        case 'KeyD': case 'ArrowRight': moveRight = false; break;
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('keyup', onKeyUp);
      
    let prevTime = performance.now();
    const velocity = new THREE.Vector3();
    const direction = new THREE.Vector3();

    const animate = () => {
      const time = performance.now();
      const delta = (time - prevTime) / 1000;

      const { orbit, pointer } = controlsRef.current;
      if (pointer?.isLocked) {
        velocity.x -= velocity.x * 10.0 * delta;
        velocity.z -= velocity.z * 10.0 * delta;
        direction.z = Number(moveForward) - Number(moveBackward);
        direction.x = Number(moveRight) - Number(moveLeft);
        direction.normalize();

        if (moveForward || moveBackward) velocity.z -= direction.z * 40.0 * delta;
        if (moveLeft || moveRight) velocity.x -= direction.x * 40.0 * delta;

        pointer.moveRight(-velocity.x * delta);
        pointer.moveForward(-velocity.z * delta);
      } else {
        orbit?.update();
      }

      prevTime = time;
      renderer.render(scene, camera);
    };
    
    renderer.setAnimationLoop(animate);

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
      renderer.setAnimationLoop(null);
      cleanup();
    };

  }, [setupScene]);
  
  useEffect(() => {
    const { orbit, pointer } = controlsRef.current;
    if (!orbit || !pointer) return;
    
    if (controlMode === 'walk') {
      orbit.enabled = false;
      
      const data = JSON.parse(dataString);
      let startX = 0;
      let startZ = 0;

      // Try to find a 'Hallway' or the first room to start in
      const hallway = data.rooms.find((r: any) => r.name.toLowerCase().includes('hallway'));
      const startRoom = hallway || (data.rooms && data.rooms[0]);

      if (startRoom) {
        // Calculate the center of the starting room
        const roomPolygon = startRoom.polygon;
        let sumX = 0, sumZ = 0;
        roomPolygon.forEach((p: number[]) => {
          sumX += p[0];
          sumZ += p[1];
        });
        startX = sumX / roomPolygon.length;
        startZ = sumZ / roomPolygon.length;
      } else {
         // Fallback to house center if no rooms are defined
         let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
         data.walls.forEach((w: any) => {
           w.path.forEach((point: number[]) => {
             minX = Math.min(minX, point[0]);
             maxX = Math.max(maxX, point[0]);
             minZ = Math.min(minZ, point[1]);
             maxZ = Math.max(maxZ, point[1]);
           });
         });
         startX = (minX + maxX) / 2;
         startZ = (minZ + maxZ) / 2;
      }

      pointer.getObject().position.set(startX, 1.6, startZ);
      setShowInstructions(true);
    } else {
      pointer.unlock();
      orbit.enabled = true;
    }
  }, [controlMode, dataString]);

  const handleModeChange = (newMode: ControlMode) => {
    if (newMode === 'vr') {
      vrButtonRef.current?.click();
    } else {
      setControlMode(newMode);
    }
  };

  const startWalkMode = () => {
    controlsRef.current.pointer?.lock();
  };

  return (
    <div className="relative w-full h-full bg-gray-200">
      {isLoading && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-background/80 backdrop-blur-sm">
          <div className="flex flex-col items-center gap-4">
            <LoadingSpinner className="w-16 h-16 text-primary" />
            <p className="text-lg font-medium text-foreground">AI is analyzing your floor plan...</p>
          </div>
        </div>
      )}
      <div ref={mountRef} className="w-full h-full" />
      <ViewerToolbar
        currentMode={controlMode}
        onModeChange={handleModeChange}
        isVRAvailable={!!vrButtonRef.current}
      />
      {showInstructions && controlMode === 'walk' && (
        <WalkInstructions onStart={startWalkMode} onClose={() => setShowInstructions(false)} />
      )}
    </div>
  );
};

export default FloorplanViewer;
