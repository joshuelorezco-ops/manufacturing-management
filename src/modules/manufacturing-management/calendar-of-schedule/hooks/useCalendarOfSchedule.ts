import { useCallback, useEffect, useState } from "react";
import {
    CalendarPlanRun,
    IncomingShipment,
    JobOrder,
    ScheduleFilterMode,
    UnplannedSalesOrder,
} from "../types";
import {
    fetchCalendarSchedulePlanning,
    fetchShipments,
} from "../services/calendar-api";

export function useCalendarOfSchedule() {
    const [currentDate, setCurrentDate] = useState(new Date());
    const [jobOrders, setJobOrders] = useState<JobOrder[]>([]);

    // Calendar Planning (Draft/To Plan + Posted/Planned runs + Unplanned SOs)
    const [calendarPlans, setCalendarPlans] = useState<CalendarPlanRun[]>([]);
    const [unplannedSalesOrders, setUnplannedSalesOrders] = useState<UnplannedSalesOrder[]>([]);

    // Shipments state
    const [shipments, setShipments] = useState<IncomingShipment[]>([]);
    const [loadingShipments, setLoadingShipments] = useState(false);

    // Filter controls
    const [filterMode, setFilterMode] = useState<ScheduleFilterMode>("all");

    // Selected entity detail pane
    const [selectedJO, setSelectedJO] = useState<JobOrder | null>(null);
    const [selectedShipment, setSelectedShipment] = useState<IncomingShipment | null>(null);
    const [selectedPlan, setSelectedPlan] = useState<CalendarPlanRun | null>(null);
    const [selectedUnplannedSo, setSelectedUnplannedSo] =
        useState<UnplannedSalesOrder | null>(null);

    const loadData = useCallback(async () => {
        setLoadingShipments(true);
        try {
            const [planningRes, shipmentsRes, joRes] = await Promise.allSettled([
                fetchCalendarSchedulePlanning(),
                fetchShipments(),
                fetch("/api/manufacturing/planning-engineering", { cache: "no-store" }).then(
                    (res) => {
                        if (!res.ok) throw new Error("Failed to load Job Orders");
                        return res.json();
                    }
                ),
            ]);

            if (planningRes.status === "fulfilled") {
                setCalendarPlans(planningRes.value.calendarPlans ?? []);
                setUnplannedSalesOrders(planningRes.value.unplannedSalesOrders ?? []);
            } else {
                console.error("Error fetching calendar planning data:", planningRes.reason);
            }

            if (shipmentsRes.status === "fulfilled") {
                setShipments(Array.isArray(shipmentsRes.value) ? shipmentsRes.value : []);
            } else {
                console.error("Error fetching shipments:", shipmentsRes.reason);
            }

            if (joRes.status === "fulfilled") {
                setJobOrders(Array.isArray(joRes.value) ? joRes.value : []);
            } else {
                console.error("Error fetching job orders:", joRes.reason);
            }
        } catch (e) {
            console.error("Error loading calendar schedule data:", e);
        } finally {
            setLoadingShipments(false);
        }
    }, []);

    useEffect(() => {
        loadData();
    }, [loadData]);

    const nextMonth = () => {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        setCurrentDate(new Date(year, month + 1, 1));
    };

    const prevMonth = () => {
        const year = currentDate.getFullYear();
        const month = currentDate.getMonth();
        setCurrentDate(new Date(year, month - 1, 1));
    };

    const handleSelectJO = (jo: JobOrder) => {
        setSelectedShipment(null);
        setSelectedPlan(null);
        setSelectedUnplannedSo(null);
        setSelectedJO(jo);
    };

    const handleSelectShipment = (ship: IncomingShipment) => {
        setSelectedJO(null);
        setSelectedPlan(null);
        setSelectedUnplannedSo(null);
        setSelectedShipment(ship);
    };

    const handleSelectPlan = (plan: CalendarPlanRun) => {
        setSelectedJO(null);
        setSelectedShipment(null);
        setSelectedUnplannedSo(null);
        setSelectedPlan(plan);
    };

    const handleSelectUnplannedSo = (so: UnplannedSalesOrder) => {
        setSelectedJO(null);
        setSelectedShipment(null);
        setSelectedPlan(null);
        setSelectedUnplannedSo(so);
    };

    const handleResetDate = () => {
        setCurrentDate(new Date());
    };

    return {
        currentDate,
        jobOrders,
        calendarPlans,
        unplannedSalesOrders,
        shipments,
        loadingShipments,
        filterMode,
        setFilterMode,
        selectedJO,
        setSelectedJO,
        selectedShipment,
        setSelectedShipment,
        selectedPlan,
        setSelectedPlan,
        selectedUnplannedSo,
        setSelectedUnplannedSo,
        nextMonth,
        prevMonth,
        handleSelectJO,
        handleSelectShipment,
        handleSelectPlan,
        handleSelectUnplannedSo,
        handleResetDate,
        reloadData: loadData,
    };
}
