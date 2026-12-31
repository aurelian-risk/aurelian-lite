// SPDX-License-Identifier: MPL-2.0 · Copyright (c) Aurelian-Risk
// The sample study's own words, in German.
//
// A table rather than a second sample study: the structure — which record points at which,
// what the scales say, which steps make up a chain — lives once, in sample.ts, and only
// the prose is looked up here. Two studies would drift, and the one nobody reads would be
// the one that drifts.
//
// The key is the English text itself, which works because it is the value being replaced
// and because the 62 sample records have distinct names. It is applied ONLY to the free-
// text fields (name, description, motivation, justification, owner); a stored option value
// like "Information" or "Preventive" is data and reads through the word table instead.
//
// NOT HERE, deliberately: the 14 requirement titles. They are the wording of NIS2 and
// NIST CSF as those documents publish it — translating a legal text would be inventing
// one. They stay as published, in a German study as in an English one.

export const SAMPLE_DE: Record<string, string> = {
  // ── the study itself ──
  "Riverside General Hospital - Core Systems (sample)": "Klinikum Riverside – zentrale IT-Systeme (Beispiel)",
  "Riverside General Hospital Trust": "Klinikum Riverside gGmbH",
  "Patient data, emergency care and billing systems within the main hospital site.":
    "Die Studie untersucht, wie das Klinikum am Hauptstandort Patientendaten, die Notfallversorgung und die Abrechnung schützt.",

  // ── business assets ──
  "Patient records": "Patientenakten",
  "The complete electronic health records of every patient the hospital has treated - diagnoses, medications, lab and imaging results. Legally protected special-category data whose confidentiality and integrity are paramount; loss or leakage triggers mandatory breach notification.":
    "In der elektronischen Patientenakte stehen Diagnosen, Medikamente, Laborwerte und Bildbefunde. Das Klinikteam muss sich auf die Richtigkeit dieser Angaben verlassen können. Nur befugte Personen dürfen sie einsehen. Gehen Daten verloren oder gelangen sie an Dritte, kann eine Meldepflicht entstehen.",
  "Emergency care": "Notfallversorgung",
  "The hospital's round-the-clock core process of admitting, triaging and treating emergency patients. It depends on the clinical systems and network being available; any interruption is a direct threat to patient safety and life.":
    "Die Notaufnahme versorgt rund um die Uhr Menschen in akuter Gefahr. Für die Aufnahme, die Ersteinschätzung und die Behandlung braucht das Team Zugriff auf das Kliniknetz und die klinischen Systeme. Ein Ausfall kann Patienten unmittelbar gefährden.",
  "Billing": "Abrechnung",
  "Invoicing of treatments and services to statutory and private insurers and to patients, and reconciliation of the payments received. Underpins the hospital's cash flow and its regulatory reporting.":
    "Die Klinik rechnet Leistungen mit Krankenkassen, privaten Versicherern und Patienten ab. Sie gleicht Rechnungen mit Zahlungseingängen ab und nutzt die Daten für ihre Finanzplanung und Berichtspflichten.",
  "Clinical research data": "Klinische Forschungsdaten",
  "De-identified datasets from the hospital's ongoing clinical trials, shared with academic partners under strict data-use agreements. Valuable but not life-critical.":
    "Die Klinik stellt Hochschulen pseudonymisierte Daten aus laufenden Studien zur Verfügung. Nutzungsvereinbarungen regeln den Zugriff. Die Daten sind für die Forschung wertvoll, für die Akutversorgung aber entbehrlich.",
  "Staff scheduling": "Dienstplanung",
  "Rostering and shift planning for clinical and support personnel across the wards, theatres and the emergency department. Disruption is inconvenient rather than dangerous.":
    "Die Dienstpläne regeln die Besetzung der Stationen, der OP-Säle und der Notaufnahme. Ein Ausfall erschwert die Planung, gefährdet in diesem Beispiel aber keine Patienten.",

  // ── supporting assets ──
  "HIS database server": "KIS-Datenbankserver",
  "Hospital Information System - central patient database.": "Die zentrale Datenbank des Krankenhausinformationssystems (KIS) enthält die Patientenakten.",
  "Clinical network": "Kliniknetz",
  "Network segment connecting wards and medical devices.": "Das Netzwerk verbindet die Stationen und die medizinischen Geräte.",
  "Active Directory domain": "Active-Directory-Domäne",
  "Central identity and access management for staff accounts.": "Active Directory verwaltet die Benutzerkonten und Zugriffsrechte der Beschäftigten.",
  "Nursing staff": "Pflegepersonal",
  "Personnel operating emergency and ward care.": "Die Pflegekräfte versorgen Patienten auf den Stationen und in der Notaufnahme.",
  "Backup NAS": "Backup-NAS",
  "Nightly backups of the patient database.": "Das System sichert die Patientendatenbank jede Nacht.",
  "Research data warehouse": "Data Warehouse für die Forschung",
  "Analytics store for de-identified trial data.": "Forschende werten hier pseudonymisierte Studiendaten aus.",
  "Scheduling web app": "Webanwendung für die Dienstplanung",
  "Cloud rostering application for staff shifts.": "Über die Webanwendung planen die Teams ihre Schichten.",

  // ── feared events ──
  "Disclosure of patient data": "Offenlegung von Patientendaten",
  "Confidential health records are exposed to, or exfiltrated by, unauthorized parties. A reportable breach of special-category data carrying regulatory fines, mandatory patient notification and lasting reputational harm.":
    "Unbefugte lesen oder kopieren vertrauliche Gesundheitsdaten. Die Klinik muss prüfen, wen sie darüber informieren muss. Ihr drohen Bußgelder und ein langfristiger Vertrauensverlust.",
  "Outage of emergency care systems": "IT-Ausfall in der Notaufnahme",
  "The clinical systems supporting emergency care become unavailable, forcing ambulance diversion, cancellation of procedures and a fallback to paper records - an immediate risk to patient safety.":
    "Das Team kann nicht mehr auf die klinischen Systeme zugreifen und muss auf Papier dokumentieren. Die Klinik sagt Eingriffe ab und meldet die Notaufnahme bei der Leitstelle ab. Dadurch kann sich die Versorgung akut erkrankter Menschen verzögern.",
  "Manipulation of billing data": "Manipulation von Abrechnungsdaten",
  "Invoices or payment records are altered, causing financial loss, disputes with insurers and a compliance breach that may trigger an audit.":
    "Jemand verändert Rechnungen oder Zahlungsdaten. Die Klinik verliert Geld und muss strittige Forderungen mit den Kostenträgern klären. Der Vorfall kann eine Prüfung auslösen.",

  // ── risk sources ──
  "Ransomware group": "Ransomware-Gruppe",
  "Financially motivated organized cybercrime crew.": "Die Gruppe erpresst Unternehmen und Einrichtungen, um Lösegeld zu erhalten.",
  "Extortion via encryption and data theft": "Erpressung durch Verschlüsselung und Datendiebstahl",
  "Disgruntled insider": "Unzufriedener Mitarbeiter",
  "Employee with legitimate access and a grievance.": "Der Mitarbeiter ist mit seinem Arbeitgeber im Konflikt und hat beruflich Zugriff auf Patientendaten.",
  "Revenge / financial gain": "Rache oder finanzieller Gewinn",
  "Hacktivist collective": "Hacktivisten",
  "Ideologically motivated group seeking disruption and publicity.": "Die Gruppe will den Betrieb stören, um auf ein politisches Anliegen aufmerksam zu machen.",
  "Protest / reputational damage": "Protest / Reputationsschaden",

  // ── target objectives ──
  "Extort a ransom": "Lösegeld erpressen",
  "Encrypt clinical systems and demand payment.": "Die Gruppe will klinische Systeme verschlüsseln und für die Freigabe Geld verlangen.",
  "Sell patient data": "Patientendaten verkaufen",
  "Exfiltrate and monetize health records.": "Der Täter will Gesundheitsdaten entwenden und verkaufen.",
  "Disrupt hospital operations": "Klinikbetrieb stören",
  "Take services offline to draw public attention.": "Die Gruppe will öffentlich erreichbare Dienste lahmlegen, um Aufmerksamkeit zu gewinnen.",

  // ── stakeholders ──
  "External IT maintenance provider": "IT-Dienstleister für die Fernwartung",
  "Third party with remote maintenance access to core systems.": "Der Dienstleister kann die zentralen Systeme der Klinik aus der Ferne warten.",
  "Medical device supplier": "Medizingerätehersteller",
  "Vendor servicing networked medical devices.": "Der Hersteller wartet vernetzte Medizingeräte.",

  // ── strategic scenarios ──
  "Ransomware via maintenance access": "Ransomware über den Fernwartungszugang",
  "A financially-motivated ransomware crew compromises the external IT-maintenance provider and abuses its standing remote access to pivot from the maintenance host into the clinical network, ending in encryption of the core systems and an extortion demand.":
    "Eine Ransomware-Gruppe verschafft sich Zugriff auf den Wartungsrechner des IT-Dienstleisters. Über die bestehende Fernwartungsverbindung erreicht sie das Kliniknetz. Sie verschlüsselt zentrale Systeme und verlangt Lösegeld.",
  "Supply-chain compromise via device vendor": "Supply Chain Attack über den Gerätehersteller",
  "The attacker rides the remote-service connection of a networked-medical-device supplier to reach clinical systems and quietly exfiltrate patient data, exploiting trust in the third party rather than breaching the perimeter directly.":
    "Die Angreifer nutzen den Fernwartungszugang des Geräteherstellers, um in die klinischen Systeme zu gelangen. Über die vertraute Verbindung kopieren sie unbemerkt Patientendaten.",
  "Operational disruption by hacktivists": "Betriebsstörung durch Hacktivisten",
  "An ideologically-motivated collective overwhelms the hospital's public-facing services with a denial-of-service campaign to interrupt care and draw media attention to their cause.":
    "Hacktivisten überlasten die öffentlichen Dienste der Klinik mit einem Denial-of-Service-Angriff. Sie wollen die Versorgung stören und Medien auf ihr Anliegen aufmerksam machen.",
  "Insider data exfiltration": "Datendiebstahl durch einen Insider",
  "A privileged, disgruntled insider abuses legitimate database access to copy bulk patient records onto external media, for revenge or resale, leaving few of the network traces an outside attacker would.":
    "Ein Mitarbeiter nutzt seine erweiterten Zugriffsrechte, um zahlreiche Patientenakten auf externe Datenträger zu kopieren. Er handelt aus Rache oder will die Daten verkaufen. Im Netzwerk fällt dieser Zugriff kaum auf.",

  // ── operational scenarios and their steps ──
  "Ransomware encryption of clinical systems": "Ransomware legt klinische Systeme lahm",
  "The full end-to-end kill chain a ransomware operator would follow: an initial spear-phish of the maintenance provider, persistence on the maintenance host, theft of cached admin credentials, lateral movement into the clinical network, exfiltration of patient records for double extortion, and finally encryption of the Hospital Information System.":
    "Der Angriff beginnt mit Spear Phishing beim IT-Dienstleister. Die Gruppe sichert sich dauerhaften Zugriff auf den Wartungsrechner und stiehlt dort gespeicherte Zugangsdaten. Über das Kliniknetz erreicht sie die Patientendatenbank. Sie kopiert die Akten und verschlüsselt das KIS, um die Klinik doppelt zu erpressen.",
  "Phishing the maintenance provider": "Spear Phishing beim IT-Dienstleister",
  "Spear-phishing email delivers a loader.": "Eine gezielte Phishing-Mail enthält einen Loader, der weitere Schadsoftware nachlädt.",
  "Establish persistence via scheduled task": "Persistence über eine geplante Aufgabe",
  "Register a scheduled task to survive reboots.": "Eine geplante Aufgabe startet die Schadsoftware auch nach einem Neustart.",
  "Credential dumping on maintenance host": "Credential Dumping auf dem Wartungsrechner",
  "Harvest cached admin credentials.": "Die Angreifer lesen die zwischengespeicherten Zugangsdaten eines Administrators aus.",
  "Lateral movement into clinical network": "Lateral Movement ins Kliniknetz",
  "Pivot via remote services.": "Über die Fernwartung erreichen die Angreifer weitere Systeme im Kliniknetz.",
  "Exfiltrate patient records": "Exfiltration der Patientenakten",
  "Stage and copy records to an external server before encryption.": "Vor der Verschlüsselung sammeln die Angreifer Patientenakten und kopieren sie auf einen externen Server.",
  "Encrypt the HIS database": "KIS-Datenbank verschlüsseln",
  "Deploy ransomware on the core database.": "Die Ransomware verschlüsselt die zentrale Patientendatenbank.",
  "Insider exfiltration of patient records": "Ein Insider kopiert Patientenakten",
  "A shorter, quieter chain: a privileged insider logs in with legitimate elevated credentials, queries and stages bulk patient records, and copies them onto an encrypted USB drive - producing few of the malware or lateral-movement artefacts an external attacker would leave.":
    "Ein Mitarbeiter meldet sich mit seinem eigenen Konto an. Seine erweiterten Rechte erlauben ihm, viele Patientenakten auf einmal abzurufen. Er kopiert sie auf einen verschlüsselten USB-Stick. Dafür braucht er keine Schadsoftware.",
  "Abuse valid database credentials": "Gültige Datenbankzugänge missbrauchen",
  "Log in with legitimate elevated access.": "Der Mitarbeiter meldet sich mit einem Konto an, das erweiterte Zugriffsrechte hat.",
  "Collect patient records": "Patientenakten zusammentragen",
  "Query and stage bulk patient records.": "Der Mitarbeiter ruft zahlreiche Patientenakten ab und stellt sie für den Export zusammen.",
  "Copy records to removable media": "Akten auf Wechseldatenträger kopieren",
  "Exfiltrate onto an encrypted USB drive.": "Der Mitarbeiter kopiert die Akten auf einen verschlüsselten USB-Stick.",

  // ── security measures ──
  "Secure email gateway & phishing training": "E-Mail-Gateway und Phishing-Schulungen",
  "A secure email gateway filters malicious attachments and links, backed by regular phishing-awareness training so staff recognise and report the lures that would otherwise deliver the initial loader through the maintenance channel.":
    "Das E-Mail-Gateway filtert gefährliche Anhänge und Links. In regelmäßigen Schulungen üben die Beschäftigten, verdächtige Nachrichten zu erkennen und zu melden.",
  "MFA on remote maintenance access": "MFA für die Fernwartung",
  "Phishing-resistant multi-factor authentication enforced on all remote and third-party maintenance access, so stolen or phished credentials alone cannot open a session or be replayed after a credential dump.":
    "Für externe Zugriffe verlangt die Klinik eine phishingresistente Multi-Factor Authentication (MFA). Ein gestohlenes Passwort allein reicht damit nicht für die Anmeldung aus.",
  "Network segmentation (IT / clinical VLANs)": "Netzwerksegmentierung zwischen Verwaltung und Klinik",
  "The clinical VLANs are firewalled off from the corporate IT network so that an attacker who lands in IT cannot move laterally into the ward and medical-device networks unimpeded, containing the blast radius of an intrusion.":
    "Firewalls trennen die VLANs der Verwaltung von den klinischen Netzen. So können Angreifer aus dem Verwaltungsnetz nicht ungehindert auf Stationen und Medizingeräte zugreifen.",
  "Egress monitoring & DLP": "Egress Monitoring & DLP",
  "Egress monitoring and data-loss-prevention rules detect and block bulk transfers of health records to external destinations, whether staged over a web service before ransomware or copied to removable media by an insider.":
    "Die Klinik überwacht den ausgehenden Datenverkehr. Data Loss Prevention (DLP) erkennt und blockiert die Übertragung großer Mengen an Gesundheitsdaten, etwa über Webdienste oder USB-Sticks.",
  "EDR on clinical endpoints": "EDR auf klinischen Endgeräten",
  "Endpoint detection and response on clinical endpoints and servers flags the tell-tale behaviour of credential dumping, suspicious scheduled tasks and mass file encryption, giving the SOC a chance to contain the intrusion before impact.":
    "Endpoint Detection and Response (EDR) meldet verdächtige Vorgänge wie Credential Dumping oder die gleichzeitige Verschlüsselung vieler Dateien. Das Security Operations Center (SOC) kann betroffene Systeme daraufhin isolieren.",
  "Offline immutable backups": "Unveränderbare Offline-Backups",
  "Air-gapped, immutable backups of the patient database with regular restore drills, so that even if the Hospital Information System is encrypted the hospital can recover within hours rather than paying a ransom.":
    "Die Klinik bewahrt unveränderbare Sicherungskopien der Patientendatenbank getrennt vom Netz auf. Das Team übt regelmäßig, die Daten innerhalb weniger Stunden wiederherzustellen.",
  "Audited access with published monitoring notice": "Zugriffe protokollieren und Beschäftigte informieren",
  "Access to the patient database is logged per record and staff are told, in writing and at login, that access is audited and misuse is a disciplinary and criminal matter - a deterrent aimed at the insider who would otherwise assume the queries go unnoticed.":
    "Die Klinik protokolliert jeden Zugriff auf eine Patientenakte. Sie informiert die Beschäftigten schriftlich und bei der Anmeldung über die Kontrollen und die Folgen eines Missbrauchs. Das soll unbefugte Abfragen verhindern.",
  "Decommission the legacy maintenance gateway": "Alten Fernwartungszugang abschalten",
  "The permanently open vendor maintenance gateway is removed and replaced by access brokered on request, so the standing external entry point the ransomware chain relies on no longer exists to be attacked.":
    "Der IT-Dienstleister erhält nur noch auf Anfrage Zugang. Die dauerhaft offene Verbindung über das alte Gateway entfällt.",

  // ── treatments ──
  "Treat: Ransomware via maintenance access": "Risiko senken – Ransomware über die Fernwartung",
  "Reduce rather than accept: the kill chain can be broken cost-effectively at the maintenance-access and lateral-movement stages, and the residual is derived from that coverage. Still in progress, so the residual likelihood is not yet fully realised.":
    "Das Klinikum will den Angriff bereits beim Fernzugriff oder beim Wechsel ins Kliniknetz stoppen. Die Maßnahmen sind wirtschaftlich vertretbar, aber erst teilweise umgesetzt. Das Modell berechnet das verbleibende Risiko anhand der bereits wirksamen Maßnahmen.",
  "Treat: Insider data exfiltration": "Risiko senken – Datendiebstahl durch Insider",
  "Reduce: the exfiltration stages of the kill chain are well covered, and the residual is derived from that coverage.":
    "Die Klinik überwacht den Datenabfluss und beschränkt die Übertragung auf externe Datenträger. Aus der Wirksamkeit dieser Maßnahmen ergibt sich das verbleibende Risiko.",
  "CISO": "CISO",
  "Data Protection Officer": "Datenschutzbeauftragte",

  // ── what the sample calls its requirement groups ──
  // Free text on the record, not an option value - the categories a study invents for its
  // own register. The requirement TITLES stay as NIS2 and NIST CSF publish them.
  "Governance": "Governance",
  "Operations": "Betrieb",
  "Resilience": "Resilienz",
  "Access": "Zugriff",
  "Protect": "Protect",
  "Detect": "Detect",
  "Control family": "Control Family",
  "Supply chain": "Lieferkette",
  "People": "Personal",
  "Protection": "Schutz",
  "Access & assets": "Zugriffsrechte und Assets",

  // ── what the change log records ──
  "Raised to critical after the DPIA - leakage triggers mandatory breach notification.":
    "Die Datenschutz-Folgenabschätzung hat zur Einstufung „kritisch“ geführt. Ein Datenabfluss kann meldepflichtig sein.",
  "Threat-intel: active ransomware campaigns targeting hospitals this quarter.":
    "In diesem Quartal richten sich mehrere Ransomware-Kampagnen gegen Krankenhäuser.",
  "Gravity raised - encryption of the HIS halts emergency care.":
    "Das Team hat das Schadensausmaß höher bewertet, weil die Notaufnahme bei einem Ausfall des KIS nicht regulär arbeiten kann.",
  "MFA rollout kicked off; treatment now in progress.":
    "Die Klinik hat mit der Einführung von MFA begonnen.",
  "Modelled the end-to-end kill chain from the maintenance-access vector.":
    "Das Team hat den Angriff vom Fernwartungszugang bis zur Verschlüsselung des KIS modelliert.",
};
