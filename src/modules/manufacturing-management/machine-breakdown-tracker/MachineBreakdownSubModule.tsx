"use client";

import React from "react";
import { BreakdownTrackerProvider } from "@/modules/manufacturing-management/machine-breakdown-tracker/providers/BreakdownTrackerProvider";
import { BreakdownTrackerPage } from "@/modules/manufacturing-management/machine-breakdown-tracker/components/BreakdownTrackerPage";
import type { BreakdownViewTab } from "@/modules/manufacturing-management/machine-breakdown-tracker/types/breakdown.types";

export default function MachineBreakdownSubModule({
    initialView = "floor",
    hideNavTabs = true,
}: {
    initialView?: BreakdownViewTab;
    hideNavTabs?: boolean;
}) {
    return (
        <BreakdownTrackerProvider initialView={initialView}>
            <BreakdownTrackerPage hideNavTabs={hideNavTabs} />
        </BreakdownTrackerProvider>
    );
}
