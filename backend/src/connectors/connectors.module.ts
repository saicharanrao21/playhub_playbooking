import { Global, Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { AuditService } from '../common/services/audit.service';
import { ConnectorRegistryService } from './connector-registry.service';
import { ConnectorsController } from './connectors.controller';

@Global()
@Module({
  imports: [PrismaModule],
  controllers: [ConnectorsController],
  providers: [ConnectorRegistryService, AuditService],
  exports: [ConnectorRegistryService],
})
export class ConnectorsModule {}
