import { useMemo } from 'react';
import { useReducedMotion } from '@x10/shared/ui';

import { toYmd, type BacklogSimulation, type OrderRiskEvaluation } from '../domain/calendar';
import type { CarrierHoliday, DeliveryPromise, Service, WarehouseDay } from '../model';

export type DispatchLens = 'daysLeft' | 'region' | 'tier' | 'atRisk' | 'capacity';

export interface ServiceRowData {
  service: Service;
  calculatedLastOrderAt: string;
  publicLastOrderAt: string;
  promise: DeliveryPromise | null;
  orderCount: number;
  atRiskCount: number;
  disagrees: boolean;
}

interface PillarBoxSvgProps {
  year: string;
  rows: ServiceRowData[];
  holidays: CarrierHoliday[];
  warehouseDays: WarehouseDay[];
  sim: BacklogSimulation;
  orderEvals: OrderRiskEvaluation[];
  lens: DispatchLens;
  roleView: 'ops' | 'marketing';
  selectedServiceId: string | null;
  onSelectService: (id: string | null) => void;
}

const DAYS = Array.from({ length: 16 }, (_, i) => 10 + i); // Dec 10..25
const REGION_COLOR: Record<string, string> = {
  Metro: '#9f1239',
  Regional: '#b45309',
  Islands: '#1d4ed8',
};

const C = {
  fg: 'var(--color-fg)',
  bg: 'var(--color-bg)',
  surface: 'var(--color-surface)',
  muted: 'var(--color-muted)',
  accent: 'var(--color-accent-9)',
  bad: 'var(--color-bad, #dc2626)',
};

export function PillarBoxSvg({
  year,
  rows,
  holidays,
  warehouseDays,
  sim,
  orderEvals,
  lens,
  roleView,
  selectedServiceId,
  onSelectService,
}: PillarBoxSvgProps) {
  const reducedMotion = useReducedMotion();

  const whMap = useMemo(() => new Map(warehouseDays.map((w) => [toYmd(w.day), w])), [warehouseDays]);
  const ordersBySvc = useMemo(() => {
    const m = new Map<string, OrderRiskEvaluation[]>();
    for (const ev of orderEvals) {
      const arr = m.get(ev.order.serviceId) ?? [];
      arr.push(ev);
      m.set(ev.order.serviceId, arr);
    }
    return m;
  }, [orderEvals]);

  const leftColW = 196;
  const gridX = leftColW + 12;
  const gridW = 672;
  const dayW = gridW / DAYS.length; // 42px per day
  const headerY = 54;
  const rowH = 44;
  const svgW = 900;
  const svgH = headerY + rows.length * rowH + 46;

  const dayToX = (ymd: string): number => {
    const d = Number(ymd.slice(8, 10));
    const idx = Math.max(0, Math.min(DAYS.length - 1, d - 10));
    return gridX + idx * dayW;
  };

  const plateColor = (r: ServiceRowData): string => {
    if (lens === 'region') return REGION_COLOR[r.service.region] ?? '#9f1239';
    if (lens === 'tier') return r.service.transitDays <= 1 ? '#9f1239' : r.service.transitDays <= 2 ? '#b45309' : '#475569';
    if (lens === 'atRisk') return r.atRiskCount > 0 ? '#dc2626' : '#64748b';
    if (lens === 'capacity') return '#b45309';
    // daysLeft default: warm brass/enamel
    return r.disagrees ? '#dc2626' : '#b45309';
  };

  return (
    <div className="w-full h-full flex items-center justify-center p-3 select-none">
      <svg
        viewBox={`0 0 ${svgW} ${svgH}`}
        className="w-full max-w-[940px] h-auto max-h-full"
        role="img"
        aria-label="Pillar-box postal dispatch board showing December last-order dates"
      >
        <defs>
          <linearGradient id="crimson-enamel" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#9f1239" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#4c0519" stopOpacity="0.95" />
          </linearGradient>
          <linearGradient id="brass-plate" x1="0" y1="0" x2="1" y2="0">
            <stop offset="0%" stopColor="#d97706" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#f59e0b" stopOpacity="0.95" />
          </linearGradient>
          <pattern id="closed-hatch" width="6" height="6" patternTransform="rotate(45)" patternUnits="userSpaceOnUse">
            <line x1="0" y1="0" x2="0" y2="6" stroke={C.muted} strokeOpacity="0.25" strokeWidth="1.5" />
          </pattern>
        </defs>

        {/* Cast-iron & crimson enamel top header bar */}
        <rect x={12} y={8} width={svgW - 24} height={36} rx={6} fill="url(#crimson-enamel)" />
        <text x={28} y={30} fill="#fef2f2" fontSize="12" fontWeight="700" letterSpacing="0.1em">
          ROYAL DISPATCH RACK · DECEMBER {year}
        </text>
        <text x={svgW - 28} y={30} textAnchor="end" fill="#fde68a" fontSize="10" fontWeight="600" fontFamily="ui-monospace, monospace">
          {roleView === 'marketing' ? 'SHOWING PUBLIC SAFE-BY DATES (−1 DAY)' : 'SHOWING INTERNAL CUT-OFFS & BACKLOG'}
        </text>

        {/* Day columns (Dec 10..25) */}
        {DAYS.map((d, idx) => {
          const ymd = `${year}-12-${String(d).padStart(2, '0')}`;
          const x = gridX + idx * dayW;
          const wh = whMap.get(ymd);
          const isClosed = (wh && !wh.open) || d === 25;
          const used = sim.loadByDay.get(ymd) ?? 0;
          const cap = wh?.capacityOrders ?? 32;
          const capRatio = cap > 0 ? Math.min(1, used / cap) : 0;

          return (
            <g key={d}>
              {isClosed && (
                <rect
                  x={x}
                  y={headerY}
                  width={dayW}
                  height={rows.length * rowH}
                  fill="url(#closed-hatch)"
                />
              )}
              <line x1={x} y1={headerY} x2={x} y2={headerY + rows.length * rowH} stroke={C.muted} strokeOpacity={0.14} />
              <text
                x={x + dayW / 2}
                y={headerY - 4}
                textAnchor="middle"
                fill={d === 25 ? C.accent : isClosed ? C.bad : C.muted}
                fontSize="9.5"
                fontWeight="700"
                fontFamily="ui-monospace, monospace"
              >
                {d === 25 ? '25★' : d}
              </text>
              {lens === 'capacity' && !isClosed && (
                <rect
                  x={x + 4}
                  y={headerY + rows.length * rowH + 6}
                  width={dayW - 8}
                  height={Math.max(4, capRatio * 22)}
                  rx={2}
                  fill={capRatio >= 0.95 ? C.bad : '#d97706'}
                />
              )}
            </g>
          );
        })}

        {/* Service Chutes */}
        {rows.map((r, rowIdx) => {
          const y = headerY + rowIdx * rowH;
          const activeDateIso =
            roleView === 'marketing'
              ? r.promise?.publicLastOrderAt ?? r.publicLastOrderAt
              : r.promise?.lastOrderAt ?? r.calculatedLastOrderAt;
          const activeYmd = toYmd(activeDateIso);
          const pinX = dayToX(activeYmd) + dayW;
          const plateW = Math.max(dayW, pinX - gridX);
          const flapX = gridX + plateW;
          const flapW = Math.max(0, gridX + gridW - flapX);
          const isSelected = r.service.id === selectedServiceId;
          const svcOrders = ordersBySvc.get(r.service.id) ?? [];
          const hasHoliday = holidays.some((h) => h.carrier === r.service.carrier && toYmd(h.day) === `${year}-12-22`);

          return (
            <g
              key={r.service.id}
              onClick={() => onSelectService(isSelected ? null : r.service.id)}
              className="cursor-pointer"
              data-testid={`chute-${r.service.id}`}
              data-cutoff-ymd={activeYmd}
            >
              {/* Chute backing */}
              <rect
                x={12}
                y={y + 3}
                width={svgW - 24}
                height={rowH - 6}
                rx={5}
                fill={C.surface}
                stroke={isSelected ? C.accent : C.muted}
                strokeOpacity={isSelected ? 0.95 : 0.25}
                strokeWidth={isSelected ? 2 : 1}
              />

              {/* Left label: Carrier & Service */}
              <text x={22} y={y + 19} fill={C.fg} fontSize="10.5" fontWeight="700">
                {r.service.carrier} · {r.service.name}
              </text>
              <text x={22} y={y + 33} fill={C.muted} fontSize="8.5" fontFamily="ui-monospace, monospace">
                {r.service.region} · {r.service.transitDays}–{r.service.transitMaxDays}d · {r.service.cutoffTime}
                {hasHoliday ? ' · Hol' : ''}
              </text>

              {/* Lit Brass Collection Plate (active order window) */}
              <rect
                x={gridX}
                y={y + 7}
                width={plateW}
                height={rowH - 14}
                rx={3}
                fill={lens === 'daysLeft' && !r.disagrees ? 'url(#brass-plate)' : plateColor(r)}
                fillOpacity={0.85}
                style={{ transition: reducedMotion ? 'none' : 'width 260ms ease' }}
              />

              {/* Stamped Envelopes queued in window */}
              {svcOrders.slice(0, 12).map((ev, eIdx) => {
                const ex = gridX + 6 + eIdx * 14;
                if (ex + 10 > flapX - 44) return null;
                return (
                  <g key={ev.order.id} transform={`translate(${ex}, ${y + 14})`}>
                    <rect
                      width={11}
                      height={8}
                      rx={1.5}
                      fill={ev.atRisk ? '#dc2626' : '#fffbeb'}
                      stroke={ev.atRisk ? '#fef2f2' : '#78350f'}
                      strokeWidth={0.8}
                    />
                    <polyline
                      points="0,0 5.5,4.5 11,0"
                      fill="none"
                      stroke={ev.atRisk ? '#fef2f2' : '#78350f'}
                      strokeWidth={0.7}
                    />
                  </g>
                );
              })}

              {/* Engraved Brass Pin with exact Cut-off Date (matches List View!) */}
              <g transform={`translate(${flapX - 42}, ${y + 11})`}>
                <rect width={40} height={22} rx={3} fill="#1c1917" stroke="#f59e0b" strokeWidth={1} />
                <text
                  x={20}
                  y={14.5}
                  textAnchor="middle"
                  fill="#fde68a"
                  fontSize="9"
                  fontWeight="700"
                  fontFamily="ui-monospace, monospace"
                >
                  {activeYmd.slice(8, 10)} Dec
                </text>
              </g>

              {/* Cast-iron "LAST COLLECTION" closed flap beyond cut-off */}
              {flapW > 4 && (
                <g>
                  <rect
                    x={flapX + 2}
                    y={y + 7}
                    width={Math.max(0, flapW - 4)}
                    height={rowH - 14}
                    rx={3}
                    fill="#18181b"
                    fillOpacity={0.72}
                  />
                  {flapW > 95 && (
                    <text
                      x={flapX + flapW / 2}
                      y={y + rowH / 2 + 3}
                      textAnchor="middle"
                      fill="#a1a1aa"
                      fontSize="8"
                      fontWeight="700"
                      letterSpacing="0.12em"
                    >
                      LAST COLLECTION
                    </text>
                  )}
                </g>
              )}
            </g>
          );
        })}

        {/* Footer note */}
        <text x={gridX} y={svgH - 12} fill={C.muted} fontSize="9" fontFamily="ui-monospace, monospace">
          Dec 20: Warehouse closed · Dec 25★: Christmas Day · Envelopes: queued open orders (red = at risk)
        </text>
      </svg>
    </div>
  );
}
