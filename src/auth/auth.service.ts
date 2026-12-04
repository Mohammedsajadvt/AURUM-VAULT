import crypto from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import type { Model } from 'mongoose';
import { Resend } from 'resend';
import type {
  ForgotPasswordDto,
  ResetPasswordDto,
  SignInDto,
  SignUpDto,
  VerifyResetTokenDto,
} from './dto/auth.dto.js';
import type { JwtPayload } from './jwt.strategy.js';
import { User, type UserDocument } from './schemas/user.schema.js';

const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 5;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly resetRateLimitMap = new Map<string, number[]>();

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly jwtService: JwtService,
  ) {}

  private buildAuthResponse(user: UserDocument) {
    const id = String(user._id);
    const payload: JwtPayload = {
      sub: id,
      email: user.email,
      name: user.name,
    };
    return {
      accessToken: this.jwtService.sign(payload),
      user: {
        id,
        name: user.name,
        email: user.email,
      },
    };
  }

  private hashResetToken(rawToken: string): string {
    return crypto.createHash('sha256').update(rawToken).digest('hex');
  }

  private assertResetRateLimit(key: string): void {
    const now = Date.now();
    const recent = (this.resetRateLimitMap.get(key) ?? []).filter(
      (ts) => now - ts < RATE_LIMIT_WINDOW_MS,
    );
    if (recent.length >= RATE_LIMIT_MAX_ATTEMPTS) {
      throw new HttpException(
        'Too many password reset requests. Please try again in 15 minutes.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
    recent.push(now);
    this.resetRateLimitMap.set(key, recent);
  }

  private resolveFrontendUrl(): string {
    const raw = process.env.FRONTEND_URL || 'http://localhost:3000';
    const first = raw
      .split(',')
      .map((s) => s.trim().replace(/\/+$/, ''))
      .find((s) => s && s !== '*');
    return first || 'http://localhost:3000';
  }

  private async sendResetEmail(email: string, rawToken: string): Promise<void> {
    const resetLink = `${this.resolveFrontendUrl()}/reset-password?token=${encodeURIComponent(rawToken)}`;
    const apiKey = process.env.RESEND_API_KEY?.trim();

    if (!apiKey) {
      this.logger.warn(
        `RESEND_API_KEY is not configured; reset email skipped for ${email}`,
      );
      return;
    }

    const from =
      process.env.FROM_EMAIL?.trim() || 'Aurum Vault <onboarding@resend.dev>';
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to: email,
      subject: 'Reset Your Aurum Vault Password',
      html: `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#09090b;color:#f4f4f5;padding:32px;border-radius:16px;max-width:520px;margin:0 auto;border:1px solid #27272a;">
          <div style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#d4af37;font-weight:700;">AURUM VAULT</div>
          <h2 style="margin:12px 0 8px;font-size:22px;color:#ffffff;">Password Reset Request</h2>
          <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#a1a1aa;">
            We received a request to reset your Aurum Vault password. Click the button below to choose a new password. This link expires in 15 minutes and can only be used once.
          </p>
          <a href="${resetLink}" style="display:inline-block;background:#d4af37;color:#09090b;font-weight:700;font-size:14px;padding:12px 22px;border-radius:10px;text-decoration:none;">
            Reset Password
          </a>
          <p style="margin:24px 0 0;font-size:12px;color:#71717a;">
            If you didn't request this, you can safely ignore this email.
          </p>
        </div>
      `,
    });

    if (error) {
      this.logger.error(`Resend failed for ${email}: ${error.message}`);
    }
  }

  async signUp(dto: SignUpDto) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.userModel.findOne({ email }).exec();
    if (existing) {
      throw new ConflictException('An account with this email already exists');
    }

    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.userModel.create({
      name: dto.name.trim(),
      email,
      passwordHash,
    });

    return this.buildAuthResponse(user);
  }

  async signIn(dto: SignInDto) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.userModel.findOne({ email }).exec();
    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    return this.buildAuthResponse(user);
  }

  async forgotPassword(dto: ForgotPasswordDto, clientKey = 'global') {
    const email = dto.email.trim().toLowerCase();
    this.assertResetRateLimit(`${clientKey}:${email}`);

    const user = await this.userModel.findOne({ email }).exec();
    if (user) {
      const rawToken = crypto.randomBytes(32).toString('hex');
      user.resetTokenHash = this.hashResetToken(rawToken);
      user.resetTokenExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
      await user.save();
      await this.sendResetEmail(user.email, rawToken);
    }

    // Never reveal whether an email address is registered
    return {
      message:
        'If an account with that email exists, a password reset link has been sent.',
    };
  }

  async verifyResetToken(dto: VerifyResetTokenDto) {
    const tokenHash = this.hashResetToken(dto.token.trim());
    const user = await this.userModel
      .findOne({
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: { $gt: new Date() },
      })
      .exec();

    if (!user) {
      throw new BadRequestException('Invalid or expired password reset link');
    }

    return { valid: true };
  }

  async resetPassword(dto: ResetPasswordDto) {
    const tokenHash = this.hashResetToken(dto.token.trim());
    const user = await this.userModel
      .findOne({
        resetTokenHash: tokenHash,
        resetTokenExpiresAt: { $gt: new Date() },
      })
      .exec();

    if (!user) {
      throw new BadRequestException('Invalid or expired password reset link');
    }

    user.passwordHash = await bcrypt.hash(dto.password, 10);
    user.resetTokenHash = null;
    user.resetTokenExpiresAt = null;
    await user.save();

    return {
      message: 'Your password has been reset successfully. You can now sign in.',
    };
  }
}
