const MAX_WIDTH = 1600;

/** The centred 16:9 part of a w x h picture, and the size to save it at (never enlarged). */
export function cropTo16x9(w: number, h: number): { sx: number; sy: number; sw: number; sh: number; width: number; height: number } {
  const sw = Math.min(w, (h * 16) / 9);
  const sh = (sw * 9) / 16;
  const width = Math.max(1, Math.round(Math.min(MAX_WIDTH, sw)));
  return { sx: (w - sw) / 2, sy: (h - sh) / 2, sw, sh, width, height: Math.max(1, Math.round((width * 9) / 16)) };
}
