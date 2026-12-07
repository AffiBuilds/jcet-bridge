import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BrowserQRCodeReader, type IScannerControls } from '@zxing/browser';
import { Camera, CameraOff, Search } from 'lucide-react';
import { useNavigate, useOutletContext } from 'react-router-dom';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Skeleton } from '../components/ui/Skeleton';
import { ApiError, libraryApi } from '../services/api';
import type { LibrarianBooking } from '../types/api';
import {
  getWorkspaceErrorMessage,
  type CollectableBooking,
  type LibrarianWorkspaceContext,
} from './LibrarianWorkspaceLayout';

function scanErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 404) {
      return 'No booking was found for this QR code. Ask the student to open their current library booking.';
    }
    if (error.status === 410 || /expired/i.test(error.message)) {
      return 'This booking has expired. Ask the student to make a new booking.';
    }
    if (/already been collected/i.test(error.message)) {
      return 'This booking has already been collected.';
    }
    return error.message;
  }
  return getWorkspaceErrorMessage(error, 'Unable to verify this booking QR code.');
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

export const LibrarianScanView: React.FC = () => {
  const { confirmCollection } = useOutletContext<LibrarianWorkspaceContext>();
  const navigate = useNavigate();
  const videoRef = useRef<HTMLVideoElement>(null);
  const controlsRef = useRef<IScannerControls | null>(null);
  const scanPendingRef = useRef(false);
  const mountedRef = useRef(true);
  const [scanning, setScanning] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraError, setCameraError] = useState('');
  const [scanError, setScanError] = useState('');
  const [scanBusy, setScanBusy] = useState(false);
  const [manualQuery, setManualQuery] = useState('');
  const [manualBookings, setManualBookings] = useState<LibrarianBooking[]>([]);
  const [manualLoading, setManualLoading] = useState(false);
  const [manualError, setManualError] = useState('');

  const stopCamera = useCallback(() => {
    controlsRef.current?.stop();
    controlsRef.current = null;
    if (mountedRef.current) setScanning(false);
  }, []);

  const submitScannedValue = useCallback(
    async (token: string) => {
      if (!token || !mountedRef.current) return;
      setScanBusy(true);
      setScanError('');
      try {
        const { booking } = await libraryApi.scanBookingQr(token);
        if (!mountedRef.current) return;
        confirmCollection(
          {
            id: booking.id,
            studentName: booking.student.name,
            studentIdNumber: booking.student.idNumber,
            bookTitle: booking.book.title,
            accessionNumber: booking.book.accessionNumber,
          },
          () => navigate('/dashboard/librarian/bookings')
        );
      } catch (error) {
        if (mountedRef.current) setScanError(scanErrorMessage(error));
      } finally {
        if (mountedRef.current) setScanBusy(false);
        scanPendingRef.current = false;
      }
    },
    [confirmCollection, navigate]
  );

  const startCamera = async () => {
    if (!videoRef.current || cameraStarting || scanning) return;
    setCameraError('');
    setScanError('');
    scanPendingRef.current = false;

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Camera scanning requires a secure page. Open this site on localhost or HTTPS.');
      return;
    }

    setCameraStarting(true);
    try {
      const reader = new BrowserQRCodeReader();
      const controls = await reader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (result, _decodeError, callbackControls) => {
          if (!result || scanPendingRef.current || !mountedRef.current) return;
          scanPendingRef.current = true;
          callbackControls.stop();
          controlsRef.current = null;
          setScanning(false);
          void submitScannedValue(result.getText());
        }
      );
      if (scanPendingRef.current || !mountedRef.current) {
        controls.stop();
      } else {
        controlsRef.current = controls;
        setScanning(true);
      }
    } catch (error) {
      const name = error instanceof Error ? error.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError' || name === 'SecurityError') {
        setCameraError(
          'Camera permission was denied. Allow camera access for this site in your browser settings, then try again.'
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraError('No camera was found. Connect a camera or use the manual USN search below.');
      } else {
        setCameraError(
          getWorkspaceErrorMessage(error, 'Unable to start the camera. Use the manual USN search below.')
        );
      }
    } finally {
      if (mountedRef.current) setCameraStarting(false);
    }
  };

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      controlsRef.current?.stop();
      controlsRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (!manualQuery.trim()) {
      setManualBookings([]);
      setManualError('');
      setManualLoading(false);
      return;
    }

    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setManualLoading(true);
      setManualError('');
      try {
        const result = await libraryApi.getLibrarianBookings({
          status: 'BOOKED',
          search: manualQuery.trim(),
          limit: 10,
        });
        if (!cancelled) setManualBookings(result.bookings);
      } catch (error) {
        if (!cancelled) {
          setManualError(getWorkspaceErrorMessage(error, 'Unable to search bookings.'));
        }
      } finally {
        if (!cancelled) setManualLoading(false);
      }
    }, 250);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [manualQuery]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#252532]">Scan booking</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Scan the student's library QR code, then verify the booking before handover.
        </p>
      </div>

      <div className="grid gap-5 xl:grid-cols-2">
        <Card className="space-y-4">
          <div>
            <h2 className="font-bold text-[#252532]">Camera scanner</h2>
            <p className="mt-1 text-xs text-neutral-500">
              Camera access is supported on localhost and HTTPS. Your camera is only used while scanning.
            </p>
          </div>
          <div className="overflow-hidden rounded-2xl bg-neutral-950">
            <video
              ref={videoRef}
              className="aspect-video w-full object-cover"
              muted
              playsInline
              aria-label="QR code camera preview"
            />
          </div>
          <div className="flex flex-wrap gap-2">
            {!scanning ? (
              <Button onClick={() => void startCamera()} loading={cameraStarting}>
                <Camera className="h-4 w-4" />
                Start camera
              </Button>
            ) : (
              <Button variant="secondary" onClick={stopCamera}>
                <CameraOff className="h-4 w-4" />
                Stop camera
              </Button>
            )}
          </div>
          {cameraError && (
            <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-sm text-amber-900">
              {cameraError}
            </p>
          )}
          {scanBusy && (
            <p role="status" className="text-sm text-neutral-600">
              Checking booking...
            </p>
          )}
          {scanError && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {scanError}
            </p>
          )}
        </Card>

        <Card className="space-y-4">
          <div>
            <h2 className="font-bold text-[#252532]">Manual fallback</h2>
            <p className="mt-1 text-xs text-neutral-500">
              Search for the student’s USN and select their booked reservation.
            </p>
          </div>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-[2.4rem] h-4 w-4 text-neutral-400"
              aria-hidden="true"
            />
            <Input
              id="manual-booking-search"
              label="Student USN"
              value={manualQuery}
              onChange={(event) => setManualQuery(event.target.value)}
              placeholder="Enter USN"
              autoComplete="off"
              className="pl-9"
            />
          </div>
          {manualError && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {manualError}
            </p>
          )}
          {manualLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : manualBookings.length > 0 ? (
            <ul className="space-y-2">
              {manualBookings.map((booking) => (
                <li
                  key={booking.id}
                  className="flex flex-col gap-3 rounded-xl border border-[#E8DDF5] p-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[#252532]">
                      {booking.student.name} · {booking.student.idNumber}
                    </p>
                    <p className="mt-1 truncate text-xs text-neutral-600">
                      {booking.bookCopy.book.title} · Accession {booking.bookCopy.accessionNumber}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    onClick={() => confirmCollection(toCollectableBooking(booking))}
                  >
                    Select booking
                  </Button>
                </li>
              ))}
            </ul>
          ) : manualQuery.trim() && !manualLoading ? (
            <p className="rounded-xl bg-[#F8F7FB] px-3 py-4 text-sm text-neutral-500">
              No booked reservations found for this search.
            </p>
          ) : (
            <p className="rounded-xl bg-[#F8F7FB] px-3 py-4 text-sm text-neutral-500">
              Enter a student USN to find their bookings.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
};
