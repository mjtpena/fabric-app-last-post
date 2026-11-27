import { useCallback, useMemo } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  DataState,
  PageHeader,
  Stat,
  StatStrip,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { evaluateOrders, toYmd } from '../domain/calendar';
import { loadLastPost } from '../domain/store';
import type { Schema } from '../model';

export function LateBagPage() {
  const { store } = useApp<Schema>();
  const load = useCallback(() => loadLastPost(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const data = state.data;
  const evalData = useMemo(() => {
    if (!data) return null;
    const { sim, results } = evaluateOrders(data.orders, data.services, data.holidays, data.warehouseDays);
    const atRisk = results.filter((r) => r.atRisk);
    const backlogDelayed = results.filter((r) => r.delayedByBacklog);
    return { sim, results, atRisk, backlogDelayed };
  }, [data]);

  const svcMap = useMemo(() => new Map((data?.services ?? []).map((s) => [s.id, `${s.carrier} · ${s.name}`])), [data]);

  return (
    <AppShell>
      <DataState state={state}>
        {() =>
          data && evalData ? (
            <div className="space-y-6">
              <PageHeader title="Late bag — open orders at risk" />

              <StatStrip>
                <Stat label="Open orders" value={String(data.orders.length)} />
                <Stat label="At risk" value={String(evalData.atRisk.length)} tone={evalData.atRisk.length > 0 ? 'bad' : 'ok'} />
                <Stat label="Delayed by backlog" value={String(evalData.backlogDelayed.length)} tone={evalData.backlogDelayed.length > 0 ? 'warn' : 'ok'} />
                <Stat label="Saturated warehouse days" value={String(evalData.sim.saturatedDays.size)} />
              </StatStrip>

              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Order</Th>
                      <Th>Service</Th>
                      <Th>Ordered</Th>
                      <Th>Projected ship</Th>
                      <Th>Worst-case delivery</Th>
                      <Th>Promised by</Th>
                      <Th>Risk</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {evalData.atRisk.map((ev) => (
                      <Tr key={ev.order.id}>
                        <Td className="font-mono font-medium">{ev.order.ref}</Td>
                        <Td>{svcMap.get(ev.order.serviceId) ?? ev.order.serviceId}</Td>
                        <Td className="font-mono text-xs">{toYmd(ev.order.orderedAt)}</Td>
                        <Td className="font-mono text-xs">
                          {ev.projectedShipYmd} {ev.delayedByBacklog ? '(backlog)' : ''}
                        </Td>
                        <Td className="font-mono font-semibold text-bad">{ev.worstCaseDeliveryYmd}</Td>
                        <Td className="font-mono text-xs">{toYmd(ev.order.promisedBy)}</Td>
                        <Td>
                          <Badge tone="bad">At risk</Badge>
                        </Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </div>
          ) : null
        }
      </DataState>
    </AppShell>
  );
}
