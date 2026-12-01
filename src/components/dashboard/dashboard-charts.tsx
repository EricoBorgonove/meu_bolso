"use client";

import type { ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { MonthlyTotals } from "@/components/dashboard/types";
import { usePrivacy } from "@/components/privacy/privacy-provider";
import { cardClass } from "@/components/ui/styles";
import { formatCurrencyBRL } from "@/lib/format";
import { hiddenMoney } from "@/lib/privacy";
import { cn } from "@/lib/utils";

interface DashboardChartsProps {
  monthlyBars: MonthlyTotals[];
  categoryExpenses: { name: string; value: number; color: string }[];
}

const compact = new Intl.NumberFormat("pt-BR", { notation: "compact", compactDisplay: "short" });
const axisTick = { fill: "#64748b", fontSize: 11 };

function ChartCard({ title, subtitle, empty, children }: {
  title: string;
  subtitle: string;
  empty: string | null;
  children: ReactNode;
}) {
  return (
    <section className={cn(cardClass, "min-w-0 p-4 sm:p-5")}>
      <h2 className="text-base font-semibold text-emerald-950">{title}</h2>
      <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
      <div className="mt-4 h-64 w-full min-w-0 sm:h-72">
        {empty ? (
          <p className="flex h-full items-center justify-center text-center text-sm text-slate-500">{empty}</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">{children}</ResponsiveContainer>
        )}
      </div>
    </section>
  );
}

export function DashboardCharts({ monthlyBars, categoryExpenses }: DashboardChartsProps) {
  const { hidden } = usePrivacy();
  const money = (value: unknown) => (hidden ? hiddenMoney : formatCurrencyBRL(Number(value ?? 0)));
  const noMonthlyData = monthlyBars.every(({ receitas, despesas }) => receitas === 0 && despesas === 0);

  return (
    <div className="grid gap-4 sm:gap-6 lg:grid-cols-2">
      <ChartCard
        title="Receitas × despesas"
        subtitle="Últimos seis meses"
        empty={noMonthlyData ? "Sem lançamentos no período. Registre transações para ver o gráfico." : null}
      >
        <BarChart data={monthlyBars} margin={{ top: 8, right: 4, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
          <XAxis dataKey="label" tick={axisTick} interval={0} tickMargin={6} />
          <YAxis
            tick={axisTick}
            width={56}
            tickFormatter={(value) => (hidden ? "•••" : compact.format(Number(value)))}
          />
          <Tooltip formatter={money} contentStyle={{ borderRadius: 12, border: "1px solid #d1fae5" }} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
          <Bar dataKey="receitas" name="Receitas" fill="#059669" radius={[6, 6, 0, 0]} />
          <Bar dataKey="despesas" name="Despesas" fill="#f43f5e" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ChartCard>

      <ChartCard
        title="Despesas por categoria"
        subtitle="Mês atual"
        empty={categoryExpenses.length === 0 ? "Nenhuma despesa categorizada neste mês." : null}
      >
        <PieChart>
          <Pie data={categoryExpenses} dataKey="value" nameKey="name" cx="50%" cy="45%" outerRadius="75%">
            {categoryExpenses.map((entry) => (
              <Cell key={`${entry.name}-${entry.color}`} fill={entry.color} stroke="#fff" strokeWidth={1} />
            ))}
          </Pie>
          <Tooltip formatter={money} />
          <Legend wrapperStyle={{ fontSize: 12 }} />
        </PieChart>
      </ChartCard>
    </div>
  );
}
