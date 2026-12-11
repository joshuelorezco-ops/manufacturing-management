import RepairBoardModule from "@/modules/manufacturing-management/machine-breakdown-tracker/repair-board/RepairBoardModule";
import { MachineBreakdownPageShell } from "../_page-shell";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = {
    title: "Repair Board | Machine Breakdown Tracker | VOS ERP",
    description: "Track breakdown tickets from report to verified running.",
};

export default function RepairBoardPage() {
    return (
        <MachineBreakdownPageShell submoduleTitle="Repair Board">
            <RepairBoardModule />
        </MachineBreakdownPageShell>
    );
}
