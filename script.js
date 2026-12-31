const $ = id => document.getElementById(id), video = $('src'), out = $('out');
// [clave, etiqueta, valor inicial, opciones o [mín, máx], modos]
const SCHEMA = [
  'Cuadrícula',
  ['cols', 'Columnas', 48, [8, 160], ['ajedrez', 'píxel']], ['sub', 'Submodo', 'original', ['original', 'recoloreado'], ['mosaico']],
  ['minis', 'Miniaturas', 'fotograma actual', ['fotograma actual', 'momentos distintos'], ['inception']],
  ['comps', 'Composiciones por fila', 16, [4, 64], ['mosaico', 'inception']],
  ['keep', 'Visibilidad de la imagen %', 35, [10, 100], ['inception']],
  ['style', 'Color (recoloreado)', 'colores del vídeo', ['colores del vídeo', 'neón', 'rojo', 'verde', 'azul', 'dorado', 'rosa'], ['mosaico']],
  ['glow', 'Brillo % (recoloreado)', 0, [0, 100], ['mosaico']],
  ['per', 'Fotos por composición', '3', ['1', '2', '3', '4', '5'], ['mosaico']],
  ['pixel', 'Tamaño píxel (0 = columnas)', 0, [0, 64], ['píxel']], ['rows', 'Filas (0 = auto)', 0, [0, 120]],
  ['precision', 'Precisión', 'equilibrada', ['básica', 'equilibrada', 'detallada']],
  ['aspect', 'Proporción', 'original', ['original', '16:9', '4:3', '1:1', '9:16']],
  ['gap', 'Separación', 0, [0, 12]], ['margin', 'Margen', 0, [0, 80]],
  ['bg', 'Fondo', '#000000'], ['grid', 'Ver cuadrícula', false],
  'Imagen',
  ['brightness', 'Luminosidad', 100, [30, 200]], ['contrast', 'Contraste', 120, [30, 300]],
  ['invert', 'Invertir tonos', false, null, ['ajedrez', 'píxel', 'líneas']],
  'Modo',
  ['linestyle', 'Color de las líneas', 'blanco y negro', ['blanco y negro', 'colores'], ['líneas']],
  ['lines', 'Número de líneas', 1200, [100, 4000], ['líneas']], ['ldetail', 'Detalle', '160', ['96', '160', '224'], ['líneas']],
  ['thick', 'Grosor %', 120, [40, 300], ['líneas']], ['lalpha', 'Opacidad de línea %', 65, [15, 100], ['líneas']],
  ...['Peones', 'Caballos', 'Alfiles', 'Torres', 'Reinas', 'Reyes'].map((n, i) => ['p' + i, n, true, null, ['ajedrez']]),
  ['boardA', 'Casilla 1', '#769656', null, ['ajedrez']], ['boardB', 'Casilla 2', '#b8b89a', null, ['ajedrez']],
  ['custom', 'Usar mis imágenes', false, null, ['ajedrez', 'píxel']],
  ['distinct', 'Fotos distintas (0 = todas)', 0, [0, 1000], ['mosaico']],
  ['variety', 'Variedad', 4, [1, 30], ['mosaico']],
  ['tint', 'Fidelidad (teñido) %', 35, [0, 100], ['mosaico', 'píxel']],
  ['fusion', 'Fusión de 2.ª foto %', 0, [0, 100], ['mosaico']],
  ['blend', 'Mezcla', 'source-over', ['source-over', 'multiply', 'screen', 'overlay', 'soft-light'], ['mosaico']],
  ['overlap', 'Superposición %', 0, [0, 100], ['mosaico']],
  ['shape', 'Forma', 'cuadrado', ['cuadrado', 'círculo', 'rombo', 'triángulo'], ['píxel']],
  ['palette', 'Paleta', 'original', ['original', 'blanco y negro', 'grises', 'consola'], ['píxel']],
  ['dither', 'Dithering', false, null, ['píxel']],
  'Transformaciones',
  ['rotation', 'Rotación', 'ninguna', ['ninguna', 'fija', 'aleatoria', 'cambiante', 'progresiva']],
  ['maxAngle', 'Ángulo máximo', 360, [0, 360]], ['rightAngles', 'Solo pasos de 90°', false],
  ['every', 'Sustituir cada (f a 30)', 6, [1, 60]],
  ['changing', 'Cambiar transformaciones', false], ['speed', 'Giro progresivo °/s', 45, [0, 360]], ['zoom', 'Zoom aleatorio', 0, [0, 1]],
  ['flipH', 'Espejo horizontal', false], ['flipV', 'Espejo vertical', false],
  ['scale', 'Tamaño %', 100, [20, 250]], ['opacity', 'Opacidad %', 100, [10, 100]],
  ['jitter', 'Desorden', 0, [0, 1]],
  ['saturation', 'Saturación imágenes', 100, [0, 250]], ['light', 'Luz imágenes', 100, [30, 200]],
  ['crop', 'Recorte (zoom)', 1, [1, 3]],
  'Animación',
  ['anim', 'Tipo', 'instantánea', ['instantánea', 'fundido', 'rotación', 'escala', 'desplazamiento', 'saltos', 'aleatoria']],
  ['intensity', 'Intensidad', .6, [0, 1]], ['sync', 'Seguir cambios del vídeo', true],
];
const S = { mode: 'mosaico', fps: '30' };
SCHEMA.forEach(d => { if (d.map) S[d[0]] = d[2]; });
let file = null, assets = [], dirty = true, recorder = null, cancelled = false;
const say = t => $('status').textContent = t;
const redraw = () => dirty = true;

function buildSettings() {
  const box = $('settings'); box.innerHTML = '';
  for (const d of SCHEMA) {
    if (!d.map) { box.insertAdjacentHTML('beforeend', `<h2>${d}</h2>`); continue; }
    const [k, name, def, opt, modes] = d;
    if (modes && !modes.includes(S.mode)) continue;
    if (S.mode === 'líneas' && !modes && !['aspect', 'brightness', 'contrast'].includes(k)) continue;
    const label = document.createElement('label'); label.textContent = name;
    const select = typeof def === 'string' && opt;
    const el = document.createElement(select ? 'select' : 'input');
    if (select) opt.forEach(o => el.add(new Option(o)));
    else el.type = typeof def === 'boolean' ? 'checkbox' : opt ? 'range' : 'color';
    if (el.type === 'range') { [el.min, el.max] = opt; el.step = opt[1] <= 3 ? .05 : 1; }
    if (el.type === 'checkbox') el.checked = S[k]; else el.value = S[k];
    el.oninput = () => {
      S[k] = el.type === 'checkbox' ? el.checked : el.type === 'range' ? +el.value : el.value;
      el.title = S[k];
      // Al recolorear, fotos grandes para que se vean
      if (k === 'sub' && S.sub === 'recoloreado') { S.per = '1'; S.comps = 24; buildSettings(); }
      if (['saturation', 'light', 'crop'].includes(k)) assets.forEach(prepare), Render.reset();
      redraw();
    };
    el.title = S[k]; label.append(el); box.append(label);
  }
  box.querySelectorAll('h2').forEach(h => { if (!h.nextElementSibling || h.nextElementSibling.tagName === 'H2') h.remove(); });
  $('modes').innerHTML = '';
  for (const m of ['ajedrez', 'píxel', 'mosaico', 'inception', 'líneas']) {
    const b = document.createElement('button');
    b.textContent = { ajedrez: 'Chess Mode', 'píxel': 'Pixel Mode', mosaico: 'Image Mode', inception: 'Inception Mode', 'líneas': 'Lines Mode' }[m];
    b.className = m === S.mode ? 'on' : '';
    b.onclick = () => { if (recorder) return; S.mode = m; buildSettings(); redraw(); };
    $('modes').append(b);
  }
}

// Solo se guarda en memoria una miniatura de 128 px de cada imagen
function prepare(a) {
  const c = a.img || document.createElement('canvas'); c.width = c.height = 128;
  const x = c.getContext('2d'), side = Math.min(a.bmp.width, a.bmp.height) / S.crop;
  x.filter = `saturate(${S.saturation}%) brightness(${S.light}%)`;
  x.drawImage(a.bmp, (a.bmp.width - side) / 2, (a.bmp.height - side) / 2, side, side, 0, 0, 128, 128);
  const d = x.getImageData(0, 0, 128, 128).data; let r = 0, g = 0, b = 0, n = 0;
  for (let i = 0; i < d.length; i += 16) { const w = d[i + 3] / 255; r += d[i] * w; g += d[i + 1] * w; b += d[i + 2] * w; n += w; }
  const s = document.createElement('canvas'); s.width = s.height = 2;
  const sx = s.getContext('2d'); sx.drawImage(c, 0, 0, 2, 2);
  const q = [...sx.getImageData(0, 0, 2, 2).data].filter((_, i) => i % 4 < 3);
  Object.assign(a, { q, img: c, r: r / (n || 1), g: g / (n || 1), b: b / (n || 1) });
}
async function load(rec) {
  const full = await createImageBitmap(rec.blob), k = Math.min(1, 256 / Math.max(full.width, full.height));
  const bmp = await createImageBitmap(full, { resizeWidth: Math.max(1, full.width * k | 0), resizeHeight: Math.max(1, full.height * k | 0) });
  full.close();
  const a = { ...rec, bmp }; prepare(a); return a;
}
const record = a => ({ id: a.id, name: a.name, blob: a.blob, on: a.on });
const active = () => assets.filter(a => a.on).sort((a, b) => (a.r + a.g + a.b) - (b.r + b.g + b.b));
let used = [];
function showLib() {
  used = active(); redraw(); Render.reset();
  const q = $('search').value.toLowerCase(); $('lib').innerHTML = '';
  for (const a of assets.filter(a => a.name.toLowerCase().includes(q))) {
    const d = document.createElement('div'); d.className = 'th' + (a.on ? ' on' : ''); d.title = a.name;
    const im = new Image(); im.src = a.img.toDataURL();
    const del = document.createElement('button'); del.textContent = '×';
    del.onclick = async e => { e.stopPropagation(); await DB.del('assets', a.id); assets = assets.filter(z => z !== a); showLib(); };
    let timer;
    d.onclick = e => { if (e.detail > 1) return; timer = setTimeout(() => { a.on = !a.on; DB.put('assets', record(a)); showLib(); }, 250); };
    d.ondblclick = () => { clearTimeout(timer); const n = prompt('Nombre', a.name); if (n) { a.name = n; DB.put('assets', record(a)); showLib(); } };
    d.append(im, del); $('lib').append(d);
  }
}
async function importImages(files) {
  let bad = 0, n = 0;
  for (const f of files) {
    try {
      const a = await load({ id: crypto.randomUUID(), name: f.name, blob: f, on: true });
      await DB.put('assets', record(a)); assets.push(a);
    } catch { bad++; }
    say(`Importando ${++n} de ${files.length}`);
  }
  showLib(); say(`${n - bad} imágenes importadas` + (bad ? `, ${bad} no se pudieron leer o guardar.` : '.'));
}

// Toma 40 momentos del vídeo con un reproductor aparte, para no mover la previsualización
let framesReady = Promise.resolve();
async function grabFrames(url) {
  const v = document.createElement('video'), list = []; v.muted = true; v.preload = 'auto';
  const wait = ev => new Promise((ok, ko) => { v.addEventListener(ev, ok, { once: true }); v.onerror = ko; });
  const loaded = wait('loadeddata'); v.src = url; await loaded;
  for (let i = 0; i < 40 && url === video.src; i++) {
    const seeked = wait('seeked'); v.currentTime = v.duration * (i + .5) / 40; await seeked;
    const c = document.createElement('canvas'); c.width = 192; c.height = Math.round(192 * v.videoHeight / v.videoWidth);
    c.getContext('2d').drawImage(v, 0, 0, c.width, c.height); list.push(c);
  }
  if (url === video.src) { Render.setFrames(list); redraw(); }
}
function openVideo(f) {
  if (!f || recorder) return;
  file = f;
  URL.revokeObjectURL(video.src); video.src = URL.createObjectURL(f);
  Render.setFrames([]); framesReady = grabFrames(video.src).catch(() => {});
  video.onloadeddata = () => { Render.reset(); $('to').value = video.duration.toFixed(2); redraw(); say(`${f.name}: ${video.videoWidth}×${video.videoHeight}`); };
  video.onerror = () => say('Tu navegador no puede decodificar este vídeo. Prueba con MP4 (H.264) o WebM.');
}
const combo = document.createElement('canvas');
function compose() {
  if ($('kind').value !== 'both') return;
  const vert = $('layout').value === 'v', w = out.width, h = out.height;
  const cw = vert ? w : w * 2, ch = vert ? h * 2 : h;
  if (combo.width !== cw || combo.height !== ch) { combo.width = cw; combo.height = ch; }
  const c = combo.getContext('2d'), sw = Math.min(video.videoWidth, video.videoHeight * w / h), sh = sw * h / w;
  c.drawImage(video, (video.videoWidth - sw) / 2, (video.videoHeight - sh) / 2, sw, sh, 0, 0, w, h);
  c.drawImage(out, vert ? 0 : w, vert ? h : 0);
}
function loop() {
  if (!recorder && video.readyState >= 2 && !video.seeking && (dirty || !video.paused)) {
    Render.draw(out, video, S, used, video.currentTime, 960); dirty = false;
  }
  if (video.duration) {
    $('seek').value = video.currentTime / video.duration;
    $('time').textContent = `${video.currentTime.toFixed(2)} / ${video.duration.toFixed(2)}`;
  }
  $('play').textContent = video.paused ? 'Reproducir' : 'Pausa';
  requestAnimationFrame(loop);
}

const seekTo = t => new Promise(ok => {
  if (Math.abs(video.currentTime - t) < .001) return ok();
  video.addEventListener('seeked', ok, { once: true }); video.currentTime = t;
});
const dataURL = blob => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(blob); });
let pid = crypto.randomUUID();
const project = () => ({ id: pid, name: $('pname').value, settings: { ...S }, selected: assets.filter(a => a.on).map(a => a.id) });
function apply(p) {
  pid = p.id; $('pname').value = p.name; Object.assign(S, p.settings); if (S.mode === 'objetos') S.mode = 'mosaico';
  assets.forEach(a => { a.on = p.selected.includes(a.id); DB.put('assets', record(a)); });
  assets.forEach(prepare); buildSettings(); showLib();
}
async function listProjects() {
  const all = await DB.all('projects'), sel = $('plist');
  sel.innerHTML = ''; sel.add(new Option('Abrir proyecto…', ''));
  all.forEach(p => sel.add(new Option(p.name, p.id)));
  sel.onchange = () => { const p = all.find(p => p.id === sel.value); if (p) apply(p); };
}
const save = async () => { await DB.put('projects', project()); await listProjects(); say('Proyecto guardado.'); };

$('videoFile').onchange = e => openVideo(e.target.files[0]);
$('imgFiles').onchange = e => importImages([...e.target.files]);
addEventListener('dragover', e => e.preventDefault());
addEventListener('drop', e => {
  e.preventDefault(); const f = [...e.dataTransfer.files];
  openVideo(f.find(x => x.type.startsWith('video/')));
  const imgs = f.filter(x => x.type.startsWith('image/')); if (imgs.length) importImages(imgs);
});
$('search').oninput = showLib;
for (const [id, on] of [['selAll', true], ['selNone', false]]) $(id).onclick = () => { assets.forEach(a => { a.on = on; DB.put('assets', record(a)); }); showLib(); };
$('delAll').onclick = async () => {
  if (recorder || !assets.length || !confirm(`¿Eliminar las ${assets.length} imágenes? Los proyectos guardados que las usen se quedarán sin ellas.`)) return;
  for (const a of assets) await DB.del('assets', a.id);
  assets = []; $('search').value = ''; $('imgFiles').value = ''; showLib(); say('Biblioteca vaciada.');
};
$('play').onclick = () => { if (!recorder) video.paused ? video.play() : video.pause(); };
const step = n => { if (recorder) return; video.pause(); video.currentTime += n / +S.fps; };
$('prev').onclick = () => step(-1); $('next').onclick = () => step(1);
$('seek').oninput = e => { if (!recorder && video.duration) video.currentTime = e.target.value * video.duration; };
video.onseeked = redraw;
$('vol').oninput = e => video.volume = e.target.value;
$('rate').onchange = e => { if (!recorder) video.playbackRate = +e.target.value; };
$('only').onclick = () => $('only').classList.toggle('on', $('stage').classList.toggle('only'));
$('full').onclick = () => $('stage').requestFullscreen?.();
$('export').onclick = startExport;
$('cancel').onclick = () => cancelled = true;
$('fps').onchange = e => S.fps = e.target.value;
$('quality').onchange = e => { if (e.target.value) $('mbps').value = e.target.value; };
$('psave').onclick = save;
$('pdup').onclick = () => { pid = crypto.randomUUID(); $('pname').value += ' (copia)'; save(); };
$('pdel').onclick = async () => { if (confirm('¿Borrar este proyecto guardado?')) { await DB.del('projects', pid); listProjects(); } };
$('pexp').onclick = async () => {
  const data = { ...project(), assets: await Promise.all(assets.filter(a => a.on).map(async a => ({ id: a.id, name: a.name, data: await dataURL(a.blob) }))) };
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }));
  link.download = data.name + '.json'; link.click();
};
$('pimp').onchange = async e => {
  try {
    const p = JSON.parse(await e.target.files[0].text());
    for (const x of p.assets) {
      if (assets.some(a => a.id === x.id)) continue;
      const a = await load({ id: x.id, name: x.name, blob: await (await fetch(x.data)).blob(), on: true });
      await DB.put('assets', record(a)); assets.push(a);
    }
    apply(p); await save();
  } catch { say('El archivo no es un proyecto válido.'); }
};
buildSettings(); loop();
(async () => {
  for (const r of await DB.all('assets')) { try { assets.push(await load(r)); } catch {} }
  showLib(); await listProjects();
})().catch(() => say('No se puede usar el almacenamiento local: los recursos no se conservarán.'));
