// Shared chart styling: dark + soft-orange palette, rounded bars, light dashed grid, dot legend.
export const INK = "#1c1c1e";
export const ORANGE = "#f0a46c";
export const PALETTE = [INK, ORANGE, "#f7cfae", "#55555b", "#d98b4f", "#a8a8ae", "#e9e2da"];

export const axisProps = { tickLine: false, axisLine: false, tick: { fontSize: 10, fill: "#8b8b92" } };
export const gridProps = { strokeDasharray: "3 4", stroke: "#e4e4e0", vertical: false };

export const tooltipProps = {
  cursor: { fill: "rgba(240,164,108,0.10)" },
  contentStyle: { borderRadius: 12, border: "none", boxShadow: "0 6px 24px rgba(0,0,0,0.12)", fontSize: 12 },
  itemStyle: { padding: 0 },
};

export function ChartHeader({ title, subtitle, legend }) {
  return (
    <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
      <div>
        <div className="text-sm font-semibold">{title}</div>
        {subtitle && <div className="text-xs text-muted-foreground">{subtitle}</div>}
      </div>
      <div className="flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
        {legend.map(([label, color]) => (
          <span key={label} className="flex items-center gap-1"><span className="inline-block h-2 w-2 rounded-full" style={{ background: color }} />{label}</span>
        ))}
      </div>
    </div>
  );
}
