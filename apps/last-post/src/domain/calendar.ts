import type { CarrierHoliday, DeliveryPromise, OpenOrder, Service, WarehouseDay } from '../model';
import { DEFAULT_CAPACITY_ORDERS, DEFAULT_CUTOFF, MIN_LATER_REASON_CHARS, SAFETY_DAYS } from './config';

/** Format a UTC Date to YYYY-MM-DD. */
export function toYmd(d: Date | string): string {
  const dt = typeof d === 'string' ? new Date(d) : d;
  return dt.toISOString().slice(0, 10);
}

/** Parse YYYY-MM-DD as UTC midnight Date. */
export function fromYmd(ymd: string): Date {
  return new Date(`${ymd.slice(0, 10)}T00:00:00.000Z`);
}

export function addUtcDays(ymd: string, days: number): string {
  const d = fromYmd(ymd);
  d.setUTCDate(d.getUTCDate() + days);
  return toYmd(d);
}

/** ISO weekday: 1 = Monday .. 7 = Sunday. */
export function isoWeekday(ymd: string): number {
  const dow = fromYmd(ymd).getUTCDay();
  return dow === 0 ? 7 : dow;
}

/** Parse HH:MM into minutes from midnight. */
export function parseTimeMins(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function formatTimeMins(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function buildDatetimeUtc(ymd: string, hhmm: string): string {
  return `${ymd.slice(0, 10)}T${hhmm}:00.000Z`;
}

/** Next 25 December (Christmas Day) on or after `now`. */
export function nextChristmasYmd(now: Date): string {
  const y = now.getUTCFullYear();
  const xmas = `${y}-12-25`;
  return toYmd(now) <= xmas ? xmas : `${y + 1}-12-25`;
}

function parseShipDays(shipDays: string): Set<number> {
  return new Set(
    shipDays
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => n >= 1 && n <= 7),
  );
}

function isCarrierHoliday(carrier: string, ymd: string, kind: 'pickup' | 'delivery', holidays: CarrierHoliday[]): boolean {
  return holidays.some(
    (h) =>
      h.carrier === carrier &&
      toYmd(h.day) === ymd &&
      (h.kind === 'both' || (kind === 'pickup' ? h.kind === 'no-pickup' : h.kind === 'no-delivery')),
  );
}

function getWarehouseDay(ymd: string, warehouseDays: WarehouseDay[]): { open: boolean; cutoffTime: string; capacityOrders: number } {
  const found = warehouseDays.find((w) => toYmd(w.day) === ymd);
  if (found) return { open: found.open, cutoffTime: found.cutoffTime, capacityOrders: found.capacityOrders };
  const wd = isoWeekday(ymd);
  return { open: wd <= 5, cutoffTime: DEFAULT_CUTOFF, capacityOrders: DEFAULT_CAPACITY_ORDERS };
}

/** Effective cut-off time (HH:MM) for a service on a given day. */
export function effectiveCutoff(ymd: string, service: Service, warehouseDays: WarehouseDay[]): string {
  const wh = getWarehouseDay(ymd, warehouseDays);
  const mins = Math.min(parseTimeMins(service.cutoffTime), parseTimeMins(wh.cutoffTime));
  return formatTimeMins(mins);
}

/** Whether a service can ship on `ymd` (warehouse open, weekday in shipDays, no carrier pickup holiday). */
export function canShipOn(ymd: string, service: Service, holidays: CarrierHoliday[], warehouseDays: WarehouseDay[]): boolean {
  const wh = getWarehouseDay(ymd, warehouseDays);
  if (!wh.open) return false;
  if (!parseShipDays(service.shipDays).has(isoWeekday(ymd))) return false;
  if (isCarrierHoliday(service.carrier, ymd, 'pickup', holidays)) return false;
  return true;
}

/** Whether a service can deliver on `ymd` (not Sunday, Saturday only if deliversSaturday, no carrier delivery holiday). */
export function canDeliverOn(ymd: string, service: Service, holidays: CarrierHoliday[]): boolean {
  const wd = isoWeekday(ymd);
  if (wd === 7) return false;
  if (wd === 6 && !service.deliversSaturday) return false;
  if (isCarrierHoliday(service.carrier, ymd, 'delivery', holidays)) return false;
  return true;
}

/**
 * Rule 1 (pure): First warehouse-open ship day at or after `orderAt`,
 * rolling to next day if strictly after effective cut-off.
 */
export function firstShipDay(
  orderAt: Date | string,
  service: Service,
  holidays: CarrierHoliday[],
  warehouseDays: WarehouseDay[],
): string {
  const dt = typeof orderAt === 'string' ? new Date(orderAt) : orderAt;
  let ymd = toYmd(dt);
  const orderMins = dt.getUTCHours() * 60 + dt.getUTCMinutes() + (dt.getUTCSeconds() > 0 ? 1 / 60 : 0);

  if (canShipOn(ymd, service, holidays, warehouseDays)) {
    const cutMins = parseTimeMins(effectiveCutoff(ymd, service, warehouseDays));
    if (orderMins <= cutMins) {
      return ymd;
    }
  }

  for (let i = 1; i <= 45; i++) {
    const next = addUtcDays(ymd, i);
    if (canShipOn(next, service, holidays, warehouseDays)) return next;
  }
  return addUtcDays(ymd, 1);
}

/** Advance `transitDays` delivery business days from `shipYmd`. */
export function advanceTransit(
  shipYmd: string,
  transitDays: number,
  service: Service,
  holidays: CarrierHoliday[],
): string {
  let cur = shipYmd;
  let remaining = Math.max(0, transitDays);
  let guard = 0;
  while (remaining > 0 && guard < 60) {
    cur = addUtcDays(cur, 1);
    if (canDeliverOn(cur, service, holidays)) {
      remaining--;
    }
    guard++;
  }
  return cur;
}

/**
 * Rule 1 (pure): Delivery date (YYYY-MM-DD) for an order placed at `orderAt`.
 */
export function deliveryDate(
  orderAt: Date | string,
  service: Service,
  holidays: CarrierHoliday[],
  warehouseDays: WarehouseDay[],
  extraTransitDays = 0,
): string {
  const shipYmd = firstShipDay(orderAt, service, holidays, warehouseDays);
  return advanceTransit(shipYmd, service.transitDays + extraTransitDays, service, holidays);
}

/**
 * Rule 2 (pure): Latest order datetime (ISO string) whose deliveryDate <= deliverBy,
 * found by backward search over the calendar (never assuming "n days before").
 */
export function lastOrderTime(
  deliverByYmd: string,
  service: Service,
  holidays: CarrierHoliday[],
  warehouseDays: WarehouseDay[],
): string {
  const target = toYmd(deliverByYmd);
  for (let back = 0; back <= 45; back++) {
    const candidateYmd = addUtcDays(target, -back);
    if (!canShipOn(candidateYmd, service, holidays, warehouseDays)) continue;
    const cutoff = effectiveCutoff(candidateYmd, service, warehouseDays);
    const candidateIso = buildDatetimeUtc(candidateYmd, cutoff);
    const deliv = deliveryDate(candidateIso, service, holidays, warehouseDays);
    if (deliv <= target) {
      return candidateIso;
    }
  }
  return buildDatetimeUtc(addUtcDays(target, -14), service.cutoffTime);
}

/**
 * Rule 4 (pure): Public last-order datetime = lastOrderTime minus SAFETY_DAYS business days.
 */
export function publicLastOrderTime(
  lastOrderIso: string,
  service: Service,
  holidays: CarrierHoliday[],
  warehouseDays: WarehouseDay[],
  safetyDays = SAFETY_DAYS,
): string {
  let curYmd = toYmd(lastOrderIso);
  let remaining = safetyDays;
  let guard = 0;
  while (remaining > 0 && guard < 30) {
    curYmd = addUtcDays(curYmd, -1);
    if (canShipOn(curYmd, service, holidays, warehouseDays)) {
      remaining--;
    }
    guard++;
  }
  return buildDatetimeUtc(curYmd, effectiveCutoff(curYmd, service, warehouseDays));
}

export interface BacklogSimulation {
  /** Map of orderId -> actual ship YYYY-MM-DD after warehouse capacity queue. */
  shipDayByOrderId: Map<string, string>;
  /** Count of orders scheduled per warehouse day (YYYY-MM-DD). */
  loadByDay: Map<string, number>;
  /** Days that reached or exceeded capacityOrders. */
  saturatedDays: Set<string>;
}

/**
 * Rule 3 (pure): Simulate warehouse daily capacity queue.
 * Unshipped orders ('placed' | 'picked') consume their earliest ship day's capacity;
 * orders beyond capacityOrders roll to the next open warehouse day.
 */
export function simulateBacklog(
  orders: OpenOrder[],
  services: Service[],
  holidays: CarrierHoliday[],
  warehouseDays: WarehouseDay[],
): BacklogSimulation {
  const svcMap = new Map(services.map((s) => [s.id, s]));
  const shipDayByOrderId = new Map<string, string>();
  const loadByDay = new Map<string, number>();
  const saturatedDays = new Set<string>();

  const pending = orders
    .filter((o) => o.status === 'placed' || o.status === 'picked')
    .sort((a, b) => a.orderedAt.localeCompare(b.orderedAt));

  for (const order of pending) {
    const svc = svcMap.get(order.serviceId);
    if (!svc) continue;
    let candidate = firstShipDay(order.orderedAt, svc, holidays, warehouseDays);
    for (let guard = 0; guard < 30; guard++) {
      const wh = getWarehouseDay(candidate, warehouseDays);
      const used = loadByDay.get(candidate) ?? 0;
      if (wh.open && canShipOn(candidate, svc, holidays, warehouseDays) && used < wh.capacityOrders) {
        loadByDay.set(candidate, used + 1);
        if (used + 1 >= wh.capacityOrders) saturatedDays.add(candidate);
        shipDayByOrderId.set(order.id, candidate);
        break;
      }
      candidate = addUtcDays(candidate, 1);
    }
  }

  return { shipDayByOrderId, loadByDay, saturatedDays };
}

export interface OrderRiskEvaluation {
  order: OpenOrder;
  projectedShipYmd: string;
  projectedDeliveryYmd: string;
  worstCaseDeliveryYmd: string;
  atRisk: boolean;
  delayedByBacklog: boolean;
}

/**
 * Rule 3 & 4 (pure): Evaluate every open order against backlog and transitMaxDays slack.
 */
export function evaluateOrders(
  orders: OpenOrder[],
  services: Service[],
  holidays: CarrierHoliday[],
  warehouseDays: WarehouseDay[],
): { sim: BacklogSimulation; results: OrderRiskEvaluation[] } {
  const svcMap = new Map(services.map((s) => [s.id, s]));
  const sim = simulateBacklog(orders, services, holidays, warehouseDays);

  const results: OrderRiskEvaluation[] = orders.map((order) => {
    const svc = svcMap.get(order.serviceId);
    if (!svc) {
      return {
        order,
        projectedShipYmd: toYmd(order.orderedAt),
        projectedDeliveryYmd: toYmd(order.promisedBy),
        worstCaseDeliveryYmd: toYmd(order.promisedBy),
        atRisk: false,
        delayedByBacklog: false,
      };
    }
    const idealShip = firstShipDay(order.orderedAt, svc, holidays, warehouseDays);
    const actualShip = sim.shipDayByOrderId.get(order.id) ?? idealShip;
    const projectedDeliveryYmd = advanceTransit(actualShip, svc.transitDays, svc, holidays);
    const slack = Math.max(0, svc.transitMaxDays - svc.transitDays);
    const worstCaseDeliveryYmd = advanceTransit(actualShip, svc.transitDays + slack, svc, holidays);
    const promisedYmd = toYmd(order.promisedBy);
    const atRisk = order.status !== 'delivered' && worstCaseDeliveryYmd > promisedYmd;
    return {
      order,
      projectedShipYmd: actualShip,
      projectedDeliveryYmd,
      worstCaseDeliveryYmd,
      atRisk,
      delayedByBacklog: actualShip > idealShip,
    };
  });

  return { sim, results };
}

/**
 * Rule 5 (pure): Validate an update to a published promise.
 * - Cannot unpublish.
 * - Moving earlier is always allowed.
 * - Moving later requires a changeReason >= 30 characters.
 */
export function validatePromiseChange(
  existing: DeliveryPromise,
  nextLastOrderAt: string,
  nextStatus: 'draft' | 'published',
  changeReason: string | null | undefined,
): { ok: true; direction: 'earlier' | 'later' | 'same' } | { ok: false; error: string } {
  if (existing.status === 'published' && nextStatus !== 'published') {
    return { ok: false, error: 'A published promise cannot be unpublished.' };
  }
  const prevMs = new Date(existing.lastOrderAt).getTime();
  const nextMs = new Date(nextLastOrderAt).getTime();
  if (nextMs < prevMs) {
    return { ok: true, direction: 'earlier' };
  }
  if (nextMs > prevMs && existing.status === 'published') {
    const trimmed = (changeReason ?? '').trim();
    if (trimmed.length < MIN_LATER_REASON_CHARS) {
      return {
        ok: false,
        error: `Moving a published promise later requires a reason of at least ${MIN_LATER_REASON_CHARS} characters.`,
      };
    }
    return { ok: true, direction: 'later' };
  }
  return { ok: true, direction: 'same' };
}
