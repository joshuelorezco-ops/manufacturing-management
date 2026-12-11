import SparePartsModule from "@/modules/manufacturing-management/machine-breakdown-tracker/spare-parts/SparePartsModule";
import { MachineBreakdownPageShell } from "../_page-shell";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata = {
    title: "Spare Parts | Machine Breakdown Tracker | VOS ERP",
    description: "Register spare parts, track stock, and manage technician custody.",
};

export default function SparePartsPage() {
    return (
        <MachineBreakdownPageShell submoduleTitle="Spare Parts">
            <SparePartsModule />
        </MachineBreakdownPageShell>
    );
}
