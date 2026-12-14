import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.strategy.js';
import { WhatsAppService } from './whatsapp.service.js';

@Controller('api/whatsapp')
@UseGuards(JwtAuthGuard)
export class WhatsAppController {
  constructor(private readonly whatsAppService: WhatsAppService) {}

  @Get('status')
  getStatus(@CurrentUser() user: AuthUser) {
    return this.whatsAppService.getStatus(user.userId);
  }

  @Post('connect')
  connect(@CurrentUser() user: AuthUser) {
    return this.whatsAppService.startLinking(user.userId);
  }

  @Post('disconnect')
  disconnect(@CurrentUser() user: AuthUser) {
    return this.whatsAppService.disconnect(user.userId);
  }
}
