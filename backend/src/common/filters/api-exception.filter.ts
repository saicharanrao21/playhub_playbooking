import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from '@nestjs/common';
import { Request, Response } from 'express';
import { Prisma } from '@prisma/client';

@Catch()
export class ApiExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(ApiExceptionFilter.name);

  catch(exception: any, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<Request>();
    const requestId = request['requestId'];

    let status =
      exception instanceof HttpException
        ? exception.getStatus()
        : HttpStatus.INTERNAL_SERVER_ERROR;

    let message =
      exception instanceof HttpException
        ? exception.getResponse()
        : 'Internal server error';

    // Handle Prisma Errors
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      status = this._getPrismaStatus(exception.code);
      message = this._handlePrismaError(exception);
    } else if (exception instanceof Prisma.PrismaClientUnknownRequestError) {
      const rawMsg = exception.message || '';
      if (rawMsg.includes('23P01') || rawMsg.includes('no_overlapping_bookings')) {
        status = HttpStatus.CONFLICT;
        message = 'The requested slot is already booked or updated concurrently. Please refresh and retry.';
      } else if (rawMsg.includes('40001') || rawMsg.includes('could not serialize access')) {
        status = HttpStatus.CONFLICT;
        message = 'The requested slot or resource was modified concurrently. Please refresh and retry.';
      }
    } else if (exception instanceof Prisma.PrismaClientValidationError) {
      status = HttpStatus.UNPROCESSABLE_ENTITY;
      message = 'Validation failed in the database layer.';
    }

    const isProduction = process.env.NODE_ENV === 'production';

    // Standardized error structure
    const errorResponse = {
      error: {
        code: this._getErrorCode(status, exception),
        message: this._formatMessage(message, status, isProduction),
        requestId: requestId,
        timestamp: new Date().toISOString(),
        path: request.url,
      },
    };

    // Log the error (Sanitized)
    if (status >= 500) {
      this.logger.error(
        `[${requestId}] ${request.method} ${request.url} - ${status} - ${exception.message}`,
        exception.stack,
      );
    } else {
      const codeTag =
        exception instanceof Prisma.PrismaClientKnownRequestError ? ` (${exception.code})` : '';
      this.logger.warn(
        `[${requestId}] ${request.method} ${request.url} - ${status}${codeTag} - ${JSON.stringify(message)}`,
      );
    }

    response.status(status).json(errorResponse);
  }

  private _formatMessage(message: any, status: number, isProduction: boolean): string {
    if (isProduction && status === HttpStatus.INTERNAL_SERVER_ERROR) {
      return 'An internal server error occurred.';
    }

    if (typeof message === 'string') return message;

    // Handle NestJS ValidationPipe response
    if (message.message && Array.isArray(message.message)) {
      return message.message.join(', ');
    }

    return message.message || 'An unexpected error occurred';
  }

  private _getErrorCode(status: number, exception: any): string {
    if (exception.response?.code) return exception.response.code;
    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') return 'UNIQUE_CONSTRAINT_FAILED';
      if (exception.code === 'P2025') return 'RESOURCE_NOT_FOUND';
      if (exception.code === 'P2034') return 'RESOURCE_CONFLICT';
    }

    switch (status) {
      case 400: return 'BAD_REQUEST';
      case 401: return 'AUTH_REQUIRED';
      case 403: return 'INSUFFICIENT_PERMISSIONS';
      case 404: return 'RESOURCE_NOT_FOUND';
      case 409: return 'RESOURCE_CONFLICT';
      case 422: return 'VALIDATION_ERROR';
      case 429: return 'RATE_LIMITED';
      case 503: return 'SERVICE_UNAVAILABLE';
      default: return 'INTERNAL_ERROR';
    }
  }

  private _getPrismaStatus(code: string): number {
    switch (code) {
      case 'P2002':
      case 'P2034':
        return HttpStatus.CONFLICT;
      case 'P2025':
        return HttpStatus.NOT_FOUND;
      case 'P2028':
        return HttpStatus.SERVICE_UNAVAILABLE;
      default:
        return HttpStatus.BAD_REQUEST;
    }
  }

  private _handlePrismaError(error: Prisma.PrismaClientKnownRequestError): string {
    const isProduction = process.env.NODE_ENV === 'production';
    switch (error.code) {
      case 'P2002':
        if (isProduction) return 'A unique constraint was violated.';
        const target = (error.meta?.target as string[])?.join(', ');
        return `Unique constraint failed on the fields: ${target}`;
      case 'P2025':
        return 'An operation failed because it depends on one or more records that were not found.';
      case 'P2028':
        return 'Server busy processing concurrent transactions. Please retry.';
      case 'P2034':
        return 'The requested slot or resource was modified concurrently. Please refresh and retry.';
      default:
        return 'A database error occurred.';
    }
  }
}
