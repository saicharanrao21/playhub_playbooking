import {
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  Length,
  MaxLength,
  MinLength,
} from 'class-validator';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class RequestOtpDto {
  @ApiPropertyOptional({ example: 'user@playhub.com' })
  @IsOptional()
  @IsEmail()
  @MaxLength(100)
  email?: string;

  @ApiPropertyOptional({ example: '+919876543210' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  phoneNumber?: string;

  @ApiPropertyOptional({
    enum: ['OTP', 'EMAIL_VERIFICATION', 'PHONE_VERIFICATION', 'PASSWORD_RESET'],
  })
  @IsOptional()
  @IsIn(['OTP', 'EMAIL_VERIFICATION', 'PHONE_VERIFICATION', 'PASSWORD_RESET'])
  purpose?: string;
}

export class VerifyOtpDto {
  @ApiProperty({ example: 'user@playhub.com' })
  @IsString()
  @IsNotEmpty()
  @MaxLength(120)
  identifier: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(4, 10)
  code: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsIn(['OTP', 'EMAIL_VERIFICATION', 'PHONE_VERIFICATION', 'PASSWORD_RESET'])
  purpose?: string;
}

export class ForgotPasswordDto {
  @ApiProperty({ example: 'user@playhub.com' })
  @IsEmail()
  @MaxLength(100)
  email: string;
}

export class ResetPasswordDto {
  @ApiProperty({ example: 'user@playhub.com' })
  @IsEmail()
  @MaxLength(100)
  email: string;

  @ApiProperty({ example: '123456' })
  @IsString()
  @Length(4, 10)
  code: string;

  @ApiProperty({ minLength: 8 })
  @IsString()
  @MinLength(8)
  @MaxLength(64)
  newPassword: string;
}
