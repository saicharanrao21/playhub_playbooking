import { IsBoolean, IsEnum } from 'class-validator';
import { ApiProperty } from '@nestjs/swagger';
import { CommunicationCategory, CommunicationChannel } from '@prisma/client';

export class UpdatePreferenceDto {
  @ApiProperty({ enum: CommunicationCategory })
  @IsEnum(CommunicationCategory)
  category: CommunicationCategory;

  @ApiProperty({ enum: CommunicationChannel })
  @IsEnum(CommunicationChannel)
  channel: CommunicationChannel;

  @ApiProperty()
  @IsBoolean()
  isEnabled: boolean;
}
