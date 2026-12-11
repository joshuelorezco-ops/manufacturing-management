"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronDown, ChevronLeft, ChevronRight, Link2, Lock, Search } from "lucide-react";
import type { SalesOrderOption, ScheduledRun } from "../types";

interface SearchableSalesOrderSelectProps {
    value: string[];
    options: SalesOrderOption[];
    disabled?: boolean;
    onChange: (soIds: string[]) => void;
}

function SearchableSalesOrderSelect({
    value,
    options,
    disabled,
    onChange
}: SearchableSalesOrderSelectProps) {
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState("");
    const [draftSelected, setDraftSelected] = useState<string[]>(value);
    const [coords, setCoords] = useState<{ top: number; left: number; width: number } | null>(null);
    const buttonRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (!open) return;

        const updatePosition = () => {
            if (!buttonRef.current) return;
            const rect = buttonRef.current.getBoundingClientRect();
            const menuHeight = 290;
            const spaceBelow = window.innerHeight - rect.bottom;
            const top =
                spaceBelow < menuHeight && rect.top > menuHeight
                    ? rect.top - menuHeight - 4
                    : rect.bottom + 4;
            setCoords({
                top,
                left: Math.max(8, Math.min(rect.left, window.innerWidth - Math.max(rect.width, 300) - 8)),
                width: Math.max(rect.width, 300)
            });
        };

        updatePosition();

        const handleOutside = (e: MouseEvent) => {
            const target = e.target as Node;
            if (buttonRef.current?.contains(target) || menuRef.current?.contains(target)) {
                return;
            }
            setOpen(false);
        };

        window.addEventListener("scroll", updatePosition, true);
        window.addEventListener("resize", updatePosition);
        document.addEventListener("mousedown", handleOutside);
        return () => {
            window.removeEventListener("scroll", updatePosition, true);
            window.removeEventListener("resize", updatePosition);
            document.removeEventListener("mousedown", handleOutside);
        };
    }, [open]);

    const selectedOptions = value
        .map((id) => options.find((o) => o.id === id))
        .filter((o): o is SalesOrderOption => Boolean(o));

    const summaryLabel = (() => {
        if (value.length === 0) return "Buffer Stock";
        if (value.length === 1) {
            const only = selectedOptions[0];
            return only ? `${only.orderNo} — ${only.customerName}` : value[0];
        }
        const firstLabel = selectedOptions[0]?.orderNo ?? value[0];
        return `${firstLabel} + ${value.length - 1} more (${value.length} SOs)`;
    })();

    const q = query.trim().toLowerCase();
    const filtered = q
        ? options.filter(
              (o) =>
                  o.orderNo.toLowerCase().includes(q) ||
                  o.customerName.toLowerCase().includes(q)
          )
        : options;

    const toggleSo = (soId: string) => {
        setDraftSelected((prev) =>
            prev.includes(soId) ? prev.filter((id) => id !== soId) : [...prev, soId]
        );
    };

    return (
        <div className="relative w-full max-w-xs">
            <button
                ref={buttonRef}
                type="button"
                disabled={disabled}
                onClick={() => {
                    setDraftSelected(value);
                    setQuery("");
                    setOpen((prev) => !prev);
                }}
                className="flex w-full items-center justify-between gap-2 rounded-lg border bg-background px-3 py-1.5 text-left text-xs font-medium text-foreground hover:bg-muted/30 disabled:opacity-50 disabled:cursor-not-allowed"
            >
                <span className="truncate">{summaryLabel}</span>
                <ChevronDown className="h-3.5 w-3.5 shrink-0 text-muted-foreground" />
            </button>

            {open &&
                !disabled &&
                coords &&
                typeof document !== "undefined" &&
                createPortal(
                    <div
                        ref={menuRef}
                        style={{
                            position: "fixed",
                            top: coords.top,
                            left: coords.left,
                            width: coords.width,
                            zIndex: 9999
                        }}
                        className="rounded-lg border bg-popover shadow-lg overflow-hidden"
                    >
                        <div className="flex items-center gap-1.5 border-b px-2.5 py-1.5 bg-background">
                            <Search className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                            <input
                                type="text"
                                autoFocus
                                value={query}
                                onChange={(e) => setQuery(e.target.value)}
                                placeholder="Search SO or customer..."
                                className="w-full bg-transparent text-xs outline-none placeholder:text-muted-foreground"
                            />
                        </div>
                        <div className="max-h-52 overflow-y-auto p-1">
                            <button
                                type="button"
                                onClick={() => setDraftSelected([])}
                                className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                                    draftSelected.length === 0
                                        ? "bg-primary/10 font-semibold text-primary"
                                        : "text-foreground hover:bg-muted"
                                }`}
                            >
                                <span>Buffer Stock (Clear Selection)</span>
                                {draftSelected.length === 0 && <Check className="h-3.5 w-3.5 shrink-0" />}
                            </button>

                            {filtered.length === 0 ? (
                                <div className="px-2.5 py-2 text-center text-[11px] text-muted-foreground">
                                    No matching SO for this product
                                </div>
                            ) : (
                                filtered.map((so) => {
                                    const isChecked = draftSelected.includes(so.id);
                                    return (
                                        <button
                                            key={so.id}
                                            type="button"
                                            onClick={() => toggleSo(so.id)}
                                            className={`flex w-full items-center justify-between gap-2 rounded-md px-2.5 py-1.5 text-left text-xs transition-colors ${
                                                isChecked
                                                    ? "bg-primary/10 font-semibold text-primary"
                                                    : "text-foreground hover:bg-muted"
                                            }`}
                                        >
                                            <div className="flex items-center gap-2 min-w-0">
                                                <span
                                                    className={`flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded border ${
                                                        isChecked
                                                            ? "border-primary bg-primary text-primary-foreground"
                                                            : "border-muted-foreground/40 bg-background"
                                                    }`}
                                                >
                                                    {isChecked && <Check className="h-2.5 w-2.5" />}
                                                </span>
                                                <div className="min-w-0">
                                                    <div className="truncate">
                                                        {so.orderNo} — {so.customerName}
                                                    </div>
                                                    <div className="text-[10px] text-muted-foreground truncate">
                                                        Qty: {so.quantity.toLocaleString()} · Due: {so.dueDate}
                                                    </div>
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })
                            )}
                        </div>
                        <div className="flex items-center justify-between gap-2 border-t bg-muted/20 px-2.5 py-2">
                            <span className="text-[11px] text-muted-foreground">
                                {draftSelected.length} selected
                            </span>
                            <div className="flex items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setOpen(false)}
                                    className="rounded border px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-muted"
                                >
                                    Cancel
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        onChange(draftSelected);
                                        setOpen(false);
                                    }}
                                    className="rounded bg-primary px-2.5 py-1 text-[11px] font-semibold text-primary-foreground hover:bg-primary/90"
                                >
                                    {draftSelected.length === 0
                                        ? "Set Buffer Stock"
                                        : `Apply (${draftSelected.length})`}
                                </button>
                            </div>
                        </div>
                    </div>,
                    document.body
                )}
        </div>
    );
}

interface SalesOrderAssignmentTabProps {
    runs: ScheduledRun[];
    salesOrders: SalesOrderOption[];
    soMap: Map<string, SalesOrderOption>;
    onAssignSalesOrder: (runId: string, soIds: string[]) => void;
}

const PAGE_SIZE_OPTIONS = [10, 25, 50];

export function SalesOrderAssignmentTab({
    runs,
    salesOrders,
    soMap,
    onAssignSalesOrder
}: SalesOrderAssignmentTabProps) {
    const [page, setPage] = useState(1);
    const [pageSize, setPageSize] = useState(10);

    const totalPages = Math.max(1, Math.ceil(runs.length / pageSize));
    const safePage = Math.min(page, totalPages);

    const paginatedRuns = useMemo(() => {
        const start = (safePage - 1) * pageSize;
        return runs.slice(start, start + pageSize);
    }, [runs, safePage, pageSize]);

    const rangeStart = runs.length === 0 ? 0 : (safePage - 1) * pageSize + 1;
    const rangeEnd = Math.min(safePage * pageSize, runs.length);

    return (
        <div className="space-y-4">
            {/* Scheduled Runs Table with Product-Validated Searchable SO Select */}
            <div className="rounded-xl border bg-card overflow-visible">
                <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                        <thead className="border-b bg-muted/20 text-[11px] uppercase text-muted-foreground">
                            <tr>
                                <th className="px-4 py-3 font-bold">Date</th>
                                <th className="px-4 py-3 font-bold">Finished Good</th>
                                <th className="px-4 py-3 font-bold text-right">Target Qty</th>
                                <th className="px-4 py-3 font-bold">Current Link</th>
                                <th className="px-4 py-3 font-bold">Change SO</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y">
                            {paginatedRuns.length === 0 ? (
                                <tr>
                                    <td colSpan={5} className="px-4 py-8 text-center text-muted-foreground">
                                        No scheduled runs available for Sales Order assignment.
                                    </td>
                                </tr>
                            ) : (
                                paginatedRuns.map((run) => {
                                    const linkedIds =
                                        run.linkedSoIds && run.linkedSoIds.length > 0
                                            ? run.linkedSoIds
                                            : run.linkedSoId
                                            ? [run.linkedSoId]
                                            : [];
                                    const linkedSos = linkedIds
                                        .map((id) => ({ id, option: soMap.get(id) ?? null }));
                                    const isPosted = run.status === "Released";
                                    const matchingSOs = salesOrders.filter((so) =>
                                        so.productIds.includes(run.productId)
                                    );

                                    return (
                                        <tr key={run.id} className="hover:bg-muted/10">
                                            <td className="px-4 py-3 font-medium whitespace-nowrap">{run.date}</td>
                                            <td className="px-4 py-3">
                                                <div className="font-bold text-foreground">{run.productCode}</div>
                                                <div className="text-[11px] text-muted-foreground">{run.productName}</div>
                                            </td>
                                            <td className="px-4 py-3 text-right font-semibold">
                                                {run.targetQty.toLocaleString()}
                                            </td>
                                            <td className="px-4 py-3">
                                                {linkedSos.length > 0 ? (
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {linkedSos.map(({ id, option }) => (
                                                            <span
                                                                key={id}
                                                                className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                                                            >
                                                                <Link2 className="h-3 w-3 shrink-0" />
                                                                <span>
                                                                    {option
                                                                        ? `${option.orderNo} (${option.customerName})`
                                                                        : id}
                                                                </span>
                                                            </span>
                                                        ))}
                                                    </div>
                                                ) : (
                                                    <span className="inline-flex rounded-full bg-muted px-2.5 py-0.5 text-[11px] font-semibold text-muted-foreground">
                                                        Buffer Stock
                                                    </span>
                                                )}
                                            </td>
                                            <td className="px-4 py-3">
                                                {isPosted ? (
                                                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-muted-foreground">
                                                        <Lock className="h-3 w-3" /> Posted (Locked)
                                                    </span>
                                                ) : (
                                                    <SearchableSalesOrderSelect
                                                        value={linkedIds}
                                                        options={matchingSOs}
                                                        onChange={(soIds) => onAssignSalesOrder(run.id, soIds)}
                                                    />
                                                )}
                                            </td>
                                        </tr>
                                    );
                                })
                            )}
                        </tbody>
                    </table>
                </div>

                {/* Pagination Bar */}
                {runs.length > 0 && (
                    <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/10 px-4 py-3 text-xs">
                        <div className="text-muted-foreground">
                            Showing <span className="font-semibold text-foreground">{rangeStart}–{rangeEnd}</span> of{" "}
                            <span className="font-semibold text-foreground">{runs.length}</span> runs
                        </div>

                        <div className="flex items-center gap-3">
                            <label className="inline-flex items-center gap-1.5 text-muted-foreground">
                                <span>Rows:</span>
                                <select
                                    value={pageSize}
                                    onChange={(e) => {
                                        setPageSize(Number(e.target.value));
                                        setPage(1);
                                    }}
                                    className="rounded-md border bg-background px-2 py-1 text-xs font-medium text-foreground"
                                >
                                    {PAGE_SIZE_OPTIONS.map((size) => (
                                        <option key={size} value={size}>
                                            {size}
                                        </option>
                                    ))}
                                </select>
                            </label>

                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    disabled={safePage <= 1}
                                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                                    className="inline-flex items-center gap-1 rounded-md border px-2 py-1 font-semibold text-muted-foreground hover:bg-muted disabled:opacity-40"
                                >
                                    <ChevronLeft className="h-3.5 w-3.5" />
                                    Prev
                                </button>
                                <span className="px-2 font-semibold text-foreground">
                                    Page {safePage} of {totalPages}
                                </span>
                                <button
                                    type="button"
                                    disabled={safePage >= totalPages}
                                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                                    className="inline-flex items-center gap-1 rounded-md border px-2 py-1 font-semibold text-muted-foreground hover:bg-muted disabled:opacity-40"
                                >
                                    Next
                                    <ChevronRight className="h-3.5 w-3.5" />
                                </button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
