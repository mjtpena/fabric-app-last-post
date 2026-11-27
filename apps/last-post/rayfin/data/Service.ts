import { boolean, entity, int, role, text, uuid } from '@microsoft/rayfin-core';

@entity()
@role('authenticated', 'read')
@role('authenticated', 'create')
@role('authenticated', 'update')
@role('authenticated', 'delete')
export class Service {
  @uuid()
  id!: string;

  @text({ min: 2, max: 60 })
  carrier!: string;

  @text({ min: 2, max: 60 })
  name!: string;

  @text({ min: 2, max: 40 })
  region!: string;

  @int()
  transitDays!: number;

  @int()
  transitMaxDays!: number;

  @text({ min: 4, max: 5 })
  cutoffTime!: string;

  @text({ min: 1, max: 20 })
  shipDays!: string;

  @boolean()
  deliversSaturday!: boolean;
}
