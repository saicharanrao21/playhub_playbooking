import { IsInt, IsOptional, IsString, Max, MaxLength, Min, IsIn } from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class CreateReviewDto {
  @ApiProperty({ minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  rating: number;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  comment?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  bookingId?: string;
}

export class ModerateReviewDto {
  @ApiProperty({ enum: ['PUBLISHED', 'FLAGGED', 'HIDDEN'] })
  @IsIn(['PUBLISHED', 'FLAGGED', 'HIDDEN'])
  status: 'PUBLISHED' | 'FLAGGED' | 'HIDDEN';

  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @MaxLength(500)
  moderationNotes?: string;
}
