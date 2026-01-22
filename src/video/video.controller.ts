import { BadRequestException, Controller, Get, Post, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { HlsVideo, VideoService } from './video.service';

@Controller('videos')
export class VideoController {
  constructor(private readonly videoService: VideoService) {}

  @Get()
  async listVideos(): Promise<HlsVideo[]> {
    return this.videoService.listVideos();
  }

  @Post()
  @UseInterceptors(FileInterceptor('file'))
  async uploadVideo(@UploadedFile() file?: Express.Multer.File): Promise<HlsVideo> {
    if (!file) {
      throw new BadRequestException('Debes adjuntar un archivo de video');
    }
    return this.videoService.convertToHls(file);
  }
}
