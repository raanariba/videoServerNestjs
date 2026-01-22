import { Module } from '@nestjs/common';
import { MulterModule } from '@nestjs/platform-express';
import { diskStorage } from 'multer';
import { extname } from 'node:path';
import { VideoController } from './video.controller';
import { VideoService } from './video.service';
import { ensureUploadFolders, RAW_VIDEO_DIR } from './video.constants';

ensureUploadFolders();

function slugify(value: string): string {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'video';
}

@Module({
  imports: [
    MulterModule.register({
      storage: diskStorage({
        destination: RAW_VIDEO_DIR,
        filename: (_req, file, callback) => {
          const fileExt = extname(file.originalname) || '.mp4';
          const baseName = slugify(file.originalname.replace(fileExt, ''));
          const uniqueSuffix = Date.now();
          callback(null, `${uniqueSuffix}-${baseName}${fileExt}`);
        },
      }),
      limits: {
        fileSize: 1024 * 1024 * 1024 * 2, // 2GB
      },
    }),
  ],
  controllers: [VideoController],
  providers: [VideoService],
})
export class VideoModule {}
