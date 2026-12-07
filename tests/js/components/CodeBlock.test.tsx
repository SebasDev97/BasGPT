// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { COPY_FEEDBACK_MS } from '../../../resources/js/components/CodeBlock';
import Reply from '../../../resources/js/components/Reply';
import { emptyReply } from '../../../resources/js/lib/conversation';

const CODE_REPLY = 'Run this:\n\n```sh\necho "hi" && ls\n```\n';

function renderReply(content: string) {
    render(<Reply reply={{ ...emptyReply(), content }} live={false} modelShort="test" />);
}

afterEach(() => {
    vi.useRealTimers();
});

describe('CodeBlock', () => {
    it('copies the plain code without highlighting markup or the trailing newline', async () => {
        const user = userEvent.setup();
        renderReply(CODE_REPLY);

        await user.click(screen.getByRole('button', { name: 'Copy code' }));

        expect(await navigator.clipboard.readText()).toBe('echo "hi" && ls');
        expect(screen.getByRole('button', { name: 'Copy code' })).toHaveTextContent(/^\[copied\]$/);
    });

    it('resets the button after a moment', async () => {
        vi.useFakeTimers({ shouldAdvanceTime: true });
        const user = userEvent.setup({ advanceTimers: (ms) => vi.advanceTimersByTime(ms) });
        renderReply(CODE_REPLY);

        await user.click(screen.getByRole('button', { name: 'Copy code' }));
        expect(await screen.findByText('[copied]')).toBeInTheDocument();

        await act(() => vi.advanceTimersByTimeAsync(COPY_FEEDBACK_MS));

        expect(screen.getByRole('button', { name: 'Copy code' })).toHaveTextContent(/^\[copy\]$/);
    });

    it('says so when copying fails', async () => {
        const user = userEvent.setup();
        vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
        renderReply(CODE_REPLY);

        await user.click(screen.getByRole('button', { name: 'Copy code' }));

        expect(screen.getByRole('button', { name: 'Copy code' })).toHaveTextContent(/^\[copy failed\]$/);
    });

    it('adds a copy button to every code block and none to inline code', () => {
        renderReply('Use `ls`:\n\n```\nls\n```\n\nor:\n\n```\nls -la\n```\n');

        expect(screen.getAllByRole('button', { name: 'Copy code' })).toHaveLength(2);
    });
});
