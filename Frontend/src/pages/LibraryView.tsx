import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import {
  AlertCircle,
  BookOpen,
  CalendarClock,
  CheckCircle2,
  Clock,
  Library as LibraryIcon,
  MapPin,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
} from 'lucide-react';
import { ApiError, libraryApi } from '../services/api';
import { subscribeToSocketEvent } from '../services/socket';
import type {
  BookingStatus,
  LibraryBook,
  LibraryBooking,
} from '../types/api';
import type { DashboardContextType } from './DashboardLayout';
import { Modal } from '../components/Modal';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusPill } from '../components/ui/StatusPill';
import { Tabs } from '../components/ui/Tabs';
import { Toast } from '../components/ui/Toast';

type LibraryTab = 'browse' | 'bookings';

interface LibrarySocketPayload {
  bookingId: string;
  studentId: string;
  bookId: string;
  bookTitle: string;
  status: BookingStatus;
}

function statusPillProps(status: BookingStatus): {
  label: string;
  tone: 'info' | 'success' | 'warning' | 'danger' | 'neutral';
} {
  switch (status) {
    case 'BOOKED':
      return { label: 'Booked', tone: 'info' };
    case 'COLLECTED':
      return { label: 'Collected', tone: 'success' };
    case 'OVERDUE':
      return { label: 'Overdue', tone: 'danger' };
    case 'RETURNED':
      return { label: 'Returned', tone: 'neutral' };
    case 'EXPIRED':
      return { label: 'Expired', tone: 'warning' };
    case 'CANCELLED':
      return { label: 'Cancelled', tone: 'neutral' };
  }
}

function formatIstDate(isoString: string | null | undefined): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function formatCountdown(deadlineIso: string, nowMs: number): {
  text: string;
  expired: boolean;
} {
  const diff = new Date(deadlineIso).getTime() - nowMs;
  if (!Number.isFinite(diff) || diff <= 0) {
    return { text: 'Pickup window expired', expired: true };
  }
  const totalMinutes = Math.floor(diff / 60_000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours > 0) {
    return { text: `${hours}h ${minutes}m left to pick up`, expired: false };
  }
  return { text: `${Math.max(1, minutes)}m left to pick up`, expired: false };
}

function formatDaysLeft(dueIso: string | null, nowMs: number): string {
  if (!dueIso) return '';
  const diff = new Date(dueIso).getTime() - nowMs;
  if (!Number.isFinite(diff)) return '';
  const days = Math.ceil(diff / (24 * 60 * 60 * 1000));
  if (days < 0) return `${Math.abs(days)} day${Math.abs(days) === 1 ? '' : 's'} overdue`;
  if (days === 0) return 'Due today';
  return `${days} day${days === 1 ? '' : 's'} left`;
}

export const LibraryView: React.FC = () => {
  const { searchQuery } = useOutletContext<DashboardContextType>();
  const [activeTab, setActiveTab] = useState<LibraryTab>('browse');

  // Browse state
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [booksLoading, setBooksLoading] = useState(true);
  const [booksError, setBooksError] = useState('');
  const [localSearch, setLocalSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [availableOnly, setAvailableOnly] = useState(false);

  // Bookings state
  const [bookings, setBookings] = useState<LibraryBooking[]>([]);
  const [bookingsLoading, setBookingsLoading] = useState(true);
  const [bookingsError, setBookingsError] = useState('');

  // Modals & actions
  const [confirmBook, setConfirmBook] = useState<LibraryBook | null>(null);
  const [bookingBusy, setBookingBusy] = useState(false);
  const [busyBookingId, setBusyBookingId] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  // QR Modal state (token kept strictly in component memory, never in localStorage)
  const [qrBooking, setQrBooking] = useState<LibraryBooking | null>(null);
  const [qrToken, setQrToken] = useState<string | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState('');
  const [qrState, setQrState] = useState<'active' | 'collected' | 'expired'>('active');
  const [collectedDueDate, setCollectedDueDate] = useState<string | null>(null);

  const effectiveSearch = (localSearch || searchQuery).trim();

  const loadBooks = useCallback(async () => {
    setBooksLoading(true);
    setBooksError('');
    try {
      const result = await libraryApi.getBooks({
        search: effectiveSearch || undefined,
        category,
        availableOnly,
        limit: 50,
      });
      setBooks(result.books);
    } catch (err) {
      setBooksError(err instanceof ApiError ? err.message : 'Unable to load library catalog.');
    } finally {
      setBooksLoading(false);
    }
  }, [effectiveSearch, category, availableOnly]);

  const loadBookings = useCallback(async () => {
    setBookingsLoading(true);
    setBookingsError('');
    try {
      const result = await libraryApi.getMyBookings({ limit: 50 });
      setBookings(result.bookings);
    } catch (err) {
      setBookingsError(err instanceof ApiError ? err.message : 'Unable to load your bookings.');
    } finally {
      setBookingsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBooks();
  }, [loadBooks]);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  // Update countdown strings every 30s
  useEffect(() => {
    const timer = setInterval(() => setNowMs(Date.now()), 30_000);
    return () => clearInterval(timer);
  }, []);

  // Live updates via Socket.io (no duplicate polling)
  useEffect(() => {
    const handleEvent = (payload: LibrarySocketPayload) => {
      void loadBooks();
      void loadBookings();

      if (qrBooking && payload.bookingId === qrBooking.id) {
        if (payload.status === 'COLLECTED') {
          setQrState('collected');
          setQrToken(null);
          void libraryApi.getMyBookings({ limit: 50 }).then((res) => {
            setBookings(res.bookings);
            const updated = res.bookings.find((b) => b.id === payload.bookingId);
            if (updated?.dueDate) {
              setCollectedDueDate(updated.dueDate);
            }
          }).catch(() => {});
        } else if (payload.status === 'EXPIRED') {
          setQrState('expired');
          setQrToken(null);
        }
      }
    };

    const unsubCreated = subscribeToSocketEvent<LibrarySocketPayload>(
      'library:booking-created',
      () => {
        void loadBooks();
      }
    );
    const unsubUpdated = subscribeToSocketEvent<LibrarySocketPayload>(
      'library:booking-updated',
      handleEvent
    );

    return () => {
      unsubCreated();
      unsubUpdated();
    };
  }, [loadBooks, loadBookings, qrBooking]);

  const categories = useMemo(() => {
    const unique = Array.from(new Set(books.map((b) => b.category).filter(Boolean))).sort();
    return [{ value: 'All', label: 'All categories' }, ...unique.map((c) => ({ value: c, label: c }))];
  }, [books]);

  const handleConfirmBook = async () => {
    if (!confirmBook || bookingBusy) return;
    setBookingBusy(true);
    try {
      await libraryApi.createBooking(confirmBook.id);
      setToast({
        message: `Booked "${confirmBook.title}". Show your QR code at the desk within 24 hours.`,
        tone: 'success',
      });
      setConfirmBook(null);
      setActiveTab('bookings');
      await Promise.all([loadBooks(), loadBookings()]);
    } catch (err) {
      setToast({
        message: err instanceof ApiError ? err.message : 'Unable to complete booking.',
        tone: 'error',
      });
    } finally {
      setBookingBusy(false);
    }
  };

  const openQrModal = async (booking: LibraryBooking) => {
    setQrBooking(booking);
    setQrToken(null);
    setQrError('');
    setCollectedDueDate(booking.dueDate);
    setQrState('active');
    setQrLoading(true);

    try {
      const res = await libraryApi.getBookingQr(booking.id);
      setQrToken(res.qrToken);
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Could not load QR code.';
      if (err instanceof ApiError && (err.status === 410 || message.toLowerCase().includes('expired'))) {
        setQrState('expired');
      }
      setQrError(message);
    } finally {
      setQrLoading(false);
    }
  };

  const closeQrModal = () => {
    setQrBooking(null);
    setQrToken(null);
    setQrError('');
    setQrState('active');
    setCollectedDueDate(null);
  };

  const handleCancel = async (booking: LibraryBooking) => {
    if (busyBookingId) return;
    setBusyBookingId(booking.id);
    try {
      await libraryApi.cancelBooking(booking.id);
      setToast({ message: 'Booking cancelled and copy released.', tone: 'success' });
      await Promise.all([loadBooks(), loadBookings()]);
    } catch (err) {
      setToast({
        message: err instanceof ApiError ? err.message : 'Could not cancel booking.',
        tone: 'error',
      });
    } finally {
      setBusyBookingId(null);
    }
  };

  const handleRenew = async (booking: LibraryBooking) => {
    if (busyBookingId) return;
    setBusyBookingId(booking.id);
    try {
      const res = await libraryApi.renewBooking(booking.id);
      setToast({
        message: `Renewed! New due date: ${formatIstDate(res.booking.dueDate)}`,
        tone: 'success',
      });
      await loadBookings();
    } catch (err) {
      setToast({
        message: err instanceof ApiError ? err.message : 'Unable to renew this booking.',
        tone: 'error',
      });
    } finally {
      setBusyBookingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#252532]">Library</h1>
          <p className="mt-1 text-xs sm:text-sm text-neutral-500">
            Reserve available books, view pickup QR codes, and track due dates.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Tabs
            ariaLabel="Library sections"
            value={activeTab}
            onChange={setActiveTab}
            items={[
              { id: 'browse', label: 'Browse' },
              {
                id: 'bookings',
                label: bookings.length ? `My bookings (${bookings.length})` : 'My bookings',
              },
            ]}
          />
          <Button
            variant="secondary"
            size="sm"
            onClick={() => void (activeTab === 'browse' ? loadBooks() : loadBookings())}
            aria-label="Refresh library"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </Button>
        </div>
      </div>

      {activeTab === 'browse' ? (
        <div className="space-y-4">
          <Card className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="relative sm:col-span-2">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
                <Input
                  aria-label="Search library books"
                  value={localSearch}
                  onChange={(e) => setLocalSearch(e.target.value)}
                  placeholder="Search by title, author, or ISBN..."
                  className="pl-9"
                />
              </div>
              <Select
                aria-label="Filter by book category"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                options={categories}
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#252532] cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-[#C8B4E8] text-[#7C51B0] focus:ring-[#7C51B0]"
                />
                <span>Available copies only</span>
              </label>
              {(localSearch || category !== 'All' || availableOnly) && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    setLocalSearch('');
                    setCategory('All');
                    setAvailableOnly(false);
                  }}
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Clear filters
                </Button>
              )}
            </div>
          </Card>

          {booksLoading ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Skeleton className="h-40 w-full rounded-2xl" />
              <Skeleton className="h-40 w-full rounded-2xl" />
              <Skeleton className="h-40 w-full rounded-2xl" />
              <Skeleton className="h-40 w-full rounded-2xl" />
            </div>
          ) : booksError ? (
            <EmptyState
              icon={<AlertCircle className="h-5 w-5" />}
              title="Could not load books"
              description={booksError}
              action={<Button size="sm" onClick={() => void loadBooks()}>Try again</Button>}
            />
          ) : books.length ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {books.map((book) => {
                const isAvailable = book.availableCopies > 0;
                return (
                  <Card key={book.id} className="flex flex-col justify-between gap-4">
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusPill tone="neutral" label={book.category} />
                        <StatusPill
                          tone={isAvailable ? 'success' : 'danger'}
                          label={isAvailable ? `${book.availableCopies} available` : 'None available'}
                        />
                      </div>
                      <h2 className="text-base font-bold text-[#252532] leading-snug">
                        {book.title}
                      </h2>
                      <p className="text-xs text-neutral-600">{book.author}</p>
                      {book.shelfLocation && (
                        <p className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500">
                          <MapPin className="h-3 w-3 text-[#7C51B0]" />
                          Shelf {book.shelfLocation}
                        </p>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-2 pt-1">
                      <span className="text-[11px] font-mono text-neutral-400">
                        ISBN {book.isbn}
                      </span>
                      <Button
                        size="sm"
                        disabled={!isAvailable}
                        onClick={() => setConfirmBook(book)}
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        Book
                      </Button>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={<LibraryIcon className="h-5 w-5" />}
              title="No books match your filters"
              description="Try clearing the search or turning off the available-only filter."
            />
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {bookingsLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-32 w-full rounded-2xl" />
              <Skeleton className="h-32 w-full rounded-2xl" />
            </div>
          ) : bookingsError ? (
            <EmptyState
              icon={<AlertCircle className="h-5 w-5" />}
              title="Could not load bookings"
              description={bookingsError}
              action={<Button size="sm" onClick={() => void loadBookings()}>Try again</Button>}
            />
          ) : bookings.length ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {bookings.map((booking) => {
                const pill = statusPillProps(booking.status);
                const isOverdue = booking.status === 'OVERDUE';
                const isBooked = booking.status === 'BOOKED';
                const isCollected = booking.status === 'COLLECTED';
                const countdown = isBooked ? formatCountdown(booking.pickupDeadline, nowMs) : null;
                const dueNotPassed =
                  booking.dueDate ? new Date(booking.dueDate).getTime() >= nowMs : false;
                const canRenew = isCollected && booking.renewalCount < 1 && dueNotPassed;
                const isBusy = busyBookingId === booking.id;

                return (
                  <Card
                    key={booking.id}
                    className={`flex flex-col justify-between gap-4 ${
                      isOverdue
                        ? 'border-rose-300 bg-rose-50/50 dark:border-rose-800 dark:bg-rose-950/20'
                        : ''
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <StatusPill tone={pill.tone} label={pill.label} />
                        <span className="text-[11px] font-mono text-neutral-500">
                          Copy #{booking.bookCopy.accessionNumber}
                        </span>
                      </div>

                      <h2 className="text-base font-bold text-[#252532]">
                        {booking.bookCopy.book.title}
                      </h2>
                      {booking.bookCopy.book.author && (
                        <p className="text-xs text-neutral-600">{booking.bookCopy.book.author}</p>
                      )}

                      {isBooked && countdown && (
                        <p
                          className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                            countdown.expired ? 'text-amber-700' : 'text-[#5D3A8E]'
                          }`}
                        >
                          <Clock className="h-3.5 w-3.5" />
                          <span>{countdown.text}</span>
                        </p>
                      )}

                      {(isCollected || isOverdue) && booking.dueDate && (
                        <div
                          className={`flex flex-wrap items-center gap-2 text-xs font-semibold ${
                            isOverdue ? 'text-rose-700' : 'text-neutral-700'
                          }`}
                        >
                          <CalendarClock className="h-3.5 w-3.5 shrink-0" />
                          <span>Due {formatIstDate(booking.dueDate)}</span>
                          <span className="text-[11px] font-medium opacity-80">
                            · {formatDaysLeft(booking.dueDate, nowMs)}
                          </span>
                        </div>
                      )}

                      {booking.status === 'RETURNED' && booking.returnedAt && (
                        <p className="text-xs text-neutral-500">
                          Returned on {formatIstDate(booking.returnedAt)}
                        </p>
                      )}
                    </div>

                    {(isBooked || canRenew) && (
                      <div className="flex flex-wrap items-center gap-2">
                        {isBooked && (
                          <>
                            <Button
                              size="sm"
                              disabled={isBusy || Boolean(countdown?.expired)}
                              onClick={() => void openQrModal(booking)}
                            >
                              <QrCode className="h-3.5 w-3.5" />
                              Show QR
                            </Button>
                            <Button
                              variant="secondary"
                              size="sm"
                              loading={isBusy}
                              disabled={isBusy}
                              onClick={() => void handleCancel(booking)}
                            >
                              Cancel
                            </Button>
                          </>
                        )}
                        {canRenew && (
                          <Button
                            variant="secondary"
                            size="sm"
                            loading={isBusy}
                            disabled={isBusy}
                            onClick={() => void handleRenew(booking)}
                          >
                            <RefreshCw className="h-3.5 w-3.5" />
                            Renew
                          </Button>
                        )}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          ) : (
            <EmptyState
              icon={<BookOpen className="h-5 w-5" />}
              title="No bookings yet"
              description="Browse the library catalog and reserve a copy to see it here."
              action={
                <Button size="sm" onClick={() => setActiveTab('browse')}>
                  Browse books
                </Button>
              }
            />
          )}
        </div>
      )}

      {/* Confirm Booking Modal */}
      <Modal
        isOpen={Boolean(confirmBook)}
        onClose={() => {
          if (!bookingBusy) setConfirmBook(null);
        }}
        title="Confirm book reservation"
        subtitle={confirmBook?.author}
        maxWidth="max-w-md"
      >
        {confirmBook && (
          <div className="space-y-4">
            <div className="rounded-2xl bg-[#F8F7FB] border border-[#E8DDF5] p-4 space-y-1.5">
              <p className="text-sm font-bold text-[#252532]">{confirmBook.title}</p>
              <p className="text-xs text-neutral-600">
                Pickup window: You must collect this copy from the library desk within{' '}
                <strong className="text-[#252532]">24 hours</strong>, or the reservation will
                expire automatically.
              </p>
            </div>
            <div className="flex flex-wrap justify-end gap-2">
              <Button
                variant="secondary"
                size="sm"
                disabled={bookingBusy}
                onClick={() => setConfirmBook(null)}
              >
                Cancel
              </Button>
              <Button
                size="sm"
                loading={bookingBusy}
                disabled={bookingBusy}
                onClick={() => void handleConfirmBook()}
              >
                Confirm booking
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* QR Code Modal (mobile-first, one-handed at 360px in both themes) */}
      <Modal
        isOpen={Boolean(qrBooking)}
        onClose={closeQrModal}
        title={qrBooking?.bookCopy.book.title || 'Pickup QR Code'}
        subtitle={
          qrState === 'collected'
            ? 'Book collected'
            : qrState === 'expired'
              ? 'Reservation expired'
              : 'Show this to the librarian at the library desk'
        }
        maxWidth="max-w-sm"
      >
        {qrBooking && (
          <div className="flex flex-col items-center text-center space-y-4 py-1">
            {qrLoading ? (
              <div className="w-full flex flex-col items-center gap-3 py-6">
                <Skeleton className="h-56 w-56 rounded-2xl" />
                <p className="text-xs text-neutral-500">Generating pickup QR code...</p>
              </div>
            ) : qrState === 'collected' ? (
              <div className="w-full rounded-2xl bg-emerald-50 border border-emerald-200 p-5 space-y-2 text-emerald-900">
                <CheckCircle2 className="h-10 w-10 text-emerald-600 mx-auto" />
                <p className="text-sm font-bold">Picked up successfully!</p>
                <p className="text-xs">
                  Return by{' '}
                  <strong>{formatIstDate(collectedDueDate)}</strong>
                </p>
              </div>
            ) : qrState === 'expired' ? (
              <div className="w-full rounded-2xl bg-amber-50 border border-amber-200 p-5 space-y-2 text-amber-900">
                <AlertCircle className="h-10 w-10 text-amber-600 mx-auto" />
                <p className="text-sm font-bold">Pickup window expired</p>
                <p className="text-xs">
                  {qrError || 'This reservation is no longer active. Please book another copy.'}
                </p>
              </div>
            ) : qrError || !qrToken ? (
              <div className="w-full rounded-2xl bg-rose-50 border border-rose-200 p-5 space-y-2 text-rose-900">
                <AlertCircle className="h-8 w-8 text-rose-600 mx-auto" />
                <p className="text-xs font-semibold">{qrError || 'QR code unavailable.'}</p>
              </div>
            ) : (
              <>
                <div className="rounded-2xl bg-white p-4 border border-[#E8DDF5] shadow-xs">
                  <QRCodeSVG
                    value={qrToken}
                    size={216}
                    level="M"
                    bgColor="#FFFFFF"
                    fgColor="#18181B"
                  />
                </div>
                <p className="text-xs font-medium text-neutral-600">
                  Show this to the librarian at the library desk
                </p>
              </>
            )}
            <Button className="w-full" variant="secondary" onClick={closeQrModal}>
              Close
            </Button>
          </div>
        )}
      </Modal>

      <Toast
        message={toast?.message || null}
        tone={toast?.tone}
        onClose={() => setToast(null)}
      />
    </div>
  );
};
