const rightHud = document.getElementById('right-hud');
const chatBox = document.getElementById('chat-box');
const chatTitle = document.getElementById('chat-title');
const onlineBadge = document.getElementById('online-badge');
const chatMessages = document.getElementById('chat-messages');
const chatForm = document.getElementById('chat-form');
const chatInput = document.getElementById('chat-input');
const chatToggle = document.getElementById('chat-toggle');
const nameEditBtn = document.getElementById('name-edit-btn');
const nameBar = document.getElementById('name-bar');
const nameInput = document.getElementById('name-input');
const nameSave = document.getElementById('name-save');

let playerName = "Oyuncu#" + Math.floor(100 + Math.random() * 900);
let customNameSet = false;
let unreadCount = 0;

['touchstart', 'touchmove', 'touchend', 'mousedown', 'click'].forEach(evt => {
    rightHud.addEventListener(evt, (e) => e.stopPropagation());
});

nameEditBtn.addEventListener('click', () => {
    const isOpen = nameBar.style.display === 'flex';
    nameBar.style.display = isOpen ? 'none' : 'flex';
    if (!isOpen) {
        nameInput.value = customNameSet ? playerName : "";
        nameInput.focus();
    }
});

chatInput.addEventListener('focus', () => {
    clearUnread();
    if (document.pointerLockElement) document.exitPointerLock();
    if (!customNameSet) nameBar.style.display = 'flex';
});

function applyCustomName() {
    const val = nameInput.value.trim();
    if (val && val !== playerName) {
        const oldName = playerName;
        playerName = val;
        customNameSet = true;
        addChatMessage("", "Adın '" + playerName + "' oldu.", true);
        broadcast({ type: 'sys', text: oldName + " adını '" + playerName + "' yaptı." });
    }
    nameBar.style.display = 'none';
}

nameSave.addEventListener('click', applyCustomName);
nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
        e.preventDefault();
        applyCustomName();
        chatInput.focus();
    }
});

function clearUnread() {
    unreadCount = 0;
    chatBox.classList.remove('unread');
    chatTitle.innerText = "Chat";
}

chatToggle.addEventListener('click', () => {
    chatBox.classList.toggle('minimized');
    const minimized = chatBox.classList.contains('minimized');
    chatToggle.innerText = minimized ? "+" : "_";
    if (!minimized) clearUnread();
});

function addChatMessage(sender, text, isSystem = false, isSelf = false) {
    const line = document.createElement('div');
    line.className = 'chat-line' + (isSystem ? ' chat-sys' : '');
    if (isSystem) {
        line.textContent = text;
    } else {
        const nameSpan = document.createElement('span');
        nameSpan.className = isSelf ? 'chat-self' : 'chat-name';
        nameSpan.textContent = sender + ": ";
        line.appendChild(nameSpan);
        line.appendChild(document.createTextNode(text));
    }
    chatMessages.appendChild(line);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    while (chatMessages.children.length > 40) {
        chatMessages.removeChild(chatMessages.firstChild);
    }

    if (!isSelf && !isSystem && chatBox.classList.contains('minimized')) {
        unreadCount++;
        chatBox.classList.add('unread');
        chatTitle.innerText = " (" + unreadCount + ")";
    }
}

const LOBBY_PREFIX = "aliefekuluz-zindan-slot-";
const MAX_SLOTS = 6;
const remotePlayers = {};
const connections = {};
const remoteColors = [0x9aa3ad, 0x60a5fa, 0xf59e0b, 0xc084fc, 0xf87171];
let colorIdx = 0;
let peer = null;
let myPeerId = "";

function getActiveConnections() {
    return Object.values(connections).filter(c => c && c.open);
}

function updateOnlineCount() {
    const total = getActiveConnections().length + 1;
    onlineBadge.innerText = "● " + total;
}

function createRemotePlayerMesh(peerId) {
    if (remotePlayers[peerId]) return remotePlayers[peerId];

    const color = remoteColors[colorIdx % remoteColors.length];
    colorIdx++;
    const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.55, metalness: 0.12 });
    const capsule = createCapsule(0.45, 0.96, mat);
    capsule.position.set(playerPos.x, playerPos.y - 0.76, playerPos.z);

    const hand = new THREE.Object3D();
    hand.position.set(0.42, 0.08, -0.28);
    capsule.add(hand);

    let hasTorch = false;
    if (typeof baseTorchTemplate !== 'undefined' && baseTorchTemplate) {
        const rTorch = baseTorchTemplate.clone();
        rTorch.scale.set(0.28, 0.28, 0.28);
        hand.add(rTorch);
        hasTorch = true;
    }

    scene.add(capsule);
    remotePlayers[peerId] = {
        mesh: capsule,
        hand,
        targetPos: new THREE.Vector3(playerPos.x, playerPos.y - 0.76, playerPos.z),
        targetRotY: 0,
        hasTorch
    };
    return remotePlayers[peerId];
}

function removeRemotePlayer(peerId) {
    if (remotePlayers[peerId]) {
        scene.remove(remotePlayers[peerId].mesh);
        delete remotePlayers[peerId];
    }
    if (connections[peerId]) {
        delete connections[peerId];
    }
    updateOnlineCount();
}

function broadcast(data) {
    getActiveConnections().forEach(conn => {
        try {
            conn.send(data);
        } catch (_) {}
    });
}

function attachConnHandlers(conn) {
    const pid = conn.peer;
    if (!pid || pid === myPeerId) return;

    const existing = connections[pid];
    if (existing && existing !== conn) {
        if (existing.open) return;
        try { existing.close(); } catch (_) {}
    }
    connections[pid] = conn;

    const onReady = () => {
        createRemotePlayerMesh(pid);
        updateOnlineCount();
        try {
            conn.send({
                type: 'state',
                name: playerName,
                x: Number(playerPos.x.toFixed(2)),
                y: Number((playerPos.y - 0.76).toFixed(2)),
                z: Number(playerPos.z.toFixed(2)),
                rotY: Number(camera.rotation.y.toFixed(2)),
                hasKey: hasKey
            });
        } catch (_) {}
    };

    if (conn.open) {
        onReady();
    } else {
        conn.once('open', onReady);
    }

    conn.on('data', (data) => {
        if (!data || typeof data !== 'object') return;
        const rp = createRemotePlayerMesh(pid);

        if (data.type === 'move') {
            rp.targetPos.set(data.x, data.y, data.z);
            rp.targetRotY = data.rotY;
        } else if (data.type === 'state') {
            rp.mesh.position.set(data.x, data.y, data.z);
            rp.targetPos.set(data.x, data.y, data.z);
            rp.targetRotY = data.rotY;
            if (data.hasKey && !hasKey) collectKey(true);
        } else if (data.type === 'chat' && data.text) {
            addChatMessage(data.sender || "Oyuncu", data.text, false, false);
        } else if (data.type === 'sys' && data.text) {
            addChatMessage("", data.text, true);
        } else if (data.type === 'key_collected') {
            collectKey(true);
        } else if (data.type === 'win') {
            triggerWinScreen(false);
        }
    });

    conn.on('close', () => {
        if (connections[pid] === conn) {
            addChatMessage("", "Bir oyuncu ayrıldı.", true);
            removeRemotePlayer(pid);
        }
    });

    conn.on('error', () => {
        if (connections[pid] === conn) {
            removeRemotePlayer(pid);
        }
    });
}

function scanAndConnectSlots() {
    if (!peer || !myPeerId) return;
    for (let i = 0; i < MAX_SLOTS; i++) {
        const targetId = LOBBY_PREFIX + i;
        if (targetId === myPeerId) continue;
        const existing = connections[targetId];
        if (!existing || (!existing.open && existing.peerConnection && existing.peerConnection.connectionState === 'failed')) {
            try {
                const conn = peer.connect(targetId, { reliable: true, serialization: 'json' });
                if (conn) attachConnHandlers(conn);
            } catch (_) {}
        }
    }
}

function claimLobbySlot(slot) {
    if (typeof Peer === 'undefined') {
        addChatMessage("", "Bağlantı modülü yüklenemedi.", true);
        return;
    }
    const idToUse = slot < MAX_SLOTS ? (LOBBY_PREFIX + slot) : undefined;
    peer = idToUse ? new Peer(idToUse) : new Peer();

    peer.on('open', (id) => {
        myPeerId = id;
        addChatMessage("", "Birşeyler Yaz..", true);
        updateOnlineCount();
        scanAndConnectSlots();
        setInterval(scanAndConnectSlots, 4000);
    });

    peer.on('connection', (conn) => {
        attachConnHandlers(conn);
        addChatMessage("", "Oyuncu Katıldı.", true);
    });

    peer.on('error', (err) => {
        if (err.type === 'unavailable-id' && slot < MAX_SLOTS) {
            try { peer.destroy(); } catch (_) {}
            claimLobbySlot(slot + 1);
        }
    });
}

requestAnimationFrame(() => claimLobbySlot(0));

chatForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!customNameSet && nameInput.value.trim()) {
        playerName = nameInput.value.trim();
        customNameSet = true;
        nameBar.style.display = 'none';
    }
    const text = chatInput.value.trim();
    if (!text) return;

    addChatMessage(playerName, text, false, true);
    broadcast({ type: 'chat', sender: playerName, text });
    chatInput.value = "";
    chatInput.blur();
});
