"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import type { MonthlyTotals } from "@/components/dashboard/types";
import { formatCurrencyBRL } from "@/lib/format";

interface DashboardChartsProps {
  monthlyBars: MonthlyTotals[];
  categoryExpenses: { name: string; value: number; color: string }[];
}

export function DashboardCharts({ monthlyBars, categoryExpenses }: DashboardChartsProps) {
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-emerald-100/80 bg-white/90 p-5 shadow-sm backdrop-blur">
        <h2 className="text-base font-semibold text-emerald-950">Receitas × despesas</h2>
        <p className="mt-1 text-sm text-slate-500">Últimos seis meses</p>
        <div className="mt-4 h-72 w-full min-w-0">
          {monthlyBars.every(({ receitas, despesas }) => receitas === 0 && despesas === 0) ? (
            <p className="flex h-full items-center justify-center text-sm text-slate-500">
              Sem lançamentos no período. Registre transações para ver o gráfico.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyBars} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fill: "#64748b", fontSize: 12 }} />
                <YAxis
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  tickFormatter={(v) =>
                    new Intl.NumberFormat("pt-BR", {
                      notation: "compact",
                      compactDisplay: "short",
                    }).format(Number(v))
                  }
                />
                <Tooltip
                  formatter={(value) =>
                    formatCurrencyBRL(
                      typeof value === "number" ? value : Number(value ?? 0),
                    )
                  }
                  contentStyle={{
                    borderRadius: 12,
                    border: "1px solid #d1fae5",
                  }}
                />
                <Legend />
                <Bar dataKey="receitas" name="Receitas" fill="#059669" radius={[6, 6, 0, 0]} />
                <Bar dataKey="despesas" name="Despesas" fill="#f43f5e" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-emerald-100/80 bg-white/90 p-5 shadow-sm backdrop-blur">
        <h2 className="text-base font-semibold text-emerald-950">Despesas por categoria</h2>
        <p className="mt-1 text-sm text-slate-500">Mês atual (valores absolutos)</p>
        <div className="mt-4 h-72 w-full min-w-0">
          {categoryExpenses.length === 0 ? (
            <p className="flex h-full items-center justify-center text-sm text-slate-500">
              Nenhuma despesa categorizada neste mês.
            </p>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={categoryExpenses}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  outerRadius={100}
                  label={({ name, percent }) =>
                    `${name ?? ""} (${((percent ?? 0) * 100).toFixed(0)}%)`
                  }
                >
                  {categoryExpenses.map((entry) => (
                    <Cell key={JSON.stringify([entry.name, entry.color])} fill={entry.color} stroke="#fff" strokeWidth={1} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) =>
                    formatCurrencyBRL(
                      typeof value === "number" ? value : Number(value ?? 0),
                    )
                  }
                />
              </PieChart>
            </ResponsiveContainer>
          )}
        </div>
      </section>
    </div>
  );
}
