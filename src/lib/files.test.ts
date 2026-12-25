import { expect, it } from 'vitest';
import { documentProblem, fileSize, MAX_DOCUMENT_BYTES } from './files';

const file = (name: string, size = 10) => ({ name, size }) as File;

it('takes documents, whatever the case of the ending', () => {
  expect(documentProblem(file('Plan.PDF'))).toBe('');
  expect(documentProblem(file('a.b.docx'))).toBe('');
});

it('says what is wrong with other files', () => {
  expect(documentProblem(file('virus.exe'))).toContain('cannot be sent');
  expect(documentProblem(file('page.html'))).toContain('cannot be sent');
  // No ending at all, though the whole name looks like one.
  expect(documentProblem(file('pdf'))).toContain('cannot be sent');
  expect(documentProblem(file('a.pdf', 0))).toContain('empty');
  expect(documentProblem(file('a.pdf', MAX_DOCUMENT_BYTES))).toBe('');
  expect(documentProblem(file('a.pdf', MAX_DOCUMENT_BYTES + 1))).toContain(
    '10 MB',
  );
});

it('writes sizes in words people know', () => {
  expect(fileSize(1)).toBe('1 byte');
  expect(fileSize(900)).toBe('900 bytes');
  expect(fileSize(340 * 1024)).toBe('340 KB');
  expect(fileSize(1024 * 1024 - 100)).toBe('1 MB');
  expect(fileSize(1.25 * 1024 * 1024)).toBe('1.3 MB');
});
