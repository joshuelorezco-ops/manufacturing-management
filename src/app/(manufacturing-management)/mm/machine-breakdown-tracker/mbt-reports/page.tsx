import MbtReportsModule from "@/modules/manufacturing-management/machine-breakdown-tracker/mbt-reports/MbtReportsModule";
import { MachineBreakdownPageShell } from "../_page-shell";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = {
    title: "MBT Reports | Machine Breakdown Tracker | VOS ERP",
    description: "Reliability, downtime, PM compliance, and spare parts analytics.",
};

export default function MbtReportsPage() {
    return (
        <MachineBreakdownPageShell submoduleTitle="MBT Reports">
            <MbtReportsModule />
        </MachineBreakdownPageShell>
    );
}
