import type { EntityDefs } from '@x10/shared/data';
import { AppMarkerDef, PersonDef, type AppMarker, type Person } from '@x10/shared/identity';

export type HolidayKind = 'no-pickup' | 'no-delivery' | 'both';
export type PromiseStatus = 'draft' | 'published';
export type OrderStatus = 'placed' | 'picked' | 'shipped' | 'delivered';

export const limits = {
  carrierMax: 60,
  serviceNameMax: 60,
  regionMax: 40,
  reasonMax: 60,
  changeReasonMin: 30,
  changeReasonMax: 300,
  orderRefMax: 30,
} as const;

export interface Service {
  id: string;
  carrier: string;
  name: string;
  region: string;
  transitDays: number;
  transitMaxDays: number;
  cutoffTime: string;
  shipDays: string;
  deliversSaturday: boolean;
}

export interface CarrierHoliday {
  id: string;
  carrier: string;
  day: string;
  kind: HolidayKind;
  reason: string;
}

export interface WarehouseDay {
  id: string;
  day: string;
  open: boolean;
  capacityOrders: number;
  cutoffTime: string;
}

export interface DeliveryPromise {
  id: string;
  serviceId: string;
  deliverBy: string;
  lastOrderAt: string;
  publicLastOrderAt: string;
  status: PromiseStatus;
  publishedBy: string | null;
  publishedAt: string | null;
  changeReason: string | null;
}

export interface OpenOrder {
  id: string;
  ref: string;
  region: string;
  serviceId: string;
  orderedAt: string;
  promisedBy: string;
  status: OrderStatus;
}

export type Schema = {
  Person: Person;
  AppMarker: AppMarker;
  Service: Service;
  CarrierHoliday: CarrierHoliday;
  WarehouseDay: WarehouseDay;
  DeliveryPromise: DeliveryPromise;
  OpenOrder: OpenOrder;
};

export const defs: EntityDefs<Schema> = {
  Person: PersonDef,
  AppMarker: AppMarkerDef,
  Service: {
    name: 'Service',
    fields: {
      id: 'uuid',
      carrier: 'text',
      name: 'text',
      region: 'text',
      transitDays: 'int',
      transitMaxDays: 'int',
      cutoffTime: 'text',
      shipDays: 'text',
      deliversSaturday: 'bool',
    },
  },
  CarrierHoliday: {
    name: 'CarrierHoliday',
    fields: { id: 'uuid', carrier: 'text', day: 'date', kind: 'set', reason: 'text' },
  },
  WarehouseDay: {
    name: 'WarehouseDay',
    fields: { id: 'uuid', day: 'date', open: 'bool', capacityOrders: 'int', cutoffTime: 'text' },
  },
  DeliveryPromise: {
    name: 'DeliveryPromise',
    fields: {
      id: 'uuid',
      serviceId: 'uuid',
      deliverBy: 'date',
      lastOrderAt: 'date',
      publicLastOrderAt: 'date',
      status: 'set',
      publishedBy: 'text',
      publishedAt: 'date',
      changeReason: 'text',
    },
  },
  OpenOrder: {
    name: 'OpenOrder',
    fields: {
      id: 'uuid',
      ref: 'text',
      region: 'text',
      serviceId: 'uuid',
      orderedAt: 'date',
      promisedBy: 'date',
      status: 'set',
    },
  },
};
