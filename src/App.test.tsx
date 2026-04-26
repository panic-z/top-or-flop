import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "./App";

describe("App", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("renders the fixed tier labels", () => {
    render(<App />);

    expect(screen.getByText("夯")).toBeInTheDocument();
    expect(screen.getByText("顶级")).toBeInTheDocument();
    expect(screen.getByText("人上人")).toBeInTheDocument();
    expect(screen.getByText("NPC")).toBeInTheDocument();
    expect(screen.getByText("拉")).toBeInTheDocument();
  });

  it("adds a text item to the candidate pool", () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText("条目名称"), {
      target: { value: "冰美式" }
    });
    fireEvent.click(screen.getByRole("button", { name: /添加/ }));

    expect(screen.getByText("冰美式")).toBeInTheDocument();
    expect(screen.getByText("1 个待分档")).toBeInTheDocument();
  });

  it("saves title changes locally", () => {
    render(<App />);

    fireEvent.change(screen.getByLabelText("榜单标题"), {
      target: { value: "我的夯拉榜" }
    });

    expect(localStorage.getItem("top-or-flop-board")).toContain("我的夯拉榜");
  });

  it("uses an image-forward card style when an item has an image", () => {
    localStorage.setItem(
      "top-or-flop-board",
      JSON.stringify({
        title: "图片榜",
        tiers: [
          {
            id: "hot",
            label: "夯",
            color: "#f50808",
            textColor: "#020202",
            items: [
              {
                id: "item-with-image",
                title: "good one",
                imageDataUrl: "data:image/png;base64,abc"
              }
            ]
          },
          { id: "top", label: "顶级", color: "#ffd10a", textColor: "#020202", items: [] },
          { id: "elite", label: "人上人", color: "#fff900", textColor: "#020202", items: [] },
          { id: "npc", label: "NPC", color: "#fff4cf", textColor: "#020202", items: [] },
          { id: "flop", label: "拉", color: "#f4f4f4", textColor: "#020202", items: [] }
        ],
        pool: []
      })
    );

    render(<App />);

    const card = screen.getByText("good one").closest(".item-card-inner");

    expect(card).toHaveClass("has-image");
    expect(card?.querySelector(".item-image")).toBeInTheDocument();
  });

  it("renders image-only items without reserving text space", () => {
    localStorage.setItem(
      "top-or-flop-board",
      JSON.stringify({
        title: "纯图片榜",
        tiers: [
          {
            id: "hot",
            label: "夯",
            color: "#f50808",
            textColor: "#020202",
            items: [
              {
                id: "image-only",
                title: "",
                imageDataUrl: "data:image/png;base64,abc"
              }
            ]
          },
          { id: "top", label: "顶级", color: "#ffd10a", textColor: "#020202", items: [] },
          { id: "elite", label: "人上人", color: "#fff900", textColor: "#020202", items: [] },
          { id: "npc", label: "NPC", color: "#fff4cf", textColor: "#020202", items: [] },
          { id: "flop", label: "拉", color: "#f4f4f4", textColor: "#020202", items: [] }
        ],
        pool: []
      })
    );

    render(<App />);

    const image = document.querySelector(".item-image");
    const card = image?.closest(".item-card-inner");

    expect(card).toHaveClass("has-image", "image-only");
    expect(card?.querySelector(".item-title")).not.toBeInTheDocument();
  });

  it("adds an image-only item when no text is entered", async () => {
    render(<App />);

    const file = new File(["image"], "face.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("上传条目图片"), {
      target: { files: [file] }
    });

    await screen.findByText("图片已选择");
    fireEvent.click(screen.getByRole("button", { name: /添加/ }));

    await waitFor(() => {
      const stored = localStorage.getItem("top-or-flop-board");
      expect(stored).toContain("data:image/png");
      expect(stored).toContain('"title":""');
    });
    expect(screen.getByText("1 个待分档")).toBeInTheDocument();
    expect(document.querySelector(".item-card-inner.image-only")).toBeInTheDocument();
  });

  it("shows a storage warning instead of crashing when local save fails", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });

    render(<App />);

    fireEvent.change(screen.getByLabelText("榜单标题"), {
      target: { value: "超大图片榜" }
    });

    expect(await screen.findByText(/浏览器存储空间不足/)).toBeInTheDocument();
  });

  it("shows an export warning when PNG generation fails", async () => {
    const htmlToImage = await import("html-to-image");
    vi.spyOn(htmlToImage, "toPng").mockRejectedValue(new Error("export failed"));

    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /导出 PNG/ }));

    expect(await screen.findByText(/导出失败/)).toBeInTheDocument();
  });

  it("uses clean export mode while generating PNG", async () => {
    const htmlToImage = await import("html-to-image");
    vi.spyOn(htmlToImage, "toPng").mockImplementation(async (node) => {
      expect(node).toHaveClass("is-exporting");
      return "data:image/png;base64,ok";
    });

    render(<App />);

    fireEvent.click(screen.getByRole("button", { name: /导出 PNG/ }));

    await waitFor(() => {
      expect(htmlToImage.toPng).toHaveBeenCalled();
    });
    expect(document.querySelector(".export-frame")).not.toHaveClass("is-exporting");
  });

  it("ignores duplicate export clicks while one export is running", async () => {
    const htmlToImage = await import("html-to-image");
    let resolveExport: (value: string) => void = () => {};
    vi.spyOn(htmlToImage, "toPng").mockImplementation(
      () =>
        new Promise<string>((resolve) => {
          resolveExport = resolve;
        })
    );

    render(<App />);

    const exportButton = screen.getByRole("button", { name: /导出 PNG/ });
    fireEvent.click(exportButton);
    fireEvent.click(exportButton);

    expect(htmlToImage.toPng).toHaveBeenCalledTimes(1);
    resolveExport("data:image/png;base64,ok");
  });

  it("can show storage and export warnings at the same time", async () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new DOMException("quota", "QuotaExceededError");
    });
    const htmlToImage = await import("html-to-image");
    vi.spyOn(htmlToImage, "toPng").mockRejectedValue(new Error("export failed"));

    render(<App />);

    fireEvent.change(screen.getByLabelText("榜单标题"), {
      target: { value: "超大图片榜" }
    });
    fireEvent.click(screen.getByRole("button", { name: /导出 PNG/ }));

    expect(await screen.findByText(/浏览器存储空间不足/)).toBeInTheDocument();
    expect(await screen.findByText(/导出失败/)).toBeInTheDocument();
  });

  it("shows a warning when image reading fails", async () => {
    class FailingFileReader {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      result: string | null = null;

      readAsDataURL() {
        this.onerror?.();
      }
    }
    vi.stubGlobal("FileReader", FailingFileReader);

    render(<App />);

    const file = new File(["image"], "face.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("上传条目图片"), {
      target: { files: [file] }
    });

    expect(await screen.findByText(/图片读取失败/)).toBeInTheDocument();
  });

  it("clears stale image warnings after adding a text item", async () => {
    class FailingFileReader {
      onload: (() => void) | null = null;
      onerror: (() => void) | null = null;
      result: string | null = null;

      readAsDataURL() {
        this.onerror?.();
      }
    }
    vi.stubGlobal("FileReader", FailingFileReader);

    render(<App />);

    const file = new File(["image"], "face.png", { type: "image/png" });
    fireEvent.change(screen.getByLabelText("上传条目图片"), {
      target: { files: [file] }
    });
    expect(await screen.findByText(/图片读取失败/)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("条目名称"), {
      target: { value: "纯文字兜底" }
    });
    fireEvent.click(screen.getByRole("button", { name: /添加/ }));

    await waitFor(() => {
      expect(screen.queryByText(/图片读取失败/)).not.toBeInTheDocument();
    });
    expect(screen.getByText("纯文字兜底")).toBeInTheDocument();
  });
});
