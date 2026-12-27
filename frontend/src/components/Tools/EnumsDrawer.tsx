"use client";

import React, { useMemo, useState, useCallback, useRef, useEffect } from "react";
import { List, Plus, Trash2, X, Search, AlertTriangle } from "lucide-react";
import { useLayout } from "@/components/Layout/LayoutContext";
import { showToast } from "@/components/ui/toast";
import { EnumModel } from "@/lib/model/types";

/* ─────────────────────────── shared micro-styles ─────────────────────────── */
const inputCls =
  "w-full bg-white/[0.04] border border-white/[0.09] rounded-lg px-3 py-2 text-[12px] text-white placeholder:text-white/25 outline-none focus:border-[#4A90D9]/60 transition-colors";
const labelCls = "block text-[10px] uppercase tracking-wider font-semibold text-white/45 mb-1";
const btnGhost =
  "flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.04] border border-white/[0.08] text-white/70 hover:text-white hover:bg-white/[0.08] text-[12px] font-medium transition-all disabled:opacity-40 disabled:cursor-not-allowed";
const btnPrimary =
  "flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-[#4A90D9] to-[#2d6db5] text-white text-[12px] font-bold shadow-[0_4px_16px_rgba(74,144,217,0.25)] hover:shadow-[0_6px_20px_rgba(74,144,217,0.35)] transition-all disabled:opacity-40 disabled:cursor-not-allowed";

/* ─────────────────────────── EnumsDrawer ─────────────────────────── */

/**
 * Enum manager docked as a right-hand drawer — mirrors the VersionsPanel architecture.
 * It slides in from the right inside the canvas `relative` container (absolute + z-40),
 * so the canvas, code editor and minimap remain visible alongside it.
 */
export function EnumsDrawer({ onClose }: { onClose: () => void }) {
  const layout = useLayout();
  const enums = layout.meta.enums;

  const [sel, setSel] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  /** Which enum-delete button is in "confirm" state (index into enums[]). */
  const [confirmDeleteIdx, setConfirmDeleteIdx] = useState<number | null>(null);
  const confirmTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Auto-cancel the delete confirm state after 3 s of inaction
  useEffect(() => {
    if (confirmDeleteIdx === null) return;
    if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current);
    confirmTimerRef.current = setTimeout(() => setConfirmDeleteIdx(null), 3000);
    return () => {
      if (confirmTimerRef.current) clearTimeout(confirmTimerRef.current);
    };
  }, [confirmDeleteIdx]);

  // Keyboard: Escape → cancel confirm or close drawer
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        if (confirmDeleteIdx !== null) {
          setConfirmDeleteIdx(null);
          return;
        }
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmDeleteIdx, onClose]);

  /* ── usage map: enumName → ["table.column", …] ── */
  const usage = useMemo(() => {
    const api = layout.getCanvasApi();
    const out = new Map<string, string[]>();
    if (!api) return out;
    for (const n of api.getState().nodes) {
      if (n.type !== "tableMode") continue;
      for (const a of ((n.data as any).attributes as any[]) || []) {
        const e = enums.find((x) => x.name === a.type);
        if (e)
          out.set(e.name, [
            ...(out.get(e.name) || []),
            `${(n.data as any).label}.${a.name}`,
          ]);
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enums]);

  /* ── filtered list for the left column ── */
  const filteredEnums = useMemo(() => {
    if (!searchQuery.trim()) return enums.map((e, i) => ({ e, i }));
    const q = searchQuery.toLowerCase();
    return enums
      .map((e, i) => ({ e, i }))
      .filter(({ e }) => e.name.toLowerCase().includes(q));
  }, [enums, searchQuery]);

  const cur = enums[sel];

  /* ── state helpers ── */
  const save = useCallback(
    (next: EnumModel[]) => layout.setMeta((m) => ({ ...m, enums: next })),
    [layout]
  );
  const patch = useCallback(
    (p: Partial<EnumModel>) =>
      save(enums.map((e, i) => (i === sel ? { ...e, ...p } : e))),
    [enums, save, sel]
  );

  const add = () => {
    let n = 1;
    while (enums.some((e) => e.name === `enum_${n}`)) n++;
    save([
      ...enums,
      { name: `enum_${n}`, values: [{ name: "value_1" }, { name: "value_2" }] },
    ]);
    setSel(enums.length);
    setSearchQuery(""); // clear filter so the new enum is visible
  };

  const rename = (name: string) => {
    if (!cur) return;
    const clean = name.replace(/\s+/g, "_");
    const old = cur.name;
    const api = layout.getCanvasApi();
    if (api && old !== clean) {
      const { nodes, edges, meta } = api.getState();
      const nn = nodes.map((n) =>
        n.type === "tableMode" &&
        ((n.data as any).attributes || []).some((a: any) => a.type === old)
          ? {
              ...n,
              data: {
                ...n.data,
                attributes: (n.data as any).attributes.map((a: any) =>
                  a.type === old ? { ...a, type: clean } : a
                ),
              },
            }
          : n
      );
      api.setGraph({
        nodes: nn,
        edges,
        meta: {
          ...meta,
          enums: meta.enums.map((e, i) => (i === sel ? { ...e, name: clean } : e)),
        },
      });
    } else {
      patch({ name: clean });
    }
  };

  /**
   * Two-step delete:
   * - First click: arms the inline confirm bar (confirmDeleteIdx === sel).
   * - Second click on "Confirm": executes the deletion.
   * - "Cancel" or Escape: disarms.
   * - Auto-disarms after 3 s.
   */
  const handleDeleteEnumArm = () => {
    setConfirmDeleteIdx(sel);
  };

  const handleDeleteEnumConfirm = () => {
    if (!cur) return;
    setConfirmDeleteIdx(null);
    const used = usage.get(cur.name)?.length || 0;
    save(enums.filter((_, i) => i !== sel));
    setSel(0);
    showToast(
      `Enum "${cur.name}" deleted` +
        (used
          ? ` — ${used} column${used === 1 ? "" : "s"} will keep the name as a plain type`
          : ""),
      "success"
    );
  };

  /** Click a "Used by" badge → focus and spotlight that table on the canvas. */
  const handleUsedByClick = (ref: string) => {
    const tableName = ref.split(".")[0];
    const api = layout.getCanvasApi();
    if (!api) return;
    api.focusTable(tableName);
  };

  const confirmingDelete = confirmDeleteIdx === sel;
  const usedByRefs = cur ? (usage.get(cur.name) || []) : [];

  return (
    <aside
      aria-label="Enum manager"
      className="absolute right-0 top-0 bottom-0 z-40 flex flex-col bg-[#0b1020] border-l border-white/[0.08] shadow-[-24px_0_60px_rgba(0,0,0,0.45)] select-none animate-in slide-in-from-right duration-200"
      style={{ width: "min(540px, 90vw)" }}
    >
      {/* ── Drawer Header ── */}
      <div className="shrink-0 px-4 pt-4 pb-3 border-b border-white/[0.07]">
        <div className="flex items-start gap-3">
          <span className="w-9 h-9 shrink-0 rounded-xl flex items-center justify-center bg-gradient-to-br from-[#4A90D9]/25 to-[#8B5CF6]/15 border border-[#4A90D9]/30 text-[#7ec8ff]">
            <List size={17} />
          </span>
          <div className="flex-1 min-w-0">
            <h2 className="text-[15px] font-semibold text-white leading-tight">Enums</h2>
            <p className="text-[11.5px] text-white/45 truncate">
              {enums.length === 0
                ? "No enums yet — create one below"
                : `${enums.length} enum${enums.length === 1 ? "" : "s"} · use names as column types`}
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-8 h-8 -mr-1 shrink-0 rounded-lg flex items-center justify-center text-white/55 hover:text-white hover:bg-white/[0.08] transition-colors"
            aria-label="Close enums panel"
            title="Close (Esc)"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* ── Split Body ── */}
      <div className="flex-1 min-h-0 flex overflow-hidden">

        {/* ── LEFT COLUMN: Enum Selector ── */}
        <div className="w-[185px] shrink-0 flex flex-col border-r border-white/[0.06] bg-[#080d1a]">
          {/* Search input */}
          <div className="shrink-0 px-2 pt-2 pb-1.5">
            <div className="relative">
              <Search
                size={11}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-white/35 pointer-events-none"
              />
              <input
                className="w-full bg-white/[0.04] border border-white/[0.08] rounded-lg pl-7 pr-2.5 py-1.5 text-[11px] text-white placeholder:text-white/30 outline-none focus:border-[#4A90D9]/50 transition-colors"
                placeholder="Filter enums…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Filter enums by name"
              />
            </div>
          </div>

          {/* + New Enum (sticky below search) */}
          <div className="shrink-0 px-2 pb-1.5">
            <button className={`${btnPrimary} w-full text-[11px] py-1.5`} onClick={add}>
              <Plus size={11} /> New enum
            </button>
          </div>

          {/* Scrollable enum list */}
          <div
            className="flex-1 min-h-0 overflow-y-auto px-2 pb-2 space-y-0.5"
            style={{ scrollbarWidth: "thin", scrollbarColor: "rgba(255,255,255,0.12) transparent" }}
          >
            {filteredEnums.length === 0 && (
              <p className="text-[10.5px] text-white/35 text-center pt-8 leading-relaxed px-2">
                {searchQuery ? "No match." : "No enums yet."}
              </p>
            )}
            {filteredEnums.map(({ e, i }) => (
              <button
                key={e.name + i}
                onClick={() => {
                  setSel(i);
                  setConfirmDeleteIdx(null);
                }}
                className={`w-full text-left px-2.5 py-2 rounded-lg border transition-all ${
                  i === sel
                    ? "bg-[#4A90D9]/15 border-[#4A90D9]/35"
                    : "border-transparent hover:bg-white/[0.05]"
                }`}
              >
                <span className="block text-[11px] font-semibold truncate text-white/90">
                  {e.name}
                </span>
                <span className="block text-[9.5px] text-white/40 mt-0.5">
                  {e.values.length} val{e.values.length === 1 ? "" : "s"}
                  {" · "}
                  <span
                    className={
                      (usage.get(e.name)?.length || 0) > 0 ? "text-[#7ec8ff]/70" : ""
                    }
                  >
                    {usage.get(e.name)?.length || 0} ref
                    {(usage.get(e.name)?.length || 0) !== 1 ? "s" : ""}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>

        {/* ── RIGHT COLUMN: Enum Detail Editor ── */}
        <div
          className="flex-1 min-w-0 overflow-y-auto p-4 space-y-4"
          style={{ scrollbarWidth: "thin", scrollbarColor: "rgba(255,255,255,0.12) transparent" }}
        >
          {cur ? (
            <>
              {/* Name + Schema */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <span className={labelCls}>Name</span>
                  <input
                    className={inputCls}
                    value={cur.name}
                    onChange={(e) => rename(e.target.value)}
                  />
                </div>
                <div>
                  <span className={labelCls}>Schema (optional)</span>
                  <input
                    className={inputCls}
                    value={cur.schema || ""}
                    placeholder="public"
                    onChange={(e) => patch({ schema: e.target.value || undefined })}
                  />
                </div>
              </div>

              {/* Values list */}
              <div>
                <span className={labelCls}>Values</span>
                <div className="space-y-1.5">
                  {cur.values.map((v, i) => (
                    <div key={i} className="group flex gap-2 items-center">
                      <input
                        className={`${inputCls} font-mono flex-1`}
                        value={v.name}
                        placeholder="value_name"
                        onChange={(e) =>
                          patch({
                            values: cur.values.map((x, j) =>
                              j === i ? { ...x, name: e.target.value } : x
                            ),
                          })
                        }
                      />
                      <input
                        className={`${inputCls} flex-1`}
                        placeholder="note (optional)"
                        value={v.note || ""}
                        onChange={(e) =>
                          patch({
                            values: cur.values.map((x, j) =>
                              j === i
                                ? { ...x, note: e.target.value || undefined }
                                : x
                            ),
                          })
                        }
                      />
                      {/* Row-level delete — ghost/subtle by default, visible on row hover */}
                      <button
                        title="Remove this value"
                        aria-label="Remove this value"
                        onClick={() =>
                          patch({ values: cur.values.filter((_, j) => j !== i) })
                        }
                        className="opacity-0 group-hover:opacity-50 hover:!opacity-100 p-1.5 rounded-md text-white/60 hover:text-red-400 hover:bg-red-500/10 transition-all shrink-0"
                      >
                        <Trash2 size={12} />
                      </button>
                    </div>
                  ))}
                </div>
                <button
                  className={`${btnGhost} mt-2`}
                  onClick={() =>
                    patch({
                      values: [
                        ...cur.values,
                        { name: `value_${cur.values.length + 1}` },
                      ],
                    })
                  }
                >
                  <Plus size={12} /> Add value
                </button>
              </div>

              {/* Used by — clickable canvas shortcuts */}
              {usedByRefs.length > 0 && (
                <div>
                  <span className={labelCls}>Used by</span>
                  <div className="flex flex-wrap gap-1.5">
                    {usedByRefs.map((ref) => (
                      <button
                        key={ref}
                        title={`Click to focus "${ref.split(".")[0]}" on the canvas`}
                        onClick={() => handleUsedByClick(ref)}
                        className="text-[10.5px] font-mono px-2 py-0.5 rounded bg-white/[0.06] text-white/65 hover:bg-[#4A90D9]/20 hover:text-[#7ec8ff] border border-transparent hover:border-[#4A90D9]/30 transition-all cursor-pointer"
                      >
                        {ref}
                      </button>
                    ))}
                  </div>
                  <p className="text-[10px] text-white/30 mt-1.5">
                    Click a reference to spotlight that table on the canvas.
                  </p>
                </div>
              )}

              {/* Divider */}
              <div className="border-t border-white/[0.06]" />

              {/* Delete enum — 2-step safety */}
              <div>
                {confirmingDelete ? (
                  <div className="flex items-start gap-2 p-3 rounded-lg bg-red-500/[0.08] border border-red-500/20 animate-in fade-in duration-150">
                    <AlertTriangle size={13} className="text-red-400 shrink-0 mt-0.5" />
                    <div className="flex-1 min-w-0">
                      <p className="text-[11.5px] text-red-200 font-semibold leading-snug">
                        Delete &ldquo;{cur.name}&rdquo;?
                      </p>
                      {usedByRefs.length > 0 ? (
                        <p className="text-[10.5px] text-red-300/70 mt-0.5 leading-snug">
                          Used by {usedByRefs.length} column
                          {usedByRefs.length === 1 ? "" : "s"} — they will keep
                          the name as a plain type string.
                        </p>
                      ) : (
                        <p className="text-[10.5px] text-red-300/70 mt-0.5">
                          This cannot be undone.
                        </p>
                      )}
                    </div>
                    <div className="flex gap-1.5 shrink-0">
                      <button
                        onClick={handleDeleteEnumConfirm}
                        className="px-2.5 py-1 rounded-md bg-red-500/25 border border-red-500/40 text-red-200 hover:bg-red-500/35 text-[11px] font-semibold transition-all"
                      >
                        Delete
                      </button>
                      <button
                        onClick={() => setConfirmDeleteIdx(null)}
                        className="px-2.5 py-1 rounded-md bg-white/[0.05] border border-white/[0.1] text-white/55 hover:text-white text-[11px] font-medium transition-all"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  <button
                    onClick={handleDeleteEnumArm}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-500/15 text-red-400/60 hover:text-red-300 hover:bg-red-500/[0.07] hover:border-red-500/30 text-[12px] font-medium transition-all"
                    title="Delete this enum (requires confirmation)"
                  >
                    <Trash2 size={12} />
                    Delete enum
                  </button>
                )}
              </div>
            </>
          ) : (
            /* Empty state */
            <div className="flex flex-col items-center justify-center h-full gap-3 text-center px-6">
              <div className="w-12 h-12 rounded-2xl flex items-center justify-center bg-white/[0.04] border border-white/[0.07] text-white/20">
                <List size={22} />
              </div>
              <p className="text-[13px] font-semibold text-white/60">No enum selected</p>
              <p className="text-[11.5px] text-white/35 leading-relaxed max-w-[240px]">
                Create an enum on the left, then type its name in any column&apos;s type field.
              </p>
            </div>
          )}
        </div>
      </div>
    </aside>
  );
}
