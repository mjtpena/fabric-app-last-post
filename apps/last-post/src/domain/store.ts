import { PermissionError, RuleError, type DataStore } from '@x10/shared/data';
import type { Person } from '@x10/shared/identity';

import type { CarrierHoliday, DeliveryPromise, OpenOrder, Schema, Service, WarehouseDay } from '../model';
import { publicLastOrderTime, validatePromiseChange } from './calendar';

export interface LastPostData {
  services: Service[];
  holidays: CarrierHoliday[];
  warehouseDays: WarehouseDay[];
  promises: DeliveryPromise[];
  orders: OpenOrder[];
}

export async function loadLastPost(store: DataStore<Schema>): Promise<LastPostData> {
  const [services, holidays, warehouseDays, promises, orders] = await Promise.all([
    store.repo('Service').list(),
    store.repo('CarrierHoliday').list(),
    store.repo('WarehouseDay').list(),
    store.repo('DeliveryPromise').list(),
    store.repo('OpenOrder').list(),
  ]);
  return {
    services: [...services].sort((a, b) => a.region.localeCompare(b.region) || a.carrier.localeCompare(b.carrier)),
    holidays: [...holidays].sort((a, b) => a.day.localeCompare(b.day)),
    warehouseDays: [...warehouseDays].sort((a, b) => a.day.localeCompare(b.day)),
    promises,
    orders: [...orders].sort((a, b) => b.orderedAt.localeCompare(a.orderedAt)),
  };
}

export async function publishOrUpdatePromise(
  store: DataStore<Schema>,
  me: Person,
  existing: DeliveryPromise | null,
  service: Service,
  holidays: CarrierHoliday[],
  warehouseDays: WarehouseDay[],
  input: {
    deliverBy: string;
    lastOrderAt: string;
    status: 'draft' | 'published';
    changeReason?: string;
  },
): Promise<DeliveryPromise> {
  if (!me.isAdmin) {
    throw new PermissionError('Only fulfilment planners (admin) can publish or change promises.');
  }
  const pubAt = publicLastOrderTime(input.lastOrderAt, service, holidays, warehouseDays);
  const repo = store.repo('DeliveryPromise');

  if (existing) {
    const check = validatePromiseChange(existing, input.lastOrderAt, input.status, input.changeReason);
    if (!check.ok) {
      throw new RuleError(check.error);
    }
    return repo.update(existing.id, {
      lastOrderAt: input.lastOrderAt,
      publicLastOrderAt: pubAt,
      status: input.status,
      publishedBy: input.status === 'published' ? me.sub : existing.publishedBy,
      publishedAt: input.status === 'published' ? new Date().toISOString() : existing.publishedAt,
      changeReason: input.changeReason?.trim() || existing.changeReason,
    });
  }

  return repo.create({
    serviceId: service.id,
    deliverBy: input.deliverBy,
    lastOrderAt: input.lastOrderAt,
    publicLastOrderAt: pubAt,
    status: input.status,
    publishedBy: input.status === 'published' ? me.sub : null,
    publishedAt: input.status === 'published' ? new Date().toISOString() : null,
    changeReason: input.changeReason?.trim() || null,
  });
}

export async function addCarrierHoliday(
  store: DataStore<Schema>,
  me: Person,
  input: Omit<CarrierHoliday, 'id'>,
): Promise<CarrierHoliday> {
  if (!me.isAdmin) throw new PermissionError('Only fulfilment planners (admin) can edit carrier holidays.');
  return store.repo('CarrierHoliday').create(input);
}

export async function updateWarehouseDay(
  store: DataStore<Schema>,
  me: Person,
  id: string,
  patch: Partial<Pick<WarehouseDay, 'open' | 'capacityOrders' | 'cutoffTime'>>,
): Promise<WarehouseDay> {
  if (!me.isAdmin) throw new PermissionError('Only fulfilment planners (admin) can edit warehouse days.');
  return store.repo('WarehouseDay').update(id, patch);
}
