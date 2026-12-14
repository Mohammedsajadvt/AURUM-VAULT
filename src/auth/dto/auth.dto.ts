import {
  IsEmail,
  IsOptional,
  IsString,
  Matches,
  MinLength,
} from 'class-validator';

export class SignUpDto {
  @IsString()
  @MinLength(2)
  name: string;

  @IsEmail()
  email: string;

  @IsString()
  @MinLength(6)
  password: string;
}

export class SignInDto {
  @IsEmail()
  email: string;

  @IsString()
  @MinLength(1)
  password: string;
}

export class ForgotPasswordDto {
  @IsEmail()
  email: string;
}

export class VerifyResetTokenDto {
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsString()
  @Matches(/^\d{6}$/, {
    message: 'Verification code must be a 6-digit number',
  })
  token: string;
}

export class ResetPasswordDto {
  @IsOptional()
  @IsEmail()
  email?: string;

  @IsString()
  @Matches(/^\d{6}$/, {
    message: 'Verification code must be a 6-digit number',
  })
  token: string;

  @IsString()
  @MinLength(6)
  password: string;
}

export class SendVerificationOtpDto {
  @IsEmail()
  email: string;
}

export class VerifyEmailOtpDto {
  @IsEmail()
  email: string;

  @IsString()
  @Matches(/^\d{6}$/, {
    message: 'OTP must be a 6-digit number',
  })
  otp: string;
}
