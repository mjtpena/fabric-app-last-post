import { useCallback, useMemo, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync } from '@x10/shared/lib';
import { Card, DataState, Field, Input, PageHeader, Select, Stat, StatStrip } from '@x10/shared/ui';

import { deliveryDate, lastOrderTime, nextChristmasYmd, publicLastOrderTime, toYmd } from '../domain/calendar';
import { loadLastPost } from '../domain/store';
import type { Schema } from '../model';

export function DateLookupPage() {
  const { store } = useApp<Schema>();
  const load = useCallback(() => loadLastPost(store), [store]);
  const state = useAsync(load, [load]);

  const xmasYmd = useMemo(() => nextChristmasYmd(new Date()), []);
  const year = xmasYmd.slice(0, 4);
  const deliverByYmd = `${year}-12-24`;

  const [region, setRegion] = useState<string>('All');
  const [serviceId, setServiceId] = useState<string>('');
  const [orderTime, setOrderTime] = useState<string>(`${year}-12-18T15:30`);

  const data = state.data;
  const regions = useMemo(() => (data ? ['All', ...new Set(data.services.map((s) => s.region))] : ['All']), [data]);
  const filteredServices = useMemo(
    () => (data ? data.services.filter((s) => region === 'All' || s.region === region) : []),
    [data, region],
  );
  const activeService = useMemo(
    () => filteredServices.find((s) => s.id === serviceId) ?? filteredServices[0] ?? null,
    [filteredServices, serviceId],
  );

  const lookup = useMemo(() => {
    if (!data || !activeService) return null;
    const iso = orderTime.length === 16 ? `${orderTime}:00.000Z` : `${year}-12-18T15:30:00.000Z`;
    const deliv = deliveryDate(iso, activeService, data.holidays, data.warehouseDays);
    const lot = lastOrderTime(deliverByYmd, activeService, data.holidays, data.warehouseDays);
    const safeBy = publicLastOrderTime(lot, activeService, data.holidays, data.warehouseDays);
    return { deliv, lot, safeBy, makesChristmas: deliv <= deliverByYmd };
  }, [data, activeService, orderTime, year, deliverByYmd]);

  return (
    <AppShell>
      <DataState state={state}>
        {() =>
          activeService && lookup ? (
            <div className="space-y-6 max-w-4xl">
              <PageHeader title="Date lookup" />

              <Card className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <Field label="Region" htmlFor="lookup-region">
                  <Select id="lookup-region" value={region} onChange={(e) => setRegion(e.target.value)}>
                    {regions.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Service" htmlFor="lookup-service">
                  <Select id="lookup-service" value={activeService.id} onChange={(e) => setServiceId(e.target.value)}>
                    {filteredServices.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.carrier} · {s.name}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label="Order date & time (UTC)" htmlFor="lookup-time">
                  <Input
                    id="lookup-time"
                    type="datetime-local"
                    value={orderTime}
                    onChange={(e) => setOrderTime(e.target.value)}
                  />
                </Field>
              </Card>

              <StatStrip>
                <Stat
                  label="Projected delivery"
                  value={lookup.deliv}
                  tone={lookup.makesChristmas ? 'ok' : 'bad'}
                />
                <Stat label="Christmas verdict" value={lookup.makesChristmas ? 'Arrives in time' : 'After Dec 24'} tone={lookup.makesChristmas ? 'ok' : 'bad'} />
                <Stat label="Internal last order" value={`${toYmd(lookup.lot)} ${activeService.cutoffTime}`} />
                <Stat label="Public safe-by date" value={toYmd(lookup.safeBy)} />
              </StatStrip>
            </div>
          ) : null
        }
      </DataState>
    </AppShell>
  );
}
