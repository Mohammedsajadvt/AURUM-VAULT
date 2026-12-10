import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Post,
  Put,
  Query,
  Req,
  Res,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import { CurrentUser } from '../auth/current-user.decorator.js';
import { JwtAuthGuard } from '../auth/jwt-auth.guard.js';
import type { AuthUser } from '../auth/jwt.strategy.js';
import { DriveBackupService } from './drive-backup.service.js';
import {
  CreateDriveOAuthUrlDto,
  UpsertDriveConnectionDto,
} from './dto/finance.dto.js';

function escapeHtml(raw: string): string {
  return raw
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

@Controller('api/backup')
export class BackupController {
  constructor(private readonly driveBackupService: DriveBackupService) {}

  @Get('status')
  @UseGuards(JwtAuthGuard)
  getStatus(@CurrentUser() user: AuthUser) {
    return this.driveBackupService.getStatusForUser(user.userId);
  }

  @Put('connection')
  @UseGuards(JwtAuthGuard)
  upsertConnection(
    @CurrentUser() user: AuthUser,
    @Body() dto: UpsertDriveConnectionDto,
  ) {
    return this.driveBackupService.upsertUserConnection(user.userId, dto);
  }

  @Delete('connection')
  @UseGuards(JwtAuthGuard)
  disconnectConnection(@CurrentUser() user: AuthUser) {
    return this.driveBackupService.disconnectUserConnection(user.userId);
  }

  @Post('oauth/url')
  @UseGuards(JwtAuthGuard)
  createOAuthUrl(
    @CurrentUser() user: AuthUser,
    @Req() req: Request,
    @Body() body: CreateDriveOAuthUrlDto,
  ) {
    const forwardedProto = req.headers['x-forwarded-proto'];
    const proto = Array.isArray(forwardedProto)
      ? forwardedProto[0]
      : forwardedProto?.split(',')[0]?.trim() || req.protocol || 'http';
    const forwardedHost = req.headers['x-forwarded-host'];
    const host = Array.isArray(forwardedHost)
      ? forwardedHost[0]
      : forwardedHost?.split(',')[0]?.trim() ||
        req.get('host') ||
        'localhost:4000';

    const redirectUri =
      process.env.GOOGLE_DRIVE_REDIRECT_URI?.trim() ||
      `${proto}://${host}/api/backup/oauth/callback`;

    return this.driveBackupService.createOAuthUrl(user.userId, {
      folderInput: body?.folderInput,
      origin: body?.origin,
      redirectUri,
      clientId: body?.clientId,
      clientSecret: body?.clientSecret,
    });
  }

  @Get('oauth/callback')
  async oauthCallback(
    @Res() res: Response,
    @Query('code') code?: string,
    @Query('state') state?: string,
    @Query('error') oauthError?: string,
  ) {
    const defaultOrigin =
      process.env.FRONTEND_URL?.split(',')[0]?.trim() ||
      'http://localhost:3000';

    if (oauthError || !code || !state) {
      const msg = escapeHtml(
        oauthError || 'Google authorization was cancelled or missing code.',
      );
      return res
        .status(400)
        .type('text/html; charset=utf-8')
        .send(
          this.renderOAuthPopupHtml({
            ok: false,
            message: msg,
            origin: defaultOrigin,
          }),
        );
    }

    try {
      const result = await this.driveBackupService.handleOAuthCallback(
        code,
        state,
      );
      return res
        .status(200)
        .type('text/html; charset=utf-8')
        .send(
          this.renderOAuthPopupHtml({
            ok: true,
            message: result.email
              ? `Connected Google Drive (${escapeHtml(result.email)}).`
              : 'Connected Google Drive.',
            email: result.email,
            origin: result.origin || defaultOrigin,
          }),
        );
    } catch (err) {
      const msg = escapeHtml(
        err instanceof Error ? err.message : 'Google Drive connection failed.',
      );
      return res
        .status(400)
        .type('text/html; charset=utf-8')
        .send(
          this.renderOAuthPopupHtml({
            ok: false,
            message: msg,
            origin: defaultOrigin,
          }),
        );
    }
  }

  private renderOAuthPopupHtml(params: {
    ok: boolean;
    message: string;
    email?: string;
    origin: string;
  }): string {
    const payloadJson = JSON.stringify({
      type: 'AURUM_DRIVE_OAUTH',
      ok: params.ok,
      email: params.email ?? '',
      message: params.message,
    });
    const safeOrigin = escapeHtml(params.origin);
    return `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>Aurum Vault — Google Drive</title></head>
<body style="background:#09090b;color:#f4f4f5;font-family:system-ui,sans-serif;display:flex;align-items:center;justify-content:center;min-height:100vh;margin:0;padding:24px;">
  <div style="max-width:420px;border:1px solid rgba(212,175,55,0.35);background:#111114;border-radius:16px;padding:24px;text-align:center;">
    <h2 style="margin:0 0 8px;color:${params.ok ? '#d4af37' : '#fda4af'};font-size:18px;">
      ${params.ok ? 'Google Drive Connected' : 'Google Drive Connection Issue'}
    </h2>
    <p style="margin:0 0 18px;font-size:13px;color:#d4d4d8;">${params.message}</p>
    <a href="${safeOrigin}" style="display:inline-block;padding:10px 18px;border-radius:10px;background:#d4af37;color:#09090b;font-weight:600;font-size:13px;text-decoration:none;">Return to Aurum Vault</a>
  </div>
  <script>
    (function () {
      try {
        if (window.opener && !window.opener.closed) {
          window.opener.postMessage(${payloadJson}, '*');
          setTimeout(function () { window.close(); }, 600);
        }
      } catch (e) {}
    })();
  </script>
</body>
</html>`;
  }

  @Post('run-now')
  @UseGuards(JwtAuthGuard)
  runNowForUser(
    @CurrentUser() user: AuthUser,
    @Query('month') month?: string,
  ) {
    return this.driveBackupService.backupSingleUserById(
      user.userId,
      month,
      true,
    );
  }

  @Post('cron/monthly-drive')
  runMonthlyCronBackup(
    @Headers('x-cron-secret') cronSecretHeader?: string,
    @Headers('authorization') authHeader?: string,
    @Query('month') month?: string,
    @Query('force') force?: string,
  ) {
    const provided = cronSecretHeader || authHeader;
    if (!this.driveBackupService.verifyCronSecret(provided)) {
      throw new UnauthorizedException('Invalid backup cron secret');
    }
    return this.driveBackupService.backupAllUsersForMonth(month, {
      force: force === 'true',
    });
  }
}
