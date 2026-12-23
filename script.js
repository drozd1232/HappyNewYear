'use strict';
const $ = s => document.querySelector(s);
const rand = (a, b) => a + Math.random() * (b - a);
const calmMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
function celebrate(el, text) {
    el.textContent = text;
    el.classList.remove('pop'); void el.offsetWidth; el.classList.add('pop');
}

/* ===== ЗВУК (общий для игры и гирлянды) ===== */
let audio;
// браузеры разрешают звук только после действия пользователя
function unlock() { if ($('#sound').checked) { audio ??= new AudioContext(); audio.resume(); } }
function tone(freq, dur = .2, delay = 0, type = 'sine', vol = .15, end = freq) {
    if (!$('#sound').checked || !audio) return;
    const t = audio.currentTime + delay, o = audio.createOscillator(), g = audio.createGain();
    o.type = type; o.frequency.setValueAtTime(freq, t); o.frequency.exponentialRampToValueAtTime(end, t + dur);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
    o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur);
}
$('#sound').onchange = () => { unlock(); tone(880); };

/* ===== ВЬЮГА И СНЕГОПАД ===== */
(() => {
    const c = $('#snow'), x = c.getContext('2d'), flakes = [];
    let W = innerWidth, H = innerHeight, start, last;
    // Кристаллы рисуются один раз и дальше копируются как картинки
    const sprites = [[[10, 7], [19, 9]], [[13, 11], [22, 5]], [[8, 5], [16, 10], [23, 5]], [[18, 12]]].map(branches => {
        const s = document.createElement('canvas'); s.width = s.height = 64;
        const g = s.getContext('2d');
        g.translate(32, 32); g.strokeStyle = '#eef7ff'; g.lineCap = 'round'; g.shadowColor = '#9fd0ff'; g.shadowBlur = 4;
        for (let n = 0; n < 6; n++) {
            g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -28); g.stroke();
            g.lineWidth = 2;
            for (const [y, l] of branches) { g.beginPath(); g.moveTo(-l * .87, -y - l / 2); g.lineTo(0, -y); g.lineTo(l * .87, -y - l / 2); g.stroke(); }
            g.beginPath(); g.moveTo(0, -7); g.lineTo(6, -3.5); g.stroke();
            g.rotate(Math.PI / 3);
        }
        return s;
    });
    function resize() {
        const d = devicePixelRatio || 1;
        flakes.forEach(f => f.x *= innerWidth / W);
        W = innerWidth; H = innerHeight; c.width = W * d; c.height = H * d; x.setTransform(d, 0, 0, d, 0, 0);
    }
    resize(); addEventListener('resize', resize);
    const calm = calmMotion ? 50 : Math.min(260, Math.max(60, Math.round(W * H / 10000)));
    // extra — снежинки только для метели: после неё долетают до низа и не возвращаются
    for (let i = 0; i < calm * (calmMotion ? 1 : 3); i++) {
        const r = 3 + Math.random() ** 2 * 10;
        flakes.push({ r, x: rand(0, W), y: rand(0, H), v: 18 + r * 5, a: rand(.35, .9), p: rand(0, 6), rot: rand(0, 6), spin: rand(-.8, .8), img: sprites[i % 4], extra: i >= calm });
    }
    requestAnimationFrame(function draw(t) {
        start ??= t; last ??= t;
        const dt = Math.min((t - last) / 1000, .05), k = Math.min(Math.max(((t - start) / 1000 - 2.5) / 3.5, 0), 1); last = t;
        const storm = calmMotion ? 0 : 1 - k * k * (3 - 2 * k), span = W + 30;
        x.clearRect(0, 0, W, H);
        x.fillStyle = `rgba(200,215,225,${storm * .15})`; x.fillRect(0, 0, W, H);
        x.strokeStyle = '#eef6ff'; x.lineWidth = 1.5;
        for (let i = flakes.length - 1; i >= 0; i--) {
            const f = flakes[i], vx = storm * f.v * 9 + Math.sin(t / 900 + f.p) * 14, vy = f.v * (1 + storm * 2);
            f.x = ((f.x + vx * dt + 15) % span + span) % span - 15; // ветер не опустошает левый край
            f.y += vy * dt;
            if (f.y > H + 15) {
                if (f.extra && storm < .5) { flakes.splice(i, 1); continue; }
                f.y = -15; f.x = rand(0, W);
            }
            x.globalAlpha = f.a;
            if (storm > .05) { x.beginPath(); x.moveTo(f.x, f.y); x.lineTo(f.x - vx * .025 * storm, f.y - vy * .025 * storm); x.stroke(); }
            x.save(); x.translate(f.x, f.y); x.rotate(f.rot += f.spin * dt); x.drawImage(f.img, -f.r, -f.r, f.r * 2, f.r * 2); x.restore();
        }
        x.globalAlpha = 1;
        requestAnimationFrame(draw);
    });
})();

/* ===== ТАЙМЕР ===== */
(function tick() {
    const now = new Date(), left = new Date(now.getFullYear() + 1, 0, 1) - now;
    const parts = { d: left / 864e5, h: left / 36e5 % 24, m: left / 6e4 % 60, s: left / 1e3 % 60 };
    for (const [id, v] of Object.entries(parts))
        $('#' + id).innerHTML = [...String(Math.floor(v)).padStart(2, '0')].map(n => `<span>${n}</span>`).join('');
    $('#ny').textContent = now.getMonth() === 0 && now.getDate() === 1 ? 'С НОВЫМ ГОДОМ!' : '';
    setTimeout(tick, 1000 - now.getMilliseconds());
})();

/* ===== БУТЕРБРОД ===== */
(() => {
    const c = $('#bread'), x = c.getContext('2d'), tool = $('#tool'), btn = $('#step'), hint = $('#hint');
    c.width = 640; c.height = 520; x.scale(2, 2);
    const CELL = 20, TOTAL = 80;
    let stage = 0, last = null; // 0 пусто, 1 масло, 2 ждём икру, 3 икра, 4 готово
    const cells = new Set();
    const shape = (i = 0) => { x.beginPath(); x.roundRect(50 + i, 40 + i, 220 - 2 * i, 180 - 2 * i, [70 - i, 70 - i, 18, 18]); };
    function reset() {
        stage = 0; cells.clear(); last = null;
        x.clearRect(0, 0, 320, 260);
        tool.hidden = true; btn.textContent = 'Взять хлеб'; btn.disabled = false;
        hint.textContent = 'Сначала возьмите кусок хлеба.';
        $('#breadWin').textContent = '';
    }
    btn.onclick = () => {
        if (stage === 0) {
            shape(); x.fillStyle = '#9a5a25'; x.fill(); shape(10); x.fillStyle = '#e9c583'; x.fill();
            for (let i = 0; i < 90; i++) { x.fillStyle = '#c99b58'; x.beginPath(); x.arc(rand(65, 255), rand(75, 200), rand(1, 3), 0, 7); x.fill(); }
            stage = 1; tool.style.cssText = ''; tool.textContent = '🔪🧈'; tool.hidden = false; btn.disabled = true;
            hint.textContent = 'Зажмите и водите ножом по хлебу.';
        } else if (stage === 2) {
            stage = 3; cells.clear(); tool.textContent = '🥄'; tool.style.cssText = ''; btn.disabled = true;
            hint.textContent = 'Распределите икру ложкой по всему хлебу.';
        } else if (stage === 4) reset();
    };
    function dab(px, py) {
        x.save(); shape(8); x.clip();
        if (stage === 1) {
            x.fillStyle = 'rgba(255,236,140,.55)'; x.beginPath(); x.ellipse(px, py, 24, 17, -.5, 0, 7); x.fill();
        }
        for (let cx = 0; cx < 10; cx++) for (let cy = 0; cy < 8; cy++) {
            const mx = 50 + (cx + .5) * 22, my = 40 + (cy + .5) * 22.5, key = cx + ',' + cy;
            if (cells.has(key) || Math.hypot(mx - px, my - py) >= CELL) continue;
            cells.add(key);
            if (stage !== 3) continue;
            // обычно две икринки на участок, иногда одна: повторные проходы не добавляют новых
            for (let i = Math.random() < .8 ? 2 : 1; i > 0; i--) {
                const ex = mx + rand(-8, 8), ey = my + rand(-8, 8);
                x.fillStyle = '#d9361b'; x.beginPath(); x.arc(ex, ey, 5.5, 0, 7); x.fill();
                x.fillStyle = '#ffb08a'; x.beginPath(); x.arc(ex - 2, ey - 2, 1.6, 0, 7); x.fill();
            }
        }
        x.restore();
    }
    function move(e) {
        if (!c.hasPointerCapture(e.pointerId) || (stage !== 1 && stage !== 3)) return;
        const r = c.getBoundingClientRect();
        const p = { x: (e.clientX - r.left) * 320 / r.width, y: (e.clientY - r.top) * 260 / r.height };
        Object.assign(tool.style, { left: e.clientX - r.left - 15 + 'px', top: e.clientY - r.top - 65 + 'px', right: 'auto', bottom: 'auto' });
        const from = last || p, n = Math.ceil(Math.hypot(p.x - from.x, p.y - from.y) / 8) || 1;
        for (let i = 1; i <= n; i++) dab(from.x + (p.x - from.x) * i / n, from.y + (p.y - from.y) * i / n);
        last = p;
        if (cells.size < TOTAL * .75) return;
        if (stage === 1) { stage = 2; btn.textContent = 'Взять икру'; btn.disabled = false; hint.textContent = 'Масло намазано. Берите икру!'; }
        else { stage = 4; tool.hidden = true; btn.textContent = 'Приготовить заново'; btn.disabled = false; hint.textContent = 'Готово.'; celebrate($('#breadWin'), '✨ Вот теперь Новый год! ✨'); }
    }
    c.onpointerdown = e => { c.setPointerCapture(e.pointerId); last = null; move(e); };
    c.onpointermove = move;
})();

/* ===== ЛОВИМ ИГРУШКИ ===== */
(() => {
    const c = $('#game'), x = c.getContext('2d'), keys = {};
    c.width = 720; c.height = 920; x.scale(2, 2);
    let flash = 0, lastX = 180, items, parts = [], bag = 180, score = 0, lives, wait, last, squash = 0, raf = 0, visible = true;
    new IntersectionObserver(([e]) => visible = e.isIntersecting, { threshold: .3 }).observe(c);
    // картинки рисуются один раз в двойном разрешении
    const sprite = (w, h, paint) => { const s = document.createElement('canvas'); s.width = w * 2; s.height = h * 2; const g = s.getContext('2d'); g.scale(2, 2); paint(g); return s; };
    const fill = (g, color, pts) => { g.fillStyle = color; g.beginPath(); pts.forEach(([a, b]) => g.lineTo(a, b)); g.fill(); };
    const oval = (g, color, a, b, rx, ry = rx, rot = 0) => { g.fillStyle = color; g.beginPath(); g.ellipse(a, b, rx, ry, rot, 0, 7); g.fill(); };
    const shade = (g, x0, x1, stops) => { const f = g.createLinearGradient(x0, 0, x1, 0); stops.forEach((s, i) => f.addColorStop(i / (stops.length - 1), s)); return f; };

    // ёлочные игрушки: цвет осколков и рисунок
    const cap = (g, y) => {
        g.strokeStyle = '#ffe9a8'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, y - 7, 4, 0, 7); g.stroke();
        g.fillStyle = shade(g, -7, 7, ['#8a5a14', '#fff0b0', '#a87422']); g.fillRect(-7, y - 4, 14, 8);
        g.fillStyle = '#6b4510'; for (let k = -4; k <= 4; k += 4) g.fillRect(k, y - 3, 1, 6);
    };
    const glow = (g, light, mid, dark) => { const f = g.createRadialGradient(-7, -3, 2, 0, 5, 25); f.addColorStop(0, light); f.addColorStop(.45, mid); f.addColorStop(1, dark); return f; };
    const line = (g, color, pts, w = 1.5) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); pts.forEach(([a, b]) => g.lineTo(a, b)); g.stroke(); };
    const ball = (g, colors, paint) => {
        oval(g, glow(g, ...colors), 0, 6, 21);
        g.save(); g.beginPath(); g.arc(0, 6, 21, 0, 7); g.clip(); paint(); g.restore();
        oval(g, '#fffa', -8, -4, 6, 3.5, -.7); oval(g, '#fff5', 9, 17, 3, 1.5, -.7); cap(g, -17);
    };
    const zig = y => Array.from({ length: 13 }, (_, k) => [-24 + k * 4, y + (k % 2) * 6]);
    const toyList = [
        ['#ff4a36', g => ball(g, ['#ff9a86', '#d2251c', '#5e0906'], () => {
            line(g, '#ffd86b', zig(2), 2); line(g, '#ffd86b', zig(9), 2);
            for (let a = -18; a <= 18; a += 6) { oval(g, '#ffe9a8', a, -4, 1.4); oval(g, '#ffe9a8', a, 20, 1.4); }
        })],
        ['#4aa8ff', g => ball(g, ['#b4e2ff', '#1f6fd0', '#082a66'], () => {
            g.fillStyle = '#fff'; g.font = '13px sans-serif'; g.textAlign = 'center';
            [[-11, 9], [3, 14], [13, 5]].forEach(([a, b]) => g.fillText('❄', a, b));
            for (const y of [-3, 21]) line(g, '#dff1ff', zig(y).map(([a, b]) => [a, y + (b - y) / 3]));
        })],
        ['#ffd24a', g => { // гранёная звезда
            const p = k => { const a = k * Math.PI / 5, r = k % 2 ? 11 : 25; return [r * Math.sin(a), 6 - r * Math.cos(a)]; };
            for (let k = 0; k < 10; k++) fill(g, k % 2 ? '#c58b1c' : '#ffe27a', [[0, 6], p(k), p(k + 1)]);
            line(g, '#fff6c8', Array.from({ length: 11 }, (_, k) => p(k)), 1);
            oval(g, '#c0261c', 0, 6, 5); oval(g, '#fff', -2, 4, 1.5); cap(g, -18);
        }],
        ['#d9a05a', g => { // шишка в снегу
            oval(g, '#4a2a10', 0, 7, 16, 23);
            for (let r = 0; r < 6; r++) for (let k = -2; k <= 2; k++) {
                const a = k * 7 + (r % 2) * 3.5, b = -11 + r * 7.5;
                if ((a / 16) ** 2 + ((b - 7) / 23) ** 2 > .95) continue;
                oval(g, shade(g, a - 5, a + 5, ['#6b3d17', '#e0a860', '#6b3d17']), a, b, 4.8, 4.2); oval(g, '#eef7ff', a, b + 3, 3, 1.1);
            }
            cap(g, -17);
        }],
        ['#cfe4f5', g => { // серебряный колокольчик с бантом
            g.fillStyle = shade(g, -20, 20, ['#6d8296', '#fff', '#a9bccd', '#55687c']);
            g.beginPath(); g.moveTo(-6, -13); g.bezierCurveTo(-18, -8, -12, 16, -22, 23); g.lineTo(22, 23); g.bezierCurveTo(12, 16, 18, -8, 6, -13); g.fill();
            oval(g, '#8ea4b8', 0, 23, 22, 3.5); oval(g, '#d9a441', 0, 28, 4);
            line(g, '#d9a441', [[-14, 11], [14, 11]], 3); line(g, '#55687c', [[-17, 17], [17, 17]]);
            fill(g, '#c0261c', [[0, -11], [-14, -18], [-13, -5]]); fill(g, '#c0261c', [[0, -11], [14, -18], [13, -5]]);
            fill(g, '#8d160f', [[-2, -10], [-9, 4], [-3, 1]]); fill(g, '#8d160f', [[2, -10], [9, 4], [3, 1]]);
            oval(g, '#e8483a', 0, -11, 3.5); cap(g, -20);
        }],
        ['#ffffff', g => { // ватный снеговик
            const white = glow(g, '#fff', '#e8f2fc', '#93abc8');
            oval(g, white, 0, 17, 15); oval(g, white, 0, -3, 10.5);
            oval(g, '#1c2433', -4, -6, 1.6); oval(g, '#1c2433', 4, -6, 1.6); fill(g, '#ff8a1f', [[0, -4], [11, -1], [0, 0]]);
            line(g, '#1f7a4a', [[-9, 5], [9, 5]], 5); line(g, '#1f7a4a', [[5, 6], [9, 17]], 4);
            [12, 19, 26].forEach(y => oval(g, '#c0261c', -1, y, 1.8));
            fill(g, '#c0261c', [[-9, -11], [9, -11], [6, -22], [-6, -22]]); line(g, '#ffd86b', [[-8, -13], [8, -13]], 2); cap(g, -22);
        }]
    ];
    const toys = toyList.map(([, paint]) => sprite(56, 68, g => { g.translate(28, 34); paint(g); }));

    // ширина, горлышко, плечи, скат, стекло (тень, свет), пробка, её высота, этикетка, цвет надписи, надпись
    const kinds = [
        [26, 9, 2, 22, '#0b3019', '#4cab63', '#e8b84a', 16, '#f3dfa0', '#5a3a0c', 'BRUT'],
        [21, 9, -10, 8, '#5d93ae', '#eafaff', '#c0261c', 8, '#fff', '#b3271e', 'ВОДКА'],
        [36, 10, -2, 14, '#5c2405', '#eb9a35', '#8a5a2c', 9, '#f1dfb4', '#4a2410', '★★★'],
        [23, 9, -4, 14, '#23050f', '#9c2646', '#b3271e', 12, '#efe6cf', '#3a0a12', 'ВИНО'],
        [23, 10, -6, 12, '#361a05', '#b97330', '#ddd', 5, '#f2c14e', '#4a2410', 'ПИВО']
    ];
    const bottles = kinds.map(([w, n, sh, sl, dark, light, cap, capH, label, ink, text]) => sprite(48, 76, g => {
        g.translate(24, 40);
        const a = w / 2, b = n / 2;
        g.beginPath(); g.moveTo(-b, -32); g.lineTo(b, -32); g.lineTo(b, sh - sl);
        g.quadraticCurveTo(b, sh - sl / 2, a, sh); g.lineTo(a, 27); g.quadraticCurveTo(a, 32, a - 5, 32); g.lineTo(5 - a, 32);
        g.quadraticCurveTo(-a, 32, -a, 27); g.lineTo(-a, sh); g.quadraticCurveTo(-b, sh - sl / 2, -b, sh - sl);
        g.fillStyle = shade(g, -a, a, [dark, light, dark, dark]); g.fill(); g.strokeStyle = '#fff5'; g.stroke();
        g.fillStyle = shade(g, -b, b, [dark, cap, dark]); g.fillRect(-b - 1, -35, n + 2, capH); g.fillStyle = cap; g.fillRect(-2, -35, 3, capH);
        g.fillStyle = label; g.fillRect(1 - a, 6, w - 2, 17);
        g.fillStyle = ink; g.fillRect(1 - a, 8, w - 2, 1); g.fillRect(1 - a, 20, w - 2, 1);
        g.font = 'bold 7px sans-serif'; g.textAlign = 'center'; g.fillText(text, 0, 17, w - 3);
        g.fillStyle = '#fff7'; g.fillRect(3 - a, sh + 3, 2.5, 25 - sh); g.fillRect(1 - b, -18, 1.5, 12);
    }));

    const scene = sprite(360, 460, g => {
        const sky = g.createLinearGradient(0, 0, 0, 460); sky.addColorStop(0, '#070d28'); sky.addColorStop(1, '#263f7c');
        g.fillStyle = sky; g.fillRect(0, 0, 360, 460);
        for (let i = 0; i < 90; i++) oval(g, `rgba(255,255,255,${rand(.2, .9)})`, rand(0, 360), rand(0, 300), rand(.4, 1.3));
        g.shadowColor = '#fff3b0'; g.shadowBlur = 30; oval(g, '#f6efcd', 302, 58, 23); g.shadowBlur = 0;
        [[295, 52, 5], [309, 66, 4], [311, 49, 2]].forEach(([a, b, r]) => oval(g, '#d8cfa4', a, b, r));
        for (let a = -8; a < 380; a += 17) fill(g, '#101c45', [[a - 16, 430], [a, rand(345, 390)], [a + 16, 430]]);
        for (const [a, h] of [[28, 135], [66, 90], [318, 105], [350, 150]])
            for (let k = 0; k < 4; k++) {
                const top = 432 - h + k * h * .2, w = 12 + k * 9;
                fill(g, '#0b2a32', [[a, top], [a + w, top + h * .34], [a - w, top + h * .34]]);
                fill(g, '#cfe0f5', [[a, top], [a + w * .45, top + h * .15], [a, top + h * .11], [a - w * .45, top + h * .15]]);
            }
        g.fillStyle = '#3a2016'; g.fillRect(232, 397, 62, 34); fill(g, '#dfeafa', [[224, 399], [263, 374], [302, 399]]);
        g.shadowColor = '#ffb23e'; g.shadowBlur = 12; g.fillStyle = '#ffd27a';[240, 274].forEach(a => g.fillRect(a, 406, 12, 12)); g.shadowBlur = 0;
        const snow = g.createLinearGradient(0, 420, 0, 460); snow.addColorStop(0, '#e6f0fc'); snow.addColorStop(1, '#8aa3cc');
        g.fillStyle = snow; g.beginPath(); g.moveTo(0, 432); g.bezierCurveTo(90, 412, 180, 446, 360, 424); g.lineTo(360, 460); g.lineTo(0, 460); g.fill();
    });
    const flakes = Array.from({ length: 35 }, () => ({ x: rand(0, 360), y: rand(0, 460), r: rand(.6, 2) }));

    const hud = () => { $('#score').textContent = score; $('#lives').textContent = '♥'.repeat(lives) || '—'; };
    function burst(px, py, color, n, shard) {
        for (let i = 0; i < n; i++) parts.push({ x: px, y: py, vx: rand(-150, 150), vy: rand(-240, 20), life: rand(.4, .9), r: rand(2, 5), color, shard });
    }
    const label = (px, py, text, color) => parts.push({ x: px, y: py, vx: 0, vy: -200, life: .8, color, text });
    function hurt(i) {
        lives = Math.max(0, lives - 1); flash = 1; hud();
        const px = Math.max(30, Math.min(330, i.x)), py = Math.min(i.y, 445);
        label(px, py - 20, '−1 ♥', '#ff8a7a');
        if (i.bottle) { // звон разбитого стекла
            burst(px, py, kinds[i.kind][5], 18, true);
            [1900, 2600, 3300, 2200].forEach((f, k) => tone(f, .12, k * .035, 'triangle', .09)); tone(130, .25, 0, 'square', .1, 50);
        } else { burst(px, py, toyList[i.toy][0], 16, true); tone(2100, .1, 0, 'triangle', .08); tone(260, .35, .03, 'sawtooth', .09, 80); }
    }
    function draw() {
        x.drawImage(scene, 0, 0, 360, 460);
        x.fillStyle = '#fff9'; flakes.forEach(f => { x.beginPath(); x.arc(f.x, f.y, f.r, 0, 7); x.fill(); });
        for (const i of items || []) {
            x.save(); x.translate(i.x, i.y); x.rotate(i.a);
            if (i.bottle) x.drawImage(bottles[i.kind], -24, -40, 48, 76); else x.drawImage(toys[i.toy], -28, -34, 56, 68);
            x.restore();
        }
        drawBag();
        for (const p of parts) {
            x.globalAlpha = Math.min(1, p.life * 2); x.fillStyle = p.color;
            if (p.text) { x.font = 'bold 20px sans-serif'; x.textAlign = 'center'; x.fillText(p.text, p.x, p.y); }
            else if (p.shard) fill(x, p.color, [[p.x, p.y - p.r * 1.6], [p.x + p.r, p.y + p.r], [p.x - p.r, p.y]]);
            else oval(x, p.color, p.x, p.y, p.r);
        }
        x.globalAlpha = 1;
        x.fillStyle = `rgba(200,40,30,${flash * .35})`; x.fillRect(0, 0, 360, 460);
    }
    function drawBag() {
        x.save(); x.translate(bag, 450); oval(x, '#0005', 0, 2, 46, 7); x.scale(1 + squash * .25, 1 - squash * .2);
        x.lineWidth = 4; x.strokeStyle = '#a87422'; x.beginPath(); x.arc(5, -60, 20, Math.PI, 0); x.stroke();
        for (let k = 0; k < Math.min(score, 4); k++) x.drawImage(toys[k], -36 + k * 14, -78 + (k % 2) * 5, 32, 39);
        fill(x, shade(x, -42, 42, ['#7c100c', '#e13c30', '#a81f18', '#640a07']), [[-42, -55], [42, -55], [33, 0], [-33, 0]]);
        fill(x, '#0003', [[24, -55], [42, -55], [33, 0], [20, 0]]);
        const gold = shade(x, -42, 42, ['#9a6a1e', '#fff0b0', '#c58b2c']);
        fill(x, gold, [[-42, -55], [42, -55], [41, -48], [-41, -48]]); fill(x, gold, [[-34, -8], [34, -8], [33, -3], [-33, -3]]);
        for (let k = 0; k < 3; k++) fill(x, '#1f6b3c', [[0, -44 + k * 8], [9 + k * 4, -30 + k * 8], [-9 - k * 4, -30 + k * 8]]);
        x.fillStyle = '#ffe9a8'; x.font = '12px sans-serif'; x.textAlign = 'center';
        x.fillText('★', 0, -40); x.fillText('❄', -27, -28); x.fillText('❄', 26, -20);
        x.strokeStyle = gold; x.beginPath(); x.arc(-5, -52, 20, Math.PI, 0); x.stroke();
        x.restore();
    }
    function frame(t) {
        const dt = visible ? Math.min((t - (last ?? t)) / 1000, .05) : 0; last = t;
        bag += ((keys.right ? 1 : 0) - (keys.left ? 1 : 0)) * 380 * dt;
        bag = Math.max(42, Math.min(318, bag)); squash = Math.max(0, squash - dt * 5); flash = Math.max(0, flash - dt * 3);
        flakes.forEach(f => { f.y = (f.y + f.r * 25 * dt) % 460; });
        parts = parts.filter(p => { p.vy += 500 * dt; p.x += p.vx * dt; p.y += p.vy * dt; return (p.life -= dt) > 0; });
        if ((wait -= dt) <= 0) {
            // новое место заметно в стороне от прошлого, но так, чтобы пакет успевал
            const step = rand(80, 150) * (Math.random() < .5 ? -1 : 1);
            lastX += lastX + step < 25 || lastX + step > 335 ? -step : step;
            items.push({ x: lastX, y: -30, a: rand(-.5, .5), bottle: Math.random() < .28, kind: Math.floor(Math.random() * kinds.length), toy: Math.floor(Math.random() * toys.length) });
            wait = Math.max(.4, 1.1 - score * .025); // игрушек постепенно становится больше
        }
        items = items.filter(i => {
            i.y += (140 + score * 6) * dt; i.a += dt * (i.bottle ? .7 : 1.5);
            if (lives <= 0) return false;
            if (i.y > 385 && i.y < 430 && Math.abs(i.x - bag) < 48) {
                if (i.bottle) hurt(i);
                else { score++; squash = 1; hud(); burst(i.x, 395, toyList[i.toy][0], 10); label(i.x, 375, '+1', '#ffe9a8'); tone(660, .14, 0, 'sine', .18, 990); tone(1320, .18, .07, 'sine', .08); }
                return false; // объект удаляется — повторного зачёта нет
            }
            if (i.y <= 477) return true;
            if (!i.bottle) hurt(i); // разбившаяся игрушка
            return false;
        });
        draw();
        if (lives > 0) raf = requestAnimationFrame(frame);
        else {
            raf = 0; $('#result').textContent = `Game Over. Очки: ${score}`;
            $('#play').textContent = 'Играть снова'; $('#over').hidden = false;
        }
    }
    $('#play').onclick = () => {
        unlock(); cancelAnimationFrame(raf);
        items = []; parts = []; bag = 180; score = 0; lives = 3; wait = .3; last = null; squash = 0; flash = 0; lastX = 180;
        hud(); $('#over').hidden = true; raf = requestAnimationFrame(frame);
    };
    draw();
    const point = e => { const r = c.getBoundingClientRect(); bag = (e.clientX - r.left) * 360 / r.width; };
    c.onpointermove = point;
    c.onpointerdown = e => { c.setPointerCapture(e.pointerId); point(e); };
    const key = down => e => {
        const k = { ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right' }[e.code];
        if (!k || e.target.id === 'text') return;
        keys[k] = down; if (raf && visible) e.preventDefault();
    };
    addEventListener('blur', () => keys.left = keys.right = false);
    addEventListener('keydown', key(true)); addEventListener('keyup', key(false));
})();

/* ===== ГИРЛЯНДА ===== */
(() => {
    const g = $('#garland'), msg = $('#lightWin');
    ['#ff4136', '#ffb000', '#39d353', '#30a8ff', '#c56bff', '#ff6fb5', '#fff06a'].forEach((color, i) => {
        const b = document.createElement('button');
        b.style.setProperty('--c', color); b.style.setProperty('--t', i * -.3 + 's');
        b.setAttribute('aria-label', 'Лампочка ' + (i + 1));
        b.onclick = () => {
            if (b.classList.contains('on')) return;
            b.classList.add('on');
            unlock(); // щелчок разряда и колокольчик своей ноты
            [2400, 1500, 3100].forEach((f, k) => tone(f, .03, k * .025, 'square', .05));
            const note = [523, 587, 659, 784, 880, 1047, 1175][i];
            tone(note, .9, .06, 'triangle', .2); tone(note * 2.76, .35, .06, 'sine', .05);
            if (!calmMotion) for (let n = 0; n < 8; n++) {
                const s = document.createElement('i'); s.className = 'spark'; b.append(s);
                s.animate([{ transform: `rotate(${n * 45}deg) translateY(0)`, opacity: 1 }, { transform: `rotate(${n * 45}deg) translateY(-42px)`, opacity: 0 }], 500).onfinish = () => s.remove();
            }
            if (g.querySelectorAll('.on').length === g.children.length) { g.classList.add('party'); celebrate(msg, 'Праздник начинается!');[523, 659, 784, 1047, 1319].forEach((f, k) => tone(f, .6, .5 + k * .13, 'triangle', .18)); }
        };
        g.append(b);
    });
    $('#off').onclick = () => { unlock(); tone(320, .35, 0, 'sine', .14, 70); g.classList.remove('party');[...g.children].forEach(b => b.classList.remove('on')); msg.textContent = ''; };
})();

/* ===== ЖЕЛАНИЕ ===== */
(() => {
    const box = $('#box'), form = $('#form'), star = $('#star'), again = $('#again'), msg = $('#wishWin'), input = $('#text');
    box.onclick = () => { if (box.classList.contains('open')) return; box.classList.add('open'); form.hidden = false; };
    form.onsubmit = e => {
        e.preventDefault();
        if (!input.value.trim()) return;
        form.hidden = true; star.hidden = false; input.value = '';
        star.animate([
            { transform: 'translateY(0) scale(.2)', opacity: 0 },
            { transform: 'translateY(-20px) scale(1.4)', opacity: 1, offset: .25 },
            { transform: 'translate(40px,-420px) scale(.2) rotate(360deg)', opacity: 0 }
        ], { duration: calmMotion ? 300 : 3200, easing: 'ease-in' }).onfinish = () => {
            star.hidden = true; again.hidden = false; celebrate(msg, 'Пусть обязательно сбудется!');
        };
    };
    again.onclick = () => { again.hidden = true; msg.textContent = ''; box.classList.remove('open'); };
})();