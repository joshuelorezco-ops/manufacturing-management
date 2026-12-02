import type { PurchaseOrderPaymentMode } from "@/modules/manufacturing-management/procurement/types";

export const PURCHASE_ORDER_DELIVERY_TERMS = [
    { value: "Delivery", label: "Local Delivery" },
    { value: "FOB (Free on Board)", label: "FOB (Free on Board)" },
    { value: "EXW (Ex Works)", label: "EXW (Ex Works)" },
    { value: "CIF (Cost, Insurance & Freight)", label: "CIF (Cost, Insurance & Freight)" },
    { value: "DDP (Delivered Duty Paid)", label: "DDP (Delivered Duty Paid)" },
    { value: "FOB / Delivery", label: "FOB / Delivery" }
] as const;

type PaymentTerm = {
    id: number;
    payment_name: string;
    payment_days?: number | null;
};

function normalizeTerm(value: string | null | undefined): string {
    return String(value || "")
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, " ")
        .trim();
}

function hasNumericPaymentDays(term: PaymentTerm): boolean {
    return term.payment_days !== null
        && term.payment_days !== undefined
        && String(term.payment_days).trim() !== ""
        && Number.isFinite(Number(term.payment_days));
}

export function resolveSupplierPaymentTermId(
    profileValue: string | number | null | undefined,
    paymentTerms: PaymentTerm[]
): number | null {
    if (!profileValue || !Array.isArray(paymentTerms) || paymentTerms.length === 0) return null;

    const trimmedValue = String(profileValue).trim();
    if (!trimmedValue) return null;

    // 1. Direct ID match if profileValue is or contains a valid numeric term id
    const numericDirect = Number(trimmedValue);
    if (Number.isSafeInteger(numericDirect) && numericDirect > 0) {
        const idMatch = paymentTerms.find(term => term.id === numericDirect);
        if (idMatch) return idMatch.id;
    }

    const normalizedProfile = normalizeTerm(trimmedValue);
    if (!normalizedProfile) return null;

    // 2. Exact normalized name match
    const exactMatch = paymentTerms.find(term => normalizeTerm(term.payment_name) === normalizedProfile);
    if (exactMatch) return exactMatch.id;

    // 3. Match by number of days (e.g. "Net 30 Days", "30 Days", "30")
    const profileDays = normalizedProfile.match(/\b(\d+)\b/);
    if (profileDays) {
        const days = Number(profileDays[1]);
        const dayMatch = paymentTerms.find(term => hasNumericPaymentDays(term) && Number(term.payment_days) === days);
        if (dayMatch) return dayMatch.id;

        // Also check if any payment_name has the same days
        const nameDayMatch = paymentTerms.find(term => {
            const termMatch = normalizeTerm(term.payment_name).match(/\b(\d+)\b/);
            return termMatch ? Number(termMatch[1]) === days : false;
        });
        if (nameDayMatch) return nameDayMatch.id;
    }

    // 4. Cash on delivery / COD match
    if (normalizedProfile.includes("cash on delivery") || normalizedProfile === "cod" || normalizedProfile.includes("cash")) {
        const cashMatch = paymentTerms.find(term => {
            const name = normalizeTerm(term.payment_name);
            return name.includes("cash on delivery") || name === "cod" || name.includes("cash");
        });
        if (cashMatch) return cashMatch.id;

        const zeroDayMatch = paymentTerms.find(term => hasNumericPaymentDays(term) && Number(term.payment_days) === 0);
        if (zeroDayMatch) return zeroDayMatch.id;
    }

    // 5. Substring / partial match fallback
    const partialMatch = paymentTerms.find(term => {
        const normName = normalizeTerm(term.payment_name);
        return normName.includes(normalizedProfile) || normalizedProfile.includes(normName);
    });
    if (partialMatch) return partialMatch.id;

    return null;
}

export function defaultPurchaseOrderPaymentModeId(paymentModes: PurchaseOrderPaymentMode[]): number | null {
    const activeModes = paymentModes
        .filter(mode => mode.is_active === undefined || mode.is_active === true || Number(mode.is_active) === 1)
        .slice()
        .sort((left, right) => {
            const orderDifference = Number(left.sort_order ?? 0) - Number(right.sort_order ?? 0);
            return orderDifference || left.mode_name.localeCompare(right.mode_name);
        });
    return activeModes[0]?.id ?? null;
}

export type PaymentTermCategory = "cod" | "credit" | "advance" | "other";

export function classifyPaymentTermCategory(term: PaymentTerm | null | undefined): PaymentTermCategory {
    if (!term) return "other";

    const name = normalizeTerm(term.payment_name);

    if (
        name.includes("advance") ||
        name.includes("prepay") ||
        name.includes("prepaid") ||
        name.includes("downpayment") ||
        name.includes("down payment") ||
        name === "cia" ||
        name.includes("cash in advance")
    ) {
        return "advance";
    }

    if (
        name.includes("cash on delivery") ||
        name === "cod" ||
        /\bcod\b/.test(name) ||
        name.includes("upon delivery") ||
        name.includes("on delivery")
    ) {
        return "cod";
    }

    if (hasNumericPaymentDays(term)) {
        const days = Number(term.payment_days);
        if (days > 0) return "credit";
        if (days === 0) return "cod";
    }

    if (
        /\bnet\s*\d+\b/.test(name) ||
        /\b\d+\s*days?\b/.test(name) ||
        name.includes("credit") ||
        name.includes("due date")
    ) {
        return "credit";
    }

    return "other";
}

type PaymentArrangementOption = {
    id: number;
    payment_type_name?: string;
    payment_name?: string;
    name?: string;
};

function getArrangementLabel(option: PaymentArrangementOption): string {
    return normalizeTerm(option.payment_type_name || option.payment_name || option.name);
}

function isAdvanceArrangement(label: string): boolean {
    return (
        label.includes("advance") ||
        label.includes("prepay") ||
        label.includes("prepaid") ||
        label.includes("downpayment") ||
        label.includes("down payment")
    );
}

function isCodArrangement(label: string): boolean {
    return (
        label.includes("cash on delivery") ||
        label === "cod" ||
        /\bcod\b/.test(label) ||
        label.includes("upon delivery") ||
        label.includes("on delivery") ||
        label.includes("upon receipt")
    );
}

function isCreditOnlyArrangement(label: string): boolean {
    return (
        label.includes("installment") ||
        label.includes("milestone") ||
        label.includes("due date") ||
        label.includes("credit") ||
        /\bnet\s*\d+\b/.test(label)
    );
}

export function filterPaymentArrangementsForTerm<T extends PaymentArrangementOption>(
    paymentTypes: T[],
    selectedTerm: PaymentTerm | null | undefined
): T[] {
    if (!Array.isArray(paymentTypes) || paymentTypes.length === 0) return [];
    const category = classifyPaymentTermCategory(selectedTerm);
    if (category === "other") return paymentTypes;

    let filtered: T[];
    if (category === "cod") {
        // Post-delivery / upon-receipt options; exclude advance/prepayment and credit-only (e.g. Installment)
        filtered = paymentTypes.filter(option => {
            const label = getArrangementLabel(option);
            return !isAdvanceArrangement(label) && !isCreditOnlyArrangement(label);
        });
    } else if (category === "credit") {
        // Credit-based options; exclude advance/prepayment and COD
        filtered = paymentTypes.filter(option => {
            const label = getArrangementLabel(option);
            return !isAdvanceArrangement(label) && !isCodArrangement(label);
        });
    } else {
        // Advance / prepayment terms: restrict to advance/downpayment options
        filtered = paymentTypes.filter(option => isAdvanceArrangement(getArrangementLabel(option)));
    }

    return filtered.length > 0 ? filtered : paymentTypes;
}
