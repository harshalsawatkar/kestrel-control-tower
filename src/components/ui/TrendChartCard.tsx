"use client";

import React from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { SectionCard, type SectionAccent } from "./SectionCard";

export interface ChartSeriesConfig {
  dataKey: string;
  name: string;
  color: string;
}

export interface TrendChartCardProps {
  title: string;
  subtitle?: string;
  accent?: SectionAccent;
  action?: { label: string; onClick: () => void };
  chartType?: "line" | "bar";
  data: Record<string, unknown>[];
  xKey: string;
  series: ChartSeriesConfig[];
  yDomain?: [number | "auto", number | "auto"];
  heightClass?: string;
  className?: string;
}

const TOOLTIP_STYLE = {
  backgroundColor: "#ffffff",
  borderColor: "#dadce0",
  borderRadius: "12px",
  boxShadow: "0 4px 12px rgba(0,0,0,0.08)",
  fontSize: 12,
};

export const TrendChartCard = React.memo(function TrendChartCard({
  title,
  subtitle,
  accent = "neutral",
  action,
  chartType = "line",
  data,
  xKey,
  series,
  yDomain,
  heightClass = "h-64",
  className = "",
}: TrendChartCardProps) {
  return (
    <SectionCard
      title={title}
      subtitle={subtitle}
      accent={accent}
      action={action}
      className={className}
    >
      <div className={`${heightClass} w-full`}>
        <ResponsiveContainer width="100%" height="100%" debounce={50}>
          {chartType === "bar" ? (
            <BarChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
              <XAxis dataKey={xKey} stroke="#5f6368" fontSize={11} />
              <YAxis stroke="#5f6368" fontSize={11} domain={yDomain} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              {series.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
              {series.map((s) => (
                <Bar
                  key={s.dataKey}
                  dataKey={s.dataKey}
                  name={s.name}
                  fill={s.color}
                  radius={[6, 6, 0, 0]}
                  isAnimationActive={false}
                />
              ))}
            </BarChart>
          ) : (
            <LineChart data={data}>
              <CartesianGrid strokeDasharray="3 3" stroke="#e8eaed" />
              <XAxis dataKey={xKey} stroke="#5f6368" fontSize={11} />
              <YAxis stroke="#5f6368" fontSize={11} domain={yDomain} />
              <Tooltip contentStyle={TOOLTIP_STYLE} />
              {series.length > 1 && <Legend wrapperStyle={{ fontSize: 11 }} />}
              {series.map((s) => (
                <Line
                  key={s.dataKey}
                  type="monotone"
                  dataKey={s.dataKey}
                  name={s.name}
                  stroke={s.color}
                  strokeWidth={2}
                  dot={false}
                  isAnimationActive={false}
                />
              ))}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </SectionCard>
  );
});
