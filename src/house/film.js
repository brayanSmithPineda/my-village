import { gameLink } from '../invites';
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
export function record(frame, onError, story) {
  const type = ['video/mp4;codecs=avc1.42001f', 'video/mp4', 'video/webm;codecs=vp8', 'video/webm'].find((t) => window.MediaRecorder?.isTypeSupported(t));
  if (!type) throw Error('Video export unavailable');
  const canvas = document.createElement('canvas'),
    ctx = canvas.getContext('2d');
  canvas.width = story ? 720 : 800;
  canvas.height = story ? 1280 : 800;
  const host = story && new URL(gameLink().url).host;
  const scene = document.createElement('canvas');
  scene.width = scene.height = 720;
  const stream = canvas.captureStream(24);
  let recorder;
  try {
    recorder = new MediaRecorder(stream, { mimeType: type });
  } catch (error) {
    stream.getTracks().forEach((t) => t.stop());
    throw error;
  }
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
    if (story) {
      const mime = type.split(';')[0];
      story.ready(new File(chunks, 'my-village.' + mime.split('/')[1], { type: mime }));
      return;
    }
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob(chunks, { type }));
    link.download = 'my-village.' + (type.includes('webm') ? 'webm' : 'mp4');
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  };
  try {
    recorder.start();
  } catch (error) {
    stream.getTracks().forEach((t) => t.stop());
    throw error;
  }
  return {
    draw(label) {
      if (story) {
        copy(frame(), scene);
        ctx.fillStyle = '#12213b';
        ctx.fillRect(0, 0, 720, 1280);
        ctx.drawImage(scene, 0, 260);
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffce56';
        ctx.font = 'bold 32px system-ui';
        ctx.fillText(story.title, 360, 146);
        ctx.fillText(story.stats, 360, 1055, 660);
        ctx.fillStyle = '#fff';
        ctx.font = 'bold 46px system-ui';
        ctx.fillText(story.label, 360, 215, 660);
        ctx.font = '26px system-ui';
        ctx.fillText(host, 360, 1110, 660);
        return;
      }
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
