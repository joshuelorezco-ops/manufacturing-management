import { NextResponse } from "next/server";
import { procurementDirectusFetch } from "@/app/api/manufacturing/procurement/_directus";
import {
    PURCHASE_ORDER_MODULE_PATHS,
    PurchaseOrderAuthorizationError,
    requirePurchaseOrderModuleAccess
} from "@/app/api/manufacturing/procurement-and-inbound/incoming-shipments/_auth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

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

function numberValue(value: unknown, fallback = 0): number {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : fallback;
}

function isActiveProduct(row: Record<string, unknown>): boolean {
    if (row.isActive === undefined || row.isActive === null) return true;
    return row.isActive === true || Number(row.isActive) === 1;
}

async function fetchDirectusRows(path: string): Promise<Record<string, unknown>[]> {
    const response = await procurementDirectusFetch(path);
    if (!response.ok) return [];
    const body = await response.json().catch(() => null) as { data?: unknown } | null;
    return Array.isArray(body?.data) ? (body.data as Record<string, unknown>[]) : [];
}

export async function GET(request: Request) {
    try {
        await requirePurchaseOrderModuleAccess({ modulePath: PURCHASE_ORDER_MODULE_PATHS.warehouseReceiving });
        const { searchParams } = new URL(request.url);
        const supplierId = Number(searchParams.get("supplierId") || 0);
        const currencyCode = (searchParams.get("currencyCode") || "PHP").trim().toUpperCase() || "PHP";
        const rawRate = Number(searchParams.get("exchangeRate") || 1);
        const exchangeRate = Number.isFinite(rawRate) && rawRate > 0 ? rawRate : 1;
        const productTypeFilter = Number(searchParams.get("productType") || 0);
        const search = (searchParams.get("search") || "").trim().toLowerCase();

        // Strictly scope to products linked to the PO's supplier in product_per_supplier
        if (!Number.isSafeInteger(supplierId) || supplierId <= 0) {
            return NextResponse.json({ data: [] });
        }

        const [links, productTypes] = await Promise.all([
            fetchDirectusRows(
                `/items/product_per_supplier?filter[supplier_id][_eq]=${supplierId}&fields=product_id&limit=-1`
            ),
            fetchDirectusRows(`/items/product_type?fields=id,name&limit=-1`)
        ]);

        const productTypeMap = new Map<number, string>();
        for (const pt of productTypes) {
            const id = relationId(pt.id, ["id"]);
            if (id) {
                const name = String(pt.name || "").trim();
                if (name) productTypeMap.set(id, name);
            }
        }

        const productIds = [...new Set(
            links
                .map(row => relationId(row.product_id, ["product_id", "id"]))
                .filter((id): id is number => id !== null)
        )];

        if (productIds.length === 0) {
            return NextResponse.json({ data: [] });
        }

        const productRows = await fetchDirectusRows(
            `/items/products?filter[product_id][_in]=${productIds.join(",")}&fields=product_id,parent_id,product_name,product_code,product_type,cost_per_unit,estimated_unit_cost,isActive,unit_of_measurement.unit_id,unit_of_measurement.unit_name,unit_of_measurement.unit_shortcut&limit=-1&sort=product_name`
        );

        const isForeign = currencyCode !== "PHP";
        const items = productRows
            .filter(isActiveProduct)
            .map(row => {
                const productId = relationId(row.product_id, ["product_id", "id"]) || 0;
                const parentId = relationId(row.parent_id, ["product_id", "id"]);
                const productName = String(row.product_name || `Product #${productId}`).trim();
                const productCode = String(row.product_code || "").trim();
                const productType = relationId(row.product_type, ["id", "product_type_id"]);
                const productTypeName = productType
                    ? (productTypeMap.get(productType) || `Product Type #${productType}`)
                    : "Uncategorized";
                const uomObj = row.unit_of_measurement && typeof row.unit_of_measurement === "object"
                    ? (row.unit_of_measurement as Record<string, unknown>)
                    : null;
                const uomId = relationId(row.unit_of_measurement, ["unit_id", "id"]);
                const uomName = String(uomObj?.unit_name || "").trim();
                const uomShortcut = String(uomObj?.unit_shortcut || uomName || "UNIT").trim();
                const rawCost = numberValue(row.cost_per_unit, 0) > 0
                    ? numberValue(row.cost_per_unit, 0)
                    : numberValue(row.estimated_unit_cost, 0);
                const unitPricePhp = Number(Math.max(0, rawCost).toFixed(4));
                const unitPriceForeign = isForeign && exchangeRate > 0
                    ? Number((unitPricePhp / exchangeRate).toFixed(4))
                    : 0;
                return {
                    productId,
                    parentId,
                    productName,
                    productCode,
                    productType,
                    productTypeName,
                    uomId,
                    uomName: uomName || uomShortcut,
                    uomShortcut,
                    unitPricePhp,
                    unitPriceForeign,
                    currencyCode,
                    exchangeRate
                };
            })
            .filter(item => item.productId > 0)
            .filter(item => !productTypeFilter || item.productType === productTypeFilter)
            .filter(item => !search || `${item.productName} ${item.productCode}`.toLowerCase().includes(search));

        return NextResponse.json({ data: items });
    } catch (error) {
        const status = error instanceof PurchaseOrderAuthorizationError ? error.status : 500;
        return NextResponse.json(
            { error: error instanceof Error ? error.message : "Failed to load supplier products." },
            { status }
        );
    }
}
