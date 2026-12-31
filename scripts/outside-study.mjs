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

/** Two scenarios that are one attack: the same way in, then the data taken in one and the
 *  plant stopped in the other. Written the way it had to be before a chain could fork. */
export const SIBLINGS = `kind: ebios-data
version: 2
studies:
  - id: fs-study
    name: Fixture – one attack twice
    organization: Example Ltd
    entities:
      - { id: fs-ba-data, type: business_asset, values: { name: Order data, asset_type: Information } }
      - { id: fs-ba-line, type: business_asset, values: { name: Bottling line, asset_type: Process } }
      - { id: fs-sa, type: supporting_asset, values: { name: Order server, asset_type: Software, supports: [fs-ba-data, fs-ba-line] } }
      - { id: fs-fe-leak, type: feared_event, values: { name: Order data disclosed, business_asset: fs-ba-data, severity: 2 } }
      - { id: fs-fe-stop, type: feared_event, values: { name: Bottling line stands still, business_asset: fs-ba-line, severity: 4 } }
      - { id: fs-ro, type: risk_origin, values: { name: Extortion crew, category: Cybercriminals, capability: 3, resources: 3, activity: 3, relevance: 3 } }
      - { id: fs-to, type: target_objective, values: { name: Extort twice, risk_origin: fs-ro, aims_at: [fs-ba-data, fs-ba-line] } }
      - { id: fs-sh, type: stakeholder, values: { name: Maintenance firm, category: Service provider, provides_access_to: [fs-sa] } }
      - { id: fs-ss-1, type: strategic_scenario, values: { name: Theft of order data, risk_origin: fs-ro, target_objective: fs-to, stakeholder: fs-sh, feared_event: fs-fe-leak, gravity: 2, likelihood: 3 } }
      - { id: fs-ss-2, type: strategic_scenario, values: { name: Encrypted order server, risk_origin: fs-ro, target_objective: fs-to, stakeholder: fs-sh, feared_event: fs-fe-stop, gravity: 4, likelihood: 3 } }
      - { id: fs-op-1, type: operational_scenario, values: { name: Steal the orders, strategic_scenario: fs-ss-1 } }
      - { id: fs-op-2, type: operational_scenario, values: { name: Encrypt the server, strategic_scenario: fs-ss-2 } }
      - { id: fs-a1, type: kill_chain_step, values: { name: Phish a technician, operational_scenario: fs-op-1, step_order: 1, tactic: Initial Access, technique: T1566 Phishing, targets_asset: fs-sa } }
      - { id: fs-a2, type: kill_chain_step, values: { name: Move to the server, operational_scenario: fs-op-1, step_order: 2, tactic: Lateral Movement, technique: T1021 Remote Services, targets_asset: fs-sa } }
      - { id: fs-a3, type: kill_chain_step, values: { name: Copy the orders, operational_scenario: fs-op-1, step_order: 3, tactic: Exfiltration, technique: T1041 Exfiltration Over C2 Channel, targets_asset: fs-sa } }
      - { id: fs-b1, type: kill_chain_step, values: { name: Phishing, operational_scenario: fs-op-2, step_order: 1, tactic: Initial Access, technique: T1566 Phishing, targets_asset: fs-sa } }
      - { id: fs-b2, type: kill_chain_step, values: { name: Remote session, operational_scenario: fs-op-2, step_order: 2, tactic: Lateral Movement, technique: T1021 Remote Services, targets_asset: fs-sa, predecessors: [fs-b1] } }
      - { id: fs-b3, type: kill_chain_step, values: { name: Encrypt the disks, operational_scenario: fs-op-2, step_order: 3, tactic: Impact, technique: T1486 Data Encrypted for Impact, targets_asset: fs-sa, predecessors: [fs-b2] } }
      - { id: fs-m-1, type: security_measure, values: { name: Mail filter, measure_type: Preventive, status: Implemented, implementation_level: 3, covers: [fs-b1] } }
      - { id: fs-m-2, type: security_measure, values: { name: Write protection, measure_type: Preventive, status: Implemented, implementation_level: 3, covers: [fs-b3] } }
      - { id: fs-t-2, type: risk_treatment, values: { name: Treat the encryption, strategic_scenario: fs-ss-2, decision: Reduce } }
`;
