// Pictures that a person chooses. They are made small before they are kept.

const drawn = (width: number, height: number, draw: (c: CanvasRenderingContext2D) => void): HTMLCanvasElement => {
  const c = document.createElement('canvas');
  c.width = Math.round(width);
  c.height = Math.round(height);
  const on = c.getContext('2d')!;
  on.imageSmoothingQuality = 'high';
  draw(on);
  return c;
};

/** Makes a photo small enough to keep: any kind of picture that Chromium can read becomes a JPEG */
export async function photoOf(file: File): Promise<string> {
  const whole = await createImageBitmap(file);
  const k = Math.min(1, 2560 / Math.max(whole.width, whole.height));
  const c = drawn(whole.width * k, whole.height * k, (on) => on.drawImage(whole, 0, 0, Math.round(whole.width * k), Math.round(whole.height * k)));
  whole.close();
  return c.toDataURL('image/jpeg', 0.84);
}

/** An icon: 128 pixels, whole, and see-through where the picture is. Drawings (SVG) work too. */
export async function iconFrom(file: File): Promise<string> {
  const src = await new Promise<string>((done, no) => { const r = new FileReader(); r.onload = () => done(String(r.result)); r.onerror = no; r.readAsDataURL(file); });
  const img = new Image();
  img.src = src;
  await img.decode();
  const [w, h] = [img.naturalWidth || 128, img.naturalHeight || 128];
  const k = 128 / Math.max(w, h);
  return drawn(128, 128, (on) => on.drawImage(img, (128 - w * k) / 2, (128 - h * k) / 2, w * k, h * k)).toDataURL('image/webp', 0.9);
}
