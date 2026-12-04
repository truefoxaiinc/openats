# Resume templates

Repository directory for resume template assets and design specifications.

The existing runtime registry is `src/lib/resume-studio-templates.ts`, with Classic, Modern, Executive and Graduate styles. Export rendering remains in `src/server/resume-studio-export.ts`.

Add future template assets here with a unique identifier, licensing information and rendering instructions. Keep candidate information in the existing backend; never commit personal resumes or sample candidate records. Register and test any new runtime template before exposing it in the candidate portal.

This directory does not change runtime behavior or introduce additional template definitions.
