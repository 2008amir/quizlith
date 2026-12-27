// Keep the former pace as 2 Beginner; each next speed increases by 0.5.
globalThis.CBSEssayTyping = (() => {
  const SPEEDS = [1, 1.5, 2, 2.5, 3];
  const LEVEL_DELAYS = SPEEDS.map(speed => (200 / 1.3) * 1.5 / speed);
  async function type(text, write, { speed = 1.5, cancelled = () => false, pause = milliseconds => new Promise(resolve => setTimeout(resolve, milliseconds)) } = {}) {
    const delay = LEVEL_DELAYS[SPEEDS.includes(speed) ? SPEEDS.indexOf(speed) : 1];
    let current = '';
    for (const character of text) {
      if (cancelled()) return false;
      current += character;
      write(current);
      await pause(delay);
    }
    return !cancelled();
  }
  return { type, LEVEL_DELAYS };
})();
