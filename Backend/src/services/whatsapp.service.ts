import { ENV } from '../config/env.js';

const WHATSAPP_TIMEOUT_MS = 10_000;
const INDIAN_MOBILE_REGEX = /^[6-9]\d{9}$/;

export class WhatsAppSendError extends Error {
  constructor(
    message: string,
    public readonly status?: number,
    public readonly code?: string
  ) {
    super(message);
    this.name = 'WhatsAppSendError';
  }
}

export interface SendTemplateMessageInput {
  to: string;
  templateName: string;
  variables: string[];
}

export interface SendTemplateMessageResult {
  providerMessageId: string;
}

/**
 * Normalizes a phone number into `<countryCode><10-digit Indian mobile>`.
 * Returns null if the input is not a valid 10-digit Indian mobile number.
 */
export function normalizeWhatsAppPhone(
  rawPhone: string | null | undefined,
  defaultCountryCode = ENV.WHATSAPP_DEFAULT_COUNTRY_CODE
): string | null {
  if (!rawPhone || typeof rawPhone !== 'string') return null;

  const countryCode = defaultCountryCode.trim().replace(/^\+/, '');
  if (!/^\d+$/.test(countryCode)) return null;

  let digits = rawPhone.trim().replace(/[\s-]+/g, '');
  if (digits.startsWith('+')) {
    digits = digits.slice(1);
  }
  if (!/^\d+$/.test(digits)) return null;

  if (digits.startsWith('0') && digits.length === 11) {
    digits = digits.slice(1);
  } else if (digits.startsWith(countryCode) && digits.length === countryCode.length + 10) {
    digits = digits.slice(countryCode.length);
  }

  if (!INDIAN_MOBILE_REGEX.test(digits)) {
    return null;
  }

  return `${countryCode}${digits}`;
}

export async function sendTemplateMessage(
  input: SendTemplateMessageInput
): Promise<SendTemplateMessageResult> {
  if (!ENV.WHATSAPP_ENABLED) {
    throw new WhatsAppSendError('WhatsApp delivery is disabled.');
  }

  const normalizedTo = normalizeWhatsAppPhone(input.to);
  if (!normalizedTo) {
    throw new WhatsAppSendError('Invalid recipient phone number.');
  }

  const url = `https://graph.facebook.com/${ENV.WHATSAPP_GRAPH_VERSION}/${ENV.WHATSAPP_PHONE_NUMBER_ID}/messages`;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), WHATSAPP_TIMEOUT_MS);

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${ENV.WHATSAPP_ACCESS_TOKEN}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        messaging_product: 'whatsapp',
        to: normalizedTo,
        type: 'template',
        template: {
          name: input.templateName,
          language: { code: ENV.WHATSAPP_TEMPLATE_LANGUAGE },
          components: [
            {
              type: 'body',
              parameters: input.variables.map((value) => ({
                type: 'text',
                text: String(value),
              })),
            },
          ],
        },
      }),
      signal: controller.signal,
    });

    if (!response.ok) {
      let metaCode: string | undefined;
      try {
        const parsed = (await response.json()) as { error?: { code?: unknown } };
        if (parsed?.error?.code !== undefined) {
          metaCode = String(parsed.error.code);
        }
      } catch {
        // Ignore parse failures; never surface raw response bodies
      }
      throw new WhatsAppSendError(
        `WhatsApp API request failed with HTTP ${response.status}.`,
        response.status,
        metaCode
      );
    }

    const result = (await response.json()) as { messages?: Array<{ id?: string }> };
    const providerMessageId = result?.messages?.[0]?.id;
    if (!providerMessageId) {
      throw new WhatsAppSendError('WhatsApp API response did not include a message ID.');
    }

    return { providerMessageId };
  } catch (error) {
    if (error instanceof WhatsAppSendError) {
      throw error;
    }
    if (error instanceof Error && error.name === 'AbortError') {
      throw new WhatsAppSendError('WhatsApp API request timed out.');
    }
    throw new WhatsAppSendError('WhatsApp API request failed.');
  } finally {
    clearTimeout(timeout);
  }
}
