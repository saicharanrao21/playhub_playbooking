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
  private readonly s3Client: S3Client | null = null;

  constructor(private configService: ConfigService) {
    this.bucket = this.configService.get<string>('STORAGE_S3_BUCKET') || 'playhub-media-staging';
    this.region = this.configService.get<string>('STORAGE_S3_REGION') || 'ap-south-1';
    this.endpoint = this.configService.get<string>('STORAGE_ENDPOINT');
    this.publicBaseUrl = this.configService.get<string>('STORAGE_PUBLIC_BASE_URL');

    const accessKeyId = this.configService.get<string>('STORAGE_ACCESS_KEY_ID');
    const secretAccessKey = this.configService.get<string>('STORAGE_SECRET_ACCESS_KEY');

    if (accessKeyId && secretAccessKey) {
      this.s3Client = new S3Client({
        region: this.region,
        ...(this.endpoint ? { endpoint: this.endpoint, forcePathStyle: true } : {}),
        credentials: {
          accessKeyId,
          secretAccessKey,
        },
      });
      this.logger.log(`Initialized S3/R2 storage client for bucket [${this.bucket}]`);
    } else {
      this.logger.warn(`STORAGE_ACCESS_KEY_ID not configured. S3StorageProvider operating in fallback mode.`);
    }
  }

  async upload(options: StorageUploadOptions): Promise<string> {
    if (this.s3Client) {
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: options.key,
        Body: options.buffer,
        ContentType: options.mimeType,
      });
      await this.s3Client.send(command);
    } else {
      this.logger.log(`[Fallback] Uploading ${options.key} to bucket ${this.bucket}`);
    }
    return this.getPublicUrl(options.key);
  }

  async delete(key: string): Promise<void> {
    if (this.s3Client) {
      const command = new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: key,
      });
      await this.s3Client.send(command);
    } else {
      this.logger.log(`[Fallback] Deleting ${key} from bucket ${this.bucket}`);
    }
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

    if (this.s3Client) {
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

    // Fallback URL generation when cloud credentials are omitted (local/test)
    const baseHost = this.endpoint ? `${this.endpoint}/${this.bucket}` : `https://${this.bucket}.s3.${this.region}.amazonaws.com`;
    const uploadUrl = `${baseHost}/${options.key}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=${ttlSeconds}&X-Amz-Signature=fallback_sig`;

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

    if (this.s3Client) {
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

    const baseHost = this.endpoint ? `${this.endpoint}/${this.bucket}` : `https://${this.bucket}.s3.${this.region}.amazonaws.com`;
    const downloadUrl = `${baseHost}/${options.key}?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Expires=${ttlSeconds}&X-Amz-Signature=fallback_download_sig`;

    return {
      downloadUrl,
      expiresAt,
    };
  }

  async headObject(key: string): Promise<HeadObjectResult> {
    if (this.s3Client) {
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
        this.logger.warn(`HEAD object error for [${key}]: ${e.message}`);
        return { exists: false };
      }
    }

    // Fallback mode: return true with default length for testing
    return {
      exists: true,
      contentLength: 1024 * 50,
      contentType: key.endsWith('.pdf') ? 'application/pdf' : 'image/jpeg',
    };
  }
}
