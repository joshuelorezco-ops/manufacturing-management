import PreventiveMaintenanceModule from "@/modules/manufacturing-management/machine-breakdown-tracker/preventive-maintenance/PreventiveMaintenanceModule";
import { MachineBreakdownPageShell } from "../_page-shell";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = {
    title: "Preventive Maintenance | Machine Breakdown Tracker | VOS ERP",
    description: "Schedule, run, and revise machine preventive maintenance plans.",
};

export default function PreventiveMaintenancePage() {
    return (
        <MachineBreakdownPageShell submoduleTitle="Preventive Maintenance">
            <PreventiveMaintenanceModule />
        </MachineBreakdownPageShell>
    );
}
