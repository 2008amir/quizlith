import { useEffect, useState } from 'react';
import { Button } from './ui/button';
import { typingDelay, DEFAULT_TYPING_SPEED, TYPING_SPEEDS } from '@/lib/typing-speed';

// Match the extension's middle pace, accelerated by the owner's requested 1.3×.
export const ESSAY_CHARACTER_DELAY = typingDelay();
export function EssayAnswer({ answer, enabled, speed = DEFAULT_TYPING_SPEED }: { answer: string; enabled: boolean; speed?: number }) {
  const [length, setLength] = useState(0);
  const [paused, setPaused] = useState(false);
  const [instant, setInstant] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const characters = Array.from(answer);
  useEffect(() => {
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReducedMotion(media.matches);
    update();
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const animate = enabled && !instant && !reducedMotion;
  const complete = !animate || length >= characters.length;
  useEffect(() => {
    if (!animate || paused || complete) return;
    const timer = setTimeout(() => setLength(value => value + 1), typingDelay(speed));
    return () => clearTimeout(timer);
  }, [animate, paused, complete, length, speed]);
  return <>
    <p data-testid="essay-answer" className="mt-3 whitespace-pre-wrap text-base font-medium">{animate ? characters.slice(0, length).join('') : answer}</p>
    {!complete && <div className="mt-4 flex flex-wrap items-center gap-2">
      <span role="status" className="mr-auto text-xs text-muted-foreground">{paused ? 'Typing paused' : `Human-like typing · ${TYPING_SPEEDS.find(s => s.value === speed)?.label ?? '2 Beginner'} · ${speed}×`}</span>
      <Button type="button" variant="outline" size="sm" onClick={() => setPaused(value => !value)}>{paused ? 'Resume typing' : 'Pause typing'}</Button>
      <Button type="button" variant="ghost" size="sm" onClick={() => setInstant(true)}>Show full answer</Button>
    </div>}
  </>;
}