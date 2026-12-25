# Video Remix Studio
## Ejecutar
Descomprime y abre `index.html` en Chrome o Edge. Si el navegador limita el almacenamiento en `file://`:
`python -m http.server` dentro de la carpeta y entra en http://localhost:8000
Sin dependencias externas; nada se sube a Internet.

## Uso
1. Abrir vídeo. 2. Elegir modo. 3. Importar imágenes (Image Mode; opcionales en ajedrez y píxel).
4. Ajustar. 5. Exportar.

## Modos y exportación
Chess, Pixel e Image Mode. En Image Mode cada composición usa de 1 a 25 fotos, elegidas comparando el color de sus 4 cuadrantes.
Exporta "Original + Resultado" (lado a lado o arriba/abajo; el ancho elegido es el de cada panel) o "Solo resultado".

## Exportación MP4
H.264 + AAC, fotograma a fotograma con WebCodecs (no graba en tiempo real). WebM usa VP8 + Opus.
Requiere un Chrome o Edge reciente. Resolución = lado corto de cada panel.
Vídeos de más de 2 minutos: se pide dónde guardar y se escribe directamente en disco.

## Bibliotecas (carpeta lib, licencia MPL-2.0)
- Mediabunny 1.66.5: lee el audio y crea los archivos MP4/WebM.
- @mediabunny/aac-encoder 1.66.5: codifica AAC cuando el navegador no puede.
Se usan en lugar de FFmpeg.wasm: pesan menos y funcionan abriendo index.html.

## Probado
En Chromium para Linux, con un clip sintético de 3 s: MP4 combinado y solo resultado, con y sin audio,
inicio en 0,5 s y WebM. No probado en Windows, con vídeos largos, 1080p/60 FPS, cancelación ni móvil.

## Modos nuevos
- Image Mode, submodo original: mínimo 20 imágenes. Submodo recoloreado: desde 1; "Visibilidad" equilibra reconocer la imagen frente a parecerse al vídeo.
- Inception Mode: el vídeo hecho con miniaturas de sí mismo (fotograma actual o 40 momentos distintos).

## Publicar en GitHub Pages
1. Crea un repositorio y sube el contenido del ZIP descomprimido (index.html en la raíz).
2. Settings → Pages → Source: Deploy from a branch → main, carpeta /(root) → Save.
3. En unos minutos estará en https://TU_USUARIO.github.io/NOMBRE_REPOSITORIO/

## Limitaciones
- El vídeo de origen debe poder reproducirse en el navegador; su audio debe poder decodificarse.
- No incluye: asignación manual de imágenes a casillas, ajustes por imagen individual, ajustes por fotograma,
  colecciones, filtro por tipo, Web Workers/OffscreenCanvas, caché de fotogramas ni transición personalizada.
- El análisis usa color y luminosidad medios por celda; no detecta formas ni bordes.
- "Recursos utilizados" en un proyecto = las imágenes activas.
