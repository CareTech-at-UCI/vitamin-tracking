"use client";

import { useDashboardWeekVitamins } from "@/lib/dashboard-week-vitamins";
import Link from "next/link";
import { useState } from "react";
import { VitaminGoals, VitaminVisualization } from "@/app/dashboard/_components";

export default function Dashboard() {
    const week = useDashboardWeekVitamins();
    const [mobileTab, setMobileTab] = useState<"goals" | "visualization">("visualization");

    return (
        <main className="min-h-screen bg-[#FFFDEE] px-6 py-4 md:px-8 md:py-6 lg:px-16 lg:py-8 flex flex-col gap-4 md:gap-6">

            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 md:gap-0">
                
                <Link
                    href="/profile"
                    className="md:order-2 flex items-center gap-1 bg-[#26612F] text-[#FDFAE7] font-body font-medium text-sm md:text-[1.25rem] leading-none tracking-[-0.05em] px-4 md:px-6 py-1.5 md:py-2 rounded-full self-start md:self-auto"
                >
                    Profile Info
                    <img src="/curly-arrow-icon.svg" alt="" width={24} height={18} />
                </Link>

                <h1
                    className="md:order-1 font-semibold leading-none tracking-tight text-[#0F3D2E] text-3xl md:text-5xl lg:text-[64px]"
                    style={{ fontFamily: '"Montserrat Alternates"' }}
                >
                    Dashboard
                </h1>

            </div>

            {/* Two-box row — desktop shows both, mobile shows one at a time */}
            <div className="flex flex-col md:flex-row gap-10 items-stretch">

                <div className={`md:flex-[832] md:min-w-0 flex w-full md:w-auto ${mobileTab === "goals" ? "flex" : "hidden"} md:flex`}>
                    <VitaminGoals week={week} onToggle={() => setMobileTab("visualization")} />
                </div>

                <div className={`md:flex-[473] md:min-w-0 flex w-full md:w-auto ${mobileTab === "visualization" ? "flex" : "hidden"} md:flex`}>
                    <VitaminVisualization week={week} onToggle={() => setMobileTab("goals")} />
                </div>

            </div>


            {/* Food Recommendations label */}
            {/* <h2 className="font-display text-xl md:text-2xl lg:text-[2.5rem] font-semibold leading-none tracking-[-0.08em] text-[#0A3323]">Food Recommendations</h2> */}

            {/* Recent Food button — bottom right */}
            <div className="hidden md:flex justify-end gap-3">
                <Link
                    href="/scan"
                    className="flex items-center gap-1 bg-[#26612F] text-[#FDFAE7] font-body font-medium text-[1.25rem] leading-none tracking-[-0.05em] px-6 py-2 rounded-full"
                >
                    Scan Instructions
                    <img src="/curly-arrow-icon.svg" alt="" width={24} height={18} />
                </Link>

                <Link
                    href="/recent-foods"
                    className="flex items-center gap-1 bg-[#26612F] text-[#FDFAE7] font-body font-medium text-[1.25rem] leading-none tracking-[-0.05em] px-6 py-2 rounded-full"
                >
                    Recent Food
                    <img src="/curly-arrow-icon.svg" alt="" width={24} height={18} />
                </Link>

            </div>

        </main>
    );
}
