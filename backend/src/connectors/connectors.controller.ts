import { Body, Controller, Get, Param, Post, Put, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { IsArray, IsBoolean, IsObject, IsOptional, IsString, IsNotEmpty } from 'class-validator';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PlatformAdminGuard } from '../common/guards/platform-admin.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserIdentity } from '../common/interfaces/user-identity.interface';
import { ConnectorRegistryService } from './connector-registry.service';

export class UpdateConnectorDto {
  @IsString()
  @IsNotEmpty()
  activeProvider: string;

  @IsOptional()
  @IsArray()
  @IsString({ each: true })
  fallbackOrder?: string[];

  @IsOptional()
  @IsBoolean()
  isEnabled?: boolean;

  @IsOptional()
  @IsObject()
  config?: Record<string, any>;
}

@ApiTags('admin-connectors')
@Controller('admin/connectors')
@UseGuards(JwtAuthGuard, PlatformAdminGuard)
@ApiBearerAuth()
export class ConnectorsController {
  constructor(private readonly registry: ConnectorRegistryService) {}

  @Get()
  @ApiOperation({ summary: 'List all platform connector categories, providers, and live config health' })
  listConnectors() {
    return this.registry.listAllConnectors();
  }

  @Put(':category')
  @ApiOperation({ summary: 'Update active provider, fallback chain, and non-secret config for a category' })
  updateConnector(
    @CurrentUser() admin: UserIdentity,
    @Param('category') category: string,
    @Body() dto: UpdateConnectorDto,
  ) {
    return this.registry.updateConnector(admin.userId, category, dto);
  }

  @Post(':category/test')
  @ApiOperation({ summary: 'Run real credential/connectivity health test on active provider' })
  testConnector(
    @CurrentUser() admin: UserIdentity,
    @Param('category') category: string,
  ) {
    return this.registry.testConnectorHealth(admin.userId, category);
  }
}
