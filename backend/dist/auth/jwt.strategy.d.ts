import { ConfigService } from '@nestjs/config';
import type { Model } from 'mongoose';
import { Strategy } from 'passport-jwt';
import { type UserDocument } from './schemas/user.schema.js';
export interface JwtPayload {
    sub: string;
    email: string;
    name: string;
}
export interface AuthUser {
    userId: string;
    email: string;
    name: string;
}
declare const JwtStrategy_base: new (...args: [opt: import("passport-jwt").StrategyOptionsWithRequest] | [opt: import("passport-jwt").StrategyOptionsWithoutRequest]) => Strategy & {
    validate(...args: any[]): unknown;
};
export declare class JwtStrategy extends JwtStrategy_base {
    private readonly userModel;
    constructor(config: ConfigService, userModel: Model<UserDocument>);
    validate(payload: JwtPayload): Promise<AuthUser>;
}
export {};
