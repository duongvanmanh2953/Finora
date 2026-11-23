import jsQR from 'jsqr';

export interface DecodedQrResult {
  data: string;
  location?: {
    topLeftCorner: { x: number; y: number };
    topRightCorner: { x: number; y: number };
    bottomRightCorner: { x: number; y: number };
    bottomLeftCorner: { x: number; y: number };
  };
}

/**
 * Decodes QR code from raw ImageData using pure JS jsQR
 */
export function decodeQrFromImageData(imageData: ImageData): DecodedQrResult | null {
  try {
    const code = jsQR(imageData.data, imageData.width, imageData.height, {
      inversionAttempts: 'attemptBoth'
    });
    if (code && code.data && code.data.trim()) {
      return {
        data: code.data.trim(),
        location: code.location
      };
    }
  } catch (err) {
    console.debug('jsQR decode error:', err);
  }
  return null;
}

/**
 * Decodes QR code from an HTMLCanvasElement
 */
export function decodeQrFromCanvas(canvas: HTMLCanvasElement): DecodedQrResult | null {
  try {
    const ctx = canvas.getContext('2d', { willReadFrequently: true }) || canvas.getContext('2d');
    if (!ctx) return null;
    const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
    return decodeQrFromImageData(imageData);
  } catch (err) {
    console.debug('decodeQrFromCanvas error:', err);
    return null;
  }
}

/**
 * Decodes QR code from an HTMLVideoElement frame
 */
export function decodeQrFromVideo(
  video: HTMLVideoElement,
  scratchCanvas?: HTMLCanvasElement | null
): DecodedQrResult | null {
  if (!video || video.readyState < 2) return null;
  try {
    const width = video.videoWidth || 640;
    const height = video.videoHeight || 480;
    const canvas = scratchCanvas || document.createElement('canvas');
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d', { willReadFrequently: true }) || canvas.getContext('2d');
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, width, height);
    return decodeQrFromCanvas(canvas);
  } catch (err) {
    return null;
  }
}

/**
 * Decodes QR code from a base64 / data URL string
 */
export async function decodeQrFromDataUrl(dataUrl: string): Promise<DecodedQrResult | null> {
  return new Promise(resolve => {
    if (typeof Image === 'undefined') {
      return resolve(null);
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width;
        canvas.height = img.naturalHeight || img.height;
        const ctx = canvas.getContext('2d', { willReadFrequently: true }) || canvas.getContext('2d');
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0);
        resolve(decodeQrFromCanvas(canvas));
      } catch (err) {
        resolve(null);
      }
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

/**
 * Decodes QR code from an image File
 */
export async function decodeQrFromFile(file: File): Promise<DecodedQrResult | null> {
  return new Promise(resolve => {
    if (typeof FileReader === 'undefined') {
      return resolve(null);
    }
    const reader = new FileReader();
    reader.onload = async () => {
      try {
        const dataUrl = reader.result as string;
        const result = await decodeQrFromDataUrl(dataUrl);
        resolve(result);
      } catch (err) {
        resolve(null);
      }
    };
    reader.onerror = () => resolve(null);
    reader.readAsDataURL(file);
  });
}
