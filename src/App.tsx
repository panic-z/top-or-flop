import { ChangeEvent, FormEvent, useEffect, useMemo, useRef, useState } from "react";
import {
  closestCenter,
  DndContext,
  DragEndEvent,
  DragOverlay,
  DragStartEvent,
  PointerSensor,
  useDroppable,
  useSensor,
  useSensors
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  rectSortingStrategy
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { Download, ImagePlus, Plus, Trash2 } from "lucide-react";
import { toPng } from "html-to-image";
import {
  BoardState,
  CollectionId,
  RankItem,
  createInitialBoard,
  createItem,
  deleteItem,
  getCollection,
  moveItem,
  normalizeBoard
} from "./lib/board";

const STORAGE_KEY = "top-or-flop-board";
const DRAG_PREFIX = "item:";

function loadBoard(): BoardState {
  const initial = createInitialBoard();

  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (!stored) {
      return initial;
    }

    return normalizeBoard(JSON.parse(stored)) ?? initial;
  } catch {
    return initial;
  }
}

export function App() {
  const [board, setBoard] = useState<BoardState>(() => loadBoard());
  const [itemTitle, setItemTitle] = useState("");
  const [imageDataUrl, setImageDataUrl] = useState<string>();
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [storageWarning, setStorageWarning] = useState("");
  const [exportWarning, setExportWarning] = useState("");
  const [imageWarning, setImageWarning] = useState("");
  const exportRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: { distance: 6 }
    })
  );

  const activeItem = useMemo(
    () => findItem(board, activeItemId),
    [activeItemId, board]
  );

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(board));
      setStorageWarning("");
    } catch {
      setStorageWarning("浏览器存储空间不足，当前榜单可能无法自动保存。");
    }
  }, [board]);

  function handleTitleChange(event: ChangeEvent<HTMLInputElement>) {
    setBoard((current) => ({ ...current, title: event.target.value }));
  }

  function handleImageChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) {
      return;
    }

    setImageWarning("");
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") {
        setImageDataUrl(reader.result);
      }
    };
    reader.onerror = () => {
      clearSelectedImage();
      setImageWarning("图片读取失败，请换一张图片重试。");
    };
    reader.readAsDataURL(file);
  }

  function handleAddItem(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmedTitle = itemTitle.trim();
    if (!trimmedTitle && !imageDataUrl) {
      return;
    }

    setBoard((current) => ({
      ...current,
      pool: [...current.pool, createItem(trimmedTitle, imageDataUrl)]
    }));
    setItemTitle("");
    setImageWarning("");
    clearSelectedImage();
  }

  function clearSelectedImage() {
    setImageDataUrl(undefined);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  }

  function handleDragStart(event: DragStartEvent) {
    setActiveItemId(readItemId(String(event.active.id)));
  }

  function handleDragEnd(event: DragEndEvent) {
    const itemId = readItemId(String(event.active.id));
    const overId = event.over ? String(event.over.id) : null;
    setActiveItemId(null);

    if (!itemId || !overId) {
      return;
    }

    const target = resolveDropTarget(board, overId);
    if (!target) {
      return;
    }

    setBoard((current) => moveItem(current, itemId, target.collectionId, target.index));
  }

  async function handleExport() {
    const exportNode = exportRef.current;
    if (!exportNode) {
      return;
    }

    setIsExporting(true);
    setExportWarning("");
    exportNode.classList.add("is-exporting");
    try {
      const dataUrl = await toPng(exportNode, {
        cacheBust: true,
        pixelRatio: 2,
        backgroundColor: "#000000"
      });
      const link = document.createElement("a");
      link.href = dataUrl;
      link.download = `${safeFilename(board.title)}.png`;
      link.click();
    } catch {
      setExportWarning("导出失败，请稍后重试或使用浏览器截图。");
    } finally {
      exportNode.classList.remove("is-exporting");
      setIsExporting(false);
    }
  }

  return (
    <main className="app-shell">
      <section className="toolbar" aria-label="榜单编辑工具">
        <div className="title-editor">
          <label htmlFor="board-title">榜单标题</label>
          <input
            id="board-title"
            value={board.title}
            onChange={handleTitleChange}
            maxLength={36}
          />
        </div>

        <button className="primary-action" onClick={handleExport} disabled={isExporting}>
          <Download aria-hidden="true" size={18} />
          {isExporting ? "导出中" : "导出 PNG"}
        </button>
      </section>

      {storageWarning || exportWarning || imageWarning ? (
        <div className="status-stack" role="status">
          {[storageWarning, exportWarning, imageWarning].filter(Boolean).map((message) => (
            <div className="status-message" key={message}>
              {message}
            </div>
          ))}
        </div>
      ) : null}

      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragStart={handleDragStart}
        onDragEnd={handleDragEnd}
        onDragCancel={() => setActiveItemId(null)}
      >
        <div className="export-frame" ref={exportRef}>
          <h1>{board.title || "从夯到拉排行榜"}</h1>
          <div className="tier-board" aria-label="从夯到拉排行榜">
            {board.tiers.map((tier) => (
              <TierRow
                key={tier.id}
                collectionId={tier.id}
                label={tier.label}
                color={tier.color}
                textColor={tier.textColor}
                items={tier.items}
                onDelete={(itemId) => setBoard((current) => deleteItem(current, itemId))}
              />
            ))}
          </div>
        </div>

        <section className="creator-panel" aria-label="添加候选条目">
          <form className="item-form" onSubmit={handleAddItem}>
            <input
              aria-label="条目名称"
              placeholder="添加一个候选，例如：冰美式、某部电影、今天的午饭"
              value={itemTitle}
              onChange={(event) => setItemTitle(event.target.value)}
              maxLength={28}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="file-input"
              onChange={handleImageChange}
              aria-label="上传条目图片"
            />
            <button
              className="icon-button"
              type="button"
              title="选择图片"
              onClick={() => fileInputRef.current?.click()}
            >
              <ImagePlus aria-hidden="true" size={18} />
            </button>
            <button className="add-button" type="submit">
              <Plus aria-hidden="true" size={18} />
              添加
            </button>
          </form>
          {imageDataUrl ? (
            <div className="pending-image">
              <img src={imageDataUrl} alt="" />
              <span>图片已选择</span>
              <button type="button" onClick={clearSelectedImage}>
                移除
              </button>
            </div>
          ) : null}
        </section>

        <Pool
          items={board.pool}
          onDelete={(itemId) => setBoard((current) => deleteItem(current, itemId))}
        />

        <DragOverlay>
          {activeItem ? <ItemCard item={activeItem} isOverlay /> : null}
        </DragOverlay>
      </DndContext>
    </main>
  );
}

interface TierRowProps {
  collectionId: CollectionId;
  label: string;
  color: string;
  textColor: string;
  items: RankItem[];
  onDelete: (itemId: string) => void;
}

function TierRow({
  collectionId,
  label,
  color,
  textColor,
  items,
  onDelete
}: TierRowProps) {
  const { setNodeRef, isOver } = useDroppable({ id: collectionId });

  return (
    <div className="tier-row">
      <div className="tier-label" style={{ background: color, color: textColor }}>
        {label}
      </div>
      <SortableContext
        id={collectionId}
        items={items.map((item) => draggableId(item.id))}
        strategy={rectSortingStrategy}
      >
        <div
          ref={setNodeRef}
          className={`tier-dropzone ${isOver ? "is-over" : ""}`}
          data-empty={items.length === 0}
        >
          {items.map((item) => (
            <SortableItem key={item.id} item={item} onDelete={onDelete} />
          ))}
        </div>
      </SortableContext>
    </div>
  );
}

interface PoolProps {
  items: RankItem[];
  onDelete: (itemId: string) => void;
}

function Pool({ items, onDelete }: PoolProps) {
  const { setNodeRef, isOver } = useDroppable({ id: "pool" });

  return (
    <section className="pool-section" aria-label="候选池">
      <div className="section-heading">
        <h2>候选池</h2>
        <span>{items.length} 个待分档</span>
      </div>
      <SortableContext
        id="pool"
        items={items.map((item) => draggableId(item.id))}
        strategy={rectSortingStrategy}
      >
        <div
          ref={setNodeRef}
          className={`pool-dropzone ${isOver ? "is-over" : ""}`}
          data-empty={items.length === 0}
        >
          {items.map((item) => (
            <SortableItem key={item.id} item={item} onDelete={onDelete} />
          ))}
        </div>
      </SortableContext>
    </section>
  );
}

interface SortableItemProps {
  item: RankItem;
  onDelete: (itemId: string) => void;
}

function SortableItem({ item, onDelete }: SortableItemProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging
  } = useSortable({ id: draggableId(item.id) });

  return (
    <div
      ref={setNodeRef}
      className={`item-card ${isDragging ? "is-dragging" : ""}`}
      style={{ transform: CSS.Transform.toString(transform), transition }}
      {...attributes}
      {...listeners}
    >
      <ItemCard item={item} onDelete={onDelete} />
    </div>
  );
}

function ItemCard({
  item,
  onDelete,
  isOverlay = false
}: {
  item: RankItem;
  onDelete?: (itemId: string) => void;
  isOverlay?: boolean;
}) {
  const hasTitle = item.title.trim().length > 0;
  const cardClassName = [
    "item-card-inner",
    item.imageDataUrl ? "has-image" : "",
    item.imageDataUrl && !hasTitle ? "image-only" : "",
    isOverlay ? "overlay" : ""
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={cardClassName}>
      {item.imageDataUrl ? (
        <img className="item-image" src={item.imageDataUrl} alt="" />
      ) : null}
      {hasTitle ? <span className="item-title">{item.title}</span> : null}
      {onDelete ? (
        <button
          type="button"
          className="delete-button"
          title="删除条目"
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            onDelete(item.id);
          }}
        >
          <Trash2 aria-hidden="true" size={14} />
        </button>
      ) : null}
    </div>
  );
}

function resolveDropTarget(
  board: BoardState,
  overId: string
): { collectionId: CollectionId; index: number } | null {
  if (overId === "pool" || board.tiers.some((tier) => tier.id === overId)) {
    const collectionId = overId as CollectionId;
    return { collectionId, index: getCollection(board, collectionId).length };
  }

  const overItemId = readItemId(overId);
  if (!overItemId) {
    return null;
  }

  const location = findItemLocation(board, overItemId);
  return location ? { collectionId: location.collectionId, index: location.index } : null;
}

function findItem(board: BoardState, itemId: string | null): RankItem | null {
  if (!itemId) {
    return null;
  }

  return (
    board.pool.find((item) => item.id === itemId) ??
    board.tiers.flatMap((tier) => tier.items).find((item) => item.id === itemId) ??
    null
  );
}

function findItemLocation(
  board: BoardState,
  itemId: string
): { collectionId: CollectionId; index: number } | null {
  const poolIndex = board.pool.findIndex((item) => item.id === itemId);
  if (poolIndex >= 0) {
    return { collectionId: "pool", index: poolIndex };
  }

  for (const tier of board.tiers) {
    const index = tier.items.findIndex((item) => item.id === itemId);
    if (index >= 0) {
      return { collectionId: tier.id, index };
    }
  }

  return null;
}

function draggableId(itemId: string) {
  return `${DRAG_PREFIX}${itemId}`;
}

function readItemId(id: string) {
  return id.startsWith(DRAG_PREFIX) ? id.slice(DRAG_PREFIX.length) : null;
}

function safeFilename(title: string) {
  const trimmed = title.trim().replace(/[\\/:*?"<>|]/g, "-");
  return trimmed || "从夯到拉排行榜";
}
