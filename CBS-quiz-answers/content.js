
// CBS-quiz-answers — Smart question detector

function cleanText(text) {
  return (text || "").replace(/\s+/g, " ").trim();
}

const CBS_SKIP_TAGS = new Set([
  "SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "SELECT", "OPTION", "TEXTAREA"
]);

// Elements that usually hold one whole answer choice.
const CBS_OPTION_BOX =
  'label, button, li, td, th, [role="radio"], [role="option"], [role="checkbox"], [role="button"]';

// The choices found by the last detection, with where each one sits on the page.
let cbsLastDetection = null;
// Advance only after a successful answer; failed requests retry the same question.
const cbsAnsweredQuestions = new Set();
// The correct answer saved for each answered question, to put it back if it is changed.
const cbsSavedAnswers = new Map();
let cbsQuestionPage = location.href;
function cbsQuestionKey(number, text) { return `${number}:${cleanText(text)}`; }

// Reads the visible page as text, one line per block or answer choice, and
// remembers which piece of the page each part of the text came from.
function cbsReadPage() {
  const chunks = [];
  let text = "";

  if (!document.body) return { text, chunks };

  const blocks = new Map();

  function blockOf(element) {
    if (!element || element === document.body) return document.body;
    if (blocks.has(element)) return blocks.get(element);

    const display = getComputedStyle(element).display;
    const block = display === "inline" || display === "contents"
      ? blockOf(element.parentElement)
      : element;

    blocks.set(element, block);
    return block;
  }

  const walker = document.createTreeWalker(
    document.body,
    NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
    {
      acceptNode(node) {
        if (node.nodeType !== Node.ELEMENT_NODE) return NodeFilter.FILTER_ACCEPT;

        if (CBS_SKIP_TAGS.has(node.tagName) || node.isContentEditable || node.id === "cbs-floating-panel" || node.id === 'quizlith-answer-pointer' || node.getAttribute('role') === 'status' || node.hasAttribute('aria-live')) {
          return NodeFilter.FILTER_REJECT;
        }

        const style = getComputedStyle(node);
        return style.display === "none" || style.visibility === "hidden"
          ? NodeFilter.FILTER_REJECT
          : NodeFilter.FILTER_ACCEPT;
      }
    }
  );

  let lastBlock = null;
  let lastBox = null;
  let pendingBreak = false;

  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (node.nodeType === Node.ELEMENT_NODE) {
      if (node.tagName === "BR" || node.tagName === "HR") pendingBreak = true;
      continue;
    }

    const value = node.nodeValue.replace(/\s+/g, " ");
    if (!value) continue;

    const parent = node.parentElement;
    const block = blockOf(parent);
    const box = parent ? parent.closest(CBS_OPTION_BOX) : null;

    if (text && (pendingBreak || block !== lastBlock || box !== lastBox)) {
      text += "\n";
    }

    pendingBreak = false;
    lastBlock = block;
    lastBox = box;

    if (value === " ") {
      text += " ";
      continue;
    }

    chunks.push({ start: text.length, node });
    text += value;
  }

  return { text, chunks };
}

function cbsNodeAt(chunks, offset) {
  let found = null;

  for (const chunk of chunks) {
    if (chunk.start > offset) break;
    found = chunk.node;
  }

  return found;
}

// A line that is an exam control, not part of the question.
const CBS_CONTROL_LINE =
  /^[^\w\n]*(?:previous|prev|next|submit exam|submit|skip|clear (?:answer|selection|response)|mark for review|flag(?: question)?|exam number\b.*|shortcuts:.*|time (?:left|remaining)\b.*)(?:[ \t]+question)?[^\w\n]*$/im;

// Finds lettered choices (A. / A) / (A)) that follow each other in order.
function cbsFindMarkers(text, pattern) {
  const candidates = [...text.matchAll(pattern)].map(match => {
    const lead = match[0].length - match[0].trimStart().length;
    const at = match.index + lead;

    return {
      letter: (match[1] || match[2]).toUpperCase(),
      at,
      end: match.index + match[0].length,
      lineStart: !text.slice(0, at).trimEnd() || /\n[^\S\n]*$/.test(text.slice(0, at))
    };
  });

  function sequenceFrom(list, startIndex) {
    const sequence = [list[startIndex]];

    for (let i = startIndex + 1; i < list.length; i++) {
      const expected = String.fromCharCode(
        sequence[sequence.length - 1].letter.charCodeAt(0) + 1
      );

      if (list[i].letter === expected) sequence.push(list[i]);
    }

    return sequence;
  }

  function best(list) {
    let chosen = [];

    list.forEach((candidate, index) => {
      if (candidate.letter !== "A") return;

      const sequence = sequenceFrom(list, index);
      const hasText = sequence.length > 1 &&
        cleanText(text.slice(sequence[0].end, sequence[1].at));

      // Prefer the longest run; among equals, the latest "A" that has its own text.
      if (
        sequence.length > chosen.length ||
        (sequence.length === chosen.length && hasText)
      ) {
        chosen = sequence;
      }
    });

    return chosen;
  }

  const onLines = best(candidates.filter(candidate => candidate.lineStart));
  return onLines.length >= 2 ? onLines : best(candidates);
}

// Splits one question's text into the question and its choices.
function cbsParseQuestion(text) {
  let markers = cbsFindMarkers(
    text,
    /(?:^|\s)(?:\(([A-F])\)|([A-F])[.)])[^\S\n]*\n?[^\S\n]*/gm
  );

  if (markers.length < 2) {
    // Lower-case labels count only at the start of a line.
    markers = cbsFindMarkers(
      text,
      /^[^\S\n]*(?:\(([a-f])\)|([a-f])[.)])[^\S\n]*\n?[^\S\n]*/gm
    );
  }

  if (markers.length < 2) {
    const control = CBS_CONTROL_LINE.exec(text);
    const body = control && cleanText(text.slice(0, control.index)).length >= 8
      ? text.slice(0, control.index)
      : text;

    return { question: cleanText(body), options: [], offsets: [] };
  }

  const options = [];
  const offsets = [];
  let singleLines = true;

  markers.forEach((marker, index) => {
    const last = index === markers.length - 1;
    let raw = text.slice(marker.end, last ? text.length : markers[index + 1].at);

    if (last) {
      const lines = raw.split("\n");
      const first = lines.findIndex(line => line.trim());

      if (first !== -1) {
        let stop = lines.length;

        for (let i = first + 1; i < lines.length; i++) {
          if (singleLines || CBS_CONTROL_LINE.test(lines[i])) {
            stop = i;
            break;
          }
        }

        raw = lines.slice(0, stop).join("\n");
      }

      // Controls written on the same line as the last choice.
      raw = raw.split(/\b(?:PREVIOUS|NEXT|SUBMIT EXAM|EXAM NUMBER|SHORTCUTS:)/)[0];
    } else if (raw.trim().includes("\n")) {
      singleLines = false;
    }

    const value = cleanText(raw);

    if (value && value.length < 480) {
      options.push(`${marker.letter}. ${value}`);
      offsets.push(marker.at);
    }
  });

  return {
    question: cleanText(text.slice(0, markers[0].at)),
    options,
    offsets
  };
}

// Picks the question the user is working on when the page shows several.
function cbsPickRun(runs, page, selectedText) {
  // A page with a single question is answered again on every request.
  if (runs.length === 1) return runs[0];
  return runs.find(run => !cbsAnsweredQuestions.has(cbsQuestionKey(run.number, page.text.slice(run.start, run.end)))) || null;
}

// The numbered questions on the page, in page order.
function cbsQuestionRuns(page) {
  const headings = [...page.text.matchAll(/\bQuestion\s+(\d+)\b/gi)];

  // Headings that repeat the same number belong to one question.
  const runs = [];

  headings.forEach(match => {
    const last = runs[runs.length - 1];

    if (last && last.number === match[1]) {
      last.starts.push(match.index + match[0].length);
    } else {
      if (last) last.end = match.index;
      runs.push({
        number: match[1],
        start: match.index,
        starts: [match.index + match[0].length],
        end: page.text.length
      });
    }
  });

  return runs;
}

function extractActiveQuestion(page, selectedText) {
  const runs = cbsQuestionRuns(page);
  if (!runs.length) return null;
  const run = cbsPickRun(runs, page, selectedText);
  if (!run) return { finished: true };
  return cbsDescribeRun(page, runs, run);
}

// One numbered question: its text, its choices and where they sit on the page.
function cbsDescribeRun(page, runs, run) {

  // Start after the heading that is followed by the choices.
  let from = run.starts[0];
  let parsed = cbsParseQuestion(page.text.slice(from, run.end));

  for (let i = 1; i < run.starts.length && parsed.options.length < 2; i++) {
    const next = cbsParseQuestion(page.text.slice(run.starts[i], run.end));

    if (next.options.length >= 2) {
      from = run.starts[i];
      parsed = next;
    }
  }

  const question = parsed.question
    .replace(/^\s*(?:of|\/)\s*\d+\b/i, "")
    .replace(/^[\s:.\-–—·|]+/, "")
    .trim();

  if (!question) return null;
  const questionNode = cbsNodeAt(page.chunks, run.start);
  const nextRun = runs[runs.indexOf(run) + 1];
  const nextNode = nextRun ? cbsNodeAt(page.chunks, nextRun.start) : null;
  let answerRoot = questionNode?.parentElement;
  while (answerRoot?.parentElement && answerRoot.parentElement !== document.body && (!nextNode || !answerRoot.parentElement.contains(nextNode))) {
    answerRoot = answerRoot.parentElement;
  }

  return {
    question,
    questionKey: cbsQuestionKey(run.number, page.text.slice(run.start, run.end)),
    questionNumber: run.number,
    questionNode,
    answerRoot,
    options: parsed.options,
    nodes: parsed.offsets.map(offset => cbsNodeAt(page.chunks, from + offset))
  };
}

// Pages without a "Question 1" heading: use the lettered choices on the page.
function extractByOptions(page) {
  const parsed = cbsParseQuestion(page.text);
  if (parsed.options.length < 2) return null;

  const before = page.text.slice(0, parsed.offsets[0]).split("\n")
    .map(cleanText)
    .filter(line => line.length >= 8);

  const question = before[before.length - 1];
  if (!question) return null;

  return {
    question,
    options: parsed.options,
    nodes: parsed.offsets.map(offset => cbsNodeAt(page.chunks, offset))
  };
}

function getFallbackQuestion() {
  const selectors = [
    '[class*="question"]',
    '[id*="question"]',
    '[data-question]'
  ];

  const candidates = [];

  for (const selector of selectors) {
    document.querySelectorAll(selector).forEach(element => {
      const text = cleanText(element.innerText);

      if (
        element.getBoundingClientRect().width > 0 &&
        element.getBoundingClientRect().height > 0 &&
        text.length >= 10 &&
        text.length <= 2000
      ) {
        candidates.push(text);
      }
    });
  }

  candidates.sort((a, b) => a.length - b.length);

  return candidates[0] || "";
}

function analyzePage() {
  if (cbsQuestionPage !== location.href) { cbsAnsweredQuestions.clear(); cbsSavedAnswers.clear(); cbsQuestionPage = location.href; }
  const selectedText = cleanText(
    window.getSelection()?.toString()
  );

  const page = cbsReadPage();

  let detected =
    extractActiveQuestion(page, selectedText) ||
    extractByOptions(page);
  if (detected?.finished) { cbsLastDetection = null; return { success: false, error: 'All detected questions on this page have been answered. Changed options are put back to the saved answers.' }; }

  if (!detected && selectedText.length >= 8) {
    // The highlighted text may hold the choices too.
    const parsed = cbsParseQuestion(window.getSelection().toString());

    detected = parsed.options.length >= 2 && parsed.question.length >= 8
      ? { question: parsed.question, options: parsed.options, nodes: [] }
      : { question: selectedText, options: [], nodes: [] };
  }

  if (!detected) {
    const fallback = getFallbackQuestion();

    if (fallback) {
      detected = { question: fallback, options: [], nodes: [] };
    }
  }

  if (!detected || detected.question.length < 8) {
    cbsLastDetection = null;

    return {
      success: false,
      error: "No active question detected. Try highlighting the question."
    };
  }

  cbsLastDetection = { options: detected.options, nodes: detected.nodes, questionNode: detected.questionNode, answerRoot: detected.answerRoot, questionNumber: detected.questionNumber, several: cbsQuestionRuns(page).length > 1 };

  return {
    success: true,
    question: detected.question,
    ...(detected.questionKey ? { questionKey: detected.questionKey, questionNumber: detected.questionNumber } : {}),
    options: detected.options,
    type: detected.options.length >= 2 ? "multiple_choice" : "unknown",
    pageTitle: document.title,
    pageUrl: location.href,
    detectedAt: new Date().toISOString()
  };
}

// CBS-quiz-answers — Choose the answer on the page

function cbsIsVisible(element) {
  const rect = element.getBoundingClientRect();
  return rect.width > 0 && rect.height > 0;
}

function cbsInPanel(element) {
  return Boolean(element.closest("#cbs-floating-panel"));
}

function cbsInputLabel(input) {
  const label =
    input.closest("label") ||
    (input.id
      ? document.querySelector(`label[for="${CSS.escape(input.id)}"]`)
      : null);

  return cleanText((label || input.parentElement)?.innerText || "");
}

function cbsIsChoiceInput(element) {
  return Boolean(element) && element.tagName === "INPUT" &&
    ["radio", "checkbox"].includes(element.type) && !element.disabled;
}

// Same text, and the same letter whenever both sides carry one.
function cbsSameOption(text, option) {
  const part = cbsSplitOption(text);

  return Boolean(part.text) && part.text === option.text &&
    (!part.letter || !option.letter || part.letter === option.letter);
}

// Where the detected choices sit on the page: the part of the page that holds
// this question, and the element that holds only the wanted choice.
function cbsOptionPlace(options, index) {
  const detection = cbsLastDetection;

  if (
    !detection ||
    JSON.stringify(detection.options) !== JSON.stringify(options) ||
    detection.nodes.length !== options.length ||
    detection.nodes.some(node => !node || !node.isConnected)
  ) {
    return { root: document, box: null, element: null };
  }

  const nodes = detection.nodes;

  let root = nodes[0].parentElement;
  while (root && !nodes.every(node => root.contains(node))) root = root.parentElement;

  let box = null;
  let element = nodes[index].parentElement;

  while (
    element && element !== document.body &&
    !nodes.some((node, i) => i !== index && element.contains(node))
  ) {
    box = element;
    element = element.parentElement;
  }

  return { root: root || document, box, element: nodes[index].parentElement };
}

// The radio button or checkbox that belongs to the option.
function cbsFindChoiceInput(option, optionIndex, optionCount, place) {
  let target = null;

  if (place.box) {
    const own = [...place.box.querySelectorAll("input")].filter(cbsIsChoiceInput);
    const label = place.box.closest("label") || place.box.querySelector("label");

    if (own.length === 1) target = own[0];
    else if (cbsIsChoiceInput(label?.control)) target = label.control;
  }

  if (!target) {
    const inputs = [
      ...place.root.querySelectorAll('input[type="radio"], input[type="checkbox"]')
    ].filter(input => !input.disabled && !cbsInPanel(input));

    if (!inputs.length) return null;

    const byLabel = inputs.filter(input => cbsSameOption(cbsInputLabel(input), option));
    if (byLabel.length === 1) target = byLabel[0];

    if (!target && option.letter) {
      const byLetter = inputs.filter(input =>
        (input.value || "").trim().toUpperCase() === option.letter ||
        cbsSplitOption(cbsInputLabel(input)).letter === option.letter
      );

      if (byLetter.length === 1) target = byLetter[0];
    }

    // Same number of choices as options: use the position.
    if (!target && inputs.length === optionCount) {
      target = inputs[optionIndex];
    }
  }

  return target;
}

// Follow a normal press without replacing the exam's own selection or keyboard handlers.
function cbsPressChoice(target) {
  const rect = target.getBoundingClientRect();
  const init = { bubbles: true, cancelable: true, composed: true,
    clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2, button: 0 };
  const pointer = (type, buttons) => {
    if (typeof PointerEvent === 'function') target.dispatchEvent(new PointerEvent(type, {
      ...init, buttons, pointerId: 1, pointerType: 'mouse', isPrimary: true
    }));
  };
  pointer('pointerdown', 1);
  target.dispatchEvent(new MouseEvent('mousedown', { ...init, buttons: 1 }));
  // Exams often ignore navigation keys originating from form controls. Their
  // focusable question container is the keyboard surface, not the radio itself.
  const examFocus = target.parentElement?.closest('[tabindex]');
  const focusTarget = examFocus || target.closest('input, button, a[href], [tabindex], [role="radio"], [role="option"], [role="button"]') || target;
  const temporaryTabIndex = !focusTarget.hasAttribute('tabindex') && focusTarget.tabIndex < 0;
  if (temporaryTabIndex) focusTarget.setAttribute('tabindex', '-1');
  focusTarget.focus({ preventScroll: true });
  pointer('pointerup', 0);
  target.dispatchEvent(new MouseEvent('mouseup', { ...init, buttons: 0 }));
  // Repeated requests must not toggle an already selected checkbox off.
  if (!(target instanceof HTMLInputElement && target.type === 'checkbox' && target.checked)) target.click();
  // The site's click handler may focus the input again; restore its keyboard surface.
  if (examFocus?.isConnected) examFocus.focus({ preventScroll: true });
  // Removing tabindex while focused makes Chromium drop focus from custom cards.
  if (temporaryTabIndex) focusTarget.addEventListener('blur', () => {
    if (focusTarget.getAttribute('tabindex') === '-1') focusTarget.removeAttribute('tabindex');
  }, { once: true });
}

// Tick the radio button or checkbox that belongs to the option.
async function cbsSelectInput(option, optionIndex, optionCount, place, revision) {
  const target = cbsFindChoiceInput(option, optionIndex, optionCount, place);
  if (!target) return false;

  if (!await cbsMovePointer(target.closest('label') || target, revision)) return false;
  if (cbsCursorMoving) cbsPressChoice(target);
  else if (!target.checked) target.click();
  return true;
}

// Click the option when the page uses buttons or cards instead of inputs.
async function cbsClickOptionElement(option, place, revision) {
  if (!option.text) return false;

  const scope = place.box || place.root;
  const elements = [
    ...(scope.nodeType === Node.ELEMENT_NODE ? [scope] : []),
    ...scope.querySelectorAll(
      'button, [role="radio"], [role="option"], [role="button"], label, li, a, td, div, span, p'
    )
  ];

  let best = null;
  let matches = 0;

  for (const element of elements) {
    if (cbsInPanel(element) || !cbsIsVisible(element)) continue;

    const text = cleanText(element.innerText);
    if (!text || text.length > option.text.length + 12) continue;

    if (!cbsSameOption(text, option)) continue;

    // Prefer the innermost match; the click still reaches its parents.
    if (!best) {
      best = element;
      matches = 1;
    } else if (best.contains(element)) {
      best = element;
    } else if (!element.contains(best)) {
      matches++;
    }
  }

  // Two different places on the page show this text: do not guess.
  if (matches > 1) return false;

  // The choice was found during detection but its text is laid out differently.
  if (!best && place.box && place.element) best = place.element;

  if (!best) return false;

  if (!await cbsMovePointer(best, revision)) return false;
  if (cbsCursorMoving) cbsPressChoice(best);
  else best.click();
  return true;
}

function cbsIsAnswerBox(element) {
  if (!element || cbsInPanel(element) || element.disabled || element.readOnly) {
    return false;
  }

  if (element.tagName === "TEXTAREA") return true;
  if (element.isContentEditable) return true;

  return element.tagName === "INPUT" &&
    ["text", "search", ""].includes((element.getAttribute("type") || "").toLowerCase());
}

// Type the answer into the page's answer box for written questions.
let cbsTypingRevision = 0;
let cbsPointerPosition = null;
let cbsPointerAnimation = null;
// Browsers do not let a page move the device's mouse arrow, so the arrow is taken over instead:
// the real one is hidden, a look-alike leaves from where it was, and the real one comes back
// as soon as the mouse is moved again. Only one arrow is ever visible.
let cbsMousePosition = null;
// Members can turn the moving arrow off; answers are then selected straight away.
let cbsCursorMoving = true;
let cbsPointerFrame = null;
// Sample with our cursor-hiding rule temporarily disabled, otherwise every page
// element reports "none". Restore it synchronously, before the browser paints.
function cbsPageCursor(x, y, fallback) {
  const hide = document.getElementById('quizlith-pointer-style');
  if (hide) hide.media = 'not all';
  try {
    const element = document.elementFromPoint?.(x, y) || fallback;
    if (!element) return 'default';
    const cursor = getComputedStyle(element).cursor;
    if (cursor && cursor !== 'auto') return cursor;
    if (element.closest('a[href]')) return 'pointer';
    if (element.closest('textarea, input:not([type]), input[type="text"], input[type="search"], input[type="email"], input[type="password"], [contenteditable="true"]')) return 'text';
    const caret = document.caretRangeFromPoint?.(x, y);
    if (caret?.startContainer.nodeType === Node.TEXT_NODE && getComputedStyle(element).userSelect !== 'none') return 'text';
    return 'default';
  } finally { if (hide) hide.media = 'all'; }
}
function cbsRenderCursor(pointer, cursor) {
  if (pointer.dataset.cursor === cursor) return;
  pointer.dataset.cursor = cursor;
  pointer.replaceChildren();
  pointer.style.background = '';
  pointer.style.margin = '0';
  pointer.style.width = '24px';
  pointer.style.height = '24px';
  pointer.style.display = cursor === 'none' ? 'none' : 'block';
  // Reuse the page's custom cursor image and hotspot, without fetching it elsewhere.
  const image = cursor.match(/^url\(("[^"]*"|'[^']*'|[^)]*)\)\s*(?:(\d+(?:\.\d+)?)\s+(\d+(?:\.\d+)?))?/);
  if (image) {
    pointer.style.backgroundImage = `url(${image[1]})`;
    pointer.style.backgroundPosition = '0 0';
    pointer.style.backgroundRepeat = 'no-repeat';
    pointer.style.backgroundSize = 'auto';
    pointer.style.width = '128px'; pointer.style.height = '128px';
    pointer.style.marginLeft = `-${image[2] || 0}px`; pointer.style.marginTop = `-${image[3] || 0}px`;
    return;
  }
  let shape = '<path d="M1 1V18L5 14.5L8 21.5L11 20.2L8 13.5H13.5Z"/>';
  if (cursor === 'pointer') {
    shape = '<path d="M9 12V3a2 2 0 0 1 4 0v7l1-1a2 2 0 0 1 3 1 2 2 0 0 1 3 2 2 2 0 0 1 3 2v3l-4 6H10l-7-8a2 2 0 0 1 3-3l3 3Z" fill="white" stroke="black"/>';
    pointer.style.margin = '-2px 0 0 -11px';
  } else if (cursor === 'text' || cursor === 'vertical-text') {
    shape = '<path d="M8 2h3l1 2 1-2h3M12 4v16M8 22h3l1-2 1 2h3" fill="none" stroke="black"/>';
    pointer.style.margin = '-12px 0 0 -12px';
    if (cursor === 'vertical-text') shape = `<g transform="rotate(90 12 12)">${shape}</g>`;
  } else if (cursor === 'not-allowed' || cursor === 'no-drop') {
    shape = '<circle cx="12" cy="12" r="9" fill="white" stroke="black"/><path d="M6 6l12 12" fill="none" stroke="black" stroke-width="2"/>';
    pointer.style.margin = '-12px 0 0 -12px';
  } else if (cursor === 'crosshair' || cursor === 'cell') {
    shape = '<path d="M12 1v22M1 12h22" fill="none"/>';
    pointer.style.margin = '-12px 0 0 -12px';
  } else if (cursor === 'wait' || cursor === 'progress') {
    shape = '<circle cx="12" cy="12" r="9" fill="white"/><path d="M12 5v7l5 3" fill="none"/>';
    pointer.style.margin = '-12px 0 0 -12px';
  } else if (cursor === 'grab' || cursor === 'grabbing') {
    shape = '<path d="M5 13V7h3V4h3V3h3v2h3v3h3v9l-4 6H8l-6-8v-3Z"/>';
    pointer.style.margin = '-12px 0 0 -12px';
  } else if (cursor === 'move' || cursor === 'all-scroll' || cursor.includes('resize')) {
    const vertical = /^(n|s|ns|row)-resize$/.test(cursor);
    const horizontal = /^(e|w|ew|col)-resize$/.test(cursor);
    shape = `${horizontal ? '' : '<path d="M12 1l-4 4h3v14H8l4 4 4-4h-3V5h3Z"/>'}${vertical ? '' : '<path d="M1 12l4-4v3h14V8l4 4-4 4v-3H5v3Z"/>'}`;
    if (/^(ne|sw|nesw)-resize$/.test(cursor)) shape = '<path d="M12 1l-4 4h3v14H8l4 4 4-4h-3V5h3Z" transform="rotate(45 12 12)"/>';
    if (/^(nw|se|nwse)-resize$/.test(cursor)) shape = '<path d="M12 1l-4 4h3v14H8l4 4 4-4h-3V5h3Z" transform="rotate(-45 12 12)"/>';
    pointer.style.margin = '-12px 0 0 -12px';
  } else if (cursor === 'zoom-in' || cursor === 'zoom-out') {
    shape = `<circle cx="9" cy="9" r="7" fill="white"/><path d="M14 14l8 8M5 9h8${cursor === 'zoom-in' ? 'M9 5v8' : ''}" fill="none"/>`;
  } else if (cursor === 'help' || cursor === 'context-menu' || cursor === 'copy' || cursor === 'alias') {
    shape += `<text x="14" y="22" stroke="none" fill="black" font-size="12">${cursor === 'help' ? '?' : cursor === 'copy' ? '+' : cursor === 'alias' ? '↗' : '≡'}</text>`;
  }
  pointer.innerHTML = `<svg viewBox="0 0 24 24" width="24" height="24" fill="black" stroke="white" stroke-width="1.2" stroke-linejoin="round">${shape}</svg>`;
}
function cbsTrackCursor(pointer, fallback) {
  if (!pointer.isConnected) { cbsPointerFrame = null; return; }
  // The transform is the cursor hotspot; margins offset the artwork, not the hit-test.
  const transform = getComputedStyle(pointer).transform;
  const matrix = transform && transform !== 'none' && typeof DOMMatrixReadOnly !== 'undefined' ? new DOMMatrixReadOnly(transform) : null;
  const point = matrix ? { x: matrix.m41, y: matrix.m42 } : cbsPointerPosition;
  if (point) cbsRenderCursor(pointer, cbsPageCursor(point.x, point.y, fallback));
  cbsPointerFrame = requestAnimationFrame(() => cbsTrackCursor(pointer, fallback));
}
function cbsReleasePointer() {
  if (cbsPointerFrame !== null) cancelAnimationFrame(cbsPointerFrame);
  cbsPointerFrame = null;
  document.getElementById('quizlith-answer-pointer')?.remove();
  document.getElementById('quizlith-pointer-style')?.remove();
  cbsPointerPosition = null;
}
document.addEventListener('mousemove', event => {
  if (!event.isTrusted) return;
  const moved = !cbsMousePosition || Math.hypot(event.clientX - cbsMousePosition.x, event.clientY - cbsMousePosition.y) > 2;
  cbsMousePosition = { x: event.clientX, y: event.clientY };
  if (moved && cbsPointerPosition && !cbsPointerAnimation) cbsReleasePointer();
}, { capture: true, passive: true });
async function cbsMovePointer(target, revision) {
  if (!target?.isConnected || revision !== cbsTypingRevision) return false;
  target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
  if (!cbsCursorMoving) { cbsReleasePointer(); return true; }
  const rect = target.getBoundingClientRect();
  const end = { x: Math.max(8, Math.min(window.innerWidth - 24, rect.left + Math.min(rect.width / 2, 28))), y: Math.max(8, Math.min(window.innerHeight - 28, rect.top + Math.min(rect.height / 2, 18))) };
  const start = cbsPointerPosition || cbsMousePosition || { x: window.innerWidth / 2, y: Math.max(30, window.innerHeight / 3) };
  let pointer = document.getElementById('quizlith-answer-pointer');
  if (!pointer) {
    pointer = document.createElement('div');
    pointer.id = 'quizlith-answer-pointer';
    pointer.setAttribute('aria-hidden', 'true');
    pointer.style.cssText = 'position:fixed;left:0;top:0;width:17px;height:24px;margin:-1px 0 0 -1px;pointer-events:none;z-index:2147483647;filter:drop-shadow(0 1px 1px #0006)';
    document.documentElement.appendChild(pointer);
  }
  if (!document.getElementById('quizlith-pointer-style')) {
    const hide = document.createElement('style');
    hide.id = 'quizlith-pointer-style';
    hide.textContent = 'html, html * { cursor: none !important; }';
    document.documentElement.appendChild(hide);
  }
  cbsPointerAnimation?.cancel();
  const distance = Math.hypot(end.x-start.x, end.y-start.y);
  const bend = Math.min(90, distance * 0.2);
  const frames = Array.from({length: 25}, (_,i) => {
    const t = i / 24, curve = Math.sin(Math.PI * t) * bend;
    return { transform: `translate(${start.x+(end.x-start.x)*t+curve}px, ${start.y+(end.y-start.y)*t-curve*0.45}px)`, offset: t };
  });
  pointer.style.transform = `translate(${start.x}px, ${start.y}px)`;
  cbsRenderCursor(pointer, cbsPageCursor(start.x, start.y, target));
  if (cbsPointerFrame !== null) cancelAnimationFrame(cbsPointerFrame);
  cbsPointerFrame = requestAnimationFrame(() => cbsTrackCursor(pointer, target));
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const animation = pointer.animate(frames, { duration: reduced ? 0 : Math.min(1100, Math.max(600, distance * 1.2)), easing: 'cubic-bezier(.42,0,.2,1)', fill: 'forwards' });
  cbsPointerAnimation = animation;
  try { await animation.finished; } catch { if (cbsPointerAnimation === animation) { cbsPointerAnimation = null; cbsReleasePointer(); } return false; }
  if (revision !== cbsTypingRevision || !target.isConnected) { if (cbsPointerAnimation === animation) { cbsPointerAnimation = null; cbsReleasePointer(); } return false; }
  pointer.style.transform = `translate(${end.x}px, ${end.y}px)`;
  cbsPointerPosition = end;
  cbsRenderCursor(pointer, cbsPageCursor(end.x, end.y, target));
  animation.cancel();
  cbsPointerAnimation = null;
  return true;
}
function cbsFocusAnswer(box) {
  box.focus({ preventScroll: true });
  box.style.caretColor = 'auto';
  if (box.isContentEditable) {
    const range = document.createRange(); range.selectNodeContents(box); range.collapse(false);
    const selection = window.getSelection(); selection?.removeAllRanges(); selection?.addRange(range);
  } else if (typeof box.setSelectionRange === 'function') box.setSelectionRange(box.value.length, box.value.length);
  // Programmatic input does not scroll the caret into view like native typing.
  // All writes append at the end, so follow the last line without moving the page.
  box.scrollTop = box.scrollHeight;
  if (box.tagName === 'INPUT' || (box.tagName === 'TEXTAREA' && box.wrap === 'off')) box.scrollLeft = box.scrollWidth;
}
async function cbsFillAnswerBox(answer, humanTyping, revision, speed = 1.5) {
  const scope = cbsLastDetection?.answerRoot || document;
  let box = scope.contains(document.activeElement) && cbsIsAnswerBox(document.activeElement) ? document.activeElement : null;

  if (!box) {
    box = [...scope.querySelectorAll('textarea, [contenteditable="true"]')]
      .find(element => cbsIsAnswerBox(element) && cbsIsVisible(element));
  }

  if (!box) {
    const inputs = [...scope.querySelectorAll("input")]
      .filter(element => cbsIsAnswerBox(element) && cbsIsVisible(element));

    if (inputs.length === 1) box = inputs[0];
  }

  if (!box) return false;
  if (!await cbsMovePointer(box, revision)) return false;
  cbsFocusAnswer(box);

  const write = text => {
  if (box.isContentEditable) {
    box.textContent = text;
  } else {
    const prototype = box.tagName === "TEXTAREA"
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;

    // Use the native setter so pages built with frameworks notice the change.
    Object.getOwnPropertyDescriptor(prototype, "value").set.call(box, text);
  }

  box.dispatchEvent(new Event("input", { bubbles: true }));
  cbsFocusAnswer(box);
  };
  if (humanTyping && globalThis.CBSEssayTyping) {
    const cancel = event => { if (event.isTrusted) cbsTypingRevision++; };
    box.addEventListener('input', cancel);
    box.addEventListener('keydown', cancel);
    try {
      const done = await CBSEssayTyping.type(answer, write, { speed, cancelled: () => revision !== cbsTypingRevision || !box.isConnected });
      if (!done) return false;
    } finally { box.removeEventListener('input', cancel); box.removeEventListener('keydown', cancel); }
  } else write(answer);
  box.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

// Put back the saved answer of every earlier question whose selected option was changed.
async function cbsRestoreSaved(revision, skipKey) {
  if (!cbsSavedAnswers.size) return 0;
  const page = cbsReadPage();
  const runs = cbsQuestionRuns(page);
  const before = cbsLastDetection;
  const focusedBefore = document.activeElement;
  let restored = 0;
  try {
    for (const run of runs) {
      if (revision !== cbsTypingRevision) break;
      const key = cbsQuestionKey(run.number, page.text.slice(run.start, run.end));
      const saved = cbsSavedAnswers.get(key);
      if (!saved || key === skipKey) continue;
      const detected = cbsDescribeRun(page, runs, run);
      if (!detected || JSON.stringify(detected.options) !== JSON.stringify(saved.options)) continue;
      const index = cbsMatchOption(saved.answer, saved.options);
      if (index === -1) continue;
      cbsLastDetection = { options: detected.options, nodes: detected.nodes, questionNode: detected.questionNode, answerRoot: detected.answerRoot };
      const place = cbsOptionPlace(saved.options, index);
      const input = cbsFindChoiceInput(cbsSplitOption(saved.options[index]), index, saved.options.length, place);
      let changed = false;
      if (input) changed = !input.checked;
      else {
        // Button or card choices: only those that say whether they are chosen can be checked.
        const state = (place.box || place.element)?.closest('[aria-checked], [aria-selected], [aria-pressed]');
        changed = Boolean(state) && ['aria-checked', 'aria-selected', 'aria-pressed'].some(name => state.getAttribute(name) === 'false');
      }
      if (!changed) continue;
      if ((await applyAnswerToPage({ answer: saved.answer, options: saved.options, cursorMoving: cbsCursorMoving }, revision)).done) restored++;
    }
  } finally {
    if (revision === cbsTypingRevision) {
      cbsLastDetection = before;
      // Correcting older answers must not move keyboard navigation away from the current one.
      if (focusedBefore instanceof HTMLElement && focusedBefore !== document.body && focusedBefore.isConnected) focusedBefore.focus({ preventScroll: true });
    }
  }
  return restored;
}

// Saved choices: the answer box can be hidden, and a failed answer can then be signalled
// on the exam page instead. Kept current from the extension's saved settings.
const cbsPrefs = { answerBox: true, errorNotify: false, cursorMoving: true };
function cbsReadPrefs(saved) {
  if (!saved) return;
  if (typeof saved.answerBox === 'boolean') cbsPrefs.answerBox = saved.answerBox;
  if (typeof saved.errorNotify === 'boolean') cbsPrefs.errorNotify = saved.errorNotify;
  if (typeof saved.cursorMoving === 'boolean') cbsPrefs.cursorMoving = saved.cursorMoving;
}
try {
  chrome.storage?.local.get(['answerBox', 'errorNotify', 'cursorMoving']).then(cbsReadPrefs).catch(() => {});
  chrome.storage?.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    cbsReadPrefs(Object.fromEntries(['answerBox', 'errorNotify', 'cursorMoving'].filter(name => changes[name]).map(name => [name, changes[name].newValue])));
    if (!cbsPrefs.answerBox) { document.getElementById('cbs-floating-panel')?.remove(); document.getElementById('cbs-panel-style')?.remove(); }
  });
} catch { /* The extension was reloaded; reloading the page restores it. */ }

// The exam's own control for the next question page.
function cbsFindNextControl() {
  const name = /^(?:save\s*(?:and|&)\s*)?next(?:\s+(?:question|page))?\s*[>›»→]*$/i;
  return [...document.querySelectorAll('button, a[href], input[type="button"], input[type="submit"], [role="button"]')].find(element => {
    if (cbsInPanel(element) || !cbsIsVisible(element) || element.disabled || element.getAttribute('aria-disabled') === 'true') return false;
    return [element.value, element.textContent, element.getAttribute('aria-label'), element.title].some(text => name.test(cleanText(text || '')));
  }) || null;
}

// Error notify: with the answer box hidden, show on the exam page that the answer failed.
// Nothing here is saved or counted as an answer.
async function cbsSignalError(failed, revision) {
  if (cbsPrefs.answerBox || !cbsPrefs.errorNotify || !failed) return 'none';
  const before = cbsLastDetection;
  try {
    if (!(failed.options || []).length) {
      cbsLastDetection = failed;
      return await cbsFillAnswerBox('...', false, revision) ? 'essay' : 'none';
    }
    if (!failed.several) {
      const next = cbsFindNextControl();
      if (!next) return 'none';
      next.click();
      return 'next-page';
    }
    const page = cbsReadPage();
    const runs = cbsQuestionRuns(page);
    const at = runs.findIndex(run => run.number === failed.questionNumber);
    if (at === -1) return 'none';
    for (const run of runs.slice(at + 1)) {
      // A question that already has its saved answer keeps it.
      if (cbsSavedAnswers.has(cbsQuestionKey(run.number, page.text.slice(run.start, run.end)))) continue;
      const detected = cbsDescribeRun(page, runs, run);
      if (!detected || detected.options.length < 2) continue;
      cbsLastDetection = { options: detected.options, nodes: detected.nodes, questionNode: detected.questionNode, answerRoot: detected.answerRoot };
      const pick = detected.options[Math.floor(Math.random() * detected.options.length)];
      return (await applyAnswerToPage({ answer: pick, options: detected.options, cursorMoving: cbsPrefs.cursorMoving }, revision)).done ? 'random' : 'none';
    }
    return 'none';
  } finally {
    if (revision === cbsTypingRevision) cbsLastDetection = before;
  }
}

async function applyAnswerToPage(result, revision) {
  const options = result.options || [];
  cbsCursorMoving = options.length === 0 || result.cursorMoving !== false;

  if (options.length) {
    const index = cbsMatchOption(result.answer, options);

    if (index === -1) {
      return { done: false, message: "Could not match the answer to an option on the page." };
    }

    const option = cbsSplitOption(options[index]);
    const place = cbsOptionPlace(options, index);
    const selected =
      await cbsSelectInput(option, index, options.length, place, revision) ||
      await cbsClickOptionElement(option, place, revision);

    return selected
      ? { done: true, message: `Selected on the page: ${options[index]}` }
      : { done: false, message: "Could not find this option on the page to select it." };
  }

  return (await cbsFillAnswerBox(result.answer, (result.type === 'essay' || result.type === 'unknown') && result.humanTyping !== false, revision, result.typingSpeed ?? 1.5))
    ? { done: true, message: "Answer entered in the answer box." }
    : { done: false, message: "No answer box was found on the page." };
}

// CBS-quiz-answers — Floating answer panel

CBSTheme.subscribe(theme => {
  const panel = document.getElementById("cbs-floating-panel");
  if (panel) CBSTheme.apply(panel, theme);
});

let cbsPanelDeadline;
function showFloatingPanel(result) {
  clearTimeout(cbsPanelDeadline);
  document.getElementById("cbs-floating-panel")?.remove();
  document.getElementById("cbs-panel-style")?.remove();
  // Answer box turned off: answer on the page without the box. The sign-in notice still shows,
  // because nothing else would say why no answer came.
  if (!cbsPrefs.answerBox && !result?.signInRequired) return;

  const style = document.createElement("style");
  style.id = "cbs-panel-style";

  style.textContent = `
    #cbs-floating-panel {
      position: fixed;
      top: 50%;
      right: 30px;
      transform: translateY(-50%);
      width: 380px;
      max-width: calc(100vw - 30px);
      max-height: 80vh;
      overflow-y: auto;
      z-index: 2147483647;
      background: var(--cbs-card);
      color: var(--cbs-text);
      border: 1px solid var(--cbs-border);
      backdrop-filter: var(--cbs-blur);
      border-radius: 22px;
      box-shadow: 0 18px 55px color-mix(in srgb, var(--cbs-accent) 18%, transparent);
      font-family: "Segoe UI", system-ui, sans-serif;
      font-size: 14px;
    }

    #cbs-panel-header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      padding: 15px;
      background: var(--cbs-soft);
      border-bottom: 1px solid var(--cbs-border);
      cursor: move;
      user-select: none;
      position: sticky;
      top: 0;
    }

    #cbs-panel-title {
      font-weight: bold;
      font-size: 15px;
    }

    #cbs-panel-close {
      border: 0;
      background: var(--cbs-soft);
      color: var(--cbs-text);
      width: 30px;
      height: 30px;
      border-radius: 8px;
      font-size: 20px;
      cursor: pointer;
    }

    #cbs-panel-content {
      padding: 22px;
    }

    .cbs-panel-label {
      color: var(--cbs-muted);
      font-size: 11px;
      font-weight: bold;
      text-transform: uppercase;
      margin: 8px 0;
    }

    #cbs-panel-question {
      line-height: 1.7;
      overflow-wrap: anywhere;
    }

    #cbs-panel-answer {
      white-space: pre-wrap;
      background: var(--cbs-answer);
      border: 1px solid var(--cbs-answerBorder);
      padding: 14px;
      border-radius: 14px;
      font-weight: bold;
      color: var(--cbs-answerText);
      line-height: 1.6;
      overflow-wrap: anywhere;
    }

    #cbs-panel-loading {
      display: flex;
      align-items: center;
      gap: 10px;
      color: var(--cbs-accent);
      padding: 12px 0;
    }

    #cbs-panel-spinner {
      width: 17px;
      height: 17px;
      border: 2px solid var(--cbs-border);
      border-top-color: var(--cbs-accent);
      border-radius: 50%;
      animation: cbs-spin .7s linear infinite;
      flex-shrink: 0;
    }

    @keyframes cbs-spin {
      to { transform: rotate(360deg); }
    }

    #cbs-panel-error {
      color: var(--cbs-error);
      line-height: 1.6;
    }

    #cbs-panel-footer {
      border-top: 1px solid var(--cbs-border);
      padding: 12px 17px;
      color: var(--cbs-muted);
      font-size: 11px;
    }
  `;

  document.documentElement.appendChild(style);

  const panel = document.createElement("div");
  panel.id = "cbs-floating-panel";
  CBSTheme.apply(panel);

  const header = document.createElement("div");
  header.id = "cbs-panel-header";

  const title = document.createElement("div");
  title.id = "cbs-panel-title";
  title.textContent = "Quizlith";

  const close = document.createElement("button");
  close.id = "cbs-panel-close";
  close.type = "button";
  close.textContent = "×";
  close.title = "Close";

  const remainingCount = document.createElement('span');
  remainingCount.id = 'cbs-panel-remaining';
  remainingCount.style.cssText = 'font-size:11px;margin-left:auto;white-space:nowrap';
  remainingCount.textContent = result.signInRequired ? 'Sign in' : 'Remaining: Loading…';
  if (Number.isInteger(result.usage?.remaining)) {
    remainingCount.textContent = `Remaining: ${result.usage.remaining}`;
  } else if (!result.signInRequired && chrome.runtime.sendMessage) {
    const countTimer = setTimeout(() => { remainingCount.textContent = 'Remaining: Unavailable'; }, 9000);
    chrome.runtime.sendMessage({ action: 'GET_USAGE' }).then(data => {
      clearTimeout(countTimer);
      if (!panel.isConnected) return;
      remainingCount.textContent = data?.success && Number.isInteger(data.usage?.remaining)
        ? `Remaining: ${data.usage.remaining}` : 'Remaining: Unavailable';
      remainingCount.title = data?.error || 'Free answers left today for this account and browser';
    }).catch(() => { clearTimeout(countTimer); remainingCount.textContent = 'Remaining: Unavailable'; });
  }
  header.append(title, remainingCount, close);

  const content = document.createElement("div");
  content.id = "cbs-panel-content";

  const questionLabel = document.createElement("div");
  questionLabel.className = "cbs-panel-label";
  questionLabel.textContent = "QUESTION";

  const question = document.createElement("div");
  question.id = "cbs-panel-question";
  question.textContent = result?.question || "Preparing question...";

  const answerLabel = document.createElement("div");
  answerLabel.className = "cbs-panel-label";
  answerLabel.textContent = result?.signInRequired ? "SIGN IN REQUIRED" : "CORRECT OPTION";

  const answer = document.createElement("div");
  answer.id = "cbs-panel-answer";

  if (result?.loading) {
    // A suspended extension worker must not leave a permanent spinner on the page.
    cbsPanelDeadline = setTimeout(() => {
      if (panel.isConnected) showFloatingPanel({ success: false, question: result.question, error: 'The answer service took too long. Please try again.' });
    }, 35000);
    const loading = document.createElement("div");
    loading.id = "cbs-panel-loading";

    const spinner = document.createElement("div");
    spinner.id = "cbs-panel-spinner";

    const loadingText = document.createElement("span");
    loadingText.textContent = "Finding the correct option...";

    loading.append(spinner, loadingText);
    answer.appendChild(loading);
  } else if (!result?.success) {
    const error = document.createElement("div");
    error.id = "cbs-panel-error";
    error.textContent = result?.error || "Unable to find the answer.";
    answer.appendChild(error);
    if (result?.signInRequired) {
      const solver = document.createElement("div");
      solver.textContent = result.solverName || "Quizlith";
      answer.appendChild(solver);
    }
  } else {
    answer.textContent = result.answer || "No answer returned.";
  }

  let autoNote = null;

  if (result?.autoSelect) {
    autoNote = document.createElement("div");
    autoNote.id = "cbs-panel-auto";
    autoNote.textContent = result.autoSelect.message;
    autoNote.style.cssText =
      "margin-top:10px;font-size:12px;line-height:1.4;color:" +
      (result.autoSelect.done ? "var(--cbs-success)" : "var(--cbs-warning)");
  }

  if (!result?.signInRequired) content.append(questionLabel, question);
  content.append(answerLabel, answer);

  if (autoNote) content.appendChild(autoNote);
  if (result?.success && !result.loading && result.questionKey) {
    const next = document.createElement('p');
    next.textContent = `Question ${result.questionNumber} answered. Request another answer to continue to the next question.`;
    next.style.cssText = 'margin-top:12px;font-size:12px;line-height:1.5;color:var(--cbs-text)';
    content.appendChild(next);
  }

  // Tell the user when the AI itself is not sure.
  if (result?.success && !result.loading && /^(low|medium)/i.test(result.confidence || "")) {
    const doubt = document.createElement("div");
    doubt.id = "cbs-panel-confidence";
    doubt.textContent = `${result.confidence} confidence — check this one yourself.`;
    doubt.style.cssText = "margin-top:8px;font-size:12px;line-height:1.4;color:var(--cbs-warning)";
    content.appendChild(doubt);
  }

  const footer = document.createElement("div");
  footer.id = "cbs-panel-footer";
  footer.textContent = "Quizlith";

  panel.append(header, content, footer);
  document.documentElement.appendChild(panel);

  close.addEventListener("click", () => {
    panel.remove();
    style.remove();
  });

  // Draggable panel.
  let dragging = false;
  let offsetX = 0;
  let offsetY = 0;

  header.addEventListener("mousedown", (event) => {
    if (event.target === close) return;

    dragging = true;

    const rect = panel.getBoundingClientRect();
    offsetX = event.clientX - rect.left;
    offsetY = event.clientY - rect.top;

    panel.style.transform = "none";
    panel.style.right = "auto";

    event.preventDefault();
  });

  function movePanel(event) {
    if (!dragging) return;

    const maxX = window.innerWidth - panel.offsetWidth;
    const maxY = window.innerHeight - panel.offsetHeight;

    panel.style.left =
      Math.max(0, Math.min(event.clientX - offsetX, maxX)) + "px";

    panel.style.top =
      Math.max(0, Math.min(event.clientY - offsetY, maxY)) + "px";
  }

  function stopDragging() {
    dragging = false;
  }

  document.addEventListener("mousemove", movePanel);
  document.addEventListener("mouseup", stopDragging);
}

chrome.runtime.onMessage.addListener(
  (message, sender, sendResponse) => {
        if (message.action === "SHOW_ANSWER_PANEL") {
      const result = message.result;
      const revision = ++cbsTypingRevision;
      cbsPointerAnimation?.cancel();
      if (result?.success && !result.loading) cbsReadPrefs(result);
      const failed = cbsLastDetection;
      const notifyError = () => cbsSignalError(failed, revision).catch(() => 'none').then(() => cbsRestoreSaved(revision, null)).catch(() => 0);
      showFloatingPanel(result);
      if (result?.loading && !cbsPrefs.answerBox) {
        // No box to show a timeout in: a request that never comes back still counts as an error.
        cbsPanelDeadline = setTimeout(() => { if (revision === cbsTypingRevision) void notifyError(); }, 35000);
      }
      if (result?.success && !result.loading && result.answer) {
        if (result.questionKey) cbsAnsweredQuestions.add(result.questionKey);
        void (async () => {
          let autoSelect;
          try { autoSelect = await applyAnswerToPage(result, revision); }
          catch { autoSelect = { done: false, message: 'Could not enter the answer. Please copy it from the panel.' }; }
          if (revision !== cbsTypingRevision) return;
          // The answer came back but could not be put on the page: with the box hidden, signal that too.
          if (!autoSelect.done) { try { void chrome.runtime.sendMessage({ action: 'REPORT_ERROR', message: autoSelect.message || 'The answer could not be entered on the page.' }).catch(() => {}); } catch {} }
          if (!autoSelect.done) await cbsSignalError(failed, revision).catch(() => 'none');
          if (revision !== cbsTypingRevision) return;
          if (result.questionKey && (result.options || []).length) cbsSavedAnswers.set(result.questionKey, { answer: result.answer, options: result.options });
          showFloatingPanel({ ...result, autoSelect });
          const restored = await cbsRestoreSaved(revision, result.questionKey).catch(() => 0);
          if (restored && revision === cbsTypingRevision) showFloatingPanel({ ...result, autoSelect: { ...autoSelect, message: `${autoSelect.message} ${restored === 1 ? '1 changed answer was' : `${restored} changed answers were`} put back.` } });
        })();
      } else if (result && !result.success && !result.loading && !result.signInRequired) {
        // Nothing new to answer: still put back any saved answer that was changed.
        void notifyError();
      }
      sendResponse({ success: true });
      return true;
    }
    if (message.action === "ANALYZE_QUIZ") {
      cbsTypingRevision++;
      cbsPointerAnimation?.cancel();
      const result = analyzePage();
      chrome.storage.local.set({
        lastResult: result,
        lastError: result.success ? null : result.error
      });

      sendResponse(result);
    }

    return true;
  }
);

// Ctrl+Shift+2 on the page. Chrome only assigns the extension's own shortcut when it is first
// installed and free, so the page listens for the keys as well.
document.addEventListener('keydown', event => {
  if (!event.isTrusted || event.repeat || !event.shiftKey || event.altKey || !(event.ctrlKey || event.metaKey) || event.code !== 'Digit2') return;
  event.preventDefault();
  event.stopPropagation();
  try { void chrome.runtime.sendMessage({ action: 'SOLVE_SHORTCUT' }).catch(() => {}); } catch { /* The extension was reloaded; reloading the page restores it. */ }
}, true);

// A person changed an already answered choice: keep the correct saved choice selected.
document.addEventListener('change', event => {
  if (!event.isTrusted || !cbsIsChoiceInput(event.target) || !cbsSavedAnswers.size) return;
  void cbsRestoreSaved(cbsTypingRevision, null).catch(() => 0);
}, true);
