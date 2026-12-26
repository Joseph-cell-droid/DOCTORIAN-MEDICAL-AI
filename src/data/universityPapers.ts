export interface AcademicTable {
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface PaperSection {
  id: string;
  number: string;
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  codeOrFormula?: string;
  table?: AcademicTable;
}

export type PaperCategory =
  | 'Architecture'
  | 'EHR & Data'
  | 'Security'
  | 'Search & AI'
  | 'IoT & Clinical'
  | 'Governance'
  | 'Operations';

export type PaperStatus =
  | 'Production Reference'
  | 'Operational SOP'
  | 'Security Baseline'
  | 'Verification Record';

export interface UniversityPaper {
  id: string;
  paperCode: string;
  volumeIssue: string;
  category: PaperCategory;
  status: PaperStatus;
  audience: string[];
  owner: string;
  reviewCycle: string;
  lastReviewed: string;
  title: string;
  subtitle: string;
  authors: string[];
  affiliation: string;
  publicationDate: string;
  version: string;
  readMinutes: number;
  abstract: string;
  keyTakeaways: string[];
  operationalChecklist: string[];
  keywords: string[];
  sections: PaperSection[];
  references: string[];
  citationApa: string;
  citationIeee: string;
}

export const UNIVERSITY_PAPERS: UniversityPaper[] = [
  {
    id: 'master-architecture',
    paperCode: 'DOC-WP-2026-01',
    volumeIssue: 'Vol. 3, Issue 5 · Technical Monograph',
    category: 'Architecture',
    status: 'Production Reference',
    audience: ['Clinical Directors', 'Systems Architects', 'Software Engineers', 'Academic Reviewers'],
    owner: 'Platform Architecture Group',
    reviewCycle: 'Quarterly',
    lastReviewed: 'December 2026',
    title:
      'Doctorian Medical AI: System Architecture of a Multi-Engine, Offline-Resilient Clinical Intelligence Platform for East Africa',
    subtitle:
      'Complete architectural specification covering the web runtime, dual backend API tiers, neural orchestration, Care Messenger contact sync, offline privacy controls, and multi-platform packaging.',
    authors: ['Akora Joseph (Lead Systems Architect)', 'Doctorian Clinical Systems Engineering Group'],
    affiliation: 'EBRO Company Ltd / Doctorian Applied Health Informatics Lab, Uganda',
    publicationDate: 'December 2026',
    version: 'Platform Release v3.5.0',
    readMinutes: 14,
    abstract:
      'Healthcare delivery across Uganda and sub-Saharan Africa operates under specialist shortages, intermittent broadband connectivity, fragmented hospital records, and linguistic diversity across dozens of regional languages. This monograph documents Doctorian Medical AI v3.5.0—a full-stack clinical decision-support, Electronic Health Records (EHR), real-time biomedical telemetry, team messaging with per-account device contact sync, federated research search, and e-pharmacy platform built on React 19, TypeScript, Vite 6, Express, Fastify v5, SQLite, PostgreSQL (Drizzle ORM), Redis 7, and WebSocket NeuralBus networking. Grounded in World Health Organization (WHO) standards and the Uganda Clinical Guidelines (UCG), the platform pairs server-routed AI reasoning with deterministic offline fallbacks, public-only Service Worker v13 caching, per-account encrypted IndexedDB persistence, and packaging targets for Web/PWA, Android (Capacitor), and Desktop (Electron & Tauri).',
    keyTakeaways: [
      'Dual-server backend separates the Express operational gateway (13,768 lines, 166 routes) from the horizontally scalable Fastify v5 EHR microservice (/api/v1/*).',
      'Service Worker v13 restricts shared Cache API storage strictly to non-sensitive reference endpoints and purges API caches on sign-out.',
      'Care Messenger persists synced device contacts strictly per owner_user_id in SQLite, supporting Web Contact Picker, Capacitor native sync, vCard (.vcf), CSV, and Google Contacts.',
      'All diagnostic responses enforce an eight-part clinical safety structure with differential framing, emergency red flags, and licensed clinician sign-off notices.'
    ],
    operationalChecklist: [
      'Confirm server-side secrets (GEMINI_API_KEY, HF_TOKEN, EHR_ENCRYPTION_KEY, SMTP/SMS keys) are populated only in server environment variables and absent from client bundles.',
      'Verify Service Worker v13 is active and confirm private endpoints (/api/records, /api/comm/*) never appear in shared Cache API storage.',
      'Test offline fallback behavior by disabling network connectivity and opening saved guidelines, local dictionaries, and the encrypted IndexedDB vault.',
      'Confirm both /api/health and the Fastify EHR health endpoint respond with HTTP 200 before routing clinic traffic.'
    ],
    keywords: [
      'Clinical Decision Support Systems',
      'Offline-First Architecture',
      'Uganda Clinical Guidelines',
      'Multi-Model AI Orchestration',
      'Hybrid EHR',
      'Care Messenger',
      'Progressive Web Applications'
    ],
    sections: [
      {
        id: 'sec-1-intro',
        number: '1.0',
        heading: 'Introduction and Problem Statement',
        paragraphs: [
          'Rural and peri-urban health centers across Uganda frequently operate under high patient-to-clinician ratios, unstable power, and intermittent cellular links. Cloud-only hospital software fails immediately when upstream connectivity drops, delaying triage workflows, medication reference checks, and record retrieval.',
          'Doctorian Medical AI addresses this gap through a layered resilience model: core workflows—including triage guidance, longitudinal EHR access, offline medication references, multilingual dictionaries, and saved research—operate reliably during connectivity loss and synchronize non-destructively once signal returns.'
        ],
        bullets: [
          'Clinical Continuity: Structured support aligned with WHO guidance and Uganda Clinical Guidelines (UCG).',
          'Linguistic Inclusivity: Multilingual communication and offline dictionaries spanning global and Ugandan regional languages (Luganda, Swahili, Runyankole, Acholi, Lugbara).',
          'Multi-Platform Reach: Shared TypeScript/React codebase packaged for Web/PWA, Android (Capacitor 8), and Desktop (Electron 45 & Tauri 2).',
          'Safety-First Governance: Explicit decision-support disclaimers, differential diagnosis framing, emergency red-flag surfacing, and licensed clinician verification requirements.'
        ]
      },
      {
        id: 'sec-1-topology',
        number: '2.0',
        heading: 'Full-Stack Platform Topology & Verified Codebase Inventory',
        paragraphs: [
          'The platform uses a hybrid dual-server backend. An Express operational gateway (server.ts, 13,768 lines across 166 registered HTTP route handlers) serves Vite middleware in development, production SPA assets, AI orchestration, WebSocket NeuralBus real-time messaging, per-account contact syncing, federated search, and dictionary services. Alongside it, a versioned Fastify v5 enterprise microservice (server/fastifyApp.ts and standalone server/ehrServer.ts) exposes /api/v1/* EHR endpoints intended for horizontal container scaling.',
          'On the client tier, 181 modular React 19 components (*.tsx under src/components/) operate with TypeScript, Tailwind CSS v4, and code-split lazy loading to keep initial parse cost manageable on mid-range mobile devices.'
        ],
        table: {
          caption: 'Table 1. Verified Repository & Platform Engineering Inventory (v3.5.0)',
          headers: ['Architectural Layer', 'Primary Technologies', 'Verified Footprint', 'Primary Responsibility'],
          rows: [
            ['Client SPA & PWA', 'React 19, TypeScript, Vite 6, Tailwind v4, Motion', '181 components in src/components/', 'Clinical dashboards, EHR, AI chat, Care Messenger, Search, IoT, Admin'],
            ['Client Service Layer', 'Fetch API, IndexedDB, Web Crypto, WebAuthn', 'src/api.ts (8,029 lines)', 'Typed REST/SSE clients, encrypted vault & contact sync API'],
            ['Operational Gateway', 'Express, tsx, ws (NeuralBus), Multer', 'server.ts (13,768 lines, 166 routes)', 'Strict auth, AI proxy, Search, Reader, Dictionaries, Contacts, Telephony'],
            ['Enterprise EHR API', 'Fastify v5, Helmet, Rate-Limit, CORS', 'server/fastifyApp.ts + server/ehr/*', 'Versioned /api/v1/* EHR, RBAC, Break-Glass, Sync'],
            ['Relational Storage', 'PostgreSQL + PgBouncer, Drizzle ORM, SQLite', '7 entries in migrations/postgres/ + SQLite', 'Normalized EHR, immutable audits, local operational state & contact sync'],
            ['Cloud & Offline Privacy', 'Firebase Auth/Firestore, Redis 7, SW v13', 'firestore.rules (339 lines) + public/sw.js', 'Owner-only sync, public-only API caching & logout purge'],
            ['Native Packaging', 'Capacitor 8, Electron 45, Tauri 2', 'android/, electron/, src-tauri/', 'Mobile and desktop hospital workstation builds']
          ]
        }
      },
      {
        id: 'sec-1-ai-engines',
        number: '3.0',
        heading: 'Multi-Core AI Intelligence Orchestration',
        paragraphs: [
          'Rather than coupling clinical workflows to a single upstream provider, Doctorian routes reasoning requests server-side through specialized clinical engines so API credentials never ship to the browser. Fallback cascades keep guidance available during rate limits or regional connectivity outages.'
        ],
        table: {
          caption: 'Table 2. Doctorian Specialized AI Reasoning Cores & Fallback Hierarchy',
          headers: ['Engine Identifier', 'Primary Clinical Domain', 'Execution Path', 'Key Safety Characteristics'],
          rows: [
            ['Doctorian Haxzyon', 'Flagship multimodal clinical reasoning & 56+ languages', 'Server-side Gemini / HF Router', 'Structured differentials, red flags & multilingual clarity'],
            ['Doctorian Carbonex', 'Pharmacology, dosing & drug–drug interactions', 'Server-side grounded inference', 'Pediatric/renal alerts & licensed prescriber disclaimers'],
            ['Hectopus', 'Parallel bio-telemetry & multi-system diagnostics', 'Telemetry fusion + WebSocket stream', 'Abnormal vital correlation (ECG, SpO2, HR, temperature)'],
            ['Ominex', 'Autonomous offline & rapid triage intelligence', 'Local Ollama / deterministic matrix', 'Zero-internet fallback for rural clinic continuity'],
            ['Nitragon', 'Emergency resuscitation & trauma protocol core', 'Low-latency structured decision path', 'ABCDE checklists, sepsis bundles & referral triggers']
          ]
        }
      },
      {
        id: 'sec-1-comm-sw',
        number: '4.0',
        heading: 'Care Messenger Contact Sync & Service Worker v13 Privacy',
        paragraphs: [
          'Doctorian Care Messenger pairs real-time team messaging with persistent per-account device contact syncing backed by the user_synced_contacts SQLite table (indexed on owner_user_id and updated_at DESC). Authenticated non-guest users automatically load and re-match their saved directory on sign-in or account switch via GET /api/comm/contacts, POST /api/comm/contacts/sync, DELETE /api/comm/contacts, and DELETE /api/comm/contacts/:contactId.',
          'For shared-device safety, public/sw.js (Service Worker v13) enforces a strict allowlist (PUBLIC_CACHEABLE_API_PREFIXES: /api/guidelines, /api/billing/plans, /api/hospitals, /api/offline-assets, /api/ai/status). Responses carrying Cache-Control: private or no-store are never cached, and logout triggers a full purge of API cache buckets. Private patient data resides exclusively in per-user encrypted IndexedDB storage.'
        ]
      },
      {
        id: 'sec-1-safety',
        number: '5.0',
        heading: 'Structured Clinical Output & Safety Pipeline',
        paragraphs: [
          'Every diagnostic or triage response follows an eight-part clinical safety schema designed to counter anchoring bias by surfacing competing diagnoses, bedside investigations, and urgent referral criteria.'
        ],
        bullets: [
          '1. Summary of Presented Symptoms — distilled chief complaint, onset, and duration.',
          '2. Most Likely Diagnosis — primary working impression framed with appropriate uncertainty.',
          '3. Differential Diagnoses — 2–4 competing etiologies to reduce premature closure.',
          '4. Recommended Investigations — targeted bedside or lab tests (RDT, CBC, urinalysis, imaging).',
          '5. Supportive Care — hydration, thermoregulation, and safe non-pharmacological care.',
          '6. Guideline-Aligned Medication Guidance — conditional references explicitly noting clinician sign-off.',
          '7. Emergency Red Flags — immediate transfer triggers (hypoxia, altered consciousness, shock).',
          '8. Medical Disclaimer — clear notice confirming assistive, non-diagnostic status.'
        ]
      }
    ],
    references: [
      'World Health Organization (WHO). (2023). WHO Guidelines for Digital Health Interventions and Clinical Decision Support Systems. Geneva: WHO Press.',
      'Uganda Ministry of Health. (2023). Uganda Clinical Guidelines (UCG): National Guidelines for Management of Common Conditions. Kampala: Government of Uganda.',
      'Akora, J. (2026). Doctorian Medical AI v3.5.0 Source Repository & System Documentation. EBRO Company Ltd.',
      'HL7 International. (2024). Fast Healthcare Interoperability Resources (FHIR) Release 4 Specification.',
      'Fielding, R. T., & Reschke, J. (2022). HTTP Semantics (RFC 9110). IETF.'
    ],
    citationApa:
      'Akora, J., & Doctorian Clinical Systems Engineering Group. (2026). Doctorian Medical AI: System architecture of a multi-engine, offline-resilient clinical intelligence platform for East Africa (Technical Monograph No. DOC-WP-2026-01, v3.5.0). EBRO Company Ltd.',
    citationIeee:
      '[1] J. Akora et al., "Doctorian Medical AI: System Architecture of a Multi-Engine, Offline-Resilient Clinical Intelligence Platform for East Africa," EBRO Company Ltd, Tech. Rep. DOC-WP-2026-01, Dec. 2026.'
  },
  {
    id: 'enterprise-ehr',
    paperCode: 'DOC-EHR-2026-02',
    volumeIssue: 'Vol. 3, Issue 5 · Systems Engineering Paper',
    category: 'EHR & Data',
    status: 'Production Reference',
    audience: ['Database Engineers', 'Health Information Officers', 'Hospital IT Admins'],
    owner: 'Data Engineering & Clinical Informatics Team',
    reviewCycle: 'Quarterly',
    lastReviewed: 'December 2026',
    title:
      'Normalized Enterprise EHR Architecture, Multi-Hospital Row-Level Isolation, and Encrypted Offline Synchronization',
    subtitle:
      'Design of the DRI-UG portable patient identifier, seven-role RBAC model, immutable SHA-256 audit chain, PostgreSQL partitioning, and AES-256-GCM browser vault.',
    authors: ['Doctorian Data Engineering & Clinical Informatics Team'],
    affiliation: 'EBRO Company Ltd / Enterprise EHR Division, Uganda',
    publicationDate: 'December 2026',
    version: 'Schema Revision 006',
    readMinutes: 13,
    abstract:
      'Electronic Health Record (EHR) deployments across multi-facility networks must maintain strict patient isolation between hospitals, guarantee tamper-evident legal auditability, and sustain clinical data entry during prolonged connectivity outages. This paper documents Doctorian’s additive EHR architecture (docs/ENTERPRISE_EHR_ARCHITECTURE.md and migrations/postgres/001–006), pairing a normalized PostgreSQL schema with Row-Level Security (RLS), PgBouncer transaction pooling, monthly RANGE-partitioned vitals/audit tables, a SHA-256 hash-chained immutable ledger, and a Web Crypto AES-256-GCM offline IndexedDB vault with idempotency keys and optimistic-version conflict resolution.',
    keyTakeaways: [
      'Every patient receives a portable DRI-UG-XXXXXXX identifier while sensitive NINs are protected via AES-256-GCM encryption and HMAC blind indexes.',
      'Six additive PostgreSQL migrations (plus rollback scripts) preserve historical data while introducing multi-hospital RLS, 3NF clinical tables, and scale indexes.',
      'audit_logs_immutable enforces append-only integrity via database triggers preventing UPDATE and DELETE mutations.',
      'Offline edits carry device UUIDs, idempotencyKey values, and baseVersion numbers so conflicting updates surface for human review instead of silently overwriting records.'
    ],
    operationalChecklist: [
      'Run npm run migrate on staging before production rollouts and verify schema_migrations lists scripts 001 through 006.',
      'Confirm rollback scripts exist in migrations/postgres/rollback/ and validate backup restore procedures prior to major schema changes.',
      'Verify withPgRlsContext() binds tenant and role parameters on every EHR API transaction path.',
      'Review unresolved entries in sync_conflicts weekly and assign clinical leads to adjudicate merged_as_addendum vs. kept_server outcomes.'
    ],
    keywords: [
      'Electronic Health Records',
      'Row-Level Security (RLS)',
      'PostgreSQL Partitioning',
      'Offline-First Synchronization',
      'Optimistic Concurrency Control',
      'Immutable Audit Ledger',
      'Uganda DPPA 2019'
    ],
    sections: [
      {
        id: 'sec-2-identity',
        number: '1.0',
        heading: 'Portable Patient Identity & Non-Destructive Backfill',
        paragraphs: [
          'Every patient registered on Doctorian receives a permanent, human-readable portable identifier generated by the PostgreSQL sequence dri_ug_seq and helper function generate_doctorian_patient_id(), formatted as DRI-UG-XXXXXXX (for example, DRI-UG-0000247). Raw Uganda National Identification Numbers (NINs) are encrypted with AES-256-GCM and paired with HMAC blind indexes for duplicate detection without plaintext exposure.',
          'Schema upgrades follow an additive, non-destructive migration discipline so existing patient histories, prescriptions, vitals, and lab results are preserved and backfilled cleanly.'
        ]
      },
      {
        id: 'sec-2-migrations',
        number: '2.0',
        heading: 'Version-Controlled Database Migration Architecture',
        paragraphs: [
          'PostgreSQL schema evolution is governed by six sequential additive migration scripts (with paired rollback scripts under migrations/postgres/rollback/), executed via scripts/run-migrations.ts with SQLite parity mirroring for single-node environments.'
        ],
        table: {
          caption: 'Table 1. Enterprise EHR Migration Sequence (migrations/postgres/)',
          headers: ['Migration Script', 'Primary Objects Created', 'Key Engineering Purpose'],
          rows: [
            ['001_migration_tracking_and_extensions.sql', 'schema_migrations, pgcrypto, pg_trgm', 'Reproducible versioning, crypto & trigram fuzzy search'],
            ['002_core_identities_users_hospitals.sql', 'hospitals, hospital_memberships, dri_ug_seq, ehr_patients, patient_identity_duplicates', 'Multi-hospital tenancy & portable DRI-UG identity'],
            ['003_patient_access_grants_and_rls.sql', 'patient_access_grants, app_patient_access_allowed()', 'Consent-scoped PostgreSQL Row-Level Security policies'],
            ['004_normalized_clinical_tables.sql', 'encounters, consultations, diagnoses, allergies, ehr_prescriptions, lab_orders, ehr_lab_results, medical_documents', '3NF normalized clinical records protected by RLS'],
            ['005_partitioned_observations_audit_and_sync.sql', 'ehr_vital_signs, audit_logs_immutable, device_registrations, offline_sync_queue, sync_conflicts', 'Monthly RANGE partitions & append-only audit triggers'],
            ['006_scale_indexes_and_performance.sql', 'Composite B-tree & gin_trgm_ops indexes', 'Low-latency indexed search across large directories']
          ]
        }
      },
      {
        id: 'sec-2-rbac',
        number: '3.0',
        heading: 'Seven-Role Access Control & Emergency Break-Glass',
        paragraphs: [
          'The EHR enforces least-privilege access across seven explicit roles—patient, doctor, nurse, laboratory, pharmacist, hospital_admin, and system_admin—with legacy admin alias support. Every database transaction executed via withPgRlsContext() binds session-scoped parameters evaluated by PostgreSQL RLS policies.',
          'During emergencies where prior patient consent is impossible, authorized clinicians may invoke an audited Break-Glass override. Every override appends an immutable entry to audit_logs_immutable and notifies designated oversight officers.'
        ],
        codeOrFormula:
          'Hash Chain Invariant:\nH(i) = SHA-256( H(i-1) || timestamp(i) || actor_id(i) || action(i) || resource_id(i) || payload_digest(i) )\nTrigger Guard: BEFORE UPDATE OR DELETE ON audit_logs_immutable -> RAISE EXCEPTION'
      },
      {
        id: 'sec-2-sync',
        number: '4.0',
        heading: 'Offline Encrypted Vault & Conflict Resolution Algorithm',
        paragraphs: [
          'Client devices maintain an encrypted IndexedDB vault (src/utils/ehrOfflineVault.ts) using Web Crypto 256-bit AES-GCM. Offline mutations attach a persistent device UUID, a unique idempotencyKey (preventing duplicate writes during unstable retries), and the baseVersion observed when the record was opened.',
          'When reconnecting to Fastify /api/v1/* endpoints, syncService.ts compares baseVersion against the authoritative server version. Divergent edits enter sync_conflicts for explicit clinician review: merged_as_addendum, kept_server, or accepted_client.'
        ]
      }
    ],
    references: [
      'PostgreSQL Global Development Group. (2025). PostgreSQL Documentation: Row Security Policies & Table Partitioning.',
      'Government of Uganda. (2019). Data Protection and Privacy Act, 2019 (Act No. 9 of 2019). Kampala: Uganda Gazette.',
      'NIST. (2023). Recommendation for Block Cipher Modes of Operation: Galois/Counter Mode (GCM) and GMAC (SP 800-38D).',
      'Shapiro, M., Preguiça, N., Baquero, C., & Zawirski, M. (2011). Conflict-Free Replicated Data Types (CRDTs). SSS 2011.'
    ],
    citationApa:
      'Doctorian Data Engineering & Clinical Informatics Team. (2026). Normalized enterprise EHR architecture, multi-hospital row-level isolation, and encrypted offline synchronization (Paper No. DOC-EHR-2026-02, Schema Rev. 006). EBRO Company Ltd.',
    citationIeee:
      '[2] Doctorian Data Engineering Team, "Normalized Enterprise EHR Architecture, Multi-Hospital Row-Level Isolation, and Encrypted Offline Synchronization," EBRO Company Ltd, Paper DOC-EHR-2026-02, Dec. 2026.'
  },
  {
    id: 'security-specification',
    paperCode: 'DOC-SEC-2026-03',
    volumeIssue: 'Vol. 3, Issue 5 · Security Formal Specification',
    category: 'Security',
    status: 'Security Baseline',
    audience: ['Security Engineers', 'System Administrators', 'Compliance Officers'],
    owner: 'Security & Privacy Engineering Group',
    reviewCycle: 'Every Release',
    lastReviewed: 'December 2026',
    title:
      'Zero-Trust Security Specification: Owner-Only Firestore Isolation, Authentication Hardening, and SSRF-Safe Web Access',
    subtitle:
      'Accurate rules architecture including shareGrants, quota-optimized validation without parent exists() reads, strict password/PIN policies, and outbound proxy controls.',
    authors: ['Doctorian Security & Privacy Engineering Group'],
    affiliation: 'EBRO Company Ltd / Platform Security Assurance Unit',
    publicationDate: 'December 2026',
    version: 'Security Spec v2.5',
    readMinutes: 12,
    abstract:
      'Clinical software handles sensitive personal health records that demand layered, verifiable protection. This specification records Doctorian’s active defense-in-depth controls across four trust boundaries: (1) owner-only Cloud Firestore security rules (firestore.rules, 339 lines) including explicit /shareGrants consent records and automated validation via scripts/verify-firestore-rules.ts and eslint firestore.rules, (2) strict authentication and registration hardening in server/security.ts (10–128 character password policy, common-password and weak-PIN blocklists, anti-enumeration login handling, and HTML-escaped mail templates), (3) owner-scoped per-account contact syncing (user_synced_contacts), and (4) SSRF mitigation and tracker stripping inside the integrated web reader.',
    keyTakeaways: [
      'firestore.rules removed unnecessary parent userExists() document reads to optimize Firestore read quotas while keeping strict owner-only and email-verified write checks.',
      'Consent-based sharing uses explicit /users/{userId}/shareGrants/{grantId} rules paired with automated negative matrix verification (npm run test:firestore).',
      'Passwords must be 10–128 characters with mixed classes, checked against COMMON_WEAK_PASSWORDS, repeated characters, email local-part, and display-name tokens; 6-digit PINs block sequential/repeated patterns.',
      'All public web URL fetches pass through SSRF validation blocking loopback, RFC 1918 subnets, and link-local cloud metadata addresses.'
    ],
    operationalChecklist: [
      'Run npm run lint:rules and npm run test:firestore after any change to firestore.rules, firebase-blueprint.json, or firestore.indexes.json.',
      'Confirm SMTP delivery credentials use a dedicated app password stored only in server secrets and verify mailer templates escape user-supplied HTML.',
      'Audit privileged endpoints to confirm requireNonGuest / requireRoles middleware and parameterized SQL statements are enforced.',
      'Confirm unauthenticated requests to /api/comm/contacts return HTTP 401 before releasing messaging updates.'
    ],
    keywords: [
      'Zero-Trust Architecture',
      'Firestore Security Rules',
      'Authentication Hardening',
      'SSRF Mitigation',
      'AES-256-GCM',
      'Email HTML Escaping',
      'Automated Rules Verification'
    ],
    sections: [
      {
        id: 'sec-3-invariants',
        number: '1.0',
        heading: 'Cloud Firestore Owner-Only Rules & Quota Optimization',
        paragraphs: [
          'Personal cloud-synced collections under /users/{userId}—including records, workouts, medications, tasks, and shareGrants—operate under a global default-deny safety net in firestore.rules (339 lines). Earlier redundant parent exists() checks were intentionally eliminated to reduce Firestore read-unit consumption while keeping every identity, ownership, schema allowlist, and length boundary strictly enforced.',
          'Every rules revision is statically checked with npm run lint:rules (eslint firestore.rules) and verified against the blueprint, rules blocks, composite indexes, adversarial matrix, and Service Worker privacy guards via npm run test:firestore (scripts/verify-firestore-rules.ts).'
        ],
        bullets: [
          'Strict Ownership Isolation: request.auth.uid == userId governs reads and writes across /users/{userId}/**.',
          'Verified Write Identity: Sensitive mutations require isVerifiedOwner(userId) (request.auth.token.email_verified == true) and matching uid/userId fields.',
          'Immutable Identity & Privilege Fields: uid, email, role, subscriptionTier, subscriptionStatus, and createdAt are protected from client-side escalation.',
          'Explicit Sharing Grants: Controlled sharing records reside under /users/{userId}/shareGrants/{grantId} with validated schema bounds.',
          'Read-Only Directory Boundary: /doctors/{doctorId} permits reads only where active == true; all client writes are denied.',
          'Strict Allowlists & Bounds: hasAll(), hasOnly(), affectedKeys().hasOnly(), ID regex ^[a-zA-Z0-9_\\-]+$ (max 128 chars), and explicit string caps block oversized payloads.'
        ]
      },
      {
        id: 'sec-3-auth-hardening',
        number: '2.0',
        heading: 'Strict Authentication, PIN & Mailer Security Controls',
        paragraphs: [
          'Account registration, password rotation, and recovery flows enforce strict yet clear server-side policies in server/security.ts and server.ts. Error messages avoid unnecessarily confirming account existence where sensitive, while HTML escaping (escapeEmailHtml) protects outbound notifications and security audit descriptions against injection.'
        ],
        table: {
          caption: 'Table 1. Active Authentication & Account Hardening Policies',
          headers: ['Control Area', 'Enforced Rule / Mechanism', 'Source Location'],
          rows: [
            ['Password Strength', '10–128 chars, uppercase, lowercase, digit, special char; rejects 4+ repeated chars, email local-part, and name tokens', 'server/security.ts (isStrongPassword)'],
            ['Common Password Filter', 'Denylist of predictable passwords (e.g., password123!, doctorian1!, admin1234!)', 'server/security.ts (COMMON_WEAK_PASSWORDS)'],
            ['Security PIN Policy', '6 digits required; blocks repeated digits, pairs, triples, and ascending/descending sequences', 'server/security.ts (isWeakSecurityPin)'],
            ['Outbound Mail Hygiene', 'HTML escaping on dynamic fields (emails, names, targets) before composing SMTP/audit text', 'server/mailer.ts & server.ts'],
            ['Per-Account Contact Privacy', 'Authenticated requireNonGuest routes scoped strictly by owner_user_id with delete & clear-all endpoints', 'server.ts (/api/comm/contacts*)']
          ]
        }
      },
      {
        id: 'sec-3-dirty-dozen',
        number: '3.0',
        heading: 'Adversarial Test Suite: Twelve Negative Verification Cases',
        paragraphs: [
          'Every rules revision must pass all twelve canonical negative security assertions verified by scripts/verify-firestore-rules.ts before deployment.'
        ],
        table: {
          caption: 'Table 2. Canonical Negative Security Verification Matrix',
          headers: ['#', 'Attack Vector / Negative Payload', 'Expected Result', 'Rule Guard Enforcing Rejection'],
          rows: [
            ['1', 'Cross-user profile read (user_a -> /users/other_uid)', 'PERMISSION_DENIED', 'isOwner(userId)'],
            ['2', 'Unscoped LIST /users without uid filter', 'PERMISSION_DENIED', 'existing().uid == request.auth.uid'],
            ['3', 'Cross-user health record read/list', 'PERMISSION_DENIED', 'isOwner(userId)'],
            ['4', 'Self-assigned role: "admin" on signup', 'PERMISSION_DENIED', 'data.role allowlist (no admin)'],
            ['5', 'Self-upgraded subscriptionTier: "gold"', 'PERMISSION_DENIED', 'affectedKeys().hasOnly(...) & equality'],
            ['6', 'Ghost/shadow field injection (isVerified: true)', 'PERMISSION_DENIED', 'hasOnly(...) strict allowlist'],
            ['7', 'Subcollection ID spoofing (userId: "user_b")', 'PERMISSION_DENIED', 'incoming().userId == userId'],
            ['8', 'Path ID poisoning (invalid$id!with..junk)', 'PERMISSION_DENIED', 'isValidId(recordId)'],
            ['9', 'Oversized string payload (50KB notes)', 'PERMISSION_DENIED', 'Explicit field size() caps'],
            ['10', 'Immutable field mutation (createdAt or uid)', 'PERMISSION_DENIED', 'Field equality & affectedKeys()'],
            ['11', 'Unverified email write (email_verified: false)', 'PERMISSION_DENIED', 'isVerifiedOwner(userId)'],
            ['12', 'Client write to /doctors/{doctorId} directory', 'PERMISSION_DENIED', 'allow create, update, delete: if false']
          ]
        }
      },
      {
        id: 'sec-3-web-ssrf',
        number: '4.0',
        heading: 'Server-Side Request Forgery (SSRF) & Browser Shield Controls',
        paragraphs: [
          'Because the integrated search engine and web reader fetch arbitrary public pages (/api/search/read-url), every destination URL and HTTP redirect hop (max 3 redirects) is validated through isSafePublicHttpUrl() and fetchPublicUrlSafely(). Only public http: and https: schemes are permitted; loopback, RFC 1918 private networks, link-local metadata endpoints (169.254.169.254), and embedded URL credentials are rejected.',
          'Client-side utilities (src/utils/browserSecurity.ts) strip common tracking query parameters (utm_*, fbclid, gclid, msclkid, igshid), flag punycode lookalike domains (xn--), warn on direct IP hosts and plain HTTP, and render structured React elements rather than unsafe raw HTML.'
        ]
      }
    ],
    references: [
      'OWASP Foundation. (2023). OWASP Top 10 & Server-Side Request Forgery Prevention Cheat Sheet.',
      'W3C. (2025). Web Authentication: An API for accessing Public Key Credentials (WebAuthn Level 3).',
      'Firebase Security Team. (2025). Cloud Firestore Security Rules Reference. Google LLC.',
      'Doctorian Security Assurance Unit. (2026). Firestore Security Specification & Verification Suite (scripts/verify-firestore-rules.ts).'
    ],
    citationApa:
      'Doctorian Security & Privacy Engineering Group. (2026). Zero-trust security specification: Owner-only Firestore isolation, authentication hardening, and SSRF-safe web access (Spec No. DOC-SEC-2026-03, v2.5). EBRO Company Ltd.',
    citationIeee:
      '[3] Doctorian Security Group, "Zero-Trust Security Specification: Owner-Only Firestore Isolation, Authentication Hardening, and SSRF-Safe Web Access," EBRO Company Ltd, Spec. DOC-SEC-2026-03, Dec. 2026.'
  },
  {
    id: 'search-dictionaries-accessibility',
    paperCode: 'DOC-SRCH-2026-04',
    volumeIssue: 'Vol. 3, Issue 5 · Information Retrieval & HCI Paper',
    category: 'Search & AI',
    status: 'Production Reference',
    audience: ['Clinicians', 'Researchers', 'Accessibility Leads', 'Frontend Engineers'],
    owner: 'Information Retrieval & HCI Lab',
    reviewCycle: 'Semi-Annual',
    lastReviewed: 'December 2026',
    title:
      'Federated Worldwide Search, Predictive Autocomplete, Offline Multilingual Dictionaries, and Accessible In-App Browsing',
    subtitle:
      'Engineering a low-bandwidth research browser featuring live query prediction, 16 downloadable language packs, and visual magnification for low-vision users.',
    authors: ['Doctorian Information Retrieval & Human-Computer Interaction Lab'],
    affiliation: 'EBRO Company Ltd / Accessibility & Knowledge Systems Division',
    publicationDate: 'December 2026',
    version: 'Search Engine v2.2',
    readMinutes: 12,
    abstract:
      'Health workers, students, and daily professionals need reliable access to web knowledge beyond clinical guidelines alone—spanning science, education, news, documentation, and practical work—inside an offline-capable tool. This paper documents Doctorian Search & Browser (ResearchEngine.tsx, BrowserPagePane.tsx, webArchiveStorage.ts, and dictionaryStorage.ts): federated search across Quick Web, Deep Research, Daily Work, and Education modes, live predictive autocomplete, an SSRF-safe web reader with history and in-page find, 16 downloadable offline multilingual dictionaries, and WCAG-aligned visual magnification supporting low-vision readers.',
    keyTakeaways: [
      'Five-tier autocomplete blends direct URL detection, local history, IndexedDB query stats, live Google/Wikipedia OpenSearch, and offline guideline fallbacks.',
      '16 downloadable language packs (including Luganda, Swahili, Runyankole, Acholi, and Lugbara) work offline for definitions and cross-language lookup.',
      'Five persisted zoom levels (100%–175%) reflow inside strict container boundaries with High-Contrast Mode and a pointer-tracking Reading Guide Strip.'
    ],
    operationalChecklist: [
      'Verify GET /api/search/suggest returns cleanly in under 500 ms on active clinic Wi-Fi and degrades gracefully when offline.',
      'Pre-download regional language packs (Luganda, Swahili, English) on clinic tablets intended for rural outreach.',
      'Validate keyboard accessibility (Tab completion, Escape close, Enter submit) and 175% zoom reflow on mobile viewports.'
    ],
    keywords: [
      'Federated Search',
      'Predictive Autocomplete',
      'IndexedDB Offline Storage',
      'Multilingual Dictionaries',
      'Low-Vision Accessibility',
      'In-App Web Browser'
    ],
    sections: [
      {
        id: 'sec-4-predict',
        number: '1.0',
        heading: 'Low-Latency Predictive Search Pipeline',
        paragraphs: [
          'The search bar predicts user intent using a five-tier, abortable pipeline blending GET /api/search/suggest with local IndexedDB indexes so suggestions feel instant even on poor links.',
          'When input resembles a domain or URL (e.g., en.wikipedia.org/wiki/Malaria), a direct Open Site row rises to the top. Inline ghost completion can be accepted via Tab or Right Arrow.'
        ],
        table: {
          caption: 'Table 1. Ranked Predictive Autocomplete Sources',
          headers: ['Priority Tier', 'Signal Source', 'Online / Offline', 'Typical Latency'],
          rows: [
            ['1 (Conditional)', 'Direct Website URL Detector', 'Both', '< 1 ms (instant)'],
            ['2', 'Browser Search History (local workspace)', 'Both', '< 2 ms'],
            ['3', 'Top Commonly Searched Queries (IndexedDB search_stats)', 'Offline & Online', '< 5 ms'],
            ['4', 'Live Google Suggest + Wikipedia OpenSearch (Promise.allSettled)', 'Online (5-min TTL cache)', '90–250 ms'],
            ['5', 'Clinical Guidelines Catalog & General Trending Topics', 'Both (zero-network fallback)', '< 2 ms']
          ]
        }
      },
      {
        id: 'sec-4-browsing',
        number: '2.0',
        heading: 'Real In-App Web Browsing Architecture',
        paragraphs: [
          'BrowserPagePane.tsx reads public pages safely through POST /api/search/read-url using ordered extraction strategies: (1) Wikipedia MediaWiki API, (2) NCBI PubMed E-Utilities XML abstracts, (3) direct SSRF-verified HTML parsing returning structured paragraphs, headings, HTTPS images, and clickable links, and (4) server-side URL-context synthesis for JavaScript-heavy sites.',
          'Built-in controls include accurate Back/Forward navigation stacks, In-Page Find with highlighted matches, Markdown export, offline IndexedDB archiving, page translation, and voice read-aloud synthesis.'
        ]
      },
      {
        id: 'sec-4-dictionaries',
        number: '3.0',
        heading: 'Downloadable Offline Multilingual Dictionaries (16 Packs)',
        paragraphs: [
          'Doctorian_Dictionary_DB (src/utils/dictionaryStorage.ts) manages 16 downloadable language packs served via /api/dictionary/packs, /api/dictionary/pack/:lang, and /api/dictionary/lookup. Packs download, search, and uninstall individually so devices only consume needed storage.'
        ],
        bullets: [
          'Ugandan & East African Languages: Luganda (Oluganda), Swahili (Kiswahili), Runyankole (Orunyankore), Acholi (Leb Acoli), and Lugbara (Lugbarati).',
          'Global Academic & Commerce Languages: English, French, Spanish, Arabic, Portuguese, German, Hindi, Chinese (Mandarin), Japanese, Russian, and Italian.',
          'Inline Lookup Cards: Definition and translation queries display structured cards directly above search synthesis results.'
        ]
      },
      {
        id: 'sec-4-a11y',
        number: '4.0',
        heading: 'Accessibility Magnifier & Page-Boundary Text Fit',
        paragraphs: [
          'To assist readers with visual impairments, presbyopia, or eye strain, Doctorian Search embeds a Magnifier control offering five persisted zoom levels (100%, 115%, 130%, 150%, 175%) that reflow within container boundaries without clipping or horizontal overflow.',
          'Users can also toggle High-Contrast Mode and a horizontal Reading Guide Strip that tracks pointer or touch position for steady line-by-line reading.'
        ]
      }
    ],
    references: [
      'W3C Web Accessibility Initiative (WAI). (2023). Web Content Accessibility Guidelines (WCAG) 2.2: Resize Text & Reflow (SC 1.4.4, 1.4.10).',
      'Manning, C. D., Raghavan, P., & Schütze, H. (2008). Introduction to Information Retrieval. Cambridge University Press.',
      'Wikimedia Foundation. (2025). MediaWiki OpenSearch & Query API Documentation.',
      'National Library of Medicine (NCBI). (2025). Entrez Programming Utilities (E-Utilities) Help.'
    ],
    citationApa:
      'Doctorian Information Retrieval & HCI Lab. (2026). Federated worldwide search, predictive autocomplete, offline multilingual dictionaries, and accessible in-app browsing (Paper No. DOC-SRCH-2026-04, v2.2). EBRO Company Ltd.',
    citationIeee:
      '[4] Doctorian IR & HCI Lab, "Federated Worldwide Search, Predictive Autocomplete, Offline Multilingual Dictionaries, and Accessible In-App Browsing," EBRO Company Ltd, Paper DOC-SRCH-2026-04, Dec. 2026.'
  },
  {
    id: 'iot-clinical-modules',
    paperCode: 'DOC-IOT-2026-05',
    volumeIssue: 'Vol. 3, Issue 5 · Biomedical Engineering Paper',
    category: 'IoT & Clinical',
    status: 'Production Reference',
    audience: ['Biomedical Engineers', 'Clinicians', 'Pharmacy Leads', 'Field Teams'],
    owner: 'Biomedical Hardware & Systems Group',
    reviewCycle: 'Semi-Annual',
    lastReviewed: 'December 2026',
    title:
      'Real-Time Biomedical Telemetry, Clinical Workstations, E-Pharmacy, and Emergency Communications',
    subtitle:
      'Integration of vital sensors, optical pulse sensing, WebSocket streaming, Care Messenger coordination, FHIR R4 export, and GSM/SMS fallback alerting.',
    authors: ['Doctorian Biomedical Hardware & Systems Group'],
    affiliation: 'EBRO Company Ltd / Medical Devices & Telehealth Lab, Uganda',
    publicationDate: 'December 2026',
    version: 'Telemetry Core v3.5',
    readMinutes: 10,
    abstract:
      'Digital health platforms must bridge text consultation with real physiological monitoring, coordinated clinical teams, medication fulfillment, and resilient emergency alerting. This paper details Doctorian’s hardware-to-cloud subsystem—covering live ECG visualization, digital stethoscope tooling, optical PPG pulse estimation, wearable interfaces, Arduino serial bridges, ambient clinical scribing, Care Messenger team threads, e-pharmacy billing, HL7 FHIR R4 export, and GSM/SMS fallback alerts.',
    keyTakeaways: [
      'Unified ingestion connects BLE/wearable watches, optical camera PPG, audio stethoscope streams, and serial microcontroller sensors into live waveform views.',
      'HL7 FHIR R4 JSON bundles and QR Medical ID badges enable standards-based referral handoffs without vendor lock-in.',
      'NeuralBus WebSockets support live Care Messenger threads, dose alarms, and telemetry updates with automatic reconnection.'
    ],
    operationalChecklist: [
      'Verify sensor readings against calibrated clinic equipment before using optical or wearable outputs for triage.',
      'Confirm emergency SMS fallback recipient numbers are configured and tested for facilities with intermittent data.',
      'Validate exported FHIR R4 Patient and Observation bundles before submitting to external referral hospitals.'
    ],
    keywords: [
      'Biomedical Telemetry',
      'WebSocket NeuralBus',
      'Optical PPG Sensing',
      'FHIR R4 Interoperability',
      'Telehealth',
      'Digital E-Pharmacy',
      'Emergency Communications'
    ],
    sections: [
      {
        id: 'sec-5-telemetry',
        number: '1.0',
        heading: 'Sensor Acquisition & Bio-Telemetry Visualization',
        paragraphs: [
          'Telemetry ingestion is coordinated across ArduinoContext.tsx, SensorHardwareModal.tsx, AcousticDigitalStethoscope.tsx, and OpticalPulseScanner.tsx. Live streams populate LiveECGMonitor.tsx, PatientMonitor.tsx, WatchVitalsMonitor.tsx, and HistoricalTelemetryChart.tsx, while AnomalyDetector.tsx flags readings exceeding configured thresholds.'
        ],
        table: {
          caption: 'Table 1. Core Biomedical & Clinical Workstation Modules',
          headers: ['Subsystem', 'Key Components', 'Core Capability'],
          rows: [
            ['Vital Signs & ECG', 'LiveECGMonitor, PatientMonitor, BioMonitorCommandCenter', 'Waveform rendering, trend summaries & threshold alerts'],
            ['Wearable & Edge Devices', 'DoctorianSmartWatchOS, WearableConnector, ArduinoContext', 'BLE/serial sensor pairing & wearable vitals interface'],
            ['Diagnostic Imaging & 3D', 'MedicalImageAnalyzer, ThreeAnatomyViewer, DiagnosticLab', 'Anatomy inspection, image analysis & lab hub'],
            ['Clinical Documentation', 'AmbientClinicalScribe, TelehealthScribeHub, ClinicalReportExporter', 'SOAP drafting, referrals & PDF/FHIR export'],
            ['Team Communications', 'AppServerNetwork, src/components/chat/*', 'Care Messenger with per-account contact sync & offline outbox'],
            ['Pharmacy & Emergency', 'EPharmacyAndMedics, MedicationTracker, AmbulanceDispatchPanel, GsmSmsGateway', 'Dose alarms, Flutterwave checkout, dispatch & SMS fallback']
          ]
        }
      },
      {
        id: 'sec-5-interop',
        number: '2.0',
        heading: 'FHIR R4 Interoperability, QR Medical IDs & Realtime Bus',
        paragraphs: [
          'To support national Ministry of Health workflows and external hospital referrals, src/utils/fhirExporter.ts serializes patient summaries, vitals, medications, and observations into HL7 FHIR R4 JSON bundles. QR Medical ID badges speed up emergency intake.',
          'Real-time clinician messaging, alarm broadcasts, and telemetry events ride over NeuralBus (server/neuralBus.ts / src/utils/neuralClient.ts) authenticated WebSocket channels with reconnect handling.'
        ]
      }
    ],
    references: [
      'IEEE. (2023). IEEE 11073 Health Informatics — Personal Health Device Communication Standards.',
      'HL7 International. (2024). FHIR R4 Patient, Observation, and MedicationRequest Resource Profiles.',
      'Fette, I., & Melnikov, A. (2011). The WebSocket Protocol (RFC 6455). IETF.',
      'Three.js Authors & TensorFlow.js Team. (2025). Real-time WebGL and Browser-Based ML Inference Documentation.'
    ],
    citationApa:
      'Doctorian Biomedical Hardware & Systems Group. (2026). Real-time biomedical telemetry, clinical workstations, e-pharmacy, and emergency communications (Paper No. DOC-IOT-2026-05, v3.5). EBRO Company Ltd.',
    citationIeee:
      '[5] Doctorian Biomedical Group, "Real-Time Biomedical Telemetry, Clinical Workstations, E-Pharmacy, and Emergency Communications," EBRO Company Ltd, Paper DOC-IOT-2026-05, Dec. 2026.'
  },
  {
    id: 'evaluation-governance',
    paperCode: 'DOC-EVAL-2026-06',
    volumeIssue: 'Vol. 3, Issue 5 · Verification, Governance & Ethics',
    category: 'Governance',
    status: 'Verification Record',
    audience: ['Quality Assurance Leads', 'Hospital Leadership', 'Regulators', 'Auditors'],
    owner: 'Quality Assurance & Governance Board',
    reviewCycle: 'Every Major Release',
    lastReviewed: 'December 2026',
    title:
      'Verification Methodology, Scalable Deployment Topology, Clinical AI Ethics, and Honest Engineering Limitations',
    subtitle:
      'Automated EHR, Firestore rules, and ESLint verification suites, encrypted backups, DPPA 2019 alignment, and transparent disclosure of single-node versus multi-node benchmarks.',
    authors: ['Akora Joseph', 'Doctorian Quality Assurance & Governance Board'],
    affiliation: 'EBRO Company Ltd / Responsible Health AI Governance Unit, Uganda',
    publicationDate: 'December 2026',
    version: 'Audit Edition 2026.12',
    readMinutes: 11,
    abstract:
      'Credible clinical documentation separates verified engineering controls from future empirical targets. This paper outlines Doctorian’s deployment topology, complete automated test and rules-linting suite (npm run test, npm run test:ehr, npm run test:firestore, npm run lint:rules), AES-256-CBC encrypted PostgreSQL backup scripts aligned with Uganda’s Data Protection and Privacy Act (DPPA 2019), explicit single-container versus multi-node load-test disclosures, and responsible clinical AI governance principles.',
    keyTakeaways: [
      'npm test chains both EHR security integration checks (test:ehr) and Firestore blueprint/rules/index/SW privacy verification (test:firestore).',
      'Encrypted backups (.sql.gz.enc) use OpenSSL AES-256-CBC keyed by BACKUP_ENCRYPTION_PASSPHRASE and should be restore-tested periodically.',
      'Doctorian transparently distinguishes single-container local benchmarks from full multi-node 80,000-VU staging tests and does not claim medical-device regulatory clearance.'
    ],
    operationalChecklist: [
      'Execute npm test and npm run lint:rules prior to tagging any production release.',
      'Record release owner sign-off, schema migration ID, and rollback snapshot location in deployment change logs.',
      'Run at least one quarterly encrypted backup restore drill into an isolated non-production database.',
      'Display clear clinical decision-support disclaimers on all diagnostic and medication guidance outputs.'
    ],
    keywords: [
      'Clinical AI Ethics',
      'Automated Rules Verification',
      'Load Testing Methodology',
      'Disaster Recovery',
      'DPPA 2019 Compliance',
      'Limitations Disclosure'
    ],
    sections: [
      {
        id: 'sec-6-deploy',
        number: '1.0',
        heading: 'Production Deployment & Verified Test Suite',
        paragraphs: [
          'Static frontend assets compile with Vite 6 and deploy globally, while stateful Express and Fastify EHR APIs containerize via Dockerfile and docker-compose.yml behind PgBouncer transaction pooling and Redis 7 caching.',
          'Encrypted disaster recovery executes via scripts/backup-postgres.sh and scripts/restore-postgres.sh using OpenSSL AES-256-CBC archives (.sql.gz.enc) keyed by BACKUP_ENCRYPTION_PASSPHRASE.'
        ],
        table: {
          caption: 'Table 1. Verified Engineering Verification, Migration & Operations Suite',
          headers: ['Command / Artifact', 'Target Subsystem', 'Verification Scope'],
          rows: [
            ['npm test', 'Full CI gate (test:ehr && test:firestore)', 'Runs combined EHR security and Firestore rules/blueprint verification'],
            ['npm run test:ehr', 'tests/ehr-security-integration.test.ts', 'RBAC enforcement, Break-Glass audit & RLS isolation checks'],
            ['npm run test:firestore', 'scripts/verify-firestore-rules.ts', '7 blueprint entities, 7 rules blocks, 8 composite indexes, 12 negative cases & SW privacy guards'],
            ['npm run lint:rules', 'eslint firestore.rules', 'Static syntax and security rules linting'],
            ['npm run lint', 'tsc --noEmit', 'Strict TypeScript static type validation'],
            ['npm run build', 'vite build', 'Production SPA asset compilation'],
            ['npm run migrate', 'PostgreSQL + SQLite mirror', 'Executes additive migrations 001–006 safely'],
            ['npm run bench:ehr', 'scripts/run-local-benchmark.ts', 'Single-container Fastify throughput & p95 latency baseline'],
            ['k6 run load-tests/k6-clinical-workload.js', 'Multi-node staging cluster', 'Progressive load testing toward 80,000 concurrent VUs'],
            ['./scripts/backup-postgres.sh', 'Disaster recovery pipeline', 'AES-256-CBC encrypted compressed PostgreSQL backup']
          ]
        }
      },
      {
        id: 'sec-6-disclosure',
        number: '2.0',
        heading: 'Honest Performance & Empirical Limitations Disclosure',
        paragraphs: [
          'To uphold transparent clinical and academic standards, this document explicitly separates architectural capability from empirically executed distributed testing:',
          'First, in-sandbox execution of npm run bench:ehr measures single-container Fastify throughput and latency—it does NOT substitute for a multi-node 80,000 concurrent virtual user (VU) distributed cluster benchmark executed via k6 on provisioned primary/replica infrastructure.',
          'Second, Doctorian’s AI reasoning cores provide probabilistic decision-support synthesis grounded in WHO/UCG references; they do not replace licensed physician examination, laboratory confirmation, or formal regulatory medical-device clearance (NDA/FDA/CE Class IIa).'
        ]
      },
      {
        id: 'sec-6-ethics',
        number: '3.0',
        heading: 'Clinical Governance, Privacy & Roadmap',
        paragraphs: [
          'Data stewardship aligns with the Uganda Data Protection and Privacy Act (DPPA 2019), prioritizing data minimization, informed consent, owner-isolated cloud records, and zero silent retraining on private patient charts. Planned work includes prospective clinical concordance evaluations with Ugandan referral hospitals, expanded low-resource regional translation models, and SMART-on-FHIR hospital certification.'
        ]
      }
    ],
    references: [
      'Government of Uganda. (2019). Data Protection and Privacy Act, 2019. Kampala.',
      'World Health Organization (WHO). (2021). Ethics and Governance of Artificial Intelligence for Health. Geneva: WHO Press.',
      'Grafana Labs. (2025). k6 Open-Source Load Testing Documentation.',
      'Topol, E. J. (2019). High-performance medicine: the convergence of human and artificial intelligence. Nature Medicine, 25(1), 44–56.'
    ],
    citationApa:
      'Akora, J., & Doctorian Quality Assurance & Governance Board. (2026). Verification methodology, scalable deployment topology, clinical AI ethics, and honest engineering limitations (Paper No. DOC-EVAL-2026-06, Audit Ed. 2026.12). EBRO Company Ltd.',
    citationIeee:
      '[6] J. Akora et al., "Verification Methodology, Scalable Deployment Topology, Clinical AI Ethics, and Honest Engineering Limitations," EBRO Company Ltd, Paper DOC-EVAL-2026-06, Dec. 2026.'
  },
  {
    id: 'operations-runbook',
    paperCode: 'DOC-OPS-2026-07',
    volumeIssue: 'Vol. 3, Issue 5 · Practical Workplace Runbook (SOP)',
    category: 'Operations',
    status: 'Operational SOP',
    audience: ['Clinic Managers', 'Front-Desk & Nursing Staff', 'IT Support Teams', 'On-Call Admins'],
    owner: 'Clinical Operations & Support Desk',
    reviewCycle: 'Monthly',
    lastReviewed: 'December 2026',
    title:
      'Clinical & Workplace Operations Runbook: Onboarding, Daily Shift Readiness, Offline Recovery, and Incident Escalation',
    subtitle:
      'Step-by-step standard operating procedure for running Doctorian reliably at work across clinics, pharmacies, outreach teams, and shared hospital workstations.',
    authors: ['Doctorian Clinical Operations & Support Team'],
    affiliation: 'EBRO Company Ltd / Field Deployment & Reliability Desk, Uganda',
    publicationDate: 'December 2026',
    version: 'SOP Rev. 1.0',
    readMinutes: 9,
    abstract:
      'Technical specifications alone do not keep a busy clinic running smoothly. This operational runbook translates Doctorian’s architecture into plain, repeatable daily workplace procedures covering new staff onboarding and role assignment, shift-start readiness checks, per-account contact syncing privacy in Care Messenger, graceful offline failover and sync-conflict recovery, SMTP/OTP delivery troubleshooting, encrypted backup verification, and clear incident escalation tiers.',
    keyTakeaways: [
      'Always sign out on shared clinical workstations so Service Worker API caches purge cleanly and the next staff account loads only its own contacts and records.',
      'During network outages, continue documenting triage notes and vitals locally—the encrypted IndexedDB queue reconciles automatically when connectivity returns.',
      'Escalate clinical red flags immediately to the on-duty licensed physician; escalate SMTP/auth or sync-conflict anomalies via defined IT severity tiers.'
    ],
    operationalChecklist: [
      'Start of shift: confirm online/offline status indicator, verify battery/power backup on clinic tablets, and run one test lookup in Guidelines or Dictionary.',
      'Shared devices: confirm previous clinician signed out before starting a new patient session or syncing device contacts.',
      'Contact sync privacy: periodically review Care Messenger → Contacts & Privacy and remove stale entries when staff rotate off-site.',
      'End of week: verify no unresolved records remain in offline outbox or sync_conflicts queues.',
      'Monthly IT check: confirm encrypted PostgreSQL backup file age < 24 h and complete one sample checksum/restore check.'
    ],
    keywords: [
      'Standard Operating Procedure',
      'Clinic Onboarding',
      'Shift Readiness',
      'Offline Recovery',
      'Shared Workstation Privacy',
      'Incident Escalation',
      'Contact Sync Governance'
    ],
    sections: [
      {
        id: 'sec-7-onboarding',
        number: '1.0',
        heading: 'Staff Onboarding & Role Assignment',
        paragraphs: [
          'Every staff member receives an individual named account—shared logins are prohibited so immutable audit trails remain legally meaningful. Administrators assign the least-privilege role matching actual clinical duties.'
        ],
        table: {
          caption: 'Table 1. Standard Workplace Role Assignment & Access Scope',
          headers: ['Staff Role', 'Assigned System Role', 'Permitted Everyday Workflows', 'Restricted Actions'],
          rows: [
            ['Patient / Caregiver', 'patient', 'Personal triage, vitals, meds, appointments, Care Messenger', 'No access to other patients or facility admin'],
            ['Physician / Clinical Officer', 'doctor', 'Consultations, differentials, prescriptions, lab orders, Break-Glass', 'No global role/billing administration'],
            ['Registered Nurse / Triage', 'nurse', 'Vitals entry, triage notes, bedside telemetry, ward tasks', 'No unauthorized prescribing changes'],
            ['Laboratory Technician', 'laboratory', 'Lab order processing, structured results upload, reference ranges', 'No prescription dispensing'],
            ['Pharmacist', 'pharmacist', 'Prescription verification, dispensing, interaction checks, inventory', 'No diagnostic record mutation'],
            ['Facility Manager', 'hospital_admin', 'Staff onboarding, shift schedules, audit reviews, facility settings', 'Cross-hospital access denied'],
            ['Platform Administrator', 'system_admin', 'System health, security recovery tickets, global configuration', 'All privileged actions audited']
          ]
        }
      },
      {
        id: 'sec-7-daily-shift',
        number: '2.0',
        heading: 'Daily Shift-Start & Shared-Device Protocol',
        paragraphs: [
          'Running a short 90-second check at shift handover prevents mid-clinic surprises during peak outpatient hours.'
        ],
        bullets: [
          'Account Verification: Confirm the active user name and role displayed matches the clinician on duty. Always sign out when handing over a tablet or desktop.',
          'Password & PIN Hygiene: Passwords must meet the 10–128 character complexity policy and never be written on sticky notes. Rotate immediately if a device is lost or reassigned.',
          'Offline Readiness: Confirm core regional dictionaries and UCG references are cached on outreach tablets before departing Wi-Fi coverage.',
          'Care Messenger Contacts: Use the Sync Contacts control to match colleagues already on Doctorian. Saved contacts belong strictly to the signed-in account and can be deleted individually or cleared at any time.',
          'Patient Privacy on Screen: Avoid leaving active patient charts open in waiting areas; return to the dashboard or lock the workstation between patients.'
        ]
      },
      {
        id: 'sec-7-offline-recovery',
        number: '3.0',
        heading: 'Offline Outage & Synchronization Recovery Playbook',
        paragraphs: [
          'When clinic broadband or mobile data drops, switch to calm offline continuity rather than halting patient intake:'
        ],
        bullets: [
          'Step 1 — Stay Signed In (Personal Device): Continue capturing triage notes, vitals, and draft messages. Mutations persist locally in the encrypted IndexedDB vault or Care Messenger outbox.',
          'Step 2 — Use Local Reference Tools: Guidelines, downloaded multilingual dictionaries, and saved research pages remain accessible without cellular signal.',
          'Step 3 — Reconnect & Verify Sync: Once connectivity returns, verify pending outbox indicators clear to zero. Refresh active threads or EHR timelines to confirm server acknowledgment.',
          'Step 4 — Resolve Conflicts Safely: If two clinicians edited the same chart offline, review both versions explicitly before choosing merged_as_addendum or kept_server. Never discard clinical observations blindly.'
        ]
      },
      {
        id: 'sec-7-escalation',
        number: '4.0',
        heading: 'Operational Incident Severity & Escalation Matrix',
        paragraphs: [
          'Clear escalation thresholds ensure staff respond proportionally to clinical, security, and IT disruptions.'
        ],
        table: {
          caption: 'Table 2. Workplace Incident Response & Escalation Tiers',
          headers: ['Severity', 'Example Scenario', 'Immediate Action', 'Target Response & Owner'],
          rows: [
            ['SEV-1 (Critical)', 'Suspected unauthorized record access, lost unlocked clinician device, active emergency outage', 'Revoke session/credentials, switch to paper fallback if needed, notify Facility Lead', 'Immediate (< 15 min) · Security & On-Call Admin'],
            ['SEV-2 (High)', 'Persistent EHR sync failure, SMTP/OTP login email delivery failure (e.g., EAUTH), SMS gateway outage', 'Check /api/health, confirm server secret validity (App Password), inspect audit logs', '< 1 hour · IT Support Lead'],
            ['SEV-3 (Medium)', 'Single workstation offline, sync_conflicts item pending review, stale cached asset', 'Verify local network, reload session, adjudicate conflict addendum with clinician', 'Same shift · Facility IT Coordinator'],
            ['SEV-4 (Low)', 'UI display preference, dictionary pack download request, staff training question', 'Log ticket or consult DOC-SRCH-2026-04 / DOC-WP-2026-01 reference papers', 'Next business day · Support Desk']
          ]
        }
      },
      {
        id: 'sec-7-mailer-check',
        number: '5.0',
        heading: 'Troubleshooting Verification Email (SMTP EAUTH) Issues',
        paragraphs: [
          'If staff do not receive login verification or password-recovery codes and server logs show EAUTH for SMTP delivery, verify that the mail account uses a valid 16-character provider App Password stored exclusively in server secrets (never pasted into client UI or source files). While delivery is degraded, events remain recorded in the local audit log so administrators can track affected accounts and restore normal verification quickly.'
        ]
      }
    ],
    references: [
      'Uganda Ministry of Health. (2023). Standard Operating Procedures for Primary Health Care Digital Systems. Kampala.',
      'Government of Uganda. (2019). Data Protection and Privacy Act, 2019 — Technical & Organizational Safeguards.',
      'Doctorian Engineering Group. (2026). Companion Technical Specifications: DOC-WP-2026-01, DOC-SEC-2026-03 & DOC-EVAL-2026-06.'
    ],
    citationApa:
      'Doctorian Clinical Operations & Support Team. (2026). Clinical and workplace operations runbook: Onboarding, daily shift readiness, offline recovery, and incident escalation (SOP No. DOC-OPS-2026-07, Rev. 1.0). EBRO Company Ltd.',
    citationIeee:
      '[7] Doctorian Clinical Operations Team, "Clinical and Workplace Operations Runbook: Onboarding, Daily Shift Readiness, Offline Recovery, and Incident Escalation," EBRO Company Ltd, SOP DOC-OPS-2026-07, Dec. 2026.'
  }
];

export const PAPER_CATEGORIES: Array<'All' | PaperCategory> = [
  'All',
  'Architecture',
  'EHR & Data',
  'Security',
  'Search & AI',
  'IoT & Clinical',
  'Governance',
  'Operations'
];

export function formatPaperAsBibtex(paper: UniversityPaper): string {
  const yearMatch = paper.publicationDate.match(/\d{4}/);
  const year = yearMatch ? yearMatch[0] : '2026';
  const citeKey = `doctorian_${paper.paperCode.toLowerCase().replace(/[^a-z0-9]+/g, '_')}`;
  const authorStr = paper.authors.join(' and ');
  const escapedTitle = paper.title.replace(/[{}]/g, '');
  return [
    `@techreport{${citeKey},`,
    `  author      = {${authorStr}},`,
    `  title       = {${escapedTitle}},`,
    `  institution = {${paper.affiliation}},`,
    `  year        = {${year}},`,
    `  number      = {${paper.paperCode}},`,
    `  note        = {${paper.version} (${paper.status})}`,
    `}`
  ].join('\n');
}

export function formatPaperAsMarkdown(paper: UniversityPaper): string {
  const lines: string[] = [
    `# ${paper.title}`,
    ``,
    `**${paper.subtitle}**`,
    ``,
    `| Metadata | Value |`,
    `| --- | --- |`,
    `| Paper Code | ${paper.paperCode} (${paper.volumeIssue}) |`,
    `| Status | ${paper.status} |`,
    `| Category | ${paper.category} |`,
    `| Audience | ${paper.audience.join(', ')} |`,
    `| Document Owner | ${paper.owner} |`,
    `| Review Cycle | ${paper.reviewCycle} (Last reviewed: ${paper.lastReviewed}) |`,
    `| Authors | ${paper.authors.join('; ')} |`,
    `| Affiliation | ${paper.affiliation} |`,
    `| Date / Version | ${paper.publicationDate} — ${paper.version} |`,
    `| Keywords | ${paper.keywords.join(', ')} |`,
    ``,
    `---`,
    ``,
    `## Abstract`,
    ``,
    paper.abstract,
    ``
  ];

  if (paper.keyTakeaways.length > 0) {
    lines.push(`## Key Takeaways`);
    lines.push(``);
    for (const item of paper.keyTakeaways) {
      lines.push(`- ${item}`);
    }
    lines.push(``);
  }

  for (const sec of paper.sections) {
    lines.push(`## ${sec.number} ${sec.heading}`);
    lines.push(``);
    for (const p of sec.paragraphs) {
      lines.push(p);
      lines.push(``);
    }
    if (sec.bullets && sec.bullets.length > 0) {
      for (const b of sec.bullets) {
        lines.push(`- ${b}`);
      }
      lines.push(``);
    }
    if (sec.codeOrFormula) {
      lines.push('```text');
      lines.push(sec.codeOrFormula);
      lines.push('```');
      lines.push(``);
    }
    if (sec.table) {
      lines.push(`*${sec.table.caption}*`);
      lines.push(``);
      lines.push(`| ${sec.table.headers.join(' | ')} |`);
      lines.push(`| ${sec.table.headers.map(() => '---').join(' | ')} |`);
      for (const row of sec.table.rows) {
        lines.push(`| ${row.join(' | ')} |`);
      }
      lines.push(``);
    }
  }

  if (paper.operationalChecklist.length > 0) {
    lines.push(`## Operational Checklist`);
    lines.push(``);
    for (const item of paper.operationalChecklist) {
      lines.push(`- [ ] ${item}`);
    }
    lines.push(``);
  }

  lines.push(`## References`);
  lines.push(``);
  paper.references.forEach((ref, idx) => {
    lines.push(`${idx + 1}. ${ref}`);
  });
  lines.push(``);
  lines.push(`---`);
  lines.push(`**APA Citation:** ${paper.citationApa}`);
  lines.push(``);
  lines.push(`**IEEE Citation:** ${paper.citationIeee}`);
  lines.push(``);
  lines.push(`**BibTeX Citation:**`);
  lines.push('```bibtex');
  lines.push(formatPaperAsBibtex(paper));
  lines.push('```');
  return lines.join('\n');
}
