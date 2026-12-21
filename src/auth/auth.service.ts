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
  SendVerificationOtpDto,
  SignInDto,
  SignUpDto,
  VerifyEmailOtpDto,
  VerifyResetTokenDto,
} from './dto/auth.dto.js';
import type { JwtPayload } from './jwt.strategy.js';
import { MIN_JWT_EXPIRES_SECONDS } from './jwt-config.util.js';
import { User, type UserDocument } from './schemas/user.schema.js';

type OtpPurpose = 'reset-password' | 'verify-email';

const OTP_TTL_MS = 15 * 60 * 1000;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 5;
const VERIFY_RATE_LIMIT_MAX_ATTEMPTS = 10;
const MAX_OTP_FAILED_ATTEMPTS = 5;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);
  private readonly resetRateLimitMap = new Map<string, number[]>();
  private readonly verifyRateLimitMap = new Map<string, number[]>();

  constructor(
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
    private readonly jwtService: JwtService,
  ) {}

  private normalizeEmail(email: string): string {
    return email.trim().toLowerCase();
  }

  private extractTokenLifetime(accessToken: string): {
    expiresAt: string;
    expiresInSeconds: number;
  } {
    let exp: number | undefined;
    let iat: number | undefined;

    if (typeof this.jwtService.decode === 'function') {
      const decoded = this.jwtService.decode<{ exp?: number; iat?: number }>(
        accessToken,
      );
      if (decoded && typeof decoded.exp === 'number') exp = decoded.exp;
      if (decoded && typeof decoded.iat === 'number') iat = decoded.iat;
    }

    if (exp === undefined && accessToken.split('.').length === 3) {
      try {
        const rawPayload = Buffer.from(
          accessToken.split('.')[1],
          'base64url',
        ).toString('utf8');
        const parsed = JSON.parse(rawPayload) as { exp?: number; iat?: number };
        if (typeof parsed.exp === 'number') exp = parsed.exp;
        if (typeof parsed.iat === 'number') iat = parsed.iat;
      } catch {
        // Non-JWT mock token in unit tests
      }
    }

    const expiresInSeconds =
      exp !== undefined && iat !== undefined
        ? Math.max(MIN_JWT_EXPIRES_SECONDS, exp - iat)
        : MIN_JWT_EXPIRES_SECONDS;
    const expiresAt =
      exp !== undefined
        ? new Date(exp * 1000).toISOString()
        : new Date(Date.now() + expiresInSeconds * 1000).toISOString();

    return { expiresAt, expiresInSeconds };
  }

  private buildAuthResponse(user: UserDocument) {
    const id = String(user._id);
    const payload: JwtPayload = {
      sub: id,
      email: user.email,
      name: user.name,
    };
    const accessToken = this.jwtService.sign(payload);
    const { expiresAt, expiresInSeconds } =
      this.extractTokenLifetime(accessToken);
    return {
      accessToken,
      expiresAt,
      expiresInSeconds,
      user: {
        id,
        name: user.name,
        email: user.email,
        isEmailVerified: Boolean(user.isEmailVerified),
      },
    };
  }

  private getOtpSecret(): string {
    return (
      process.env.OTP_SECRET?.trim() ||
      process.env.JWT_SECRET?.trim() ||
      'dev-aurum-vault-otp-secret-change-me'
    );
  }

  /**
   * Generates a cryptographically random 6-digit numeric OTP (000000–999999).
   */
  private generateSixDigitOtp(): string {
    return crypto.randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  /**
   * Computes an HMAC-SHA256 digest binding the 6-digit OTP to the normalized email and purpose.
   */
  private hashOtpForEmail(
    email: string,
    rawOtp: string,
    purpose: OtpPurpose,
  ): string {
    return crypto
      .createHmac('sha256', this.getOtpSecret())
      .update(`${this.normalizeEmail(email)}:${purpose}:${rawOtp.trim()}`)
      .digest('hex');
  }

  private verifyOtpDigest(
    email: string,
    rawOtp: string,
    purpose: OtpPurpose,
    storedHash: string,
  ): boolean {
    const expectedBuf = Buffer.from(storedHash, 'hex');
    const actualBuf = Buffer.from(
      this.hashOtpForEmail(email, rawOtp, purpose),
      'hex',
    );
    return (
      expectedBuf.length === actualBuf.length &&
      crypto.timingSafeEqual(expectedBuf, actualBuf)
    );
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

  private async sendOtpEmail(
    email: string,
    otp: string,
    purpose: OtpPurpose,
  ): Promise<void> {
    const apiKey = process.env.RESEND_API_KEY?.trim();

    if (!apiKey) {
      this.logger.warn(
        `RESEND_API_KEY is not configured; cannot send ${purpose} OTP to ${email}`,
      );
      throw new ServiceUnavailableException(
        'Email delivery is not configured on the server (missing RESEND_API_KEY).',
      );
    }

    const from =
      process.env.FROM_EMAIL?.trim() || 'Aurum Vault <onboarding@resend.dev>';
    const isReset = purpose === 'reset-password';
    const subject = isReset
      ? `Aurum Vault Reset Code: ${otp}`
      : `Aurum Vault Verification Code: ${otp}`;
    const heading = isReset
      ? 'Password Reset Verification Code'
      : 'Email Verification Code';
    const description = isReset
      ? 'Your account is verified. Use the 6-digit verification code below to reset your Aurum Vault password. This code expires in 15 minutes.'
      : 'Use the 6-digit verification code below to verify your email address for Aurum Vault. This code expires in 15 minutes.';

    const resetLink = `${this.resolveFrontendUrl()}/reset-password?token=${encodeURIComponent(otp)}&email=${encodeURIComponent(email)}`;
    const resetBlock = isReset
      ? `
          <p style="margin:0 0 16px;font-size:13px;color:#a1a1aa;">
            Or click the button below to open the reset page directly:
          </p>
          <a href="${resetLink}" style="display:inline-block;background:#d4af37;color:#09090b;font-weight:700;font-size:14px;padding:12px 22px;border-radius:10px;text-decoration:none;">
            Reset Password
          </a>
        `
      : '';

    const resend = new Resend(apiKey);
    const { error } = await resend.emails.send({
      from,
      to: email,
      subject,
      html: `
        <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#09090b;color:#f4f4f5;padding:32px;border-radius:16px;max-width:520px;margin:0 auto;border:1px solid #27272a;">
          <div style="font-size:12px;letter-spacing:0.12em;text-transform:uppercase;color:#d4af37;font-weight:700;">AURUM VAULT</div>
          <h2 style="margin:12px 0 8px;font-size:22px;color:#ffffff;">${heading}</h2>
          <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#a1a1aa;">
            ${description}
          </p>
          <div style="margin:0 0 22px;padding:16px 20px;background:#111114;border:1px solid rgba(212,175,55,0.45);border-radius:12px;text-align:center;">
            <span style="font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;font-size:28px;font-weight:700;letter-spacing:0.22em;color:#d4af37;">${otp}</span>
          </div>
          ${resetBlock}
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

  private async verifyUserOtp(
    email: string,
    rawOtp: string,
    purpose: OtpPurpose,
    clearOnSuccess: boolean,
  ): Promise<UserDocument> {
    const normalizedEmail = this.normalizeEmail(email);
    const cleanOtp = rawOtp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      throw new BadRequestException(
        'Invalid or expired verification code.',
      );
    }

    const user = await this.userModel
      .findOne({ email: normalizedEmail })
      .exec();
    if (!user) {
      throw new BadRequestException(
        'Invalid or expired verification code.',
      );
    }

    const isReset = purpose === 'reset-password';
    const storedHash = isReset ? user.resetTokenHash : user.emailOtpHash;
    const expiresAt = isReset
      ? user.resetTokenExpiresAt
      : user.emailOtpExpiresAt;
    const attempts = isReset
      ? (user.resetTokenAttempts ?? 0)
      : (user.emailOtpAttempts ?? 0);

    const clearOtpFields = () => {
      if (isReset) {
        user.resetTokenHash = null;
        user.resetTokenExpiresAt = null;
        user.resetTokenAttempts = 0;
      } else {
        user.emailOtpHash = null;
        user.emailOtpExpiresAt = null;
        user.emailOtpAttempts = 0;
      }
    };

    if (!storedHash || !expiresAt || expiresAt.getTime() <= Date.now()) {
      if (storedHash || expiresAt) {
        clearOtpFields();
        await user.save();
      }
      throw new BadRequestException(
        'Invalid or expired verification code.',
      );
    }

    if (attempts >= MAX_OTP_FAILED_ATTEMPTS) {
      clearOtpFields();
      await user.save();
      throw new HttpException(
        'Too many incorrect verification attempts. Please request a new code.',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    const isMatch = this.verifyOtpDigest(
      user.email,
      cleanOtp,
      purpose,
      storedHash,
    );

    if (!isMatch) {
      const nextAttempts = attempts + 1;
      if (nextAttempts >= MAX_OTP_FAILED_ATTEMPTS) {
        clearOtpFields();
        await user.save();
        throw new HttpException(
          'Too many incorrect verification attempts. Please request a new code.',
          HttpStatus.TOO_MANY_REQUESTS,
        );
      }

      if (isReset) {
        user.resetTokenAttempts = nextAttempts;
      } else {
        user.emailOtpAttempts = nextAttempts;
      }
      await user.save();
      throw new BadRequestException(
        'Invalid or expired verification code.',
      );
    }

    if (clearOnSuccess) {
      clearOtpFields();
    }

    return user;
  }

  async signUp(dto: SignUpDto) {
    const email = this.normalizeEmail(dto.email);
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
    const email = this.normalizeEmail(dto.email);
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

  async sendVerificationOtp(
    dto: SendVerificationOtpDto,
    clientKey = 'global',
  ) {
    const email = this.normalizeEmail(dto.email);
    this.assertRateLimit(
      this.resetRateLimitMap,
      `${clientKey}:verify:${email}`,
      RATE_LIMIT_MAX_ATTEMPTS,
      'Too many verification code requests. Please try again in 15 minutes.',
    );

    const user = await this.userModel.findOne({ email }).exec();
    if (!user) {
      throw new NotFoundException(
        'No registered account found with this email address.',
      );
    }

    if (user.isEmailVerified) {
      return {
        alreadyVerified: true,
        email: user.email,
        message: 'Email address is already verified.',
      };
    }

    const otp = this.generateSixDigitOtp();
    await this.sendOtpEmail(user.email, otp, 'verify-email');

    user.emailOtpHash = this.hashOtpForEmail(user.email, otp, 'verify-email');
    user.emailOtpExpiresAt = new Date(Date.now() + OTP_TTL_MS);
    user.emailOtpAttempts = 0;
    await user.save();

    return {
      sent: true,
      email: user.email,
      expiresInMinutes: 15,
      message: `A 6-digit verification code has been sent to ${user.email}.`,
    };
  }

  async verifyEmailOtp(dto: VerifyEmailOtpDto, clientKey = 'global') {
    const email = this.normalizeEmail(dto.email);
    this.assertRateLimit(
      this.verifyRateLimitMap,
      `${clientKey}:verify-otp:${email}`,
      VERIFY_RATE_LIMIT_MAX_ATTEMPTS,
      'Too many verification attempts. Please try again in 15 minutes.',
    );

    const user = await this.verifyUserOtp(
      email,
      dto.otp,
      'verify-email',
      true,
    );
    user.isEmailVerified = true;
    user.emailVerifiedAt = new Date();
    await user.save();

    return {
      verified: true,
      email: user.email,
      message: 'Email verified successfully.',
    };
  }

  async forgotPassword(dto: ForgotPasswordDto, clientKey = 'global') {
    const email = this.normalizeEmail(dto.email);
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

    const otp = this.generateSixDigitOtp();
    await this.sendOtpEmail(user.email, otp, 'reset-password');

    user.resetTokenHash = this.hashOtpForEmail(
      user.email,
      otp,
      'reset-password',
    );
    user.resetTokenExpiresAt = new Date(Date.now() + OTP_TTL_MS);
    user.resetTokenAttempts = 0;
    await user.save();

    return {
      registered: true,
      email: user.email,
      expiresInMinutes: 15,
      message: `Account verified. A 6-digit verification code has been sent to ${user.email}.`,
    };
  }

  async verifyResetToken(dto: VerifyResetTokenDto, clientKey = 'global') {
    const scope = dto.email?.trim() ? this.normalizeEmail(dto.email) : 'code';
    this.assertRateLimit(
      this.verifyRateLimitMap,
      `${clientKey}:${scope}`,
      VERIFY_RATE_LIMIT_MAX_ATTEMPTS,
      'Too many verification attempts. Please try again in 15 minutes.',
    );

    if (!dto.email?.trim()) {
      throw new BadRequestException(
        'Email address is required to verify the OTP.',
      );
    }

    await this.verifyUserOtp(
      dto.email,
      dto.token,
      'reset-password',
      false,
    );

    return { valid: true };
  }

  async resetPassword(dto: ResetPasswordDto, clientKey = 'global') {
    const scope = dto.email?.trim() ? this.normalizeEmail(dto.email) : 'code';
    this.assertRateLimit(
      this.verifyRateLimitMap,
      `${clientKey}:${scope}`,
      VERIFY_RATE_LIMIT_MAX_ATTEMPTS,
      'Too many reset attempts. Please try again in 15 minutes.',
    );

    if (!dto.email?.trim()) {
      throw new BadRequestException(
        'Email address is required to verify the OTP.',
      );
    }

    const user = await this.verifyUserOtp(
      dto.email,
      dto.token,
      'reset-password',
      true,
    );

    user.passwordHash = await bcrypt.hash(dto.password, 10);
    if (!user.isEmailVerified) {
      user.isEmailVerified = true;
      user.emailVerifiedAt = new Date();
    }
    await user.save();

    return {
      message: 'Your password has been reset successfully. You can now sign in.',
    };
  }
}
