import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AuthModule } from '../auth/auth.module.js';
import {
  WhatsAppAuthItem,
  WhatsAppAuthItemSchema,
  WhatsAppSession,
  WhatsAppSessionSchema,
} from './schemas/whatsapp.schemas.js';
import { WhatsAppController } from './whatsapp.controller.js';
import { WhatsAppService } from './whatsapp.service.js';

@Module({
  imports: [
    AuthModule,
    MongooseModule.forFeature([
      { name: WhatsAppSession.name, schema: WhatsAppSessionSchema },
      { name: WhatsAppAuthItem.name, schema: WhatsAppAuthItemSchema },
    ]),
  ],
  controllers: [WhatsAppController],
  providers: [WhatsAppService],
  exports: [WhatsAppService],
})
export class WhatsAppModule {}
