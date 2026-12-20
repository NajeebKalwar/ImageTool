import { describe, it, expect } from 'vitest';
import { directory, categories, matches, searchable } from './directory';
import { getAllTools } from './tools';

describe('mobile tool directory', () => {
  it('includes every editor, workflow and tool exactly once', () => {
    const expected = [...getAllTools().map((tool) => tool.id), 'image-workflow'];
    expect(directory.map(([id]) => id).sort()).toEqual(expected.sort());
  });

  it('has tools for each category except local history', () => {
    for (const category of categories.slice(1, -1)) {
      expect(directory.some((row) => row[3].split('|').includes(category))).toBe(true);
    }
  });

  it.each([
    ['shrink', 'image-compressor'],
    [' jpg to PDF ', 'image-to-pdf'],
    ['hide screenshot', 'blur-image'],
    ['passport size', 'passport-photo'],
    ['UAE visa', 'passport-photo'],
    ['bulk AVIF', 'batch-image-processor'],
    ['cut-out', 'background-remover'],
  ])('finds the task %s', (phrase, id) => {
    expect(directory.filter((row) => matches(searchable(row), phrase)).map((row) => row[0])).toContain(id);
  });
});
