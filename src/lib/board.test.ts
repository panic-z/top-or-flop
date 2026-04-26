import { describe, expect, it } from "vitest";
import {
  createItem,
  createInitialBoard,
  deleteItem,
  moveItem,
  normalizeBoard,
  TIER_IDS
} from "./board";

describe("board state", () => {
  it("creates the fixed top-to-flop tier board", () => {
    const board = createInitialBoard();

    expect(board.title).toBe("从夯到拉排行榜");
    expect(board.tiers.map((tier) => tier.label)).toEqual([
      "夯",
      "顶级",
      "人上人",
      "NPC",
      "拉"
    ]);
    expect(board.pool).toEqual([]);
  });

  it("moves an item from the pool into a tier", () => {
    const item = createItem("奶茶");
    const board = {
      ...createInitialBoard(),
      pool: [item]
    };

    const next = moveItem(board, item.id, TIER_IDS[0], 0);

    expect(next.pool).toEqual([]);
    expect(next.tiers[0].items.map((entry) => entry.title)).toEqual(["奶茶"]);
  });

  it("reorders items inside a tier", () => {
    const a = createItem("A");
    const b = createItem("B");
    const c = createItem("C");
    const board = createInitialBoard();
    board.tiers[1].items = [a, b, c];

    const next = moveItem(board, c.id, TIER_IDS[1], 0);

    expect(next.tiers[1].items.map((entry) => entry.title)).toEqual([
      "C",
      "A",
      "B"
    ]);
  });

  it("deletes an item from any collection", () => {
    const doomed = createItem("要删除");
    const kept = createItem("留下");
    const board = createInitialBoard();
    board.pool = [doomed];
    board.tiers[2].items = [kept];

    const next = deleteItem(board, doomed.id);

    expect(next.pool).toEqual([]);
    expect(next.tiers[2].items).toEqual([kept]);
  });

  it("deduplicates item ids when normalizing saved board data", () => {
    const duplicated = createItem("重复");
    const board = {
      ...createInitialBoard(),
      pool: [duplicated],
      tiers: createInitialBoard().tiers.map((tier, index) => ({
        ...tier,
        items: index === 0 ? [duplicated] : []
      }))
    };

    const normalized = normalizeBoard(board);

    expect(normalized?.pool).toEqual([duplicated]);
    expect(normalized?.tiers[0].items).toEqual([]);
  });

  it("drops saved items that have no title and no image", () => {
    const blank = { id: "blank", title: "" };
    const validImageOnly = {
      id: "image-only",
      title: "",
      imageDataUrl: "data:image/png;base64,abc"
    };
    const validText = { id: "text-only", title: "还有内容" };
    const board = {
      ...createInitialBoard(),
      pool: [blank, validImageOnly, validText]
    };

    const normalized = normalizeBoard(board);

    expect(normalized?.pool).toEqual([validImageOnly, validText]);
  });

  it("drops invalid saved image data while preserving valid text", () => {
    const board = {
      ...createInitialBoard(),
      pool: [
        { id: "bad-image-only", title: "", imageDataUrl: "https://bad.example/a.png" },
        { id: "text-with-bad-image", title: "保留文字", imageDataUrl: "not-image-data" },
        { id: "good-image", title: "", imageDataUrl: "data:image/png;base64,abc" }
      ]
    };

    const normalized = normalizeBoard(board);

    expect(normalized?.pool).toEqual([
      { id: "text-with-bad-image", title: "保留文字", imageDataUrl: undefined },
      { id: "good-image", title: "", imageDataUrl: "data:image/png;base64,abc" }
    ]);
  });

  it("trims saved titles and falls back when the board title is blank", () => {
    const board = {
      ...createInitialBoard(),
      title: "   ",
      pool: [
        { id: "spaced-title", title: "  还行  " },
        { id: "blank-title-image", title: "   ", imageDataUrl: "data:image/png;base64,abc" }
      ]
    };

    const normalized = normalizeBoard(board);

    expect(normalized?.title).toBe("从夯到拉排行榜");
    expect(normalized?.pool).toEqual([
      { id: "spaced-title", title: "还行", imageDataUrl: undefined },
      { id: "blank-title-image", title: "", imageDataUrl: "data:image/png;base64,abc" }
    ]);
  });

  it("clamps saved titles to the same limits as the editor", () => {
    const board = {
      ...createInitialBoard(),
      title: "榜".repeat(80),
      pool: [{ id: "long-item", title: "很".repeat(80) }]
    };

    const normalized = normalizeBoard(board);

    expect(normalized?.title).toHaveLength(36);
    expect(normalized?.pool[0].title).toHaveLength(28);
  });
});
