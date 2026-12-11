import ReportBreakdownModule from "@/modules/manufacturing-management/machine-breakdown-tracker/report-breakdown/ReportBreakdownModule";
import { MachineBreakdownPageShell } from "../_page-shell";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = {
    title: "Report Breakdown | Machine Breakdown Tracker | VOS ERP",
    description: "Log a stopped or faulty machine.",
};

export default function ReportBreakdownPage() {
    return (
        <MachineBreakdownPageShell submoduleTitle="Report Breakdown">
            <ReportBreakdownModule />
        </MachineBreakdownPageShell>
    );
}
