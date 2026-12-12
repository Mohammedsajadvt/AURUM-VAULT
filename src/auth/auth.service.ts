import crypto from 'node:crypto';
import {
  BadGatewayException,
  BadRequestException,
  ConflictException,
  HttpException,
  HttpStatus,
  Injectable,
  Logger,
  NotFoundException,
  ServiceUnavailableException,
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
const VERIFY_RATE_LIMIT_MAX_ATTEMPTS = 10;
const CODE_LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const CODE_NUMBERS = '23456789';
const CODE_ALL = `${CODE_LETTERS}${CODE_NUMBERS}`;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly resetRateLimitMap = new Map<string, number[]>();
  private readonly verifyRateLimitMap = new Map<string, number[]>();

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
    return crypto
      .createHash('sha256')
      .update(rawToken.trim().toUpperCase())
      .digest('hex');
  }

  /**
   * Generates a cryptographically random 8-character alphanumeric code
   * guaranteed to contain both letters and numbers on every call.
   */
  private generateResetCode(length = 8): string {
    const chars: string[] = [
      CODE_LETTERS[crypto.randomInt(CODE_LETTERS.length)],
      CODE_LETTERS[crypto.randomInt(CODE_LETTERS.length)],
      CODE_LETTERS[crypto.randomInt(CODE_LETTERS.length)],
      CODE_NUMBERS[crypto.randomInt(CODE_NUMBERS.length)],
      CODE_NUMBERS[crypto.randomInt(CODE_NUMBERS.length)],
      CODE_NUMBERS[crypto.randomInt(CODE_NUMBERS.length)],
    ];
    while (chars.length < length) {
      chars.push(CODE_ALL[crypto.randomInt(CODE_ALL.length)]);
    }
    for (let i = chars.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join('');
  }

  private assertRateLimit(
    store: Map<string, number[]>,
    key: string,
    maxAttempts: number,
    message: string,
  ): void {
    const now = Date.now();
    const recent = (store.get(key) ?? []).filter(
      (ts) => now - ts < RATE_LIMIT_WINDOW_MS,
    );
    if (recent.length >= maxAttempts) {
      throw new HttpException(message, HttpStatus.TOO_MANY_REQUESTS);
    }
    recent.push(now);
    store.set(key, recent);
  }

  private resolveFrontendUrl(): string {
    const raw = process.env.FRONTEND_URL || 'http://localhost:3000';
    const first = raw
      .split(',')
      .map((s) => s.trim().replace(/\/+$/, ''))
      .find((s) => s && s !== '*');
    return first || 'http://localhost:3000';
  }

  private async sendResetEmail(email: string, resetCode: string): Promise<void> {
    const resetLink = `${this.resolveFrontendUrl()}/reset-password?token=${encodeURIComponent(resetCode)}&email=${encodeURIComponent(email)}`;
    const apiKey = process.env.RESEND_API_KEY?.trim();

    if (!apiKey) {
      this.logger.warn(
        `RESEND_API_KEY is not configured; cannot send reset code to ${email}`,
      );
      throw new ServiceUnavailableException(
        'Email delivery is not configured on the server (missing RESEND_API_KEY).',
      );
    }

    const from =
      process.env.FROM_EMAIL?.trim() || 'Aurum Vault <onboarding@resend.dev>';
    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to: email,
      subject: `Aurum Vault Reset Code: ${resetCode}`,
      html: `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#09090b;color:#f4f4f5;padding:32px;border-radius:16px;max-width:520px;margin:0 auto;border:1px solid #27272a;">
          <div style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#d4af37;font-weight:700;">AURUM VAULT</div>
          <h2 style="margin:12px 0 8px;font-size:22px;color:#ffffff;">Password Reset Verification Code</h2>
          <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#a1a1aa;">
            Your account is verified. Use the one-time verification code below to reset your Aurum Vault password. This code expires in 15 minutes.
          </p>
          <div style="margin:0 0 22px;padding:16px 20px;background:#111114;border:1px solid rgba(212,175,55,0.45);border-radius:12px;text-align:center;">
            <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:28px;font-weight:700;letter-spacing:0.22em;color:#d4af37;">${resetCode}</span>
          </div>
          <p style="margin:0 0 16px;font-size:13px;color:#a1a1aa;">
            Or click the button below to open the reset page directly:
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
      throw new BadGatewayException(
        `Unable to send verification email: ${error.message}`,
      );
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
    this.assertRateLimit(
      this.resetRateLimitMap,
      `${clientKey}:${email}`,
      RATE_LIMIT_MAX_ATTEMPTS,
      'Too many password reset requests. Please try again in 15 minutes.',
    );

    const user = await this.userModel.findOne({ email }).exec();
    if (!user) {
      throw new NotFoundException(
        'No registered account found with this email address.',
      );
    }

    const resetCode = this.generateResetCode(8);
    await this.sendResetEmail(user.email, resetCode);

    user.resetTokenHash = this.hashResetToken(resetCode);
    user.resetTokenExpiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MS);
    await user.save();

    return {
      registered: true,
      email: user.email,
      expiresInMinutes: 15,
      message: `Account verified. A random verification code has been sent to ${user.email}.`,
    };
  }

  private async findUserByResetCode(token: string, email?: string) {
    const query: Record<string, unknown> = {
      resetTokenHash: this.hashResetToken(token),
      resetTokenExpiresAt: { $gt: new Date() },
    };
    if (email?.trim()) {
      query.email = email.trim().toLowerCase();
    }
    return this.userModel.findOne(query).exec();
  }

  async verifyResetToken(dto: VerifyResetTokenDto, clientKey = 'global') {
    const scope = dto.email?.trim().toLowerCase() || 'code';
    this.assertRateLimit(
      this.verifyRateLimitMap,
      `${clientKey}:${scope}`,
      VERIFY_RATE_LIMIT_MAX_ATTEMPTS,
      'Too many verification attempts. Please try again in 15 minutes.',
    );

    const user = await this.findUserByResetCode(dto.token, dto.email);
    if (!user) {
      throw new BadRequestException(
        'Invalid or expired verification code.',
      );
    }

    return { valid: true };
  }

  async resetPassword(dto: ResetPasswordDto, clientKey = 'global') {
    const scope = dto.email?.trim().toLowerCase() || 'code';
    this.assertRateLimit(
      this.verifyRateLimitMap,
      `${clientKey}:${scope}`,
      VERIFY_RATE_LIMIT_MAX_ATTEMPTS,
      'Too many reset attempts. Please try again in 15 minutes.',
    );

    const user = await this.findUserByResetCode(dto.token, dto.email);
    if (!user) {
      throw new BadRequestException(
        'Invalid or expired verification code.',
      );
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
