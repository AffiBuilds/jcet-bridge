import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { ReminderType } from '@prisma/client';

const envMock = vi.hoisted(() => ({
  WHATSAPP_ENABLED: true,
  WHATSAPP_BOOKING_CONFIRMATION_ENABLED: false,
  WHATSAPP_ACCESS_TOKEN: 'super-secret-meta-token-12345',
  WHATSAPP_PHONE_NUMBER_ID: '109876543210987',
  WHATSAPP_GRAPH_VERSION: 'v21.0',
  WHATSAPP_TEMPLATE_LANGUAGE: 'en',
  WHATSAPP_DEFAULT_COUNTRY_CODE: '91',
  REMINDER_WORKER_INTERVAL_SECONDS: 60,
}));

vi.mock('../config/env.js', () => ({
  ENV: envMock,
}));

import {
  normalizeWhatsAppPhone,
  sendTemplateMessage,
  WhatsAppSendError,
} from './whatsapp.service.js';
import {
  buildLibraryTemplatePayload,
  formatIstShortDate,
} from './whatsapp-templates.js';

describe('whatsapp.service & whatsapp-templates', () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    envMock.WHATSAPP_ENABLED = true;
    envMock.WHATSAPP_ACCESS_TOKEN = 'super-secret-meta-token-12345';
    envMock.WHATSAPP_PHONE_NUMBER_ID = '109876543210987';
    envMock.WHATSAPP_GRAPH_VERSION = 'v21.0';
    envMock.WHATSAPP_TEMPLATE_LANGUAGE = 'en';
    envMock.WHATSAPP_DEFAULT_COUNTRY_CODE = '91';
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    vi.restoreAllMocks();
  });

  test('normalizes valid, +91, and 0-prefixed Indian mobile numbers and rejects invalid ones', () => {
    expect(normalizeWhatsAppPhone('9876543210')).toBe('919876543210');
    expect(normalizeWhatsAppPhone('+91 98765-43210')).toBe('919876543210');
    expect(normalizeWhatsAppPhone('09876543210')).toBe('919876543210');
    expect(normalizeWhatsAppPhone('98765')).toBeNull();
    expect(normalizeWhatsAppPhone('98765abc10')).toBeNull();
    expect(normalizeWhatsAppPhone('1234567890')).toBeNull();
    expect(normalizeWhatsAppPhone(null)).toBeNull();
  });

  test('sends expected Meta Cloud API template payload and returns providerMessageId', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ messages: [{ id: 'wamid.HBgMOTE5ODc2NTQzMjEw' }] }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const result = await sendTemplateMessage({
      to: '+91 98765-43210',
      templateName: 'library_book_collected',
      variables: ['Asha', 'Clean Code', 'Fri, 12 Dec'],
    });

    expect(result).toEqual({ providerMessageId: 'wamid.HBgMOTE5ODc2NTQzMjEw' });
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe('https://graph.facebook.com/v21.0/109876543210987/messages');
    expect(init.method).toBe('POST');
    expect(init.headers).toEqual({
      Authorization: 'Bearer super-secret-meta-token-12345',
      'Content-Type': 'application/json',
    });

    const parsedBody = JSON.parse(init.body as string);
    expect(parsedBody).toEqual({
      messaging_product: 'whatsapp',
      to: '919876543210',
      type: 'template',
      template: {
        name: 'library_book_collected',
        language: { code: 'en' },
        components: [
          {
            type: 'body',
            parameters: [
              { type: 'text', text: 'Asha' },
              { type: 'text', text: 'Clean Code' },
              { type: 'text', text: 'Fri, 12 Dec' },
            ],
          },
        ],
      },
    });
  });

  test('throws safe WhatsAppSendError without leaking token, phone number, or raw body', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: false,
      status: 401,
      json: async () => ({
        error: {
          message: 'Invalid token super-secret-meta-token-12345 for +919876543210',
          code: 190,
        },
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    let caught: unknown;
    try {
      await sendTemplateMessage({
        to: '9876543210',
        templateName: 'library_book_collected',
        variables: ['Asha', 'Clean Code', 'Fri, 12 Dec'],
      });
    } catch (err) {
      caught = err;
    }

    expect(caught).toBeInstanceOf(WhatsAppSendError);
    const err = caught as WhatsAppSendError;
    expect(err.status).toBe(401);
    expect(err.code).toBe('190');
    expect(err.message).not.toContain('super-secret-meta-token-12345');
    expect(err.message).not.toContain('9876543210');
    expect(err.message).not.toContain('109876543210987');
  });

  test('formats IST dates like "Fri, 12 Dec" and builds all 4 library templates', () => {
    // 2025-12-12T18:29:59.999Z is 2025-12-12 23:59:59.999 IST (Friday)
    const dueDate = new Date('2025-12-12T18:29:59.999Z');
    expect(formatIstShortDate(dueDate)).toBe('Fri, 12 Dec');

    expect(
      buildLibraryTemplatePayload(ReminderType.BOOKING_CONFIRMATION, {
        studentName: 'Asha',
        bookTitle: 'Operating Systems',
        pickupDeadline: dueDate,
      })
    ).toEqual({
      templateName: 'library_booking_confirmed',
      variables: ['Asha', 'Operating Systems', 'Fri, 12 Dec'],
    });

    expect(
      buildLibraryTemplatePayload(ReminderType.RETURN_REMINDER, {
        studentName: 'Asha',
        bookTitle: 'Operating Systems',
        dueDate,
      })
    ).toEqual({
      templateName: 'library_return_reminder',
      variables: ['Asha', 'Operating Systems', 'Fri, 12 Dec'],
    });

    expect(
      buildLibraryTemplatePayload(ReminderType.OVERDUE_NOTICE, {
        studentName: 'Asha',
        bookTitle: 'Operating Systems',
        dueDate,
      })
    ).toEqual({
      templateName: 'library_overdue_notice',
      variables: ['Asha', 'Operating Systems', 'Fri, 12 Dec'],
    });
  });
});
