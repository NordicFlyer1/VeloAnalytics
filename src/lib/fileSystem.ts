import { save } from '@tauri-apps/plugin-dialog';
import { writeTextFile, writeFile } from '@tauri-apps/plugin-fs';

/**
 * Check if the application is running within a Tauri webview.
 * In Tauri v2, we check for multiple indicators including the internal bridge and IPC.
 */
export const isTauri = () => {
  if (typeof window === 'undefined') return false;
  const win = window as any;
  return !!(
    win.__TAURI_INTERNALS__ || 
    win.__TAURI_IPC__ || 
    win.__TAURI_METADATA__ || 
    win.__TAURI__
  );
};

interface SaveOptions {
  description?: string;
  accept?: Record<string, string[]>;
  suggestedName?: string;
}

/**
 * Robust "Save As" utility that handles:
 * 1. Tauri File System (Desktop App)
 * 2. Browser File System Access API (Modern Desktop Browsers)
 * 3. Standard Download Fallback (Legacy/Mobile/Iframe restricted)
 */
export async function saveAs(
  content: string | Blob,
  filename: string,
  options: SaveOptions = {}
): Promise<void> {
  const { description = 'File', accept = { 'application/octet-stream': ['*'] } } = options;
  const suggestedName = options.suggestedName || filename;

  // --- 1. TAURI INTEGRATION ---
  if (isTauri()) {
    console.debug('[FileSystem] Tauri environment detected. Attempting native save dialog.');
    try {
      const validExtensions = Object.values(accept)
        .flat()
        .map(e => e.replace(/^\./, '').trim().toLowerCase())
        .filter(e => /^[a-z0-9]{1,10}$/.test(e));

      const filters = validExtensions.length > 0
        ? [{ name: description, extensions: Array.from(new Set(validExtensions)) }]
        : undefined;

      const filePath = await save({
        defaultPath: suggestedName,
        ...(filters ? { filters } : {})
      });

      if (filePath) {
        console.debug(`[FileSystem] Saving to native path: ${filePath}`);
        if (typeof content === 'string') {
          await writeTextFile(filePath, content);
        } else {
          const buffer = await content.arrayBuffer();
          await writeFile(filePath, new Uint8Array(buffer));
        }
        console.debug(`[FileSystem] Successfully saved file to: ${filePath}`);
        return;
      } else {
        console.debug('[FileSystem] User cancelled native save dialog.');
        return;
      }
    } catch (err) {
      console.error('[FileSystem] Tauri native save failed:', err);
      // In native desktop mode, do not fall through to browser download which forces files into ~/Downloads
      throw new Error(`Failed to save file to chosen destination: ${err instanceof Error ? err.message : String(err)}`);
    }
  } else {
    console.debug('[FileSystem] Standard browser environment detected (non-Tauri).');
  }

  // --- 2. BROWSER FILE SYSTEM ACCESS API ---
  if ('showSaveFilePicker' in window) {
    try {
      const sanitizedAccept: Record<string, string[]> = {};
      for (const [mime, exts] of Object.entries(accept)) {
        const cleanExts = exts
          .map(e => (e.startsWith('.') ? e : `.${e}`).trim().toLowerCase())
          .filter(e => /^\.[a-z0-9]{1,10}$/.test(e));
        if (cleanExts.length > 0) {
          sanitizedAccept[mime] = cleanExts;
        }
      }

      const handle = await (window as any).showSaveFilePicker({
        suggestedName: suggestedName,
        ...(Object.keys(sanitizedAccept).length > 0
          ? { types: [{ description, accept: sanitizedAccept }] }
          : {}),
      });
      const writable = await handle.createWritable();
      await writable.write(content);
      await writable.close();
      return;
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      console.warn('File System Access API failed, falling back to standard download:', err);
    }
  }

  // --- 3. STANDARD BROWSER DOWNLOAD (FALLBACK) ---
  const blob = content instanceof Blob ? content : new Blob([content], { type: 'text/plain' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = suggestedName;
  a.style.display = 'none';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}
