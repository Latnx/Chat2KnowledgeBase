/**
 * Session Splitter — time-gap based conversation session segmentation.
 *
 * Splits a flat array of timestamped messages into multiple session arrays
 * based on configurable time gaps between consecutive messages.
 *
 * Primary use case: splitting imported chat logs (WeChat, WhatsApp, etc.)
 * into individual conversation sessions.
 */

import type { ExtractedMessage } from '../shared/types';

// ---------------------------------------------------------------------------
// Configuration
// ---------------------------------------------------------------------------

/** Configuration options for time-gap session splitting. */
export interface SessionGapOptions {
  /** Maximum gap in minutes between consecutive messages within the same session. */
  gapMinutes: number;
  /** Minimum number of messages required for a session.
   * Sessions below this threshold are merged into the preceding session. */
  minMessagesPerSession: number;
  /** If true, consecutive messages from the same speaker (role) within a session
   * are merged into a single message. */
  mergeSameSpeaker: boolean;
}

const DEFAULT_OPTIONS: SessionGapOptions = {
  gapMinutes: 30,
  minMessagesPerSession: 2,
  mergeSameSpeaker: true,
};

// ---------------------------------------------------------------------------
// Timestamp helpers
// ---------------------------------------------------------------------------

/**
 * Attempts to parse a value as an epoch-millisecond timestamp.
 * Handles ISO-8601 strings, epoch-millisecond numeric strings, and any other
 * format accepted by the `Date` constructor.
 *
 * Returns `NaN` when the value is not a valid timestamp.
 */
function parseTimestamp(ts: unknown): number {
  if (!ts || typeof ts !== 'string') return NaN;

  // Pure-numeric string → treat as epoch milliseconds
  if (/^\d+$/.test(ts)) {
    const num = Number(ts);
    if (!isNaN(num)) return num;
  }

  return new Date(ts).getTime();
}

// ---------------------------------------------------------------------------
// Same-speaker merging
// ---------------------------------------------------------------------------

/**
 * Within a single session, merges consecutive messages that share the same
 * role. Merged content is joined with a double-newline separator; the later
 * timestamp is preserved; optional fields (`model`, `thinkingContent`,
 * `toolCalls`) are inherited from the most recent message where available.
 */
function mergeSameSpeakerInSession(session: ExtractedMessage[]): ExtractedMessage[] {
  if (session.length <= 1) return [...session];

  const first = session[0]!;
  const merged: ExtractedMessage[] = [];
  let current: ExtractedMessage = { ...first, toolCalls: first.toolCalls ? [...first.toolCalls] : undefined };

  for (let i = 1; i < session.length; i++) {
    const next = session[i]!;
    if (current.role === next.role) {
      const mergedThinking =
        current.thinkingContent || next.thinkingContent
          ? [current.thinkingContent, next.thinkingContent].filter(Boolean).join('\n\n') || undefined
          : undefined;

      current = {
        role: next.role,
        content: `${current.content}\n\n${next.content}`,
        timestamp: next.timestamp ?? current.timestamp,
        model: next.model ?? current.model,
        thinkingContent: mergedThinking,
        toolCalls: [...(current.toolCalls ?? []), ...(next.toolCalls ?? [])],
      };
    } else {
      merged.push(current);
      current = { ...next, toolCalls: next.toolCalls ? [...next.toolCalls] : undefined };
    }
  }
  merged.push(current);

  return merged;
}

// ---------------------------------------------------------------------------
// Public API
// ---------------------------------------------------------------------------

/**
 * Splits an array of timestamped messages into multiple session arrays based
 * on configurable time gaps between consecutive messages.
 *
 * ## Algorithm
 *
 * 1. **Sort** — Messages are sorted chronologically by timestamp. Entries
 *    without a valid timestamp are placed last, preserving their relative
 *    original order.
 * 2. **Split** — Walk the sorted list; when the gap between two consecutive
 *    messages (both of which have valid timestamps) exceeds `gapMinutes`, a
 *    new session is started.
 * 3. **Merge tiny sessions** — Sessions whose message count falls below
 *    `minMessagesPerSession` are appended to the preceding session (if one
 *    exists).
 * 4. **Merge same speaker** — If `mergeSameSpeaker` is enabled, consecutive
 *    messages with the same role inside each session are merged into one.
 *
 * @param messages - The array of messages to segment into sessions.
 * @param options  - Partial configuration; unspecified fields use defaults.
 * @returns An array of session arrays. Each session is an `ExtractedMessage[]`.
 *
 * @example
 * ```ts
 * // Use a 60-minute gap threshold
 * const sessions = splitByTimeGap(messages, { gapMinutes: 60 });
 *
 * // Each session = one conversation
 * for (const session of sessions) {
 *   console.log(`Session with ${session.length} messages`);
 * }
 * ```
 */
export function splitByTimeGap(
  messages: ExtractedMessage[],
  options?: Partial<SessionGapOptions>,
): ExtractedMessage[][] {
  const opts: SessionGapOptions = { ...DEFAULT_OPTIONS, ...options };

  // ---- edge cases ---------------------------------------------------------

  if (messages.length === 0) return [];
  if (messages.length === 1) {
    const session = opts.mergeSameSpeaker
      ? mergeSameSpeakerInSession([messages[0]!])
      : [messages[0]!];
    return [session];
  }

  // ---- step 1: sort by timestamp ------------------------------------------
  //
  // Messages with valid timestamps are sorted chronologically. Messages
  // missing timestamps go to the tail, preserving their original offset
  // relative to each other.

  const indexed: { msg: ExtractedMessage; origIndex: number }[] = messages.map(
    (msg, i) => ({ msg, origIndex: i }),
  );

  indexed.sort((a, b) => {
    const aMs = parseTimestamp(a.msg.timestamp);
    const bMs = parseTimestamp(b.msg.timestamp);
    const aValid = !isNaN(aMs);
    const bValid = !isNaN(bMs);

    if (aValid && bValid) return aMs - bMs;
    if (aValid) return -1; // a has timestamp, b does not → a first
    if (bValid) return 1;  // b has timestamp, a does not → b first
    return a.origIndex - b.origIndex; // neither has timestamp → original order
  });

  const sorted: ExtractedMessage[] = indexed.map(({ msg }) => msg);

  // ---- step 2: walk and split by time gap --------------------------------

  const sessions: ExtractedMessage[][] = [];
  let currentSession: ExtractedMessage[] = [sorted[0]!];

  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1]!;
    const curr = sorted[i]!;

    const prevMs = parseTimestamp(prev.timestamp);
    const currMs = parseTimestamp(curr.timestamp);

    if (!isNaN(prevMs) && !isNaN(currMs)) {
      const gapMinutes = (currMs - prevMs) / (1000 * 60);
      if (gapMinutes > opts.gapMinutes) {
        sessions.push(currentSession);
        currentSession = [];
      }
    }

    currentSession.push(curr);
  }

  if (currentSession.length > 0) {
    sessions.push(currentSession);
  }

  // ---- step 3: merge tiny sessions into previous -------------------------

  const mergedSessions: ExtractedMessage[][] = [];
  for (const session of sessions) {
    if (session.length < opts.minMessagesPerSession && mergedSessions.length > 0) {
      mergedSessions[mergedSessions.length - 1]!.push(...session);
    } else {
      mergedSessions.push(session);
    }
  }

  // ---- step 4: optionally merge same-speaker within each session ---------

  if (opts.mergeSameSpeaker) {
    return mergedSessions.map((session) => mergeSameSpeakerInSession(session));
  }

  return mergedSessions;
}
