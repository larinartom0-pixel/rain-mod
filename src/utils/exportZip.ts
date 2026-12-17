import JSZip from 'jszip';
import { RainWorldMod } from '../types/mod';

function dataUrlToUint8Array(dataUrl: string): Uint8Array {
  const parts = dataUrl.split(',');
  const base64 = parts[1] ?? '';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

export async function downloadModZip(mod: RainWorldMod): Promise<void> {
  const zip = new JSZip();
  const rootFolder = zip.folder(mod.modId);
  if (!rootFolder) return;

  for (const file of mod.files) {
    rootFolder.file(file.path, file.content);
  }

  for (const sprite of mod.sprites) {
    try {
      if (sprite.src.startsWith('data:image/')) {
        rootFolder.file(sprite.path, dataUrlToUint8Array(sprite.src));
      } else if (sprite.src) {
        const res = await fetch(sprite.src);
        if (res.ok) {
          const blob = await res.blob();
          rootFolder.file(sprite.path, blob);
        }
      }
    } catch {
      // Skip unreadable media silently without breaking source archive export
    }
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `${mod.modId}-v${mod.version}.zip`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
