import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

export type OrderStatus = 'placed' | 'picked' | 'shipped' | 'delivered';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create')
@role('authenticated', 'update')
export class OpenOrder {
  @uuid()
  id!: string;

  @text({ min: 2, max: 30 })
  ref!: string;

  @text({ min: 2, max: 40 })
  region!: string;

  @uuid()
  serviceId!: string;

  @date()
  orderedAt!: Date;

  @date()
  promisedBy!: Date;

  @set('placed', 'picked', 'shipped', 'delivered')
  status!: OrderStatus;
}
