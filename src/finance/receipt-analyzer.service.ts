import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import Tesseract from 'tesseract.js';

export interface AnalyzedReceiptData {
  amount: number | null;
  transactionId: string;
  paymentMethod: 'UPI' | 'BANK';
  paymentApp: string;
  paymentDate: string;
  payeeName: string;
  rawTextPreview: string;
  source: 'gemini' | 'openai' | 'ocr';
}

const MONTHS: Record<string, string> = {
  jan: '01',
  january: '01',
  feb: '02',
  february: '02',
  mar: '03',
  march: '03',
  apr: '04',
  april: '04',
  may: '05',
  jun: '06',
  june: '06',
  jul: '07',
  july: '07',
  aug: '08',
  august: '08',
  sep: '09',
  sept: '09',
  september: '09',
  oct: '10',
  october: '10',
  nov: '11',
  november: '11',
  dec: '12',
  december: '12',
};

export function parseReceiptOcrText(text: string): Omit<
  AnalyzedReceiptData,
  'rawTextPreview' | 'source'
> {
  const cleanText = text.replace(/\r/g, '');
  const lines = cleanText
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  // 1. Detect payment app & method
  let paymentApp = '';
  let paymentMethod: 'UPI' | 'BANK' = 'UPI';
  if (/google\s*pay|\bgpay\b/i.test(cleanText)) paymentApp = 'Google Pay';
  else if (/phonepe/i.test(cleanText)) paymentApp = 'PhonePe';
  else if (/paytm/i.test(cleanText)) paymentApp = 'Paytm';
  else if (/bhim/i.test(cleanText)) paymentApp = 'BHIM UPI';
  else if (/amazon\s*pay/i.test(cleanText)) paymentApp = 'Amazon Pay';
  else if (/cred\b/i.test(cleanText)) paymentApp = 'CRED';
  else if (/\b(imps|neft|rtgs)\b/i.test(cleanText)) {
    paymentMethod = 'BANK';
    const m = cleanText.match(/\b(IMPS|NEFT|RTGS)\b/i);
    paymentApp = m ? `${m[1].toUpperCase()} Bank Transfer` : 'Bank Transfer';
  } else if (
    /\b(hdfc|sbi|icici|axis|kotak|federal|canara|pnb|bob|union\s*bank)\b/i.test(
      cleanText,
    ) &&
    !/upi/i.test(cleanText)
  ) {
    paymentMethod = 'BANK';
    paymentApp = 'Bank Transfer';
  } else if (/upi/i.test(cleanText)) {
    paymentApp = 'UPI';
  }

  // 2. Extract Transaction ID / UTR / Reference Number
  let transactionId = '';
  const txnPatterns = [
    /(?:upi\s*(?:transaction|txn|ref(?:erence)?)\s*(?:id|no\.?|number)?|utr(?:\s*(?:no\.?|number))?|transaction\s*id|txn\s*id|imps\s*ref(?:\s*no\.?)?|ref(?:erence)?\s*(?:id|no\.?|number)|rrn)\s*[:#-]?\s*([A-Z0-9]{8,30})/i,
    /\b(T\d{16,25})\b/,
    /\b(\d{12})\b/,
  ];
  for (const regex of txnPatterns) {
    const match = cleanText.match(regex);
    if (match?.[1]) {
      const candidate = match[1].trim().toUpperCase();
      if (!/^91\d{10}$/.test(candidate)) {
        transactionId = candidate;
        break;
      }
    }
  }

  // 3. Extract Amount
  let amount: number | null = null;
  const currencyMatches: number[] = [];
  const currencyRegex =
    /(?:₹|rs\.?|inr)\s*([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.\d{1,2})?|[0-9]{1,7}(?:\.\d{1,2})?)/gi;
  for (const m of cleanText.matchAll(currencyRegex)) {
    const val = Number(m[1].replaceAll(',', ''));
    if (Number.isFinite(val) && val > 0 && val <= 10_000_000) {
      currencyMatches.push(val);
    }
  }
  if (currencyMatches.length > 0) {
    amount = currencyMatches[0];
  } else {
    for (const line of lines) {
      if (/(paid|amount|sent|transferred|total|debited)/i.test(line)) {
        const m = line.match(
          /\b([0-9]{1,3}(?:,[0-9]{2,3})*(?:\.\d{1,2})?|[0-9]{2,6}(?:\.\d{1,2})?)\b/,
        );
        if (m?.[1]) {
          const val = Number(m[1].replaceAll(',', ''));
          if (Number.isFinite(val) && val > 0 && val <= 10_000_000) {
            amount = val;
            break;
          }
        }
      }
    }
  }

  // 4. Extract Payment Date (normalize to YYYY-MM-DD)
  let paymentDate = '';
  const isoMatch = cleanText.match(/\b(20\d{2}-\d{2}-\d{2})\b/);
  if (isoMatch?.[1]) {
    paymentDate = isoMatch[1];
  } else {
    const namedMonthMatch = cleanText.match(
      /\b(\d{1,2})\s+(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|Jun(?:e)?|Jul(?:y)?|Aug(?:ust)?|Sep(?:t|tember)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?)\s*,?\s*(20\d{2})\b/i,
    );
    if (namedMonthMatch) {
      const day = namedMonthMatch[1].padStart(2, '0');
      const month = MONTHS[namedMonthMatch[2].toLowerCase()];
      const year = namedMonthMatch[3];
      if (month) paymentDate = `${year}-${month}-${day}`;
    } else {
      const slashMatch = cleanText.match(
        /\b(\d{1,2})[/-](\d{1,2})[/-](20\d{2})\b/,
      );
      if (slashMatch) {
        const day = slashMatch[1].padStart(2, '0');
        const month = slashMatch[2].padStart(2, '0');
        const year = slashMatch[3];
        if (Number(month) >= 1 && Number(month) <= 12) {
          paymentDate = `${year}-${month}-${day}`;
        }
      }
    }
  }

  // 5. Extract Payee Name
  let payeeName = '';
  const payeeMatch = cleanText.match(
    /(?:paid\s+to|sent\s+to|transferred\s+to|to)\s*[:-]?\s*([A-Za-z][A-Za-z0-9 ._-]{1,40})/i,
  );
  if (payeeMatch?.[1]) {
    payeeName = payeeMatch[1].split('\n')[0].trim();
  }

  return {
    amount,
    transactionId,
    paymentMethod,
    paymentApp: paymentApp || (paymentMethod === 'BANK' ? 'Bank Transfer' : 'UPI'),
    paymentDate,
    payeeName,
  };
}

@Injectable()
export class ReceiptAnalyzerService {
  private readonly logger = new Logger(ReceiptAnalyzerService.name);

  private parseBase64DataUrl(imageDataUrl: string): {
    mimeType: string;
    base64: string;
    buffer: Buffer;
  } {
    const match = imageDataUrl
      .trim()
      .match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,([A-Za-z0-9+/=]+)$/);
    if (!match) {
      throw new BadRequestException(
        'Invalid screenshot format. Please upload a valid PNG, JPG, or WEBP image.',
      );
    }
    const mimeType = match[1];
    const base64 = match[2];
    const buffer = Buffer.from(base64, 'base64');
    if (buffer.byteLength === 0 || buffer.byteLength > 5 * 1024 * 1024) {
      throw new BadRequestException(
        'Screenshot must be non-empty and under 5 MB.',
      );
    }
    return { mimeType, base64, buffer };
  }

  private normalizeVisionPayload(
    raw: Record<string, unknown>,
    source: 'gemini' | 'openai',
  ): AnalyzedReceiptData {
    const parsedAmount = Number(raw.amount);
    const amount =
      Number.isFinite(parsedAmount) && parsedAmount > 0 ? parsedAmount : null;
    const methodRaw =
      typeof raw.paymentMethod === 'string'
        ? raw.paymentMethod.toUpperCase()
        : '';
    const paymentMethod: 'UPI' | 'BANK' =
      methodRaw === 'BANK' ? 'BANK' : 'UPI';

    return {
      amount,
      transactionId:
        typeof raw.transactionId === 'string'
          ? raw.transactionId.trim().toUpperCase()
          : '',
      paymentMethod,
      paymentApp:
        typeof raw.paymentApp === 'string' && raw.paymentApp.trim()
          ? raw.paymentApp.trim()
          : paymentMethod === 'BANK'
            ? 'Bank Transfer'
            : 'UPI',
      paymentDate:
        typeof raw.paymentDate === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(raw.paymentDate.trim())
          ? raw.paymentDate.trim()
          : '',
      payeeName:
        typeof raw.payeeName === 'string' ? raw.payeeName.trim() : '',
      rawTextPreview: '',
      source,
    };
  }

  private async tryGeminiVision(
    mimeType: string,
    base64: string,
  ): Promise<AnalyzedReceiptData | null> {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) return null;

    try {
      const prompt =
        'Extract payment details from this UPI or bank transfer screenshot. Return strict JSON with keys: amount (number or null), transactionId (string, UTR/UPI transaction/ref ID, empty string if absent), paymentMethod ("UPI" or "BANK"), paymentApp (e.g. "Google Pay", "PhonePe", "Paytm", "IMPS", "NEFT", "Bank Transfer"), paymentDate ("YYYY-MM-DD" or empty string), payeeName (recipient name or empty string).';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.timeout(15000),
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  { text: prompt },
                  { inlineData: { mimeType, data: base64 } },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.1,
            },
          }),
        },
      );
      if (!res.ok) return null;
      const body = (await res.json()) as {
        candidates?: Array<{
          content?: { parts?: Array<{ text?: string }> };
        }>;
      };
      const text = body.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!text) return null;
      return this.normalizeVisionPayload(
        JSON.parse(text) as Record<string, unknown>,
        'gemini',
      );
    } catch (err) {
      this.logger.warn(
        `Gemini receipt analysis failed, falling back to OCR: ${err instanceof Error ? err.message : String(err)}`,
      );
      return null;
    }
  }

  private async tryOpenAiVision(
    imageDataUrl: string,
  ): Promise<AnalyzedReceiptData | null> {
    const apiKey = process.env.OPENAI_API_KEY?.trim();
    if (!apiKey) return null;

    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        signal: AbortSignal.timeout(15000),
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.1,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'Extract UPI or bank transfer details as strict JSON: {"amount": number|null, "transactionId": string, "paymentMethod": "UPI"|"BANK", "paymentApp": string, "paymentDate": "YYYY-MM-DD"|"", "payeeName": string}.',
            },
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: 'Extract amount, transaction ID/UTR, payment app, payment date, and payee name.',
                },
                { type: 'image_url', image_url: { url: imageDataUrl } },
              ],
            },
          ],
        }),
      });
      if (!res.ok) return null;
      const body = (await res.json()) as {
        choices?: Array<{ message?: { content?: string } }>;
      };
      const content = body.choices?.[0]?.message?.content;
      if (!content) return null;
      return this.normalizeVisionPayload(
        JSON.parse(content) as Record<string, unknown>,
        'openai',
      );
    } catch (err) {
      this.logger.warn(
        `OpenAI receipt analysis failed, falling back to OCR: ${err instanceof Error ? err.message : String(err)}`,
      );
      return null;
    }
  }

  async analyzeReceiptScreenshot(
    imageDataUrl: string,
  ): Promise<AnalyzedReceiptData> {
    const { mimeType, base64, buffer } = this.parseBase64DataUrl(imageDataUrl);

    const geminiResult = await this.tryGeminiVision(mimeType, base64);
    if (geminiResult) return geminiResult;

    const openAiResult = await this.tryOpenAiVision(imageDataUrl);
    if (openAiResult) return openAiResult;

    const ocrResult = await Tesseract.recognize(buffer, 'eng');
    const ocrText = ocrResult.data?.text || '';
    const parsed = parseReceiptOcrText(ocrText);

    return {
      ...parsed,
      rawTextPreview: ocrText
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean)
        .slice(0, 8)
        .join(' | '),
      source: 'ocr',
    };
  }
}
