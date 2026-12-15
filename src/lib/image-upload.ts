import 'server-only';

export const MAX_PHOTO_BYTES = 2 * 1024 * 1024;
export const MAX_BANNER_BYTES = 3 * 1024 * 1024;
export type DetectedImage = { mime: 'image/jpeg' | 'image/png' | 'image/webp'; ext: 'jpg' | 'png' | 'webp' };

/**
 * Decides the real file type from its first bytes ("magic numbers"). The filename and the
 * browser-supplied content type are never trusted. Anything else (SVG, HTML, executables,
 * PDFs, GIFs...) returns null and is rejected.
 */
export function detectImage(buf: Uint8Array): DetectedImage | null {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return { mime: 'image/jpeg', ext: 'jpg' };
  const png = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];
  if (png.every((b, i) => buf[i] === b)) return { mime: 'image/png', ext: 'png' };
  const tag = (o: number, s: string) => [...s].every((c, i) => buf[o + i] === c.charCodeAt(0));
  if (tag(0, 'RIFF') && tag(8, 'WEBP')) return { mime: 'image/webp', ext: 'webp' };
  return null;
}
