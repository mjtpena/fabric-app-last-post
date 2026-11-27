import { AppShell } from '@x10/shared/runtime';
import { Callout, PageHeader, Section, Table, TableWrap, Td, Th, Tr } from '@x10/shared/ui';

import { CLOSING_SOON_HOURS, MIN_LATER_REASON_CHARS, SAFETY_DAYS } from '../domain/config';

export function AboutPage() {
  return (
    <AppShell>
      <div className="space-y-6 max-w-3xl">
        <PageHeader title="About Last Post" />

        <Section title="The problem">
          <p className="text-sm text-muted leading-relaxed">
            A single marketing headline like &ldquo;order by the 18th for Christmas&rdquo; ignores carrier transit
            tiers, regional ferry schedules, holiday blackouts, and warehouse pick-pack backlogs. Last Post computes
            the true last-order datetime per service and region, holds the published customer promise steady, and
            flags open orders slipping past their delivery promise.
          </p>
        </Section>

        <Section title="Rules and thresholds">
          <TableWrap>
            <Table>
              <thead>
                <Tr>
                  <Th>Rule</Th>
                  <Th>Threshold / Behaviour</Th>
                </Tr>
              </thead>
              <tbody>
                <Tr>
                  <Td className="font-medium">Delivery date calculation</Td>
                  <Td>First open ship day (rolling after cut-off) + transit business days skipping holidays</Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Last-order time</Td>
                  <Td>Exact backward calendar search (never an assumption of n days before)</Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Warehouse capacity backlog</Td>
                  <Td>Orders beyond daily capacity roll to the next open warehouse day</Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Public safety buffer</Td>
                  <Td className="font-mono text-xs">{SAFETY_DAYS} business day earlier than internal cut-off</Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Promise governance</Td>
                  <Td className="font-mono text-xs">Moving later requires ≥ {MIN_LATER_REASON_CHARS} char reason; unpublishing blocked</Td>
                </Tr>
                <Tr>
                  <Td className="font-medium">Closing-soon alert</Td>
                  <Td className="font-mono text-xs">{CLOSING_SOON_HOURS} hours</Td>
                </Tr>
              </tbody>
            </Table>
          </TableWrap>
        </Section>

        <Callout tone="info" title="Operational guidance">
          Last Post supports fulfilment cut-off planning and customer care lookup; it does not replace formal carrier
          service-level agreements or legal consumer-delivery guarantees.
        </Callout>
      </div>
    </AppShell>
  );
}
