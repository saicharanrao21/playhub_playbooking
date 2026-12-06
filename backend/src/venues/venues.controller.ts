import { Controller, Get, Post, Patch, Body, UseGuards, Param, Query, ParseArrayPipe } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth, ApiHeader } from '@nestjs/swagger';
import { VenuesService } from './venues.service';
import { CreateVenueDto } from './dto/create-venue.dto';
import { UpdateVenueDto } from './dto/update-venue.dto';
import { OperatingHoursDto } from './dto/operating-hours.dto';
import { PaginationDto } from '../common/dto/pagination.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { OrganizationGuard } from '../common/guards/organization.guard';
import { RequirePermission } from '../common/decorators/require-permission.decorator';
import { PermissionsGuard } from '../common/guards/permissions.guard';
import { OrganizationContext } from '../common/decorators/organization-context.decorator';
import { Permissions } from '../common/constants/permissions';

@ApiTags('venues')
@Controller('organizations/:organizationId/venues')
@UseGuards(JwtAuthGuard, OrganizationGuard, PermissionsGuard)
@ApiBearerAuth()
@ApiHeader({ name: 'x-organization-id', required: false })
export class VenuesController {
  constructor(private readonly venuesService: VenuesService) {}

  @Post()
  @RequirePermission(Permissions.VENUE_CREATE)
  @ApiOperation({ summary: 'Create a new venue' })
  async create(
    @OrganizationContext() organizationId: string,
    @Query('businessId') businessId: string,
    @Body() dto: CreateVenueDto,
  ) {
    return this.venuesService.create(organizationId, businessId, dto);
  }

  @Get()
  @RequirePermission(Permissions.VENUE_READ)
  @ApiOperation({ summary: 'List all venues for a business or organization' })
  async findAll(
    @OrganizationContext() organizationId: string,
    @Query() pagination: PaginationDto,
    @Query('businessId') businessId?: string,
  ) {
    return this.venuesService.findAll(organizationId, {
      businessId,
      skip: pagination.skip,
      take: pagination.limit,
    });
  }

  @Get(':id')
  @RequirePermission(Permissions.VENUE_READ)
  @ApiOperation({ summary: 'Get a specific venue' })
  async findOne(
    @OrganizationContext() organizationId: string,
    @Param('id') id: string,
  ) {
    return this.venuesService.findOne(organizationId, id);
  }

  @Patch(':id')
  @RequirePermission(Permissions.VENUE_UPDATE)
  @ApiOperation({ summary: 'Update a venue' })
  async update(
    @OrganizationContext() organizationId: string,
    @Param('id') id: string,
    @Body() dto: UpdateVenueDto,
  ) {
    return this.venuesService.update(organizationId, id, dto);
  }

  @Patch(':id/operating-hours')
  @RequirePermission(Permissions.VENUE_UPDATE) // Or dedicated permission if preferred
  @ApiOperation({ summary: 'Update venue operating hours' })
  async updateOperatingHours(
    @OrganizationContext() organizationId: string,
    @Param('id') id: string,
    @Body(new ParseArrayPipe({ items: OperatingHoursDto })) hours: OperatingHoursDto[],
  ) {
    return this.venuesService.updateOperatingHours(organizationId, id, hours);
  }
}
