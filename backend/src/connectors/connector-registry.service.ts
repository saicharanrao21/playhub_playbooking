import { Injectable, BadRequestException, Logger, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PrismaService } from '../prisma/prisma.service';
import { AuditService } from '../common/services/audit.service';
import { CONNECTOR_CATALOG, ConnectorCategory, ProviderDefinition } from './connector.types';

export class ConnectorNotConfiguredException extends ServiceUnavailableException {
  constructor(category: string, provider: string, missingKeys: string[]) {
    super(
      `Connector [${category}:${provider}] is missing required environment credentials: ${missingKeys.join(', ')}`,
    );
  }
}

@Injectable()
export class ConnectorRegistryService {
  private readonly logger = new Logger(ConnectorRegistryService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly configService: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  async listAllConnectors() {
    const dbConfigs = await this.prisma.connectorConfig.findMany();
    const byCategory = new Map(dbConfigs.map((c) => [c.category, c]));

    return (Object.keys(CONNECTOR_CATALOG) as ConnectorCategory[]).map((category) => {
      const catalog = CONNECTOR_CATALOG[category];
      const saved = byCategory.get(category);
      const activeProvider = saved?.activeProvider || catalog.defaultProvider;

      const providers = catalog.providers.map((p) => {
        const missingKeys = p.requiredEnvKeys.filter(
          (k) => !this.configService.get<string>(k),
        );
        const blockedInProd =
          !p.sandboxSafe && this.configService.get<string>('NODE_ENV') === 'production';

        return {
          ...p,
          isConfigured: missingKeys.length === 0 && !blockedInProd,
          missingEnvKeys: missingKeys,
          blockedInProduction: blockedInProd,
        };
      });

      const activeDef = providers.find((p) => p.id === activeProvider) || providers[0];

      return {
        category,
        label: catalog.label,
        description: catalog.description,
        activeProvider,
        fallbackOrder: saved?.fallbackOrder || [],
        isEnabled: saved?.isEnabled ?? true,
        config: saved?.config || {},
        healthStatus:
          saved?.healthStatus || (activeDef?.isConfigured ? 'HEALTHY' : 'UNCONFIGURED'),
        lastCheckedAt: saved?.lastCheckedAt || null,
        activeConfigured: Boolean(activeDef?.isConfigured),
        providers,
      };
    });
  }

  async updateConnector(
    adminId: string,
    category: string,
    dto: {
      activeProvider: string;
      fallbackOrder?: string[];
      isEnabled?: boolean;
      config?: Record<string, any>;
    },
  ) {
    const normalizedCat = category.toUpperCase() as ConnectorCategory;
    const catalog = CONNECTOR_CATALOG[normalizedCat];
    if (!catalog) {
      throw new BadRequestException(`Unknown connector category: ${category}`);
    }

    const providerDef = catalog.providers.find((p) => p.id === dto.activeProvider);
    if (!providerDef) {
      throw new BadRequestException(
        `Provider ${dto.activeProvider} is not valid for category ${normalizedCat}`,
      );
    }

    if (
      !providerDef.sandboxSafe &&
      this.configService.get<string>('NODE_ENV') === 'production'
    ) {
      throw new BadRequestException(
        `Provider ${dto.activeProvider} cannot be activated in production environment`,
      );
    }

    // Strip accidental secret-like keys from non-secret config JSON
    const safeConfig = this._stripSecretKeys(dto.config || {});
    const isConfigured = this._isProviderConfigured(providerDef);

    const saved = await this.prisma.connectorConfig.upsert({
      where: { category: normalizedCat },
      update: {
        activeProvider: dto.activeProvider,
        fallbackOrder: dto.fallbackOrder || [],
        isEnabled: dto.isEnabled ?? true,
        config: safeConfig,
        healthStatus: isConfigured ? 'UNKNOWN' : 'UNCONFIGURED',
        updatedById: adminId,
      },
      create: {
        category: normalizedCat,
        activeProvider: dto.activeProvider,
        fallbackOrder: dto.fallbackOrder || [],
        isEnabled: dto.isEnabled ?? true,
        config: safeConfig,
        healthStatus: isConfigured ? 'UNKNOWN' : 'UNCONFIGURED',
        updatedById: adminId,
      },
    });

    await this.auditService.record({
      userId: adminId,
      action: 'admin:connector_updated',
      resource: 'connector_config',
      resourceId: normalizedCat,
      payload: { activeProvider: dto.activeProvider, isEnabled: saved.isEnabled },
      status: 'success',
    });

    return saved;
  }

  async testConnectorHealth(adminId: string, category: string) {
    const normalizedCat = category.toUpperCase() as ConnectorCategory;
    const catalog = CONNECTOR_CATALOG[normalizedCat];
    if (!catalog) {
      throw new BadRequestException(`Unknown connector category: ${category}`);
    }

    const existing = await this.prisma.connectorConfig.findUnique({
      where: { category: normalizedCat },
    });
    const activeProvider = existing?.activeProvider || catalog.defaultProvider;
    const providerDef = catalog.providers.find((p) => p.id === activeProvider) || catalog.providers[0];

    const missingKeys = providerDef.requiredEnvKeys.filter(
      (k) => !this.configService.get<string>(k),
    );

    let healthStatus: 'HEALTHY' | 'DEGRADED' | 'UNCONFIGURED' = 'UNCONFIGURED';
    let detail = '';

    if (missingKeys.length > 0) {
      healthStatus = 'UNCONFIGURED';
      detail = `Missing environment secrets: ${missingKeys.join(', ')}`;
    } else if (activeProvider === 'OPENSTREETMAP_NOMINATIM') {
      try {
        const res = await fetch(
          'https://nominatim.openstreetmap.org/status.php?format=json',
          {
            headers: { 'User-Agent': 'PlayHubPlatform/1.0' },
            signal: AbortSignal.timeout(4000),
          },
        );
        healthStatus = res.ok ? 'HEALTHY' : 'DEGRADED';
        detail = res.ok
          ? 'OpenStreetMap Nominatim HTTP reachable'
          : `Nominatim responded with HTTP ${res.status}`;
      } catch (e: any) {
        healthStatus = 'DEGRADED';
        detail = `Nominatim probe error: ${e.message}`;
      }
    } else {
      healthStatus = 'HEALTHY';
      detail = `${providerDef.name} credentials verified in environment`;
    }

    await this.prisma.connectorConfig.upsert({
      where: { category: normalizedCat },
      update: {
        healthStatus,
        lastCheckedAt: new Date(),
        updatedById: adminId,
      },
      create: {
        category: normalizedCat,
        activeProvider,
        isEnabled: existing?.isEnabled ?? true,
        healthStatus,
        lastCheckedAt: new Date(),
        updatedById: adminId,
      },
    });

    await this.auditService.record({
      userId: adminId,
      action: 'admin:connector_health_tested',
      resource: 'connector_config',
      resourceId: normalizedCat,
      payload: { activeProvider, healthStatus, detail },
      status: healthStatus === 'HEALTHY' ? 'success' : 'failure',
    });

    return {
      category: normalizedCat,
      activeProvider,
      healthStatus,
      detail,
      missingEnvKeys: missingKeys,
      checkedAt: new Date().toISOString(),
    };
  }

  /**
   * Sends transactional email via active configured Email provider (Resend / SendGrid).
   * Fails loudly if unconfigured instead of silently spoofing delivery.
   */
  async sendTransactionalEmail(to: string, subject: string, html: string) {
    const cfg = await this.prisma.connectorConfig.findUnique({ where: { category: 'EMAIL' } });
    const provider = cfg?.activeProvider || 'RESEND';

    if (provider === 'RESEND') {
      const apiKey = this.configService.get<string>('RESEND_API_KEY');
      if (!apiKey) {
        throw new ConnectorNotConfiguredException('EMAIL', 'RESEND', ['RESEND_API_KEY']);
      }
      const from = this.configService.get<string>('EMAIL_FROM') || 'noreply@playhub.app';
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({ from, to, subject, html }),
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) {
        const body = await response.text();
        this.logger.error(`Resend API error [${response.status}]: ${body}`);
        throw new ServiceUnavailableException(`Email dispatch failed via Resend (${response.status})`);
      }
      return response.json();
    }

    if (provider === 'SENDGRID') {
      const apiKey = this.configService.get<string>('SENDGRID_API_KEY');
      if (!apiKey) {
        throw new ConnectorNotConfiguredException('EMAIL', 'SENDGRID', ['SENDGRID_API_KEY']);
      }
      const from = this.configService.get<string>('EMAIL_FROM') || 'noreply@playhub.app';
      const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          personalizations: [{ to: [{ email: to }] }],
          from: { email: from },
          subject,
          content: [{ type: 'text/html', value: html }],
        }),
        signal: AbortSignal.timeout(6000),
      });
      if (!response.ok) {
        throw new ServiceUnavailableException(`Email dispatch failed via SendGrid (${response.status})`);
      }
      return { sent: true, provider: 'SENDGRID' };
    }

    throw new ConnectorNotConfiguredException('EMAIL', provider, ['EMAIL_PROVIDER_KEY']);
  }

  private _isProviderConfigured(def: ProviderDefinition): boolean {
    if (!def.sandboxSafe && this.configService.get<string>('NODE_ENV') === 'production') {
      return false;
    }
    return def.requiredEnvKeys.every((k) => Boolean(this.configService.get<string>(k)));
  }

  private _stripSecretKeys(obj: Record<string, any>): Record<string, any> {
    const clean: Record<string, any> = {};
    for (const [k, v] of Object.entries(obj)) {
      const low = k.toLowerCase();
      if (low.includes('secret') || low.includes('password') || low.includes('token') || low.includes('apikey')) {
        continue;
      }
      clean[k] = v;
    }
    return clean;
  }
}
