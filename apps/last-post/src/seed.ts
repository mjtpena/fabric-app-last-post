import type { DataStore } from '@x10/shared/data';
import type { SeedContext } from '@x10/shared/runtime';

import { addUtcDays, lastOrderTime, nextChristmasYmd, publicLastOrderTime } from './domain/calendar';
import type { CarrierHoliday, Schema, Service, WarehouseDay } from './model';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export async function seed(store: DataStore<Schema>, ctx: SeedContext): Promise<void> {
  const rng = mulberry32(3805260);
  const adminSub = ctx.people[0].sub;

  const xmasYmd = nextChristmasYmd(ctx.now); // YYYY-12-25
  const year = xmasYmd.slice(0, 4);
  const nextYear = String(Number(year) + 1);
  const deliverByYmd = `${year}-12-24`;

  const svcRepo = store.repo('Service');
  const holRepo = store.repo('CarrierHoliday');
  const whRepo = store.repo('WarehouseDay');
  const promRepo = store.repo('DeliveryPromise');
  const ordRepo = store.repo('OpenOrder');

  const serviceSpecs: Omit<Service, 'id'>[] = [
    { carrier: 'Royal Post', name: 'Tracked 24', region: 'Metro', transitDays: 1, transitMaxDays: 2, cutoffTime: '17:00', shipDays: '1,2,3,4,5', deliversSaturday: true },
    { carrier: 'Royal Post', name: 'Tracked 48', region: 'Metro', transitDays: 2, transitMaxDays: 3, cutoffTime: '16:00', shipDays: '1,2,3,4,5', deliversSaturday: false },
    { carrier: 'NorthStar Express', name: 'Next Day Air', region: 'Regional', transitDays: 1, transitMaxDays: 2, cutoffTime: '15:30', shipDays: '1,2,3,4,5', deliversSaturday: true },
    { carrier: 'NorthStar Express', name: 'Standard Road', region: 'Regional', transitDays: 3, transitMaxDays: 4, cutoffTime: '14:30', shipDays: '1,2,3,4,5', deliversSaturday: false },
    { carrier: 'Harbour Freight', name: 'Priority Parcel', region: 'Regional', transitDays: 2, transitMaxDays: 3, cutoffTime: '15:00', shipDays: '1,2,3,4,5', deliversSaturday: false },
    { carrier: 'Harbour Freight', name: 'Economy Ground', region: 'Islands', transitDays: 4, transitMaxDays: 6, cutoffTime: '13:00', shipDays: '1,2,3,4,5', deliversSaturday: false },
    { carrier: 'Alpine Couriers', name: 'Express Island', region: 'Islands', transitDays: 2, transitMaxDays: 4, cutoffTime: '14:00', shipDays: '1,2,3,4,5', deliversSaturday: true },
    { carrier: 'Alpine Couriers', name: 'Standard Ferry', region: 'Islands', transitDays: 5, transitMaxDays: 7, cutoffTime: '12:00', shipDays: '1,2,3,4,5', deliversSaturday: false },
  ];

  const services: Service[] = [];
  for (const s of serviceSpecs) {
    services.push(await svcRepo.create(s));
  }

  const carriers = ['Royal Post', 'NorthStar Express', 'Harbour Freight', 'Alpine Couriers'];
  const holidays: CarrierHoliday[] = [];
  for (const carrier of carriers) {
    holidays.push(
      await holRepo.create({ carrier, day: `${year}-12-25T00:00:00.000Z`, kind: 'both', reason: 'Christmas Day' }),
      await holRepo.create({ carrier, day: `${year}-12-26T00:00:00.000Z`, kind: 'both', reason: 'Boxing Day' }),
      await holRepo.create({ carrier, day: `${nextYear}-01-01T00:00:00.000Z`, kind: 'both', reason: "New Year's Day" }),
    );
  }
  // Extra carrier holiday blackout on Dec 22 for Harbour Freight
  holidays.push(
    await holRepo.create({
      carrier: 'Harbour Freight',
      day: `${year}-12-22T00:00:00.000Z`,
      kind: 'no-delivery',
      reason: 'Ferry port maintenance',
    }),
  );

  // Warehouse days Dec 10..24: closed on Dec 20, tight capacity on Dec 17-19 to create realistic backlog
  const warehouseDays: WarehouseDay[] = [];
  for (let d = 10; d <= 24; d++) {
    const dayStr = `${year}-12-${String(d).padStart(2, '0')}T00:00:00.000Z`;
    const isClosed20 = d === 20;
    const tightCap = d === 17 || d === 18 || d === 19 ? 14 : 32;
    warehouseDays.push(
      await whRepo.create({
        day: dayStr,
        open: !isClosed20,
        capacityOrders: isClosed20 ? 0 : tightCap,
        cutoffTime: d === 23 ? '13:00' : '16:30',
      }),
    );
  }

  // Publish promises for all 8 services; make service #3 disagree with calculated cut-off by +1 day so Today flags it
  for (let i = 0; i < services.length; i++) {
    const svc = services[i];
    const calcLot = lastOrderTime(deliverByYmd, svc, holidays, warehouseDays);
    const storedLot = i === 3 ? `${addUtcDays(calcLot.slice(0, 10), 1)}T${svc.cutoffTime}:00.000Z` : calcLot;
    const pubLot = publicLastOrderTime(storedLot, svc, holidays, warehouseDays);
    await promRepo.create({
      serviceId: svc.id,
      deliverBy: `${deliverByYmd}T00:00:00.000Z`,
      lastOrderAt: storedLot,
      publicLastOrderAt: pubLot,
      status: 'published',
      publishedBy: adminSub,
      publishedAt: `${year}-12-10T09:00:00.000Z`,
      changeReason: null,
    });
  }

  // 120 open orders across Dec 14..19, with ~9+ at risk due to tight warehouse capacity + transitMaxDays slack
  for (let i = 0; i < 120; i++) {
    const svc = services[i % services.length];
    const isLateBatch = i >= 108; // 12 late orders placed Dec 18-19 -> backlog pushes them at risk
    const dayNum = isLateBatch ? 18 + (i % 2) : 14 + Math.floor(rng() * 4);
    const hour = 9 + Math.floor(rng() * 8);
    const min = Math.floor(rng() * 60);
    const orderedAt = `${year}-12-${String(dayNum).padStart(2, '0')}T${String(hour).padStart(2, '0')}:${String(min).padStart(2, '0')}:00.000Z`;
    const status = isLateBatch ? 'placed' : i % 5 === 0 ? 'shipped' : i % 3 === 0 ? 'picked' : 'placed';

    await ordRepo.create({
      ref: `ORD-${String(1001 + i)}`,
      region: svc.region,
      serviceId: svc.id,
      orderedAt,
      promisedBy: `${deliverByYmd}T00:00:00.000Z`,
      status,
    });
  }
}
