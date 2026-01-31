// Utility: BigInt Formatter
function formatBigInt(num) {
    return num.toLocaleString('tr-TR');
}

// Sound Management
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let hitSoundBuffer = null;
let wallSoundBuffer = null;

async function loadDefaultSound(type) {
    return null;
}

// Global Volumes
let hitVolume = 1.0;
let wallVolume = 1.0;

function playSound(buffer, type = 'hit') {
    // Determine volume based on type
    const vol = type === 'hit' ? hitVolume : wallVolume;

    if (buffer) {
        const source = audioCtx.createBufferSource();
        source.buffer = buffer;
        const gainNode = audioCtx.createGain();
        gainNode.gain.value = vol;
        source.connect(gainNode);
        gainNode.connect(audioCtx.destination);
        source.start(0);
        return;
    }

    // Default variations: Simple beeps
    let freq = type === 'hit' ? 600 : 200;
    const duration = 0.1;

    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    osc.frequency.setValueAtTime(freq, audioCtx.currentTime);

    // Apply user volume to gain
    // Gain behaves logarithmically or linearly, usually 0.1 is base "beep" volume
    // Let's scale 0.1 by our user factor (0 to 1) -> max 0.1
    gain.gain.setValueAtTime(0.1 * vol, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);

    osc.start();
    osc.stop(audioCtx.currentTime + duration);
}

// Physics Config
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scale = window.devicePixelRatio || 1;

let animationId;
let gameActive = false;
let startTime;
let duration;
let totalDamage = BigInt(0);
let largeBallHP = BigInt(0);

// Damage System State
let damageType = 'fixed';
let baseDamage = BigInt(10);
let damageFactor = BigInt(1); // Used for add/sub/mult
let currentDamage = BigInt(10);
let fibPrev = BigInt(1);
let fibCurr = BigInt(1);

// Ball Objects
let ball1 = { // Small
    x: 100, y: 100, radius: 25, dx: 5, dy: 5, color: '#f43f5e',
    name: '', type: '', content: '', speed: 10, img: null
};
let ball2 = { // Large
    x: 400, y: 300, radius: 70, dx: 2, dy: 2, color: '#6366f1',
    name: '', speed: 3, type: 'color', img: null
};

// Setup Listeners
document.getElementById('small-ball-speed').oninput = (e) => {
    document.getElementById('small-speed-val').innerText = e.target.value;
};
document.getElementById('large-ball-speed').oninput = (e) => {
    document.getElementById('large-speed-val').innerText = e.target.value;
};
document.getElementById('small-ball-size').oninput = (e) => {
    document.getElementById('small-size-val').innerText = e.target.value;
};
document.getElementById('large-ball-size').oninput = (e) => {
    document.getElementById('large-size-val').innerText = e.target.value;
};
document.getElementById('hit-sound-vol').oninput = (e) => {
    document.getElementById('hit-vol-val').innerText = e.target.value;
};
document.getElementById('wall-sound-vol').oninput = (e) => {
    document.getElementById('wall-vol-val').innerText = e.target.value;
};

// Toggle Inputs
window.toggleSmallBallInput = function () {
    const type = document.getElementById('small-ball-type').value;
    const contentInput = document.getElementById('small-ball-content');
    const fileInput = document.getElementById('small-ball-file');

    if (type === 'image') {
        contentInput.placeholder = "Resim URL (veya Dosya Seç)";
        fileInput.classList.remove('hidden');
    } else {
        contentInput.placeholder = "İçerik (Yazı/Icon)";
        fileInput.classList.add('hidden');
    }
}

window.toggleLargeBallInput = function () {
    const type = document.getElementById('large-ball-type').value;
    const fileInput = document.getElementById('large-ball-file');

    if (type === 'image') {
        fileInput.classList.remove('hidden');
    } else {
        fileInput.classList.add('hidden');
    }
}

// Save/Load Logic
function saveSettings() {
    const settings = {
        smallName: document.getElementById('small-ball-name').value,
        smallColor: document.getElementById('small-ball-color').value,
        smallSize: document.getElementById('small-ball-size').value,
        smallType: document.getElementById('small-ball-type').value,
        smallContent: document.getElementById('small-ball-content').value,
        smallSpeed: document.getElementById('small-ball-speed').value,

        largeName: document.getElementById('large-ball-name').value,
        largeColor: document.getElementById('large-ball-color').value,
        largeSize: document.getElementById('large-ball-size').value,
        largeType: document.getElementById('large-ball-type').value,
        largeHp: document.getElementById('large-ball-hp').value,
        hpMultiplier: document.getElementById('hp-multiplier').value,
        largeSpeed: document.getElementById('large-ball-speed').value,

        damageType: document.getElementById('damage-type').value,
        baseDamage: document.getElementById('base-damage').value,
        damageFactor: document.getElementById('damage-factor').value,

        hitVol: document.getElementById('hit-sound-vol').value,
        wallVol: document.getElementById('wall-sound-vol').value,

        duration: document.getElementById('game-duration').value,
        title: document.getElementById('custom-title-text').value
    };
    localStorage.setItem('ballGameSettings', JSON.stringify(settings));
    alert('Ayarlar Kaydedildi!');
}

function loadSettings() {
    const saved = localStorage.getItem('ballGameSettings');
    if (saved) {
        const s = JSON.parse(saved);

        if (s.smallName) document.getElementById('small-ball-name').value = s.smallName;
        if (s.smallColor) document.getElementById('small-ball-color').value = s.smallColor;
        // Size handled below for display logic
        if (s.smallType) document.getElementById('small-ball-type').value = s.smallType;
        if (s.smallContent) document.getElementById('small-ball-content').value = s.smallContent;
        if (s.smallSpeed) {
            document.getElementById('small-ball-speed').value = s.smallSpeed;
            document.getElementById('small-speed-val').innerText = s.smallSpeed;
        }
        if (s.smallSize) {
            document.getElementById('small-ball-size').value = s.smallSize;
            document.getElementById('small-size-val').innerText = s.smallSize;
        }

        if (s.largeName) document.getElementById('large-ball-name').value = s.largeName;
        if (s.largeColor) document.getElementById('large-ball-color').value = s.largeColor;
        // Size handled below
        if (s.largeType) document.getElementById('large-ball-type').value = s.largeType;
        if (s.largeHp) document.getElementById('large-ball-hp').value = s.largeHp;
        if (s.hpMultiplier) document.getElementById('hp-multiplier').value = s.hpMultiplier;
        if (s.largeSpeed) {
            document.getElementById('large-ball-speed').value = s.largeSpeed;
            document.getElementById('large-speed-val').innerText = s.largeSpeed;
        }
        if (s.largeSize) {
            document.getElementById('large-ball-size').value = s.largeSize;
            document.getElementById('large-size-val').innerText = s.largeSize;
        }

        if (s.damageType) document.getElementById('damage-type').value = s.damageType;
        if (s.baseDamage) document.getElementById('base-damage').value = s.baseDamage;
        if (s.damageFactor) document.getElementById('damage-factor').value = s.damageFactor;

        if (s.hitVol !== undefined) {
            document.getElementById('hit-sound-vol').value = s.hitVol;
            document.getElementById('hit-vol-val').innerText = s.hitVol;
        }
        if (s.wallVol !== undefined) {
            document.getElementById('wall-sound-vol').value = s.wallVol;
            document.getElementById('wall-vol-val').innerText = s.wallVol;
        }

        if (s.duration) document.getElementById('game-duration').value = s.duration;
        if (s.title) document.getElementById('custom-title-text').value = s.title;

        // Trigger toggles
        toggleSmallBallInput();
        toggleLargeBallInput();
    }
}

document.getElementById('save-settings').addEventListener('click', saveSettings);

document.getElementById('start-game').addEventListener('click', async () => {
    await initGame();
});

// Auto-load on startup
window.addEventListener('DOMContentLoaded', loadSettings);

async function initGame() {
    // Parse Setup
    ball1.name = document.getElementById('small-ball-name').value;
    ball1.type = document.getElementById('small-ball-type').value;
    ball1.content = document.getElementById('small-ball-content').value;
    ball1.speed = parseFloat(document.getElementById('small-ball-speed').value);
    ball1.color = document.getElementById('small-ball-color').value;
    ball1.radius = parseFloat(document.getElementById('small-ball-size').value);

    ball2.name = document.getElementById('large-ball-name').value;
    ball2.speed = parseFloat(document.getElementById('large-ball-speed').value);
    ball2.color = document.getElementById('large-ball-color').value;
    ball2.radius = parseFloat(document.getElementById('large-ball-size').value);

    // HP Parsing
    const hpVal = document.getElementById('large-ball-hp').value;
    const multiplier = document.getElementById('hp-multiplier').value;

    if (multiplier === 'googol') {
        largeBallHP = BigInt("1" + "0".repeat(100));
    } else {
        largeBallHP = BigInt(hpVal) * BigInt(multiplier);
    }

    damageType = document.getElementById('damage-type').value;
    const baseVal = document.getElementById('base-damage').value;
    const factorVal = document.getElementById('damage-factor').value;

    // Safely parse
    try {
        baseDamage = BigInt(baseVal);
        damageFactor = BigInt(Math.floor(parseFloat(factorVal))); // Handle simple floats as floor for BigInt
        // Special handling for Golden Ratio or others might assume Factor is just 1.618 logic inside collision
    } catch (e) {
        baseDamage = 10n;
        damageFactor = 1n;
    }

    // Initialize Damage State
    currentDamage = baseDamage;
    if (damageType === 'fibonacci') {
        fibPrev = 0n;
        fibCurr = baseDamage; // Start sequence here
    }

    duration = parseFloat(document.getElementById('game-duration').value) * 1000;

    // Parse Volumes (0-100 range to 0.0-1.0)
    hitVolume = parseInt(document.getElementById('hit-sound-vol').value) / 100;
    wallVolume = parseInt(document.getElementById('wall-sound-vol').value) / 100;

    // Custom Title Logic
    const customTitle = document.getElementById('custom-title-text').value;
    const headerTitle = document.getElementById('battle-header');

    let smallContentHTML = '';
    if (ball1.type === 'text' || ball1.type === 'icon') {
        smallContentHTML = `<span class="header-icon">${ball1.content}</span>`;
    } else if (ball1.type === 'image' && ball1.content) {
        smallContentHTML = `<img src="${ball1.content}" class="header-img">`;
    }

    if (customTitle && customTitle.trim() !== '') {
        let formatted = customTitle
            .replace(/{name}/g, `<span class="highlight">${ball1.name}</span>`)
            .replace(/{target}/g, `<span class="highlight">${ball2.name}</span>`);
        headerTitle.innerHTML = formatted;
    } else {
        headerTitle.innerHTML = `<span class="highlight">${ball1.name}</span> vs <span class="highlight">${ball2.name}</span>`;
    }

    // Load Images/Sounds

    // Large Ball Image Logic
    const largeType = document.getElementById('large-ball-type').value;
    ball2.type = largeType;
    if (largeType === 'image') {
        const file = document.getElementById('large-ball-file').files[0];
        if (file) {
            const url = URL.createObjectURL(file);
            ball2.img = new Image();
            ball2.img.src = url;
        }
    }

    // Small Ball Image Logic
    if (ball1.type === 'image') {
        const file = document.getElementById('small-ball-file').files[0];
        if (file) {
            // Priority to file upload if present
            const url = URL.createObjectURL(file);
            ball1.img = new Image();
            ball1.img.src = url;
            ball1.content = url; // Update content for header display if needed
        } else if (ball1.content) {
            // Fallback to URL input
            ball1.img = new Image();
            ball1.img.src = ball1.content;
        }
    }

    const hitFile = document.getElementById('hit-sound-file').files[0];
    if (hitFile) {
        const arrayBuffer = await hitFile.arrayBuffer();
        hitSoundBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    }

    const wallFile = document.getElementById('wall-sound-file').files[0];
    if (wallFile) {
        const arrayBuffer = await wallFile.arrayBuffer();
        wallSoundBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    }

    // Switch Screens
    document.getElementById('setup-screen').classList.add('hidden');
    document.getElementById('game-screen').classList.remove('hidden');

    resizeCanvas();
    resetBalls();

    gameActive = true;
    startTime = Date.now();
    totalDamage = BigInt(0);

    requestAnimationFrame(gameLoop);
}

function resizeCanvas() {
    const container = document.querySelector('.game-container');
    // Ensure square and responsive
    let maxWidth = window.innerWidth - 30; // 15px pad each side
    let maxHeight = window.innerHeight - 200; // room for header/footer
    let size = Math.min(maxWidth, maxHeight, 500);

    canvas.width = size * scale;
    canvas.height = size * scale;
    canvas.style.width = size + 'px';
    canvas.style.height = size + 'px';
    ctx.scale(scale, scale);

    container.style.width = size + 'px';
    container.style.height = size + 'px';
}

function resetBalls() {
    const cw = canvas.width / scale;
    const ch = canvas.height / scale;

    ball1.x = cw / 4;
    ball1.y = ch / 2;
    ball1.dx = ball1.speed * (Math.random() > 0.5 ? 1 : -1);
    ball1.dy = ball1.speed * (Math.random() > 0.5 ? 1 : -1);

    ball2.x = 3 * cw / 4;
    ball2.y = ch / 2;
    ball2.dx = ball2.speed * (Math.random() > 0.5 ? 1 : -1);
    ball2.dy = ball2.speed * (Math.random() > 0.5 ? 1 : -1);
}

function gameLoop() {
    if (!gameActive) return;

    const now = Date.now();
    const elapsed = now - startTime;
    const remaining = Math.max(0, duration - elapsed);

    document.getElementById('timer-display').innerText = (remaining / 1000).toFixed(1);

    if (remaining <= 0) {
        gameActive = false;
        return;
    }

    update();
    draw();

    animationId = requestAnimationFrame(gameLoop);
}

function calculateNextDamage() {
    let dmg = 0n;

    switch (damageType) {
        case 'fixed':
            dmg = baseDamage;
            break;
        case 'random':
            // Base to Base+Factor? Or just standard random
            // Let's assume standard random based on Base as min
            const rnd = BigInt(Math.floor(Math.random() * 50));
            dmg = baseDamage + rnd;
            break;
        case 'add':
            currentDamage += damageFactor;
            dmg = currentDamage;
            break;
        case 'subtract':
            currentDamage -= damageFactor;
            if (currentDamage < 1n) currentDamage = 1n;
            dmg = currentDamage;
            break;
        case 'multiply':
            currentDamage *= damageFactor;
            dmg = currentDamage;
            break;
        case 'fibonacci':
            // curr = curr + prev
            let nextFib = fibCurr + fibPrev;
            fibPrev = fibCurr;
            fibCurr = nextFib;
            dmg = fibCurr;
            break;
        case 'golden':
            // Approx * 1.618 using integers: * 1618 / 1000
            currentDamage = (currentDamage * 1618n) / 1000n;
            if (currentDamage < 1n) currentDamage = 1n; // Safety
            dmg = currentDamage;
            break;
        default:
            dmg = baseDamage;
    }
    return dmg;
}

function update() {
    const cw = canvas.width / scale;
    const ch = canvas.height / scale;

    // Movement
    ball1.x += ball1.dx;
    ball1.y += ball1.dy;
    ball2.x += ball2.dx;
    ball2.y += ball2.dy;

    // Wall 1
    if (ball1.x - ball1.radius < 0) { ball1.x = ball1.radius; ball1.dx *= -1; playSound(wallSoundBuffer, 'wall'); }
    else if (ball1.x + ball1.radius > cw) { ball1.x = cw - ball1.radius; ball1.dx *= -1; playSound(wallSoundBuffer, 'wall'); }
    if (ball1.y - ball1.radius < 0) { ball1.y = ball1.radius; ball1.dy *= -1; playSound(wallSoundBuffer, 'wall'); }
    else if (ball1.y + ball1.radius > ch) { ball1.y = ch - ball1.radius; ball1.dy *= -1; playSound(wallSoundBuffer, 'wall'); }

    // Wall 2
    if (ball2.x - ball2.radius < 0) { ball2.x = ball2.radius; ball2.dx *= -1; playSound(wallSoundBuffer, 'wall'); }
    else if (ball2.x + ball2.radius > cw) { ball2.x = cw - ball2.radius; ball2.dx *= -1; playSound(wallSoundBuffer, 'wall'); }
    if (ball2.y - ball2.radius < 0) { ball2.y = ball2.radius; ball2.dy *= -1; playSound(wallSoundBuffer, 'wall'); }
    else if (ball2.y + ball2.radius > ch) { ball2.y = ch - ball2.radius; ball2.dy *= -1; playSound(wallSoundBuffer, 'wall'); }

    // Ball Collision
    const dist = Math.sqrt((ball1.x - ball2.x) ** 2 + (ball1.y - ball2.y) ** 2);
    if (dist < ball1.radius + ball2.radius) {
        // Separation
        const angle = Math.atan2(ball2.y - ball1.y, ball2.x - ball1.x);
        const overlap = (ball1.radius + ball2.radius) - dist;
        ball1.x -= Math.cos(angle) * overlap / 2;
        ball1.y -= Math.sin(angle) * overlap / 2;
        ball2.x += Math.cos(angle) * overlap / 2;
        ball2.y += Math.sin(angle) * overlap / 2;

        // Bounce
        const nx = Math.cos(angle), ny = Math.sin(angle);
        const tx = -ny, ty = nx;

        const dpTan1 = ball1.dx * tx + ball1.dy * ty;
        const dpTan2 = ball2.dx * tx + ball2.dy * ty;
        const dpNorm1 = ball1.dx * nx + ball1.dy * ny;
        const dpNorm2 = ball2.dx * nx + ball2.dy * ny;

        const m1 = ball1.radius;
        const m2 = ball2.radius * 2;

        const m1s = (dpNorm1 * (m1 - m2) + 2 * m2 * dpNorm2) / (m1 + m2);
        const m2s = (dpNorm2 * (m2 - m1) + 2 * m1 * dpNorm1) / (m1 + m2);

        ball1.dx = tx * dpTan1 + nx * m1s;
        ball1.dy = ty * dpTan1 + ny * m1s;
        ball2.dx = tx * dpTan2 + nx * m2s;
        ball2.dy = ty * dpTan2 + ny * m2s;

        // Min speed check
        const minSpeed = 2;
        const s1 = Math.sqrt(ball1.dx * ball1.dx + ball1.dy * ball1.dy);
        if (s1 < minSpeed) {
            ball1.dx = (ball1.dx / s1) * minSpeed;
            ball1.dy = (ball1.dy / s1) * minSpeed;
        }

        // Apply Damage
        const dmg = calculateNextDamage();
        totalDamage += dmg;
        largeBallHP -= dmg;
        if (largeBallHP < 0n) largeBallHP = 0n;

        if (largeBallHP === 0n) {
            gameActive = false;
        }

        document.getElementById('total-damage').innerText = formatBigInt(totalDamage);
        playSound(hitSoundBuffer, 'hit');

        // Flash
        const counter = document.querySelector('.damage-counter');
        counter.classList.remove('pulse');
        void counter.offsetWidth;
        counter.classList.add('pulse');
    }
}

function adjustColor(color, percent) {
    var R = parseInt(color.substring(1, 3), 16);
    var G = parseInt(color.substring(3, 5), 16);
    var B = parseInt(color.substring(5, 7), 16);
    R = parseInt(R * (100 + percent) / 100);
    G = parseInt(G * (100 + percent) / 100);
    B = parseInt(B * (100 + percent) / 100);
    R = (R < 255) ? R : 255;
    G = (G < 255) ? G : 255;
    B = (B < 255) ? B : 255;
    var RR = ((R.toString(16).length == 1) ? "0" + R.toString(16) : R.toString(16));
    var GG = ((G.toString(16).length == 1) ? "0" + G.toString(16) : G.toString(16));
    var BB = ((B.toString(16).length == 1) ? "0" + B.toString(16) : B.toString(16));
    return "#" + RR + GG + BB;
}

function draw() {
    const cw = canvas.width / scale;
    const ch = canvas.height / scale;
    ctx.clearRect(0, 0, cw, ch);

    // Ball 2
    if (ball2.type === 'image' && ball2.img && ball2.img.complete) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(ball2.x, ball2.y, ball2.radius, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(ball2.img, ball2.x - ball2.radius, ball2.y - ball2.radius, ball2.radius * 2, ball2.radius * 2);
        ctx.restore();
    } else {
        ctx.beginPath();
        const grad2 = ctx.createRadialGradient(ball2.x, ball2.y, 0, ball2.x, ball2.y, ball2.radius);
        grad2.addColorStop(0, adjustColor(ball2.color, 20));
        grad2.addColorStop(1, ball2.color);
        ctx.fillStyle = grad2;
        ctx.arc(ball2.x, ball2.y, ball2.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.1)';
        ctx.lineWidth = 2;
        ctx.stroke();
    }

    ctx.fillStyle = 'white';
    ctx.font = 'bold 16px Outfit';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Multi-line Text Drawing for Large Numbers
    const text = formatBigInt(largeBallHP);
    const maxWidth = ball2.radius * 1.6;
    const lineHeight = 18;
    let lines = [];
    let currentLine = '';

    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        const testLine = currentLine + char;
        const metrics = ctx.measureText(testLine);
        const testWidth = metrics.width;

        if (testWidth > maxWidth && i > 0) {
            lines.push(currentLine);
            currentLine = char;
        } else {
            currentLine = testLine;
        }
    }
    lines.push(currentLine);

    // Draw lines centered
    const startY = ball2.y - ((lines.length - 1) * lineHeight) / 2;
    lines.forEach((line, index) => {
        ctx.fillText(line, ball2.x, startY + (index * lineHeight));
    });

    // Ball 1
    ctx.beginPath();
    const grad1 = ctx.createRadialGradient(ball1.x, ball1.y, 0, ball1.x, ball1.y, ball1.radius);
    grad1.addColorStop(0, adjustColor(ball1.color, 20));
    grad1.addColorStop(1, ball1.color);
    ctx.fillStyle = grad1;
    ctx.arc(ball1.x, ball1.y, ball1.radius, 0, Math.PI * 2);
    ctx.fill();

    if (ball1.type === 'text') {
        ctx.fillStyle = 'white';
        ctx.font = 'bold 14px Outfit';
        ctx.fillText(ball1.content, ball1.x, ball1.y);
    } else if (ball1.type === 'image' && ball1.img && ball1.img.complete) {
        ctx.save();
        ctx.beginPath();
        ctx.arc(ball1.x, ball1.y, ball1.radius, 0, Math.PI * 2);
        ctx.clip();
        ctx.drawImage(ball1.img, ball1.x - ball1.radius, ball1.y - ball1.radius, ball1.radius * 2, ball1.radius * 2);
        ctx.restore();
    } else {
        ctx.fillStyle = 'white';
        ctx.font = '24px serif';
        ctx.fillText(ball1.content, ball1.x, ball1.y);
    }
}

window.addEventListener('resize', resizeCanvas);
