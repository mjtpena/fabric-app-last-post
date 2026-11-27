/**
 * App configuration. No React imports here: tools/seed-fabric.mjs loads this file in Node to export seed rows.
 */
import type { Persona } from '@x10/shared/identity';
import type { AppConfig } from '@x10/shared/runtime';

import { defs, type Schema } from './model';
import { seed } from './seed';

export const personas: Persona[] = [
  { sub: 'demo-admin', name: 'Clara Vance', email: 'clara@post.example', isAdmin: true, role: 'Fulfilment planner' },
  { sub: 'demo-care', name: 'Devon Park', email: 'devon@post.example', isAdmin: false, role: 'Customer care' },
];

export const config: AppConfig<Schema> = {
  appId: 'last-post',
  title: 'Last Post',
  tagline: 'Christmas cut-off dates, carrier calendars & backlog watch',
  accent: 'crimson',
  logoPaths: [
    'M6 8a6 6 0 0 1 12 0v12H6V8Z',
    'M4 8h16',
    'M9 12h6',
    'M4 20h16',
  ],
  defs,
  personas,
  seed,
  nav: [
    { to: '/', label: 'Dispatch board', end: true },
    { to: '/calendar', label: 'Calendar desk' },
    { to: '/lookup', label: 'Date lookup' },
    { to: '/stamp', label: 'Stamp' },
    { to: '/late-bag', label: 'Late bag' },
    { to: '/about', label: 'About' },
  ],
};
