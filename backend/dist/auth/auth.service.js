var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
import { ConflictException, Injectable, UnauthorizedException, } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectModel } from '@nestjs/mongoose';
import bcrypt from 'bcryptjs';
import { User } from './schemas/user.schema.js';
let AuthService = class AuthService {
    userModel;
    jwtService;
    constructor(userModel, jwtService) {
        this.userModel = userModel;
        this.jwtService = jwtService;
    }
    buildAuthResponse(user) {
        const id = String(user._id);
        const payload = {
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
    async signUp(dto) {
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
    async signIn(dto) {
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
};
AuthService = __decorate([
    Injectable(),
    __param(0, InjectModel(User.name)),
    __metadata("design:paramtypes", [Function, JwtService])
], AuthService);
export { AuthService };
//# sourceMappingURL=auth.service.js.map