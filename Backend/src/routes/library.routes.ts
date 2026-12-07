import { Role } from '@prisma/client';
import { Router } from 'express';
import {
  addBookCopies,
  cancelStudentBooking,
  collectLibraryBooking,
  createBook,
  createStudentBooking,
  getBookById,
  getBooks,
  getLibrarianBookings,
  getMyBookings,
  getSettings,
  getStudentBookingQr,
  librarianActionLimiter,
  renewStudentBooking,
  returnLibraryBooking,
  scanBookingQr,
  updateBook,
  updateSettings,
} from '../controllers/library.controller.js';
import { requireAuth, requireRole } from '../middleware/auth.middleware.js';

export const libraryRouter = Router();

libraryRouter.use(requireAuth);

libraryRouter.get('/books', requireRole([Role.STUDENT, Role.LIBRARIAN]), getBooks);
libraryRouter.get('/books/:id', requireRole([Role.STUDENT]), getBookById);
libraryRouter.post('/bookings', requireRole([Role.STUDENT]), createStudentBooking);
libraryRouter.get('/bookings/mine', requireRole([Role.STUDENT]), getMyBookings);
libraryRouter.get('/bookings/:id/qr', requireRole([Role.STUDENT]), getStudentBookingQr);
libraryRouter.post('/bookings/:id/cancel', requireRole([Role.STUDENT]), cancelStudentBooking);
libraryRouter.post('/bookings/:id/renew', requireRole([Role.STUDENT]), renewStudentBooking);

libraryRouter.get('/bookings', requireRole([Role.LIBRARIAN]), getLibrarianBookings);
libraryRouter.post(
  '/scan',
  requireRole([Role.LIBRARIAN]),
  librarianActionLimiter,
  scanBookingQr
);
libraryRouter.post(
  '/bookings/:id/collect',
  requireRole([Role.LIBRARIAN]),
  librarianActionLimiter,
  collectLibraryBooking
);
libraryRouter.post(
  '/bookings/:id/return',
  requireRole([Role.LIBRARIAN]),
  returnLibraryBooking
);
libraryRouter.get('/settings', requireRole([Role.LIBRARIAN]), getSettings);
libraryRouter.patch('/settings', requireRole([Role.LIBRARIAN]), updateSettings);
libraryRouter.post('/books', requireRole([Role.LIBRARIAN]), createBook);
libraryRouter.patch('/books/:id', requireRole([Role.LIBRARIAN]), updateBook);
libraryRouter.post('/books/:id/copies', requireRole([Role.LIBRARIAN]), addBookCopies);
