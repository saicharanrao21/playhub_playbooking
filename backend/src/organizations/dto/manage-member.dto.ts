import { IsEmail, IsNotEmpty, IsObject, IsOptional, IsString } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class InviteMemberDto {
  @ApiProperty({ example: 'manager@venue.com' })
  @IsEmail()
  email: string;

  @ApiPropertyOptional({ example: 'Priya Verma' })
  @IsOptional()
  @IsString()
  fullName?: string;

  @ApiProperty({ example: 'VENUE_MANAGER', enum: ['BUSINESS_OWNER', 'VENUE_MANAGER', 'STAFF'] })
  @IsString()
  @IsNotEmpty()
  roleName: string;
}

export class UpdateMemberRoleDto {
  @ApiPropertyOptional({ example: 'STAFF' })
  @IsOptional()
  @IsString()
  roleName?: string;
}

export class UpdateOrganizationSettingsDto {
  @ApiPropertyOptional()
  @IsObject()
  settings: Record<string, any>;
}
