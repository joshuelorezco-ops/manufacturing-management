import type { CanonicalJobOrderStatus } from "../job-order-status";

export interface DailyBreakdownItem {
    day: number;
    date: string;
    status: string;
    quantity: number;
}

export interface RoutingStep {
    routing_id: number;
    sequence_order: number;
    operation_name: string;
    duration_hours: number;
}

export interface JobOrder {
    jo_id: string;
    order_no: string;
    product_id: number;
    product_name: string;
    quantity: number;
    due_date: string;
    status: CanonicalJobOrderStatus;
    is_batched?: boolean;
    bom?: unknown;
    routings?: RoutingStep[];
    shiftOption?: string;
    dailyBreakdown?: DailyBreakdownItem[] | null;
}

export interface IncomingShipment {
    shipment_id: number;
    reference_number: string;
    purchase_order_no?: string;
    shipper: string;
    carrier: string;
    estimated_delivery_date: string;
    actual_delivery_date?: string;
    status: string;
    notes?: string;
    lead_time_receiving?: string;
    date_received?: string;
    created_at?: string;
}

export type CalendarPlanningStage = "to_plan" | "planned";

export interface CalendarPlanIngredientLine {
    materialProductId: number;
    materialCode: string;
    materialName: string;
    allocatedQty: number;
    uomLabel: string;
}

export interface CalendarPlanRouteLine {
    routeId: number;
    sequenceOrder: number;
    operationName: string;
    workCenterName: string;
}

export interface CalendarPlanRun {
    id: string;
    runCode: string;
    planningStage: CalendarPlanningStage;
    rawStatus: string;
    date: string; // YYYY-MM-DD (Scheduled Production Date)
    dueDate: string; // YYYY-MM-DD
    productId: number;
    productCode: string;
    productName: string;
    uomLabel: string;
    targetQty: number;
    plannedHours: number;
    hoursPerShift: number;
    shift: string;
    workCenterId: number;
    workCenterName: string;
    allocatedKg: number;
    ingredientAllocations: CalendarPlanIngredientLine[];
    routeAssignments: CalendarPlanRouteLine[];
    linkedSoId: string | null;
    linkedSoNo: string | null;
    customerName: string | null;
}

export interface UnplannedSalesOrderItem {
    productId: number;
    productCode: string;
    productName: string;
    orderedQty: number;
    uomLabel: string;
}

export interface UnplannedSalesOrder {
    id: string;
    orderId: number;
    orderNo: string;
    customerName: string;
    orderStatus: string;
    dueDate: string | null; // YYYY-MM-DD or null if undated
    totalQty: number;
    items: UnplannedSalesOrderItem[];
}

export interface CalendarSchedulePlanningPayload {
    calendarPlans: CalendarPlanRun[];
    unplannedSalesOrders: UnplannedSalesOrder[];
}

export type ScheduleFilterMode = "all" | "planning" | "jo" | "shipments";
