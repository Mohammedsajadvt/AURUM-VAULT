import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectModel } from '@nestjs/mongoose';
import { PassportStrategy } from '@nestjs/passport';
import type { Model } from 'mongoose';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { resolveJwtSecret } from './jwt-config.util.js';
import { User, type UserDocument } from './schemas/user.schema.js';

export interface JwtPayload {
  sub: string;
  email: string;
  name: string;
  iat?: number;
  exp?: number;
}

export interface AuthUser {
  userId: string;
  email: string;
  name: string;
  tokenExpiresAt?: string;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    config: ConfigService,
    @InjectModel(User.name) private readonly userModel: Model<UserDocument>,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: resolveJwtSecret(config),
    });
  }

  async validate(payload: JwtPayload): Promise<AuthUser> {
    const user = await this.userModel
      .findById(payload.sub)
      .select('_id email name')
      .lean()
      .exec();
    if (!user) {
      throw new UnauthorizedException('User session is no longer valid');
    }
    return {
      userId: String(user._id),
      email: user.email,
      name: user.name,
      ...(typeof payload.exp === 'number'
        ? { tokenExpiresAt: new Date(payload.exp * 1000).toISOString() }
        : {}),
    };
  }
}
