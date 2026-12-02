"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
    downloadWarehouseReceivingSummary,
    fetchWarehouseReceivingOrder,
    fetchWarehouseReceivingQueue,
    fetchWarehouseSupplierProducts,
    postWarehouseReceiving
} from "../services/api";
import type {
    UnlistedProductDraft,
    WarehouseCatalogProductOption,
    WarehouseReceiptType,
    WarehouseReceiptTypeOption,
    WarehouseReceivingCommand,
    WarehouseReceivingLine,
    WarehouseReceivingOrder,
    WarehouseReceivingQueueResponse
} from "../types";

function today() {
    return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Manila" }).format(new Date());
}

function randomKey() {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
    return `warehouse-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

interface UseWarehouseReceivingOptions {
    mode?: "queue" | "detail";
    purchaseOrderId?: number;
}

export function useWarehouseReceiving({ mode = "queue", purchaseOrderId }: UseWarehouseReceivingOptions = {}) {
    const isDetailMode = mode === "detail";
    const [orders, setOrders] = useState<WarehouseReceivingOrder[]>([]);
    const [selectedOrder, setSelectedOrder] = useState<WarehouseReceivingOrder | null>(null);
    const [quantities, setQuantities] = useState<Record<number, string>>({});
    const [addedLines, setAddedLines] = useState<UnlistedProductDraft[]>([]);
    const [supplierProducts, setSupplierProducts] = useState<WarehouseCatalogProductOption[]>([]);
    const [supplierProductsLoading, setSupplierProductsLoading] = useState(false);
    const [receiptNumber, setReceiptNumber] = useState("");
    const [supplierDocumentTypeId, setSupplierDocumentTypeId] = useState<number | null>(null);
    const [receiptDate, setReceiptDate] = useState(today);
    const [search, setSearch] = useState("");
    const [supplierId, setSupplierId] = useState("");
    const [currency, setCurrency] = useState("ALL");
    const [dateFrom, setDateFrom] = useState("");
    const [dateTo, setDateTo] = useState("");
    const [status, setStatus] = useState("ALL");
    const [supplierOptions, setSupplierOptions] = useState<WarehouseReceivingQueueResponse["supplierOptions"]>([]);
    const [currencyOptions, setCurrencyOptions] = useState<string[]>([]);
    const [receiptTypeOptions, setReceiptTypeOptions] = useState<WarehouseReceiptTypeOption[]>([]);
    const [page, setPage] = useState(1);
    const [total, setTotal] = useState(0);
    const [loading, setLoading] = useState(true);
    const [detailLoading, setDetailLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [detailError, setDetailError] = useState<string | null>(null);
    const [submitting, setSubmitting] = useState<WarehouseReceivingCommand["action"] | null>(null);
    const [printing, setPrinting] = useState(false);
    const queueController = useRef<AbortController | null>(null);
    const detailController = useRef<AbortController | null>(null);

    const filters = useMemo(() => ({ search, supplierId, currency, dateFrom, dateTo, status }), [currency, dateFrom, dateTo, search, status, supplierId]);

    const loadQueue = useCallback(async (requestedPage: number, requestedFilters: typeof filters) => {
        queueController.current?.abort();
        const controller = new AbortController();
        queueController.current = controller;
        setLoading(true);
        setError(null);
        try {
            const result = await fetchWarehouseReceivingQueue({ ...requestedFilters, page: requestedPage }, controller.signal);
            if (controller.signal.aborted) return;
            setOrders(result.items);
            setPage(result.page);
            setTotal(result.total);
            setSupplierOptions(result.supplierOptions || []);
            setCurrencyOptions(result.currencyOptions || []);
            if (result.receiptTypeOptions) {
                setReceiptTypeOptions(result.receiptTypeOptions);
            }
        } catch (caught) {
            if (controller.signal.aborted || (caught as Error).name === "AbortError") return;
            const message = caught instanceof Error ? caught.message : "Unable to load Warehouse Receiving.";
            setError(message);
        } finally {
            if (!controller.signal.aborted) setLoading(false);
        }
    }, []);

    useEffect(() => {
        if (isDetailMode) return;
        const timer = window.setTimeout(() => void loadQueue(1, filters), 200);
        return () => window.clearTimeout(timer);
    }, [filters, isDetailMode, loadQueue]);

    useEffect(() => () => {
        queueController.current?.abort();
        detailController.current?.abort();
    }, []);

    const loadOrder = useCallback(async (orderId: number) => {
        detailController.current?.abort();
        const controller = new AbortController();
        detailController.current = controller;
        setSelectedOrder(null);
        setDetailLoading(true);
        setDetailError(null);
        try {
            const detail = await fetchWarehouseReceivingOrder(orderId, controller.signal);
            if (controller.signal.aborted) return;
            setSelectedOrder(detail);
            setAddedLines([]);
            const receipt = detail.draft;
            setReceiptNumber(receipt?.receiptNumber || "");
            setReceiptDate(receipt?.receiptDate || today());
            setSupplierDocumentTypeId(receipt?.supplierDocumentTypeId ?? null);
            setQuantities(Object.fromEntries(detail.lines.map(line => [line.lineId, String(line.currentReceivedQuantity || "")])));
        } catch (caught) {
            if (controller.signal.aborted || (caught as Error).name === "AbortError") return;
            setDetailError(caught instanceof Error ? caught.message : "Unable to load this purchase order.");
        } finally {
            if (!controller.signal.aborted) setDetailLoading(false);
        }
    }, []);

    const selectOrder = useCallback(async (order: WarehouseReceivingOrder) => {
        await loadOrder(order.id);
    }, [loadOrder]);

    useEffect(() => {
        if (!isDetailMode || !purchaseOrderId) return;
        void loadOrder(purchaseOrderId);
        return () => detailController.current?.abort();
    }, [isDetailMode, loadOrder, purchaseOrderId]);

    useEffect(() => {
        if (!selectedOrder || selectedOrder.inventoryStatus === 6 || selectedOrder.status === "Received" || selectedOrder.isPostedAmounts) {
            setSupplierProducts([]);
            return;
        }
        const controller = new AbortController();
        setSupplierProductsLoading(true);
        void fetchWarehouseSupplierProducts({
            supplierId: selectedOrder.supplierId,
            currencyCode: selectedOrder.currencyCode || "PHP",
            exchangeRate: selectedOrder.exchangeRate || 1
        }, controller.signal)
            .then(items => {
                if (!controller.signal.aborted) setSupplierProducts(items);
            })
            .catch(() => {
                if (!controller.signal.aborted) setSupplierProducts([]);
            })
            .finally(() => {
                if (!controller.signal.aborted) setSupplierProductsLoading(false);
            });
        return () => controller.abort();
    }, [selectedOrder]);

    const updateQuantity = useCallback((lineId: number, value: string) => {
        setQuantities(previous => ({ ...previous, [lineId]: value }));
    }, []);

    const addUnlistedProduct = useCallback((product: WarehouseCatalogProductOption, quantity: string) => {
        setAddedLines(previous => {
            if (previous.some(row => row.productId === product.productId)) return previous;
            return [
                ...previous,
                {
                    tempId: randomKey(),
                    productId: product.productId,
                    productName: product.productName,
                    productCode: product.productCode,
                    productTypeName: product.productTypeName,
                    uomName: product.uomName,
                    uomShortcut: product.uomShortcut,
                    unitPricePhp: product.unitPricePhp,
                    unitPriceForeign: product.unitPriceForeign,
                    quantity
                }
            ];
        });
    }, []);

    const updateUnlistedRowQuantity = useCallback((tempId: string, value: string) => {
        setAddedLines(previous => previous.map(row => (
            row.tempId === tempId ? { ...row, quantity: value } : row
        )));
    }, []);

    const removeUnlistedRow = useCallback((tempId: string) => {
        setAddedLines(previous => previous.filter(row => row.tempId !== tempId));
    }, []);

    const commandLines = useMemo(() => {
        const existing = selectedOrder?.lines.map(line => ({
            lineId: line.lineId as number | null,
            productId: line.productId,
            receivedQuantity: Math.max(0, Number(quantities[line.lineId] || 0)),
            isUnlisted: false
        })) || [];
        const unlisted = addedLines
            .filter(row => row.productId !== null && Math.max(0, Number(row.quantity || 0)) > 0)
            .map(row => ({
                lineId: null,
                productId: row.productId as number,
                receivedQuantity: Math.max(0, Number(row.quantity || 0)),
                isUnlisted: true
            }));
        return [...existing, ...unlisted];
    }, [addedLines, quantities, selectedOrder]);

    const isPartialReceipt = useMemo(() => {
        if (!selectedOrder) return false;
        return selectedOrder.lines.some(line => {
            const entered = Math.max(0, Number(quantities[line.lineId] || 0));
            return entered < line.allowableQuantity - 1e-9;
        });
    }, [quantities, selectedOrder]);

    const receiptType: WarehouseReceiptType = isPartialReceipt ? "partial" : "full";

    const post = useCallback(async (
        action: WarehouseReceivingCommand["action"],
        options: { silent?: boolean } = {}
    ): Promise<WarehouseReceivingOrder | null> => {
        if (!selectedOrder) return null;
        setSubmitting(action);
        try {
            const hasOverReceiving = selectedOrder.lines.some(line => {
                const entered = Math.max(0, Number(quantities[line.lineId] || 0));
                return entered > line.allowableQuantity + 1e-9;
            });
            if (hasOverReceiving && action !== "start" && receiptType !== "partial") {
                toast.warning("Over-receiving quantities will be recorded and flagged for review.");
            }
            const result = await postWarehouseReceiving({
                action,
                purchaseOrderId: selectedOrder.id,
                workflowRevision: selectedOrder.workflowRevision,
                idempotencyKey: action === "start" ? randomKey() : undefined,
                receiptNumber: receiptNumber.trim() || undefined,
                receiptType,
                supplierDocumentTypeId: supplierDocumentTypeId ?? undefined,
                receiptDate: receiptDate || undefined,
                branchId: selectedOrder.branchId,
                lines: action === "start" ? undefined : commandLines
            });
            if (action === "submit_to_qa") {
                toast.success(`${result.poNumber} was sent to QA Receiving.`);
                setSelectedOrder(result);
                setAddedLines([]);
                setQuantities(Object.fromEntries(result.lines.map(line => [line.lineId, ""])));
                setReceiptNumber("");
                setSupplierDocumentTypeId(null);
                setReceiptDate(today());
                if (!isDetailMode) {
                    await loadQueue(page, filters);
                }
            } else if (action === "start") {
                setSelectedOrder(result);
                setQuantities(Object.fromEntries(result.lines.map(line => [line.lineId, ""])));
                setReceiptNumber(result.draft?.receiptNumber || "");
                setSupplierDocumentTypeId(result.draft?.supplierDocumentTypeId ?? null);
                setReceiptDate(result.draft?.receiptDate || today());
                if (!isDetailMode) {
                    await loadQueue(page, filters);
                }
                if (!options.silent) {
                    toast.success("Warehouse receiving started.");
                }
            } else {
                setSelectedOrder(result);
                setAddedLines([]);
                setQuantities(Object.fromEntries(result.lines.map(line => [line.lineId, String(line.currentReceivedQuantity || "")])));
                setReceiptNumber(result.draft?.receiptNumber || receiptNumber);
                setSupplierDocumentTypeId(result.draft?.supplierDocumentTypeId ?? supplierDocumentTypeId);
                setReceiptDate(result.draft?.receiptDate || receiptDate);
                if (!isDetailMode) {
                    await loadQueue(page, filters);
                }
                if (!options.silent) {
                    toast.success("Warehouse receiving draft saved.");
                }
            }
            return result;
        } catch (caught) {
            toast.error(caught instanceof Error ? caught.message : "Warehouse Receiving request failed.");
            return null;
        } finally {
            setSubmitting(null);
        }
    }, [commandLines, filters, isDetailMode, loadQueue, page, quantities, receiptDate, receiptNumber, receiptType, selectedOrder, supplierDocumentTypeId]);

    const printSummary = useCallback(async () => {
        if (!selectedOrder?.draft || submitting !== null || printing) return;
        setPrinting(true);
        try {
            const saved = await post("save_draft", { silent: true });
            if (!saved?.draft?.id) return;
            await downloadWarehouseReceivingSummary({
                purchaseOrderId: saved.id,
                receivingHeaderId: saved.draft.id
            });
            toast.success("Warehouse receiving summary downloaded.");
        } catch (caught) {
            toast.error(caught instanceof Error ? caught.message : "Unable to generate the warehouse receiving summary.");
        } finally {
            setPrinting(false);
        }
    }, [post, printing, selectedOrder, submitting]);

    const totalPages = Math.max(1, Math.ceil(total / 25));
    const selectedLines: WarehouseReceivingLine[] = selectedOrder?.lines || [];

    return {
        orders,
        selectedOrder,
        selectedLines,
        quantities,
        addedLines,
        supplierProducts,
        supplierProductsLoading,
        receiptNumber,
        supplierDocumentTypeId,
        receiptDate,
        receiptType,
        search,
        supplierId,
        currency,
        dateFrom,
        dateTo,
        status,
        supplierOptions,
        currencyOptions,
        receiptTypeOptions,
        page,
        total,
        totalPages,
        loading,
        detailLoading,
        error,
        detailError,
        submitting,
        printing,
        setSearch,
        setSupplierId,
        setCurrency,
        setDateFrom,
        setDateTo,
        setStatus,
        setPage: (nextPage: number) => {
            setPage(nextPage);
            void loadQueue(nextPage, filters);
        },
        selectOrder,
        updateQuantity,
        addUnlistedProduct,
        updateUnlistedRowQuantity,
        removeUnlistedRow,
        setReceiptNumber,
        setSupplierDocumentTypeId,
        setReceiptDate,
        start: () => post("start"),
        saveDraft: () => post("save_draft"),
        submitToQa: () => post("submit_to_qa"),
        printSummary,
        retryQueue: () => loadQueue(page, filters),
        clearSelection: () => {
            detailController.current?.abort();
            setSelectedOrder(null);
            setAddedLines([]);
            setSupplierProducts([]);
            setSupplierDocumentTypeId(null);
            setDetailError(null);
        }
    };
}
