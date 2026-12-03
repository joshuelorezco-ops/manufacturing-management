import { procurementDirectusFetch } from "@/app/api/manufacturing/procurement/_directus";

function bodyRows(body: unknown): Record<string, unknown>[] {
    return body && typeof body === "object" && "data" in body && Array.isArray((body as { data: unknown }).data)
        ? ((body as { data: Record<string, unknown>[] }).data)
        : [];
}

function relationId(value: unknown, keys: string[] = ["id"]): number | null {
    if (value === null || value === undefined || value === "") return null;
    if (typeof value === "object") {
        const record = value as Record<string, unknown>;
        for (const key of keys) {
            const nested = relationId(record[key], keys);
            if (nested !== null) return nested;
        }
        return null;
    }
    const parsed = Number(value);
    return Number.isSafeInteger(parsed) && parsed > 0 ? parsed : null;
}

function isOne(value: unknown): boolean {
    return value === true || Number(value) === 1;
}

/**
 * Returns true if the purchase order has at least one submitted, unposted
 * warehouse receipt awaiting QA inspection (receipt_no is non-empty,
 * receiving_method === "WAREHOUSE", not posted, not reverted).
 */
export async function hasPendingAwaitingQaReceipts(purchaseOrderId: number): Promise<boolean> {
    if (!Number.isSafeInteger(purchaseOrderId) || purchaseOrderId <= 0) return false;
    const params = new URLSearchParams({
        "filter[purchase_order_id][_eq]": String(purchaseOrderId),
        "filter[receiving_method][_eq]": "WAREHOUSE",
        fields: "purchase_order_product_id,receipt_no,isPosted,is_reverted,received_quantity",
        limit: "-1"
    });
    const res = await procurementDirectusFetch(`/items/purchase_order_receiving?${params.toString()}`);
    if (!res.ok) return false;
    const rows = bodyRows(await res.json().catch(() => null));
    return rows.some(row =>
        !isOne(row.isPosted)
        && !isOne(row.is_reverted)
        && String(row.receipt_no ?? "").trim().length > 0
        && Number(row.received_quantity || 0) > 0
    );
}

/**
 * Returns distinct purchase_order_ids that currently have at least one
 * submitted, unposted warehouse receipt awaiting QA inspection.
 */
export async function fetchPendingAwaitingQaPurchaseOrderIds(): Promise<number[]> {
    const params = new URLSearchParams({
        "filter[receiving_method][_eq]": "WAREHOUSE",
        fields: "purchase_order_id,receipt_no,isPosted,is_reverted,received_quantity",
        limit: "-1"
    });
    const res = await procurementDirectusFetch(`/items/purchase_order_receiving?${params.toString()}`);
    if (!res.ok) return [];
    const rows = bodyRows(await res.json().catch(() => null));
    const ids = new Set<number>();
    for (const row of rows) {
        if (
            !isOne(row.isPosted)
            && !isOne(row.is_reverted)
            && String(row.receipt_no ?? "").trim().length > 0
            && Number(row.received_quantity || 0) > 0
        ) {
            const poId = relationId(row.purchase_order_id, ["purchase_order_id", "id"]);
            if (poId) ids.add(poId);
        }
    }
    return [...ids];
}
