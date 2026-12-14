import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type UserDocument = HydratedDocument<User>;

@Schema({ timestamps: true, collection: 'users' })
export class User {
  @Prop({ required: true, trim: true })
  name: string;

  @Prop({ required: true, unique: true, lowercase: true, trim: true })
  email: string;

  @Prop({ required: true })
  passwordHash: string;

  @Prop({ type: Boolean, default: false })
  isEmailVerified: boolean;

  @Prop({ type: Date, default: null })
  emailVerifiedAt: Date | null;

  @Prop({ type: String, default: null })
  emailOtpHash: string | null;

  @Prop({ type: Date, default: null })
  emailOtpExpiresAt: Date | null;

  @Prop({ type: Number, default: 0 })
  emailOtpAttempts: number;

  @Prop({ type: String, default: null, index: true })
  resetTokenHash: string | null;

  @Prop({ type: Date, default: null })
  resetTokenExpiresAt: Date | null;

  @Prop({ type: Number, default: 0 })
  resetTokenAttempts: number;
}

export const UserSchema = SchemaFactory.createForClass(User);
