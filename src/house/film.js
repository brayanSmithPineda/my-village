import { savePhoto } from '../memories';

// Copy directly after drawing WebGL, before the browser clears its back buffer.
export function copy(frame, target) {
  const { source, x, y, w, h } = frame;
  const scale = source.width / source.clientWidth;
  const width = Math.min(w, (h * target.width) / target.height),
    height = (width * target.height) / target.width;
  target
    .getContext('2d')
    .drawImage(
      source,
      (x - width / 2) * scale,
      (y - height / 2) * scale,
      width * scale,
      height * scale,
      0,
      0,
      target.width,
      target.height,
    );
}
export function photograph(frame, id) {
  const image = document.createElement('canvas');
  image.width = 320;
  image.height = 240;
  copy(frame, image);
  try {
    savePhoto(id, image.toDataURL('image/jpeg', 0.78));
  } catch {
    /* Storage may be disabled. */
  }
}
export function record(frame, onError) {
  const type = ['video/webm;codecs=vp8', 'video/webm', 'video/mp4'].find((t) => window.MediaRecorder?.isTypeSupported(t));
  if (!type) throw Error('Video export unavailable');
  const canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d');
  canvas.width = canvas.height = 800;
  const stream = canvas.captureStream(24);
  const recorder = new MediaRecorder(stream, { mimeType: type });
  const chunks = [];
  let save = false;
  recorder.ondataavailable = (e) => {
    if (e.data.size) chunks.push(e.data);
  };
  recorder.onerror = onError;
  recorder.onstop = () => {
    stream.getTracks().forEach((t) => t.stop());
    if (!save) return;
    if (!chunks.length) return onError();
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(chunks, { type }));
    link.download = 'my-village.' + (type.includes('webm') ? 'webm' : 'mp4');
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
  recorder.start();
  return {
    draw(label) {
      copy(frame(), canvas);
      ctx.fillStyle = '#111827bf';
      ctx.fillRect(0, 728, 800, 72);
      ctx.fillStyle = 'white';
      ctx.font = 'bold 28px system-ui';
      ctx.fillText(label, 30, 775);
    },
    stop(download = false) {
      save = download;
      if (recorder.state !== 'inactive') recorder.stop();
    },
  };
}
