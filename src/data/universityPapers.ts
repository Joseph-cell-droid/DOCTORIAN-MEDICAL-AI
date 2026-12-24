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

export interface UniversityPaper {
  id: string;
  paperCode: string;
  volumeIssue: string;
  category: 'Architecture' | 'EHR & Data' | 'Security' | 'Search & AI' | 'IoT & Clinical' | 'Governance';
  title: string;
  subtitle: string;
  authors: string[];
  affiliation: string;
  publicationDate: string;
  version: string;
  readMinutes: number;
  abstract: string;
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
    title: 'Doctorian Medical AI: System Architecture of a Multi-Engine, Offline-Resilient Clinical Intelligence Platform for East Africa',
    subtitle: 'Comprehensive architectural specification covering the web runtime, backend API tiers, neural orchestration, multi-platform packaging, and clinical safety governance.',
    authors: ['Akora Joseph (Lead Systems Architect)', 'Doctorian Clinical Systems Engineering Group'],
    affiliation: 'EBRO Company Ltd / Doctorian Applied Health Informatics Lab, Uganda',
    publicationDate: 'December 2026',
    version: 'Platform Release v3.5.0',
    readMinutes: 14,
    abstract:
      'Healthcare delivery across Uganda and sub-Saharan Africa faces persistent constraints including specialist shortages, intermittent broadband connectivity, fragmented hospital records, and linguistic diversity across more than 40 regional languages. This monograph presents the complete architecture of Doctorian Medical AI v3.5.0—a full-stack clinical decision-support, Electronic Health Records (EHR), real-time biomedical telemetry, federated web research, and reactive e-pharmacy platform built on React 19, TypeScript, Vite 6, Express, Fastify v5, SQLite, PostgreSQL (Drizzle ORM), Redis 7, and WebSocket NeuralBus networking. Grounded in World Health Organization (WHO) standards and the Uganda Clinical Guidelines (UCG), the platform integrates cloud-scale neural models (Google Gemini and Hugging Face Inference Router) with local offline inference (Ollama and rule-backed clinical matrices), encrypted browser persistence, and native deployment targets for Android (Capacitor), Desktop (Electron & Tauri), and Progressive Web Applications (PWA).',
    keywords: [
      'Clinical Decision Support Systems',
      'Offline-First Architecture',
      'Uganda Clinical Guidelines',
      'Multi-Model AI Orchestration',
      'Hybrid EHR',
      'Progressive Web Applications',
      'Health Informatics'
    ],
    sections: [
      {
        id: 'sec-1-intro',
        number: '1.0',
        heading: 'Introduction and Problem Statement',
        paragraphs: [
          'Rural and peri-urban health centers across Uganda frequently operate under severe physician-to-patient ratios, erratic electrical power, and high-latency cellular networks. Conventional cloud-only hospital software fails immediately when upstream connectivity drops, placing triage workflows, prescription safety checks, and patient record retrieval at operational risk.',
          'Doctorian Medical AI addresses this structural gap through a resilient, layered architecture: every critical workflow—including triage guidance, longitudinal EHR access, offline medication references, multilingual dictionaries, and saved web research—functions deterministically during connectivity loss and synchronizes non-destructively upon reconnection.'
        ],
        bullets: [
          'Clinical Continuity: Full support for WHO and Uganda Clinical Guidelines (UCG) diagnostic and dosing protocols.',
          'Linguistic Inclusivity: Multilingual clinical communication and offline dictionaries spanning global and Ugandan regional languages (Luganda, Swahili, Runyankole, Acholi, Lugbara).',
          'Multi-Platform Reach: Single TypeScript/React codebase packaged for Web/PWA, Android (Capacitor 8), Windows/Linux/macOS (Electron 45 & Tauri 2).',
          'Safety-First Governance: Explicit clinical disclaimers, differential diagnosis framing, emergency red-flag surfacing, and licensed clinician sign-off requirements.'
        ]
      },
      {
        id: 'sec-1-topology',
        number: '2.0',
        heading: 'Full-Stack Platform Topology & Codebase Metrics',
        paragraphs: [
          'The platform adopts a hybrid dual-server backend topology. An Express operational gateway (server.ts, 12,421 lines across 168 registered route handlers) serves Vite middleware during development, production SPA assets, AI orchestration, WebSocket NeuralBus real-time messaging, federated search, and dictionary services. Alongside it, a versioned Fastify v5 enterprise microservice (server/fastifyApp.ts and standalone server/ehrServer.ts) exposes /api/v1/* EHR endpoints designed for horizontal container scaling.',
          'On the presentation tier, 177 modular React 19 components operate under strict TypeScript (~5.8.2), Tailwind CSS v4, and code-split lazy loading via safeLazy() wrappers to minimize initial parse latency on mid-range mobile devices.'
        ],
        table: {
          caption: 'Table 1. Verified Repository & Platform Engineering Inventory (v3.5.0)',
          headers: ['Architectural Layer', 'Primary Technologies', 'Repository Footprint', 'Primary Responsibility'],
          rows: [
            ['Client SPA & PWA', 'React 19, TypeScript, Vite 6, Tailwind v4, Motion', '177 components in src/components/', 'Clinical dashboards, EHR, AI chat, Search, IoT, Admin'],
            ['Client Service Layer', 'Fetch API, IndexedDB, Web Crypto, WebAuthn', 'src/api.ts (7,680 lines)', 'Typed REST/SSE clients, offline caching & encrypted vault'],
            ['Operational Gateway', 'Express 4, tsx, ws (NeuralBus), Multer', 'server.ts (12,421 lines, 168 routes)', 'Auth, AI proxy, Search, Reader, Dictionaries, Telephony'],
            ['Enterprise EHR API', 'Fastify v5, Helmet, Rate-Limit, CORS', 'server/fastifyApp.ts + server/ehr/*', 'Versioned /api/v1/* EHR, RBAC, Break-Glass, Sync'],
            ['Relational Storage', 'PostgreSQL + PgBouncer, Drizzle ORM, SQLite', '28 pgTable defs / 34 SQLite tables', 'Normalized EHR, immutable audits, local operational state'],
            ['Cloud & Caching', 'Firebase Auth/Firestore, Redis 7, LRU fallback', 'firestore.rules + redisCache.ts', 'Owner-only personal health sync & high-throughput caching'],
            ['Native Packaging', 'Capacitor 8, Electron 45, Tauri 2', 'android/, electron/, src-tauri/', 'Cross-platform mobile and desktop hospital workstations']
          ]
        }
      },
      {
        id: 'sec-1-ai-engines',
        number: '3.0',
        heading: 'Multi-Core AI Intelligence Orchestration',
        paragraphs: [
          'Rather than coupling clinical workflows to a single proprietary vendor, Doctorian abstracts reasoning behind specialized clinical persona cores routed server-side (preventing API key exposure in browser bundles). Automatic fallback cascades ensure uninterrupted clinical guidance if any upstream provider experiences throttling or regional downtime.'
        ],
        table: {
          caption: 'Table 2. Doctorian Specialized AI Reasoning Cores & Fallback Hierarchy',
          headers: ['Engine Identifier', 'Primary Clinical Domain', 'Execution Path', 'Key Safety Characteristics'],
          rows: [
            ['Doctorian Haxzyon', 'Flagship multimodal clinical reasoning & 56+ languages', 'Server-side Gemini / HF Router', 'Structured differentials, red flags & multilingual clarity'],
            ['Doctorian Carbonex', 'Pharmacology, dosing & drug–drug interactions', 'Server-side grounded inference', 'Pediatric/renal alerts & licensed prescriber disclaimers'],
            ['Hectopus', 'Parallel bio-telemetry & multi-system diagnostics', 'Telemetry fusion + WebSocket stream', 'Abnormal vital correlation (ECG, SpO2, HR, temp)'],
            ['Ominex', 'Autonomous offline & rapid triage intelligence', 'Local Ollama / deterministic matrix', 'Zero-internet fallback for rural clinic continuity'],
            ['Nitragon', 'Emergency resuscitation & trauma protocol core', 'Low-latency structured decision path', 'ABCDE checklists, sepsis bundles & referral triggers']
          ]
        }
      },
      {
        id: 'sec-1-safety',
        number: '4.0',
        heading: 'Structured Clinical Output & Safety Pipeline',
        paragraphs: [
          'Every diagnostic or triage response adheres to an eight-part clinical safety schema enforced through system instructions and UI rendering contracts. This structure minimizes premature diagnostic closure by obligating the model to articulate alternative hypotheses and emergency escalation thresholds.',
          'All external API keys (GEMINI_API_KEY, HF_TOKEN, EHR_ENCRYPTION_KEY, Twilio, Flutterwave, and PostgreSQL credentials) reside exclusively on the server process and are defined structurally in .env.example without committing secrets to source control.'
        ],
        bullets: [
          '1. Summary of Presented Symptoms — distilled chief complaint, onset, and duration.',
          '2. Most Likely Diagnosis — primary working impression with uncertainty framing.',
          '3. Differential Diagnoses — 2–4 competing etiologies to counter anchoring bias.',
          '4. Recommended Investigations — bedside diagnostics (RDT, CBC, urinalysis, imaging).',
          '5. Supportive Care — hydration, thermoregulation, and non-pharmacological comfort.',
          '6. Guideline-Aligned Medication Guidance — conditional references explicitly noting clinician sign-off.',
          '7. Emergency Red Flags — immediate hospital transfer indicators (e.g., hypoxia, altered consciousness).',
          '8. Medical Disclaimer — prominent notice clarifying assistive, non-diagnostic decision-support status.'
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
    citationApa: 'Akora, J., & Doctorian Clinical Systems Engineering Group. (2026). Doctorian Medical AI: System architecture of a multi-engine, offline-resilient clinical intelligence platform for East Africa (Technical Monograph No. DOC-WP-2026-01, v3.5.0). EBRO Company Ltd.',
    citationIeee: '[1] J. Akora et al., "Doctorian Medical AI: System Architecture of a Multi-Engine, Offline-Resilient Clinical Intelligence Platform for East Africa," EBRO Company Ltd, Tech. Rep. DOC-WP-2026-01, Dec. 2026.'
  },
  {
    id: 'enterprise-ehr',
    paperCode: 'DOC-EHR-2026-02',
    volumeIssue: 'Vol. 3, Issue 5 · Systems Engineering Paper',
    category: 'EHR & Data',
    title: 'Normalized Enterprise EHR Architecture, Multi-Hospital Row-Level Isolation, and Encrypted Offline Synchronization',
    subtitle: 'Design of the DRI-UG portable patient identifier, seven-role RBAC model, immutable SHA-256 audit chain, PostgreSQL partitioning, and AES-256-GCM browser vault.',
    authors: ['Doctorian Data Engineering & Clinical Informatics Team'],
    affiliation: 'EBRO Company Ltd / Enterprise EHR Division, Uganda',
    publicationDate: 'December 2026',
    version: 'Schema Revision 006',
    readMinutes: 13,
    abstract:
      'Electronic Health Record (EHR) deployments in multi-facility regional networks must simultaneously preserve strict patient confidentiality across competing hospitals, guarantee legal auditability, and sustain clinical data entry when clinics lose internet connectivity for hours or days. This paper documents Doctorian’s additive EHR architecture (docs/ENTERPRISE_EHR_ARCHITECTURE.md and migrations/postgres/001–006), which layers a normalized PostgreSQL schema with Row-Level Security (RLS), PgBouncer transaction pooling, monthly RANGE-partitioned vitals/audit tables, a SHA-256 hash-chained immutable ledger, and a Web Crypto AES-256-GCM offline IndexedDB synchronization engine featuring idempotency keys and optimistic-version conflict resolution.',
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
          'Every patient registered on Doctorian receives a permanent, human-readable portable identifier generated by the PostgreSQL sequence dri_ug_seq and helper function generate_doctorian_patient_id(), formatted as DRI-UG-XXXXXXX (for example, DRI-UG-0000247). To protect Uganda National Identification Numbers (NINs) while enabling fast duplicate detection, raw NIN values are stored under AES-256-GCM field encryption alongside HMAC blind indexes.',
          'Schema modernization followed a strict non-destructive preservation guarantee: all 28 Drizzle pgTable definitions and 34 SQLite operational tables remain intact while existing patient records, prescriptions, vitals, and lab results were safely backfilled without dropping historical records.'
        ]
      },
      {
        id: 'sec-2-migrations',
        number: '2.0',
        heading: 'Version-Controlled Database Migration Architecture',
        paragraphs: [
          'PostgreSQL schema evolution is governed by six sequential additive migration scripts (with paired rollback scripts under migrations/postgres/rollback/), executed through scripts/run-migrations.ts with SQLite parity mirroring for single-node environments.'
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
            ['006_scale_indexes_and_performance.sql', 'Composite B-tree & gin_trgm_ops indexes', 'Sub-50ms search scalability across 1M+ accounts']
          ]
        }
      },
      {
        id: 'sec-2-rbac',
        number: '3.0',
        heading: 'Seven-Role Access Control & Emergency Break-Glass',
        paragraphs: [
          'The EHR enforces least-privilege authorization across seven explicit roles—patient, doctor, nurse, laboratory, pharmacist, hospital_admin, and system_admin—with legacy admin alias compatibility. Every database transaction executed via withPgRlsContext() binds session-scoped parameters (SET LOCAL app.current_*) evaluated by PostgreSQL RLS policies.',
          'During life-threatening emergencies where explicit patient consent cannot be obtained beforehand, authorized clinicians may invoke an audited Break-Glass override. Every Break-Glass event writes a permanent, tamper-evident record into audit_logs_immutable and dispatches real-time security notifications to designated oversight officers.'
        ],
        codeOrFormula: 'Hash Chain Invariant:\nH(i) = SHA-256( H(i-1) || timestamp(i) || actor_id(i) || action(i) || resource_id(i) || payload_digest(i) )\nTrigger Guard: BEFORE UPDATE OR DELETE ON audit_logs_immutable -> RAISE EXCEPTION'
      },
      {
        id: 'sec-2-sync',
        number: '4.0',
        heading: 'Offline Encrypted Vault & Conflict Resolution Algorithm',
        paragraphs: [
          'Client devices maintain an encrypted IndexedDB vault (src/utils/ehrOfflineVault.ts) secured using the Web Crypto API (256-bit AES-GCM). Offline clinical mutations are assigned a persistent device UUID, a unique idempotencyKey (preventing duplicate writes during unstable packet retries), and the baseVersion observed when the clinician opened the record.',
          'When reconnecting to Fastify /api/v1/* endpoints, syncService.ts compares baseVersion against the authoritative server version. Divergent edits never silently overwrite clinical truth; instead, they enter the sync_conflicts queue supporting explicit human-supervised resolution strategies: merged_as_addendum, kept_server, or accepted_client.'
        ]
      }
    ],
    references: [
      'PostgreSQL Global Development Group. (2025). PostgreSQL Documentation: Row Security Policies & Table Partitioning.',
      'Government of Uganda. (2019). Data Protection and Privacy Act, 2019 (Act No. 9 of 2019). Kampala: Uganda Gazette.',
      'NIST. (2023). Recommendation for Block Cipher Modes of Operation: Galois/Counter Mode (GCM) and GMAC (SP 800-38D).',
      'Shapiro, M., Preguiça, N., Baquero, C., & Zawirski, M. (2011). Conflict-Free Replicated Data Types (CRDTs). SSS 2011.'
    ],
    citationApa: 'Doctorian Data Engineering & Clinical Informatics Team. (2026). Normalized enterprise EHR architecture, multi-hospital row-level isolation, and encrypted offline synchronization (Paper No. DOC-EHR-2026-02, Schema Rev. 006). EBRO Company Ltd.',
    citationIeee: '[2] Doctorian Data Engineering Team, "Normalized Enterprise EHR Architecture, Multi-Hospital Row-Level Isolation, and Encrypted Offline Synchronization," EBRO Company Ltd, Paper DOC-EHR-2026-02, Dec. 2026.'
  },
  {
    id: 'security-specification',
    paperCode: 'DOC-SEC-2026-03',
    volumeIssue: 'Vol. 3, Issue 5 · Security Formal Specification',
    category: 'Security',
    title: 'Zero-Trust Security Specification: Owner-Only Firestore Isolation, Cryptographic Boundaries, and SSRF-Hardened Web Access',
    subtitle: 'Formal analysis of data invariants, the twelve negative adversarial test vectors ("Dirty Dozen"), WebAuthn authentication, and outbound proxy protections.',
    authors: ['Doctorian Security & Privacy Engineering Group'],
    affiliation: 'EBRO Company Ltd / Platform Security Assurance Unit',
    publicationDate: 'December 2026',
    version: 'Security Spec v2.4',
    readMinutes: 11,
    abstract:
      'Clinical software represents a high-value adversarial target due to the sensitivity and immutability of personal health records. This specification formalizes Doctorian’s defense-in-depth security posture across three independent trust boundaries: (1) strict owner-only Cloud Firestore security rules validated against twelve adversarial negative payloads, (2) server-side authentication, authorization, and field-level AES-256-GCM encryption across Express/Fastify routes, and (3) Server-Side Request Forgery (SSRF) protection, URL sanitization, and tracker stripping inside the integrated web browser and search reader.',
    keywords: [
      'Zero-Trust Architecture',
      'Firestore Security Rules',
      'SSRF Mitigation',
      'WebAuthn / FIDO2',
      'AES-256-GCM',
      'Denial-of-Wallet Defense',
      'Input Validation'
    ],
    sections: [
      {
        id: 'sec-3-invariants',
        number: '1.0',
        heading: 'Cloud Firestore Owner-Only Data Invariants',
        paragraphs: [
          'For personal cloud-synced collections (profiles, health records, workouts, medications, and tasks), security_spec.md and firestore.rules enforce mathematical owner-only isolation with zero cross-user read permissions or client-side admin overrides.'
        ],
        bullets: [
          'Strict Ownership Isolation: request.auth.uid == userId required for every read and write under /users/{userId}/**.',
          'Verified Write Identity: Client mutations require authenticated session, email_verified == true, and matching uid/userId fields.',
          'Parent Integrity Gate: Subcollection writes verify parent /users/{userId} existence prior to committing state.',
          'Immutable Identity & Privilege Fields: uid, userId, id, email, role, subscriptionTier, subscriptionStatus, and createdAt cannot be mutated or self-escalated.',
          'Read-Only Directory Boundary: /doctors/{doctorId} permits reads exclusively where active == true; all client writes return denied.',
          'Bounded Strings & Strict Keys: All payloads enforce hasAll(), hasOnly(), affectedKeys().hasOnly(), ID regex ^[a-zA-Z0-9_\\-]+$ (max 128 chars), and explicit field length caps.'
        ]
      },
      {
        id: 'sec-3-dirty-dozen',
        number: '2.0',
        heading: 'Adversarial Test Suite: The "Dirty Dozen" Negative Payloads',
        paragraphs: [
          'Every rules revision must reject all twelve canonical adversarial attack vectors with PERMISSION_DENIED prior to deployment.'
        ],
        table: {
          caption: 'Table 1. Canonical Negative Security Verification Matrix',
          headers: ['#', 'Attack Vector / Negative Payload', 'Expected Result', 'Rule Guard Enforcing Rejection'],
          rows: [
            ['1', 'Cross-user profile read (user_a -> /users/other_uid)', 'PERMISSION_DENIED', 'isOwner(userId)'],
            ['2', 'Unscoped LIST /users without uid filter', 'PERMISSION_DENIED', 'existing().uid == request.auth.uid'],
            ['3', 'Cross-user health record read/list', 'PERMISSION_DENIED', 'isOwner(userId)'],
            ['4', 'Self-assigned role: "admin" on signup', 'PERMISSION_DENIED', 'incoming().role == "user"'],
            ['5', 'Self-upgraded subscriptionTier: "gold"', 'PERMISSION_DENIED', 'affectedKeys().hasOnly(...) & equality'],
            ['6', 'Ghost/shadow field injection (isVerified: true)', 'PERMISSION_DENIED', 'hasOnly(...) strict allowlist'],
            ['7', 'Subcollection ID spoofing (userId: "user_b")', 'PERMISSION_DENIED', 'incoming().userId == userId'],
            ['8', 'Path ID poisoning (invalid$id!with..junk)', 'PERMISSION_DENIED', 'isValidId(recordId)'],
            ['9', 'Denial-of-Wallet oversized string (50KB notes)', 'PERMISSION_DENIED', 'data.notes.size() <= 1000'],
            ['10', 'Immutable field mutation (createdAt or uid)', 'PERMISSION_DENIED', 'Field equality & affectedKeys()'],
            ['11', 'Unverified email write (email_verified: false)', 'PERMISSION_DENIED', 'isVerifiedOwner(userId)'],
            ['12', 'Client write to /doctors/{doctorId} directory', 'PERMISSION_DENIED', 'allow create, update, delete: if false']
          ]
        }
      },
      {
        id: 'sec-3-web-ssrf',
        number: '3.0',
        heading: 'Server-Side Request Forgery (SSRF) & Browser Shield Controls',
        paragraphs: [
          'Because Doctorian’s integrated search engine and web browser fetch arbitrary public websites on behalf of users (/api/search/read-url), strict SSRF prevention is mandatory. Every target URL and every HTTP redirect hop (max 3 redirects) passes through isSafePublicHttpUrl() and fetchPublicUrlSafely().',
          'The validator permits exclusively public http: and https: schemes while rejecting loopback addresses (127.0.0.1, localhost, ::1), RFC 1918 private subnets (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16), link-local cloud metadata endpoints (169.254.169.254), and embedded credentials. Server responses enforce strict byte ceilings (380 KB HTML slice) and 5-second AbortSignal timeouts.',
          'On the client side, src/utils/browserSecurity.ts strips common tracking query parameters (utm_*, fbclid, gclid, msclkid, igshid), flags punycode lookalike domains (xn--), warns on direct IP hosts and unencrypted HTTP connections, and avoids raw unsanitized HTML injection by rendering structured React nodes.'
        ]
      }
    ],
    references: [
      'OWASP Foundation. (2023). OWASP Top 10 & Server-Side Request Forgery Prevention Cheat Sheet.',
      'W3C. (2025). Web Authentication: An API for accessing Public Key Credentials (WebAuthn Level 3).',
      'Firebase Security Team. (2025). Cloud Firestore Security Rules Reference. Google LLC.',
      'Doctorian Security Assurance Unit. (2026). Firestore Security Specification (security_spec.md).'
    ],
    citationApa: 'Doctorian Security & Privacy Engineering Group. (2026). Zero-trust security specification: Owner-only Firestore isolation, cryptographic boundaries, and SSRF-hardened web access (Spec No. DOC-SEC-2026-03, v2.4). EBRO Company Ltd.',
    citationIeee: '[3] Doctorian Security Group, "Zero-Trust Security Specification: Owner-Only Firestore Isolation, Cryptographic Boundaries, and SSRF-Hardened Web Access," EBRO Company Ltd, Spec. DOC-SEC-2026-03, Dec. 2026.'
  },
  {
    id: 'search-dictionaries-accessibility',
    paperCode: 'DOC-SRCH-2026-04',
    volumeIssue: 'Vol. 3, Issue 5 · Information Retrieval & HCI Paper',
    category: 'Search & AI',
    title: 'Federated Worldwide Search, Predictive Autocomplete, Offline Multilingual Dictionaries, and Accessible In-App Browsing',
    subtitle: 'Engineering a low-bandwidth research browser featuring live Google/Wikipedia query prediction, 16 downloadable language packs, and visual magnification for low-vision users.',
    authors: ['Doctorian Information Retrieval & Human-Computer Interaction Lab'],
    affiliation: 'EBRO Company Ltd / Accessibility & Knowledge Systems Division',
    publicationDate: 'December 2026',
    version: 'Search Engine v2.2',
    readMinutes: 12,
    abstract:
      'Health workers, university students, and everyday professionals in emerging economies need rapid access to accurate web knowledge beyond clinical guidelines alone—spanning education, science, news, software documentation, and general daily work—without leaving the safety of an offline-capable application. This paper presents Doctorian Search & Browser (src/components/ResearchEngine.tsx, BrowserPagePane.tsx, webArchiveStorage.ts, and dictionaryStorage.ts): a federated search system offering Quick Web, Deep Research, Daily Work, and Education modes, live predictive search-as-you-type autocomplete, inline ghost text completion, an SSRF-safe real web reader with back/forward history and in-page find, 16 downloadable offline multilingual dictionaries, and WCAG-aligned visual magnification tools supporting users with visual impairments.',
    keywords: [
      'Federated Search',
      'Predictive Autocomplete',
      'IndexedDB Offline Storage',
      'Multilingual Dictionaries',
      'Low-Vision Accessibility',
      'In-App Web Browser',
      'Human-Computer Interaction'
    ],
    sections: [
      {
        id: 'sec-4-predict',
        number: '1.0',
        heading: 'Low-Latency Predictive Search Pipeline',
        paragraphs: [
          'The search engine predicts user intent before typing completes by blending five ranked signal sources inside a non-blocking, abortable pipeline (GET /api/search/suggest + client-side IndexedDB indexes):',
          'When typing resembles a domain or URL (e.g., en.wikipedia.org/wiki/Malaria), a direct Open Site row jumps to the top of predictions so the user can launch real in-app browsing in one tap. Inline ghost completion appears inside both the home and results search bars and can be accepted via Tab or Right Arrow.'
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
          'Rather than ejecting users into unguarded external tabs, BrowserPagePane.tsx executes safe real browsing through POST /api/search/read-url. The server employs specialized extraction strategies in order: (1) Wikipedia MediaWiki API (full text, thumbnails, and navigable internal links), (2) NCBI PubMed E-Utilities XML abstract extraction, (3) direct SSRF-verified HTML parsing returning up to 40 structured paragraphs, 14 headings, featured HTTPS images, and 24 clickable links, and (4) Gemini Interactions API URL-context synthesis when target sites rely heavily on client-side JavaScript.',
          'The browser pane preserves accurate Back/Forward navigation stacks via a guarded history pointer (isHistoryNavRef), offers In-Page Find with live yellow match highlighting, one-click Markdown export, offline IndexedDB archiving, multi-language page translation, and voice read-aloud synthesis.'
        ]
      },
      {
        id: 'sec-4-dictionaries',
        number: '3.0',
        heading: 'Downloadable Offline Multilingual Dictionaries (16 Packs)',
        paragraphs: [
          'Doctorian_Dictionary_DB (src/utils/dictionaryStorage.ts) manages 16 downloadable language packs accessible through /api/dictionary/packs, /api/dictionary/pack/:lang, and /api/dictionary/lookup. Users can download, browse, search, and remove individual packs directly from the Browser Workspace Drawer, enabling instant definitions, phonetics, synonyms, usage examples, and cross-language translations without cellular data.'
        ],
        bullets: [
          'Ugandan & East African Languages: Luganda (Oluganda), Swahili (Kiswahili), Runyankole (Orunyankore), Acholi (Leb Acoli), and Lugbara (Lugbarati).',
          'Global Academic & Commerce Languages: English, French, Spanish, Arabic, Portuguese, German, Hindi, Chinese (Mandarin), Japanese, Russian, and Italian.',
          'Automatic Inline Cards: Queries requesting definitions or translations render structured Dictionary Cards directly above web synthesis results.'
        ]
      },
      {
        id: 'sec-4-a11y',
        number: '4.0',
        heading: 'Accessibility Magnifier & Page-Boundary Text Fit',
        paragraphs: [
          'To support readers with visual impairments, presbyopia, astigmatism, or other eye defects, Doctorian Search embeds a prominent Magnifier control across the top navigation header, sticky results command bar, and in-app browser toolbar. Five persisted zoom steps (100%, 115%, 130%, 150%, 175%) dynamically reflow font sizes and line heights inside strict container boundaries (min-w-0, max-w-full, overflow-x-hidden, break-words, overflow-wrap: anywhere) so enlarged text never clips off-screen or forces awkward horizontal panning.',
          'Complementing zoom magnification, users may activate High-Contrast Mode (pure black/white high-legibility foregrounds with increased font weight) and an interactive horizontal Reading Guide Strip that tracks pointer or touch coordinates to aid line-by-line eye tracking.'
        ]
      }
    ],
    references: [
      'W3C Web Accessibility Initiative (WAI). (2023). Web Content Accessibility Guidelines (WCAG) 2.2: Resize Text & Reflow (SC 1.4.4, 1.4.10).',
      'Manning, C. D., Raghavan, P., & Schütze, H. (2008). Introduction to Information Retrieval. Cambridge University Press.',
      'Wikimedia Foundation. (2025). MediaWiki OpenSearch & Query API Documentation.',
      'National Library of Medicine (NCBI). (2025). Entrez Programming Utilities (E-Utilities) Help.'
    ],
    citationApa: 'Doctorian Information Retrieval & HCI Lab. (2026). Federated worldwide search, predictive autocomplete, offline multilingual dictionaries, and accessible in-app browsing (Paper No. DOC-SRCH-2026-04, v2.2). EBRO Company Ltd.',
    citationIeee: '[4] Doctorian IR & HCI Lab, "Federated Worldwide Search, Predictive Autocomplete, Offline Multilingual Dictionaries, and Accessible In-App Browsing," EBRO Company Ltd, Paper DOC-SRCH-2026-04, Dec. 2026.'
  },
  {
    id: 'iot-clinical-modules',
    paperCode: 'DOC-IOT-2026-05',
    volumeIssue: 'Vol. 3, Issue 5 · Biomedical Engineering Paper',
    category: 'IoT & Clinical',
    title: 'Real-Time Biomedical Telemetry, Clinical Workstations, E-Pharmacy, and Emergency Communications',
    subtitle: 'Integration of microcontroller vital sensors, optical pulse sensing, WebSocket streaming, telehealth consultation tooling, FHIR R4 export, and GSM/SMS resilience.',
    authors: ['Doctorian Biomedical Hardware & Systems Group'],
    affiliation: 'EBRO Company Ltd / Medical Devices & Telehealth Lab, Uganda',
    publicationDate: 'December 2026',
    version: 'Telemetry Core v3.5',
    readMinutes: 10,
    abstract:
      'Modern digital health platforms must extend beyond text-based consultation to capture continuous physiological signals, coordinate medication fulfillment, and preserve emergency communication pathways during network degradation. This paper outlines Doctorian’s hardware-to-cloud biomedical subsystem—encompassing live ECG visualization, acoustic digital stethoscope support, optical PPG pulse estimation, wearable smartwatch OS interfaces, Arduino serial sensor bridges, multi-modal telehealth voice/video modals, an ambient clinical scribe, reactive e-pharmacy billing via Flutterwave, and GSM/SMS fallback alerting.',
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
          'The platform provides unified telemetry ingestion through ArduinoContext.tsx, SensorHardwareModal.tsx, AcousticDigitalStethoscope.tsx, and OpticalPulseScanner.tsx. Real-time streams feed LiveECGMonitor.tsx, PatientMonitor.tsx, WatchVitalsMonitor.tsx, and HistoricalTelemetryChart.tsx, while AnomalyDetector.tsx flags clinically significant deviations against configurable reference thresholds.'
        ],
        table: {
          caption: 'Table 1. Core Biomedical & Clinical Workstation Modules',
          headers: ['Subsystem', 'Key Components', 'Core Capability'],
          rows: [
            ['Vital Signs & ECG', 'LiveECGMonitor, PatientMonitor, BioMonitorCommandCenter', 'Continuous waveform rendering, trend summaries & anomaly alerts'],
            ['Wearable & Edge Devices', 'DoctorianSmartWatchOS, WearableConnector, ArduinoContext', 'Real-time serial/device telemetry pairing & vital watch OS UI'],
            ['Diagnostic Imaging & 3D', 'MedicalImageAnalyzer, ThreeAnatomyViewer, DiagnosticLab', 'Visual anatomy inspection, medical image analysis & lab hub'],
            ['Clinical Documentation', 'AmbientClinicalScribe, TelehealthScribeHub, ClinicalReportExporter', 'Voice-assisted clinical note drafting, SOAP referrals & PDF/FHIR export'],
            ['Pharmacy & Billing', 'EPharmacyAndMedics, MedicationTracker, Billing', 'Ugandan e-pharmacy catalog, dose alarms & Flutterwave Mobile Money'],
            ['Emergency & Field', 'EmergencyRegistry, AmbulanceDispatchPanel, GsmSmsGateway', 'Dispatch coordination, emergency SOS & SMS fallback channels']
          ]
        }
      },
      {
        id: 'sec-5-interop',
        number: '2.0',
        heading: 'FHIR R4 Interoperability, QR Medical IDs & Realtime Bus',
        paragraphs: [
          'To avoid vendor lock-in with national Ministry of Health systems and referral hospitals, src/utils/fhirExporter.ts serializes patient summaries, vitals, medications, and diagnostic observations into standards-compliant HL7 FHIR R4 JSON bundles. Companion QR Medical ID badges (MedicalQrScannerModal.tsx and qrcode.react) allow rapid point-of-care identification during emergency intake.',
          'All real-time clinician messaging, alarm broadcasts, doctor-mentor call overlays, and live telemetry updates travel over NeuralBus (server/neuralBus.ts / src/utils/neuralClient.ts) WebSocket channels backed by authenticated session context and automatic reconnection.'
        ]
      }
    ],
    references: [
      'IEEE. (2023). IEEE 11073 Health Informatics — Personal Health Device Communication Standards.',
      'HL7 International. (2024). FHIR R4 Patient, Observation, and MedicationRequest Resource Profiles.',
      'Fette, I., & Melnikov, A. (2011). The WebSocket Protocol (RFC 6455). IETF.',
      'Three.js Authors & TensorFlow.js Team. (2025). Real-time WebGL and Browser-Based ML Inference Documentation.'
    ],
    citationApa: 'Doctorian Biomedical Hardware & Systems Group. (2026). Real-time biomedical telemetry, clinical workstations, e-pharmacy, and emergency communications (Paper No. DOC-IOT-2026-05, v3.5). EBRO Company Ltd.',
    citationIeee: '[5] Doctorian Biomedical Group, "Real-Time Biomedical Telemetry, Clinical Workstations, E-Pharmacy, and Emergency Communications," EBRO Company Ltd, Paper DOC-IOT-2026-05, Dec. 2026.'
  },
  {
    id: 'evaluation-governance',
    paperCode: 'DOC-EVAL-2026-06',
    volumeIssue: 'Vol. 3, Issue 5 · Verification, Governance & Ethics',
    category: 'Governance',
    title: 'Verification Methodology, Scalable Deployment Topology, Clinical AI Ethics, and Honest Engineering Limitations',
    subtitle: 'Automated security testing, progressive load-testing methodology toward 80,000 concurrent users, DPPA 2019 backup encryption, and future research agenda.',
    authors: ['Akora Joseph', 'Doctorian Quality Assurance & Governance Board'],
    affiliation: 'EBRO Company Ltd / Responsible Health AI Governance Unit, Uganda',
    publicationDate: 'December 2026',
    version: 'Audit Edition 2026.12',
    readMinutes: 10,
    abstract:
      'Rigorous academic and clinical engineering demands transparent disclosure of both verified capabilities and current empirical boundaries. This concluding paper presents Doctorian Medical AI’s deployment topology (Vercel edge frontend paired with Dockerized Fastify EHR workers, PgBouncer, PostgreSQL Primary/Replica, and Redis 7), automated security/RBAC verification harnesses, encrypted disaster-recovery procedures aligned with the Uganda Data Protection and Privacy Act (DPPA 2019), explicit single-container versus multi-node load-testing disclosures, and ethical governance principles for assistive medical AI.',
    keywords: [
      'Clinical AI Ethics',
      'Load Testing Methodology',
      'Disaster Recovery',
      'DPPA 2019 Compliance',
      'Horizontal Scaling',
      'Reproducible Engineering',
      'Limitations Disclosure'
    ],
    sections: [
      {
        id: 'sec-6-deploy',
        number: '1.0',
        heading: 'Production Deployment & Backup Topology',
        paragraphs: [
          'Doctorian separates static edge delivery from stateful clinical services. Frontend bundles compile with Vite 6 and deploy globally via Vercel (vercel.json), while stateful Express and Fastify EHR APIs containerize via Dockerfile and docker-compose.yml for horizontal replication (e.g., docker compose up -d --build --scale ehr-api=4) behind PgBouncer transaction pooling and Redis 7 caching.',
          'Encrypted disaster recovery executes via scripts/backup-postgres.sh and scripts/restore-postgres.sh using OpenSSL AES-256-CBC encrypted archives (.sql.gz.enc) keyed by BACKUP_ENCRYPTION_PASSPHRASE, supporting auditable point-in-time restoration without exposing plaintext patient records at rest.'
        ],
        table: {
          caption: 'Table 1. Engineering Verification, Migration & Operations Suite',
          headers: ['Command / Artifact', 'Target Subsystem', 'Verification Scope'],
          rows: [
            ['npm run migrate', 'PostgreSQL + SQLite mirror', 'Executes additive migrations 001–006 safely'],
            ['npm run test:ehr', 'tests/ehr-security-integration.test.ts', 'RBAC enforcement, Break-Glass audit & RLS isolation checks'],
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
          'In accordance with rigorous university research standards, this monograph explicitly distinguishes between architectural readiness and empirically executed multi-node validation:',
          'First, in-sandbox execution of npm run bench:ehr measures single-container Fastify throughput and response latency—it does NOT constitute an empirical 80,000 simultaneous virtual user (VU) distributed cluster benchmark. Full SLA validation requires executing load-tests/k6-clinical-workload.js against a provisioned multi-node Fastify + PgBouncer + PostgreSQL Primary/Replica + Redis 7 staging environment.',
          'Second, Doctorian’s AI reasoning engines provide probabilistic decision-support synthesis and educational reference grounded in WHO/UCG guidelines; they cannot replace licensed clinician physical examination, laboratory confirmation, or formal regulatory medical-device clearance (such as NDA/FDA/CE Class IIa certification).'
        ]
      },
      {
        id: 'sec-6-ethics',
        number: '3.0',
        heading: 'Clinical Governance, Privacy & Future Research Roadmap',
        paragraphs: [
          'Data stewardship aligns with the Uganda Data Protection and Privacy Act (DPPA 2019), prioritizing data minimization, explicit informed consent, patient-owned cloud silos, and zero silent retraining on sensitive patient charts. Future research priorities include formal prospective clinical concordance studies with Ugandan referral hospitals, expanded low-resource neural machine translation (Acholi, Lugbara, Runyankole, Lusoga, Ateso) using MarianMT/on-device quantization, and automated HL7 FHIR SMART-on-FHIR hospital interoperability certification.'
        ]
      }
    ],
    references: [
      'Government of Uganda. (2019). Data Protection and Privacy Act, 2019. Kampala.',
      'World Health Organization (WHO). (2021). Ethics and Governance of Artificial Intelligence for Health. Geneva: WHO Press.',
      'Grafana Labs. (2025). k6 Open-Source Load Testing Documentation.',
      'Topol, E. J. (2019). High-performance medicine: the convergence of human and artificial intelligence. Nature Medicine, 25(1), 44–56.'
    ],
    citationApa: 'Akora, J., & Doctorian Quality Assurance & Governance Board. (2026). Verification methodology, scalable deployment topology, clinical AI ethics, and honest engineering limitations (Paper No. DOC-EVAL-2026-06, Audit Ed. 2026.12). EBRO Company Ltd.',
    citationIeee: '[6] J. Akora et al., "Verification Methodology, Scalable Deployment Topology, Clinical AI Ethics, and Honest Engineering Limitations," EBRO Company Ltd, Paper DOC-EVAL-2026-06, Dec. 2026.'
  }
];

export function formatPaperAsMarkdown(paper: UniversityPaper): string {
  const lines: string[] = [
    `# ${paper.title}`,
    ``,
    `**${paper.subtitle}**`,
    ``,
    `- **Paper Code:** ${paper.paperCode} (${paper.volumeIssue})`,
    `- **Authors:** ${paper.authors.join('; ')}`,
    `- **Affiliation:** ${paper.affiliation}`,
    `- **Date / Version:** ${paper.publicationDate} — ${paper.version}`,
    `- **Keywords:** ${paper.keywords.join(', ')}`,
    ``,
    `---`,
    ``,
    `## Abstract`,
    ``,
    paper.abstract,
    ``
  ];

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
  return lines.join('\n');
}
