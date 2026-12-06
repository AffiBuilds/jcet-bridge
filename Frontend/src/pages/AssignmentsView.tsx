import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { AlertCircle, ExternalLink, FileText, RefreshCw, Upload } from 'lucide-react';
import { ApiError, assignmentsApi, subjectsApi } from '../services/api';
import type { AssignmentItem, AssignmentCreateRequest, Priority, SubjectItem } from '../types/api';
import type { DashboardContextType } from './DashboardLayout';
import { useAuth } from '../context/AuthContext';
import { UploadFileField } from '../components/uploads/UploadFileField';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Select } from '../components/ui/Select';
import { Skeleton } from '../components/ui/Skeleton';
import { StatusPill } from '../components/ui/StatusPill';
import { Toast } from '../components/ui/Toast';

const PRIORITIES: Priority[] = ['HIGH', 'MEDIUM', 'LOW'];

function isPastDue(dueDate: string): boolean {
  const today = new Date();
  const localToday = [
    today.getFullYear(),
    String(today.getMonth() + 1).padStart(2, '0'),
    String(today.getDate()).padStart(2, '0'),
  ].join('-');
  return localToday > dueDate;
}

function displayDate(date: string): string {
  return new Date(`${date}T00:00:00`).toLocaleDateString();
}

export const AssignmentsView: React.FC = () => {
  const { searchQuery } = useOutletContext<DashboardContextType>();
  const { user } = useAuth();
  const isLecturer = user?.role === 'LECTURER';
  const isStudent = user?.role === 'STUDENT';

  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<{ message: string; tone: 'success' | 'error' } | null>(null);
  const [uploadingFor, setUploadingFor] = useState<AssignmentItem | null>(null);
  const [submissionFile, setSubmissionFile] = useState<File | null>(null);

  const [title, setTitle] = useState('');
  const [subjectCode, setSubjectCode] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [priority, setPriority] = useState<Priority>('MEDIUM');
  const [maxScore, setMaxScore] = useState('25');
  const [description, setDescription] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);

  const loadAssignments = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await assignmentsApi.getAssignments();
      setAssignments(result.assignments);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Unable to load assignments.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadAssignments();
  }, [loadAssignments]);

  useEffect(() => {
    if (!isLecturer) return;
    void subjectsApi
      .getSubjects()
      .then(({ subjects: loaded }) => {
        setSubjects(loaded);
        if (loaded.length) setSubjectCode(loaded[0].code);
      })
      .catch((err: unknown) =>
        setError(err instanceof ApiError ? err.message : 'Unable to load subjects.')
      );
  }, [isLecturer]);

  const filtered = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return assignments.filter(
      (assignment) =>
        !query ||
        assignment.title.toLowerCase().includes(query) ||
        assignment.subjectName.toLowerCase().includes(query) ||
        assignment.subjectCode.toLowerCase().includes(query)
    );
  }, [assignments, searchQuery]);

  const submitAssignment = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!uploadingFor || !submissionFile) {
      setToast({ message: 'Choose a file before submitting.', tone: 'error' });
      return;
    }
    if (isPastDue(uploadingFor.dueDate)) {
      setToast({ message: 'The due date has passed. Submissions are closed.', tone: 'error' });
      return;
    }
    setBusy(true);
    try {
      const result = await assignmentsApi.submitAssignment(uploadingFor.id, submissionFile);
      setToast({ message: result.message, tone: 'success' });
      setUploadingFor(null);
      setSubmissionFile(null);
      await loadAssignments();
    } catch (err) {
      setToast({
        message: err instanceof ApiError ? err.message : 'Assignment submission failed.',
        tone: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  const createAssignment = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    const payload: AssignmentCreateRequest = {
      title: title.trim(),
      subjectCode,
      dueDate: new Date(dueDate).toISOString(),
      priority,
      maxScore: Number(maxScore),
      description: description.trim(),
    };
    try {
      const result = await assignmentsApi.createAssignment(payload, attachment || undefined);
      setToast({ message: result.message, tone: 'success' });
      setTitle('');
      setDueDate('');
      setDescription('');
      setAttachment(null);
      await loadAssignments();
    } catch (err) {
      setToast({
        message: err instanceof ApiError ? err.message : 'Assignment creation failed.',
        tone: 'error',
      });
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-16 w-64 rounded-xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
        <Skeleton className="h-40 w-full rounded-2xl" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#252532]">Assignments</h1>
          <p className="mt-1 text-xs sm:text-sm text-neutral-500">
            Track coursework deadlines and submissions.
          </p>
        </div>
        <Button variant="secondary" size="sm" onClick={() => void loadAssignments()}>
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh
        </Button>
      </div>

      {isLecturer && (
        <Card>
          <h2 className="mb-4 flex items-center gap-2 text-base font-bold text-[#252532]">
            <FileText className="h-4 w-4 text-[#7C51B0]" />
            Create assignment
          </h2>
          <form onSubmit={createAssignment} className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Input label="Title" value={title} onChange={(event) => setTitle(event.target.value)} minLength={2} required />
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
            <Input
              label="Due date"
              type="datetime-local"
              value={dueDate}
              onChange={(event) => setDueDate(event.target.value)}
              required
            />
            <Select
              label="Priority"
              value={priority}
              onChange={(event) => setPriority(event.target.value as Priority)}
              options={PRIORITIES.map((item) => ({
                value: item,
                label: `${item[0]}${item.slice(1).toLowerCase()}`,
              }))}
            />
            <Input
              label="Maximum score"
              type="number"
              min={1}
              max={200}
              value={maxScore}
              onChange={(event) => setMaxScore(event.target.value)}
              required
            />
            <label className="space-y-1">
              <span className="block text-xs font-semibold text-neutral-700">Description</span>
              <textarea
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                minLength={2}
                required
                rows={3}
                className="w-full rounded-xl border border-[#E8DDF5] bg-white px-3 py-2 text-sm text-[#252532] focus:border-[#7C51B0] focus:outline-none"
              />
            </label>
            <div className="space-y-2">
              <p className="text-xs font-semibold text-neutral-700">Attachment (optional)</p>
              <UploadFileField file={attachment} onChange={setAttachment} disabled={busy} />
            </div>
            <div className="md:col-span-2">
              <Button type="submit" loading={busy} disabled={!subjects.length || !dueDate}>
                Create assignment
              </Button>
            </div>
          </form>
        </Card>
      )}

      {error ? (
        <EmptyState
          icon={<AlertCircle className="h-5 w-5" />}
          title="Could not load assignments"
          description={error}
          action={<Button size="sm" onClick={() => void loadAssignments()}>Try again</Button>}
        />
      ) : filtered.length ? (
        <div className="space-y-4">
          {filtered.map((assignment) => {
            const pastDue = isPastDue(assignment.dueDate);
            return (
              <Card key={assignment.id} className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
                <div className="space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill
                      tone={assignment.priority === 'HIGH' ? 'danger' : assignment.priority === 'MEDIUM' ? 'warning' : 'success'}
                      label={`${assignment.priority} priority`}
                    />
                    {isStudent && (
                      <StatusPill
                        tone={assignment.status === 'GRADED' ? 'success' : assignment.status === 'SUBMITTED' ? 'info' : 'neutral'}
                        label={assignment.status}
                      />
                    )}
                  </div>
                  <h2 className="text-base font-bold text-[#252532]">{assignment.title}</h2>
                  <p className="text-xs text-neutral-600">
                    {assignment.subjectName} ({assignment.subjectCode}) · {assignment.professor}
                  </p>
                  <p className="max-w-3xl whitespace-pre-line text-xs leading-relaxed text-neutral-600">
                    {assignment.description}
                  </p>
                  <div className="flex flex-wrap items-center gap-3 text-xs text-neutral-500">
                    <span>Due {displayDate(assignment.dueDate)}</span>
                    <span>Maximum score: {assignment.maxScore}</span>
                    {assignment.attachedFile && (
                      <a
                        href={assignment.attachedFile}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-[#7C51B0] hover:underline"
                      >
                        Attachment <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                  {assignment.submittedFile && (
                    <a
                      href={assignment.submittedFile}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#7C51B0] hover:underline"
                    >
                      View submitted file <ExternalLink className="h-3 w-3" />
                    </a>
                  )}
                  {assignment.score !== null && (
                    <p className="text-xs font-semibold text-neutral-700">
                      Score: {assignment.score} / {assignment.maxScore}
                    </p>
                  )}
                </div>
                {isStudent && (
                  <div className="flex shrink-0 flex-col items-start gap-2 md:items-end">
                    {pastDue ? (
                      <>
                        <Button variant="secondary" size="sm" disabled>
                          Submissions closed
                        </Button>
                        <p className="text-xs font-semibold text-neutral-500">
                          Due date passed — submissions are closed.
                        </p>
                      </>
                    ) : (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          setUploadingFor(assignment);
                          setSubmissionFile(null);
                        }}
                      >
                        <Upload className="h-3.5 w-3.5" />
                        {assignment.submittedFile ? 'Resubmit file' : 'Submit file'}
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
          icon={<FileText className="h-5 w-5" />}
          title="No assignments found"
          description="Assignments will appear here when they are published."
        />
      )}

      {uploadingFor && (
        <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/40 p-4">
          <Card className="w-full max-w-lg space-y-4">
            <div>
              <h2 className="font-bold text-[#252532]">Submit {uploadingFor.title}</h2>
              <p className="mt-1 text-xs text-neutral-500">
                Due {displayDate(uploadingFor.dueDate)} · You can replace your file until the due date.
              </p>
            </div>
            <form onSubmit={submitAssignment} className="space-y-4">
              <UploadFileField file={submissionFile} onChange={setSubmissionFile} disabled={busy} />
              <div className="flex justify-end gap-2">
                <Button
                  variant="secondary"
                  onClick={() => {
                    setUploadingFor(null);
                    setSubmissionFile(null);
                  }}
                  disabled={busy}
                >
                  Cancel
                </Button>
                <Button type="submit" loading={busy} disabled={!submissionFile}>
                  Upload &amp; submit
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}
      <Toast
        message={toast?.message || null}
        tone={toast?.tone}
        onClose={() => setToast(null)}
      />
    </div>
  );
};
