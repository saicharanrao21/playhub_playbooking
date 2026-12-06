import { Test, TestingModule } from '@nestjs/testing';
import { HealthController } from './health.controller';
import { PrismaService } from '../prisma/prisma.service';
import { RedisService } from '../redis/redis.service';
import { QueueService } from '../queues/queue.service';

describe('HealthController', () => {
  let controller: HealthController;

  const mockPrisma = {
    $queryRaw: jest.fn().mockResolvedValue([{ '?column?': 1 }]),
  };
  const mockRedis = {
    isHealthy: jest.fn().mockResolvedValue(false),
  };
  const mockQueue = {
    getQueueHealth: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        { provide: PrismaService, useValue: mockPrisma },
        { provide: RedisService, useValue: mockRedis },
        { provide: QueueService, useValue: mockQueue },
      ],
    }).compile();

    controller = module.get<HealthController>(HealthController);
  });

  it('should be defined', () => {
    expect(controller).toBeDefined();
  });

  it('should return ok status', () => {
    const result = controller.check();
    expect(result.status).toBe('ok');
    expect(result.service).toBe('playhub-backend');
  });

  it('should skip BullMQ queue probes when Redis is disconnected', async () => {
    const result = await controller.readiness();
    expect(result.status).toBe('ready');
    expect(result.database).toBe('connected');
    expect(result.redis).toBe('disconnected');
    expect(result.queues).toEqual([]);
    expect(mockQueue.getQueueHealth).not.toHaveBeenCalled();
  });
});
