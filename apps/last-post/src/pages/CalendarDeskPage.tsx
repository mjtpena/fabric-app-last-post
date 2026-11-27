import { useCallback, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  Button,
  DataState,
  InlineError,
  PageHeader,
  Section,
  Table,
  TableWrap,
  Td,
  Th,
  Tr,
} from '@x10/shared/ui';

import { toYmd } from '../domain/calendar';
import { loadLastPost, updateWarehouseDay } from '../domain/store';
import type { Schema } from '../model';

export function CalendarDeskPage() {
  const { store, me } = useApp<Schema>();
  const [error, setError] = useState<string | null>(null);
  const load = useCallback(() => loadLastPost(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const toggleOpen = async (id: string, currentOpen: boolean) => {
    setError(null);
    try {
      await updateWarehouseDay(store, me, id, { open: !currentOpen, capacityOrders: !currentOpen ? 30 : 0 });
      await state.reload();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Update failed');
    }
  };

  return (
    <AppShell>
      <DataState state={state}>
        {(data) => (
          <div className="space-y-6">
            <PageHeader title="Calendar desk" />
            {error && <InlineError error={error} />}

            <Section title="Warehouse operating days">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Date</Th>
                      <Th>Status</Th>
                      <Th numeric>Capacity (orders)</Th>
                      <Th>Cut-off</Th>
                      {me.isAdmin && <Th>Action</Th>}
                    </Tr>
                  </thead>
                  <tbody>
                    {data.warehouseDays.map((w) => (
                      <Tr key={w.id}>
                        <Td className="font-mono font-medium">{toYmd(w.day)}</Td>
                        <Td>{w.open ? <Badge tone="ok">Open</Badge> : <Badge tone="bad">Closed</Badge>}</Td>
                        <Td numeric>{w.capacityOrders}</Td>
                        <Td className="font-mono text-xs">{w.cutoffTime}</Td>
                        {me.isAdmin && (
                          <Td>
                            <Button size="sm" variant="secondary" onClick={() => toggleOpen(w.id, w.open)}>
                              {w.open ? 'Close day' : 'Reopen'}
                            </Button>
                          </Td>
                        )}
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </Section>

            <Section title="Carrier holidays">
              <TableWrap>
                <Table>
                  <thead>
                    <Tr>
                      <Th>Date</Th>
                      <Th>Carrier</Th>
                      <Th>Impact</Th>
                      <Th>Reason</Th>
                    </Tr>
                  </thead>
                  <tbody>
                    {data.holidays.map((h) => (
                      <Tr key={h.id}>
                        <Td className="font-mono font-medium">{toYmd(h.day)}</Td>
                        <Td>{h.carrier}</Td>
                        <Td>
                          <Badge tone="warn">{h.kind}</Badge>
                        </Td>
                        <Td>{h.reason}</Td>
                      </Tr>
                    ))}
                  </tbody>
                </Table>
              </TableWrap>
            </Section>
          </div>
        )}
      </DataState>
    </AppShell>
  );
}
