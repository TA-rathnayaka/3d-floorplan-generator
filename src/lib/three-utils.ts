import * as THREE from 'three';

function createPlant(width: number, height: number): THREE.Group {
    const group = new THREE.Group();
    const potGeo = new THREE.CylinderGeometry(width * 0.4, width * 0.5, height * 0.25, 8);
    const potMat = new THREE.MeshLambertMaterial({ color: 0x8B4513 });
    const pot = new THREE.Mesh(potGeo, potMat);
    pot.position.y = height * 0.125;
    pot.castShadow = true;
    pot.receiveShadow = true;
    group.add(pot);

    const soilGeo = new THREE.CircleGeometry(width * 0.38, 8);
    const soilMat = new THREE.MeshLambertMaterial({ color: 0x3d2817 });
    const soil = new THREE.Mesh(soilGeo, soilMat);
    soil.rotation.x = -Math.PI / 2;
    soil.position.y = height * 0.25;
    group.add(soil);

    const leafMat = new THREE.MeshLambertMaterial({ color: 0x228B22 });
    for (let i = 0; i < 5; i++) {
        const leafSize = width * (0.3 + Math.random() * 0.3);
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(leafSize, 8, 8), leafMat);
        const angle = (i / 5) * Math.PI * 2;
        leaf.position.x = Math.cos(angle) * width * 0.3;
        leaf.position.z = Math.sin(angle) * width * 0.3;
        leaf.position.y = height * 0.5 + Math.random() * height * 0.4;
        leaf.castShadow = true;
        group.add(leaf);
    }
    return group;
}

function createVase(width: number, height: number): THREE.Group {
    const group = new THREE.Group();
    const vaseGeo = new THREE.CylinderGeometry(width * 0.3, width * 0.4, height, 8);
    const vaseMat = new THREE.MeshStandardMaterial({ color: 0xE8E8E8, metalness: 0.2, roughness: 0.5 });
    const vase = new THREE.Mesh(vaseGeo, vaseMat);
    vase.position.y = height / 2;
    vase.castShadow = true;
    vase.receiveShadow = true;
    group.add(vase);
    return group;
}

function createLamp(width: number, height: number): THREE.Group {
    const group = new THREE.Group();
    const baseGeo = new THREE.CylinderGeometry(width * 0.4, width * 0.5, height * 0.15, 8);
    const baseMat = new THREE.MeshStandardMaterial({ color: 0x4A4A4A, metalness: 0.6 });
    const base = new THREE.Mesh(baseGeo, baseMat);
    base.position.y = height * 0.075;
    base.castShadow = true;
    group.add(base);

    const poleGeo = new THREE.CylinderGeometry(width * 0.05, width * 0.05, height * 0.7, 8);
    const pole = new THREE.Mesh(poleGeo, baseMat);
    pole.position.y = height * 0.5;
    pole.castShadow = true;
    group.add(pole);

    const shadeGeo = new THREE.CylinderGeometry(width * 0.7, width * 0.5, height * 0.3, 8);
    const shadeMat = new THREE.MeshStandardMaterial({ color: 0xFFFACD, emissive: 0xFFFF99, emissiveIntensity: 0.3 });
    const shade = new THREE.Mesh(shadeGeo, shadeMat);
    shade.position.y = height * 0.85;
    shade.castShadow = true;
    group.add(shade);
    return group;
}

function createShelf(width: number, depth: number, height: number): THREE.Group {
    const group = new THREE.Group();
    const shelfMat = new THREE.MeshLambertMaterial({ color: 0x8B7355 });
    const numShelves = Math.max(2, Math.floor(height / 0.4) + 1);
    for (let i = 0; i < numShelves; i++) {
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(depth, 0.05, width), shelfMat);
        shelf.position.y = (i / (numShelves - 1)) * height * 0.9 + 0.1;
        shelf.castShadow = true;
        shelf.receiveShadow = true;
        group.add(shelf);
    }
    return group;
}

function createArtwork(width: number, depth: number, height: number): THREE.Group {
    const group = new THREE.Group();
    const frameGeo = new THREE.BoxGeometry(depth, height, width);
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x2C2C2C });
    const frame = new THREE.Mesh(frameGeo, frameMat);
    frame.castShadow = true;
    group.add(frame);

    const canvasGeo = new THREE.BoxGeometry(depth * 0.5, height * 0.9, width * 0.9);
    const canvasMat = new THREE.MeshStandardMaterial({ color: Math.random() > 0.5 ? 0x4A90E2 : 0xE2A14A });
    const canvas = new THREE.Mesh(canvasGeo, canvasMat);
    canvas.position.x = depth * 0.25;
    group.add(canvas);
    return group;
}

function createRug(width: number, depth: number): THREE.Mesh {
    const rugGeo = new THREE.BoxGeometry(depth, 0.02, width);
    const rugMat = new THREE.MeshStandardMaterial({ color: 0xC19A6B, roughness: 0.9 });
    const rug = new THREE.Mesh(rugGeo, rugMat);
    rug.position.y = 0.01;
    rug.receiveShadow = true;
    return rug;
}

export function createProceduralObject(category: string, dimX: number, dimZ: number, dimY: number): THREE.Object3D | null {
    switch (category) {
        case 'plant':
            return createPlant(dimX, dimY);
        case 'vase':
            return createVase(dimX, dimY);
        case 'lamp':
            return createLamp(dimX, dimY);
        case 'shelf':
            return createShelf(dimZ, dimX, dimY);
        case 'artwork':
            return createArtwork(dimZ, dimX, dimY);
        case 'rug':
            return createRug(dimZ, dimX);
        default:
            return null;
    }
}
