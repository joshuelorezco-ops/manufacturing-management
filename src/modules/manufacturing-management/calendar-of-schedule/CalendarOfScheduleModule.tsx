"use client";

import React from "react";
import { RefreshCw } from "lucide-react";
import { useCalendarOfSchedule } from "./hooks/useCalendarOfSchedule";
import { CalendarGrid } from "./components/CalendarGrid";
import { ScheduleDetailsPanel } from "./components/ScheduleDetailsPanel";

export default function CalendarOfScheduleModule() {
    const {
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
        reloadData,
    } = useCalendarOfSchedule();

    const toPlanRuns = calendarPlans.filter((p) => p.planningStage === "to_plan");
    const plannedRuns = calendarPlans.filter((p) => p.planningStage === "planned");
    const datedUnplannedSos = unplannedSalesOrders.filter((so) => Boolean(so.dueDate));
    const undatedUnplannedSos = unplannedSalesOrders.filter((so) => !so.dueDate);

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b pb-4 gap-4">
                <div>
                    <h3 className="text-base font-bold text-foreground">Calendar of Schedule</h3>
                    <p className="text-xs text-muted-foreground">
                        Monitor Calendar Planning runs (both To Plan drafts and Planned posted runs), unscheduled Sales Orders, floor Job Orders, and incoming material ETAs.
                    </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    {/* Filter Selector tabs */}
                    <div className="flex flex-wrap rounded-lg border bg-muted/10 p-0.5 text-xs font-bold w-fit">
                        <button
                            type="button"
                            onClick={() => setFilterMode("all")}
                            className={`px-3 py-1 rounded-md transition-colors ${
                                filterMode === "all"
                                    ? "bg-background text-foreground shadow-xs"
                                    : "text-muted-foreground hover:text-foreground"
                            }`}
                        >
                            All Schedules
                        </button>
                        <button
                            type="button"
                            onClick={() => setFilterMode("planning")}
                            className={`px-3 py-1 rounded-md transition-colors ${
                                filterMode === "planning"
                                    ? "bg-background text-foreground shadow-xs"
                                    : "text-muted-foreground hover:text-foreground"
                            }`}
                        >
                            Calendar Planning
                        </button>
                        <button
                            type="button"
                            onClick={() => setFilterMode("jo")}
                            className={`px-3 py-1 rounded-md transition-colors ${
                                filterMode === "jo"
                                    ? "bg-background text-foreground shadow-xs"
                                    : "text-muted-foreground hover:text-foreground"
                            }`}
                        >
                            Job Orders Only
                        </button>
                        <button
                            type="button"
                            onClick={() => setFilterMode("shipments")}
                            className={`px-3 py-1 rounded-md transition-colors ${
                                filterMode === "shipments"
                                    ? "bg-background text-foreground shadow-xs"
                                    : "text-muted-foreground hover:text-foreground"
                            }`}
                        >
                            Incoming ETAs
                        </button>
                    </div>

                    <button
                        type="button"
                        onClick={reloadData}
                        disabled={loadingShipments}
                        className="inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold text-muted-foreground hover:bg-muted disabled:opacity-50"
                    >
                        <RefreshCw
                            className={`h-3.5 w-3.5 ${loadingShipments ? "animate-spin" : ""}`}
                        />
                        Refresh
                    </button>
                </div>
            </div>

            {/* Summary Metrics Strip (Calendar Planning To Plan vs Planned + JOs + ETAs) */}
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="rounded-xl border border-dashed border-amber-500/40 bg-amber-500/5 p-3.5">
                    <span className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300">
                        To Plan (Draft Runs)
                    </span>
                    <div className="mt-1 flex items-baseline justify-between">
                        <span className="text-lg font-extrabold text-foreground">
                            {toPlanRuns.length}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                            {toPlanRuns
                                .reduce((sum, r) => sum + r.targetQty, 0)
                                .toLocaleString()}{" "}
                            units
                        </span>
                    </div>
                </div>

                <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-3.5">
                    <span className="text-[10px] font-bold uppercase text-indigo-700 dark:text-indigo-300">
                        Planned (Posted Runs)
                    </span>
                    <div className="mt-1 flex items-baseline justify-between">
                        <span className="text-lg font-extrabold text-foreground">
                            {plannedRuns.length}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                            {plannedRuns
                                .reduce((sum, r) => sum + r.targetQty, 0)
                                .toLocaleString()}{" "}
                            units
                        </span>
                    </div>
                </div>

                <div className="rounded-xl border border-dashed border-purple-500/35 bg-purple-500/5 p-3.5">
                    <span className="text-[10px] font-bold uppercase text-purple-700 dark:text-purple-300">
                        SO To Plan (Unscheduled)
                    </span>
                    <div className="mt-1 flex items-baseline justify-between">
                        <span className="text-lg font-extrabold text-foreground">
                            {unplannedSalesOrders.length}
                        </span>
                        <span className="text-[11px] text-muted-foreground">
                            {datedUnplannedSos.length} on calendar
                        </span>
                    </div>
                </div>

                <div className="rounded-xl border bg-card p-3.5">
                    <span className="text-[10px] font-bold uppercase text-muted-foreground">
                        Job Orders &amp; Incoming ETAs
                    </span>
                    <div className="mt-1 flex items-baseline justify-between">
                        <span className="text-lg font-extrabold text-foreground">
                            {jobOrders.length} JO / {shipments.length} ETA
                        </span>
                    </div>
                </div>
            </div>

            {/* Calendar & Details Layout */}
            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
                {/* Main Calendar View (Left Column) */}
                <div className="lg:col-span-3 space-y-4">
                    <CalendarGrid
                        currentDate={currentDate}
                        jobOrders={jobOrders}
                        calendarPlans={calendarPlans}
                        unplannedSalesOrders={unplannedSalesOrders}
                        shipments={shipments}
                        filterMode={filterMode}
                        loadingShipments={loadingShipments}
                        handleSelectJO={handleSelectJO}
                        handleSelectShipment={handleSelectShipment}
                        handleSelectPlan={handleSelectPlan}
                        handleSelectUnplannedSo={handleSelectUnplannedSo}
                        nextMonth={nextMonth}
                        prevMonth={prevMonth}
                        handleResetDate={handleResetDate}
                    />

                    {/* Undated Sales Orders still awaiting planning */}
                    {(filterMode === "all" || filterMode === "planning") &&
                        undatedUnplannedSos.length > 0 && (
                            <div className="rounded-xl border border-dashed border-purple-500/35 bg-purple-500/5 p-4 space-y-2">
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-purple-700 dark:text-purple-300">
                                        Open Sales Orders To Plan (No Due Date Set — {undatedUnplannedSos.length})
                                    </span>
                                    <span className="text-[11px] text-muted-foreground">
                                        Click an order to inspect items
                                    </span>
                                </div>
                                <div className="flex flex-wrap gap-1.5">
                                    {undatedUnplannedSos.map((so) => (
                                        <button
                                            key={so.id}
                                            type="button"
                                            onClick={() => handleSelectUnplannedSo(so)}
                                            className="px-2 py-1 rounded border border-dashed border-purple-500/35 bg-background text-[11px] font-semibold text-purple-700 hover:bg-purple-500/10 dark:text-purple-300"
                                        >
                                            📋 {so.orderNo} — {so.customerName} (
                                            {so.totalQty.toLocaleString()})
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                </div>

                {/* Details side Panel (Right Column) */}
                <div className="space-y-6">
                    <ScheduleDetailsPanel
                        selectedJO={selectedJO}
                        setSelectedJO={setSelectedJO}
                        selectedShipment={selectedShipment}
                        setSelectedShipment={setSelectedShipment}
                        selectedPlan={selectedPlan}
                        setSelectedPlan={setSelectedPlan}
                        selectedUnplannedSo={selectedUnplannedSo}
                        setSelectedUnplannedSo={setSelectedUnplannedSo}
                    />
                </div>
            </div>
        </div>
    );
}
