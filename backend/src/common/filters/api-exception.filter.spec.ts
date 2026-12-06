import { ArgumentsHost, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ApiExceptionFilter } from './api-exception.filter';

describe('ApiExceptionFilter', () => {
  const createHost = () => {
    const json = jest.fn();
    const status = jest.fn().mockReturnValue({ json });
    const getResponse = () => ({ status });
    const getRequest = () => ({
      method: 'POST',
      url: '/api/v1/bookings',
      requestId: 'req-test-1',
    });

    return {
      host: {
        switchToHttp: () => ({ getResponse, getRequest }),
      } as unknown as ArgumentsHost,
      status,
      json,
    };
  };

  it('maps Prisma P2034 serialization conflict to HTTP 409 RESOURCE_CONFLICT', () => {
    const filter = new ApiExceptionFilter();
    const { host, status, json } = createHost();
    const err = new Prisma.PrismaClientKnownRequestError(
      'Transaction failed due to a write conflict or a deadlock',
      { code: 'P2034', clientVersion: '5.x' },
    );

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          code: 'RESOURCE_CONFLICT',
          message: expect.stringContaining('modified concurrently'),
        }),
      }),
    );
  });

  it('maps Prisma P2002 unique constraint to HTTP 409 UNIQUE_CONSTRAINT_FAILED', () => {
    const filter = new ApiExceptionFilter();
    const { host, status, json } = createHost();
    const err = new Prisma.PrismaClientKnownRequestError('Unique failed', {
      code: 'P2002',
      clientVersion: '5.x',
      meta: { target: ['idempotencyKey'] },
    });

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          code: 'UNIQUE_CONSTRAINT_FAILED',
        }),
      }),
    );
  });

  it('maps PostgreSQL 23P01 exclusion violation (no_overlapping_bookings) to HTTP 409 RESOURCE_CONFLICT', () => {
    const filter = new ApiExceptionFilter();
    const { host, status, json } = createHost();
    const err = new Prisma.PrismaClientUnknownRequestError(
      'PostgresError { code: "23P01", message: "conflicting key value violates exclusion constraint \\"no_overlapping_bookings\\"" }',
      { clientVersion: '5.x' },
    );

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.CONFLICT);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          code: 'RESOURCE_CONFLICT',
        }),
      }),
    );
  });

  it('maps Prisma P2028 transaction timeout to HTTP 503 SERVICE_UNAVAILABLE', () => {
    const filter = new ApiExceptionFilter();
    const { host, status, json } = createHost();
    const err = new Prisma.PrismaClientKnownRequestError('Transaction already closed', {
      code: 'P2028',
      clientVersion: '5.x',
    });

    filter.catch(err, host);

    expect(status).toHaveBeenCalledWith(HttpStatus.SERVICE_UNAVAILABLE);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: expect.objectContaining({
          code: 'SERVICE_UNAVAILABLE',
        }),
      }),
    );
  });
});
