import { Injectable, Logger } from '@nestjs/common';
import {
  StorageProvider,
  StorageUploadOptions,
  PresignedUploadOptions,
  PresignedUploadResult,
  PresignedDownloadResult,
  HeadObjectResult,
} from './storage-provider.interface';
import { ConfigService } from '@nestjs/config';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as crypto from 'crypto';

@Injectable()
export class LocalFilesystemStorageProvider implements StorageProvider {
  private readonly logger = new Logger(LocalFilesystemStorageProvider.name);
  private readonly uploadDir: string;
  private readonly publicBaseUrl: string;

  constructor(private configService: ConfigService) {
    this.uploadDir = this.configService.get<string>('STORAGE_LOCAL_DIR', 'uploads');
    this.publicBaseUrl = this.configService.get<string>('MEDIA_PUBLIC_BASE_URL', 'http://localhost:3000/uploads');
    this.ensureUploadDir();
  }

  private async ensureUploadDir() {
    try {
      await fs.access(this.uploadDir);
    } catch {
      await fs.mkdir(this.uploadDir, { recursive: true });
    }
  }

  async upload(options: StorageUploadOptions): Promise<string> {
    const fullPath = path.join(this.uploadDir, options.key);
    const dir = path.dirname(fullPath);

    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(fullPath, options.buffer);

    return this.getPublicUrl(options.key);
  }

  async delete(key: string): Promise<void> {
    const fullPath = path.join(this.uploadDir, key);
    try {
      await fs.unlink(fullPath);
    } catch (error) {
      this.logger.warn(`Failed to delete local file: ${fullPath}`, error.stack);
    }
  }

  getPublicUrl(key: string): string {
    return `${this.publicBaseUrl}/${key}`;
  }

  async createPresignedUpload(options: PresignedUploadOptions): Promise<PresignedUploadResult> {
    const ttlSeconds = options.ttlSeconds || 900;
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);

    return {
      uploadUrl: `${this.publicBaseUrl}/upload/${options.key}?expires=${expiresAt.getTime()}`,
      headers: {
        'Content-Type': options.mimeType,
      },
      expiresAt,
    };
  }

  async createPresignedDownload(options: { key: string; ttlSeconds?: number }): Promise<PresignedDownloadResult> {
    const ttlSeconds = options.ttlSeconds || 300;
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);
    const signingKey =
      process.env.JWT_ACCESS_SECRET ||
      process.env.STORAGE_SIGNING_SECRET ||
      'playhub-local-storage-hmac';
    const token = crypto
      .createHmac('sha256', signingKey)
      .update(`${options.key}:${expiresAt.getTime()}`)
      .digest('hex');

    return {
      downloadUrl: `${this.publicBaseUrl}/${options.key}?token=${token}&expires=${expiresAt.getTime()}`,
      expiresAt,
    };
  }

  async headObject(key: string): Promise<HeadObjectResult> {
    const fullPath = path.join(this.uploadDir, key);
    try {
      const stats = await fs.stat(fullPath);
      return {
        exists: true,
        contentLength: stats.size,
      };
    } catch {
      return {
        exists: false,
      };
    }
  }
}
