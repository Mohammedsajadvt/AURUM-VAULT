import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import type { HydratedDocument } from 'mongoose';

export type WhatsAppConnectionStatus =
  | 'DISCONNECTED'
  | 'CONNECTING'
  | 'QR_READY'
  | 'CONNECTED';

export type WhatsAppSessionDocument = HydratedDocument<WhatsAppSession>;

@Schema({ timestamps: true, collection: 'whatsapp_sessions' })
export class WhatsAppSession {
  @Prop({ required: true, unique: true, index: true })
  userId: string;

  @Prop({
    type: String,
    enum: ['DISCONNECTED', 'CONNECTING', 'QR_READY', 'CONNECTED'],
    default: 'DISCONNECTED',
  })
  status: WhatsAppConnectionStatus;

  @Prop({ default: '' })
  phoneNumber: string;

  @Prop({ default: '' })
  displayName: string;

  @Prop({ default: '' })
  lastError: string;

  @Prop({ type: Date, default: null })
  connectedAt: Date | null;
}

export const WhatsAppSessionSchema =
  SchemaFactory.createForClass(WhatsAppSession);

export type WhatsAppAuthItemDocument = HydratedDocument<WhatsAppAuthItem>;

@Schema({ timestamps: true, collection: 'whatsapp_auth_items' })
export class WhatsAppAuthItem {
  @Prop({ required: true, index: true })
  userId: string;

  @Prop({ required: true })
  key: string;

  @Prop({ required: true })
  value: string;
}

export const WhatsAppAuthItemSchema =
  SchemaFactory.createForClass(WhatsAppAuthItem);

WhatsAppAuthItemSchema.index({ userId: 1, key: 1 }, { unique: true });
