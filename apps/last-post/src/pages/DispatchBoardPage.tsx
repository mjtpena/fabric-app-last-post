import { useCallback, useMemo, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  DataState,
  Legend,
  LensBar,
  StagePage,
  Table,
  TableWrap,
  Td,
  Th,
  TodayPanel,
  Tr,
  ViewAsSwitch,
  ViewToggle,
  type TodayItem,
} from '@x10/shared/ui';

import { PillarBoxSvg, type DispatchLens, type ServiceRowData } from '../components/PillarBoxSvg';
import { evaluateOrders, lastOrderTime, nextChristmasYmd, publicLastOrderTime, toYmd } from '../domain/calendar';
import { loadLastPost } from '../domain/store';
import type { Schema } from '../model';

const LENSES: { value: DispatchLens; label: string }[] = [
  { value: 'daysLeft', label: 'Days left' },
  { value: 'region', label: 'Region' },
  { value: 'tier', label: 'Service tier' },
  { value: 'atRisk', label: 'At-risk orders' },
  { value: 'capacity', label: 'Warehouse capacity' },
];

export function DispatchBoardPage() {
  const { store, me } = useApp<Schema>();
  const [view, setView] = useState<'stage' | 'list'>('stage');
  const [lens, setLens] = useState<DispatchLens>('daysLeft');
  const [roleView, setRoleView] = useState<'ops' | 'marketing'>(me.isAdmin ? 'ops' : 'marketing');
  const [selectedServiceId, setSelectedServiceId] = useState<string | null>(null);

  const load = useCallback(() => loadLastPost(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const data = state.data;
  const xmasYmd = useMemo(() => nextChristmasYmd(new Date()), []);
  const year = xmasYmd.slice(0, 4);
  const deliverByYmd = `${year}-12-24`;

  const { sim, results: orderEvals } = useMemo(() => {
    if (!data) return { sim: { shipDayByOrderId: new Map(), loadByDay: new Map(), saturatedDays: new Set<string>() }, results: [] };
    return evaluateOrders(data.orders, data.services, data.holidays, data.warehouseDays);
  }, [data]);

  const rows: ServiceRowData[] = useMemo(() => {
    if (!data) return [];
    return data.services.map((service) => {
      const calculatedLastOrderAt = lastOrderTime(deliverByYmd, service, data.holidays, data.warehouseDays);
      const calcPublic = publicLastOrderTime(calculatedLastOrderAt, service, data.holidays, data.warehouseDays);
      const promise = data.promises.find((p) => p.serviceId === service.id) ?? null;
      const svcEvals = orderEvals.filter((e) => e.order.serviceId === service.id);
      const atRiskCount = svcEvals.filter((e) => e.atRisk).length;
      const disagrees = promise ? toYmd(promise.lastOrderAt) !== toYmd(calculatedLastOrderAt) : false;
      return {
        service,
        calculatedLastOrderAt,
        publicLastOrderAt: calcPublic,
        promise,
        orderCount: svcEvals.length,
        atRiskCount,
        disagrees,
      };
    });
  }, [data, deliverByYmd, orderEvals]);

  const totalAtRisk = useMemo(() => orderEvals.filter((e) => e.atRisk).length, [orderEvals]);

  const todayItems: TodayItem[] = useMemo(() => {
    const items: TodayItem[] = [];
    for (const r of rows) {
      if (r.disagrees) {
        items.push({
          id: `disagree-${r.service.id}`,
          title: `${r.service.carrier} ${r.service.name} promise disagrees`,
          meta: `Published ${toYmd(r.promise!.lastOrderAt)} vs calc ${toYmd(r.calculatedLastOrderAt)}`,
          severity: 'bad',
        });
      }
      if (r.atRiskCount > 0) {
        items.push({
          id: `risk-${r.service.id}`,
          title: `${r.service.carrier} ${r.service.name}: ${r.atRiskCount} at-risk`,
          meta: 'Backlog + transit slack past Dec 24',
          severity: 'warn',
        });
      }
    }
    if (sim.saturatedDays.size > 0) {
      items.push({
        id: 'cap-backlog',
        title: `${sim.saturatedDays.size} warehouse day(s) at full capacity`,
        meta: 'Excess orders rolling to next open day',
        severity: 'warn',
      });
    }
    return items.slice(0, 5);
  }, [rows, sim]);

  const handleSelectToday = (item: TodayItem) => {
    if (item.id.startsWith('disagree-') || item.id.startsWith('risk-')) {
      const svcId = item.id.replace(/^(disagree|risk)-/, '');
      setSelectedServiceId(svcId);
      if (item.id.startsWith('risk-')) setLens('atRisk');
    } else if (item.id === 'cap-backlog') {
      setLens('capacity');
    }
  };

  const legendItems = useMemo(() => {
    if (lens === 'region') {
      return [
        { label: 'Metro', color: '#9f1239' },
        { label: 'Regional', color: '#b45309' },
        { label: 'Islands', color: '#1d4ed8' },
      ];
    }
    if (lens === 'atRisk') {
      return [
        { label: 'Has at-risk orders', color: '#dc2626' },
        { label: 'All orders on time', color: '#64748b' },
      ];
    }
    return [
      { label: 'Open collection window (brass)', color: '#d97706' },
      { label: 'Promise disagrees with calendar', color: '#dc2626' },
      { label: 'Last collection closed', color: '#18181b' },
    ];
  }, [lens]);

  return (
    <AppShell immersive>
      <DataState state={state}>
        {() =>
          data ? (
            <StagePage
              label="Pillar-box dispatch board"
              view={view}
              title={`Christmas ${year} Cut-offs`}
              meta={`${rows.length} services · ${data.orders.length} open orders · ${totalAtRisk} at risk`}
              breadcrumb={[{ label: 'Dispatch board', onClick: () => setSelectedServiceId(null) }]}
              topRight={<ViewToggle value={view} onChange={setView} stageLabel="Board" glass={view === 'stage'} />}
              lenses={<LensBar lenses={LENSES} value={lens} onChange={(v) => setLens(v as DispatchLens)} />}
              legend={<Legend title="Key" items={legendItems} collapsible />}
              bottomRight={
                <ViewAsSwitch
                  options={[
                    { value: 'ops', label: 'Operations lead' },
                    { value: 'marketing', label: 'Marketing' },
                  ]}
                  value={roleView}
                  onChange={(v) => setRoleView(v as 'ops' | 'marketing')}
                />
              }
              side={<TodayPanel bare items={todayItems} onSelect={handleSelectToday} />}
              sideCount={todayItems.length}
              stage={
                <div className="w-[calc(100%-var(--side-w,0px))] h-full flex items-center justify-center">
                  <PillarBoxSvg
                    year={year}
                    rows={rows}
                    holidays={data.holidays}
                    warehouseDays={data.warehouseDays}
                    sim={sim}
                    orderEvals={orderEvals}
                    lens={lens}
                    roleView={roleView}
                    selectedServiceId={selectedServiceId}
                    onSelectService={setSelectedServiceId}
                  />
                </div>
              }
              list={
                <div className="p-4 max-w-5xl mx-auto">
                  <TableWrap>
                    <Table>
                      <thead>
                        <Tr>
                          <Th>Region</Th>
                          <Th>Carrier & Service</Th>
                          <Th numeric>Transit</Th>
                          <Th>Cut-off</Th>
                          <Th>Last order date</Th>
                          <Th>Public safe-by</Th>
                          <Th numeric>At risk</Th>
                        </Tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => {
                          const displayIso =
                            roleView === 'marketing'
                              ? r.promise?.publicLastOrderAt ?? r.publicLastOrderAt
                              : r.promise?.lastOrderAt ?? r.calculatedLastOrderAt;
                          return (
                            <Tr key={r.service.id} data-testid={`list-row-${r.service.id}`}>
                              <Td>{r.service.region}</Td>
                              <Td className="font-medium">
                                {r.service.carrier} · {r.service.name}
                              </Td>
                              <Td numeric>
                                {r.service.transitDays}–{r.service.transitMaxDays}d
                              </Td>
                              <Td className="font-mono text-xs">{r.service.cutoffTime}</Td>
                              <Td className="font-mono font-semibold" data-testid={`list-cutoff-${r.service.id}`}>
                                {toYmd(displayIso)}
                              </Td>
                              <Td className="font-mono text-xs">
                                {toYmd(r.promise?.publicLastOrderAt ?? r.publicLastOrderAt)}
                              </Td>
                              <Td numeric>
                                {r.atRiskCount > 0 ? (
                                  <Badge tone="bad">{r.atRiskCount} at risk</Badge>
                                ) : (
                                  <Badge tone="ok">0</Badge>
                                )}
                              </Td>
                            </Tr>
                          );
                        })}
                      </tbody>
                    </Table>
                  </TableWrap>
                </div>
              }
            />
          ) : null
        }
      </DataState>
    </AppShell>
  );
}
