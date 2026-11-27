import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

export type PromiseStatus = 'draft' | 'published';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create')
@role('authenticated', 'update', {
  policy: (claims, item) => claims.sub.eq(item.publishedBy),
  exclude: ['serviceId'],
})
export class DeliveryPromise {
  @uuid()
  id!: string;

  @uuid()
  serviceId!: string;

  @date()
  deliverBy!: Date;

  @date()
  lastOrderAt!: Date;

  @date()
  publicLastOrderAt!: Date;

  @set('draft', 'published')
  status!: PromiseStatus;

  @text({ max: 120, optional: true })
  publishedBy?: string;

  @date({ optional: true })
  publishedAt?: Date;

  @text({ max: 300, optional: true })
  changeReason?: string;
}
