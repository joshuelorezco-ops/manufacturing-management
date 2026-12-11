import FloorStatusModule from "@/modules/manufacturing-management/machine-breakdown-tracker/floor-status/FloorStatusModule";
import { MachineBreakdownPageShell } from "../_page-shell";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = {
    title: "Floor Status | Machine Breakdown Tracker | VOS ERP",
    description: "Live status of every machine on the shop floor.",
};

export default function FloorStatusPage() {
    return (
        <MachineBreakdownPageShell submoduleTitle="Floor Status">
            <FloorStatusModule />
        </MachineBreakdownPageShell>
    );
}
