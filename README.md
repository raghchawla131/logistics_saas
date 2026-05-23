# DockFlow (Internal Code: Project LogiMail)

A specialized B2B vertical SaaS platform built to eliminate email chaos, reduce memory load, and prevent expensive shipping delays for logistics operations and freight forwarding teams.

---

## 📌 The Problem
Logistics client coordinators and freight forwarders run multi-million dollar global operations almost entirely out of messy, high-volume email inboxes. A typical coordinator manages roughly 50+ active shipments concurrently, communicating across separate, unlinked threads with buyers, customs brokers, warehouse managers, and carriers.

### Key Operational Friction Points:
* **Inbox Fragmentation:** Information regarding a single shipment is scattered across dozens of individual email threads, making tracking impossible at a glance.
* **Cognitive Follow-Up Load:** Coordinators must manually remember who has replied, who hasn't, and which documents (such as Bills of Lading or Customs Clearances) are missing.
* **Severe Financial Risk:** If a follow-up email is missed and cargo paperwork is delayed, a container sits idle at a port, racking up severe demurrage and storage penalties (often thousands of rupees per day).

---

## 🚀 The Solution
**DockFlow** acts as an automated "Logistics Command Center" that sits cleanly on top of existing enterprise email clients (Microsoft Outlook / Gmail). It parses, categorizes, and automates tracking without forcing the coordinator to change their native workflow.

### Core Architecture Capabilities:
1. **Historical Deep Sync:** On onboarding, the application securely syncs historical emails (last 30-60 days) via graph APIs to map out currently active shipments.
2. **Deterministic & Semantic Grouping:** The backend utilizes regex matching and lightweight language model APIs to extract unique identifiers (Container Numbers, Bill of Lading codes, or PO numbers) to automatically bundle fragmented threads into a single, centralized "Container Progress Card."
3. **Automated Status Gap Detection:** The system monitors active timelines. If a critical workflow event stops progressing (e.g., Cargo has arrived at port, but no clearance reply has been received within 24 hours), the container card is automatically flagged as **High Risk**.
4. **One-Click Follow-Up Drafts:** For flagged shipments, the platform auto-generates context-aware, professional email follow-ups. The coordinator simply reviews the text in their browser dashboard and hits "Approve & Send" to push it through their native mail server.

---

## 🛠️ Technology Stack

### Frontend
* **Framework:** React.js (Bootstrapped via Vite for blazing-fast hot reloads)
* **Styling:** Tailwind CSS v4 (Utility-first, CSS-configured custom semantic themes)
* **Icons:** Lucide React

### Backend (Planned MVP Target)
* **API Framework:** Node.js/Express OR Python FastAPI
* **Database:** PostgreSQL (via Supabase) or MongoDB Atlas for structured container logging
* **Third-Party Integrations:** Microsoft Graph API / Gmail API via secure OAuth 2.0 Webhooks
* **AI Processing Intelligence:** OpenAI API (`gpt-4o-mini`) or Anthropic API (`clafe-3.5-haiku`) for rapid, cost-effective JSON schema extractions

---

## 📋 MVP Operational Milestones

* [x] **Milestone 1:** Front-End UI Architecture, Layout, and Tailwind v4 Engine configuration.
* [ ] **Milestone 2:** OAuth 2.0 Integration & Secure Multi-Day Email Inbox Historical Fetch Pipeline.
* [ ] **Milestone 3:** LLM-Powered Information Extraction, Regular Expression Matching, and Kanban State Engine.
* [ ] **Milestone 4:** Webhook Event Listener setup for live incoming mail synchronization.
* [ ] **Milestone 5:** Automation Draft Composer & Outgoing Send API Integrations.