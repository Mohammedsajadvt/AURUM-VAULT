import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import crypto from 'node:crypto';
import fs from 'node:fs';

interface ServiceAccountCredentials {
  client_email: string;
  private_key: string;
  token_uri?: string;
}

export interface GdriveUploadResult {
  fileId: string;
  fileName: string;
  webViewLink: string;
  webContentLink: string;
  folderUrl: string;
  sizeBytes: number;
}

export function extractGdriveFolderId(raw?: string | null): string {
  if (!raw) return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const folderMatch = trimmed.match(/\/folders\/([A-Za-z0-9_-]+)/);
  if (folderMatch?.[1]) return folderMatch[1];
  const idParamMatch = trimmed.match(/[?&]id=([A-Za-z0-9_-]+)/);
  if (idParamMatch?.[1]) return idParamMatch[1];
  return trimmed;
}

function base64UrlEncode(input: string | Buffer): string {
  return Buffer.from(input)
    .toString('base64')
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

@Injectable()
export class GdriveService {
  private readonly logger = new Logger(GdriveService.name);

  constructor(private readonly configService: ConfigService) {}

  private parseCredentials(): ServiceAccountCredentials | null {
    const rawJson = this.configService.get<string>('GDRIVE_SERVICE_ACCOUNT_JSON')?.trim();
    const keyFile = this.configService.get<string>('GDRIVE_KEY_FILE')?.trim();

    const tryParse = (text: string): ServiceAccountCredentials | null => {
      try {
        const parsed = JSON.parse(text) as Partial<ServiceAccountCredentials>;
        if (parsed.client_email && parsed.private_key) {
          return {
            client_email: parsed.client_email,
            private_key: parsed.private_key.replaceAll('\\n', '\n'),
            token_uri: parsed.token_uri || 'https://oauth2.googleapis.com/token',
          };
        }
      } catch {
        // Fallback handled below.
      }
      return null;
    };

    if (rawJson) {
      const direct = tryParse(rawJson);
      if (direct) return direct;
      try {
        const decoded = Buffer.from(rawJson, 'base64').toString('utf8');
        const fromBase64 = tryParse(decoded);
        if (fromBase64) return fromBase64;
      } catch {
        // Ignore invalid base64
      }
    }

    if (keyFile && fs.existsSync(keyFile)) {
      const fileContent = fs.readFileSync(keyFile, 'utf8');
      const fromFile = tryParse(fileContent);
      if (fromFile) return fromFile;
    }

    return null;
  }

  getFolderId(): string {
    return extractGdriveFolderId(
      this.configService.get<string>('GDRIVE_FOLDER_ID') ||
        this.configService.get<string>('GDRIVE_SHARED_LINK'),
    );
  }

  getFolderUrl(): string {
    const explicitLink = this.configService
      .get<string>('GDRIVE_SHARED_LINK')
      ?.trim();
    if (explicitLink && explicitLink.startsWith('http')) {
      return explicitLink;
    }
    const folderId = this.getFolderId();
    return folderId ? `https://drive.google.com/drive/folders/${folderId}` : '';
  }

  isConfigured(): boolean {
    return this.parseCredentials() !== null;
  }

  getServiceAccountEmail(): string {
    return this.parseCredentials()?.client_email || '';
  }

  private async getAccessToken(creds: ServiceAccountCredentials): Promise<string> {
    const nowSec = Math.floor(Date.now() / 1000);
    const tokenUri = creds.token_uri || 'https://oauth2.googleapis.com/token';

    const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const payload = base64UrlEncode(
      JSON.stringify({
        iss: creds.client_email,
        scope: 'https://www.googleapis.com/auth/drive.file',
        aud: tokenUri,
        exp: nowSec + 3600,
        iat: nowSec,
      }),
    );

    const unsigned = `${header}.${payload}`;
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(unsigned);
    signer.end();
    const signature = base64UrlEncode(signer.sign(creds.private_key));
    const assertion = `${unsigned}.${signature}`;

    const res = await fetch(tokenUri, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }),
    });

    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Google OAuth token exchange failed (${res.status}): ${text}`);
    }

    const data = (await res.json()) as { access_token?: string };
    if (!data.access_token) {
      throw new Error('Google OAuth response did not include an access_token.');
    }
    return data.access_token;
  }

  async uploadPdfBuffer(params: {
    fileName: string;
    buffer: Buffer;
    description?: string;
    folderIdOverride?: string;
  }): Promise<GdriveUploadResult> {
    const creds = this.parseCredentials();
    if (!creds) {
      throw new Error(
        'Google Drive Service Account is not configured. Set GDRIVE_SERVICE_ACCOUNT_JSON (or GDRIVE_KEY_FILE) and GDRIVE_FOLDER_ID.',
      );
    }

    const folderId =
      extractGdriveFolderId(params.folderIdOverride) || this.getFolderId();
    const folderUrl = folderId
      ? `https://drive.google.com/drive/folders/${folderId}`
      : this.getFolderUrl();
    const accessToken = await this.getAccessToken(creds);

    const metadata: Record<string, unknown> = {
      name: params.fileName,
      mimeType: 'application/pdf',
      ...(params.description ? { description: params.description } : {}),
      ...(folderId ? { parents: [folderId] } : {}),
    };

    const boundary = `aurum-vault-${crypto.randomUUID()}`;
    const part1 = Buffer.from(
      `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify(metadata)}\r\n`,
      'utf8',
    );
    const part2Header = Buffer.from(
      `--${boundary}\r\nContent-Type: application/pdf\r\n\r\n`,
      'utf8',
    );
    const ending = Buffer.from(`\r\n--${boundary}--`, 'utf8');
    const bodyBuffer = Buffer.concat([
      part1,
      part2Header,
      params.buffer,
      ending,
    ]);

    const uploadRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink,webContentLink,size',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': `multipart/related; boundary=${boundary}`,
          'Content-Length': String(bodyBuffer.byteLength),
        },
        body: bodyBuffer,
      },
    );

    if (!uploadRes.ok) {
      const errText = await uploadRes.text().catch(() => '');
      throw new Error(
        `Google Drive upload failed (${uploadRes.status}): ${errText}`,
      );
    }

    const uploaded = (await uploadRes.json()) as {
      id: string;
      name: string;
      webViewLink?: string;
      webContentLink?: string;
      size?: string;
    };

    const sharePublic =
      this.configService.get<string>('GDRIVE_SHARE_PUBLIC') !== 'false';
    if (sharePublic && uploaded.id) {
      try {
        await fetch(
          `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(uploaded.id)}/permissions?supportsAllDrives=true`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${accessToken}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ role: 'reader', type: 'anyone' }),
          },
        );
      } catch (err) {
        this.logger.warn(
          `Uploaded ${uploaded.id} but could not set link permission: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    const fileId = uploaded.id;
    return {
      fileId,
      fileName: uploaded.name || params.fileName,
      webViewLink:
        uploaded.webViewLink || `https://drive.google.com/file/d/${fileId}/view`,
      webContentLink:
        uploaded.webContentLink ||
        `https://drive.google.com/uc?export=download&id=${fileId}`,
      folderUrl,
      sizeBytes: Number(uploaded.size) || params.buffer.byteLength,
    };
  }
}
