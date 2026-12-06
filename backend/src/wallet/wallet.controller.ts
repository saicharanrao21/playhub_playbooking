import { Controller, Get, Post, Body, Query, Req, UseGuards } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { WalletService } from './wallet.service';
import { WalletTopupDto } from './dto/wallet.dto';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { UserIdentity } from '../common/interfaces/user-identity.interface';
import { PaginationDto } from '../common/dto/pagination.dto';

@ApiTags('wallet')
@Controller('wallet')
@UseGuards(JwtAuthGuard)
@ApiBearerAuth()
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get()
  @ApiOperation({ summary: 'Get authenticated customer wallet balance and recent transactions' })
  getWallet(@CurrentUser() user: UserIdentity, @Query() pagination: PaginationDto) {
    return this.walletService.getWalletSummary(user.userId, pagination.skip, pagination.limit);
  }

  @Post('topup')
  @ApiOperation({ summary: 'Add verified credits to PlayHub wallet' })
  topup(
    @CurrentUser() user: UserIdentity,
    @Body() dto: WalletTopupDto,
    @Req() req: any,
  ) {
    const idemp = dto.idempotencyKey || req.headers['x-idempotency-key'];
    return this.walletService.creditWallet(
      user.userId,
      dto.amount,
      'TOPUP',
      dto.referenceId,
      dto.description || 'PlayHub Wallet Top-up',
      idemp,
    );
  }
}
