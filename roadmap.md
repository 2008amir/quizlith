# Current work

## Essay answer-box scrolling
- [x] Follow the end of the answer inside textareas, rich-text boxes and single-line inputs without scrolling the whole page.
- [x] All 236 tests passed; Chromium verified every typed character, newlines and instant entry keep the last line visible. Extension 1.9.13 packaged; actual exam-site check needs the owner's installed extension.

## Cursor appearance and examination rules
- [x] Follow page cursor styles throughout movement and at the answer, including hand, text, prohibited and custom images. Chromium verified appearance changes and real-mouse restoration; native OS cursor artwork cannot be read by extensions.
- [x] Apply uploaded examination command-word rules to all shared AI answer paths; exact objective options and brief-mode rules retained. Existing history unchanged.
- [x] All 230 regression tests passed; Chromium checked hand/text/prohibited cursors, live style changes and pointer restoration. Extension 1.9.11 packaged. Actual installed extension and live model compliance need the owner's check.

## Extension counts and shared sign-in
- [x] Aligned Answers count columns; disabled objective movement uses reference direct-click selection.
- [x] Published cookies shared; website sign-in status refreshes on account notices and focus. Browser checks exercised sign-in and sign-out in both directions.
- [x] All 173 tests passed; Chromium checked counts and native/custom reference selection; extension 1.9.10 packaged. Native installed Chrome still needs the owner’s check.

## Exam focus and objective-only cursor
- [x] Keep selection focus on the exam keyboard surface when provided.
- [x] Essay arrow always enabled; popup and website clarify the objective-only switch.
- [x] All 163 tests and Chromium simulations passed; extension 1.9.9 packaged and build OK. Real exam site verification waits for the owner’s Chrome test.

## Keyboard-ready objective selection
- [x] Remove manual answer-count reload while keeping automatic updates.
- [x] Press native and custom choices normally and retain exam keyboard focus.
- [x] Regression tests and Chromium simulations verify native/custom selection, immediate N navigation and automatic counts; extension 1.9.8 packaged. Real exam compatibility still requires the owner's Chrome check.

## Complete essay answers
- [x] Strengthen shared essay instructions and allow enough output for all requested parts, including extension shortcuts.
- [x] Both provider formats covered by regression tests; 108 tests passed. Real Test-page answers to both owner examples reviewed: separate noun explanations and an ordered Krebs-cycle explanation.

## Original in-app sign-in
- [x] App-owned email/password accounts in Lovable Cloud, encrypted HTTP-only sessions, session revocation and atomic password-check attempt limits.
- [x] Original website login and signup appearance with password visibility, display name and referral fields; hosted sign-in unused.
- [x] Original change-password controls and reset screen restored. Passwords require eight characters; no leaked-password or strength list.
- [x] Private member operations use verified app sessions; private tables are inaccessible to browser Cloud clients and old hosted-login accounts.
- [x] Extension password login restored; real-server browser simulation of signup, login and sign-out passed. Download 1.9.1 rebuilt.
- [x] Website checks passed: signup, login, reload, password change, saved preferences, logout, signed-out isolation and mobile login.
- [ ] Google login: owner chose email/password first; requires own Google credentials later.
- [ ] Reset email sending: requires the owner's verified sending domain; forms report this instead of claiming an email was sent.
- [ ] Installed Chrome extension check: needs the user's browser; simulation is not native installation.
- [ ] Extension published address: waits for publishing.

## Other owner-dependent work
- [ ] Configure payments only when requested.
- [ ] Owner review of drafted privacy policy and terms.
- [ ] Investigate remaining wrong answers after full questions and correct answers are supplied.

Gemini key is configured; answer-generation behaviour was not changed or exercised in this sign-in request.

## Website and extension refresh
- [x] Website-only AI selection enforced for both answer paths; real AI answer saved by extension simulation and visible in website history.
- [x] Teal website redesign, boxed page introductions, cleaner navigation; personal identity strip removed.
- [x] Matching extension redesign without model selector; 1.9.2 download packaged and inspected.
- [x] All 101 tests passed; desktop/mobile pages, saved model, shared history, login, reset introduction and dark dashboard checked.

## Quizlith update
- [x] Rename visible branding and add matching website/extension logo.
- [x] Enable human-like essay display on Test and increase typing speed by 1.3×.
- [x] Real Test-page essay typing, pause/resume/instant display and mobile branding verified; 104 tests passed; extension 1.9.3 packaged.

## Interactive usage chart
- [x] Replace stacked bars with colored straight-line series and a draggable date marker on both chart locations.
- [x] Add 7/14/30-day and All/Refer/Test/Daily/Subscription filters with URL state.
- [x] 116 tests passed; populated chart totals, pointer dragging, keyboard dates, filters, reload persistence and desktop/mobile layouts checked. Temporary test account and usage removed.

## Typing and multi-question flow
- [x] Website speed selector and shared saved typing pace: confirmed 1/1.5/2/2.5/3× levels, default 2 Beginner at the current pace.
- [x] Answer numbered page questions one at a time, advancing only after a successful answer.
- [x] Smooth on-page arrow after the answer arrives; move to the objective choice before selecting, or to the essay input before focusing its caret and typing.
- [x] 131 tests passed; saved speed/reload, visibility, real essay at Legend, curved pointer motion, objective selection and essay focus/caret verified in browser simulations. Extension 1.9.4 packaged; temporary test account removed. Native Chrome installation still requires the owner's browser.

## Admin panel
- [x] Protected admin access for confirmed existing account 87654321@gmail.com; signed-out and regular members denied.
- [x] Separate admin navigation and daily/weekly/monthly user activity charts.
- [x] Editable billing plans, price saves, features and add-billing control.
- [x] Manual wallet ledger with credits/debits, monthly balances and transaction details; automatic purchase inflows wait for payment-method setup.
- [x] Premium/free users with available answers, last activity and ascending purchase order.
- [x] Daily/month, weekly/year and monthly/year purchase chart and table.
- [x] Admin regression tests and desktop/mobile checks passed; billing persistence/sync, nonzero purchase totals, premium order, wallet math and actual 1.9.4 ZIP download verified. Temporary test data removed.

- [ ] Automatic verified purchase inflows: waits for the owner to configure the purchase method.
- [x] Admin Extension page with the current updated ZIP download and update instructions.

## Admin inbox and support
- [ ] Suggestions (Contacts page messages, confirmed) and Left complaints pages with unread counts and Mark as read.
- [ ] Per-member support chatrooms with attachments; Support page in the member menu.
- [ ] Tests and browser checks.

## Extension shortcut and popup request
- [x] Ctrl+Shift+2 page listener and duplicate-press protection.
- [x] Single-question repeats, numbered sequence and restoration of changed saved options.
- [x] Popup reduced to 336px with separate Question view, History link and compact header/counts.
- [x] Shared human typing, speed and moving-arrow settings, including website control.
- [x] Browser simulation verified trusted Ctrl+Shift+2, first/next questions, immediate correction, repeat requests, 336px layout, Question/Back, History and settings; 1.9.7 ZIP rebuilt. Native installation still waits on the owner’s browser.
