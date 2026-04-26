export const TIER_IDS = ["hot", "top", "elite", "npc", "flop"] as const;
const MAX_BOARD_TITLE_LENGTH = 36;
const MAX_ITEM_TITLE_LENGTH = 28;

export type TierId = (typeof TIER_IDS)[number];
export type CollectionId = TierId | "pool";

export interface RankItem {
  id: string;
  title: string;
  imageDataUrl?: string;
}

export interface Tier {
  id: TierId;
  label: string;
  color: string;
  textColor: string;
  items: RankItem[];
}

export interface BoardState {
  title: string;
  tiers: Tier[];
  pool: RankItem[];
}

const TIER_DEFINITIONS: Array<Omit<Tier, "items">> = [
  { id: "hot", label: "夯", color: "#f50808", textColor: "#020202" },
  { id: "top", label: "顶级", color: "#ffd10a", textColor: "#020202" },
  { id: "elite", label: "人上人", color: "#fff900", textColor: "#020202" },
  { id: "npc", label: "NPC", color: "#fff4cf", textColor: "#020202" },
  { id: "flop", label: "拉", color: "#f4f4f4", textColor: "#020202" }
];

export function createInitialBoard(): BoardState {
  return {
    title: "从夯到拉排行榜",
    tiers: TIER_DEFINITIONS.map((tier) => ({ ...tier, items: [] })),
    pool: []
  };
}

export function createItem(title: string, imageDataUrl?: string): RankItem {
  return {
    id:
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    title: normalizeText(title, MAX_ITEM_TITLE_LENGTH),
    imageDataUrl
  };
}

export function moveItem(
  board: BoardState,
  itemId: string,
  targetCollectionId: CollectionId,
  targetIndex: number
): BoardState {
  const next = cloneBoard(board);
  const found = removeItem(next, itemId);

  if (!found) {
    return board;
  }

  const target = getCollection(next, targetCollectionId);
  const insertionIndex = clamp(targetIndex, 0, target.length);
  target.splice(insertionIndex, 0, found);

  return next;
}

export function deleteItem(board: BoardState, itemId: string): BoardState {
  const next = cloneBoard(board);
  removeItem(next, itemId);
  return next;
}

export function normalizeBoard(candidate: unknown): BoardState | null {
  if (!candidate || typeof candidate !== "object") {
    return null;
  }

  const maybeBoard = candidate as Partial<BoardState>;
  if (typeof maybeBoard.title !== "string" || !Array.isArray(maybeBoard.tiers)) {
    return null;
  }

  const initial = createInitialBoard();
  const seenItemIds = new Set<string>();
  const pool = sanitizeItems(maybeBoard.pool, seenItemIds);
  const tiers = initial.tiers.map((tier) => {
    const savedTier = maybeBoard.tiers?.find((entry) => entry.id === tier.id);
    return {
      ...tier,
      items: sanitizeItems(savedTier?.items, seenItemIds)
    };
  });

  return {
    title: normalizeText(maybeBoard.title, MAX_BOARD_TITLE_LENGTH) || initial.title,
    tiers,
    pool
  };
}

function cloneBoard(board: BoardState): BoardState {
  return {
    title: board.title,
    tiers: board.tiers.map((tier) => ({
      ...tier,
      items: tier.items.map((item) => ({ ...item }))
    })),
    pool: board.pool.map((item) => ({ ...item }))
  };
}

function removeItem(board: BoardState, itemId: string): RankItem | null {
  const collections = [board.pool, ...board.tiers.map((tier) => tier.items)];

  for (const collection of collections) {
    const index = collection.findIndex((item) => item.id === itemId);
    if (index >= 0) {
      return collection.splice(index, 1)[0];
    }
  }

  return null;
}

export function getCollection(board: BoardState, collectionId: CollectionId): RankItem[] {
  if (collectionId === "pool") {
    return board.pool;
  }

  const tier = board.tiers.find((entry) => entry.id === collectionId);
  if (!tier) {
    throw new Error(`Unknown collection: ${collectionId}`);
  }

  return tier.items;
}

function sanitizeItems(value: unknown, seenItemIds = new Set<string>()): RankItem[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .filter((item): item is RankItem => {
      if (!item || typeof item !== "object") {
        return false;
      }
      const candidate = item as Partial<RankItem>;
      if (typeof candidate.id !== "string" || typeof candidate.title !== "string") {
        return false;
      }

      const hasTitle = candidate.title.trim().length > 0;
      const hasImage = isValidImageDataUrl(candidate.imageDataUrl);

      return hasTitle || hasImage;
    })
    .filter((item) => {
      if (seenItemIds.has(item.id)) {
        return false;
      }
      seenItemIds.add(item.id);
      return true;
    })
    .map((item) => ({
      id: item.id,
      title: normalizeText(item.title, MAX_ITEM_TITLE_LENGTH),
      imageDataUrl: isValidImageDataUrl(item.imageDataUrl)
        ? item.imageDataUrl.trim()
        : undefined
    }));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

function isValidImageDataUrl(value: unknown): value is string {
  return typeof value === "string" && /^data:image\//i.test(value.trim());
}

function normalizeText(value: string, maxLength: number): string {
  return value.trim().slice(0, maxLength);
}
