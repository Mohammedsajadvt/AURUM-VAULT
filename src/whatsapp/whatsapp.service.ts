import {
  Injectable,
  Logger,
  type OnModuleDestroy,
  type OnModuleInit,
} from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  jidNormalizedUser,
  type WASocket,
} from '@whiskeysockets/baileys';
import type { Model } from 'mongoose';
import QRCode from 'qrcode';
import { useMongoAuthState } from './mongo-auth-state.js';
import {
  WhatsAppAuthItem,
  type WhatsAppAuthItemDocument,
  type WhatsAppConnectionStatus,
  WhatsAppSession,
  type WhatsAppSessionDocument,
} from './schemas/whatsapp.schemas.js';

export interface WhatsAppStatusSnapshot {
  status: WhatsAppConnectionStatus;
  phoneNumber: string;
  displayName: string;
  qrDataUrl: string | null;
  lastError: string;
  connectedAt: string | null;
}

export interface WhatsAppDeliveryResult {
  attempted: boolean;
  sent: boolean;
  status: 'SENT' | 'NOT_LINKED' | 'INVALID_NUMBER' | 'FAILED' | 'SKIPPED';
  messageId?: string;
  recipientNumber?: string;
  error?: string;
}

interface UserRuntime {
  sock: WASocket | null;
  status: WhatsAppConnectionStatus;
  qrDataUrl: string | null;
  phoneNumber: string;
  displayName: string;
  lastError: string;
  connectedAt: Date | null;
  openingPromise: Promise<void> | null;
  intentionalClose: boolean;
}

type BaileysLogger = NonNullable<Parameters<typeof makeWASocket>[0]['logger']>;

function createSilentBaileysLogger(): BaileysLogger {
  const logger: BaileysLogger = {
    level: 'silent',
    child: () => logger,
    trace: () => {},
    debug: () => {},
    info: () => {},
    warn: () => {},
    error: () => {},
  };
  return logger;
}

function extractPhoneFromJid(jid?: string | null): string {
  if (!jid) return '';
  const normalized = jidNormalizedUser(jid);
  const digits = normalized.split('@')[0]?.split(':')[0]?.replace(/\D/g, '') || '';
  return digits ? `+${digits}` : '';
}

export function normalizeWhatsAppDigits(rawPhone?: string): string {
  if (!rawPhone) return '';
  return rawPhone.replace(/\D/g, '');
}

@Injectable()
export class WhatsAppService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(WhatsAppService.name);
  private readonly runtimes = new Map<string, UserRuntime>();
  private readonly baileysLogger = createSilentBaileysLogger();

  constructor(
    @InjectModel(WhatsAppSession.name)
    private readonly sessionModel: Model<WhatsAppSessionDocument>,
    @InjectModel(WhatsAppAuthItem.name)
    private readonly authItemModel: Model<WhatsAppAuthItemDocument>,
  ) {}

  async onModuleInit(): Promise<void> {
    try {
      const connected = await this.sessionModel
        .find({ status: 'CONNECTED' })
        .lean()
        .exec();
      for (const session of connected) {
        void this.openSocket(session.userId, false).catch((err: unknown) => {
          this.logger.warn(
            `Failed to restore WhatsApp session for ${session.userId}: ${err instanceof Error ? err.message : String(err)}`,
          );
        });
      }
    } catch (err) {
      this.logger.warn(
        `Unable to restore WhatsApp sessions on boot: ${err instanceof Error ? err.message : String(err)}`,
      );
    }
  }

  onModuleDestroy(): void {
    for (const runtime of this.runtimes.values()) {
      runtime.intentionalClose = true;
      try {
        void runtime.sock?.end(undefined).catch(() => undefined);
      } catch {
        // ignore socket teardown errors on shutdown
      }
      runtime.sock = null;
    }
    this.runtimes.clear();
  }

  private getOrCreateRuntime(userId: string): UserRuntime {
    let runtime = this.runtimes.get(userId);
    if (!runtime) {
      runtime = {
        sock: null,
        status: 'DISCONNECTED',
        qrDataUrl: null,
        phoneNumber: '',
        displayName: '',
        lastError: '',
        connectedAt: null,
        openingPromise: null,
        intentionalClose: false,
      };
      this.runtimes.set(userId, runtime);
    }
    return runtime;
  }

  private async persistSession(
    userId: string,
    runtime: UserRuntime,
  ): Promise<void> {
    await this.sessionModel
      .findOneAndUpdate(
        { userId },
        {
          $set: {
            userId,
            status: runtime.status,
            phoneNumber: runtime.phoneNumber,
            displayName: runtime.displayName,
            lastError: runtime.lastError,
            connectedAt: runtime.connectedAt,
          },
        },
        { upsert: true },
      )
      .exec();
  }

  private toSnapshot(runtime: UserRuntime): WhatsAppStatusSnapshot {
    return {
      status: runtime.status,
      phoneNumber: runtime.phoneNumber,
      displayName: runtime.displayName,
      qrDataUrl: runtime.qrDataUrl,
      lastError: runtime.lastError,
      connectedAt: runtime.connectedAt ? runtime.connectedAt.toISOString() : null,
    };
  }

  async getStatus(userId: string): Promise<WhatsAppStatusSnapshot> {
    const runtime = this.runtimes.get(userId);
    if (runtime) {
      return this.toSnapshot(runtime);
    }

    const dbSession = await this.sessionModel
      .findOne({ userId })
      .lean()
      .exec();
    if (!dbSession) {
      return {
        status: 'DISCONNECTED',
        phoneNumber: '',
        displayName: '',
        qrDataUrl: null,
        lastError: '',
        connectedAt: null,
      };
    }

    if (dbSession.status === 'CONNECTED') {
      void this.openSocket(userId, false);
    }

    return {
      status: dbSession.status,
      phoneNumber: dbSession.phoneNumber || '',
      displayName: dbSession.displayName || '',
      qrDataUrl: null,
      lastError: dbSession.lastError || '',
      connectedAt: dbSession.connectedAt
        ? new Date(dbSession.connectedAt).toISOString()
        : null,
    };
  }

  async startLinking(userId: string): Promise<WhatsAppStatusSnapshot> {
    const runtime = this.getOrCreateRuntime(userId);
    if (runtime.status === 'CONNECTED' && runtime.sock) {
      return this.toSnapshot(runtime);
    }

    if (runtime.sock) {
      runtime.intentionalClose = true;
      try {
        await runtime.sock.end(undefined);
      } catch {
        // ignore old socket close errors
      }
      runtime.sock = null;
    }

    runtime.intentionalClose = false;
    runtime.qrDataUrl = null;
    runtime.lastError = '';
    runtime.status = 'CONNECTING';
    await this.persistSession(userId, runtime);

    void this.openSocket(userId, true);

    const deadline = Date.now() + 4500;
    while (
      Date.now() < deadline &&
      runtime.status === 'CONNECTING' &&
      !runtime.qrDataUrl
    ) {
      await new Promise((resolve) => setTimeout(resolve, 150));
    }

    return this.toSnapshot(runtime);
  }

  async disconnect(userId: string): Promise<WhatsAppStatusSnapshot> {
    const runtime = this.getOrCreateRuntime(userId);
    runtime.intentionalClose = true;
    const activeSock = runtime.sock;
    runtime.sock = null;

    if (activeSock) {
      try {
        await activeSock.logout();
      } catch {
        try {
          await activeSock.end(undefined);
        } catch {
          // ignore close errors
        }
      }
    }

    await this.authItemModel.deleteMany({ userId }).exec();

    runtime.status = 'DISCONNECTED';
    runtime.qrDataUrl = null;
    runtime.phoneNumber = '';
    runtime.displayName = '';
    runtime.lastError = '';
    runtime.connectedAt = null;
    await this.persistSession(userId, runtime);

    return this.toSnapshot(runtime);
  }

  private async openSocket(
    userId: string,
    allowQr: boolean,
  ): Promise<void> {
    const runtime = this.getOrCreateRuntime(userId);
    if (runtime.openingPromise) {
      return runtime.openingPromise;
    }

    const work = (async () => {
      try {
        const { state, saveCreds, clearAll } = await useMongoAuthState(
          userId,
          this.authItemModel,
        );

        if (!allowQr && !state.creds.registered) {
          runtime.status = 'DISCONNECTED';
          runtime.qrDataUrl = null;
          await this.persistSession(userId, runtime);
          return;
        }

        let version: [number, number, number] | undefined;
        try {
          const latest = await fetchLatestBaileysVersion();
          version = latest.version;
        } catch {
          // fallback to Baileys bundled version
        }

        const sock = makeWASocket({
          ...(version ? { version } : {}),
          auth: state,
          logger: this.baileysLogger,
          browser: Browsers.ubuntu('Aurum Vault'),
          printQRInTerminal: false,
          syncFullHistory: false,
          markOnlineOnConnect: false,
        });

        runtime.sock = sock;
        runtime.intentionalClose = false;

        sock.ev.on('creds.update', () => {
          void saveCreds().catch((err: unknown) => {
            this.logger.warn(
              `Failed to save WhatsApp creds for ${userId}: ${err instanceof Error ? err.message : String(err)}`,
            );
          });
        });

        sock.ev.on('connection.update', async (update) => {
          if (runtime.sock !== sock) return;

          if (update.qr) {
            if (!allowQr) {
              runtime.intentionalClose = true;
              try {
                await sock.end(undefined);
              } catch {
                // ignore
              }
              runtime.sock = null;
              runtime.status = 'DISCONNECTED';
              runtime.qrDataUrl = null;
              await this.persistSession(userId, runtime);
              return;
            }
            try {
              runtime.qrDataUrl = await QRCode.toDataURL(update.qr, {
                width: 260,
                margin: 2,
              });
              runtime.status = 'QR_READY';
              runtime.lastError = '';
              await this.persistSession(userId, runtime);
            } catch (err) {
              runtime.lastError =
                err instanceof Error ? err.message : 'Unable to generate QR code.';
            }
          }

          if (update.connection === 'open') {
            runtime.status = 'CONNECTED';
            runtime.qrDataUrl = null;
            runtime.lastError = '';
            runtime.phoneNumber = extractPhoneFromJid(sock.user?.id);
            runtime.displayName = sock.user?.name || '';
            runtime.connectedAt = new Date();
            await this.persistSession(userId, runtime);
          }

          if (update.connection === 'close') {
            const err = update.lastDisconnect?.error as
              | { output?: { statusCode?: number }; message?: string }
              | undefined;
            const statusCode = err?.output?.statusCode;
            const wasIntentional = runtime.intentionalClose;
            runtime.sock = null;

            if (wasIntentional) {
              return;
            }

            if (statusCode === DisconnectReason.loggedOut) {
              await clearAll();
              runtime.status = 'DISCONNECTED';
              runtime.qrDataUrl = null;
              runtime.phoneNumber = '';
              runtime.displayName = '';
              runtime.connectedAt = null;
              runtime.lastError =
                'WhatsApp session was logged out from your phone. Scan the QR code again to relink.';
              await this.persistSession(userId, runtime);
              return;
            }

            const shouldReconnect =
              state.creds.registered ||
              statusCode === DisconnectReason.restartRequired;

            if (shouldReconnect) {
              runtime.status = 'CONNECTING';
              await this.persistSession(userId, runtime);
              setTimeout(() => {
                void this.openSocket(userId, allowQr);
              }, 1200);
              return;
            }

            runtime.status = 'DISCONNECTED';
            runtime.qrDataUrl = null;
            runtime.lastError =
              err?.message ||
              'QR code expired before scanning. Click Link WhatsApp to try again.';
            await this.persistSession(userId, runtime);
          }
        });
      } catch (err) {
        runtime.sock = null;
        runtime.status = 'DISCONNECTED';
        runtime.qrDataUrl = null;
        runtime.lastError =
          err instanceof Error
            ? err.message
            : 'Unable to initialize WhatsApp connection.';
        await this.persistSession(userId, runtime);
      } finally {
        runtime.openingPromise = null;
      }
    })();

    runtime.openingPromise = work;
    return work;
  }

  private async ensureConnectedSocket(userId: string): Promise<WASocket | null> {
    const runtime = this.getOrCreateRuntime(userId);
    if (runtime.status === 'CONNECTED' && runtime.sock) {
      return runtime.sock;
    }

    const dbSession = await this.sessionModel
      .findOne({ userId })
      .lean()
      .exec();
    if (!dbSession || dbSession.status !== 'CONNECTED') {
      return null;
    }

    void this.openSocket(userId, false);
    const deadline = Date.now() + 8000;
    while (Date.now() < deadline) {
      if (runtime.status === 'CONNECTED' && runtime.sock) {
        return runtime.sock;
      }
      if (runtime.status === 'DISCONNECTED') {
        return null;
      }
      await new Promise((resolve) => setTimeout(resolve, 200));
    }

    return runtime.status === 'CONNECTED' ? runtime.sock : null;
  }

  private async dispatchMessage(
    userId: string,
    rawRecipientPhone: string,
    content: Parameters<WASocket['sendMessage']>[1],
  ): Promise<WhatsAppDeliveryResult> {
    const digits = normalizeWhatsAppDigits(rawRecipientPhone);
    if (digits.length < 8 || digits.length > 15) {
      return {
        attempted: false,
        sent: false,
        status: 'INVALID_NUMBER',
        recipientNumber: rawRecipientPhone,
        error:
          'Recipient WhatsApp number must include country code and 8–15 digits.',
      };
    }

    const sock = await this.ensureConnectedSocket(userId);
    if (!sock) {
      return {
        attempted: true,
        sent: false,
        status: 'NOT_LINKED',
        recipientNumber: `+${digits}`,
        error: 'Your WhatsApp account is not linked yet. Scan QR to connect.',
      };
    }

    try {
      const candidateJid = `${digits}@s.whatsapp.net`;
      const sendWithTimeout = async () => {
        const lookup = await sock.onWhatsApp(candidateJid);
        const match = lookup?.find((item) => item.exists);
        if (!match) {
          return {
            attempted: true,
            sent: false,
            status: 'INVALID_NUMBER' as const,
            recipientNumber: `+${digits}`,
            error: `The number +${digits} is not registered on WhatsApp.`,
          };
        }

        const sent = await sock.sendMessage(match.jid, content);
        return {
          attempted: true,
          sent: true,
          status: 'SENT' as const,
          messageId: sent?.key?.id || '',
          recipientNumber: `+${digits}`,
        };
      };

      const timeoutPromise = new Promise<WhatsAppDeliveryResult>((resolve) => {
        setTimeout(() => {
          resolve({
            attempted: true,
            sent: false,
            status: 'FAILED',
            recipientNumber: `+${digits}`,
            error:
              'WhatsApp delivery timed out after 25s. Please verify your Linked Device is active.',
          });
        }, 25000);
      });

      return await Promise.race([sendWithTimeout(), timeoutPromise]);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Failed to send WhatsApp message.';
      this.logger.warn(
        `WhatsApp send failed for user ${userId} -> +${digits}: ${message}`,
      );
      return {
        attempted: true,
        sent: false,
        status: 'FAILED',
        recipientNumber: `+${digits}`,
        error: message,
      };
    }
  }

  sendTextMessage(
    userId: string,
    rawRecipientPhone: string,
    text: string,
  ): Promise<WhatsAppDeliveryResult> {
    return this.dispatchMessage(userId, rawRecipientPhone, { text });
  }

  sendDocumentMessage(
    userId: string,
    rawRecipientPhone: string,
    documentBuffer: Buffer,
    fileName: string,
    mimetype = 'application/pdf',
    caption?: string,
  ): Promise<WhatsAppDeliveryResult> {
    return this.dispatchMessage(userId, rawRecipientPhone, {
      document: documentBuffer,
      mimetype,
      fileName,
      ...(caption ? { caption } : {}),
    });
  }
}
