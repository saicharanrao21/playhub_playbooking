import { Test, TestingModule } from '@nestjs/testing';
import { MembershipsService } from './memberships.service';
import { PrismaService } from '../prisma/prisma.service';
import { NotFoundException } from '@nestjs/common';
import { Decimal } from '@prisma/client/runtime/library';

describe('MembershipsService', () => {
  let service: MembershipsService;

  const mockPrisma = {
    membershipPlan: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
    },
    customerMembership: {
      findFirst: jest.fn(),
      create: jest.fn(),
    },
    payment: {
      findUnique: jest.fn(),
    },
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        MembershipsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    service = module.get<MembershipsService>(MembershipsService);
  });

  it('should purchase and activate customer membership plan with captured payment', async () => {
    mockPrisma.membershipPlan.findUnique.mockResolvedValue({
      id: 'plan-101',
      name: 'Gold Member',
      status: 'ACTIVE',
      price: new Decimal(999),
      currency: 'INR',
      duration: 1,
      durationUnit: 'MONTHS',
    });

    mockPrisma.payment.findUnique.mockResolvedValue({
      id: 'pay-101',
      status: 'CAPTURED',
      amount: new Decimal(999),
    });

    mockPrisma.customerMembership.create.mockResolvedValue({
      id: 'm-101',
      userId: 'user-101',
      paymentId: 'pay-101',
      status: 'ACTIVE',
      amountPaid: new Decimal(999),
    });

    const result = await service.purchaseMembership('user-101', 'plan-101', 'pay-101');
    expect(result.status).toBe('ACTIVE');
    expect(mockPrisma.customerMembership.create).toHaveBeenCalled();
  });

  it('should reject activating a paid membership without captured payment', async () => {
    mockPrisma.membershipPlan.findUnique.mockResolvedValue({
      id: 'plan-101',
      name: 'Gold Member',
      status: 'ACTIVE',
      price: new Decimal(999),
      currency: 'INR',
      duration: 1,
      durationUnit: 'MONTHS',
    });

    await expect(service.purchaseMembership('user-101', 'plan-101')).rejects.toThrow();
  });

  it('should throw NotFoundException for invalid or inactive plan', async () => {
    mockPrisma.membershipPlan.findUnique.mockResolvedValue(null);

    await expect(service.purchaseMembership('user-101', 'bad-plan')).rejects.toThrow(NotFoundException);
  });
});
