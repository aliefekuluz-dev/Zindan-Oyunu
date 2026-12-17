const isTouchDevice = ('ontouchstart' in window) || (navigator.maxTouchPoints > 0);
if (!isTouchDevice) {
    document.body.classList.add('is-pc');
}

if (typeof THREE === 'undefined') {
    document.getElementById('msg').innerText = "Hata: Kütüphaneler yüklenemedi!";
}

const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0x000000, 0.15);
const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 300);
camera.position.set(0, 1.7, 12);
camera.rotation.order = 'YXZ';
scene.add(camera);

let velocityY = 0, gravity = 0.003, jumpForce = 0.08, canJump = false;
let isThirdPerson = false, isGameWon = false;
let moveX = 0, moveZ = 0;
const playerPos = new THREE.Vector3(0, 1.7, 12);
const keys = {};

function createCapsule(radius, length, material) {
    const group = new THREE.Group();
    const cylGeo = new THREE.CylinderGeometry(radius, radius, length, 14);
    const cylMesh = new THREE.Mesh(cylGeo, material);
    group.add(cylMesh);

    const capGeo = new THREE.SphereGeometry(radius, 14, 10);
    const topCap = new THREE.Mesh(capGeo, material);
    topCap.position.y = length / 2;
    group.add(topCap);

    const bottomCap = new THREE.Mesh(capGeo, material);
    bottomCap.position.y = -length / 2;
    group.add(bottomCap);

    return group;
}

const capsuleMat = new THREE.MeshStandardMaterial({ color: 0x8e959e, roughness: 0.55, metalness: 0.1 });
const playerCapsule = createCapsule(0.45, 0.96, capsuleMat);
playerCapsule.position.set(playerPos.x, playerPos.y - 0.76, playerPos.z);
playerCapsule.visible = false;
scene.add(playerCapsule);

const torchHand = new THREE.Object3D();
torchHand.position.set(0.42, 0.08, -0.28);
playerCapsule.add(torchHand);

const fpsTorchMount = new THREE.Object3D();
fpsTorchMount.position.set(0.35, -0.32, -0.65);
camera.add(fpsTorchMount);

let torchMesh = null;
let baseTorchTemplate = null;
const torchLight = new THREE.PointLight(0xffaa00, 1.4, 14);
torchLight.position.set(0, 0.35, 0);

function attachTorchToMode() {
    if (!torchMesh) return;
    if (isThirdPerson) {
        torchMesh.scale.set(0.28, 0.28, 0.28);
        torchHand.add(torchMesh);
    } else {
        torchMesh.scale.set(0.2, 0.2, 0.2);
        fpsTorchMount.add(torchMesh);
    }
}

const camBtn = document.getElementById('cam-btn');
function toggleCameraMode() {
    if (isGameWon) return;
    isThirdPerson = !isThirdPerson;
    playerCapsule.visible = isThirdPerson;
    camBtn.innerText = isThirdPerson ? "1. Şahıs" : "3. Şahıs";
    attachTorchToMode();
}
camBtn.addEventListener('click', toggleCameraMode);

const restartBtn = document.getElementById('restart-btn');
if (restartBtn) {
    restartBtn.addEventListener('click', () => location.reload());
}

const listener = new THREE.AudioListener();
camera.add(listener);

const footstepSound = new THREE.Audio(listener);
playerCapsule.add(footstepSound);
new THREE.AudioLoader().load('content/audio/footstep.ogg', (buffer) => {
    footstepSound.setBuffer(buffer);
    footstepSound.setLoop(true);
    footstepSound.setVolume(0.3);
});

const windSound = new THREE.Audio(listener);
new THREE.AudioLoader().load('content/audio/wind.mp3', (buffer) => {
    windSound.setBuffer(buffer);
    windSound.setLoop(true);
    windSound.setVolume(0.0235);
    if (!isGameWon && listener.context.state === 'running' && !windSound.isPlaying) {
        windSound.play();
    }
});

function unlockAudio() {
    if (listener.context.state !== 'running') {
        listener.context.resume().then(() => {
            if (!isGameWon && windSound.buffer && !windSound.isPlaying) windSound.play();
        });
    } else if (windSound.buffer && !windSound.isPlaying && !isGameWon) {
        windSound.play();
    }
}

const loader = new THREE.GLTFLoader();
const texLoader = new THREE.TextureLoader();
let keyMesh, keyLight, doorMesh, hasKey = false;
const collisionObjects = [];

const wallTex = texLoader.load('content/textures/wall.png');
wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping;
const groundTex = texLoader.load('content/textures/ground.png');
groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping;
groundTex.repeat.set(25, 25);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshStandardMaterial({ map: groundTex, color: 0x555555 }));
ground.rotation.x = -Math.PI / 2;
scene.add(ground);

const roof = new THREE.Mesh(new THREE.PlaneGeometry(100, 100), new THREE.MeshStandardMaterial({ color: 0x050505 }));
roof.rotation.x = Math.PI / 2;
roof.position.y = 6;
scene.add(roof);

const map = [
    [1,1,1,1,1,1,1,1,1,1,1],
    [1,0,0,0,1,0,0,0,0,0,1],
    [1,0,1,0,1,0,1,1,1,0,1],
    [1,0,1,0,0,0,0,0,1,0,1],
    [1,0,1,1,1,1,1,0,1,0,1],
    [1,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1,1]
];

const wallGroup = new THREE.Group();
const wallBaseGeo = new THREE.BoxGeometry(4, 6, 4);
const wallMat = new THREE.MeshStandardMaterial({ map: wallTex, color: 0x666666 });

map.forEach((row, z) => {
    row.forEach((cell, x) => {
        if (cell === 1) {
            const mesh = new THREE.Mesh(wallBaseGeo, wallMat);
            mesh.position.set(x * 4 - 20, 3, z * 4 - 10);
            wallGroup.add(mesh);
            collisionObjects.push(mesh);
        }
    });
});
scene.add(wallGroup);

doorMesh = new THREE.Mesh(new THREE.BoxGeometry(4, 6, 0.5), new THREE.MeshStandardMaterial({ map: texLoader.load('content/textures/door.png') }));
doorMesh.position.set(-16, 3, -8);
scene.add(doorMesh);
collisionObjects.push(doorMesh);

const dustCount = 140;
const dustPositions = new Float32Array(dustCount * 3);
const dustSpeeds = new Float32Array(dustCount * 3);
const dustPhases = new Float32Array(dustCount);

for (let i = 0; i < dustCount; i++) {
    const i3 = i * 3;
    dustPositions[i3] = (Math.random() - 0.5) * 44;
    dustPositions[i3 + 1] = 0.2 + Math.random() * 5.5;
    dustPositions[i3 + 2] = (Math.random() - 0.5) * 32;

    dustSpeeds[i3] = (Math.random() - 0.5) * 0.004;
    dustSpeeds[i3 + 1] = (Math.random() - 0.5) * 0.0025;
    dustSpeeds[i3 + 2] = (Math.random() - 0.5) * 0.004;
    dustPhases[i] = Math.random() * Math.PI * 2;
}

const dustCanvas = document.createElement('canvas');
dustCanvas.width = 16;
dustCanvas.height = 16;
const dustCtx = dustCanvas.getContext('2d');
const grad = dustCtx.createRadialGradient(8, 8, 0, 8, 8, 8);
grad.addColorStop(0, 'rgba(255, 240, 200, 1)');
grad.addColorStop(0.5, 'rgba(255, 230, 180, 0.45)');
grad.addColorStop(1, 'rgba(255, 230, 180, 0)');
dustCtx.fillStyle = grad;
dustCtx.fillRect(0, 0, 16, 16);
const dustTex = new THREE.CanvasTexture(dustCanvas);

const dustGeo = new THREE.BufferGeometry();
dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPositions, 3));

const dustMat = new THREE.PointsMaterial({
    map: dustTex,
    size: 0.14,
    transparent: true,
    opacity: 0.5,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: true
});

const dustPoints = new THREE.Points(dustGeo, dustMat);
scene.add(dustPoints);

const ambientLight = new THREE.AmbientLight(0x262626);
scene.add(ambientLight);

loader.load('content/meshes/torch.glb', (gltf) => {
    baseTorchTemplate = gltf.scene.clone();
    torchMesh = gltf.scene;
    torchMesh.position.set(0, 0, 0);
    torchMesh.add(torchLight);
    attachTorchToMode();

    if (typeof remotePlayers !== 'undefined') {
        Object.values(remotePlayers).forEach(rp => {
            if (!rp.hasTorch) {
                const rTorch = baseTorchTemplate.clone();
                rTorch.scale.set(0.28, 0.28, 0.28);
                rp.hand.add(rTorch);
                rp.hasTorch = true;
            }
        });
    }
});

keyLight = new THREE.PointLight(0xffcc00, 0.8, 8);
loader.load('content/meshes/key.glb', (gltf) => {
    keyMesh = gltf.scene;
    keyMesh.scale.set(0.003, 0.003, 0.003);
    keyMesh.position.set(16, 0.8, 10);
    if (!hasKey) {
        scene.add(keyMesh);
        keyLight.position.set(16, 0.8, 10);
        scene.add(keyLight);
    }
});

function collectKey(byRemote = false) {
    if (hasKey) return;
    hasKey = true;
    if (keyMesh) scene.remove(keyMesh);
    if (keyLight) scene.remove(keyLight);
    document.getElementById('msg').innerText = "Anahtar Alındı!";
    if (byRemote) {
        if (typeof addChatMessage === 'function') {
            addChatMessage("", "Takım arkadaşın anahtarı aldı!", true);
        }
    } else if (typeof broadcast === 'function') {
        broadcast({ type: 'key_collected' });
    }
}

function triggerWinScreen(notifyOthers = true) {
    if (isGameWon) return;
    isGameWon = true;
    if (document.pointerLockElement) document.exitPointerLock();
    moveX = 0;
    moveZ = 0;
    if (typeof resetTouchControls === 'function') resetTouchControls();
    if (windSound.isPlaying) windSound.stop();
    if (footstepSound.isPlaying) footstepSound.stop();
    if (notifyOthers && typeof broadcast === 'function') broadcast({ type: 'win' });
    document.getElementById('win-screen').style.display = 'flex';
    renderer.render(scene, camera);
}

const ray = new THREE.Raycaster();
function checkCol(dir) {
    ray.set(playerPos, dir);
    const hit = ray.intersectObjects(collisionObjects);
    return hit.length > 0 && hit[0].distance < 1.2;
}

let lastNetSend = 0;
let lastSentX = null, lastSentY = null, lastSentZ = null, lastSentRot = null;

function animate() {
    if (isGameWon) return;
    requestAnimationFrame(animate);
    const now = Date.now();
    const time = now * 0.002;

    torchLight.intensity = 1.3 + Math.sin(time * 5) * 0.15;

    const posAttr = dustGeo.attributes.position;
    const arr = posAttr.array;
    for (let i = 0; i < dustCount; i++) {
        const i3 = i * 3;
        arr[i3] += dustSpeeds[i3] + Math.sin(time * 0.7 + dustPhases[i]) * 0.0012;
        arr[i3 + 1] += dustSpeeds[i3 + 1] + Math.cos(time * 0.9 + dustPhases[i]) * 0.001;
        arr[i3 + 2] += dustSpeeds[i3 + 2];

        if (arr[i3] > 22) arr[i3] = -22;
        else if (arr[i3] < -22) arr[i3] = 22;

        if (arr[i3 + 1] > 5.8) arr[i3 + 1] = 0.2;
        else if (arr[i3 + 1] < 0.2) arr[i3 + 1] = 5.8;

        if (arr[i3 + 2] > 16) arr[i3 + 2] = -16;
        else if (arr[i3 + 2] < -16) arr[i3 + 2] = 16;
    }
    posAttr.needsUpdate = true;

    let inputX = moveX;
    let inputZ = moveZ;
    const typingInChat = document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA');
    if (!typingInChat) {
        if (keys['KeyW'] || keys['ArrowUp']) inputZ = -1;
        if (keys['KeyS'] || keys['ArrowDown']) inputZ = 1;
        if (keys['KeyA']) inputX = -1;
        if (keys['KeyD']) inputX = 1;
        if (keys['ArrowLeft']) camera.rotation.y += 0.035;
        if (keys['ArrowRight']) camera.rotation.y -= 0.035;
    }

    const speed = (!typingInChat && (keys['ShiftLeft'] || keys['ShiftRight'])) ? 0.095 : 0.06;
    const fwd = new THREE.Vector3();
    camera.getWorldDirection(fwd);
    fwd.y = 0;
    fwd.normalize();
    const side = new THREE.Vector3().crossVectors(camera.up, fwd).normalize().negate();
    const moveVec = fwd.multiplyScalar(-inputZ * speed).add(side.multiplyScalar(inputX * speed));

    if (moveVec.length() > 0.01) {
        if (!checkCol(moveVec.clone().normalize())) {
            playerPos.add(moveVec);
            if (canJump && !footstepSound.isPlaying && footstepSound.buffer) footstepSound.play();
        }
    } else if (footstepSound.isPlaying) {
        footstepSound.pause();
    }

    velocityY -= gravity;
    playerPos.y += velocityY;
    if (playerPos.y <= 1.7) {
        velocityY = 0;
        playerPos.y = 1.7;
        canJump = true;
    }

    playerCapsule.position.set(playerPos.x, playerPos.y - 0.76, playerPos.z);
    playerCapsule.rotation.y = camera.rotation.y;

    if (isThirdPerson) {
        const backDir = new THREE.Vector3(0, 0, 1).applyAxisAngle(new THREE.Vector3(0, 1, 0), camera.rotation.y);
        camera.position.copy(playerPos).addScaledVector(backDir, 2.5);
        camera.position.y += 0.75;
    } else {
        camera.position.copy(playerPos);
    }

    if (typeof remotePlayers !== 'undefined') {
        Object.values(remotePlayers).forEach(rp => {
            rp.mesh.position.lerp(rp.targetPos, 0.25);
            rp.mesh.rotation.y += (rp.targetRotY - rp.mesh.rotation.y) * 0.25;
        });
    }

    if (typeof getActiveConnections === 'function' && typeof broadcast === 'function') {
        const activeConns = getActiveConnections();
        const sx = Number(playerPos.x.toFixed(2));
        const sy = Number((playerPos.y - 0.76).toFixed(2));
        const sz = Number(playerPos.z.toFixed(2));
        const srot = Number(camera.rotation.y.toFixed(2));
        const changed = (sx !== lastSentX || sy !== lastSentY || sz !== lastSentZ || srot !== lastSentRot);

        if (activeConns.length > 0 && ((changed && now - lastNetSend > 85) || now - lastNetSend > 400)) {
            lastNetSend = now;
            lastSentX = sx;
            lastSentY = sy;
            lastSentZ = sz;
            lastSentRot = srot;
            broadcast({ type: 'move', x: sx, y: sy, z: sz, rotY: srot });
        }
    }

    if (keyMesh && !hasKey) {
        keyMesh.rotation.y += 0.04;
        keyMesh.position.y = 0.7 + Math.sin(time) * 0.25;
        keyLight.position.y = keyMesh.position.y;
        if (playerPos.distanceTo(keyMesh.position) < 2) {
            collectKey(false);
        }
    }
    if (playerPos.distanceTo(doorMesh.position) < 2.5 && hasKey) {
        triggerWinScreen(true);
        return;
    }

    renderer.render(scene, camera);
}
animate();

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});
