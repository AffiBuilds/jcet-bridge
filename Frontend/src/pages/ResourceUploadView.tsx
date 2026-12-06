import React, { useEffect, useState } from 'react';
import { AlertCircle, Upload } from 'lucide-react';
import { ApiError, resourcesApi, subjectsApi } from '../services/api';
import type { ResourceType, SubjectItem } from '../types/api';
import { UploadFileField } from '../components/uploads/UploadFileField';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Toast } from '../components/ui/Toast';

const TYPES: { value: ResourceType; label: string }[] = [
  { value: 'LECTURE_NOTES', label: 'Lecture notes' },
  { value: 'QUESTION_BANK', label: 'Question bank' },
  { value: 'LAB_MANUAL', label: 'Lab manual' },
  { value: 'SYLLABUS', label: 'Syllabus' },
  { value: 'MODEL_SOLUTION', label: 'Model solution' },
];

export const ResourceUploadView: React.FC = () => {
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [subjectCode, setSubjectCode] = useState('');
  const [type, setType] = useState<ResourceType>('LECTURE_NOTES');
  const [moduleNumber, setModuleNumber] = useState('');
  const [academicYear, setAcademicYear] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [loadingSubjects, setLoadingSubjects] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);

  useEffect(() => {
    void subjectsApi
      .getSubjects()
      .then(({ subjects: loaded }) => {
        setSubjects(loaded);
        if (loaded.length) setSubjectCode(loaded[0].code);
      })
      .catch((err: unknown) =>
        setError(err instanceof ApiError ? err.message : 'Unable to load subjects.')
      )
      .finally(() => setLoadingSubjects(false));
  }, []);

  const handleUpload = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!file) {
      setToast({ message: 'Select a file before uploading.', tone: 'error' });
      return;
    }
    const filenameTitle = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
    setBusy(true);
    setError('');
    try {
      const response = await resourcesApi.createResource(
        {
          title: filenameTitle,
          subjectCode,
          type,
          moduleNumber: moduleNumber ? Number(moduleNumber) : undefined,
          academicYear: academicYear.trim() || undefined,
        },
        file
      );
      setToast({ message: response.message, tone: 'success' });
      setFile(null);
      setModuleNumber('');
      setAcademicYear('');
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Resource upload failed.';
      setError(message);
      setToast({ message, tone: 'error' });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#252532]">Upload resource</h1>
        <p className="mt-1 text-xs sm:text-sm text-neutral-500">
          Share course material with JCET students. Lecturer resources publish immediately.
        </p>
      </div>
      <Card>
        {error && (
          <div role="alert" className="mb-4 flex items-center gap-2 rounded-xl bg-rose-50 p-3 text-xs text-rose-700">
            <AlertCircle className="h-4 w-4" />
            {error}
          </div>
        )}
        <form onSubmit={handleUpload} className="space-y-4">
          <Input
            label="Title (taken from the filename)"
            value={file ? file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ') : ''}
            readOnly
            placeholder="Choose a file to set the title"
          />
          <Select
            label="Subject"
            value={subjectCode}
            onChange={(event) => setSubjectCode(event.target.value)}
            options={subjects.map((subject) => ({
              value: subject.code,
              label: `${subject.code} · ${subject.name}`,
            }))}
            required
          />
          <Select
            label="Resource type"
            value={type}
            onChange={(event) => setType(event.target.value as ResourceType)}
            options={TYPES}
          />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Module number (optional)"
              type="number"
              min={1}
              max={5}
              value={moduleNumber}
              onChange={(event) => setModuleNumber(event.target.value)}
              placeholder="1 to 5"
            />
            <Input
              label="Academic year (optional)"
              value={academicYear}
              onChange={(event) => setAcademicYear(event.target.value)}
              placeholder="2026-27"
            />
          </div>
          <UploadFileField file={file} onChange={setFile} disabled={busy} />
          <Button type="submit" loading={busy} disabled={loadingSubjects || !subjects.length || !file}>
            <Upload className="h-3.5 w-3.5" />
            Upload resource
          </Button>
        </form>
      </Card>
      <Toast
        message={toast?.message || null}
        tone={toast?.tone}
        onClose={() => setToast(null)}
      />
    </div>
  );
};
