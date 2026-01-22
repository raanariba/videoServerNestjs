import { Injectable, InternalServerErrorException, Logger } from '@nestjs/common';
import { promises as fs, existsSync } from 'node:fs';
import { join, parse } from 'node:path';
import * as ffmpegInstaller from '@ffmpeg-installer/ffmpeg';
import ffmpeg from 'fluent-ffmpeg';
import { HLS_PLAYLIST, HLS_VIDEO_DIR } from './video.constants';

ffmpeg.setFfmpegPath(ffmpegInstaller.path);

export interface HlsVideo {
  id: string;
  originalName: string;
  playlistUrl: string;
  uploadedAt?: string;
}

@Injectable()
export class VideoService {
  private readonly logger = new Logger(VideoService.name);

  async listVideos(): Promise<HlsVideo[]> {
    const entries = await fs.readdir(HLS_VIDEO_DIR, { withFileTypes: true });
    const videos: HlsVideo[] = [];

    for (const entry of entries) {
      if (!entry.isDirectory()) {
        continue;
      }

      const playlistAbs = join(HLS_VIDEO_DIR, entry.name, HLS_PLAYLIST);
      if (!existsSync(playlistAbs)) {
        continue;
      }

      let originalName = entry.name;
      let uploadedAt: string | undefined;

      try {
        const metadataPath = join(HLS_VIDEO_DIR, entry.name, 'metadata.json');
        const raw = await fs.readFile(metadataPath, 'utf8');
        const parsed = JSON.parse(raw);
        originalName = parsed.originalName ?? originalName;
        uploadedAt = parsed.uploadedAt;
      } catch (error) {
        this.logger.debug(`No metadata for video ${entry.name}: ${error}`);
      }

      videos.push({
        id: entry.name,
        originalName,
        playlistUrl: `/streams/${entry.name}/${HLS_PLAYLIST}`,
        uploadedAt,
      });
    }

    return videos.sort((a, b) => (b.uploadedAt ?? '').localeCompare(a.uploadedAt ?? ''));
  }

  async convertToHls(file: Express.Multer.File): Promise<HlsVideo> {
    const parsedName = parse(file.filename).name;
    const outputDir = join(HLS_VIDEO_DIR, parsedName);
    await fs.rm(outputDir, { recursive: true, force: true });
    await fs.mkdir(outputDir, { recursive: true });

    const playlistPath = join(outputDir, HLS_PLAYLIST);
    const segmentPattern = join(outputDir, 'index%d.ts');

    await new Promise<void>((resolve, reject) => {
      ffmpeg(file.path)
        .outputOptions(['-progress', 'pipe:2'])
        .outputOptions([
          '-c:v copy',
          '-c:a copy',
          '-hls_time 1',
          '-hls_playlist_type vod',
          '-hls_segment_filename',
          segmentPattern,
        ])
        .outputOptions(['-f hls'])
        .outputOptions(['-start_number 0'])
        .on('start', (commandLine) => this.logger.log(`FFmpeg start: ${commandLine}`))
        .on('end', () => resolve())
        .on('error', (error) => reject(error))
        .save(playlistPath);
    }).catch((error) => {
      this.logger.error('FFmpeg conversion failed', error as Error);
      throw new InternalServerErrorException('No se pudo convertir el video a HLS');
    });

    await fs.unlink(file.path).catch(() => undefined);

    const uploadedAt = new Date().toISOString();
    await fs.writeFile(
      join(outputDir, 'metadata.json'),
      JSON.stringify({ originalName: file.originalname, uploadedAt }, null, 2),
      'utf8',
    );

    return {
      id: parsedName,
      originalName: file.originalname,
      playlistUrl: `/streams/${parsedName}/${HLS_PLAYLIST}`,
      uploadedAt,
    };
  }
}
