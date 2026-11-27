import { describe, expect, it } from 'vitest';

import type { CarrierHoliday, DeliveryPromise, OpenOrder, Service, WarehouseDay } from '../model';
import {
  deliveryDate,
  evaluateOrders,
  lastOrderTime,
  publicLastOrderTime,
  validatePromiseChange,
} from './calendar';

const SVC: Service = {
  id: 'svc-1',
  carrier: 'Royal Post',
  name: 'Tracked 48',
  region: 'Metro',
  transitDays: 2,
  transitMaxDays: 3,
  cutoffTime: '16:00',
  shipDays: '1,2,3,4,5',
  deliversSaturday: false,
};

const HOLIDAYS: CarrierHoliday[] = [
  { id: 'h1', carrier: 'Royal Post', day: '2026-12-25T00:00:00.000Z', kind: 'both', reason: 'Christmas Day' },
  { id: 'h2', carrier: 'Royal Post', day: '2026-12-26T00:00:00.000Z', kind: 'both', reason: 'Boxing Day' },
  { id: 'h3', carrier: 'Royal Post', day: '2026-12-22T00:00:00.000Z', kind: 'no-delivery', reason: 'Hub maintenance' },
];

const WH_DAYS: WarehouseDay[] = [
  { id: 'w1', day: '2026-12-18T00:00:00.000Z', open: true, capacityOrders: 2, cutoffTime: '16:00' },
  { id: 'w2', day: '2026-12-20T00:00:00.000Z', open: false, capacityOrders: 0, cutoffTime: '16:00' },
  { id: 'w3', day: '2026-12-21T00:00:00.000Z', open: true, capacityOrders: 40, cutoffTime: '16:00' },
];

describe('Rule 1: deliveryDate across weekend, holiday, and cut-off boundary', () => {
  it('AC1: handles 1 minute before and 1 minute after cut-off across a weekend and holiday', () => {
    // 2026-12-18 is Friday. Cut-off is 16:00.
    // 15:59 ships Friday -> +1 business day = Mon Dec 21, Tue Dec 22 is no-delivery holiday -> +2nd business day = Wed Dec 23!
    const before = deliveryDate('2026-12-18T15:59:00.000Z', SVC, HOLIDAYS, WH_DAYS);
    expect(before).toBe('2026-12-23');

    // 16:01 misses Friday cut-off -> Sat/Sun closed -> ships Mon Dec 21 -> Tue Dec 22 holiday -> Wed Dec 23 (+1) -> Thu Dec 24 (+2)!
    const after = deliveryDate('2026-12-18T16:01:00.000Z', SVC, HOLIDAYS, WH_DAYS);
    expect(after).toBe('2026-12-24');
  });
});

describe('Rule 2: lastOrderTime backward search (property test)', () => {
  it('AC2: lastOrderTime delivers on or before deliverBy, and 1 minute later delivers after deliverBy', () => {
    const targets = ['2026-12-24', '2026-12-23', '2026-12-21'];
    for (const target of targets) {
      const lot = lastOrderTime(target, SVC, HOLIDAYS, WH_DAYS);
      const delivAtLot = deliveryDate(lot, SVC, HOLIDAYS, WH_DAYS);
      expect(delivAtLot <= target).toBe(true);

      const oneMinLater = new Date(new Date(lot).getTime() + 60_000).toISOString();
      const delivAfter = deliveryDate(oneMinLater, SVC, HOLIDAYS, WH_DAYS);
      expect(delivAfter > target).toBe(true);
    }
  });
});

describe('Rule 3 & 4: Capacity backlog and at-risk orders', () => {
  it('AC3: backlog rolls excess orders to next open day and flags affected open orders as at risk', () => {
    // Dec 18 capacity is 2. Three orders placed at 10:00 on Dec 18, promised by Dec 24.
    // Orders 1 & 2 ship Dec 18 -> worst-case (3 days) = Dec 24 (safe).
    // Order 3 rolls to Mon Dec 21 -> worst-case (3 days, skipping Dec 22 holiday) = Dec 28 (at risk!).
    const orders: OpenOrder[] = [1, 2, 3].map((i) => ({
      id: `o${i}`,
      ref: `ORD-${i}`,
      region: 'Metro',
      serviceId: SVC.id,
      orderedAt: `2026-12-18T10:0${i}:00.000Z`,
      promisedBy: '2026-12-24T00:00:00.000Z',
      status: 'placed',
    }));

    const { results } = evaluateOrders(orders, [SVC], HOLIDAYS, WH_DAYS);
    expect(results[0].delayedByBacklog).toBe(false);
    expect(results[0].atRisk).toBe(false);
    expect(results[2].delayedByBacklog).toBe(true);
    expect(results[2].atRisk).toBe(true);
  });

  it('computes publicLastOrderTime 1 business day earlier than lastOrderTime', () => {
    const lot = lastOrderTime('2026-12-24', SVC, HOLIDAYS, WH_DAYS);
    const pub = publicLastOrderTime(lot, SVC, HOLIDAYS, WH_DAYS);
    expect(pub < lot).toBe(true);
  });
});

describe('Rule 5: Published promise governance', () => {
  const published: DeliveryPromise = {
    id: 'p1',
    serviceId: SVC.id,
    deliverBy: '2026-12-24T00:00:00.000Z',
    lastOrderAt: '2026-12-18T16:00:00.000Z',
    publicLastOrderAt: '2026-12-17T16:00:00.000Z',
    status: 'published',
    publishedBy: 'demo-admin',
    publishedAt: '2026-12-10T09:00:00.000Z',
    changeReason: null,
  };

  it('AC4: blocks moving later without 30-char reason, allows with >=30 chars, allows earlier, blocks unpublish', () => {
    const tooShort = validatePromiseChange(published, '2026-12-19T16:00:00.000Z', 'published', 'Short reason');
    expect(tooShort.ok).toBe(false);

    const validLater = validatePromiseChange(
      published,
      '2026-12-19T16:00:00.000Z',
      'published',
      'Carrier added an extra Saturday sortation trunk for Metro parcels.',
    );
    expect(validLater.ok).toBe(true);

    const earlier = validatePromiseChange(published, '2026-12-17T16:00:00.000Z', 'published', '');
    expect(earlier.ok).toBe(true);

    const unpub = validatePromiseChange(published, published.lastOrderAt, 'draft', 'Trying to unpublish');
    expect(unpub.ok).toBe(false);
  });
});
