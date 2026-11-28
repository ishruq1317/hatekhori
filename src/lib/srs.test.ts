import { describe, expect, it } from "vitest";
import { INTERVALS_MS, newCard, queue, review } from "./srs";

describe("Leitner spaced repetition", () => {
  it("promotes on success and resets to box 1 on a miss", () => {
    let c = review(newCard(), true, 0);
    expect(c.box).toBe(1);
    c = review(c, true, 0);
    expect(c.box).toBe(2);
    expect(c.due).toBe(INTERVALS_MS[2]);
    c = review(c, false, 100);
    expect(c).toMatchObject({ box: 1, seen: 3, correct: 2 });
  });

  it("caps at box 5", () => {
    let c = newCard();
    for (let i = 0; i < 9; i++) c = review(c, true, 0);
    expect(c.box).toBe(5);
  });

  it("queues overdue cards first, then new ones in curriculum order", () => {
    const cards = {
      b: { box: 2, due: 50, seen: 2, correct: 2 },
      c: { box: 3, due: 10, seen: 3, correct: 3 },
      d: { box: 4, due: 9999, seen: 4, correct: 4 }, // not due yet
    };
    expect(queue(["a", "b", "c", "d", "e"], cards, 100, 10)).toEqual(["c", "b", "a", "e"]);
    expect(queue(["a", "b", "c", "d", "e"], cards, 100, 2)).toEqual(["c", "b"]);
  });
});
