// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// What this product calls things, per language.
//
// Aurelian Lite authors its taxonomy in English; this table gives the German READING of
// what is shown. Nothing here changes the taxonomy: `taxonomy.ts` is untouched, every
// stored value stays exactly as it was, and a study written in one language reads
// identically in the other. See docs/i18n.md for the key scheme.
//
// A sibling product built on this engine fills this differently. Grundschutz++ stores the
// published German BSI vocabulary, so ITS German table is empty for the same reason and
// its English one carries the readings.
//
// TWO THINGS ARE DELIBERATELY ABSENT, and both are the same rule — a name that something
// else looks up is data, not text:
//
//   · the 14 ATT&CK tactics, which are the stored `tactic` value AND MITRE's published
//     names. Translating them would break the match and invent a name MITRE never gave.
//   · the sector names, which live in `calibration.ts`, index `SECTOR_NOTES` and are
//     compared as strings by `frequency.ts`.
//
// The four treatment decisions ARE read here, and that is not a contradiction: the reading
// is translated, the stored value is not. `treatment.ts` still compares against
// "Reduce" | "Accept" | "Share" | "Avoid", and an export still carries those.
import type { Overlay } from "../../domain/i18n";

/** Rungs that several fields happen to share. Written once, then named per field below:
 *  the lookup is by field key, so a scale is not shared just by looking alike. */
const LOW_TO_CRITICAL = ["gering", "mittel", "hoch", "kritisch"];
const SEVERITY = ["vernachlässigbar", "spürbar", "schwer", "existenziell"];

export const WORDS: Record<string, Overlay> = {
  // Named, not filled. A language is on offer only if a table names it, and English needs
  // no entries here — a key nothing answers already shows what the taxonomy says, which is
  // English. Leaving this out would not save a line; it would take English off the list.
  en: {},

  de: {
    // The product's own tagline, shown under its name in the sidebar.
    "product.tagline": "Strukturierte Cyber-Risikoanalyse",

    // ── the workshops ──
    "group.ws1.label": "Assets & Scope",
    "group.ws1.short": "Assets",
    "group.ws1.description": "Legen Sie fest, welche Prozesse und Daten Sie schützen wollen und welche Schäden drohen",
    "group.ws2.label": "Risk Sources",
    "group.ws2.short": "Risk Sources",
    "group.ws2.description": "Erfassen Sie die Angreifer und ihre Ziele",
    "group.ws3.label": "Strategic Scenarios",
    "group.ws3.short": "Strategic",
    "group.ws3.description": "Bewerten Sie die Risiken und prüfen Sie, über welche Partner ein Angriff Ihre Organisation erreichen könnte",
    "group.ws4.label": "Operational Scenarios",
    "group.ws4.short": "Operational",
    "group.ws4.description": "Beschreiben Sie für jedes Szenario die einzelnen Schritte der Kill Chain",
    "group.ws5.label": "Risk Treatment",
    "group.ws5.short": "Treatment",
    "group.ws5.description": "Legen Sie fest, wie Sie mit den Risiken umgehen und welche Maßnahmen sie senken",
    "group.quant.label": "Risk Quantification",
    "group.quant.short": "Quantification",
    "group.quant.description": "Die Monte-Carlo-Simulation schätzt den jährlichen Schaden auf Grundlage der erfassten Szenarien",
    "group.compliance.label": "Compliance",
    "group.compliance.short": "Compliance",
    "group.compliance.description": "Prüfen Sie, welche Anforderungen Ihre Maßnahmen erfüllen",

    // ── the twelve registers ──
    "type.business_asset.label": "Business Asset",
    "type.business_asset.plural": "Business Assets",
    "type.supporting_asset.label": "Supporting Asset",
    "type.supporting_asset.plural": "Supporting Assets",
    "type.feared_event.label": "Feared Event",
    "type.feared_event.plural": "Feared Events",
    "type.risk_origin.label": "Risk Source",
    "type.risk_origin.plural": "Risk Sources",
    "type.target_objective.label": "Target Objective",
    "type.target_objective.plural": "Target Objectives",
    "type.stakeholder.label": "Stakeholder",
    "type.stakeholder.plural": "Stakeholders",
    "type.strategic_scenario.label": "Strategic Scenario",
    "type.strategic_scenario.plural": "Strategic Scenarios",
    "type.operational_scenario.label": "Operational Scenario",
    "type.operational_scenario.plural": "Operational Scenarios",
    "type.kill_chain_step.label": "Kill Chain Step",
    "type.kill_chain_step.plural": "Kill Chain Steps",
    "type.security_measure.label": "Security Measure",
    "type.security_measure.plural": "Security Measures",
    "type.risk_treatment.label": "Risk Treatment",
    "type.risk_treatment.plural": "Risk Treatments",
    "type.requirement.label": "Requirement",
    "type.requirement.plural": "Requirements",

    // ── fields, under the name they carry in every type that has them ──
    "field.name.label": "Name",
    "field.description.label": "Beschreibung",
    "field.asset_type.label": "Art",
    "field.criticality.label": "Kritikalität",
    "field.supports.label": "Unterstützt",
    "field.supports.relation": "unterstützt",
    "field.business_asset.label": "Business Asset",
    "field.business_asset.relation": "betrifft",
    "field.impact.label": "Auswirkung",
    "field.security_need.label": "Schutzbedarf",
    "field.security_need.help": "Welche Schutzziele sind für diesen Eintrag wichtig? Die Prüfung vergleicht sie mit den Auswirkungen der zugehörigen Feared Events.",
    "field.security_need.options": ["Vertraulichkeit", "Integrität", "Verfügbarkeit", "Nachvollziehbarkeit"],
    "field.risk_origin.category.help": "Die Kategorie des Angreifers bestimmt die Basisrate. Bei einem Angriff über die Lieferkette erfassen Sie den Dienstleister separat als Stakeholder.",
    "field.severity.label": "Severity",
    "field.category.label": "Kategorie",
    "field.motivation.label": "Motivation (Notiz)",
    "field.capability.label": "Fähigkeiten",
    "field.resources.label": "Ressourcen",
    "field.activity.label": "Aktivität",
    "field.relevance.label": "Relevanz",
    "field.aims_at.label": "Zielt auf",
    "field.aims_at.relation": "zielt auf",
    "field.exposure.label": "Exposition",
    "field.reliability.label": "Verlässlichkeit",
    "field.dependency.label": "Abhängigkeit",
    "field.dependency.help": "Wie stark hängt der Betrieb von diesem Stakeholder ab?",
    "field.dependency.scale": LOW_TO_CRITICAL,
    "field.penetration.label": "Zugriffstiefe",
    "field.penetration.help": "Auf welche Systeme und Daten kann dieser Stakeholder zugreifen?",
    "field.penetration.scale": LOW_TO_CRITICAL,
    "field.cyber_maturity.label": "Cyber Maturity",
    "field.cyber_maturity.help": "Wie gut schützt der Stakeholder seine eigenen Systeme?",
    "field.cyber_maturity.scale": ["sehr gering", "gering", "gut", "sehr gut"],
    "field.trust.label": "Vertrauen",
    "field.trust.help": "Wie zuverlässig handelt dieser Stakeholder im Interesse Ihrer Organisation?",
    "field.trust.scale": ["sehr gering", "gering", "gut", "sehr gut"],
    "field.provides_access_to.label": "Ermöglicht Zugang zu",
    "field.provides_access_to.relation": "Zugang zu",
    "field.stakeholder.label": "Einstieg über",
    "field.stakeholder.relation": "Einstieg über",
    "field.feared_event.label": "Verursacht",
    "field.feared_event.relation": "verursacht",
    "field.likelihood.label": "Likelihood",
    "field.gravity.label": "Gravity",
    "field.difficulty.label": "Schwierigkeit",
    "field.operational_scenario.label": "Teil von Szenario",
    "field.operational_scenario.relation": "Teil von",
    "field.step_order.label": "Reihenfolge",
    "field.tactic.label": "Taktik",
    "field.technique.label": "Technik / TTP",
    "field.technique.help": "z. B. T1566 Phishing",
    "field.targets_asset.label": "Betroffenes Asset",
    "field.targets_asset.relation": "zielt auf",
    "field.leads_to.label": "Führt zu",
    "field.leads_to.relation": "führt zu",
    "field.leads_to.help": "Die Feared Events, die eintreten, sobald dieser Schritt gelingt. Füllen Sie das Feld aus, wenn ein Angriff mehr als einen Schaden anrichtet: Die Kette gabelt sich, oder ein Schaden kommt vor einem anderen. Bleibt es überall leer, endet die Kette im Feared Event ihres Strategic Scenario.",
    "field.predecessors.label": "Vorgänger",
    "field.predecessors.relation": "geht voraus",
    "field.predecessors.help": "Wählen Sie die Schritte aus, die zuvor stattfinden müssen. Auch Schritte aus anderen Szenarien sind möglich. Verknüpfungen, die einen Kreis bilden würden, sind ausgeblendet.",
    "field.join.label": "Erfordert",
    "field.join.help": "Bei mehreren Vorgängern: „alle“ = jede Voraussetzung (UND), „eine“ = ein Pfad genügt (ODER).",
    "field.measure_type.label": "Art der Maßnahme",
    "field.measure_type.help": "Preventive blockiert einen Angriff, Detective erkennt ihn und Corrective begrenzt den Schaden. Deterrent schreckt Angreifer ab. Avoidance beseitigt einen möglichen Zugangsweg.",
    "field.status.label": "Status",
    "field.priority.label": "Priorität",
    "field.implementation_level.label": "Umsetzung",
    "field.covers.label": "Deckt Schritte ab",
    "field.covers.relation": "deckt ab",
    "field.protects.label": "Geschützte Assets",
    "field.protects.relation": "schützt",
    "field.fulfills.label": "Erfüllt Anforderungen",
    "field.fulfills.relation": "erfüllt",
    "field.cost_once.label": "Kosten einmalig",
    "field.cost_once.help": "Anschaffung, Projekt und Einführung, verteilt über den in der Kalibrierung gesetzten Abschreibungszeitraum.",
    "field.cost_yearly.label": "Kosten jährlich",
    "field.cost_yearly.help": "Lizenzen, Betrieb, Personalzeit je Jahr.",
    "field.mitigations.label": "ATT&CK-Mitigations",
    "field.mitigations.help": "Geben Sie die passenden ATT&CK Mitigations an, etwa M1032 für Multi-Factor Authentication. Die Prüfung vergleicht sie mit den erfassten Techniken.",
    "field.fails_with.label": "Fällt aus mit",
    "field.fails_with.help": "Wovon hängt die Maßnahme ab? Nutzen mehrere Maßnahmen denselben Dienst, etwa einen Identity Provider, kann ein einziger Ausfall alle gleichzeitig betreffen.",
    "field.decision.label": "Entscheidung",
    "field.owner.label": "Verantwortlich",
    "field.deadline.label": "Frist / Zieldatum",
    "field.justification.label": "Begründung",
    "field.justification.help": "Begründen Sie die Entscheidung. Bereits erfasste Maßnahmen fließen über die Kill Chain in die Berechnung des verbleibenden Risikos ein.",
    "field.ref_id.label": "Referenz-ID",
    "field.framework.label": "Framework",

    // ── the same field key, worded differently by the type that owns it ──
    // Each of these reads differently in English too; the shared entry above is the common
    // case and these are the exceptions, so they name their type.
    "field.target_objective.name.label": "Ziel",
    "field.kill_chain_step.name.label": "Schritt",
    "field.requirement.name.label": "Titel",
    "field.target_objective.risk_origin.label": "Verfolgt von",
    "field.target_objective.risk_origin.relation": "verfolgt von",
    "field.strategic_scenario.risk_origin.label": "Risk Source",
    "field.strategic_scenario.risk_origin.relation": "ausgelöst von",
    "field.strategic_scenario.target_objective.label": "Target Objective",
    "field.strategic_scenario.target_objective.relation": "verfolgt",
    "field.strategic_scenario.target_objective.help": "Wählen Sie das Ziel des Angreifers. Ist noch keine Risk Source angegeben, übernimmt die Auswahl auch die zugehörige Quelle.",
    "field.operational_scenario.strategic_scenario.label": "Setzt um",
    "field.operational_scenario.strategic_scenario.relation": "setzt um",
    "field.risk_treatment.strategic_scenario.label": "Behandelt Risiko",
    "field.risk_treatment.strategic_scenario.relation": "behandelt",

    // ── in scope / in use ──
    // One field key, two meanings: for eleven types it is the perimeter, for a measure it
    // is whether the control is actually in place. The wording follows the meaning.
    "field.scope.label": "Scope",
    "field.scope.help": "Ausgeschlossene Einträge behalten ihre Bewertung, erscheinen aber nicht in Auswertungen und Diagrammen.",
    "field.scope.options": ["ausgeschlossen", "einbezogen"],
    "field.scope_reason.label": "Grund für den Ausschluss",
    "field.scope_reason.help": "Warum dieser Datensatz ausgeschlossen ist: auf einen späteren Zyklus verschoben, geprüft und verworfen oder hier nicht anwendbar. Nur gefragt, solange er ausgeschlossen ist.",
    "field.scope_reason.options": ["verschoben", "verworfen", "nicht anwendbar"],
    "field.security_measure.scope.label": "Genutzt",
    "field.security_measure.scope.help": "Ob diese Maßnahme hier tatsächlich umgesetzt ist. Eine aus einem Katalog übernommene, aber nicht eingeführte Maßnahme erfüllt keine Anforderung und deckt keinen Schritt ab.",
    "field.security_measure.scope.options": ["nicht genutzt", "genutzt"],
    "field.requirement.scope.help": "Wählen Sie in der Tabelle aus, welche Anforderungen Sie in dieser Studie prüfen wollen.",

    // ── scales ──
    "field.criticality.scale": LOW_TO_CRITICAL,
    "field.capability.scale": LOW_TO_CRITICAL,
    "field.resources.scale": LOW_TO_CRITICAL,
    "field.exposure.scale": LOW_TO_CRITICAL,
    "field.priority.scale": LOW_TO_CRITICAL,
    "field.severity.scale": SEVERITY,
    "field.gravity.scale": SEVERITY,
    "field.activity.scale": ["ruhend", "gelegentlich", "regelmäßig", "dauerhaft"],
    "field.relevance.scale": ["unwahrscheinlich", "möglich", "wahrscheinlich", "sehr wahrscheinlich"],
    "field.reliability.scale": ["sehr gering", "gering", "gut", "sehr gut"],
    "field.likelihood.scale": ["gering", "möglich", "wahrscheinlich", "nahezu sicher"],
    "field.difficulty.scale": ["trivial", "gering", "mittel", "hoch"],
    "field.implementation_level.scale": ["keine", "teilweise", "weitgehend", "vollständig"],
    "field.strength.label": "Stärke",
    "field.strength.scale": ["schwach", "mäßig", "stark", "sehr stark"],
    "field.strength.help": "Wie wirksam ist die Maßnahme bei vollständiger Umsetzung? Ohne Angabe verwendet das Modell die höchste Stufe.",

    // ── the readings of stored option values ──
    // The VALUE is untouched in every one of these. Only the reading changes.
    "field.business_asset.asset_type.options": ["Information", "Prozess", "Funktion"],
    "field.supporting_asset.asset_type.options": ["Software", "Hardware", "Netzwerk", "Personal", "Standort", "Prozess", "Datenträger", "Dienstleister"],
    "field.impact.options": ["Vertraulichkeit", "Integrität", "Verfügbarkeit", "Nachvollziehbarkeit"],
    "field.risk_origin.category.options": ["Staatlicher Akteur", "Cyberkriminelle", "Hacktivisten", "Terroristen", "Innentäter", "Wettbewerber", "Gelegenheitstäter"],
    "field.stakeholder.category.options": ["Kunde", "Lieferant", "Dienstleister", "Partner", "Behörde", "Wartung / IT-Support", "Tochtergesellschaft"],
    "field.join.options": ["alle", "eine"],
    "field.measure_type.options": ["Preventive", "Detective", "Corrective", "Deterrent", "Avoidance"],
    "field.security_measure.status.options": ["Umgesetzt", "Geplant", "Fehlt", "Empfohlen"],
    "field.risk_treatment.status.options": ["Vorgeschlagen", "In Umsetzung", "Umgesetzt", "Geprüft"],
    "field.decision.options": ["Reduce", "Accept", "Share", "Avoid"],
  },
};
