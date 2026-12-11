import { NextResponse } from "next/server";
import type {
    CalendarPlanIngredientLine,
    CalendarPlanRouteLine,
    CalendarPlanRun,
    CalendarSchedulePlanningPayload,
    UnplannedSalesOrder,
    UnplannedSalesOrderItem,
} from "@/modules/manufacturing-management/calendar-of-schedule/types";

export const dynamic = "force-dynamic";

const DIRECTUS_URL = process.env.NEXT_PUBLIC_API_BASE_URL || "";
const DIRECTUS_TOKEN = process.env.DIRECTUS_STATIC_TOKEN || "";

function getDirectusHeaders(): Record<string, string> {
    const h: Record<string, string> = {
        "Content-Type": "application/json",
    };
    if (DIRECTUS_TOKEN) {
        h["Authorization"] = `Bearer ${DIRECTUS_TOKEN}`;
    }
    return h;
}

interface DirectusScheduleRunRow {
    schedule_run_id: number;
    run_code?: string | null;
    schedule_date?: string | null;
    due_date?: string | null;
    product_id: number;
    version_id?: number | null;
    work_center_id?: number | null;
    shift_option?: string | null;
    hours_per_shift?: number | string | null;
    target_quantity?: number | string | null;
    planned_hours?: number | string | null;
    allocated_material_kg?: number | string | null;
    sales_order_id?: number | null;
    status?: string | null;
}

interface DirectusProductRow {
    product_id: number;
    product_code?: string | null;
    product_name?: string | null;
    unit_of_measurement?: number | null;
}

interface DirectusUnitRow {
    unit_id: number;
    unit_name?: string | null;
    unit_shortcut?: string | null;
}

interface DirectusWorkCenterRow {
    work_center_id: number;
    work_center_name?: string | null;
}

interface DirectusMatAllocationRow {
    allocation_id?: number;
    schedule_run_id: number;
    material_product_id: number;
    allocated_quantity?: number | string | null;
}

interface DirectusRouteAssignmentRow {
    assignment_id?: number;
    schedule_run_id: number;
    route_id: number;
    work_center_id: number;
}

interface DirectusMfgRouteRow {
    route_id: number;
    version_id: number;
    work_center_id: number;
    operation_id: number;
    sequence_order?: number | null;
}

interface DirectusOperationRow {
    id: number;
    operation_name?: string | null;
}

interface DirectusSalesOrderRow {
    order_id: number;
    order_no?: string | null;
    customer_code?: string | null;
    due_date?: string | null;
    delivery_date?: string | null;
    order_status?: string | null;
}

interface DirectusSalesOrderDetailRow {
    detail_id: number;
    order_id: number;
    product_id: number;
    ordered_quantity?: number | null;
}

interface DirectusCustomerRow {
    customer_code: string;
    customer_name?: string | null;
    store_name?: string | null;
}

function normalizeDateOnlyOrNull(value: unknown): string | null {
    if (typeof value !== "string" || !value.trim()) return null;
    const trimmed = value.trim().split("T")[0];
    return /^\d{4}-\d{2}-\d{2}$/.test(trimmed) ? trimmed : null;
}

function normalizeShiftLabel(raw: string | null | undefined): string {
    if (raw === "Night Shift" || raw === "Mid Shift" || raw === "Day Shift") return raw;
    const val = String(raw ?? "").toLowerCase();
    if (val.includes("night") || val === "24") return "Night Shift";
    if (val.includes("mid") || val === "12") return "Mid Shift";
    return "Day Shift";
}

async function fetchItems<T>(path: string, headers: Record<string, string>): Promise<T[]> {
    const res = await fetch(`${DIRECTUS_URL}${path}`, { headers, cache: "no-store" });
    if (!res.ok) {
        throw new Error(`Directus ${res.status} for ${path}`);
    }
    const json = (await res.json()) as { data?: T[] };
    return Array.isArray(json.data) ? json.data : [];
}

export async function GET() {
    try {
        if (!DIRECTUS_URL) {
            return NextResponse.json(
                { error: "Directus API base URL is not configured." },
                { status: 500 }
            );
        }

        const headers = getDirectusHeaders();

        const [
            runsRes,
            productsRes,
            unitsRes,
            workCentersRes,
            matAllocationsRes,
            routeAssignmentsRes,
            mfgRoutesRes,
            operationsRes,
            salesOrdersRes,
            soDetailsRes,
            customersRes,
        ] = await Promise.all([
            fetchItems<DirectusScheduleRunRow>(
                "/items/bia_calendar_schedule_runs?limit=-1&sort=-schedule_date,-schedule_run_id&filter[status][_neq]=Cancelled&fields=schedule_run_id,run_code,schedule_date,due_date,product_id,version_id,work_center_id,shift_option,hours_per_shift,target_quantity,planned_hours,allocated_material_kg,sales_order_id,status",
                headers
            ).catch(() => [] as DirectusScheduleRunRow[]),
            fetchItems<DirectusProductRow>(
                "/items/products?limit=-1&fields=product_id,product_code,product_name,unit_of_measurement",
                headers
            ).catch(() => [] as DirectusProductRow[]),
            fetchItems<DirectusUnitRow>(
                "/items/units?limit=-1&fields=unit_id,unit_name,unit_shortcut",
                headers
            ).catch(() => [] as DirectusUnitRow[]),
            fetchItems<DirectusWorkCenterRow>(
                "/items/manufacturing_work_centers?limit=-1&filter[is_active][_eq]=1&fields=work_center_id,work_center_name",
                headers
            ).catch(() => [] as DirectusWorkCenterRow[]),
            fetchItems<DirectusMatAllocationRow>(
                "/items/bia_calendar_schedule_material_allocations?limit=-1&fields=allocation_id,schedule_run_id,material_product_id,allocated_quantity",
                headers
            ).catch(() => [] as DirectusMatAllocationRow[]),
            fetchItems<DirectusRouteAssignmentRow>(
                "/items/bia_calendar_schedule_route_assignments?limit=-1&fields=assignment_id,schedule_run_id,route_id,work_center_id",
                headers
            ).catch(() => [] as DirectusRouteAssignmentRow[]),
            fetchItems<DirectusMfgRouteRow>(
                "/items/manufacturing_routes?limit=-1&fields=route_id,version_id,work_center_id,operation_id,sequence_order",
                headers
            ).catch(() => [] as DirectusMfgRouteRow[]),
            fetchItems<DirectusOperationRow>(
                "/items/manufacturing_operations?limit=-1&fields=id,operation_name",
                headers
            ).catch(() => [] as DirectusOperationRow[]),
            fetchItems<DirectusSalesOrderRow>(
                "/items/sales_order?limit=150&sort=-order_id&filter[order_status][_nin]=Cancelled,Delivered,Not Fulfilled&fields=order_id,order_no,customer_code,due_date,delivery_date,order_status",
                headers
            ).catch(() => [] as DirectusSalesOrderRow[]),
            fetchItems<DirectusSalesOrderDetailRow>(
                "/items/sales_order_details?limit=500&sort=-detail_id&fields=detail_id,order_id,product_id,ordered_quantity",
                headers
            ).catch(() => [] as DirectusSalesOrderDetailRow[]),
            fetchItems<DirectusCustomerRow>(
                "/items/customer?limit=500&fields=customer_code,customer_name,store_name",
                headers
            ).catch(() => [] as DirectusCustomerRow[]),
        ]);

        const productMap = new Map<number, DirectusProductRow>(
            productsRes.map((p) => [Number(p.product_id), p])
        );
        const unitMap = new Map<number, string>(
            unitsRes.map((u) => [
                Number(u.unit_id),
                u.unit_shortcut || u.unit_name || "PCS",
            ])
        );
        const workCenterMap = new Map<number, string>(
            workCentersRes.map((w) => [
                Number(w.work_center_id),
                w.work_center_name || `Work Center #${w.work_center_id}`,
            ])
        );
        const operationMap = new Map<number, string>(
            operationsRes.map((op) => [
                Number(op.id),
                op.operation_name || `Operation #${op.id}`,
            ])
        );
        const routeById = new Map<number, DirectusMfgRouteRow>(
            mfgRoutesRes.map((r) => [Number(r.route_id), r])
        );
        const routesByVersion = new Map<number, DirectusMfgRouteRow[]>();
        for (const r of mfgRoutesRes) {
            const vid = Number(r.version_id);
            const list = routesByVersion.get(vid) || [];
            list.push(r);
            routesByVersion.set(vid, list);
        }

        const customerMap = new Map<string, string>(
            customersRes.map((c) => [
                c.customer_code,
                c.customer_name || c.store_name || c.customer_code,
            ])
        );
        const soById = new Map<number, DirectusSalesOrderRow>(
            salesOrdersRes.map((so) => [Number(so.order_id), so])
        );

        const matAllocsByRun = new Map<number, CalendarPlanIngredientLine[]>();
        for (const alloc of matAllocationsRes) {
            const runId = Number(alloc.schedule_run_id);
            const matId = Number(alloc.material_product_id);
            const qty = Math.max(0, Math.round(Number(alloc.allocated_quantity || 0)));
            if (!runId || !matId || qty <= 0) continue;

            const matProd = productMap.get(matId);
            const uomLabel = matProd?.unit_of_measurement
                ? unitMap.get(Number(matProd.unit_of_measurement)) || "units"
                : "units";

            const list = matAllocsByRun.get(runId) || [];
            list.push({
                materialProductId: matId,
                materialCode: matProd?.product_code || `MAT-${matId}`,
                materialName: matProd?.product_name || `Material #${matId}`,
                allocatedQty: qty,
                uomLabel,
            });
            matAllocsByRun.set(runId, list);
        }

        const routeAssignMapByRun = new Map<number, Map<number, number>>();
        for (const assign of routeAssignmentsRes) {
            const runId = Number(assign.schedule_run_id);
            const routeId = Number(assign.route_id);
            const wcId = Number(assign.work_center_id);
            if (!runId || !routeId || !wcId) continue;

            const inner = routeAssignMapByRun.get(runId) || new Map<number, number>();
            inner.set(routeId, wcId);
            routeAssignMapByRun.set(runId, inner);
        }

        const linkedSoIds = new Set<number>();
        const todayStr = new Date().toISOString().split("T")[0];

        const calendarPlans: CalendarPlanRun[] = runsRes.map((row) => {
            const runId = Number(row.schedule_run_id);
            const prodId = Number(row.product_id || 0);
            const prod = productMap.get(prodId);
            const wcId = Number(row.work_center_id || 0);
            const rawStatus = String(row.status || "Active").trim() || "Active";
            const planningStage =
                rawStatus.toLowerCase() === "released" ? "planned" : "to_plan";

            const numericSoId = row.sales_order_id ? Number(row.sales_order_id) : null;
            if (numericSoId) {
                linkedSoIds.add(numericSoId);
            }
            const linkedSo = numericSoId ? soById.get(numericSoId) : undefined;

            const date = normalizeDateOnlyOrNull(row.schedule_date) || todayStr;
            const dueDate = normalizeDateOnlyOrNull(row.due_date) || date;

            const versionRoutes = row.version_id
                ? [...(routesByVersion.get(Number(row.version_id)) || [])].sort(
                      (a, b) => Number(a.sequence_order || 0) - Number(b.sequence_order || 0)
                  )
                : [];
            const overrideMap = routeAssignMapByRun.get(runId);

            const routeAssignments: CalendarPlanRouteLine[] = [];
            if (versionRoutes.length > 0) {
                for (const r of versionRoutes) {
                    const assignedWcId = overrideMap?.get(Number(r.route_id)) || Number(r.work_center_id);
                    routeAssignments.push({
                        routeId: Number(r.route_id),
                        sequenceOrder: Number(r.sequence_order || 0),
                        operationName: operationMap.get(Number(r.operation_id)) || `Operation #${r.operation_id}`,
                        workCenterName: workCenterMap.get(assignedWcId) || `Work Center #${assignedWcId}`,
                    });
                }
            } else if (overrideMap) {
                for (const [routeId, assignedWcId] of overrideMap.entries()) {
                    const route = routeById.get(routeId);
                    routeAssignments.push({
                        routeId,
                        sequenceOrder: Number(route?.sequence_order || 0),
                        operationName: route
                            ? operationMap.get(Number(route.operation_id)) || `Operation #${route.operation_id}`
                            : `Route #${routeId}`,
                        workCenterName: workCenterMap.get(assignedWcId) || `Work Center #${assignedWcId}`,
                    });
                }
                routeAssignments.sort((a, b) => a.sequenceOrder - b.sequenceOrder);
            }

            const ingredientAllocations = matAllocsByRun.get(runId) || [];
            const allocatedFromLines = ingredientAllocations.reduce(
                (sum, line) => sum + line.allocatedQty,
                0
            );
            const allocatedKg = Math.max(
                0,
                Math.round(Number(row.allocated_material_kg || 0)) || allocatedFromLines
            );

            return {
                id: String(runId),
                runCode: row.run_code || `SCH-${runId}`,
                planningStage,
                rawStatus,
                date,
                dueDate,
                productId: prodId,
                productCode: prod?.product_code || `FG-${prodId}`,
                productName: prod?.product_name || `Product #${prodId}`,
                uomLabel: prod?.unit_of_measurement
                    ? unitMap.get(Number(prod.unit_of_measurement)) || "PCS"
                    : "PCS",
                targetQty: Math.max(1, Math.round(Number(row.target_quantity || 1))),
                plannedHours: Number(row.planned_hours || 0),
                hoursPerShift: Number(row.hours_per_shift || 8),
                shift: normalizeShiftLabel(row.shift_option),
                workCenterId: wcId,
                workCenterName: wcId
                    ? workCenterMap.get(wcId) || `Work Center #${wcId}`
                    : "Unassigned",
                allocatedKg,
                ingredientAllocations,
                routeAssignments,
                linkedSoId: numericSoId ? `SO-${numericSoId}` : null,
                linkedSoNo: linkedSo?.order_no || (numericSoId ? `SO-${numericSoId}` : null),
                customerName: linkedSo?.customer_code
                    ? customerMap.get(linkedSo.customer_code) || linkedSo.customer_code
                    : null,
            };
        });

        const detailsByOrderId = new Map<number, DirectusSalesOrderDetailRow[]>();
        for (const d of soDetailsRes) {
            const oid = Number(d.order_id);
            const list = detailsByOrderId.get(oid) || [];
            list.push(d);
            detailsByOrderId.set(oid, list);
        }

        const unplannedSalesOrders: UnplannedSalesOrder[] = [];
        for (const so of salesOrdersRes) {
            const orderId = Number(so.order_id);
            if (!orderId || linkedSoIds.has(orderId)) continue;

            const details = detailsByOrderId.get(orderId) || [];
            const items: UnplannedSalesOrderItem[] = details.map((d) => {
                const pid = Number(d.product_id || 0);
                const prod = productMap.get(pid);
                return {
                    productId: pid,
                    productCode: prod?.product_code || `FG-${pid}`,
                    productName: prod?.product_name || `Product #${pid}`,
                    orderedQty: Number(d.ordered_quantity || 0),
                    uomLabel: prod?.unit_of_measurement
                        ? unitMap.get(Number(prod.unit_of_measurement)) || "PCS"
                        : "PCS",
                };
            });

            const totalQty = items.reduce((sum, item) => sum + item.orderedQty, 0);
            const dueDate =
                normalizeDateOnlyOrNull(so.due_date) ||
                normalizeDateOnlyOrNull(so.delivery_date);

            unplannedSalesOrders.push({
                id: `SO-${orderId}`,
                orderId,
                orderNo: so.order_no || `SO-${orderId}`,
                customerName: so.customer_code
                    ? customerMap.get(so.customer_code) || so.customer_code
                    : "Customer",
                orderStatus: so.order_status || "Open",
                dueDate,
                totalQty,
                items,
            });
        }

        const payload: CalendarSchedulePlanningPayload = {
            calendarPlans,
            unplannedSalesOrders,
        };

        return NextResponse.json(payload);
    } catch (error) {
        console.error("[Calendar of Schedule API] GET Error:", error);
        return NextResponse.json(
            {
                error:
                    error instanceof Error
                        ? error.message
                        : "Failed to load Calendar Planning schedule data",
            },
            { status: 500 }
        );
    }
}
