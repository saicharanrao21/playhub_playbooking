import { Injectable, Logger, OnModuleInit, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Worker, Job } from 'bullmq';
import { SettlementService } from '../../finance/settlement.service';
import { resolveRedisUrl, parseBullMqRedisConnection } from '../../redis/redis-connection.util';

@Injectable()
export class SettlementWorker implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(SettlementWorker.name);
  private worker: Worker | null = null;

  constructor(
    private readonly configService: ConfigService,
    private readonly settlementService: SettlementService,
  ) {}

  async onModuleInit() {
    this.initWorker();
  }

  async onModuleDestroy() {
    if (this.worker) {
      await this.worker.close();
      this.worker = null;
    }
  }

  private initWorker() {
    const redisUrl = resolveRedisUrl(this.configService);
    if (!redisUrl) {
      this.logger.warn('REDIS_URL is not configured. SettlementWorker disabled.');
      return;
    }

    const connection = parseBullMqRedisConnection(redisUrl);

    try {
      this.worker = new Worker(
        'settlement',
        async (job: Job) => {
          this.logger.log(`Processing settlement job [${job.id}] for org: ${job.data.organizationId}`);
          const settlement = await this.settlementService.createSettlement(job.data);
          return { status: 'FINALIZED', settlementId: settlement.id };
        },
        {
          connection,
          prefix: 'playhub:queue',
          concurrency: 2,
        },
      );

      this.worker.on('failed', (job, err) => {
        this.logger.error(`Settlement job [${job?.id}] failed: ${err.message}`, err.stack);
      });

      this.worker.on('error', (err) => {
        this.logger.warn(`SettlementWorker error: ${err.message}`);
      });
    } catch (e) {
      this.logger.warn(`Failed to initialize SettlementWorker: ${e.message}`);
    }
  }
}
