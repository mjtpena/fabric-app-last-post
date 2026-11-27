import { boolean, date, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create')
@role('authenticated', 'update')
@role('authenticated', 'delete')
export class WarehouseDay {
  @uuid()
  id!: string;

  @date()
  day!: Date;

  @boolean()
  open!: boolean;

  @int()
  capacityOrders!: number;

  @text({ min: 4, max: 5 })
  cutoffTime!: string;
}
