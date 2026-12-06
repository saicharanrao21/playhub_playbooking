import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
  Inject,
  Optional,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { AnalyticsService } from './analytics.service';
import { ExportReportDto, ReportType, ExportFormat } from './dto/export-report.dto';
import { STORAGE_PROVIDER, StorageProvider } from '../common/storage/storage-provider.interface';
import { QueueService } from '../queues/queue.service';
import { AuditService } from '../common/services/audit.service';
import { MetricsService } from '../observability/metrics.service';

@Injectable()
export class ReportsService {
  private readonly logger = new Logger(ReportsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly analyticsService: AnalyticsService,
    @Inject(STORAGE_PROVIDER) private readonly storageProvider: StorageProvider,
    private readonly auditService: AuditService,
    @Optional() private readonly queueService?: QueueService,
    @Optional() private readonly metricsService?: MetricsService,
  ) {}

  /**
   * Generates RFC 4180-compliant CSV export for bookings, revenue, or payouts.
   */
  async generateCsvExport(organizationId: string | undefined, dto: ExportReportDto): Promise<string> {
    const range = this.analyticsService.getDateRange(dto);

    if (dto.reportType === ReportType.BOOKINGS) {
      const bookings = await this.prisma.booking.findMany({
        where: {
          ...(organizationId ? { organizationId } : {}),
          createdAt: { gte: range.start, lte: range.end },
        },
        include: {
          user: { select: { fullName: true, email: true } },
          facility: { include: { venue: true } },
        },
        orderBy: { createdAt: 'desc' },
        take: 1000,
      });

      const rows = [
        ['Booking ID', 'Customer Name', 'Customer Email', 'Venue', 'Facility', 'Status', 'Total Price (INR)', 'Created At'],
      ];

      for (const b of bookings) {
        rows.push([
          b.id,
          this.escapeCsv(b.user?.fullName || 'N/A'),
          this.escapeCsv(b.user?.email || 'N/A'),
          this.escapeCsv(b.facility?.venue?.name || 'N/A'),
          this.escapeCsv(b.facility?.name || 'N/A'),
          b.status,
          b.totalPrice.toString(),
          b.createdAt.toISOString(),
        ]);
      }

      return rows.map((r) => r.join(',')).join('\n');
    }

    if (dto.reportType === ReportType.REVENUE || dto.reportType === ReportType.PAYOUTS) {
      const payouts = await this.prisma.payout.findMany({
        where: {
          ...(organizationId ? { organizationId } : {}),
          createdAt: { gte: range.start, lte: range.end },
        },
        orderBy: { createdAt: 'desc' },
        take: 1000,
      });

      const rows = [
        ['Payout ID', 'Organization ID', 'Amount (INR)', 'Status', 'Provider', 'Initiated At', 'Completed At'],
      ];

      for (const p of payouts) {
        rows.push([
          p.id,
          p.organizationId,
          p.amount.toString(),
          p.status,
          p.provider || 'MOCK',
          p.initiatedAt ? p.initiatedAt.toISOString() : 'N/A',
          p.completedAt ? p.completedAt.toISOString() : 'N/A',
        ]);
      }

      return rows.map((r) => r.join(',')).join('\n');
    }

    throw new BadRequestException(`Unsupported CSV report type [${dto.reportType}]`);
  }

  /**
   * Enqueues an asynchronous PDF report generation job in BullMQ.
   */
  async requestPdfReportJob(userId: string, organizationId: string | undefined, dto: ExportReportDto) {
    const range = this.analyticsService.getDateRange(dto);

    const reportJob = await this.prisma.reportJob.create({
      data: {
        organizationId: organizationId || null,
        userId,
        reportType: dto.reportType,
        format: ExportFormat.PDF,
        status: 'QUEUED',
        startDate: range.start,
        endDate: range.end,
        filters: dto as any,
      },
    });

    const queuedJob = this.queueService
      ? await this.queueService.addReportJob('generate-pdf-report', { reportJobId: reportJob.id })
      : null;

    if (!queuedJob) {
      // Synchronous fallback when Redis/BullMQ queue is disabled or unavailable
      await this.processPdfReportJob(reportJob.id);
    }

    return {
      reportJobId: reportJob.id,
      status: 'QUEUED',
    };
  }

  /**
   * Asynchronous worker handler for PDF report compilation and storage.
   */
  async processPdfReportJob(reportJobId: string) {
    const job = await this.prisma.reportJob.findUnique({ where: { id: reportJobId } });
    if (!job) return;

    await this.prisma.reportJob.update({
      where: { id: reportJobId },
      data: { status: 'PROCESSING' },
    });

    try {
      const key = `reports/${job.organizationId || 'platform'}/${job.reportType}_${job.id}.pdf`;

      const lines = await this._buildReportSummaryLines(job);
      const pdfBuffer = this._renderSimplePdfDocument(
        `PlayHub ${job.reportType} Report`,
        lines,
      );

      if (typeof this.storageProvider.upload === 'function') {
        await this.storageProvider.upload({
          key,
          buffer: pdfBuffer,
          mimeType: 'application/pdf',
          isPublic: false,
        });
      }

      const presigned = await this.storageProvider.createPresignedDownload({
        key,
        ttlSeconds: 86400, // 24 hours
      });

      await this.prisma.reportJob.update({
        where: { id: reportJobId },
        data: {
          status: 'READY',
          fileKey: key,
          downloadUrl: presigned.downloadUrl,
          completedAt: new Date(),
        },
      });

      if (this.metricsService) {
        this.metricsService.cacheOperationsTotal.inc({ operation: 'pdf_report', result: 'success' });
      }
    } catch (err) {
      this.logger.error(`PDF report generation failed for [${reportJobId}]: ${err.message}`, err.stack);
      await this.prisma.reportJob.update({
        where: { id: reportJobId },
        data: {
          status: 'FAILED',
          errorReason: err.message,
        },
      });
    }
  }

  async getReportJobStatus(userId: string, reportJobId: string) {
    const job = await this.prisma.reportJob.findUnique({ where: { id: reportJobId } });
    if (!job) throw new NotFoundException('Report job not found');

    if (job.userId !== userId) {
      throw new BadRequestException('Unauthorized access to report job');
    }

    return job;
  }

  private async _buildReportSummaryLines(job: any): Promise<string[]> {
    const start = job.startDate ? new Date(job.startDate) : new Date(Date.now() - 30 * 86400000);
    const end = job.endDate ? new Date(job.endDate) : new Date();
    const orgFilter = job.organizationId ? { organizationId: job.organizationId } : {};

    const [bookingCount, paymentAgg] = await Promise.all([
      Promise.resolve(
        this.prisma.booking.count({
          where: { ...orgFilter, createdAt: { gte: start, lte: end } },
        }),
      ).catch(() => 0),
      Promise.resolve(
        this.prisma.payment.aggregate({
          where: { ...orgFilter, status: 'CAPTURED', createdAt: { gte: start, lte: end } },
          _sum: { amount: true },
          _count: { id: true },
        }),
      ).catch(() => null),
    ]);

    return [
      `Report Type: ${job.reportType}`,
      `Organization Scope: ${job.organizationId || 'Platform-Wide'}`,
      `Date Window: ${start.toISOString().slice(0, 10)} to ${end.toISOString().slice(0, 10)}`,
      `Generated At: ${new Date().toISOString()}`,
      `Total Bookings in Window: ${bookingCount ?? 0}`,
      `Captured Payments Count: ${paymentAgg?._count?.id || 0}`,
      `Captured Gross Volume (INR): ${Number(paymentAgg?._sum?.amount || 0).toFixed(2)}`,
    ];
  }

  private _renderSimplePdfDocument(title: string, lines: string[]): Buffer {
    const sanitize = (text: string) =>
      text.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

    const textCommands = [
      'BT',
      '/F1 16 Tf',
      '50 760 Td',
      `(${sanitize(title)}) Tj`,
      '/F1 11 Tf',
      ...lines.map((line) => `0 -22 Td (${sanitize(line)}) Tj`),
      'ET',
    ].join('\n');

    const objects = [
      '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
      '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
      '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
      `4 0 obj\n<< /Length ${Buffer.byteLength(textCommands, 'utf8')} >>\nstream\n${textCommands}\nendstream\nendobj\n`,
      '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    ];

    let pdf = '%PDF-1.4\n';
    const offsets: number[] = [0];
    for (const obj of objects) {
      offsets.push(Buffer.byteLength(pdf, 'utf8'));
      pdf += obj;
    }
    const xrefStart = Buffer.byteLength(pdf, 'utf8');
    pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i <= objects.length; i++) {
      pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`;
    return Buffer.from(pdf, 'utf8');
  }

  private escapeCsv(field: string): string {
    if (!field) return '""';
    const escaped = field.replace(/"/g, '""');
    return `"${escaped}"`;
  }
}
