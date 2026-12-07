import { BookingStatus, Prisma } from '@prisma/client';
import { Request, Response, RequestHandler } from 'express';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { prisma } from '../config/db.js';
import { AuthenticatedRequest } from '../middleware/auth.middleware.js';
import {
  BookingServiceError,
  cancelBooking,
  collectBooking,
  createBooking,
  getBookingQr,
  renewBooking,
  returnBooking,
  scanBooking,
} from '../services/booking.service.js';
import { getLibrarySettings } from '../services/library-settings.service.js';

const ACTIVE_STATUSES = [
  BookingStatus.BOOKED,
  BookingStatus.COLLECTED,
  BookingStatus.OVERDUE,
];

const cuidSchema = z.string().cuid();

const paginationSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

const booksQuerySchema = paginationSchema.extend({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().max(80).optional(),
  availableOnly: z
    .enum(['true', 'false'])
    .transform((value) => value === 'true')
    .optional(),
});

const librarianBookingsQuerySchema = paginationSchema.extend({
  status: z.nativeEnum(BookingStatus).optional(),
  search: z.string().trim().max(100).optional(),
});

const createBookSchema = z.object({
  isbn: z.string().trim().min(1).max(32),
  title: z.string().trim().min(1).max(300),
  author: z.string().trim().min(1).max(200),
  publisher: z.string().trim().max(200).optional(),
  edition: z.string().trim().max(100).optional(),
  category: z.string().trim().min(1).max(80),
  description: z.string().trim().max(5000).optional(),
  coverUrl: z.string().url().max(2000).optional(),
  shelfLocation: z.string().trim().max(100).optional(),
  copies: z
    .array(z.string().trim().min(1).max(100))
    .max(100)
    .optional()
    .refine((copies) => !copies || new Set(copies).size === copies.length, {
      message: 'Accession numbers must be unique.',
    }),
});

const updateBookSchema = createBookSchema
  .omit({ copies: true })
  .partial()
  .refine((book) => Object.keys(book).length > 0, {
    message: 'At least one book field is required.',
  });

const copiesSchema = z.object({
  copies: z
    .array(z.string().trim().min(1).max(100))
    .min(1)
    .max(100)
    .refine((copies) => new Set(copies).size === copies.length, {
      message: 'Accession numbers must be unique.',
    }),
});

const settingsSchema = z
  .object({
    loanDays: z.number().int().min(1).max(60).optional(),
    pickupWindowHours: z.number().int().min(1).max(168).optional(),
    maxActiveBookingsPerStudent: z.number().int().min(1).max(10).optional(),
    reminderDaysBeforeDue: z.number().int().min(0).max(14).optional(),
    maxRenewals: z.number().int().min(0).max(5).optional(),
  })
  .refine((settings) => Object.keys(settings).length > 0, {
    message: 'At least one setting is required.',
  });

const scanSchema = z.object({
  token: z.string().min(1).max(200),
});

export const librarianActionLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req: AuthenticatedRequest) => req.user?.userId ?? req.ip ?? 'anonymous',
  message: {
    error: 'Too Many Requests',
    message: 'Library action rate limit reached. Please try again shortly.',
  },
});

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === 'P2002'
  );
}

function handleLibraryError(res: Response, error: unknown): void {
  if (error instanceof BookingServiceError) {
    const statusByCode: Record<BookingServiceError['code'], number> = {
      NOT_FOUND: 404,
      ROLE_FORBIDDEN: 403,
      OVERDUE_BOOKING: 409,
      BOOKING_LIMIT_REACHED: 409,
      DUPLICATE_ACTIVE_BOOKING: 409,
      NO_AVAILABLE_COPIES: 409,
      COPY_JUST_TAKEN: 409,
      BOOKING_NOT_BOOKED: 409,
      BOOKING_EXPIRED: 410,
      BOOKING_GONE: 410,
      BOOKING_NOT_RENEWABLE: 409,
      BOOKING_NOT_RETURNABLE: 409,
      RENEWAL_LIMIT_REACHED: 409,
      BOOKING_CONFLICT: 409,
    };
    res.status(statusByCode[error.code]).json({
      error: error.code,
      message: error.message,
    });
    return;
  }

  if (isUniqueConstraintError(error)) {
    res.status(409).json({
      error: 'Conflict',
      message: 'The ISBN or accession number is already in use.',
    });
    return;
  }

  console.error('Library operation failed.');
  res.status(500).json({
    error: 'Server Error',
    message: 'The library operation could not be completed.',
  });
}

function asyncHandler(
  handler: (req: AuthenticatedRequest, res: Response) => Promise<void>
): RequestHandler {
  return (req: Request, res: Response, _next) => {
    void handler(req as AuthenticatedRequest, res).catch((error: unknown) =>
      handleLibraryError(res, error)
    );
  };
}

function sendValidationError(res: Response, message: string): void {
  res.status(400).json({ error: 'Validation Error', message });
}

function paginatedResponse(page: number, limit: number, total: number) {
  return {
    page,
    limit,
    total,
    totalPages: Math.ceil(total / limit),
  };
}

function getCuidParam(req: AuthenticatedRequest, res: Response): string | undefined {
  const parsed = cuidSchema.safeParse(req.params.id);
  if (!parsed.success) {
    sendValidationError(res, 'A valid CUID is required.');
    return undefined;
  }
  return parsed.data;
}

export const getBooks = asyncHandler(async (req, res) => {
  const parsed = booksQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    sendValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid books query.');
    return;
  }
  const { page, limit, search, category, availableOnly } = parsed.data;
  const where: Prisma.BookWhereInput = {
    ...(category ? { category: { equals: category, mode: 'insensitive' } } : {}),
    ...(availableOnly
      ? {
          copies: {
            some: {
              isAvailable: true,
              bookings: { none: { status: { in: ACTIVE_STATUSES } } },
            },
          },
        }
      : {}),
    ...(search
      ? {
          OR: [
            { title: { contains: search, mode: 'insensitive' } },
            { author: { contains: search, mode: 'insensitive' } },
            { isbn: { contains: search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const [books, total] = await prisma.$transaction([
    prisma.book.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { title: 'asc' },
      include: {
        _count: {
          select: {
            copies: true,
          },
        },
        copies: {
          where: {
            isAvailable: true,
            bookings: { none: { status: { in: ACTIVE_STATUSES } } },
          },
          select: { id: true },
        },
      },
    }),
    prisma.book.count({ where }),
  ]);
  res.status(200).json({
    books: books.map(({ _count, copies, ...book }) => ({
      ...book,
      totalCopies: _count.copies,
      availableCopies: copies.length,
    })),
    pagination: paginatedResponse(page, limit, total),
  });
});

export const getBookById = asyncHandler(async (req, res) => {
  const bookId = getCuidParam(req, res);
  if (!bookId) return;

  const book = await prisma.book.findUnique({
    where: { id: bookId },
    include: {
      _count: {
        select: {
          copies: {
            where: {
              isAvailable: true,
              bookings: { none: { status: { in: ACTIVE_STATUSES } } },
            },
          },
        },
      },
    },
  });
  if (!book) {
    res.status(404).json({ error: 'Not Found', message: 'Book not found.' });
    return;
  }

  const { _count, ...details } = book;
  res.status(200).json({ book: { ...details, availableCopies: _count.copies } });
});

export const createStudentBooking = asyncHandler(async (req, res) => {
  const bookId = cuidSchema.safeParse(req.body?.bookId);
  if (!bookId.success) {
    sendValidationError(res, 'bookId must be a valid CUID.');
    return;
  }
  const booking = await createBooking(req.user!.userId, bookId.data);
  res.status(201).json({ booking });
});

export const getMyBookings = asyncHandler(async (req, res) => {
  const pagination = paginationSchema.safeParse(req.query);
  if (!pagination.success) {
    sendValidationError(res, pagination.error.issues[0]?.message ?? 'Invalid pagination.');
    return;
  }
  const { page, limit } = pagination.data;
  const where = { studentId: req.user!.userId };
  const [bookings, total] = await prisma.$transaction([
    prisma.booking.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        status: true,
        pickupDeadline: true,
        qrExpiresAt: true,
        collectedAt: true,
        dueDate: true,
        returnedAt: true,
        renewalCount: true,
        createdAt: true,
        bookCopy: {
          select: {
            accessionNumber: true,
            book: { select: { id: true, title: true, author: true, coverUrl: true } },
          },
        },
      },
    }),
    prisma.booking.count({ where }),
  ]);
  res.status(200).json({
    bookings,
    pagination: paginatedResponse(page, limit, total),
  });
});

export const getStudentBookingQr = asyncHandler(async (req, res) => {
  const bookingId = getCuidParam(req, res);
  if (!bookingId) return;
  const qr = await getBookingQr(req.user!.userId, bookingId);
  res.status(200).json(qr);
});

export const cancelStudentBooking = asyncHandler(async (req, res) => {
  const bookingId = getCuidParam(req, res);
  if (!bookingId) return;
  const booking = await cancelBooking(req.user!.userId, bookingId);
  res.status(200).json({ booking });
});

export const renewStudentBooking = asyncHandler(async (req, res) => {
  const bookingId = getCuidParam(req, res);
  if (!bookingId) return;
  const booking = await renewBooking(req.user!.userId, bookingId);
  res.status(200).json({ booking });
});

export const getLibrarianBookings = asyncHandler(async (req, res) => {
  const parsed = librarianBookingsQuerySchema.safeParse(req.query);
  if (!parsed.success) {
    sendValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid booking query.');
    return;
  }
  const { page, limit, status, search } = parsed.data;
  const where: Prisma.BookingWhereInput = {
    ...(status ? { status } : {}),
    ...(search
      ? {
          OR: [
            { student: { name: { contains: search, mode: 'insensitive' } } },
            { student: { idNumber: { contains: search, mode: 'insensitive' } } },
            {
              bookCopy: {
                book: { title: { contains: search, mode: 'insensitive' } },
              },
            },
          ],
        }
      : {}),
  };
  const [bookings, total] = await prisma.$transaction([
    prisma.booking.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: 'desc' },
      select: {
        id: true,
        status: true,
        pickupDeadline: true,
        qrExpiresAt: true,
        collectedAt: true,
        dueDate: true,
        returnedAt: true,
        createdAt: true,
        student: { select: { name: true, idNumber: true } },
        bookCopy: {
          select: {
            accessionNumber: true,
            book: { select: { title: true } },
          },
        },
      },
    }),
    prisma.booking.count({ where }),
  ]);
  res.status(200).json({
    bookings,
    pagination: paginatedResponse(page, limit, total),
  });
});

export const scanBookingQr = asyncHandler(async (req, res) => {
  const parsed = scanSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, parsed.error.issues[0]?.message ?? 'A token is required.');
    return;
  }
  const booking = await scanBooking(parsed.data.token);
  res.status(200).json({ booking });
});

export const collectLibraryBooking = asyncHandler(async (req, res) => {
  const bookingId = getCuidParam(req, res);
  if (!bookingId) return;
  const booking = await collectBooking(bookingId, req.user!.userId);
  res.status(200).json({ booking });
});

export const returnLibraryBooking = asyncHandler(async (req, res) => {
  const bookingId = getCuidParam(req, res);
  if (!bookingId) return;
  const booking = await returnBooking(bookingId, req.user!.userId);
  res.status(200).json({ booking });
});

export const getSettings = asyncHandler(async (_req, res) => {
  const settings = await getLibrarySettings();
  res.status(200).json({ settings });
});

export const updateSettings = asyncHandler(async (req, res) => {
  const parsed = settingsSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid settings payload.');
    return;
  }
  const current = await getLibrarySettings();
  const settings = await prisma.librarySettings.update({
    where: { id: current.id },
    data: parsed.data,
  });
  res.status(200).json({ settings });
});

export const createBook = asyncHandler(async (req, res) => {
  const parsed = createBookSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid book payload.');
    return;
  }
  const { copies, ...bookData } = parsed.data;
  const book = await prisma.$transaction(async (transaction) => {
    const createdBook = await transaction.book.create({
      data: {
        ...bookData,
        publisher: bookData.publisher ?? null,
        edition: bookData.edition ?? null,
        description: bookData.description ?? null,
        coverUrl: bookData.coverUrl ?? null,
        shelfLocation: bookData.shelfLocation ?? null,
      },
    });
    if (copies?.length) {
      await transaction.bookCopy.createMany({
        data: copies.map((accessionNumber) => ({
          bookId: createdBook.id,
          accessionNumber,
        })),
      });
    }
    return createdBook;
  });
  res.status(201).json({ book });
});

export const updateBook = asyncHandler(async (req, res) => {
  const bookId = getCuidParam(req, res);
  if (!bookId) return;
  const parsed = updateBookSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid book payload.');
    return;
  }
  const existingBook = await prisma.book.findUnique({
    where: { id: bookId },
    select: { id: true },
  });
  if (!existingBook) {
    res.status(404).json({ error: 'Not Found', message: 'Book not found.' });
    return;
  }
  const book = await prisma.book.update({
    where: { id: bookId },
    data: parsed.data,
  });
  res.status(200).json({ book });
});

export const addBookCopies = asyncHandler(async (req, res) => {
  const bookId = getCuidParam(req, res);
  if (!bookId) return;
  const parsed = copiesSchema.safeParse(req.body);
  if (!parsed.success) {
    sendValidationError(res, parsed.error.issues[0]?.message ?? 'Invalid copies payload.');
    return;
  }
  const copies = await prisma.$transaction(async (transaction) => {
    const book = await transaction.book.findUnique({
      where: { id: bookId },
      select: { id: true },
    });
    if (!book) return null;
    await transaction.bookCopy.createMany({
      data: parsed.data.copies.map((accessionNumber) => ({
        bookId,
        accessionNumber,
      })),
    });
    return transaction.bookCopy.findMany({
      where: {
        bookId,
        accessionNumber: { in: parsed.data.copies },
      },
      select: { id: true, accessionNumber: true, isAvailable: true },
    });
  });
  if (!copies) {
    res.status(404).json({ error: 'Not Found', message: 'Book not found.' });
    return;
  }
  res.status(201).json({ copies });
});

