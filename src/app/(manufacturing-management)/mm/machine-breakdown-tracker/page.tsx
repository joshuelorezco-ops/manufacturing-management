import MachineBreakdownSubModule from "@/modules/manufacturing-management/machine-breakdown-tracker/MachineBreakdownSubModule";
import { MachineBreakdownPageShell } from "./_page-shell";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = {
    title: "Machine Breakdown Tracker | VOS ERP",
    description: "Track machine breakdowns from report to verified repair with Shop Floor Execution sync.",
};

export default function MachineBreakdownTrackerPage() {
    return (
        <MachineBreakdownPageShell>
            <MachineBreakdownSubModule initialView="floor" hideNavTabs={false} />
        </MachineBreakdownPageShell>
    );
}
