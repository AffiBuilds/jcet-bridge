import React, { useEffect, useState } from 'react';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Skeleton } from '../components/ui/Skeleton';
import { Toast } from '../components/ui/Toast';
import { libraryApi } from '../services/api';
import type { LibrarySettings, LibrarySettingsUpdate } from '../types/api';
import { getWorkspaceErrorMessage } from './LibrarianWorkspaceLayout';

type SettingsForm = Record<keyof LibrarySettingsUpdate, string>;

const SETTING_FIELDS: Array<{
  key: keyof LibrarySettingsUpdate;
  label: string;
  description: string;
  min: number;
  max: number;
}> = [
  {
    key: 'loanDays',
    label: 'Loan days',
    description: 'Number of days a student may keep a collected book.',
    min: 1,
    max: 60,
  },
  {
    key: 'pickupWindowHours',
    label: 'Pickup window (hours)',
    description: 'How long a booked copy is held before the QR booking expires.',
    min: 1,
    max: 168,
  },
  {
    key: 'maxActiveBookingsPerStudent',
    label: 'Maximum active bookings per student',
    description: 'Maximum number of booked or collected reservations per student.',
    min: 1,
    max: 10,
  },
  {
    key: 'reminderDaysBeforeDue',
    label: 'Reminder days before due date',
    description: 'Send a due-date reminder this many days before the loan is due.',
    min: 0,
    max: 14,
  },
  {
    key: 'maxRenewals',
    label: 'Maximum renewals',
    description: 'Maximum number of times a collected loan may be renewed.',
    min: 0,
    max: 5,
  },
];

function settingsToForm(settings: LibrarySettings): SettingsForm {
  return {
    loanDays: String(settings.loanDays),
    pickupWindowHours: String(settings.pickupWindowHours),
    maxActiveBookingsPerStudent: String(settings.maxActiveBookingsPerStudent),
    reminderDaysBeforeDue: String(settings.reminderDaysBeforeDue),
    maxRenewals: String(settings.maxRenewals),
  };
}

function numericValue(value: string): number {
  return value.trim() ? Number(value) : Number.NaN;
}

export const LibrarianSettingsView: React.FC = () => {
  const [form, setForm] = useState<SettingsForm | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    libraryApi
      .getLibrarySettings()
      .then(({ settings }) => {
        if (active) setForm(settingsToForm(settings));
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(getWorkspaceErrorMessage(loadError, 'Unable to load library settings.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const saveSettings = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!form) return;
    setSaving(true);
    setError('');

    const payload: LibrarySettingsUpdate = {
      loanDays: numericValue(form.loanDays),
      pickupWindowHours: numericValue(form.pickupWindowHours),
      maxActiveBookingsPerStudent: numericValue(form.maxActiveBookingsPerStudent),
      reminderDaysBeforeDue: numericValue(form.reminderDaysBeforeDue),
      maxRenewals: numericValue(form.maxRenewals),
    };

    try {
      const { settings } = await libraryApi.updateLibrarySettings(payload);
      setForm(settingsToForm(settings));
      setToast('Library settings saved.');
    } catch (saveError) {
      setError(getWorkspaceErrorMessage(saveError, 'Unable to save library settings.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#252532]">Library settings</h1>
        <p className="mt-1 text-sm text-neutral-500">
          Configure reservation pickup and loan rules for the library.
        </p>
      </div>

      <Card>
        {error && (
          <p role="alert" className="mb-4 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}
        {loading ? (
          <div className="space-y-4">
            {SETTING_FIELDS.map((field) => (
              <Skeleton key={field.key} className="h-16 w-full" />
            ))}
          </div>
        ) : form ? (
          <form onSubmit={(event) => void saveSettings(event)} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              {SETTING_FIELDS.map((field) => (
                <div key={field.key} className="space-y-1">
                  <Input
                    id={`library-setting-${field.key}`}
                    label={field.label}
                    type="number"
                    step="1"
                    value={form[field.key]}
                    onChange={(event) =>
                      setForm((current) =>
                        current ? { ...current, [field.key]: event.target.value } : current
                      )
                    }
                  />
                  <p className="text-[11px] text-neutral-500">
                    {field.description} Allowed: {field.min}-{field.max}.
                  </p>
                </div>
              ))}
            </div>
            <div className="flex justify-end border-t border-[#E8DDF5] pt-4">
              <Button type="submit" loading={saving}>
                Save settings
              </Button>
            </div>
          </form>
        ) : (
          <p className="text-sm text-neutral-600">Settings are unavailable.</p>
        )}
      </Card>
      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  );
};
