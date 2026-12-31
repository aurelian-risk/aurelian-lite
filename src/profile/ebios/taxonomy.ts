// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// The EBIOS RM taxonomy: Aurelian Lite's product definition, expressed as data.
//
// This is a PROFILE, not engine code. Everything under src/domain and src/components
// works against whatever taxonomy it is handed; this file decides what the product is
// about - which entities exist, what fields they carry, how they group into workshops.
// A sibling product supplies its own file here and shares the entire engine.
import type { FieldDef, Taxonomy } from "../../domain/types";
import { EFFECT_CLASSES } from "../../domain/controls";
import { TACTICS as ATTACK_TACTICS } from "../../domain/mitre";

const SCALE = ["low", "moderate", "high", "critical"];
const LIKELIHOOD = ["low", "possible", "likely", "near-certain"];
const GRAVITY = ["negligible", "noticeable", "severe", "existential"];
const TREATMENT = ["Reduce", "Accept", "Share", "Avoid"];         // ISO 27005 risk-treatment options
const TREAT_STATUS = ["Proposed", "In progress", "Implemented", "Verified"];
const RELIABILITY = ["very low", "low", "good", "very good"];
// The tactic vocabulary is ATT&CK's, in its matrix order, from the generated reference.
const TACTICS = [...ATTACK_TACTICS];

const IMPACT = ["Confidentiality", "Integrity", "Availability", "Traceability"];

/** Out of scope says that a record does not count, not why - and "next cycle" is a
 *  different answer from "never". */
const SCOPE_REASON: FieldDef = {
  key: "scope_reason", label: "Reason out of scope", type: "enum", options: ["deferred", "rejected", "not applicable"],
  column: false, onlySetBack: true,
  help: "Why this record is out of scope: deferred to a later cycle, looked at and rejected, or not applicable here. Asked only while it is out of scope.",
};

/** Bumped whenever the default taxonomy's vocabulary grows in a way stored studies
 *  should pick up (see reconcileTaxonomy). 3 added the "Avoidance" measure effect class;
 *  4 added the measure's "fails_with" field; 5 its "strength"; 6 its costs; 7 its ATT&CK mitigations;
 *  8 the ATT&CK v19 tactics; 9 the strategic scenario's target objective, the stakeholder's
 *  four EBIOS RM ratings, the business asset's security need and the reason a record is out
 *  of scope. Every field added is optional: a study written before it loads unchanged. */
export const TAXONOMY_SCHEMA_VERSION = 10;

export const DEFAULT_TAXONOMY: Taxonomy = {
  schemaVersion: TAXONOMY_SCHEMA_VERSION,
  name: "EBIOS RM-inspired",
  description: "Default risk-analysis taxonomy: foundation, risk sources, strategic and operational scenarios, treatment.",
  groups: [
    { key: "ws1", label: "Assets & Scope", short: "Assets", description: "Business assets, supporting assets, feared events", color: "var(--color-workshop-1)" },
    { key: "ws2", label: "Risk Sources", short: "Risk sources", description: "Threat actors and their objectives", color: "var(--color-workshop-2)" },
    { key: "ws3", label: "Strategic Scenarios", short: "Strategic", description: "Ecosystem stakeholders and attack paths", color: "var(--color-workshop-3)" },
    { key: "ws4", label: "Operational Scenarios", short: "Operational", description: "Kill-chains with TTPs (tactics, techniques and procedures)", color: "var(--color-workshop-4)" },
    { key: "ws5", label: "Treatment", short: "Treatment", description: "Security measures and coverage", color: "var(--color-workshop-5)" },
    { key: "quant", label: "Risk Quantification", short: "Quantification", description: "Monte-Carlo annual-loss simulation, derived from the qualitative model", color: "var(--teal-bright)" },
    { key: "compliance", label: "Compliance", short: "Compliance", description: "Framework requirements and coverage", color: "var(--violet)" },
  ],
  entityTypes: [
    {
      key: "business_asset", label: "Business Asset", labelPlural: "Business Assets", group: "ws1",
      fields: [
        { key: "name", label: "Name", type: "text", required: true },
        { key: "description", label: "Description", type: "textarea" },
        { key: "asset_type", label: "Type", type: "enum", options: ["Information", "Process", "Function"] },
        { key: "criticality", label: "Criticality", type: "scale", scaleLabels: SCALE },
        { key: "security_need", label: "Security need", type: "multienum", options: IMPACT,
          help: "What this asset needs protected: confidentiality, integrity, availability, traceability. A check compares it with the impact of the asset's feared events." },
        // Out of scope rather than deleted: what the analysis said about it stays
        // readable, and every figure ignores it. See domain/scope.ts for what taking
        // one out carries with it and what refuses.
        { key: "scope", label: "In scope", type: "enum", options: ["out of scope", "in scope"], toggle: true,
          help: "Whether this record is part of the perimeter under analysis. Out of scope keeps the record and its judgement, and takes it out of every count, chart and figure." },
        SCOPE_REASON,
      ],
    },
    {
      key: "supporting_asset", label: "Supporting Asset", labelPlural: "Supporting Assets", group: "ws1",
      fields: [
        { key: "name", label: "Name", type: "text", required: true },
        { key: "description", label: "Description", type: "textarea" },
        { key: "asset_type", label: "Type", type: "enum", options: ["Software", "Hardware", "Network", "Personnel", "Site", "Process", "Media", "Provider"] },
        { key: "supports", label: "Supports", type: "multiref", refType: "business_asset", relation: "supports" },
        // Out of scope rather than deleted: what the analysis said about it stays
        // readable, and every figure ignores it. See domain/scope.ts for what taking
        // one out carries with it and what refuses.
        { key: "scope", label: "In scope", type: "enum", options: ["out of scope", "in scope"], toggle: true,
          help: "Whether this record is part of the perimeter under analysis. Out of scope keeps the record and its judgement, and takes it out of every count, chart and figure." },
        SCOPE_REASON,
      ],
    },
    {
      key: "feared_event", label: "Feared Event", labelPlural: "Feared Events", group: "ws1",
      fields: [
        { key: "name", label: "Name", type: "text", required: true },
        { key: "description", label: "Description", type: "textarea" },
        { key: "business_asset", label: "Business Asset", type: "ref", refType: "business_asset", relation: "affects", required: true },
        { key: "impact", label: "Impact", type: "enum", options: IMPACT },
        { key: "severity", label: "Severity", type: "scale", scaleLabels: ["negligible", "noticeable", "severe", "existential"] },
        // Out of scope rather than deleted: what the analysis said about it stays
        // readable, and every figure ignores it. See domain/scope.ts for what taking
        // one out carries with it and what refuses.
        { key: "scope", label: "In scope", type: "enum", options: ["out of scope", "in scope"], toggle: true,
          help: "Whether this record is part of the perimeter under analysis. Out of scope keeps the record and its judgement, and takes it out of every count, chart and figure." },
        SCOPE_REASON,
      ],
    },
    {
      key: "risk_origin", label: "Risk Source", labelPlural: "Risk Sources", group: "ws2",
      fields: [
        { key: "name", label: "Name", type: "text", required: true },
        { key: "description", label: "Description", type: "textarea" },
        { key: "category", label: "Category", type: "enum", options: ["State actor", "Cybercriminals", "Hacktivist", "Terrorist", "Insider", "Competitor", "Opportunist"],
          help: "Who attacks - the class sets the base rate of the quantification. A supply chain is not an actor but a path: model it as a stakeholder the scenario enters via, and give the category to whoever is behind it." },
        { key: "motivation", label: "Motivation (note)", type: "text" },
        { key: "capability", label: "Capability", type: "scale", scaleLabels: SCALE },
        { key: "resources", label: "Resources", type: "scale", scaleLabels: SCALE, column: false },
        { key: "activity", label: "Activity", type: "scale", scaleLabels: ["dormant", "occasional", "regular", "persistent"], column: false },
        { key: "relevance", label: "Relevance", type: "scale", scaleLabels: ["unlikely", "possible", "likely", "very likely"] },
        { key: "scope", label: "In scope", type: "enum", options: ["out of scope", "in scope"], toggle: true,
          help: "Whether this record is part of the perimeter under analysis. Out of scope keeps the record and its judgement, and takes it out of every count, chart and figure." },
        SCOPE_REASON,
      ],
    },
    {
      key: "target_objective", label: "Target Objective", labelPlural: "Target Objectives", group: "ws2",
      fields: [
        { key: "name", label: "Objective", type: "text", required: true },
        { key: "description", label: "Description", type: "textarea" },
        { key: "risk_origin", label: "Pursued by", type: "ref", refType: "risk_origin", relation: "pursued by", required: true },
        { key: "aims_at", label: "Aims at", type: "multiref", refType: "business_asset", relation: "aims at" },
        { key: "scope", label: "In scope", type: "enum", options: ["out of scope", "in scope"], toggle: true,
          help: "Whether this record is part of the perimeter under analysis. Out of scope keeps the record and its judgement, and takes it out of every count, chart and figure." },
        SCOPE_REASON,
      ],
    },
    {
      key: "stakeholder", label: "Stakeholder", labelPlural: "Stakeholders", group: "ws3",
      fields: [
        { key: "name", label: "Name", type: "text", required: true },
        { key: "description", label: "Description", type: "textarea" },
        { key: "category", label: "Category", type: "enum", options: ["Customer", "Supplier", "Service provider", "Partner", "Authority", "Maintenance / IT support", "Subsidiary"] },
        { key: "exposure", label: "Exposure", type: "scale", scaleLabels: SCALE },
        { key: "reliability", label: "Reliability", type: "scale", scaleLabels: RELIABILITY, polarity: "positive" },
        // The method's own four. Exposure and reliability stay beside them: they speak of the
        // same things more coarsely - exposure of dependency × penetration, reliability of
        // maturity × trust - and neither pair is worked out from the other.
        { key: "dependency", label: "Dependency", type: "scale", scaleLabels: SCALE, column: false,
          help: "How much the organisation's activity depends on this stakeholder." },
        { key: "penetration", label: "Penetration", type: "scale", scaleLabels: SCALE, column: false,
          help: "How far the stakeholder reaches into the organisation's systems." },
        { key: "cyber_maturity", label: "Cyber maturity", type: "scale", scaleLabels: RELIABILITY, polarity: "positive", column: false,
          help: "How well the stakeholder protects itself." },
        { key: "trust", label: "Trust", type: "scale", scaleLabels: RELIABILITY, polarity: "positive", column: false,
          help: "How far the stakeholder's intentions can be relied on. Threat level = (dependency × penetration) / (cyber maturity × trust)." },
        { key: "provides_access_to", label: "Provides access to", type: "multiref", refType: "supporting_asset", relation: "access to" },
        { key: "scope", label: "In scope", type: "enum", options: ["out of scope", "in scope"], toggle: true,
          help: "Whether this record is part of the perimeter under analysis. Out of scope keeps the record and its judgement, and takes it out of every count, chart and figure." },
        SCOPE_REASON,
      ],
    },
    {
      key: "strategic_scenario", label: "Strategic Scenario", labelPlural: "Strategic Scenarios", group: "ws3",
      fields: [
        { key: "name", label: "Name", type: "text", required: true },
        { key: "description", label: "Description", type: "textarea" },
        { key: "risk_origin", label: "Risk source", type: "ref", refType: "risk_origin", relation: "initiated by", required: true },
        // With the source, the pair the method rates and selects. The source stays a field of
        // its own: the quantification reads the actor's category through it.
        { key: "target_objective", label: "Pursues", type: "ref", refType: "target_objective", relation: "pursues",
          help: "Which of the risk source's objectives this scenario serves. Only objectives of the chosen source are offered; choosing one without a source sets the source." },
        { key: "stakeholder", label: "Enters via", type: "ref", refType: "stakeholder", relation: "enters via" },
        { key: "feared_event", label: "Causes", type: "ref", refType: "feared_event", relation: "causes" },
        { key: "likelihood", label: "Likelihood", type: "scale", scaleLabels: LIKELIHOOD },
        { key: "gravity", label: "Gravity", type: "scale", scaleLabels: GRAVITY },
        // Out of scope rather than deleted: what the analysis said about it stays
        // readable, and every figure ignores it. See domain/scope.ts for what taking
        // one out carries with it and what refuses.
        { key: "scope", label: "In scope", type: "enum", options: ["out of scope", "in scope"], toggle: true,
          help: "Whether this record is part of the perimeter under analysis. Out of scope keeps the record and its judgement, and takes it out of every count, chart and figure." },
        SCOPE_REASON,
      ],
    },
    {
      key: "operational_scenario", label: "Operational Scenario", labelPlural: "Operational Scenarios", group: "ws4",
      fields: [
        { key: "name", label: "Name", type: "text", required: true },
        { key: "description", label: "Description", type: "textarea" },
        { key: "strategic_scenario", label: "Implements", type: "ref", refType: "strategic_scenario", relation: "implements", required: true },
        { key: "likelihood", label: "Likelihood", type: "scale", scaleLabels: LIKELIHOOD },
        { key: "difficulty", label: "Difficulty", type: "scale", scaleLabels: ["trivial", "low", "moderate", "high"], polarity: "positive" },
        // Out of scope rather than deleted: what the analysis said about it stays
        // readable, and every figure ignores it. See domain/scope.ts for what taking
        // one out carries with it and what refuses.
        { key: "scope", label: "In scope", type: "enum", options: ["out of scope", "in scope"], toggle: true,
          help: "Whether this record is part of the perimeter under analysis. Out of scope keeps the record and its judgement, and takes it out of every count, chart and figure." },
        SCOPE_REASON,
      ],
    },
    {
      key: "kill_chain_step", label: "Kill-chain Step", labelPlural: "Kill-chain Steps", group: "ws4",
      fields: [
        { key: "name", label: "Step", type: "text", required: true },
        { key: "description", label: "Description", type: "textarea" },
        { key: "operational_scenario", label: "Part of scenario", type: "ref", refType: "operational_scenario", relation: "part of", required: true },
        { key: "step_order", label: "Order", type: "number" },
        { key: "tactic", label: "Tactic", type: "enum", options: TACTICS },
        { key: "technique", label: "Technique / TTP", type: "text", suggest: "mitre_technique", help: "e.g. T1566 Phishing" },
        { key: "targets_asset", label: "Targets asset", type: "ref", refType: "supporting_asset", relation: "targets" },
        { key: "leads_to", label: "Leads to", type: "multiref", refType: "feared_event", relation: "leads to", column: false,
          help: "The feared events that occur once this step succeeds. Set it where one attack does more than one kind of damage: the chain forks, or one damage comes before another. Left empty everywhere, the chain ends in the feared event of its strategic scenario." },
        // Carried out of scope with the scenario it belongs to (domain/scope.ts), so it
        // needs a place to record that state of its own.
        { key: "scope", label: "In scope", type: "enum", options: ["out of scope", "in scope"], toggle: true,
          help: "Whether this record is part of the perimeter under analysis. Out of scope keeps the record and its judgement, and takes it out of every count, chart and figure." },
        SCOPE_REASON,
        { key: "predecessors", label: "Preceded by", type: "multiref", refType: "kill_chain_step", relation: "precedes", column: false, help: "Steps that must occur before this one. Within this scenario only earlier steps are offered (keeps the escalation forward); steps from other scenarios model a cascade. Choices that would create a cycle are hidden." },
        { key: "join", label: "Requires", type: "enum", options: ["all", "any"], column: false, help: "With several predecessors: 'all' = every prerequisite (AND), 'any' = one path is enough (OR)." },
      ],
    },
    {
      key: "security_measure", label: "Security Measure", labelPlural: "Security Measures", group: "ws5",
      fields: [
        { key: "name", label: "Name", type: "text", required: true },
        { key: "description", label: "Description", type: "textarea" },
        { key: "measure_type", label: "Type", type: "enum", options: [...EFFECT_CLASSES],
          help: "What the measure actually does - the quantification derives its effect from this. Preventive: blocks the attacker at the step it covers. Detective: catches him, breaking the chain before the objective. Corrective: damage control - cuts the loss once the attack succeeds. Deterrent: fewer attempts are made. Avoidance: removes the exposure, so contact is rarer." },
        { key: "status", label: "Status", type: "enum", options: ["Implemented", "Planned", "Missing", "Recommended"] },
        { key: "priority", label: "Priority", type: "scale", scaleLabels: SCALE },
        { key: "implementation_level", label: "Implementation", type: "scale", scaleLabels: ["none", "partial", "substantial", "full"], polarity: "positive" },
        // How much this measure is worth against the ceiling, when fully in force. Read by
        // the quantification; seeded from the library where the library has evidence.
        // Unset reads as "very strong" - which is what every measure was assumed to be
        // before the field existed, so nothing recorded earlier changes.
        { key: "strength", label: "Strength", type: "scale", scaleLabels: ["weak", "moderate", "strong", "very strong"], polarity: "positive",
          help: "How much of the ceiling this measure reaches when fully in force. MFA against phishing is very strong (Google: blocks 66% of targeted attacks), awareness training on its own is weak. The library seeds this from published evidence; unset counts as very strong." },
        // A measure on an attack step is in use by that fact, so the switch is refused in
        // that direction rather than letting the study say two things at once.
        { key: "scope", label: "In use", type: "enum", options: ["not in use", "in use"], toggle: true,
          lockedWhile: ["covers"],
          help: "Whether this measure is actually in place here. A control recorded from a library but not adopted fulfils no requirement and covers no step." },
        { key: "covers", label: "Covers steps", type: "multiref", refType: "kill_chain_step", relation: "covers" },
        { key: "protects", label: "Protects assets", type: "multiref", refType: "supporting_asset", relation: "protects" },
        { key: "fulfills", label: "Fulfills requirements", type: "multiref", refType: "requirement", relation: "fulfills" },
        // Read by the quantification: measures that name the same cause are drawn together
        // in the traversal - the attacker who finds the shared weakness passes all of them.
        // What it costs. Read by the quantification's worth ranking: loss avoided per
        // euro is what a budget meeting asks, and it needs a denominator.
        { key: "cost_once", label: "Cost, one-off", type: "number", help: "Purchase, project and roll-out cost, spread over the write-off period set in the calibration." },
        { key: "cost_yearly", label: "Cost, yearly", type: "number", help: "Licences, operation, staff time per year." },
        // The ATT&CK mitigations this measure is: "M1032" for MFA, "M1030" for segmentation.
        // The completeness checks hold them against the techniques of the steps it covers.
        { key: "mitigations", label: "ATT&CK mitigations", type: "text",
          help: "The ATT&CK mitigation ids this measure implements, e.g. M1032 (Multi-factor Authentication), M1030 (Network Segmentation). The library seeds them. A check compares them with the techniques of the steps the measure covers and says where ATT&CK knows no effect." },
        { key: "fails_with", label: "Fails with", type: "text",
          help: "Name what this measure depends on that other measures depend on too - the identity provider, the SIEM, one administrator, a network segment. Measures naming the same thing fail together in the quantification: two gates on one cause are worth one gate, not two." },
      ],
    },
    {
      key: "risk_treatment", label: "Risk Treatment", labelPlural: "Risk Treatments", group: "ws5",
      fields: [
        { key: "name", label: "Name", type: "text", required: true },
        { key: "strategic_scenario", label: "Treats risk", type: "ref", refType: "strategic_scenario", relation: "treats", required: true },
        { key: "decision", label: "Decision", type: "enum", options: TREATMENT },
        { key: "owner", label: "Owner", type: "text" },
        { key: "deadline", label: "Deadline / target date", type: "text" },
        { key: "status", label: "Status", type: "enum", options: TREAT_STATUS },
        // Carried out of scope with the scenario it belongs to (domain/scope.ts), so it
        // needs a place to record that state of its own.
        { key: "scope", label: "In scope", type: "enum", options: ["out of scope", "in scope"], toggle: true,
          help: "Whether this record is part of the perimeter under analysis. Out of scope keeps the record and its judgement, and takes it out of every count, chart and figure." },
        SCOPE_REASON,
        { key: "justification", label: "Justification", type: "textarea", help: "Measures aren't re-listed here: they already mitigate this risk via the kill chain (measure covers step). The residual is derived from that coverage." },
      ],
    },
    {
      key: "requirement", label: "Requirement", labelPlural: "Requirements", group: "compliance",
      fields: [
        { key: "name", label: "Title", type: "text", required: true },
        { key: "ref_id", label: "Reference ID", type: "text" },
        { key: "framework", label: "Framework", type: "text" },
        { key: "category", label: "Category", type: "text" },
        // A framework is a catalogue, not a to-do list: most of it does not apply to a
        // given scope. The first option is the state a record starts in, so a seeded
        // catalogue arrives out of scope and is switched in one press at a time.
        { key: "scope", label: "In scope", type: "enum", options: ["out of scope", "in scope"], toggle: true,
          help: "Which of a framework's requirements this study answers for. Switched here rather than in the edit form, and the first thing the table filters by." },
        SCOPE_REASON,
        { key: "description", label: "Description", type: "textarea" },
      ],
    },
  ],
};
