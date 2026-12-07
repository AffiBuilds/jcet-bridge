import { BookingStatus } from '@prisma/client';
import { getIO } from '../config/socket.js';

export interface LibraryBookingEvent {
  bookingId: string;
  studentId: string;
  studentName: string;
  studentIdNumber: string;
  bookId: string;
  bookTitle: string;
  accessionNumber: string;
  status: BookingStatus;
  pickupDeadline: string;
  qrExpiresAt: string;
  collectedAt: string | null;
  dueDate: string | null;
  returnedAt: string | null;
  renewalCount: number;
  createdAt: string;
}

export function emitLibraryBookingCreated(payload: LibraryBookingEvent): void {
  getIO().to('role:librarian').emit('library:booking-created', payload);
}

export function emitLibraryBookingUpdated(payload: LibraryBookingEvent): void {
  getIO()
    .to(['role:librarian', `user:${payload.studentId}`])
    .emit('library:booking-updated', payload);
}
