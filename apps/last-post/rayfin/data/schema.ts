import { AppMarker } from './AppMarker.js';
import { CarrierHoliday } from './CarrierHoliday.js';
import { DeliveryPromise } from './DeliveryPromise.js';
import { OpenOrder } from './OpenOrder.js';
import { Person } from './Person.js';
import { Service } from './Service.js';
import { WarehouseDay } from './WarehouseDay.js';

export type AppSchema = {
  Person: Person;
  AppMarker: AppMarker;
  Service: Service;
  CarrierHoliday: CarrierHoliday;
  WarehouseDay: WarehouseDay;
  DeliveryPromise: DeliveryPromise;
  OpenOrder: OpenOrder;
};

export const schema = [Person, AppMarker, Service, CarrierHoliday, WarehouseDay, DeliveryPromise, OpenOrder];
