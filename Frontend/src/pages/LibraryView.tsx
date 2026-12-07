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

function resolveBookCover(book: {
  title: string;
  isbn?: string | null;
  coverUrl?: string | null;
}): string | null {
  if (book.coverUrl) return book.coverUrl;
  const normalized = book.title.trim().toLowerCase();
  const isbn = (book.isbn || '').trim();
  if (
    normalized.includes('automate') ||
    normalized.includes('python') ||
    normalized === 'book title 1' ||
    isbn === '978-0-001-00000-1'
  ) {
    return '/books/automate-boring-stuff-python.jpg';
  }
  if (
    normalized.includes('artificial intelligence') ||
    normalized.includes('machine learning') ||
    normalized.includes('cs 3491') ||
    normalized === 'book title 2' ||
    isbn === '978-0-002-00000-2'
  ) {
    return '/books/ai-machine-learning-cs3491.jpg';
  }
  return null;
}

const BookCover: React.FC<{
  title: string;
  author?: string | null;
  category?: string | null;
  coverSrc: string | null;
  compact?: boolean;
}> = ({ title, author, category, coverSrc, compact = false }) => {
  const [imgFailed, setImgFailed] = useState(false);

  if (coverSrc && !imgFailed) {
    return (
      <img
        src={coverSrc}
        alt={`${title} book cover`}
        loading="lazy"
        onError={() => setImgFailed(true)}
        className={
          compact
            ? 'h-20 w-14 shrink-0 rounded-md object-cover border border-[#E8DDF5] shadow-xs bg-white'
            : 'h-full w-auto max-w-full rounded-md object-contain shadow-md transition-transform duration-200 group-hover:scale-[1.03]'
        }
      />
    );
  }

  if (compact) {
    return (
      <div className="h-20 w-14 shrink-0 rounded-md border border-[#C8B4E8] bg-gradient-to-br from-[#F3ECFC] to-[#E2D4F4] dark:from-[#26213B] dark:to-[#33294D] p-1.5 flex flex-col justify-between shadow-xs">
        <span className="text-[8px] font-bold uppercase tracking-wider text-[#5D3A8E] line-clamp-1">
          {category || 'Book'}
        </span>
        <span className="text-[9px] font-extrabold leading-tight text-[#252532] line-clamp-3">
          {title}
        </span>
      </div>
    );
  }

  return (
    <div className="relative h-full w-36 rounded-r-lg rounded-l-xs border border-[#C8B4E8] bg-gradient-to-br from-white via-[#F8F7FB] to-[#E8DDF5] dark:from-[#262438] dark:via-[#1E1D2B] dark:to-[#2F2646] p-3.5 shadow-md flex flex-col justify-between transition-transform duration-200 group-hover:scale-[1.03]">
      <div className="absolute inset-y-0 left-0 w-2 rounded-l-xs bg-[#7C51B0]/80" />
      <div className="pl-2 space-y-1.5">
        <span className="inline-block rounded bg-[#E8DDF5] px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-[#4A2E73]">
          {category || 'Library'}
        </span>
        <p className="text-xs font-extrabold leading-snug text-[#252532] line-clamp-4">
          {title}
        </p>
      </div>
      {author && (
        <p className="pl-2 text-[10px] font-medium text-neutral-600 line-clamp-1">
          {author}
        </p>
      )}
    </div>
  );
};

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
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              <Skeleton className="h-80 w-full rounded-2xl" />
              <Skeleton className="h-80 w-full rounded-2xl" />
              <Skeleton className="h-80 w-full rounded-2xl" />
              <Skeleton className="h-80 w-full rounded-2xl" />
            </div>
          ) : booksError ? (
            <EmptyState
              icon={<AlertCircle className="h-5 w-5" />}
              title="Could not load books"
              description={booksError}
              action={<Button size="sm" onClick={() => void loadBooks()}>Try again</Button>}
            />
          ) : books.length ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {books.map((book) => {
                const isAvailable = book.availableCopies > 0;
                const coverSrc = resolveBookCover(book);
                return (
                  <Card
                    key={book.id}
                    className="!p-0 overflow-hidden flex flex-col justify-between group hover:border-[#C8B4E8] hover:shadow-md transition-all"
                  >
                    <div>
                      <div className="relative h-56 bg-gradient-to-b from-[#F8F7FB] to-[#F1ECF8] dark:from-[#171624] dark:to-[#221F33] border-b border-[#E8DDF5] p-4 flex items-center justify-center">
                        <BookCover
                          title={book.title}
                          author={book.author}
                          category={book.category}
                          coverSrc={coverSrc}
                        />
                        <div className="absolute top-3 left-3">
                          <StatusPill tone="neutral" label={book.category} />
                        </div>
                        <div className="absolute top-3 right-3">
                          <StatusPill
                            tone={isAvailable ? 'success' : 'danger'}
                            label={isAvailable ? `${book.availableCopies} available` : 'Out of stock'}
                          />
                        </div>
                      </div>

                      <div className="p-4 pb-2 space-y-1.5">
                        <h2 className="text-sm font-bold text-[#252532] leading-snug line-clamp-2 min-h-[2.5rem]">
                          {book.title}
                        </h2>
                        <p className="text-xs text-neutral-600 line-clamp-1">
                          by <span className="font-medium text-[#252532]">{book.author}</span>
                        </p>
                        <div className="flex flex-wrap items-center justify-between gap-2 pt-1 text-[11px] text-neutral-500">
                          <span className="font-mono text-neutral-400">ISBN {book.isbn}</span>
                          {book.shelfLocation && (
                            <span className="inline-flex items-center gap-1 font-medium">
                              <MapPin className="h-3 w-3 text-[#7C51B0]" />
                              {book.shelfLocation}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="px-4 pb-4 pt-2">
                      <Button
                        size="sm"
                        className="w-full"
                        disabled={!isAvailable}
                        onClick={() => setConfirmBook(book)}
                      >
                        <BookOpen className="h-3.5 w-3.5" />
                        {isAvailable ? 'Reserve Book' : 'Unavailable'}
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
                    <div className="flex items-start gap-3">
                      <BookCover
                        title={booking.bookCopy.book.title}
                        author={booking.bookCopy.book.author}
                        coverSrc={resolveBookCover({
                          title: booking.bookCopy.book.title,
                          coverUrl: booking.bookCopy.book.coverUrl,
                        })}
                        compact
                      />
                      <div className="min-w-0 flex-1 space-y-2">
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
                      </div>
                    </div>

                    <div className="space-y-2">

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
            <div className="flex items-start gap-3 rounded-2xl bg-[#F8F7FB] border border-[#E8DDF5] p-4">
              <BookCover
                title={confirmBook.title}
                author={confirmBook.author}
                category={confirmBook.category}
                coverSrc={resolveBookCover(confirmBook)}
                compact
              />
              <div className="space-y-1.5">
                <p className="text-sm font-bold text-[#252532]">{confirmBook.title}</p>
                <p className="text-xs text-neutral-600">
                  Pickup window: You must collect this copy from the library desk within{' '}
                  <strong className="text-[#252532]">24 hours</strong>, or the reservation will
                  expire automatically.
                </p>
              </div>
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
