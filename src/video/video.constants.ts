import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const UPLOAD_ROOT = join(process.cwd(), 'upload');
export const RAW_VIDEO_DIR = join(UPLOAD_ROOT, 'raw');
export const HLS_VIDEO_DIR = join(UPLOAD_ROOT, 'videos');

export const HLS_PLAYLIST = 'index.m3u8';

export function ensureUploadFolders(): void {
  [UPLOAD_ROOT, RAW_VIDEO_DIR, HLS_VIDEO_DIR].forEach((dir) => {
    if (!existsSync(dir)) {
      mkdirSync(dir, { recursive: true });
    }
  });
}
