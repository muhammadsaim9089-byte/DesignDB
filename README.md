<div align="center">
  <h1>DesignDB</h1>
  <p><b>AI-Powered Relational Database Designer & Interactive ERD Workspace</b></p>
  <p>Natural Language → 3NF Database Schema → Interactive ER Diagrams → Multi-Dialect SQL</p>

  <p>
    <a href="#features">Features</a> •
    <a href="#architecture">Architecture</a> •
    <a href="#getting-started">Getting Started</a> •
    <a href="#tech-stack">Tech Stack</a> •
    <a href="docs/FEATURES.md">Feature Guide</a>
  </p>
</div>

---

## 🌟 Overview

**DesignDB** is a web-based database engineering workspace and Entity-Relationship Diagram (ERD) designer that transforms plain-English requirements into **3NF-normalized** schemas, interactive visual diagrams, and production-ready DDL.

Describe a system in natural language, write code directly in a synchronized **DBML** editor, or import existing schemas—then inspect and edit tables visually on the canvas, audit your architecture, run live SQL queries against seeded sample data inside an in-browser WebAssembly SQLite sandbox, and export to **9 SQL dialects** or documentation.

## ✨ Features

- **AI Schema Generation & Assistant**: Describe requirements in plain English (powered by Groq `openai/gpt-oss-120b` + deterministic validation/3NF normalization), or ask the docked AI assistant for schema edits reviewed as inline DBML diffs before applying.
- **Two-Way Canvas ⇄ DBML Sync**: Interactive React Flow canvas (crow's-foot notation, semantic zoom, hub-connection collapsing, table groups, sticky notes, data lineage, 6 auto-layout algorithms) synchronized bidirectionally with a CodeMirror 6 DBML editor.
- **In-Browser SQL Playground**: Built-in WebAssembly SQLite engine (`sql.js` in a Web Worker) compiled directly from your diagram, seeded with foreign-key-consistent sample rows, schema-aware autocomplete, and tabular query results.
- **8-Rule Architecture Audit & Auto-Fix**: Deterministic checks for missing primary keys, FK type mismatches, 1NF repeating groups, 3NF transitive dependencies, unindexed foreign keys, undeclared relationships, timestamps, and naming consistency—with one-click auto-fixes.
- **Broad Import & 9-Dialect Export**:
  - **Import**: DBML, SQL DDL (PostgreSQL, MySQL/MariaDB, SQL Server, Oracle, SQLite, Snowflake, BigQuery, Redshift, Databricks), Prisma, Django, Rails `schema.rb`, Mermaid `erDiagram`, CSV/TSV, JSON, SQLite `.db` files, and live PostgreSQL/MySQL introspection.
  - **Export**: SQL DDL across 9 dialects, MongoDB JSON-Schema validators, DBML, JSON, Mermaid, PNG, SVG, PDF, HTML/Markdown docs, and CSV sample data.
- **Sharing, Publishing & Versioning**: Workspace dashboard, 28 built-in templates, IndexedDB version history with live read-only previews, AES-256-GCM encrypted share links, `/embed` snippets, and published `/share/<slug>` pages.
- **API Rate Limiting & Caching**: Sliding-window rate limiting with progressive penalties, multi-tier TTL/LRU server caching, and ETag / `304 Not Modified` responses.

See **[docs/FEATURES.md](docs/FEATURES.md)** for the full feature map, **[docs/DASHBOARD.md](docs/DASHBOARD.md)** for workspace dashboard notes, and **[docs/SQL_PLAYGROUND.md](docs/SQL_PLAYGROUND.md)** for playground architecture.

## 🏗️ Architecture

1. **Frontend Workspace (`frontend/src/app`, `frontend/src/components`)**: Next.js 14 App Router UI with a unified framework-free `DiagramModel`, React Flow canvas, CodeMirror 6 editors, and Web Worker SQL sandbox.
2. **Deterministic Schema Engine (`frontend/src/lib`)**: Custom TypeScript DBML parser/serializer, 1NF/2NF/3NF normalizer, cross-dialect SQL parser/exporter, layout algorithms, and architecture auditor.
3. **API Routes & Persistence (`frontend/src/app/api`, `frontend/prisma`)**: Next.js Node.js route handlers for AI generation/edits, project persistence (Prisma + Neon PostgreSQL), published shares, format conversion, and live DB introspection.
4. **Pipeline Directives & Scripts (`directives/`, `execution/`)**: Markdown SOPs and standalone TypeScript execution scripts for schema analysis, normalization, Mermaid generation, and SQL export.

## 🚀 Getting Started

### Prerequisites

- **Node.js** (v18+)
- **npm**
- A **Groq API key** (optional — only needed for AI schema generation and the AI chat assistant; visual modeling, DBML, import/export, audit, and the SQL playground all work without it)

### Installation

1. Clone the repository
   ```bash
   git clone https://github.com/muhammadsaim9089-byte/DesignDB.git
   cd DesignDB
   ```

2. Install dependencies and create the environment file
   ```bash
   cd frontend
   npm install
   cp .env.example .env
   ```
   In Windows PowerShell, use `Copy-Item .env.example .env` instead of `cp`.

3. Configure `frontend/.env`
   Set `DATABASE_URL` to your pooled Neon PostgreSQL connection string and `DIRECT_URL` to its direct connection string. Set `GROQ_API_KEY` to enable AI features.

4. Generate Prisma Client and apply database migrations
   ```bash
   npx prisma generate
   npm run db:deploy
   ```

5. Start the development server
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

6. Run the test suite
   ```bash
   npm test
   ```

## 🛠️ Tech Stack

- **Framework & Language**: Next.js 14 (App Router), React 18, TypeScript
- **Canvas & Code Editing**: React Flow (`@xyflow/react`), `dagre`, CodeMirror 6 (`@codemirror/*`), Tailwind CSS, Radix UI, Lucide Icons, Motion, Three.js / Vanta.js
- **AI Integration**: Groq SDK (`groq-sdk`, `openai/gpt-oss-120b`), Zod validation
- **Database & In-Browser SQL**: Prisma ORM (`@prisma/client` + Neon PostgreSQL), `sql.js` (WebAssembly SQLite), `pg` & `mysql2` (optional read-only catalog introspection)
- **Testing**: Node.js test runner via `tsx --test`

## 📄 License

Licensed under the MIT License.
