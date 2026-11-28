// Leitner-box spaced repetition. Box 0 = new; a correct review moves a sign up one box
// (longer interval), a miss drops it back to box 1.

export interface CardState {
  box: number; // 0..5
  due: number; // epoch ms
  seen: number;
  correct: number;
}

export const INTERVALS_MS = [0, 60_000, 10 * 60_000, 24 * 3_600_000, 3 * 24 * 3_600_000, 7 * 24 * 3_600_000];
export const MASTERED_BOX = 4;

export const newCard = (): CardState => ({ box: 0, due: 0, seen: 0, correct: 0 });

export function review(card: CardState, ok: boolean, now: number): CardState {
  const box = ok ? Math.min(5, card.box + 1) : 1;
  return { box, due: now + INTERVALS_MS[box], seen: card.seen + 1, correct: card.correct + (ok ? 1 : 0) };
}

/** Due cards first (most overdue first), then unseen cards in curriculum order. */
export function queue(ids: string[], cards: Record<string, CardState>, now: number, size = 10): string[] {
  const due = ids
    .filter((id) => cards[id] && cards[id].box > 0 && cards[id].due <= now)
    .sort((a, b) => cards[a].due - cards[b].due);
  const fresh = ids.filter((id) => !cards[id] || cards[id].box === 0);
  return [...due, ...fresh].slice(0, size);
}
