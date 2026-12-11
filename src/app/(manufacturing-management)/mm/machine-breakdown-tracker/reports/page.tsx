import ReportsModule from "@/modules/manufacturing-management/machine-breakdown-tracker/reports/ReportsModule";
import { MachineBreakdownPageShell } from "../_page-shell";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = {
    title: "Reports | Machine Breakdown Tracker | VOS ERP",
    description: "Reliability, downtime, PM compliance, and spare parts analytics.",
};

export default function ReportsPage() {
    return (
        <MachineBreakdownPageShell submoduleTitle="Reports">
            <ReportsModule />
        </MachineBreakdownPageShell>
    );
}
