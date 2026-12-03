import { JwtService } from '@nestjs/jwt';
import type { Model } from 'mongoose';
import type { SignInDto, SignUpDto } from './dto/auth.dto.js';
import { type UserDocument } from './schemas/user.schema.js';
export declare class AuthService {
    private readonly userModel;
    private readonly jwtService;
    constructor(userModel: Model<UserDocument>, jwtService: JwtService);
    private buildAuthResponse;
    signUp(dto: SignUpDto): Promise<{
        accessToken: string;
        user: {
            id: string;
            name: string;
            email: string;
        };
    }>;
    signIn(dto: SignInDto): Promise<{
        accessToken: string;
        user: {
            id: string;
            name: string;
            email: string;
        };
    }>;
}
