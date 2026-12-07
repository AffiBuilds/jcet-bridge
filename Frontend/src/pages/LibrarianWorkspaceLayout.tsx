import React, { useCallback, useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Modal } from '../components/Modal';
import { Button } from '../components/ui/Button';
import { Toast } from '../components/ui/Toast';
import { ApiError, libraryApi } from '../services/api';

export interface CollectableBooking {
  id: string;
  studentName: string;
  studentIdNumber: string;
  bookTitle: string;
  accessionNumber: string;
}

export interface LibrarianWorkspaceContext {
  confirmCollection: (booking: CollectableBooking, onCollected?: () => void) => void;
}

export function getWorkspaceErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return fallback;
}

export const LibrarianWorkspaceLayout: React.FC = () => {
  const [booking, setBooking] = useState<CollectableBooking | null>(null);
  const [afterCollected, setAfterCollected] = useState<(() => void) | undefined>();
  const [collecting, setCollecting] = useState(false);
  const [collectionError, setCollectionError] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const confirmCollection = useCallback(
    (selected: CollectableBooking, onCollected?: () => void) => {
      setBooking(selected);
      setAfterCollected(() => onCollected);
      setCollectionError('');
    },
    []
  );

  const closeModal = () => {
    if (collecting) return;
    setBooking(null);
    setCollectionError('');
  };

  const handOverBook = async () => {
    if (!booking || collecting) return;
    setCollecting(true);
    setCollectionError('');
    try {
      await libraryApi.collectBooking(booking.id);
      setBooking(null);
      setToast('Book marked collected.');
      afterCollected?.();
    } catch (error) {
      setCollectionError(
        getWorkspaceErrorMessage(error, 'Unable to mark this booking as collected.')
      );
    } finally {
      setCollecting(false);
    }
  };

  const context: LibrarianWorkspaceContext = { confirmCollection };

  return (
    <>
      <Outlet context={context} />
      <Modal
        isOpen={booking !== null}
        onClose={closeModal}
        title="Confirm book handover"
        subtitle="Verify these booking details before handing over the book."
        maxWidth="max-w-lg"
      >
        {booking && (
          <div className="space-y-5">
            <dl className="grid gap-3 rounded-xl border border-[#E8DDF5] bg-[#F8F7FB] p-4 text-sm">
              <div>
                <dt className="text-xs font-semibold text-neutral-500">Student</dt>
                <dd className="font-semibold text-[#252532]">{booking.studentName}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-neutral-500">USN</dt>
                <dd className="font-mono font-semibold text-[#252532]">
                  {booking.studentIdNumber}
                </dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-neutral-500">Book</dt>
                <dd className="font-semibold text-[#252532]">{booking.bookTitle}</dd>
              </div>
              <div>
                <dt className="text-xs font-semibold text-neutral-500">Accession number</dt>
                <dd className="font-mono font-semibold text-[#252532]">
                  {booking.accessionNumber}
                </dd>
              </div>
            </dl>
            {collectionError && (
              <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
                {collectionError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={closeModal} disabled={collecting}>
                Cancel
              </Button>
              <Button onClick={() => void handOverBook()} loading={collecting}>
                Hand over book
              </Button>
            </div>
          </div>
        )}
      </Modal>
      <Toast message={toast} onClose={() => setToast(null)} />
    </>
  );
};
