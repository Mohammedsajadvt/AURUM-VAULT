import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import type { Request } from 'express';
import { AuthService } from './auth.service.js';
import { CurrentUser } from './current-user.decorator.js';
import {
  ForgotPasswordDto,
  ResetPasswordDto,
  SendVerificationOtpDto,
  SignInDto,
  SignUpDto,
  VerifyEmailOtpDto,
  VerifyResetTokenDto,
} from './dto/auth.dto.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import type { AuthUser } from './jwt.strategy.js';

@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('signup')
  signUp(@Body() dto: SignUpDto) {
    return this.authService.signUp(dto);
  }

  @Post('signin')
  signIn(@Body() dto: SignInDto) {
    return this.authService.signIn(dto);
  }

  private extractClientIp(req: Request): string {
    const forwarded = req.headers['x-forwarded-for'];
    const ip =
      (Array.isArray(forwarded) ? forwarded[0] : forwarded?.split(',')[0]) ||
      req.ip ||
      'unknown';
    return ip.trim();
  }

  @Post('send-verification-otp')
  sendVerificationOtp(
    @Body() dto: SendVerificationOtpDto,
    @Req() req: Request,
  ) {
    return this.authService.sendVerificationOtp(dto, this.extractClientIp(req));
  }

  @Post('verify-email-otp')
  verifyEmailOtp(@Body() dto: VerifyEmailOtpDto, @Req() req: Request) {
    return this.authService.verifyEmailOtp(dto, this.extractClientIp(req));
  }

  @Post('forgot-password')
  forgotPassword(@Body() dto: ForgotPasswordDto, @Req() req: Request) {
    return this.authService.forgotPassword(dto, this.extractClientIp(req));
  }

  @Post('verify-reset-token')
  verifyResetToken(@Body() dto: VerifyResetTokenDto, @Req() req: Request) {
    return this.authService.verifyResetToken(dto, this.extractClientIp(req));
  }

  @Post('reset-password')
  resetPassword(@Body() dto: ResetPasswordDto, @Req() req: Request) {
    return this.authService.resetPassword(dto, this.extractClientIp(req));
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  me(@CurrentUser() user: AuthUser) {
    return {
      id: user.userId,
      name: user.name,
      email: user.email,
      ...(user.tokenExpiresAt ? { expiresAt: user.tokenExpiresAt } : {}),
    };
  }
}
