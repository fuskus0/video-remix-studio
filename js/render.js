// Análisis de fotogramas y dibujo de los tres modos
const Render = (() => {
  const probe = document.createElement('canvas'), pc = probe.getContext('2d', { willReadFrequently: true });
  const mini = document.createElement('canvas');
  let frames = [], cells = [], sig = '', cache = new Map();
  const rnd = (a, b = 0, c = 0) => { const x = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453; return x - Math.floor(x); };
  const bayer = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
  const PIECES = ['♟', '♞', '♝', '♜', '♛', '♚'].map(p => p + '\uFE0E');

  // Compara el color de los 4 cuadrantes de la región con los de cada foto, ya orientada
  function match(T, m, assets, k) {
    const key = T.map(v => v >> 4).join() + m.join();
    let best = cache.get(key);
    if (!best) {
      best = assets.map(a => {
        let d = 0;
        for (let p = 0; p < 4; p++) for (let c = 0; c < 3; c++) d += (T[p * 3 + c] - a.q[m[p] * 3 + c]) ** 2;
        return [d, a];
      }).sort((x, y) => x[0] - y[0]).slice(0, k).map(x => x[1]);
      if (cache.size > 30000) cache.clear();
      cache.set(key, best);
    }
    return best;
  }

  function shape(ctx, kind, s) {
    const h = s / 2; ctx.beginPath();
    if (kind === 'círculo') ctx.arc(0, 0, h, 0, 7);
    else if (kind === 'rombo') { ctx.moveTo(0, -h); ctx.lineTo(h, 0); ctx.lineTo(0, h); ctx.lineTo(-h, 0); }
    else if (kind === 'triángulo') { ctx.moveTo(0, -h); ctx.lineTo(h, h); ctx.lineTo(-h, h); }
    else ctx.rect(-h, -h, s, s);
    ctx.fill();
  }

  function draw(canvas, video, s, assets, time, width) {
    const vw = video.videoWidth, vh = video.videoHeight;
    if (!vw) return;
    const aspect = s.aspect === 'original' ? vw / vh : s.aspect.split(':').reduce((a, b) => a / b);
    const W = Math.round(width / 2) * 2, H = Math.round(W / aspect / 2) * 2;
    if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; sig = ''; }
    const mosaic = s.mode === 'mosaico', inc = s.mode === 'inception', recolor = inc || (mosaic && s.sub === 'recoloreado'), n = mosaic ? +s.per : 1, q = mosaic ? 2 : 1;
    const detail = { 'básica': .6, 'equilibrada': 1, 'detallada': 1.6 }[s.precision];
    let base = mosaic || inc ? s.comps : s.cols;
    if (s.mode === 'píxel' && s.pixel > 0) base = 1280 / s.pixel;
    const bc = Math.max(4, Math.round(base * detail));
    const br = s.rows > 0 ? Math.round(s.rows * detail) : Math.max(3, Math.round(bc / (inc ? 1 : aspect)));
    const cols = bc * n, rows = br * n;
    const ctx = canvas.getContext('2d');
    const key = [s.mode, cols, rows, W, H].join();
    if (key !== sig) { sig = key; cells = []; ctx.fillStyle = s.bg; ctx.fillRect(0, 0, W, H); }

    if (mosaic && !recolor && assets.length < 20) {
      ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.fillStyle = '#fff'; ctx.textAlign = 'center';
      ctx.font = `${W / 32}px system-ui`; ctx.fillText(`Activa al menos 20 imágenes (llevas ${assets.length})`, W / 2, H / 2);
      return;
    }
    if (inc) {
      mini.width = 192; mini.height = Math.round(192 / aspect);
      const mw = Math.min(vw, vh * aspect);
      mini.getContext('2d').drawImage(video, (vw - mw) / 2, (vh - mw / aspect) / 2, mw, mw / aspect, 0, 0, mini.width, mini.height);
    }
    probe.width = cols * q; probe.height = rows * q;
    const sw = Math.min(vw, vh * aspect), sh = sw / aspect;
    pc.filter = `brightness(${s.brightness}%) contrast(${s.contrast}%)`;
    pc.imageSmoothingQuality = 'high';
    pc.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, cols * q, rows * q);
    const px = pc.getImageData(0, 0, cols * q, rows * q).data;

    ctx.globalAlpha = s.anim === 'fundido' ? 1 - .85 * s.intensity : 1;
    ctx.fillStyle = s.bg; ctx.fillRect(0, 0, W, H);
    ctx.globalAlpha = 1;
    const m = s.margin * W / 1280, cw = (W - 2 * m) / cols, ch = (H - 2 * m) / rows;
    const gap = s.gap * W / 1280, size = Math.max(1, Math.min(cw, ch) - gap);
    const tick = s.every > 0 ? Math.floor(time * 30 / s.every) : 0;
    let pool = assets;
    if (mosaic && s.distinct > 0 && s.distinct < assets.length)
      pool = Array.from({ length: s.distinct }, (_, j) => assets[Math.floor(j * assets.length / s.distinct)]);
    const poolKey = `${s.distinct},${s.variety}`;
    if (cache.poolKey !== poolKey) { cache.clear(); cache.poolKey = poolKey; }
    const types = PIECES.filter((_, j) => s['p' + j]);

    for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
      const i = y * cols + x, T = [];
      for (let j = 0; j < q * q; j++) {
        const o = ((y * q + (j >> 1)) * cols * q + x * q + j % q) * 4;
        T.push(px[o], px[o + 1], px[o + 2]);
      }
      const avg = c => T.reduce((t, v, j) => j % 3 === c ? t + v : t, 0) / (q * q);
      const r = avg(0), g = avg(1), b = avg(2);
      let l = (.299 * r + .587 * g + .114 * b) / 255; if (s.invert) l = 1 - l;
      const X = m + x * cw, Y = m + y * ch;

      // Orientación (antes de elegir foto, para comparar tal como se verá)
      const t = s.changing ? tick : 0;
      let angle = 0, fx = 1, fy = 1, dx = 0, dy = 0;
      if (s.rotation === 'fija') angle = s.maxAngle;
      else if (s.rotation !== 'ninguna') angle = rnd(i, s.rotation === 'cambiante' ? tick : t, 1) * s.maxAngle;
      if (s.rightAngles) angle = Math.round(angle / 90) * 90;
      if (s.rotation === 'progresiva') angle += time * s.speed;
      if (s.flipH && rnd(i, t, 2) > .5) fx = -1;
      if (s.flipV && rnd(i, t, 3) > .5) fy = -1;

      let item = null, over = null, color = `rgb(${r | 0},${g | 0},${b | 0})`, scale = s.scale / 100, id;
      if (s.mode === 'ajedrez') {
        ctx.fillStyle = (x + y) % 2 ? s.boardA : s.boardB;
        ctx.fillRect(X, Y, cw - gap + .5, ch - gap + .5);
        const list = types.length ? types : [PIECES[0]];
        const piece = list[Math.min(list.length - 1, Math.floor(Math.abs(l - .5) * 2 * list.length))];
        color = l > .5 ? '#ffffff' : '#000000';
        if (s.custom && assets.length) item = assets[Math.round(l * (assets.length - 1))];
        id = color + piece + (item ? item.id : '');
        item = item || { char: piece };
      } else if (mosaic) {
        if (pool.length) {
          let map = [0, 1, 2, 3];
          if (fx < 0) map = [map[1], map[0], map[3], map[2]];
          if (fy < 0) map = [map[2], map[3], map[0], map[1]];
          for (let k = ((Math.round(angle / 90) % 4) + 4) % 4; k > 0; k--) map = [map[2], map[0], map[3], map[1]];
          const best = match(T, map, pool, s.variety);
          const pick = Math.floor(rnd(i, tick, 7) * best.length);
          item = best[pick];
          if (s.fusion > 0) over = best[(pick + 1) % best.length];
        }
        id = item ? item.id : color;
      } else if (inc) {
        item = s.minis === 'momentos distintos' && frames.length ? { img: frames[Math.floor(rnd(i, tick, 8) * frames.length)] } : { img: mini };
        id = color;
      } else {
        const d = s.dither ? (bayer[(y % 4) * 4 + x % 4] / 16 - .5) : 0;
        const step = (v, k) => Math.round(Math.min(1, Math.max(0, v + d / k)) * k) / k;
        if (s.palette === 'blanco y negro') color = step(l, 1) ? '#fff' : '#000';
        else if (s.palette === 'grises') color = `hsl(0 0% ${step(l, 5) * 100}%)`;
        else if (s.palette === 'consola') color = ['#0f380f', '#306230', '#8bac0f', '#9bbc0f'][step(l, 3) * 3];
        else if (s.dither) color = `rgb(${step(r / 255, 4) * 255},${step(g / 255, 4) * 255},${step(b / 255, 4) * 255})`;
        if (s.custom && assets.length) item = assets[Math.round(l * (assets.length - 1))];
        id = color + (item ? item.id : '');
      }

      let c = cells[i];
      if (!c) c = cells[i] = { id, t: -9 };
      else if (c.id !== id) { c.id = id; c.t = time; }
      const age = s.sync ? time - c.t : (time + rnd(i)) % 1;
      const k = (1 - Math.min(1, Math.max(0, age) / .35)) * s.intensity;
      const a = s.anim === 'aleatoria' ? ['rotación', 'escala', 'desplazamiento', 'saltos'][Math.floor(rnd(i, c.t) * 4)] : s.anim;
      if (a === 'rotación') angle += k * 180;
      if (a === 'escala') scale *= 1 - k * .9;
      if (a === 'desplazamiento') dx = k * cw;
      if (a === 'saltos') dy = -Math.abs(Math.sin(k * 9)) * ch * .4;
      dx += (rnd(i, t, 4) - .5) * s.jitter * cw; dy += (rnd(i, t, 5) - .5) * s.jitter * ch;
      scale *= 1 + rnd(i, t, 6) * s.zoom;

      ctx.save();
      ctx.translate(X + (cw - gap) / 2 + dx, Y + (ch - gap) / 2 + dy);
      ctx.rotate(angle * Math.PI / 180); ctx.scale(fx * scale, fy * scale);
      const alpha = s.opacity / 100 * (a === 'fundido' ? 1 - k : 1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      if (item && item.img) {
        // En Image Mode se amplía la foto girada para que no queden huecos
        const rad = angle * Math.PI / 180;
        const tile = mosaic || inc;
        const grow = tile ? (Math.abs(Math.cos(rad)) + Math.abs(Math.sin(rad))) * (1 + s.overlap / 100) : 1;
        const w = (tile ? cw - gap + .5 : size) * grow, h = (tile ? ch - gap + .5 : size) * grow;
        // Recoloreado: color de la zona debajo y la imagen encima, tenue, para que se siga reconociendo
        if (recolor) { ctx.fillRect(-w / 2, -h / 2, w, h); ctx.globalAlpha = alpha * s.keep / 100; }
        ctx.drawImage(item.img, -w / 2, -h / 2, w, h);
        if (over) {
          ctx.globalAlpha = alpha * s.fusion / 100; ctx.globalCompositeOperation = s.blend;
          ctx.drawImage(over.img, -w / 2, -h / 2, w, h);
          ctx.globalCompositeOperation = 'source-over';
        }
        if (s.tint > 0 && !recolor && s.mode !== 'ajedrez') {
          ctx.globalAlpha = alpha * s.tint / 100;
          ctx.fillRect(-w / 2, -h / 2, w, h);
        }
      } else if (item) {
        ctx.font = `${size}px "Segoe UI Symbol","Noto Sans Symbols2",serif`;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.strokeStyle = l > .5 ? '#000' : '#fff'; ctx.lineWidth = size / 30;
        ctx.strokeText(item.char, 0, 0); ctx.fillText(item.char, 0, 0);
      } else shape(ctx, s.shape, size);
      ctx.restore();
      if (s.grid && x % n === 0 && y % n === 0) { ctx.strokeStyle = '#8886'; ctx.strokeRect(X, Y, cw * n, ch * n); }
    }
  }
  return { draw, setFrames: f => frames = f, reset: () => { sig = ''; cache.clear(); } };
})();
