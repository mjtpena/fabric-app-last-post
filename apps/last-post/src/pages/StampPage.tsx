import { useCallback, useMemo, useState } from 'react';
import { AppShell, useApp } from '@x10/shared/runtime';
import { useAsync, usePolling } from '@x10/shared/lib';
import {
  Badge,
  Button,
  Callout,
  Card,
  DataState,
  Field,
  InlineError,
  Input,
  PageHeader,
  Section,
  Select,
  Table,
  TableWrap,
  Td,
  TextArea,
  Th,
  Tr,
} from '@x10/shared/ui';

import { MIN_LATER_REASON_CHARS } from '../domain/config';
import { nextChristmasYmd, toYmd } from '../domain/calendar';
import { loadLastPost, publishOrUpdatePromise } from '../domain/store';
import type { Schema } from '../model';

export function StampPage() {
  const { store, me } = useApp<Schema>();
  const load = useCallback(() => loadLastPost(store), [store]);
  const state = useAsync(load, [load]);
  usePolling(state.reload, 5000);

  const xmasYmd = useMemo(() => nextChristmasYmd(new Date()), []);
  const year = xmasYmd.slice(0, 4);
  const deliverByIso = `${year}-12-24T00:00:00.000Z`;

  const [serviceId, setServiceId] = useState<string>('');
  const [nextDate, setNextDate] = useState<string>(`${year}-12-19`);
  const [reason, setReason] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const data = state.data;
  const activeService = useMemo(
    () => (data ? data.services.find((s) => s.id === serviceId) ?? data.services[0] ?? null : null),
    [data, serviceId],
  );
  const activePromise = useMemo(
    () => (data && activeService ? data.promises.find((p) => p.serviceId === activeService.id) ?? null : null),
    [data, activeService],
  );

  const handlePublish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data || !activeService) return;
    setSaving(true);
    setError(null);
    setSuccess(null);
    try {
      await publishOrUpdatePromise(store, me, activePromise, activeService, data.holidays, data.warehouseDays, {
        deliverBy: deliverByIso,
        lastOrderAt: `${nextDate}T${activeService.cutoffTime}:00.000Z`,
        status: 'published',
        changeReason: reason,
      });
      setSuccess(`Updated published promise for ${activeService.carrier} · ${activeService.name}.`);
      setReason('');
      await state.reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update promise');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell>
      <DataState state={state}>
        {() =>
          data && activeService ? (
            <div className="space-y-6 max-w-4xl">
              <PageHeader title="Stamp — publish promise" />

              {!me.isAdmin ? (
                <Callout tone="warn" title="Planner permission required">
                  Switch to Fulfilment planner to publish or update cut-off promises.
                </Callout>
              ) : (
                <Card>
                  <form onSubmit={handlePublish} className="space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <Field label="Carrier service" htmlFor="stamp-service">
                        <Select
                          id="stamp-service"
                          value={activeService.id}
                          onChange={(e) => {
                            setServiceId(e.target.value);
                            setError(null);
                            setSuccess(null);
                          }}
                        >
                          {data.services.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.carrier} · {s.name} ({s.region})
                            </option>
                          ))}
                        </Select>
                      </Field>
                      <Field label="Last-order date" htmlFor="stamp-date">
                        <Input
                          id="stamp-date"
                          type="date"
                          required
                          value={nextDate}
                          onChange={(e) => setNextDate(e.target.value)}
                        />
                      </Field>
                    </div>

                    <Field
                      label={`Change reason (required ≥ ${MIN_LATER_REASON_CHARS} chars when moving later)`}
                      htmlFor="stamp-reason"
                    >
                      <TextArea
                        id="stamp-reason"
                        rows={3}
                        value={reason}
                        onChange={(e) => setReason(e.target.value)}
                        placeholder="Explain carrier confirmation or capacity change if moving the promise later..."
                      />
                    </Field>

                    {error && <InlineError error={error} />}
                    {success && <Callout tone="ok" title="Promise stamped">{success}</Callout>}

                    <div className="flex justify-end">
                      <Button type="submit" variant="primary" disabled={saving}>
                        {saving ? 'Stamping…' : 'Stamp published promise'}
                      </Button>
                    </div>
                  </form>
                </Card>
              )}

              <Section title="Published promises">
                <TableWrap>
                  <Table>
                    <thead>
                      <Tr>
                        <Th>Service</Th>
                        <Th>Last order</Th>
                        <Th>Public safe-by</Th>
                        <Th>Status</Th>
                        <Th>Last reason</Th>
                      </Tr>
                    </thead>
                    <tbody>
                      {data.promises.map((p) => {
                        const svc = data.services.find((s) => s.id === p.serviceId);
                        return (
                          <Tr key={p.id}>
                            <Td className="font-medium">{svc ? `${svc.carrier} · ${svc.name}` : p.serviceId}</Td>
                            <Td className="font-mono">{toYmd(p.lastOrderAt)}</Td>
                            <Td className="font-mono text-xs">{toYmd(p.publicLastOrderAt)}</Td>
                            <Td>
                              <Badge tone="ok">{p.status}</Badge>
                            </Td>
                            <Td className="text-xs text-muted">{p.changeReason ?? 'Initial publish'}</Td>
                          </Tr>
                        );
                      })}
                    </tbody>
                  </Table>
                </TableWrap>
              </Section>
            </div>
          ) : null
        }
      </DataState>
    </AppShell>
  );
}
