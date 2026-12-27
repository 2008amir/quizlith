import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { EssayAnswer, ESSAY_CHARACTER_DELAY } from '@/components/essay-answer';
import { typingDelay, TYPING_SPEEDS } from '@/lib/typing-speed';

afterEach(() => { cleanup(); vi.useRealTimers(); });
describe('website human-like essay typing', () => {
  it.each([1,1.5,2,2.5,3])('uses the confirmed %s× pace', speed => {
    expect(typingDelay(speed)).toBe((200 / 1.3) * 1.5 / speed);
  });
  it('offers the five ordered levels with the former pace at 2 Beginner', () => {
    expect(TYPING_SPEEDS.map(s => [s.label, s.value])).toEqual([['Beginner',1],['2 Beginner',1.5],['Moderate',2],['Pro',2.5],['Legend',3]]);
    expect(typingDelay()).toBe(200 / 1.3);
  });
  it('changes the visible typing pace without resetting the answer', () => {
    vi.useFakeTimers();
    const {rerender} = render(<EssayAnswer answer="ABC" enabled speed={3}/>);
    act(() => {vi.advanceTimersByTime(77);});
    expect(screen.getByTestId('essay-answer')).toHaveTextContent(/^A$/);
    rerender(<EssayAnswer answer="ABC" enabled speed={1}/>);
    act(() => {vi.advanceTimersByTime(231);});
    expect(screen.getByTestId('essay-answer')).toHaveTextContent(/^AB$/);
  });
  it('reveals characters at 1.3 times the previous speed', () => {
    vi.useFakeTimers();
    render(<EssayAnswer answer="ABC" enabled />);
    expect(ESSAY_CHARACTER_DELAY).toBe(200 / 1.3);
    expect(screen.getByTestId('essay-answer')).toBeEmptyDOMElement();
    act(() => { vi.advanceTimersByTime(154); });
    expect(screen.getByTestId('essay-answer')).toHaveTextContent(/^A$/);
    act(() => { vi.advanceTimersByTime(154); });
    expect(screen.getByTestId('essay-answer')).toHaveTextContent(/^AB$/);
  });
  it('shows the full answer instantly when the saved preference is off', () => {
    render(<EssayAnswer answer="The full essay." enabled={false} />);
    expect(screen.getByTestId('essay-answer')).toHaveTextContent('The full essay.');
    expect(screen.queryByRole('button', { name: 'Pause typing' })).not.toBeInTheDocument();
  });
  it('pauses and resumes without skipping characters and allows instant completion', () => {
    vi.useFakeTimers();
    render(<EssayAnswer answer="ABCDE" enabled />);
    act(() => { vi.advanceTimersByTime(154); });
    fireEvent.click(screen.getByRole('button', { name: 'Pause typing' }));
    act(() => { vi.advanceTimersByTime(1000); });
    expect(screen.getByTestId('essay-answer')).toHaveTextContent(/^A$/);
    fireEvent.click(screen.getByRole('button', { name: 'Resume typing' }));
    act(() => { vi.advanceTimersByTime(154); });
    expect(screen.getByTestId('essay-answer')).toHaveTextContent(/^AB$/);
    fireEvent.click(screen.getByRole('button', { name: 'Show full answer' }));
    expect(screen.getByTestId('essay-answer')).toHaveTextContent(/^ABCDE$/);
  });
});