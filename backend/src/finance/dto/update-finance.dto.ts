import { PartialType } from '@nestjs/swagger';
import { IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { CreateCommissionConfigDto } from './create-commission-config.dto';

export class UpdateCommissionConfigDto extends PartialType(CreateCommissionConfigDto) {}

export class CompletePayoutDto {
  @ApiProperty({ example: 'UTR_9988776655' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  providerReference: string;
}

export class FailPayoutDto {
  @ApiProperty({ example: 'Beneficiary bank rejected NEFT credit' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  reason?: string;
}
