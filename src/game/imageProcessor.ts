/**
 * Automatically removes solid gray background and bottom-right AI watermark/badge
 * from character cutout images to achieve 100% clean transparency.
 */
export function processCharacterCutout(img: HTMLImageElement): string {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = img.naturalWidth || img.width;
    canvas.height = img.naturalHeight || img.height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return img.src;

    ctx.drawImage(img, 0, 0);
    const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const data = imgData.data;

    // Sample background color from top-left corner (0,0)
    const bgR = data[0];
    const bgG = data[1];
    const bgB = data[2];

    for (let i = 0; i < data.length; i += 4) {
      const r = data[i];
      const g = data[i + 1];
      const b = data[i + 2];

      // Check if pixel matches neutral gray background
      const diff = Math.abs(r - bgR) + Math.abs(g - bgG) + Math.abs(b - bgB);
      const isGray = Math.abs(r - g) < 18 && Math.abs(g - b) < 18;

      if (diff < 45 && isGray) {
        data[i + 3] = 0; // Make transparent
      }

      // Remove AI watermark / star badge at bottom right corner (x > 84% width, y > 86% height)
      const pixelIndex = i / 4;
      const x = pixelIndex % canvas.width;
      const y = Math.floor(pixelIndex / canvas.width);
      if (x > canvas.width * 0.84 && y > canvas.height * 0.86) {
        data[i + 3] = 0;
      }
    }

    ctx.putImageData(imgData, 0, 0);
    return canvas.toDataURL('image/png');
  } catch {
    return img.src;
  }
}
