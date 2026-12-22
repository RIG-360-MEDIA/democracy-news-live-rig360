'use client';

// Upload a photo from the editor's computer: cropped to 16:9 around its centre (the shape the story page and cards
// show), at most 1600x900, JPEG; stored by POST /api/studio/media/upload; returned as an absolute URL for the image field.
import { cropTo16x9 } from '@/lib/studio/image-crop';

async function fit(file: File): Promise<Blob> {
  const bmp = await createImageBitmap(file).catch(() => {
    throw new Error('this file cannot be read as a picture here. Use a JPEG or PNG.');   // e.g. HEIC in Chrome
  });
  const c = cropTo16x9(bmp.width, bmp.height);
  const canvas = document.createElement('canvas');
  canvas.width = c.width;
  canvas.height = c.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('the browser could not resize the picture');
  ctx.imageSmoothingQuality = 'high';
  ctx.fillStyle = '#fff';                                 // a transparent PNG gets a white background, not black
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.drawImage(bmp, c.sx, c.sy, c.sw, c.sh, 0, 0, c.width, c.height);
  bmp.close();
  const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.86));
  if (!blob) throw new Error('the browser could not resize the picture');
  return blob;
}

export async function uploadImage(file: File): Promise<string> {
  const fd = new FormData();
  fd.append('file', await fit(file), file.name.replace(/\.[^.]+$/, '') + '.jpg');
  const r = await fetch('/api/studio/media/upload', { method: 'POST', body: fd });
  const j = await r.json().catch(() => null);
  if (!r.ok || !j?.ok) throw new Error(j?.error?.message ?? String(r.status));
  return `${window.location.origin}${j.data.path as string}`;
}
