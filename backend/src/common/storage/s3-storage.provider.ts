import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import {
  StorageProvider,
  StorageUploadOptions,
  PresignedUploadOptions,
  PresignedUploadResult,
  PresignedDownloadResult,
  HeadObjectResult,
} from './storage-provider.interface';

@Injectable()
export class S3StorageProvider implements StorageProvider {
  private readonly logger = new Logger(S3StorageProvider.name);
  private readonly bucket: string;
  private readonly region: string;
  private readonly endpoint?: string;
  private readonly publicBaseUrl?: string;
  private readonly s3Client: S3Client | null;
  private readonly configured: boolean;

  constructor(private configService: ConfigService) {
    this.bucket = this.configService.get<string>('STORAGE_S3_BUCKET') || '';
    this.region = this.configService.get<string>('STORAGE_S3_REGION') || 'ap-south-1';
    this.endpoint = this.configService.get<string>('STORAGE_ENDPOINT');
    this.publicBaseUrl = this.configService.get<string>('STORAGE_PUBLIC_BASE_URL');

    const accessKeyId = this.configService.get<string>('STORAGE_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>('STORAGE_SECRET_ACCESS_KEY');

    this.configured = Boolean(this.bucket && accessKeyId && secretAccessKey);

    if (this.configured) {
      this.s3Client = new S3Client({
        region: this.region,
        ...(this.endpoint ? { endpoint: this.endpoint, forcePathStyle: true } : {}),
        credentials: {
          accessKeyId: accessKeyId!,
          secretAccessKey: secretAccessKey!,
        },
      });
      this.logger.log(`Initialized AWS SigV4 S3/R2 client for bucket [${this.bucket}]`);
    } else {
      this.s3Client = null;
      this.logger.warn(
        'S3/R2 storage provider selected without credentials (STORAGE_S3_BUCKET, STORAGE_ACCESS_KEY_ID, STORAGE_SECRET_ACCESS_KEY)',
      );
    }
  }

  private _requireClient(): S3Client {
    if (!this.s3Client || !this.configured) {
      throw new ServiceUnavailableException(
        'Cloud object storage (S3/R2) is not configured with credentials.',
      );
    }
    return this.s3Client;
  }

  async upload(options: StorageUploadOptions): Promise<string> {
    const client = this._requireClient();
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: options.key,
      Body: options.buffer,
      ContentType: options.mimeType,
      ACL: options.isPublic ? 'public-read' : 'private',
    });

    await client.send(command);
    return this.getPublicUrl(options.key);
  }

  async delete(key: string): Promise<void> {
    const client = this._requireClient();
    const command = new DeleteObjectCommand({
      Bucket: this.bucket,
      Key: key,
    });
    await client.send(command);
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
    const client = this._requireClient();
    const ttlSeconds = options.ttlSeconds || 900;
    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: options.key,
      ContentType: options.mimeType,
      ContentLength: options.fileSize,
    });

    const uploadUrl = await getSignedUrl(client, command, { expiresIn: ttlSeconds });

    return {
      uploadUrl,
      headers: {
        'Content-Type': options.mimeType,
      },
      expiresAt: new Date(Date.now() + ttlSeconds * 1000),
    };
  }

  async createPresignedDownload(options: {
    key: string;
    ttlSeconds?: number;
  }): Promise<PresignedDownloadResult> {
    const client = this._requireClient();
    const ttlSeconds = options.ttlSeconds || 300;
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: options.key,
    });

    const downloadUrl = await getSignedUrl(client, command, { expiresIn: ttlSeconds });

    return {
      downloadUrl,
      expiresAt: new Date(Date.now() + ttlSeconds * 1000),
    };
  }

  async headObject(key: string): Promise<HeadObjectResult> {
    const client = this._requireClient();
    try {
      const command = new HeadObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });
      const response = await client.send(command);
      return {
        exists: true,
        contentLength: response.ContentLength,
        contentType: response.ContentType,
      };
    } catch {
      return { exists: false };
    }
  }
}
