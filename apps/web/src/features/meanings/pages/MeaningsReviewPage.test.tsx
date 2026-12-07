/** Duyệt nghĩa with a mocked API; the draft is 会議 from content/_examples/vocab-overrides.yaml. */
import type { MeaningDraftsResponse } from '@nihongo/shared';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { apiFetch } from '@/lib/api-client';
import { MeaningsReviewPage } from './MeaningsReviewPage';

vi.mock('@/lib/api-client', async (orig) => ({
  ...(await orig<typeof import('@/lib/api-client')>()),
  apiFetch: vi.fn(),
}));

const DRAFTS: MeaningDraftsResponse = {
  drafts: [
    {
      form: '会議',
      reading: 'かいぎ',
      meaningsVi: ['cuộc họp', 'họp'],
      meaningsEn: ['en:会議'],
      jlptLevel: 'N5',
      itemId: 'v:9000003',
    },
  ],
  counts: [{ level: 'N5', count: 1 }],
  reviewed: 2,
};

describe('MeaningsReviewPage', () => {
  it('shows the draft in the box; Enter accepts the edited meanings split on ;', async () => {
    vi.mocked(apiFetch).mockImplementation(async (p: string) =>
      p.startsWith('/api/meanings/drafts') ? DRAFTS : { file: 'n5.yaml' },
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <MeaningsReviewPage />
      </QueryClientProvider>,
    );
    const box = await screen.findByRole('textbox', { name: /Nghĩa tiếng Việt/ });
    expect(box).toHaveValue('cuộc họp; họp');
    expect(screen.getByText('en:会議')).toBeInTheDocument();
    expect(screen.getByText('Còn 1 nháp · đã duyệt 2')).toBeInTheDocument();

    fireEvent.change(box, { target: { value: 'cuộc họp; buổi họp ;' } });
    fireEvent.keyDown(box, { key: 'Enter' });
    await waitFor(() =>
      expect(apiFetch).toHaveBeenCalledWith('/api/meanings/review', {
        method: 'POST',
        body: JSON.stringify({
          form: '会議',
          reading: 'かいぎ',
          meaningsVi: ['cuộc họp', 'buổi họp'],
        }),
      }),
    );
    expect(await screen.findByText(/Đã ghi 1 nghĩa/)).toBeInTheDocument();
  });
});
