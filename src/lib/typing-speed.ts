export const TYPING_SPEEDS = [
  { value: 1, label: 'Beginner' },
  { value: 1.5, label: '2 Beginner' },
  { value: 2, label: 'Moderate' },
  { value: 2.5, label: 'Pro' },
  { value: 3, label: 'Legend' },
] as const;
export const DEFAULT_TYPING_SPEED = 1.5;
// The old 1.3× accelerated pace is now called 2 Beginner (1.5×).
export function typingDelay(speed = DEFAULT_TYPING_SPEED): number {
  const valid = TYPING_SPEEDS.some(s => s.value === speed) ? speed : DEFAULT_TYPING_SPEED;
  return (200 / 1.3) * DEFAULT_TYPING_SPEED / valid;
}
