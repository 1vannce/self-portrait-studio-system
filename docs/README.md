# Project Documentation

| Document | Purpose |
| --- | --- |
| [Project structure guide](./PROJECT_STRUCTURE.md) | Plain-language, folder-by-folder tour of the repository |
| [Studio booking system ERD](./STUDIO-BOOKING-SYSTEM-ERD.md) | Source of truth for tables, allowed values, status lifecycle, and business rules |
| [Glossary](../GLOSSARY.md) | Shared domain terms used in code, UI, and docs |
| [Implementation phases checklist](./IMPLEMENTATION_PHASES.md) | Chronological entity checklist with dependencies and business rules |
| [Architecture](./ARCHITECTURE.md) | System boundaries, directories, data flow, and integration roles |
| [Agent instructions](./AGENT_INSTRUCTIONS.md) | Required implementation and review rules for coding agents |
| [AI prompt library](../prompt/README.md) | Reusable briefs for AI-assisted features, fixes, migrations, integrations, UI work, and reviews |
| [Prompt-template redirect](./PROMPT_TEMPLATE.md) | Compatibility link to the AI prompt library |

Keep these documents aligned with the implementation. When a change alters a
boundary, data model, security policy, or integration contract, update the
relevant documentation in the same change.
