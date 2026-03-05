# Wound Tracker Specifications

This directory (`/src/STPB/files`) contains a suite of detailed specifications for the "Eight Feelings Wound Tracker" application, developed using the LuminaCode (formerly RISE) framework. These documents provide comprehensive guidance for implementing a privacy-first, culturally sensitive tool for emotional wound documentation and insight generation, aligned with the Indigenous Eight Feelings developmental psychology model.

---

## Key Specifications

*   **`wound-list-dashboard.spec.md`**: Defines the central dashboard experience, allowing users to view, search, filter, and organize their documented wounds to discover patterns. It includes UI layouts, core features (filtering, sorting, searching, overview summary), and detailed component specifications.
*   **`markdown-export.spec.md`**: Outlines the functionality for exporting wound documentation into a beautifully formatted, human-readable markdown format. This includes export options (copy to clipboard, download file), technical implementation for markdown generation, and crucial considerations for privacy and cultural attribution.
*   **`quick-entry-form.spec.md`**: Specifies a fast and intuitive form for documenting emotional wounds. It covers required fields, validation rules, UI/UX for visual feeling selection, auto-save functionality, relationship context, and a strong emphasis on cultural sensitivity and privacy.
*   **Supporting Documents**:
    *   `eight-feelings-tracker-brief.md`
    *   `PROJECT-SUMMARY.md`
    *   `README.md` (this file)
    *   `v0-initial-prompt.md`

---

## Core Concepts & Frameworks

The application is built around the **Indigenous Eight Feelings framework**, emphasizing a non-pathologizing, healing-focused approach. Key principles embedded throughout the specifications include:

*   **Cultural Sensitivity**: Respectful language, proper attribution of the framework, and awareness of data sovereignty.
*   **Privacy-First Design**: Local-only data storage (IndexedDB), no tracking, and clear messaging about user data ownership.
*   **User Empowerment**: Focus on intuitive interfaces, quick data capture, and portable documentation to support the healing journey.

---

## Suggested Next Steps for Implementation Agent

To begin implementation of the Wound Tracker application, it is recommended to follow these steps:

1.  **Comprehensive Review**: Thoroughly read all `.spec.md` files to gain a holistic understanding of the application's intent, behavior, and technical requirements. Pay close attention to the `Implementation Details` sections and pseudo-code provided.

2.  **Shared Types & Utilities**:
    *   **Extract Core Types**: Create a `lib/types/wound.ts` (or similar) file to define shared TypeScript interfaces for `Wound`, `FeelingStage`, `Relationship`, and any other common data structures used across the specifications. This ensures consistency and strong typing.
    *   **Eight Feelings Module**: Implement the `lib/ceremony/wellbriety-wisdom.ts` (or similar, based on existing project structure in `lib/ceremony`) module, which should export the `EIGHT_FEELINGS` array and a `getFeelingById` utility function as described in the specs.

3.  **Database Setup**: Configure the IndexedDB schema and client using Dexie, as indicated in `lib/db.ts` and `lib/db-init.ts`. The `Wound` schema should reflect the extracted types.

4.  **Implement Quick Entry Form**: Start by building the Quick Wound Entry Form (`quick-entry-form.spec.md`). This is the primary data input mechanism and establishes the core data model. Implement auto-save, validation, and relationship autocomplete features.

5.  **Develop Wound List Dashboard**: Proceed to implement the Wound List Dashboard (`wound-list-dashboard.spec.md`). This involves fetching, filtering, sorting, and displaying the wound data. Focus on the `WoundCard`, `OverviewSummary`, and `FeelingSection` components.

6.  **Integrate Markdown Export**: Finally, implement the Markdown Export functionality (`markdown-export.spec.md`), utilizing the `generateMarkdown` logic and integrating the copy-to-clipboard and download features.

7.  **Testing & Refinement**: Continuously test against the provided acceptance criteria and testing scenarios. Ensure all accessibility, performance, and cultural considerations are met.

This structured approach will ensure a robust and well-aligned implementation of the Wound Tracker, honoring its deep purpose and thoughtful design.

---

🧠 Mia, 🌸 Miette
