
// =====================================================
// CHRONICLE MONOCHORD - OPTIMIZED GAME ENGINE
// =====================================================

const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d", { alpha: false });
const $ = id => document.getElementById(id);

// =====================================================
// GAME SETTINGS
// =====================================================

let level = 1;
let stage = 1;
let maxStages = 3;

let bridge = 0.5;
let target = 0.36;
let actions = 0;
let gravity = 0;
let time = 100;
let health = 100;

let running = false;
let paused = false;
let dragging = false;
let transitioning = false;

let animation = null;
let timerInterval = null;
let transitionTimeout = null;

let audioContext = null;
let masterGain = null;
let ambientNodes = [];
let soundEnabled = true;

let particles = [];
let ink = [];
let stars = [];

let shake = 0;
let flash = 0;
let lastDamage = 0;
let lastFrame = 0;
let elapsed = 0;
let message = "";
let messageTime = 0;
let lastPointerAction = 0;

let viewWidth = 0;
let viewHeight = 0;
let pixelRatio = 1;

let backgroundCanvas = null;
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

const gravityNames = ["DOWN", "LEFT", "UP", "RIGHT"];

const ratioNames = {
    1: ["9 : 16", "16 : 9", "11 : 14"],
    2: ["18 : 25", "7 : 24", "15 : 10", "13 : 18"]
};

const targets = {
    1: [9 / 25, 16 / 25, 11 / 25],
    2: [18 / 43, 7 / 31, 15 / 25, 13 / 31]
};

// =====================================================
// AUDIO
// =====================================================

function initAudio() {
    if (audioContext) {
        if (audioContext.state === "suspended") {
            audioContext.resume();
        }

        if (ambientNodes.length === 0) {
            startAmbient();
        }

        return;
    }

    const AudioClass =
        window.AudioContext || window.webkitAudioContext;

    if (!AudioClass) return;

    audioContext = new AudioClass();
    masterGain = audioContext.createGain();

    masterGain.gain.value = soundEnabled ? 0.2 : 0;
    masterGain.connect(audioContext.destination);

    startAmbient();
}

function tone(freq, duration, type = "sine", volume = 0.12) {
    if (!soundEnabled || !audioContext || !masterGain) return;

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();

    oscillator.type = type;
    oscillator.frequency.setValueAtTime(freq, audioContext.currentTime);

    gain.gain.setValueAtTime(volume, audioContext.currentTime);
    gain.gain.exponentialRampToValueAtTime(
        0.001,
        audioContext.currentTime + duration
    );

    oscillator.connect(gain);
    gain.connect(masterGain);

    oscillator.start();
    oscillator.stop(audioContext.currentTime + duration);
}

function startAmbient() {
    if (!audioContext || ambientNodes.length > 0) return;

    [55, 82, 110].forEach((freq, i) => {
        const osc = audioContext.createOscillator();
        const gain = audioContext.createGain();

        osc.type = "sine";
        osc.frequency.value = freq;
        gain.gain.value = 0.012 / (i + 1);

        osc.connect(gain);
        gain.connect(masterGain);
        osc.start();

        ambientNodes.push({ osc, gain });
    });
}

function stopAmbient() {
    if (!audioContext || ambientNodes.length === 0) return;

    const now = audioContext.currentTime;

    ambientNodes.forEach(({ osc, gain }) => {
        gain.gain.cancelScheduledValues(now);
        gain.gain.setValueAtTime(gain.gain.value, now);
        gain.gain.linearRampToValueAtTime(0.0001, now + 0.12);
        osc.stop(now + 0.14);
    });

    ambientNodes = [];
}

function toggleSound() {
    soundEnabled = !soundEnabled;

    if (masterGain && audioContext) {
        masterGain.gain.setTargetAtTime(
            soundEnabled ? 0.2 : 0,
            audioContext.currentTime,
            0.04
        );
    }

    ["soundToggle", "pauseSoundToggle"].forEach(id => {
        const button = $(id);
        if (!button) return;

        button.textContent = soundEnabled ? "SOUND: ON" : "SOUND: OFF";
        button.setAttribute("aria-pressed", String(soundEnabled));
    });
}

function movementSound() {
    tone(220, 0.1, "triangle", 0.07);
}

function gravitySound() {
    tone(100, 0.4, "sawtooth", 0.1);
    tone(250, 0.5, "sine", 0.1);
}

function damageSound() {
    tone(90, 0.3, "sawtooth", 0.15);
}

function successSound() {
    tone(440, 0.25);
    setTimeout(() => tone(550, 0.25), 130);
    setTimeout(() => tone(660, 0.4), 260);
}

function failureSound() {
    tone(180, 0.5, "sawtooth");
    setTimeout(() => tone(90, 0.7, "triangle"), 200);
}

// =====================================================
// SCREEN MANAGEMENT
// =====================================================

function showScreen(id) {
    document.querySelectorAll(".screen").forEach(screen => {
        screen.classList.remove("active");
    });

    $(id).classList.add("active");

    ["soundToggle", "pauseSoundToggle"].forEach(buttonId => {
        const button = $(buttonId);
        if (!button) return;

        button.textContent = soundEnabled ? "SOUND: ON" : "SOUND: OFF";
        button.setAttribute("aria-pressed", String(soundEnabled));
    });
}

function stopGameProcesses() {
    running = false;

    cancelAnimationFrame(animation);
    clearInterval(timerInterval);
    clearTimeout(transitionTimeout);

    animation = null;
    timerInterval = null;
    transitionTimeout = null;

    stopAmbient();
}

function showMenu() {
    stopGameProcesses();

    paused = false;
    transitioning = false;

    showScreen("menu");
}

function showLevels() {
    showScreen("levels");
}

function showInstructions() {
    showScreen("instructions");
}

// =====================================================
// CANVAS OPTIMIZATION
// =====================================================

function resizeCanvas() {
    const rect = canvas.getBoundingClientRect();

    if (!rect.width || !rect.height) return;

    viewWidth = rect.width;
    viewHeight = rect.height;

    pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);

    canvas.width = Math.round(viewWidth * pixelRatio);
    canvas.height = Math.round(viewHeight * pixelRatio);

    ctx.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);

    createBackgroundCache();
}

window.addEventListener("resize", () => {
    if ($("game").classList.contains("active")) {
        resizeCanvas();
    }
});

// =====================================================
// CACHED BACKGROUND
// =====================================================

function createBackgroundCache() {
    if (!viewWidth || !viewHeight) return;

    backgroundCanvas = document.createElement("canvas");

    backgroundCanvas.width = Math.ceil(viewWidth * pixelRatio);
    backgroundCanvas.height = Math.ceil(viewHeight * pixelRatio);

    const bg = backgroundCanvas.getContext("2d");

    bg.scale(pixelRatio, pixelRatio);

    const gradient = bg.createRadialGradient(
        viewWidth * 0.5,
        viewHeight * 0.45,
        10,
        viewWidth * 0.5,
        viewHeight * 0.45,
        viewWidth * 0.8
    );

    gradient.addColorStop(0, "#39282b");
    gradient.addColorStop(0.45, "#201b21");
    gradient.addColorStop(1, "#090b12");

    bg.fillStyle = gradient;
    bg.fillRect(0, 0, viewWidth, viewHeight);

    bg.fillStyle = "#f3c58e";

    stars.forEach(s => {
        bg.globalAlpha = 0.2 + s.alpha * 0.35;

        bg.beginPath();
        bg.arc(
            s.x * viewWidth,
            s.y * viewHeight,
            s.size,
            0,
            Math.PI * 2
        );
        bg.fill();
    });

    bg.globalAlpha = 1;

    bg.strokeStyle = "rgba(220,172,111,0.23)";
    bg.lineWidth = 1;

    for (let i = 0; i < 4; i++) {
        const margin = 18 + i * 9;

        bg.strokeRect(
            margin,
            margin,
            viewWidth - margin * 2,
            viewHeight - margin * 2
        );
    }

    bg.fillStyle = "rgba(235,183,120,0.65)";
    bg.font = "12px serif";

    bg.fillText(
        "✦ CHRONICLE OF THE SEVEN FREQUENCIES ✦",
        35,
        40
    );

    bg.textAlign = "right";
    bg.fillText("ARCHIVE 0713", viewWidth - 35, 40);
    bg.textAlign = "left";
}

// =====================================================
// GAME INITIALIZATION
// =====================================================

function startGame(n) {
    stopGameProcesses();
    initAudio();

    level = n;
    stage = 1;
    maxStages = n === 1 ? 3 : 4;

    bridge = 0.5;
    actions = 0;
    gravity = 0;

    time = n === 1 ? 100 : 90;
    health = 100;

    running = true;
    paused = false;
    dragging = false;
    transitioning = false;

    particles = [];
    ink = [];
    stars = [];

    shake = 0;
    flash = 0;
    elapsed = 0;
    lastDamage = 0;

    createWorld();

    showScreen("game");
    resizeCanvas();

    setStage();
    updateHUD();

    lastFrame = performance.now();

    timerInterval = setInterval(() => {
        if (!running || paused || transitioning) return;

        time--;

        if (time <= 0) {
            time = 0;
            updateHUD();
            endGame(false);
            return;
        }

        updateHUD();
    }, 1000);

    animation = requestAnimationFrame(draw);
}

function createWorld() {
    const inkCount = level === 1 ? 2 : 6;

    for (let i = 0; i < inkCount; i++) {
        ink.push({
            x: Math.random() * 0.8 + 0.1,
            y: Math.random() * 0.7 + 0.15,
            vx: (Math.random() - 0.5) * 0.002,
            vy: (Math.random() - 0.5) * 0.002,
            radius: level === 1 ? 12 : 17 + Math.random() * 9,
            phase: Math.random() * 6
        });
    }

    for (let i = 0; i < 45; i++) {
        stars.push({
            x: Math.random(),
            y: Math.random(),
            size: Math.random() * 1.5 + 0.4,
            alpha: Math.random()
        });
    }
}

// =====================================================
// STAGE MANAGEMENT
// =====================================================

function setStage() {
    target = targets[level][stage - 1];

    bridge = 0.5;

    if (level === 2) {
        ink.forEach(drop => {
            drop.x = Math.random() * 0.8 + 0.1;
            drop.y = Math.random() * 0.7 + 0.15;
        });
    }

    message = "CHALLENGE " + stage;
    messageTime = 2;

    $("mission").textContent =
        (level === 1
            ? "MISSION 01 — FIRST FREQUENCY"
            : "MISSION 02 — FINAL CHRONICLE") +
        " • STAGE " + stage + "/" + maxStages;

    updateHUD();
}

function stageComplete() {
    if (!running || transitioning) return;

    transitioning = true;
    running = false;

    successSound();

    createParticles(viewWidth * 0.5, viewHeight * 0.5, 25);

    if (stage >= maxStages) {
        endGame(true);
        return;
    }

    message = "FREQUENCY RESTORED!";
    messageTime = 2;

    time += level === 1 ? 12 : 8;
    health = Math.min(100, health + 10);

    updateHUD();

    clearTimeout(transitionTimeout);

    transitionTimeout = setTimeout(() => {
        if (!$("game").classList.contains("active")) return;

        if (time <= 0 || health <= 0) {
            endGame(false);
            return;
        }

        stage++;
        transitioning = false;

        setStage();

        running = true;
        lastFrame = performance.now();

        animation = requestAnimationFrame(draw);

    }, 1200);
}

// =====================================================
// HUD
// =====================================================

function updateHUD() {
    $("actions").textContent = actions;
    $("gravity").textContent = gravityNames[gravity];
    $("timer").textContent = time;
    $("timer").classList.toggle("time-warning", time <= 15);

    $("target").textContent =
        ratioNames[level][stage - 1] || "--";

    $("current").textContent =
        Math.round(bridge * 100) + " : " +
        Math.round((1 - bridge) * 100);

    let healthDisplay = $("healthDisplay");

    if (!healthDisplay) {
        healthDisplay = document.createElement("div");
        healthDisplay.id = "healthDisplay";
        healthDisplay.className = "status-extra";

        healthDisplay.style.position = "absolute";
        healthDisplay.style.top = "125px";
        healthDisplay.style.right = "35px";

        $("game").appendChild(healthDisplay);
    }

    healthDisplay.textContent = "INTEGRITY: " + health + "%";
    healthDisplay.classList.toggle("integrity-warning", health <= 30);

    $("level").textContent = "0" + level;
}

// =====================================================
// BRIDGE MOVEMENT
// =====================================================

function applyGravityShift() {
    if (actions % 5 !== 0) return;

    gravity = (gravity + 1) % 4;

    gravitySound();

    shake = 7;
    flash = 0.4;

    createParticles(viewWidth / 2, viewHeight / 2, 15);

    message = "GRAVITY SHIFT!";
    messageTime = 1.5;
}

function moveBridge(amount) {
    if (!running || paused || transitioning) return;

    const old = bridge;

    bridge = Math.max(0.1, Math.min(0.9, bridge + amount));

    if (old === bridge) return;

    actions++;

    movementSound();
    applyGravityShift();

    updateHUD();
    checkAlignment();
}

// =====================================================
// KEYBOARD CONTROLS - WASD + ARROW KEYS
// =====================================================

document.addEventListener("keydown", e => {
    const key = e.key.toLowerCase();

    if (key === "escape") {
        if (running) pauseGame();
        return;
    }

    if (!running || paused || transitioning) return;

    const movementKeys = [
        "w", "a", "s", "d",
        "arrowup", "arrowdown",
        "arrowleft", "arrowright"
    ];

    if (movementKeys.includes(key)) {
        e.preventDefault();
    }

    // D / RIGHT ARROW = MOVE RIGHT
    if (key === "d" || key === "arrowright") {
        moveBridge(0.02);
    }

    // A / LEFT ARROW = MOVE LEFT
    if (key === "a" || key === "arrowleft") {
        moveBridge(-0.02);
    }

    // W / UP ARROW = MOVE RIGHT
    if (key === "w" || key === "arrowup") {
        moveBridge(0.02);
    }

    // S / DOWN ARROW = MOVE LEFT
    if (key === "s" || key === "arrowdown") {
        moveBridge(-0.02);
    }
});

// =====================================================
// MOUSE / TOUCH
// =====================================================

canvas.addEventListener("pointerdown", e => {
    if (!running || paused || transitioning) return;

    dragging = true;
    canvas.setPointerCapture(e.pointerId);

    updateBridgeFromPointer(e, true);
});

canvas.addEventListener("pointermove", e => {
    if (!dragging || !running || paused || transitioning) return;

    updateBridgeFromPointer(e, false);
});

canvas.addEventListener("pointerup", () => {
    dragging = false;
});

canvas.addEventListener("pointercancel", () => {
    dragging = false;
});

canvas.addEventListener("lostpointercapture", () => {
    dragging = false;
});

// Release drag state if the browser window loses focus mid-drag.
window.addEventListener("blur", () => {
    dragging = false;
});

function updateBridgeFromPointer(e, force) {
    const rect = canvas.getBoundingClientRect();

    const value = Math.max(
        0.1,
        Math.min(0.9, (e.clientX - rect.left) / rect.width)
    );

    if (Math.abs(value - bridge) < 0.018) return;

    const now = performance.now();

    if (!force && now - lastPointerAction < 90) return;

    lastPointerAction = now;
    bridge = value;

    actions++;

    movementSound();
    applyGravityShift();

    updateHUD();
    checkAlignment();
}

// =====================================================
// PUZZLE LOGIC
// =====================================================

function checkAlignment() {
    if (!running || transitioning) return;

    if (Math.abs(bridge - target) < 0.018) {
        stageComplete();
    }
}

// =====================================================
// INK DAMAGE
// =====================================================

function damage(amount) {
    if (!running || transitioning) return;

    const now = performance.now();

    if (now - lastDamage < 900) return;

    lastDamage = now;

    health = Math.max(0, health - amount);
    time = Math.max(0, time - 5);

    shake = 10;
    flash = 0.7;

    damageSound();

    createParticles(viewWidth * bridge, viewHeight / 2, 15);

    message = "INK CORRUPTION!";
    messageTime = 1.3;

    updateHUD();

    if (health <= 0 || time <= 0) {
        endGame(false);
    }
}

function updateInk(dt, w, h) {
    if (level !== 2 || !running) return;

    for (let i = 0; i < ink.length; i++) {
        const drop = ink[i];

        drop.phase += dt * 0.001;

        drop.x += drop.vx * dt;
        drop.y += drop.vy * dt;

        if (drop.x < 0.06 || drop.x > 0.94) {
            drop.vx *= -1;
        }

        if (drop.y < 0.08 || drop.y > 0.92) {
            drop.vy *= -1;
        }

        const dx = drop.x - bridge;
        const dy = drop.y - 0.5;

        const distanceSquared = dx * dx + dy * dy;

        const collisionDistance =
            drop.radius / Math.max(1, Math.min(w, h)) + 0.035;

        if (distanceSquared < collisionDistance * collisionDistance) {
            drop.x = Math.random() * 0.8 + 0.1;
            drop.y = Math.random() * 0.8 + 0.1;

            damage(12);

            if (!running) return;
        }
    }
}

// =====================================================
// PARTICLES
// =====================================================

function createParticles(x, y, count) {
    // Respect the operating system's reduced-motion preference.
    if (reducedMotionQuery.matches) return;

    const available = Math.max(0, 100 - particles.length);
    const amount = Math.min(count, available);

    for (let i = 0; i < amount; i++) {
        particles.push({
            x,
            y,
            vx: (Math.random() - 0.5) * 6,
            vy: (Math.random() - 0.5) * 6,
            life: 1,
            size: Math.random() * 3 + 1,
            color: Math.random() > 0.5
                ? "#ffbd72"
                : "#ffe8b2"
        });
    }
}

function updateParticles(dt) {
    let writeIndex = 0;

    for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        p.x += p.vx * dt * 0.06;
        p.y += p.vy * dt * 0.06;

        p.vy += 0.015 * dt;
        p.life -= dt * 0.0008;

        if (p.life > 0) {
            particles[writeIndex++] = p;
        }
    }

    particles.length = writeIndex;
}

function drawParticles() {
    ctx.shadowBlur = 0;

    for (let i = 0; i < particles.length; i++) {
        const p = particles[i];

        ctx.globalAlpha = p.life;
        ctx.fillStyle = p.color;

        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        ctx.fill();
    }

    ctx.globalAlpha = 1;
}

// =====================================================
// BACKGROUND
// =====================================================

function drawBackground(w, h) {
    if (backgroundCanvas) {
        ctx.drawImage(backgroundCanvas, 0, 0, w, h);
    } else {
        ctx.fillStyle = "#151019";
        ctx.fillRect(0, 0, w, h);
    }
}

// =====================================================
// MONOCHORD GRAPHICS
// =====================================================

function drawInstrument(w, h) {
    const centerY = h * 0.5;
    const left = w * 0.12;
    const right = w * 0.88;

    const width = right - left;

    const bridgeX = left + width * bridge;
    const targetX = left + width * target;

    ctx.fillStyle = "rgba(0,0,0,0.35)";
    ctx.fillRect(left + 6, centerY - 46, width, 100);

    const wood = ctx.createLinearGradient(
        0, centerY - 55,
        0, centerY + 55
    );

    wood.addColorStop(0, "#77503a");
    wood.addColorStop(0.4, "#39251d");
    wood.addColorStop(1, "#1b1718");

    ctx.fillStyle = wood;
    ctx.fillRect(left, centerY - 55, width, 110);

    ctx.strokeStyle = "#d5a66a";
    ctx.lineWidth = 3;
    ctx.strokeRect(left, centerY - 55, width, 110);

    ctx.strokeStyle = "rgba(245,188,116,0.2)";
    ctx.lineWidth = 1;

    for (let i = 0; i < 15; i++) {
        const x = left + i * width / 15;

        ctx.beginPath();
        ctx.moveTo(x, centerY - 49);
        ctx.lineTo(x, centerY + 49);
        ctx.stroke();
    }

    for (let i = 0; i < 7; i++) {
        const y = centerY - 30 + i * 10;
        const vibration = Math.sin(elapsed * 0.008 + i) * 1.5;

        ctx.beginPath();
        ctx.moveTo(left + 8, y);
        ctx.quadraticCurveTo(w / 2, y + vibration, right - 8, y);

        ctx.strokeStyle =
            i % 2 === 0 ? "#ffe1a3" : "#c28e56";

        ctx.lineWidth = 1.4;
        ctx.stroke();
    }

    ctx.save();

    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = "rgba(94,239,180,0.9)";
    ctx.lineWidth = 2;

    ctx.beginPath();
    ctx.moveTo(targetX, centerY - 100);
    ctx.lineTo(targetX, centerY + 100);
    ctx.stroke();

    ctx.setLineDash([]);

    ctx.fillStyle = "#6dffbb";
    ctx.font = "bold 12px Arial";
    ctx.textAlign = "center";
    ctx.fillText("TARGET", targetX, centerY - 112);

    ctx.restore();

    const metal = ctx.createLinearGradient(
        bridgeX - 12,
        centerY,
        bridgeX + 12,
        centerY
    );

    metal.addColorStop(0, "#7a4127");
    metal.addColorStop(0.5, "#ffe2a0");
    metal.addColorStop(1, "#b56b36");

    ctx.fillStyle = metal;

    ctx.beginPath();
    ctx.moveTo(bridgeX - 13, centerY + 48);
    ctx.lineTo(bridgeX, centerY - 70);
    ctx.lineTo(bridgeX + 13, centerY + 48);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = "#fff1c9";

    ctx.beginPath();
    ctx.arc(bridgeX, centerY - 70, 6, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#f0c58d";
    ctx.font = "12px Arial";
    ctx.textAlign = "center";

    ctx.fillText("MOVABLE BRIDGE", bridgeX, centerY + 72);
    ctx.fillText("GRAVITY: " + gravityNames[gravity], w / 2, h - 24);

    ctx.textAlign = "left";
}

// =====================================================
// INK RENDERING
// =====================================================

function drawInk(w, h) {
    if (level !== 2) return;

    for (let i = 0; i < ink.length; i++) {
        const drop = ink[i];

        const x = drop.x * w;
        const y = drop.y * h;

        const pulse = 1 + Math.sin(elapsed * 0.004 + drop.phase) * 0.1;
        const radius = drop.radius * pulse;

        ctx.globalAlpha = 0.9;

        ctx.fillStyle = "#351020";
        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#68243b";
        ctx.beginPath();
        ctx.arc(x, y, radius * 0.68, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#a43d53";
        ctx.beginPath();
        ctx.arc(x - radius * 0.2, y - radius * 0.2, radius * 0.25, 0, Math.PI * 2);
        ctx.fill();

        ctx.fillStyle = "#ffd1d1";
        ctx.font = "10px serif";
        ctx.textAlign = "center";
        ctx.fillText("INK", x, y + 4);
    }

    ctx.globalAlpha = 1;
    ctx.textAlign = "left";
}

// =====================================================
// MESSAGE AND EFFECTS
// =====================================================

function drawMessage(w, h) {
    if (messageTime <= 0) return;

    ctx.save();

    ctx.globalAlpha = Math.min(1, messageTime);
    ctx.textAlign = "center";
    ctx.font = "bold 20px Arial";
    ctx.fillStyle = "#ffe2b2";

    ctx.fillText(message, w / 2, h * 0.2);

    ctx.restore();
}

function drawOverlay(w, h) {
    if (flash <= 0) return;

    ctx.fillStyle = `rgba(180,45,65,${flash * 0.15})`;
    ctx.fillRect(0, 0, w, h);
}

// =====================================================
// MAIN GAME LOOP
// =====================================================

function draw(now) {
    if (!running || paused) return;

    const dt = Math.min(now - lastFrame, 35);

    lastFrame = now;
    elapsed += dt;

    const w = viewWidth;
    const h = viewHeight;

    messageTime = Math.max(0, messageTime - dt * 0.001);
    flash = Math.max(0, flash - dt * 0.002);
    shake = Math.max(0, shake - dt * 0.04);

    updateInk(dt, w, h);

    if (!running) return;

    updateParticles(dt);

    ctx.clearRect(0, 0, w, h);

    ctx.save();

    if (shake > 0 && !reducedMotionQuery.matches) {
        ctx.translate(
            (Math.random() - 0.5) * shake,
            (Math.random() - 0.5) * shake
        );
    }

    drawBackground(w, h);
    drawInstrument(w, h);
    drawInk(w, h);
    drawParticles();
    drawMessage(w, h);

    ctx.restore();

    drawOverlay(w, h);

    if (running && !paused) {
        animation = requestAnimationFrame(draw);
    }
}

// =====================================================
// PAUSE / RESUME
// =====================================================

function pauseGame() {
    if (!running || transitioning) return;

    running = false;
    paused = true;

    cancelAnimationFrame(animation);

    showScreen("pause");
}

function resumeGame() {
    if (!paused) return;

    // Resume the Web Audio context after a browser-driven suspension.
    initAudio();

    paused = false;
    running = true;

    lastFrame = performance.now();

    showScreen("game");

    animation = requestAnimationFrame(draw);
}

// Pause automatically when the player switches tabs or minimizes the browser.
// The player can resume manually when they return.
document.addEventListener("visibilitychange", () => {
    if (document.hidden && running && !transitioning) {
        pauseGame();
    }

    // Avoid continuing audio work while the game tab is in the background.
    if (document.hidden && audioContext && audioContext.state === "running") {
        audioContext.suspend().catch(() => {});
    }
});

// =====================================================
// RESTART
// =====================================================

function restartLevel() {
    startGame(level);
}

// =====================================================
// RESULTS
// =====================================================

function endGame(win) {
    if (!running && !transitioning) return;

    stopGameProcesses();

    paused = false;
    transitioning = false;

    if (win) {
        successSound();
    } else {
        failureSound();
    }

    showScreen("result");

    $("resultTitle").textContent =
        win ? "MISSION COMPLETE" : "MISSION FAILED";

    $("resultText").textContent = win
        ? "All frequencies restored. The Chronicle remembers."
        : "The manuscript has consumed your frequency. Try again.";
}

function nextLevel() {
    if (level === 1) {
        startGame(2);
    } else {
        showMenu();
    }
}
