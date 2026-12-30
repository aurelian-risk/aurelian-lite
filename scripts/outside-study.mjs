// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// A study written outside the app, for the import tests. Every name in it is invented.
//
// What matters is what it does NOT carry: no createdAt or updatedAt, no change log, and
// ratings left open - the shape a script, a language model or a person with an editor
// produces, and the one the application itself never writes.
export const OUTSIDE_STUDY = `kind: ebios-data
version: 2
studies:
  - id: fx-study
    name: Fixture – Example Ltd payroll
    organization: Example Ltd
    scope: Invented study for regression tests.
    entities:
      - { id: fx-ba-pay, type: business_asset, values: { name: Payroll data, asset_type: Information } }
      - { id: fx-ba-run, type: business_asset, values: { name: Payroll run, asset_type: Process, criticality: 3 } }
      - { id: fx-sa-hr, type: supporting_asset, values: { name: HR system, asset_type: Software, supports: [fx-ba-pay, fx-ba-run] } }
      - { id: fx-sa-mail, type: supporting_asset, values: { name: Mail gateway, asset_type: Software, supports: [] } }
      - { id: fx-fe-leak, type: feared_event, values: { name: Disclosure of payroll data, business_asset: fx-ba-pay, impact: Confidentiality } }
      - { id: fx-fe-stop, type: feared_event, values: { name: Payroll run fails, business_asset: fx-ba-run, impact: Availability, severity: 3 } }
      - { id: fx-ro-crime, type: risk_origin, values: { name: Crime group, category: Cybercriminals, resources: 3, activity: 3, relevance: 3 } }
      - { id: fx-to-ransom, type: target_objective, values: { name: Extort a ransom, risk_origin: fx-ro-crime, aims_at: [fx-ba-run] } }
      - { id: fx-to-sell, type: target_objective, values: { name: Sell stolen data, risk_origin: fx-ro-crime, aims_at: [fx-ba-pay] } }
      - { id: fx-sh-cloud, type: stakeholder, values: { name: Cloud provider, category: Service provider, provides_access_to: [fx-sa-hr] } }
      - { id: fx-sh-mail, type: stakeholder, values: { name: Mail service, category: Service provider, provides_access_to: [fx-sa-mail] } }
      - { id: fx-ss-1, type: strategic_scenario, values: { name: Data theft via the cloud provider, risk_origin: fx-ro-crime, stakeholder: fx-sh-cloud, feared_event: fx-fe-leak } }
      - { id: fx-ss-2, type: strategic_scenario, values: { name: Ransomware via the mail service, risk_origin: fx-ro-crime, stakeholder: fx-sh-mail, feared_event: fx-fe-stop, gravity: 3 } }
      - { id: fx-m-1, type: security_measure, values: { name: Backups, measure_type: Corrective, status: Implemented, scope: in use, protects: [fx-sa-hr] } }
`;

/** Seven feared events, each on an asset the same objective and stakeholder reach, and one
 *  no path leads to: more groups of candidates than the panel shows folded. */
const seven = [1, 2, 3, 4, 5, 6, 7];
export const MANY_CANDIDATES = `kind: ebios-data
version: 2
studies:
  - id: fm-study
    name: Fixture – many candidates
    organization: Example Ltd
    entities:
${seven.map((n) => `      - { id: fm-ba-${n}, type: business_asset, values: { name: Asset ${n}, asset_type: Process } }
      - { id: fm-fe-${n}, type: feared_event, values: { name: Event ${n}, business_asset: fm-ba-${n}, severity: 2 } }`).join("\n")}
      - { id: fm-ba-0, type: business_asset, values: { name: Asset apart, asset_type: Process } }
      - { id: fm-fe-0, type: feared_event, values: { name: Event without a path, business_asset: fm-ba-0 } }
      - { id: fm-sa, type: supporting_asset, values: { name: Platform, asset_type: Software, supports: [${seven.map((n) => `fm-ba-${n}`).join(", ")}] } }
      - { id: fm-ro, type: risk_origin, values: { name: Example group, category: Cybercriminals } }
      - { id: fm-to, type: target_objective, values: { name: Example objective, risk_origin: fm-ro, aims_at: [${seven.map((n) => `fm-ba-${n}`).join(", ")}] } }
      - { id: fm-sh, type: stakeholder, values: { name: Provider, category: Supplier, provides_access_to: [fm-sa] } }
`;
