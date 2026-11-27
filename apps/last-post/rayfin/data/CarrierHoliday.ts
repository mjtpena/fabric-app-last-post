import { date, entity, role, set, text, uuid } from '@microsoft/rayfin-core';

export type HolidayKind = 'no-pickup' | 'no-delivery' | 'both';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create')
@role('authenticated', 'update')
@role('authenticated', 'delete')
export class CarrierHoliday {
  @uuid()
  id!: string;

  @text({ min: 2, max: 60 })
  carrier!: string;

  @date()
  day!: Date;

  @set('no-pickup', 'no-delivery', 'both')
  kind!: HolidayKind;

  @text({ min: 2, max: 60 })
  reason!: string;
}
