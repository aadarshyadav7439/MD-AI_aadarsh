# Testing evidence

## Automated (`npm test`): 16 passing
Run on a real MongoDB 8 server (`TEST_MONGODB_URI=... npm test`, or a temporary one started automatically). The AI service is faked.

- Setup: topic coverage, imported questions, invalid input, duplicate create requests
- Flow: answer, repeated save, skip, end early, evaluate, reload
- **Failure/recovery:** evaluation fails, answers survive, retry succeeds
- **Failure/recovery:** transcription fails, then the same audio succeeds
- Concurrent evaluation requests
- Gemini client: retry and fallback, no retry on bad key, quota message
- Scoring: weights, clamping, not-evaluable cases, made-up evidence removed

## Browser (Playwright, Chromium, 390px wide, fake microphone, `MOCK_AI=true`)
- Setup, record, transcript, draft survives refresh, submit (double click), skip, report
- Network offline during submit: error shown, retry succeeds
- Report and history persist after reload; no horizontal scroll
- Microphone permission denied (simulated): guidance shown

## Manual checks still to do before submitting
- [ yes] `npm run check:ai` with a real key
- [ pass] Real voice answer in Chrome, transcript is accurate
- [ pass] Question is audible; "Repeat question" works
- [ pass] Block the microphone in browser settings and confirm the message
- [ pass] Full interview on the deployed URL in a private window, and on a phone
