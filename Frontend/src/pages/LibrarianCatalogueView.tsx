import React, { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Search } from 'lucide-react';
import { Modal } from '../components/Modal';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { EmptyState } from '../components/ui/EmptyState';
import { Input } from '../components/ui/Input';
import { Skeleton } from '../components/ui/Skeleton';
import { Toast } from '../components/ui/Toast';
import { libraryApi } from '../services/api';
import type { CreateLibraryBookRequest, LibraryBook, LibraryPagination } from '../types/api';
import { getWorkspaceErrorMessage } from './LibrarianWorkspaceLayout';

const PAGE_SIZE = 20;

interface BookDraft {
  isbn: string;
  title: string;
  author: string;
  publisher: string;
  edition: string;
  category: string;
  description: string;
  coverUrl: string;
  shelfLocation: string;
  copies: string;
}

const EMPTY_DRAFT: BookDraft = {
  isbn: '',
  title: '',
  author: '',
  publisher: '',
  edition: '',
  category: '',
  description: '',
  coverUrl: '',
  shelfLocation: '',
  copies: '',
};

function toBookDraft(book: LibraryBook): BookDraft {
  return {
    ...EMPTY_DRAFT,
    isbn: book.isbn,
    title: book.title,
    author: book.author,
    publisher: book.publisher ?? '',
    edition: book.edition ?? '',
    category: book.category,
    description: book.description ?? '',
    coverUrl: book.coverUrl ?? '',
    shelfLocation: book.shelfLocation ?? '',
  };
}

function optionalValue(value: string): string | undefined {
  return value.trim() || undefined;
}

function accessionNumbers(value: string): string[] {
  return value
    .split(/\r?\n/)
    .map((number) => number.trim())
    .filter(Boolean);
}

function duplicateAccessionNumber(values: string[]): boolean {
  return new Set(values).size !== values.length;
}

export const LibrarianCatalogueView: React.FC = () => {
  const [books, setBooks] = useState<LibraryBook[]>([]);
  const [pagination, setPagination] = useState<LibraryPagination>({
    page: 1,
    limit: PAGE_SIZE,
    total: 0,
    totalPages: 0,
  });
  const [searchInput, setSearchInput] = useState('');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [toast, setToast] = useState<string | null>(null);
  const [bookModalOpen, setBookModalOpen] = useState(false);
  const [editingBook, setEditingBook] = useState<LibraryBook | null>(null);
  const [draft, setDraft] = useState<BookDraft>(EMPTY_DRAFT);
  const [savingBook, setSavingBook] = useState(false);
  const [bookFormError, setBookFormError] = useState('');
  const [copiesBook, setCopiesBook] = useState<LibraryBook | null>(null);
  const [copiesDraft, setCopiesDraft] = useState('');
  const [savingCopies, setSavingCopies] = useState(false);
  const [copiesError, setCopiesError] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadBooks = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const result = await libraryApi.getBooks({ search, page, limit: PAGE_SIZE });
      setBooks(result.books);
      setPagination(result.pagination);
    } catch (loadError) {
      setError(getWorkspaceErrorMessage(loadError, 'Unable to load the catalogue.'));
    } finally {
      setLoading(false);
    }
  }, [page, search]);

  useEffect(() => {
    void loadBooks();
  }, [loadBooks]);

  const openNewBook = () => {
    setEditingBook(null);
    setDraft(EMPTY_DRAFT);
    setBookFormError('');
    setBookModalOpen(true);
  };

  const openEditBook = (book: LibraryBook) => {
    setEditingBook(book);
    setDraft(toBookDraft(book));
    setBookFormError('');
    setBookModalOpen(true);
  };

  const saveBook = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSavingBook(true);
    setBookFormError('');

    const copies = accessionNumbers(draft.copies);
    if (duplicateAccessionNumber(copies)) {
      setBookFormError('Accession numbers must be unique.');
      setSavingBook(false);
      return;
    }

    const payload: CreateLibraryBookRequest = {
      isbn: draft.isbn.trim(),
      title: draft.title.trim(),
      author: draft.author.trim(),
      category: draft.category.trim(),
      publisher: optionalValue(draft.publisher),
      edition: optionalValue(draft.edition),
      description: optionalValue(draft.description),
      coverUrl: optionalValue(draft.coverUrl),
      shelfLocation: optionalValue(draft.shelfLocation),
      ...(!editingBook && copies.length > 0 ? { copies } : {}),
    };

    try {
      if (editingBook) {
        await libraryApi.updateLibraryBook(editingBook.id, payload);
        setToast('Book details updated.');
      } else {
        await libraryApi.createLibraryBook(payload);
        setToast('Book added to the catalogue.');
      }
      setBookModalOpen(false);
      await loadBooks();
    } catch (saveError) {
      setBookFormError(
        getWorkspaceErrorMessage(saveError, 'Unable to save this book. Check the ISBN and details.')
      );
    } finally {
      setSavingBook(false);
    }
  };

  const addCopies = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!copiesBook) return;
    setSavingCopies(true);
    setCopiesError('');

    const copies = accessionNumbers(copiesDraft);
    if (copies.length === 0) {
      setCopiesError('Enter at least one accession number.');
      setSavingCopies(false);
      return;
    }
    if (duplicateAccessionNumber(copies)) {
      setCopiesError('Accession numbers must be unique.');
      setSavingCopies(false);
      return;
    }

    try {
      await libraryApi.addBookCopies(copiesBook.id, copies);
      setCopiesBook(null);
      setCopiesDraft('');
      setToast(`${copies.length} ${copies.length === 1 ? 'copy' : 'copies'} added.`);
      await loadBooks();
    } catch (saveError) {
      setCopiesError(
        getWorkspaceErrorMessage(
          saveError,
          'Unable to add copies. Check for accession numbers already in use.'
        )
      );
    } finally {
      setSavingCopies(false);
    }
  };

  const updateDraft = (key: keyof BookDraft, value: string) => {
    setDraft((current) => ({ ...current, [key]: value }));
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#252532]">Catalogue</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Manage books, accession numbers, and copy availability.
          </p>
        </div>
        <Button onClick={openNewBook}>
          <Plus className="h-4 w-4" />
          Add book
        </Button>
      </div>

      <Card className="space-y-4">
        <div className="relative max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400"
            aria-hidden="true"
          />
          <Input
            id="catalogue-search"
            aria-label="Search catalogue"
            placeholder="Search title, author, or ISBN"
            value={searchInput}
            onChange={(event) => setSearchInput(event.target.value)}
            className="pl-9"
          />
        </div>

        {error && (
          <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
            {error}
          </p>
        )}

        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-16 w-full" />
          </div>
        ) : books.length === 0 ? (
          <EmptyState
            title="No books found"
            description={search ? 'Try another title, author, or ISBN.' : 'Add a book to get started.'}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead>
                <tr className="border-b border-[#E8DDF5] text-xs text-neutral-500">
                  <th className="px-3 py-3 font-semibold">Book</th>
                  <th className="px-3 py-3 font-semibold">ISBN</th>
                  <th className="px-3 py-3 font-semibold">Shelf</th>
                  <th className="px-3 py-3 font-semibold">Copies</th>
                  <th className="px-3 py-3 text-right font-semibold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8DDF5]/70">
                {books.map((book) => (
                  <tr key={book.id}>
                    <td className="px-3 py-4">
                      <p className="font-semibold text-[#252532]">{book.title}</p>
                      <p className="mt-1 text-xs text-neutral-500">{book.author} · {book.category}</p>
                    </td>
                    <td className="px-3 py-4 font-mono text-xs text-neutral-600">{book.isbn}</td>
                    <td className="px-3 py-4 text-xs text-neutral-600">{book.shelfLocation || '—'}</td>
                    <td className="px-3 py-4 text-xs">
                      <span className="font-semibold text-[#252532]">
                        {book.availableCopies} available
                      </span>
                      <span className="text-neutral-500"> / {book.totalCopies} total</span>
                    </td>
                    <td className="px-3 py-4">
                      <div className="flex justify-end gap-2">
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => openEditBook(book)}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          onClick={() => {
                            setCopiesBook(book);
                            setCopiesDraft('');
                            setCopiesError('');
                          }}
                        >
                          <Plus className="h-3.5 w-3.5" />
                          Add copies
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        <div className="flex items-center justify-between border-t border-[#E8DDF5] pt-3 text-xs text-neutral-500">
          <span>
            {pagination.total} book{pagination.total === 1 ? '' : 's'}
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

      <Modal
        isOpen={bookModalOpen}
        onClose={() => {
          if (!savingBook) setBookModalOpen(false);
        }}
        title={editingBook ? 'Edit book' : 'Add book'}
        subtitle="Book details are validated by the library service."
        maxWidth="max-w-3xl"
      >
        <form onSubmit={(event) => void saveBook(event)} className="space-y-4">
          {bookFormError && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {bookFormError}
            </p>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <Input id="book-isbn" label="ISBN" value={draft.isbn} required maxLength={32}
              onChange={(event) => updateDraft('isbn', event.target.value)} />
            <Input id="book-title" label="Title" value={draft.title} required maxLength={300}
              onChange={(event) => updateDraft('title', event.target.value)} />
            <Input id="book-author" label="Author" value={draft.author} required maxLength={200}
              onChange={(event) => updateDraft('author', event.target.value)} />
            <Input id="book-category" label="Category" value={draft.category} required maxLength={80}
              onChange={(event) => updateDraft('category', event.target.value)} />
            <Input id="book-publisher" label="Publisher" value={draft.publisher} maxLength={200}
              onChange={(event) => updateDraft('publisher', event.target.value)} />
            <Input id="book-edition" label="Edition" value={draft.edition} maxLength={100}
              onChange={(event) => updateDraft('edition', event.target.value)} />
            <Input id="book-shelf" label="Shelf location" value={draft.shelfLocation} maxLength={100}
              onChange={(event) => updateDraft('shelfLocation', event.target.value)} />
            <Input id="book-cover" label="Cover URL" type="url" value={draft.coverUrl} maxLength={2000}
              onChange={(event) => updateDraft('coverUrl', event.target.value)} />
          </div>
          <div className="space-y-1">
            <label htmlFor="book-description" className="block text-xs font-semibold text-neutral-700">
              Description
            </label>
            <textarea
              id="book-description"
              value={draft.description}
              onChange={(event) => updateDraft('description', event.target.value)}
              maxLength={5000}
              rows={3}
              className="w-full rounded-xl border border-[#E8DDF5] bg-white px-3 py-2 text-sm text-[#252532] focus:border-[#7C51B0] focus:outline-none"
            />
          </div>
          {!editingBook && (
            <div className="space-y-1">
              <label htmlFor="book-copies" className="block text-xs font-semibold text-neutral-700">
                Accession numbers (one per line)
              </label>
              <textarea
                id="book-copies"
                value={draft.copies}
                onChange={(event) => updateDraft('copies', event.target.value)}
                rows={3}
                className="w-full rounded-xl border border-[#E8DDF5] bg-white px-3 py-2 font-mono text-sm text-[#252532] focus:border-[#7C51B0] focus:outline-none"
                placeholder="JCET-LIB-0001"
              />
            </div>
          )}
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setBookModalOpen(false)} disabled={savingBook}>
              Cancel
            </Button>
            <Button type="submit" loading={savingBook}>
              {editingBook ? 'Save changes' : 'Add book'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        isOpen={copiesBook !== null}
        onClose={() => {
          if (!savingCopies) setCopiesBook(null);
        }}
        title="Add copies"
        subtitle={copiesBook?.title}
        maxWidth="max-w-lg"
      >
        <form onSubmit={(event) => void addCopies(event)} className="space-y-4">
          {copiesError && (
            <p role="alert" className="rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
              {copiesError}
            </p>
          )}
          <div className="space-y-1">
            <label htmlFor="new-accession-numbers" className="block text-xs font-semibold text-neutral-700">
              Accession numbers (one per line)
            </label>
            <textarea
              id="new-accession-numbers"
              value={copiesDraft}
              onChange={(event) => setCopiesDraft(event.target.value)}
              rows={5}
              required
              className="w-full rounded-xl border border-[#E8DDF5] bg-white px-3 py-2 font-mono text-sm text-[#252532] focus:border-[#7C51B0] focus:outline-none"
              placeholder={'JCET-LIB-0101\nJCET-LIB-0102'}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setCopiesBook(null)} disabled={savingCopies}>
              Cancel
            </Button>
            <Button type="submit" loading={savingCopies}>Add copies</Button>
          </div>
        </form>
      </Modal>

      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  );
};
