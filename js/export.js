// Exportación fotograma a fotograma a MP4 (H.264 + AAC) o WebM (VP8/VP9 + Opus)
const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

async function startExport() {
  const M = Mediabunny, a = +$('from').value, b = Math.min(+$('to').value, video.duration);
  const mp4 = $('fmt').value === 'mp4', both = $('kind').value === 'both';
  if (recorder || !file) return say('Abre un vídeo antes de exportar.');
  if (!(b > a)) return say('El intervalo no es válido.');
  if (S.mode === 'mosaico' && S.sub === 'original' && used.length < 20) return say('El submodo original necesita al menos 20 imágenes activas.');
  const fps = +$('fps').value, bitrate = $('mbps').value * 1e6, p = +($('res').value || $('custom').value);
  const asp = S.aspect === 'original' ? video.videoWidth / video.videoHeight : S.aspect.split(':').reduce((x, y) => x / y);
  const width = Math.round((asp >= 1 ? p * asp : p) / 2) * 2, total = Math.max(1, Math.round((b - a) * fps));
  const name = `${$('pname').value}-${both ? 'comparacion' : 'resultado'}.${mp4 ? 'mp4' : 'webm'}`;
  recorder = true; cancelled = false; $('export').disabled = true; $('cancel').disabled = false;
  let output, input, writable;
  try {
    // Vídeos de más de 2 minutos: se escribe directamente en disco para no llenar la memoria
    if (b - a > 120 && window.showSaveFilePicker)
      writable = await (await showSaveFilePicker({ suggestedName: name })).createWritable();
    video.pause(); say('Fase 1 de 3: preparando codificadores');
    const seek = async t => { await seekTo(Math.min(t, video.duration - .001)); };
    const frame = async i => {
      await seek(a + (i + .5) / fps);
      Render.draw(out, video, S, used, video.currentTime, width); compose();
    };
    await framesReady; Render.reset(); await frame(0);
    const canvas = both ? combo : out, vcodec = mp4 ? 'avc' : 'vp8';
    if (!await M.canEncodeVideo(vcodec, { width: canvas.width, height: canvas.height, bitrate }))
      throw new Error(`este navegador no codifica ${vcodec} a ${canvas.width}×${canvas.height}. Prueba menor resolución, Chrome o Edge.`);
    const target = writable ? new M.StreamTarget(writable, { chunked: true }) : new M.BufferTarget();
    output = new M.Output({ format: mp4 ? new M.Mp4OutputFormat({ fastStart: writable ? false : 'in-memory' }) : new M.WebMOutputFormat(), target });
    const vs = new M.CanvasSource(canvas, { codec: vcodec, bitrate });
    output.addVideoTrack(vs, { frameRate: fps });

    let sound, buffers, pending, written = 0;
    if ($('audio').checked) {
      input = new M.Input({ formats: M.ALL_FORMATS, source: new M.BlobSource(file) });
      const track = await input.getPrimaryAudioTrack();
      if (track) {
        if (!await track.canDecode()) throw new Error('no se puede leer el audio. Desactiva "Incluir audio".');
        const codec = mp4 ? 'aac' : 'opus';
        if (mp4 && !await M.canEncodeAudio('aac')) MediabunnyAacEncoder.registerAacEncoder();
        sound = new M.AudioBufferSource({ codec, bitrate: 160000 });
        output.addAudioTrack(sound);
        buffers = new M.AudioBufferSink(track).buffers(a, b);
      }
    }
    await output.start();

    // Añade audio hasta el instante "limit" (relativo al inicio), recortando los bordes
    const addAudio = async limit => {
      while (sound && written < limit) {
        pending = pending || (await buffers.next()).value;
        if (!pending) break;
        const { buffer, timestamp } = pending, rate = buffer.sampleRate;
        if (timestamp - a >= limit) break;
        const gap = Math.round((timestamp - a - written) * rate);
        if (gap > 1) { // silencio si la pista empieza más tarde
          await sound.add(new AudioBuffer({ length: gap, sampleRate: rate, numberOfChannels: buffer.numberOfChannels }));
          written += gap / rate;
        }
        const from = Math.max(0, Math.round((a + written - timestamp) * rate));
        const to = Math.min(buffer.length, Math.round((b - timestamp) * rate));
        if (to > from) {
          const cut = new AudioBuffer({ length: to - from, sampleRate: rate, numberOfChannels: buffer.numberOfChannels });
          for (let c = 0; c < buffer.numberOfChannels; c++) cut.copyToChannel(buffer.getChannelData(c).subarray(from, to), c);
          await sound.add(cut); written += cut.duration;
        }
        pending = null;
      }
    };

    const start = performance.now();
    for (let i = 0; i < total && !cancelled; i++) {
      if (i) await frame(i);
      await vs.add(i / fps, 1 / fps);
      await addAudio(Math.min(b - a, (i + 1) / fps));
      const done = (i + 1) / total, spent = (performance.now() - start) / 1000;
      $('prog').value = done;
      say(`Fase 2 de 3: codificando ${Math.floor(done * 100)} % · transcurrido ${clock(spent)} · quedan ~${clock(spent / done - spent)}`);
    }
    if (cancelled) { await output.cancel(); await writable?.abort?.().catch(() => {}); $('prog').value = 0; return say('Exportación cancelada.'); }
    say('Fase 3 de 3: cerrando el archivo');
    await output.finalize();
    if (!writable) {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([target.buffer], { type: mp4 ? 'video/mp4' : 'video/webm' }));
      link.download = name; link.click();
    }
    say(`Exportado: ${name}`);
  } catch (e) {
    await output?.cancel().catch(() => {}); await writable?.abort?.().catch(() => {});
    say('No se pudo exportar: ' + e.message); console.error(e);
  } finally {
    input?.dispose(); recorder = false; $('export').disabled = false; $('cancel').disabled = true; redraw();
  }
}
