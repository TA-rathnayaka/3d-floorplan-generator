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
  onRoomSelect?: (roomId: string, x: number, z: number) => void;
}

type ControlMode = 'orbit' | 'walk' | 'vr';

// Collision detection system (game-style approach)
type WallSegment = {
  x1: number;
  z1: number;
  x2: number;
  z2: number;
  thickness: number;
};

type DoorOpening = {
  x: number;
  z: number;
  width: number;
  angle: number;
};

// Build wall collision segments excluding door openings with clearance
const buildCollisionData = (data: any): { segments: WallSegment[]; doors: DoorOpening[] } => {
  const segments: WallSegment[] = [];
  const doors: DoorOpening[] = [];
  const wallsById: Record<string, any> = {};

  // First pass: build wall metadata
  data.walls.forEach((w: any) => {
    const dx = w.path[1][0] - w.path[0][0];
    const dz = w.path[1][1] - w.path[0][1];
    const len = Math.sqrt(dx * dx + dz * dz);
    const ang = Math.atan2(dz, dx);
    wallsById[w.id] = { x1: w.path[0][0], z1: w.path[0][1], angle: ang, thickness: w.thickness, length: len };
  });

  // Extract door openings with clearance
  (data.openings || []).forEach((op: any) => {
    if (op.type === 'door') {
      const wall = wallsById[op.host];
      if (wall) {
        const doorX = wall.x1 + Math.cos(wall.angle) * op.at;
        const doorZ = wall.z1 + Math.sin(wall.angle) * op.at;
        // Add extra clearance (0.2m buffer on each side) for smoother door passage
        doors.push({
          x: doorX,
          z: doorZ,
          width: op.width + 0.4, // Extra clearance
          angle: wall.angle
        });
      }
    }
  });

  // Second pass: create wall segments excluding door openings with clearance
  data.walls.forEach((w: any) => {
    const wall = wallsById[w.id];
    const wallDoors = (data.openings || [])
      .filter((op: any) => op.host === w.id && op.type === 'door')
      .sort((a: any, b: any) => a.at - b.at);

    let currentPos = 0;
    const DOOR_CLEARANCE = 0.2; // Extra clearance on each side of door

    wallDoors.forEach((op: any) => {
      const opStart = op.at - (op.width / 2) - DOOR_CLEARANCE;
      const opEnd = op.at + (op.width / 2) + DOOR_CLEARANCE;

      // Add segment before door if there's space
      if (opStart > currentPos) {
        const segStartX = wall.x1 + Math.cos(wall.angle) * currentPos;
        const segStartZ = wall.z1 + Math.sin(wall.angle) * currentPos;
        const segEndX = wall.x1 + Math.cos(wall.angle) * opStart;
        const segEndZ = wall.z1 + Math.sin(wall.angle) * opStart;
        segments.push({
          x1: segStartX,
          z1: segStartZ,
          x2: segEndX,
          z2: segEndZ,
          thickness: wall.thickness
        });
      }

      currentPos = Math.max(currentPos, opEnd);
    });

    // Add remaining segment after last door
    if (currentPos < wall.length) {
      const segStartX = wall.x1 + Math.cos(wall.angle) * currentPos;
      const segStartZ = wall.z1 + Math.sin(wall.angle) * currentPos;
      const segEndX = wall.x1 + Math.cos(wall.angle) * wall.length;
      const segEndZ = wall.z1 + Math.sin(wall.angle) * wall.length;
      segments.push({
        x1: segStartX,
        z1: segStartZ,
        x2: segEndX,
        z2: segEndZ,
        thickness: wall.thickness
      });
    }

    // If no doors, add entire wall as one segment
    if (wallDoors.length === 0) {
      segments.push({
        x1: w.path[0][0],
        z1: w.path[0][1],
        x2: w.path[1][0],
        z2: w.path[1][1],
        thickness: w.thickness
      });
    }
  });

  return { segments, doors };
};

// Check if point is within door opening (with clearance)
// Uses a rectangular check along the door opening
const isInDoorOpening = (doors: DoorOpening[], x: number, z: number, radius: number): boolean => {
  for (const door of doors) {
    const dx = x - door.x;
    const dz = z - door.z;
    
    // Door's direction (along the wall)
    const wallDirX = Math.cos(door.angle);
    const wallDirZ = Math.sin(door.angle);
    
    // Perpendicular to wall (through the door)
    const perpDirX = Math.cos(door.angle + Math.PI / 2);
    const perpDirZ = Math.sin(door.angle + Math.PI / 2);
    
    // Project position relative to door center
    const distAlongWall = dx * wallDirX + dz * wallDirZ;
    const distThroughWall = dx * perpDirX + dz * perpDirZ;
    
    // Check if within door opening rectangle (with clearance)
    const halfWidth = door.width / 2;
    const clearance = radius + 0.1; // Extra buffer
    
    if (Math.abs(distAlongWall) < halfWidth && Math.abs(distThroughWall) < clearance) {
      return true;
    }
  }
  return false;
};

// Point-in-polygon test (ray casting algorithm)
const isPointInPolygon = (point: { x: number; z: number }, polygon: number[][]): boolean => {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const xi = polygon[i][0], zi = polygon[i][1];
    const xj = polygon[j][0], zj = polygon[j][1];
    
    const intersect = ((zi > point.z) !== (zj > point.z)) &&
      (point.x < (xj - xi) * (point.z - zi) / (zj - zi) + xi);
    if (intersect) inside = !inside;
  }
  return inside;
};

// Check if point is inside any room (house boundary)
const isInsideHouse = (rooms: any[], x: number, z: number): boolean => {
  for (const room of rooms) {
    if (room.polygon && isPointInPolygon({ x, z }, room.polygon)) {
      return true;
    }
  }
  return false;
};

// Check wall collision with improved accuracy
const checkWallCollision = (
  segments: WallSegment[],
  doors: DoorOpening[],
  x: number,
  z: number,
  radius: number,
  rooms?: any[] // Optional: check if inside house
): boolean => {
  // If rooms provided, check if we're inside the house first
  if (rooms && !isInsideHouse(rooms, x, z)) {
    return true; // Block movement outside house
  }

  // First check if we're in a door opening (allow passage)
  if (isInDoorOpening(doors, x, z, radius)) {
    return false;
  }

  // Then check wall collisions
  for (const seg of segments) {
    const A = { x: seg.x1, z: seg.z1 };
    const B = { x: seg.x2, z: seg.z2 };
    const P = { x, z };

    const AB = { x: B.x - A.x, z: B.z - A.z };
    const ab2 = AB.x * AB.x + AB.z * AB.z;
    
    // Skip zero-length segments
    if (ab2 < 0.0001) continue;
    
    const AP = { x: P.x - A.x, z: P.z - A.z };
    const ap_ab = AP.x * AB.x + AP.z * AB.z;
    let t = ap_ab / ab2;
    t = Math.max(0, Math.min(1, t));

    const closest = {
      x: A.x + t * AB.x,
      z: A.z + t * AB.z
    };

    const dx = P.x - closest.x;
    const dz = P.z - closest.z;
    const distance = Math.sqrt(dx * dx + dz * dz);

    // Use smaller collision radius for better feel (reduced from 0.3 to 0.25)
    const collisionRadius = radius + seg.thickness / 2;
    if (distance < collisionRadius) {
      return true;
    }
  }
  return false;
};

// Capsule collision configuration
const CAPSULE_RADIUS = 0.35;
const CAPSULE_HEIGHT = 1.7;
const PLAYER_EYE_HEIGHT = 1.6;
const GRAVITY = -20.0; // Gravity acceleration (m/s²)
const JUMP_VELOCITY = 6.0; // Initial jump velocity (m/s)
const MAX_COLLISION_ITERATIONS = 5; // Maximum iterations to resolve collision

// Capsule class for player collision
class PlayerCapsule {
  public start: THREE.Vector3;
  public end: THREE.Vector3;
  public radius: number;
  public velocity: THREE.Vector3;

  constructor(radius: number, height: number) {
    this.radius = radius;
    this.start = new THREE.Vector3();
    this.end = new THREE.Vector3();
    this.end.y = height;
    this.velocity = new THREE.Vector3();
  }

  public setPosition(x: number, y: number, z: number) {
    this.start.set(x, y, z);
    this.end.set(x, y + CAPSULE_HEIGHT, z);
  }

  public getCenter(): THREE.Vector3 {
    return new THREE.Vector3().addVectors(this.start, this.end).multiplyScalar(0.5);
  }

  public getPosition(): THREE.Vector3 {
    return this.start.clone();
  }
}

// Capsule-Box collision detection and response
const capsuleIntersectsBox = (
  capsule: PlayerCapsule,
  box: THREE.Box3
): { intersects: boolean; normal: THREE.Vector3; depth: number } => {
  // Simplified horizontal collision (2D cylinder at player height)
  // This is more practical for FPS movement
  const capsuleX = capsule.start.x;
  const capsuleZ = capsule.start.z;
  const capsuleY = PLAYER_EYE_HEIGHT; // Check at player height

  // Only check if player height intersects with box height
  if (capsuleY < box.min.y || capsuleY > box.max.y) {
    return { intersects: false, normal: new THREE.Vector3(), depth: 0 };
  }

  // Find closest point on box (2D, in XZ plane)
  const closestX = Math.max(box.min.x, Math.min(capsuleX, box.max.x));
  const closestZ = Math.max(box.min.z, Math.min(capsuleZ, box.max.z));

  // Distance from capsule center to closest point
  const dx = capsuleX - closestX;
  const dz = capsuleZ - closestZ;
  const distance = Math.sqrt(dx * dx + dz * dz);

  const intersects = distance < capsule.radius;

  if (intersects) {
    const normal = new THREE.Vector3(dx, 0, dz);
    if (normal.length() > 0.0001) {
      normal.normalize();
    } else {
      // If inside box, push in direction of least overlap
      const overlapX = Math.min(capsuleX - box.min.x, box.max.x - capsuleX);
      const overlapZ = Math.min(capsuleZ - box.min.z, box.max.z - capsuleZ);
      
      if (overlapX < overlapZ) {
        normal.set(capsuleX < (box.min.x + box.max.x) / 2 ? -1 : 1, 0, 0);
      } else {
        normal.set(0, 0, capsuleZ < (box.min.z + box.max.z) / 2 ? -1 : 1);
      }
    }
    const depth = capsule.radius - distance;
    return { intersects: true, normal, depth };
  }

  return { intersects: false, normal: new THREE.Vector3(), depth: 0 };
};

// Resolve capsule collision with meshes
const resolveCapsuleCollision = (
  capsule: PlayerCapsule,
  collisionMeshes: THREE.Mesh[]
): void => {
  if (!collisionMeshes || collisionMeshes.length === 0) return;
  
  const tempBox = new THREE.Box3();
  let totalPushOut = new THREE.Vector3();

  for (let iteration = 0; iteration < MAX_COLLISION_ITERATIONS; iteration++) {
    let hasCollision = false;
    let maxDepth = 0;
    let finalNormal = new THREE.Vector3();

    for (const mesh of collisionMeshes) {
      // Get world bounding box
      if (!mesh.geometry.boundingBox) {
        mesh.geometry.computeBoundingBox();
      }
      
      const boundingBox = mesh.geometry.boundingBox;
      if (!boundingBox) continue;
      
      tempBox.copy(boundingBox);
      mesh.updateMatrixWorld();
      tempBox.applyMatrix4(mesh.matrixWorld);

      // Check collision
      const collision = capsuleIntersectsBox(capsule, tempBox);

      if (collision.intersects && collision.depth > maxDepth) {
        hasCollision = true;
        maxDepth = collision.depth;
        finalNormal.copy(collision.normal);
      }
    }

    if (hasCollision && maxDepth > 0.001) {
      // Push capsule out along normal (only on XZ plane)
      const pushOut = finalNormal.clone();
      pushOut.y = 0; // Keep on horizontal plane
      pushOut.normalize();
      pushOut.multiplyScalar(maxDepth * 1.1); // Slightly more than depth to ensure separation
      
      capsule.start.add(pushOut);
      capsule.end.add(pushOut);
      totalPushOut.add(pushOut);

      // Remove velocity component going into the surface (sliding)
      const velocityDot = capsule.velocity.dot(finalNormal);
      if (velocityDot < 0) {
        const velocityRemoval = finalNormal.clone().multiplyScalar(velocityDot);
        capsule.velocity.sub(velocityRemoval);
      }
    } else {
      // No collision, we're done
      break;
    }
  }
};

const FloorplanViewer: React.FC<FloorplanViewerProps> = ({ floorplanData: dataString, isLoading, onRoomSelect }) => {
  const mountRef = useRef<HTMLDivElement>(null);
  const [controlMode, setControlMode] = useState<ControlMode>('orbit');
  const [showInstructions, setShowInstructions] = useState(false);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const vrButtonRef = useRef<HTMLElement | null>(null);
  const controlsRef = useRef<{
    orbit: OrbitControls | null;
    pointer: PointerLockControls | null;
  }>({ orbit: null, pointer: null });
  
  // Expose teleport function via ref
  const teleportRef = useRef<((x: number, z: number) => void) | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const collisionMeshesRef = useRef<THREE.Mesh[]>([]);
  const playerCapsuleRef = useRef<PlayerCapsule>(new PlayerCapsule(CAPSULE_RADIUS, CAPSULE_HEIGHT));

  const setupScene = useCallback(() => {
    if (!mountRef.current || !dataString) return { cleanup: () => {}, collisionData: null };
    
    const container = mountRef.current!;
    const data = JSON.parse(dataString);
    
    // Build collision data (walls and doors)
    const collisionData = buildCollisionData(data);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0xf5f5f5);

    const camera = new THREE.PerspectiveCamera(50, container.clientWidth / container.clientHeight, 0.1, 1000);
    cameraRef.current = camera;
    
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

    // Group for invisible collision meshes
    const collisionGroup = new THREE.Group();
    collisionGroup.visible = false; // Invisible collision meshes
    scene.add(collisionGroup);
    const collisionMeshes: THREE.Mesh[] = [];

    const matWall = new THREE.MeshLambertMaterial({ color: 0xf8f8f8, side: THREE.DoubleSide });
    const matFallback = new THREE.MeshLambertMaterial({ color: 0x9ca3af });
    const matCollision = new THREE.MeshBasicMaterial({ wireframe: true, visible: false });

    const createBox = (w: number, h: number, d: number, material: THREE.Material, x: number, y: number, z: number, rotY: number = 0) => {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), material);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      return mesh;
    };

    // Create collision box for walls (invisible)
    const createCollisionBox = (w: number, h: number, d: number, x: number, y: number, z: number, rotY: number = 0) => {
      const geometry = new THREE.BoxGeometry(w, h, d);
      const mesh = new THREE.Mesh(geometry, matCollision);
      mesh.position.set(x, y, z);
      mesh.rotation.y = rotY;
      collisionMeshes.push(mesh);
      collisionGroup.add(mesh);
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
            // Visual mesh
            group.add(createBox(segLen, w.height, w.thickness, matWall, mx, w.height / 2, mz, -ang));
            // Collision mesh (invisible, full height for capsule collision)
            createCollisionBox(segLen, w.height, w.thickness, mx, w.height / 2, mz, -ang);
          }

          if (op.type === 'window' && op.sill > 0) {
            const mx = w.path[0][0] + Math.cos(ang) * op.at;
            const mz = w.path[0][1] + Math.sin(ang) * op.at;
            group.add(createBox(op.width, op.sill, w.thickness, matWall, mx, op.sill / 2, mz, -ang));
            // Collision for window sill (only if sill is tall enough to block player)
            if (op.sill > PLAYER_EYE_HEIGHT - 0.5) {
              createCollisionBox(op.width, op.sill, w.thickness, mx, op.sill / 2, mz, -ang);
            }
          }

          const lintelY = (op.sill || 0) + op.height;
          const lintelHeight = w.height - lintelY;
          if (lintelHeight > 0.01) {
            const mx = w.path[0][0] + Math.cos(ang) * op.at;
            const mz = w.path[0][1] + Math.sin(ang) * op.at;
            const ly = lintelY + lintelHeight / 2;
            group.add(createBox(op.width, lintelHeight, w.thickness, matWall, mx, ly, mz, -ang));
            // Don't add collision for lintel (it's above player head)
          }
          currentX = opEnd;
        });

        if (currentX < len) {
          const segLen = len - currentX;
          const segMid = currentX + segLen / 2;
          const mx = w.path[0][0] + Math.cos(ang) * segMid;
          const mz = w.path[0][1] + Math.sin(ang) * segMid;
          // Visual mesh
          group.add(createBox(segLen, w.height, w.thickness, matWall, mx, w.height / 2, mz, -ang));
          // Collision mesh
          createCollisionBox(segLen, w.height, w.thickness, mx, w.height / 2, mz, -ang);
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

    // Store collision meshes in ref for access during movement
    collisionMeshesRef.current = collisionMeshes;
    
    // Debug: Log collision mesh count
    if (process.env.NODE_ENV === 'development') {
      console.log(`Created ${collisionMeshes.length} collision meshes for walls`);
    }

    return {
      renderer,
      scene,
      camera,
      collisionData,
      rooms: data.rooms || [],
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
    const { renderer, scene, camera, collisionData, rooms, cleanup } = setupScene();

    if (!renderer || !scene || !camera || !collisionData) return cleanup;

    let moveForward = false, moveBackward = false, moveLeft = false, moveRight = false;
    let verticalVelocity = 0; // Vertical velocity for jumping
    let isOnGround = true; // Track if player is on ground
    
    const onKeyDown = (e: KeyboardEvent) => {
      switch (e.code) {
        case 'KeyW': case 'ArrowUp': moveForward = true; break;
        case 'KeyA': case 'ArrowLeft': moveLeft = true; break;
        case 'KeyS': case 'ArrowDown': moveBackward = true; break;
        case 'KeyD': case 'ArrowRight': moveRight = true; break;
        case 'Space':
          e.preventDefault();
          // Only jump if on ground
          if (isOnGround) {
            verticalVelocity = JUMP_VELOCITY;
            isOnGround = false;
          }
          break;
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
    const playerCapsule = playerCapsuleRef.current;
    const collisionMeshes = collisionMeshesRef.current;

    const animate = () => {
      const time = performance.now();
      const delta = (time - prevTime) / 1000;

      const { orbit, pointer } = controlsRef.current;
      if (pointer?.isLocked) {
        // Apply damping
        velocity.x -= velocity.x * 10.0 * delta;
        velocity.z -= velocity.z * 10.0 * delta;
        
        // Get input direction in camera space
        // Forward/backward affects Z, left/right affects X
        direction.z = Number(moveForward) - Number(moveBackward);
        direction.x = Number(moveRight) - Number(moveLeft);
        direction.normalize();

        // Apply input to velocity in camera-relative coordinates
        if (moveForward || moveBackward) velocity.z -= direction.z * 40.0 * delta;
        if (moveLeft || moveRight) velocity.x -= direction.x * 40.0 * delta;

        // Get current player position
        const playerObject = pointer.getObject();
        const currentPos = playerObject.position.clone();

        // === VERTICAL MOVEMENT (Jumping & Gravity) ===
        // Apply gravity to vertical velocity
        verticalVelocity += GRAVITY * delta;
        
        // Calculate vertical movement
        const verticalMove = verticalVelocity * delta;
        const newY = currentPos.y + verticalMove;
        
        // Ground collision (simple floor at y=PLAYER_EYE_HEIGHT)
        const groundY = PLAYER_EYE_HEIGHT;
        if (newY <= groundY) {
          playerObject.position.y = groundY;
          verticalVelocity = 0;
          isOnGround = true;
        } else {
          playerObject.position.y = newY;
          isOnGround = false;
        }

        // === HORIZONTAL MOVEMENT (WASD with collision) ===
        const moveX = -velocity.x * delta;
        const moveZ = -velocity.z * delta;

        // Calculate desired position in world coordinates
        const desiredPos = currentPos.clone();
        
        // Get camera direction vectors in world space
        const cameraDirection = new THREE.Vector3();
        camera.getWorldDirection(cameraDirection);
        cameraDirection.y = 0;
        cameraDirection.normalize();
        
        const cameraRight = new THREE.Vector3();
        cameraRight.crossVectors(cameraDirection, new THREE.Vector3(0, 1, 0));
        cameraRight.normalize();
        
        // Apply movement in camera-relative coordinates
        desiredPos.add(cameraRight.clone().multiplyScalar(moveX));
        desiredPos.add(cameraDirection.clone().multiplyScalar(moveZ));
        
        // Update capsule to desired position
        playerCapsule.setPosition(desiredPos.x, 0, desiredPos.z);
        playerCapsule.velocity.copy(velocity);

        // Resolve collisions with walls (only if collision meshes exist)
        if (collisionMeshes && collisionMeshes.length > 0) {
          resolveCapsuleCollision(playerCapsule, collisionMeshes);
        }
        
        // Get final position after collision resolution
        const finalPos = playerCapsule.getPosition();
        
        // Calculate actual movement that happened
        const actualMoveX = finalPos.x - currentPos.x;
        const actualMoveZ = finalPos.z - currentPos.z;
        
        // Convert back to camera-relative coordinates for PointerLockControls
        const camRelativeX = cameraRight.dot(new THREE.Vector3(actualMoveX, 0, actualMoveZ));
        const camRelativeZ = cameraDirection.dot(new THREE.Vector3(actualMoveX, 0, actualMoveZ));
        
        // Move using PointerLockControls methods (maintains camera state)
        pointer.moveRight(camRelativeX);
        pointer.moveForward(camRelativeZ);
        
        // Update velocity from collision response
        velocity.copy(playerCapsule.velocity);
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

      // Find the largest room to start in
      let largestRoom: any = null;
      let largestArea = 0;
      
      if (data.rooms && data.rooms.length > 0) {
        data.rooms.forEach((room: any) => {
          // Calculate room area using shoelace formula
          const polygon = room.polygon;
          if (!polygon || polygon.length === 0) return;
          
          let area = 0;
          for (let i = 0; i < polygon.length; i++) {
            const p1 = polygon[i];
            const p2 = polygon[(i + 1) % polygon.length];
            area += (p1[0] * p2[1] - p2[0] * p1[1]);
          }
          area = Math.abs(area) / 2;
          
          if (area > largestArea) {
            largestArea = area;
            largestRoom = room;
          }
        });
      }

      if (largestRoom && largestRoom.polygon) {
        // Calculate the center of the largest room
        const roomPolygon = largestRoom.polygon;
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

      // Set starting position - no collision validation
      pointer.getObject().position.set(startX, 1.6, startZ);
      setShowInstructions(true);
      
      // Set up teleport function
      teleportRef.current = (x: number, z: number) => {
        pointer.getObject().position.set(x, 1.6, z);
      };
    } else {
      pointer.unlock();
      orbit.enabled = true;
    }
  }, [controlMode, dataString]);
  
  // Handle room selection teleportation
  React.useEffect(() => {
    const handler = (roomId: string, x: number, z: number) => {
      console.log('Teleport handler called:', roomId, x, z);
      const pointer = controlsRef.current.pointer;
      const orbit = controlsRef.current.orbit;
      const camera = cameraRef.current;
      
      if (pointer) {
        // In walk mode - move the player object
        console.log('Moving player in walk mode');
        pointer.getObject().position.set(x, 1.6, z);
      } else if (orbit && camera) {
        // In orbit mode - move camera and update target
        console.log('Moving camera in orbit mode');
        camera.position.set(x, 3, z + 2);
        orbit.target.set(x, 0, z);
        orbit.update();
      } else if (teleportRef.current) {
        // Fallback to teleport ref
        console.log('Using teleport ref');
        teleportRef.current(x, z);
      } else {
        console.warn('No controls available for teleportation');
      }
    };
    
    // Store handler for room navigation to call
    (window as any).__teleportToRoom = handler;
    
    return () => {
      if ((window as any).__teleportToRoom) {
        delete (window as any).__teleportToRoom;
      }
    };
  }, []);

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
