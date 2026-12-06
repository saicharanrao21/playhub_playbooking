import { Test, TestingModule } from '@nestjs/testing';
import { BookingsService } from './bookings.service';
import { PrismaService } from '../prisma/prisma.service';
import { AvailabilityService } from '../availability/availability.service';
import { PricingService } from '../availability/pricing.service';
import { QrService } from './qr.service';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { ConflictException } from '@nestjs/common';
import { BookingStatus, VenueStatus, FacilityStatus } from '@prisma/client';
import { Decimal } from '@prisma/client/runtime/library';
import { DateTime } from 'luxon';

describe('BookingsService (Concurrency & Double-Booking Protection)', () => {
  let service: BookingsService;

  let bookingCreatedCount = 0;

  const mockFacility = {
    id: 'fac-101',
    status: FacilityStatus.ACTIVE,
    venue: {
      status: VenueStatus.ACTIVE,
      timezone: 'Asia/Kolkata',
      business: { organizationId: 'org-101' },
    },
    pricingRules: [],
  };

  const mockPrisma = {
    facility: {
      findFirst: jest.fn().mockResolvedValue(mockFacility),
    },
    booking: {
      findFirst: jest.fn(),
      findUnique: jest.fn().mockResolvedValue(null),
      create: jest.fn().mockImplementation((args) => {
        bookingCreatedCount++;
        return Promise.resolve({
          id: `book-${bookingCreatedCount}`,
          organizationId: 'org-101',
          facilityId: 'fac-101',
          status: BookingStatus.PENDING,
          totalPrice: new Decimal(500),
          currency: 'INR',
          ...args.data,
        });
      }),
    },
    $transaction: jest.fn(async (cb) => {
      // Simulate serializable transaction execution
      return cb(mockPrisma);
    }),
  };

  const futureStart = DateTime.now().plus({ days: 2 }).startOf('hour').toISO()!;
  const futureEnd = DateTime.now().plus({ days: 2 }).startOf('hour').plus({ hours: 1 }).toISO()!;

  const mockAvailabilityService = {
    getAvailability: jest.fn().mockImplementation(async () => ({
      slots: [{ startTime: futureStart, endTime: futureEnd }],
    })),
  };

  const mockPricingService = {
    calculatePrice: jest.fn().mockResolvedValue({
      totalPrice: 500,
      currency: 'INR',
      breakdown: [],
    }),
  };

  const mockQrService = {
    generateQrPass: jest.fn(),
  };

  const mockEventEmitter = {
    emit: jest.fn(),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    bookingCreatedCount = 0;

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        BookingsService,
        { provide: PrismaService, useValue: mockPrisma },
        { provide: AvailabilityService, useValue: mockAvailabilityService },
        { provide: PricingService, useValue: mockPricingService },
        { provide: QrService, useValue: mockQrService },
        { provide: EventEmitter2, useValue: mockEventEmitter },
      ],
    }).compile();

    service = module.get<BookingsService>(BookingsService);
  });

  it('should allow booking when no overlapping slot exists', async () => {
    mockPrisma.booking.findFirst.mockResolvedValue(null);

    const dto = {
      startTime: futureStart,
      endTime: futureEnd,
    };

    const booking = await service.create('org-101', 'user-101', 'fac-101', dto);
    expect(booking).toBeDefined();
    expect(mockPrisma.booking.create).toHaveBeenCalledTimes(1);
  });

  it('should reject booking with ConflictException when slot is already reserved', async () => {
    mockPrisma.booking.findFirst.mockResolvedValue({
      id: 'existing-booking-1',
      facilityId: 'fac-101',
      status: BookingStatus.CONFIRMED,
    });

    const dto = {
      startTime: futureStart,
      endTime: futureEnd,
    };

    await expect(
      service.create('org-101', 'user-102', 'fac-101', dto),
    ).rejects.toThrow(ConflictException);
  });

  it('should return existing booking idempotently when same idempotencyKey is re-submitted', async () => {
    const existingBooking = {
      id: 'book-existing-key',
      userId: 'user-101',
      organizationId: 'org-101',
      idempotencyKey: 'idemp_key_123',
    };

    mockPrisma.booking.findUnique.mockResolvedValue(existingBooking);

    const dto = {
      startTime: futureStart,
      endTime: futureEnd,
    };

    const res = await service.create('org-101', 'user-101', 'fac-101', dto, 'idemp_key_123');
    expect(res.id).toBe('book-existing-key');
    expect(mockPrisma.booking.create).not.toHaveBeenCalled();
  });
});
