import React, { useCallback, useEffect, useState } from 'react';
import { Search } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusPill } from '../components/ui/StatusPill';
import { Toast } from '../components/ui/Toast';
import { libraryApi } from '../services/api';
import { subscribeToSocketEvent } from '../services/socket';
import type {
  BookingStatus,
  LibrarianBooking,
  LibraryBookingEvent,
  LibraryPagination,
} from '../types/api';
import {
  getWorkspaceErrorMessage,
  type LibrarianWorkspaceContext,
  type CollectableBooking,
} from './LibrarianWorkspaceLayout';
import { useOutletContext } from 'react-router-dom';

type BookingFilter = 'BOOKED' | 'COLLECTED' | 'OVERDUE' | 'All';

const FILTERS: Array<{ value: BookingFilter; label: string }> = [
  { value: 'BOOKED', label: 'Booked' },
  { value: 'COLLECTED', label: 'Collected' },
  { value: 'OVERDUE', label: 'Overdue' },
  { value: 'All', label: 'All' },
];

const PAGE_SIZE = 20;

function eventToBooking(event: LibraryBookingEvent): LibrarianBooking {
  return {
    id: event.bookingId,
    status: event.status,
    pickupDeadline: event.pickupDeadline,
    qrExpiresAt: event.qrExpiresAt,
    collectedAt: event.collectedAt,
    dueDate: event.dueDate,
    returnedAt: event.returnedAt,
    renewalCount: event.renewalCount,
    createdAt: event.createdAt,
    student: { name: event.studentName, idNumber: event.studentIdNumber },
    bookCopy: {
      accessionNumber: event.accessionNumber,
      book: { title: event.bookTitle },
    },
  };
}

function matchesFilter(booking: LibrarianBooking, filter: BookingFilter, search: string): boolean {
  if (filter !== 'All' && booking.status !== filter) return false;
  const term = search.trim().toLocaleLowerCase();
  if (!term) return true;
  return [
    booking.student.idNumber,
    booking.student.name,
    booking.bookCopy.book.title,
  ].some((value) => value.toLocaleLowerCase().includes(term));
}

function statusTone(status: BookingStatus): 'success' | 'warning' | 'danger' | 'info' | 'neutral' {
  if (status === 'BOOKED') return 'info';
  if (status === 'COLLECTED') return 'success';
  if (status === 'OVERDUE') return 'danger';
  if (status === 'RETURNED') return 'neutral';
  return 'warning';
}

function toCollectableBooking(booking: LibrarianBooking): CollectableBooking {
  return {
    id: booking.id,
    studentName: booking.student.name,
    studentIdNumber: booking.student.idNumber,
    bookTitle: booking.bookCopy.book.title,
    accessionNumber: booking.bookCopy.accessionNumber,
  };
}

function formatDate(value: string | null): string {
  if (!value) return '-';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(value));
}

export const LibrarianBookingsView: React.FC = () => {
  const { confirmCollection } = useOutletContext<LibrarianWorkspaceContext>();
  const [filter, setFilter] = useState<BookingFilter>('BOOKED');
  const [queryInput, setQueryInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [bookings, setBookings] = useState<LibrarianBooking[]>([]);
  const [pagination, setPagination] = useState<LibraryPagination>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [returningId, setReturningId] = useState<string | null>(null);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(queryInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [queryInput]);

  const loadBookings = useCallback(
    async (silent = false) => {
      if (!silent) {
        setLoading(true);
        setError('');
      }
      try {
        const result = await libraryApi.getLibrarianBookings({
          status: filter,
          search,
          page,
          limit: PAGE_SIZE,
        });
        setBookings(result.bookings);
        setPagination(result.pagination);
      } catch (loadError) {
        setError(getWorkspaceErrorMessage(loadError, 'Unable to load bookings.'));
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [filter, page, search]
  );

  useEffect(() => {
    void loadBookings();
  }, [loadBookings]);

  const applyBookingEvent = useCallback(
    (event: LibraryBookingEvent, isCreated: boolean) => {
      const booking = eventToBooking(event);
      const shouldShow = matchesFilter(booking, filter, search);

      if (isCreated) {
        setToast(`New booking: ${event.bookTitle} for ${event.studentName}`);
      }

      setBookings((current) => {
        const exists = current.some((item) => item.id === booking.id);
        if (!shouldShow) return current.filter((item) => item.id !== booking.id);
        if (exists) return current.map((item) => (item.id === booking.id ? booking : item));
        if (page !== 1) return current;
        return [booking, ...current].slice(0, PAGE_SIZE);
      });

      void loadBookings(true);
    },
    [filter, loadBookings, page, search]
  );

  useEffect(() => {
    const unsubscribeCreated = subscribeToSocketEvent<LibraryBookingEvent>(
      'library:booking-created',
      (event) => applyBookingEvent(event, true)
    );
    const unsubscribeUpdated = subscribeToSocketEvent<LibraryBookingEvent>(
      'library:booking-updated',
      (event) => applyBookingEvent(event, false)
    );
    return () => {
      unsubscribeCreated();
      unsubscribeUpdated();
    };
  }, [applyBookingEvent]);

  const handleReturn = async (booking: LibrarianBooking) => {
    setReturningId(booking.id);
    setError('');
    try {
      await libraryApi.returnBooking(booking.id);
      setToast(`Marked ${booking.bookCopy.book.title} as returned.`);
      await loadBookings(true);
    } catch (returnError) {
      setError(getWorkspaceErrorMessage(returnError, 'Unable to mark this book returned.'));
    } finally {
      setReturningId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#252532]">Bookings</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Review reservations, hand over books, and record returns.
        </p>
      </div>

      <Card className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap gap-2" role="group" aria-label="Filter bookings">
            {FILTERS.map((item) => (
              <Button
                key={item.value}
                variant={filter === item.value ? 'primary' : 'secondary'}
                size="sm"
                onClick={() => {
                  setFilter(item.value);
                  setPage(1);
                }}
              >
                {item.label}
              </Button>
            ))}
          </div>
          <div className="relative w-full lg:max-w-sm">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
            <Input
              id="booking-search"
              aria-label="Search bookings"
              value={queryInput}
              onChange={(event) => setQueryInput(event.target.value)}
              placeholder="Search by USN, student, or book"
              className="pl-9"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}

        {loading ? (
          <div className="space-y-3" aria-label="Loading bookings">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : bookings.length === 0 ? (
          <EmptyState
            title="No bookings found"
            description={
              search
                ? 'Try another USN, student name, or book title.'
                : 'Bookings matching this filter will appear here.'
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E8DDF5] text-xs text-neutral-500">
                  <th className="px-3 py-3 font-semibold">Student</th>
                  <th className="px-3 py-3 font-semibold">Book</th>
                  <th className="px-3 py-3 font-semibold">Status</th>
                  <th className="px-3 py-3 font-semibold">Due / pickup</th>
                  <th className="px-3 py-3 text-right font-semibold">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DDF5]/70">
                {bookings.map((booking) => (
                  <tr key={booking.id} className="align-top">
                    <td className="px-3 py-4">
                      <p className="font-semibold text-[#252532]">{booking.student.name}</p>
                      <p className="mt-1 font-mono text-xs text-neutral-500">
                        {booking.student.idNumber}
                      </p>
                    </td>
                    <td className="px-3 py-4">
                      <p className="font-semibold text-[#252532]">{booking.bookCopy.book.title}</p>
                      <p className="mt-1 font-mono text-xs text-neutral-500">
                        Accession {booking.bookCopy.accessionNumber}
                      </p>
                    </td>
                    <td className="px-3 py-4">
                      <StatusPill tone={statusTone(booking.status)} label={booking.status} />
                    </td>
                    <td className="px-3 py-4 text-xs text-neutral-600">
                      {booking.dueDate ? (
                        <>
                          <span className="font-semibold">Due:</span> {formatDate(booking.dueDate)}
                        </>
                      ) : (
                        <>
                          <span className="font-semibold">Pickup:</span>{' '}
                          {formatDate(booking.pickupDeadline)}
                        </>
                      )}
                    </td>
                    <td className="px-3 py-4 text-right">
                      {booking.status === 'BOOKED' && (
                        <Button
                          size="sm"
                          onClick={() => confirmCollection(toCollectableBooking(booking))}
                        >
                          Collect
                        </Button>
                      )}
                      {(booking.status === 'COLLECTED' || booking.status === 'OVERDUE') && (
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={returningId === booking.id}
                          onClick={() => void handleReturn(booking)}
                        >
                          Mark returned
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[#E8DDF5] pt-3 text-xs text-neutral-500">
          <span>
            {pagination.total} booking{pagination.total === 1 ? '' : 's'}
          </span>
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              disabled={page <= 1 || loading}
              onClick={() => setPage((value) => Math.max(1, value - 1))}
            >
              Previous
            </Button>
            <span>
              Page {page} of {Math.max(1, pagination.totalPages)}
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={page >= pagination.totalPages || loading}
              onClick={() => setPage((value) => value + 1)}
            >
              Next
            </Button>
          </div>
        </div>
      </Card>
      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  );
};
