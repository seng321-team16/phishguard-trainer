import type { Schemas } from '@phishguard/contract';
import type { Prisma, Scenario } from '@prisma/client';

export type ScenarioPublicDto = Schemas['ScenarioPublic'];
type DisplayedLinkDto = NonNullable<ScenarioPublicDto['displayedLinks']>[number];

/**
 * The `displayed_links` column is JSON. Only `{ label, target }` pairs with two texts are
 * passed on, each rebuilt from exactly these two fields; anything else in the column is
 * dropped, so the JSON can never carry an extra field into a response.
 */
function toDisplayedLinks(value: Prisma.JsonValue): DisplayedLinkDto[] {
  if (!Array.isArray(value)) return [];
  const links: DisplayedLinkDto[] = [];
  for (const entry of value) {
    if (typeof entry !== 'object' || entry === null || Array.isArray(entry)) continue;
    const { label, target } = entry;
    if (typeof label === 'string' && typeof target === 'string') {
      links.push({ label, target });
    }
  }
  return links;
}

/**
 * What a learner may see of a scenario – the `ScenarioPublic` schema of the contract.
 *
 * The result is built from an explicit list of fields (an allow-list). The stored scenario is
 * never spread or copied as a whole, so the answer key (`isPhishing`, `indicators`,
 * `explanation`), `difficulty`, the audit columns and any column added later cannot reach a
 * learner by accident (FR-31, AC-08.4).
 */
export function toScenarioPublic(scenario: Scenario): ScenarioPublicDto {
  const dto: ScenarioPublicDto = {
    id: scenario.id,
    subject: scenario.subject,
    senderName: scenario.senderName,
    senderAddress: scenario.senderAddress,
    body: scenario.body,
    displayedLinks: toDisplayedLinks(scenario.displayedLinks),
  };
  // Optional in the contract: left out when the scenario has no reply-to address.
  if (scenario.replyTo !== null) {
    dto.replyTo = scenario.replyTo;
  }
  return dto;
}
