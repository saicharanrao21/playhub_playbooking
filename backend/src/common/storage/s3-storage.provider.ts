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
import {
  S3Client,
  PutObjectCommand,
  GetObjectCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

@Injectable()
export class S3StorageProvider implements StorageProvider {
  private readonly logger = new Logger(S3StorageProvider.name);
  private readonly bucket: string;
  private readonly region: string;
  private readonly endpoint?: string;
  private readonly publicBaseUrl?: string;
  private readonly s3Client: S3Client;

  constructor(private configService: ConfigService) {
    this.bucket = this.configService.get<string>('STORAGE_S3_BUCKET') || 'playhub-media-staging';
    this.region = this.configService.get<string>('STORAGE_S3_REGION') || 'ap-south-1';
    this.endpoint = this.configService.get<string>('STORAGE_ENDPOINT');
    this.publicBaseUrl = this.configService.get<string>('STORAGE_PUBLIC_BASE_URL');

    const accessKeyId = this.configService.get<string>('STORAGE_ACCESS_KEY_ID') || 'AKIAIOSFODNN7EXAMPLE';
    const secretAccessKey = this.configService.get<string>('STORAGE_SECRET_ACCESS_KEY') || 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY';

    this.s3Client = new S3Client({
      region: this.region,
      ...(this.endpoint ? { endpoint: this.endpoint, forcePathStyle: true } : {}),
      credentials: {
        accessKeyId,
        secretAccessKey,
      },
    });

    this.logger.log(`Initialized AWS SigV4 S3/R2 storage client for bucket [${this.bucket}] in region [${this.region}]`);
  }

  async upload(options: StorageUploadOptions): Promise<string> {
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: options.key,
      Body: options.buffer,
      ContentType: options.mimeType,
    });
    await this.s3Client.send(command);
    return this.getPublicUrl(options.key);
  }

  async delete(key: string): Promise<void> {
    const command = new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });
    await this.s3Client.send(command);
  }

  getPublicUrl(key: string): string {
    if (this.publicBaseUrl) {
      return `${this.publicBaseUrl.replace(/\/$/, '')}/${key}`;
    }
    if (this.endpoint) {
      return `${this.endpoint.replace(/\/$/, '')}/${this.bucket}/${key}`;
    }
    return `https://${this.bucket}.s3.${this.region}.amazonaws.com/${key}`;
  }

  async createPresignedUpload(options: PresignedUploadOptions): Promise<PresignedUploadResult> {
    const ttlSeconds = options.ttlSeconds || 900;
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: options.key,
      ContentType: options.mimeType,
    });

    const uploadUrl = await getSignedUrl(this.s3Client, command, { expiresIn: ttlSeconds });

    return {
      uploadUrl,
      headers: {
        'Content-Type': options.mimeType,
      },
      expiresAt,
    };
  }

  async createPresignedDownload(options: { key: string; ttlSeconds?: number }): Promise<PresignedDownloadResult> {
    const ttlSeconds = options.ttlSeconds || 300;
    const expiresAt = new Date(Date.now() + ttlSeconds * 1000);

    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: options.key,
    });

    const downloadUrl = await getSignedUrl(this.s3Client, command, { expiresIn: ttlSeconds });

    return {
      downloadUrl,
      expiresAt,
    };
  }

  async headObject(key: string): Promise<HeadObjectResult> {
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });
      const res = await this.s3Client.send(command);

      return {
        exists: true,
        contentLength: res.ContentLength,
        contentType: res.ContentType,
      };
    } catch (e) {
      if (e.name === 'NotFound' || e.$metadata?.httpStatusCode === 404) {
        return { exists: false };
      }
      this.logger.warn(`HEAD object check for [${key}]: ${e.message}`);
      return { exists: false };
    }
  }
}
