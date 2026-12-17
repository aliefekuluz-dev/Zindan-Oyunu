let joyId = null, lookId = null, lastX, lastY;
let isMouseDragging = false, lastMouseX = 0, lastMouseY = 0;
const stick = document.getElementById('joy-stick');

function resetTouchControls() {
    joyId = null;
    lookId = null;
    moveX = 0;
    moveZ = 0;
    stick.style.transform = 'translate(-50%,-50%)';
}

window.addEventListener('keydown', (e) => {
    if (document.activeElement && (document.activeElement.tagName === 'INPUT' || document.activeElement.tagName === 'TEXTAREA')) {
        if (e.code === 'Escape') document.activeElement.blur();
        return;
    }
    unlockAudio();
    keys[e.code] = true;
    if (e.code === 'Space' && canJump && !isGameWon) {
        velocityY = jumpForce;
        canJump = false;
    }
    if ((e.code === 'KeyC' || e.code === 'KeyV') && !isGameWon) {
        toggleCameraMode();
    }
    if (e.code === 'Enter') {
        e.preventDefault();
        if (chatBox.classList.contains('minimized')) {
            chatBox.classList.remove('minimized');
            chatToggle.innerText = "_";
            clearUnread();
        }
        chatInput.focus();
    }
});

window.addEventListener('keyup', (e) => {
    keys[e.code] = false;
});

renderer.domElement.addEventListener('mousedown', (e) => {
    if (isGameWon || e.button !== 0) return;
    unlockAudio();
    isMouseDragging = true;
    lastMouseX = e.clientX;
    lastMouseY = e.clientY;
    if (!isTouchDevice && renderer.domElement.requestPointerLock && document.pointerLockElement !== renderer.domElement) {
        try { renderer.domElement.requestPointerLock(); } catch (_) {}
    }
});

window.addEventListener('mouseup', () => {
    isMouseDragging = false;
});

window.addEventListener('mousemove', (e) => {
    if (isGameWon) return;
    if (document.pointerLockElement === renderer.domElement) {
        camera.rotation.y -= e.movementX * 0.0025;
        let newRotX = camera.rotation.x - e.movementY * 0.0025;
        camera.rotation.x = Math.max(-Math.PI / 2.5, Math.min(Math.PI / 2.5, newRotX));
    } else if (isMouseDragging) {
        camera.rotation.y -= (e.clientX - lastMouseX) * 0.0045;
        let newRotX = camera.rotation.x - (e.clientY - lastMouseY) * 0.0045;
        camera.rotation.x = Math.max(-Math.PI / 2.5, Math.min(Math.PI / 2.5, newRotX));
        lastMouseX = e.clientX;
        lastMouseY = e.clientY;
    }
});

document.addEventListener('touchstart', (e) => {
    if (isGameWon) return;
    unlockAudio();

    for (let t of e.changedTouches) {
        if (t.target.id === 'jump-btn') {
            if (canJump) { velocityY = jumpForce; canJump = false; }
        } else if (t.target.id === 'cam-btn') {
            continue;
        } else if (t.clientX < window.innerWidth / 2 && joyId === null) {
            joyId = t.identifier;
        } else if (lookId === null) {
            lookId = t.identifier;
            lastX = t.clientX;
            lastY = t.clientY;
        }
    }
});

document.addEventListener('touchmove', (e) => {
    if (isGameWon) return;
    e.preventDefault();
    for (let t of e.changedTouches) {
        if (t.identifier === joyId) {
            const r = document.getElementById('joy-base').getBoundingClientRect();
            const dx = t.clientX - (r.left + 50), dy = t.clientY - (r.top + 50);
            const d = Math.min(Math.sqrt(dx * dx + dy * dy), 50);
            const a = Math.atan2(dy, dx);
            stick.style.transform = `translate(calc(-50% + ${Math.cos(a) * d}px), calc(-50% + ${Math.sin(a) * d}px))`;
            moveX = Math.cos(a) * (d / 50);
            moveZ = Math.sin(a) * (d / 50);
        } else if (t.identifier === lookId) {
            camera.rotation.y -= (t.clientX - lastX) * 0.005;
            let newRotX = camera.rotation.x - (t.clientY - lastY) * 0.005;
            camera.rotation.x = Math.max(-Math.PI / 2.5, Math.min(Math.PI / 2.5, newRotX));
            lastX = t.clientX;
            lastY = t.clientY;
        }
    }
}, { passive: false });

document.addEventListener('touchend', (e) => {
    for (let t of e.changedTouches) {
        if (t.identifier === joyId) {
            joyId = null;
            moveX = 0;
            moveZ = 0;
            stick.style.transform = 'translate(-50%,-50%)';
        } else if (t.identifier === lookId) {
            lookId = null;
        }
    }
});
