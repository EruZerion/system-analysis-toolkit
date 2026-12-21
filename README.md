# System Analysis Toolkit

A zero-dependency Node.js toolkit for information-system analysis and design. It keeps requirements, actors, use cases and an entity relationship diagram in one versioned JSON document, scores the completeness of your analysis, and exports professional Markdown documents.

Built for students and engineers who want a lightweight, offline, scriptable companion for system analysis coursework or early project discovery.

## 📸 Preview

![Preview](./docs/preview-system-analysis-toolkit.png)

*Keluaran nyata dari `node bin/cli.js add-req … check` (CLI `sat`).*

## Features

- **Requirements management** - CRUD for functional and non-functional requirements with MoSCoW priority, lifecycle status and an owning actor.
- **Use case modelling** - actors, preconditions, main flow, alternate flows and links back to requirement ids.
- **ERD modelling** - entities with typed attributes (`pk`, `fk`, `nullable`) and relations with `1:1`, `1:N` or `N:M` cardinality, validated on write.
- **Analysis checklist** - a transparent weighted score (0-100) with a letter grade for requirements, use cases and ERD completeness.
- **Markdown export** - a full project document plus per-template exports (`requirements`, `usecase`, `erd`, `project-doc`).
- **Atomic persistence** - writes go through a temporary file and a rename, so a crash never corrupts your data.
- **Zero dependencies** - only the Node.js standard library. Works fully offline.
- **ES modules** - usable both as a CLI and as a library.

## Tech Stack

| Layer | Choice |
| --- | --- |
| Runtime | Node.js >= 20 (ES modules) |
| Language | JavaScript (no build step) |
| Persistence | Plain JSON, versioned schema |
| CLI parsing | Hand-rolled argument parser (no dependencies) |
| Testing | `node:test` + `node:assert` |
| Templates | Markdown with `{{placeholder}}` tokens |

## Installation

Requires **Node.js 20 or newer**.

```bash
git clone https://github.com/EruZerion/system-analysis-toolkit.git
cd system-analysis-toolkit
```

There is nothing to install. Run the CLI directly:

```bash
node bin/cli.js --help
```

Or link it globally to get the `sat` command:

```bash
npm link
sat --help
```

As a library:

```js
import { createEmptyStore, addRequirement, exportProjectDocument } from './src/index.js';
```

## Usage

All commands accept `--data <dir>` to point at a specific data directory.

### `init`

Create a new project document.

```bash
sat init --name "Library System" --description "Borrowing and returns"
```

### `add-req`

Add a requirement. `--type` is `functional` or `non-functional`, `--priority` is `must`, `should`, `could` or `wont`, and `--status` is `draft`, `approved`, `in-progress`, `done` or `rejected`.

```bash
sat add-req \
  --title "Members can borrow books" \
  --description "A member can borrow available copies" \
  --type functional \
  --priority must \
  --status approved \
  --actor Member
```

### `list`

List everything, or filter with `--type req|usecase|actor|entity|relation`.

```bash
sat list
sat list --type req
```

### `add-usecase`

Add a use case. The actor is created automatically when it does not exist yet. Repeat `--main-flow`, `--alt-flow`, `--precondition` and `--req` for multiple values.

```bash
sat add-usecase \
  --title "Borrow a book" \
  --actor Member \
  --main-flow "Scan the book barcode" \
  --main-flow "Confirm the loan" \
  --alt-flow "Book is already on loan" \
  --precondition "Member is registered" \
  --req REQ-001
```

### `add-entity`

Add an ERD entity. Attributes use `name:type[:flags]`, where flags can be `pk`, `fk`, `nullable`, `not-null` or `required`.

```bash
sat add-entity --name Book \
  --attr "id:integer:pk" \
  --attr "title:string:not-null" \
  --attr "author_id:integer:fk"
```

### `add-relation`

Connect two entities with a cardinality of `1:1`, `1:N` or `N:M`.

```bash
sat add-relation --from Loan --to Book --cardinality N:M --label contains
```

### `check`

Score the analysis checklist.

```bash
sat check
# Analysis checklist: 86/100 (grade B) - 12/14 checks passed
```

### `export-md`

Export a template (`requirements`, `usecase`, `erd`, `project-doc`) to stdout or a file. `project-doc` is the default.

```bash
sat export-md --template project-doc --out docs/analysis.md
sat export-md --template requirements
```

## Project Structure

```text
system-analysis-toolkit/
├── bin/
│   └── cli.js              # CLI entry point (sat)
├── src/
│   ├── index.js           # public library entry point
│   ├── store.js           # JSON persistence, schema versioning, atomic writes
│   ├── requirements.js    # requirement CRUD and validation
│   ├── usecases.js        # actors and use cases
│   ├── erd.js             # entities, relations and ERD validation
│   ├── checklist.js       # weighted analysis completeness score
│   ├── export.js          # Markdown rendering and template export
│   └── utils.js           # internal helpers (ids, list normalisation)
├── templates/
│   ├── requirements.md
│   ├── usecase.md
│   ├── erd.md
│   └── project-doc.md
├── test/
│   ├── store.test.js
│   ├── requirements.test.js
│   ├── usecases.test.js
│   ├── erd.test.js
│   ├── export.test.js
│   ├── checklist.test.js
│   └── cli.test.js        # CLI smoke test (spawns a child process)
├── package.json
├── README.md
├── LICENSE
├── CONTRIBUTING.md
├── SECURITY.md
└── CODE_OF_CONDUCT.md
```

## Data Model

The store is one JSON file (`project.json`) inside the data directory:

```json
{
  "schemaVersion": 1,
  "project": { "name": "Library System", "description": "" },
  "requirements": [
    {
      "id": "REQ-001",
      "title": "Members can borrow books",
      "description": "",
      "type": "functional",
      "priority": "must",
      "status": "approved",
      "actor": "Member"
    }
  ],
  "actors": [{ "id": "ACT-001", "name": "Member", "description": "" }],
  "useCases": [
    {
      "id": "UC-001",
      "title": "Borrow a book",
      "description": "",
      "actor": "Member",
      "preconditions": ["Member is registered"],
      "mainFlow": ["Scan the book barcode", "Confirm the loan"],
      "alternateFlows": ["Book is already on loan"],
      "requirementIds": ["REQ-001"]
    }
  ],
  "entities": [
    {
      "id": "ENT-001",
      "name": "Book",
      "attributes": [
        { "name": "id", "type": "integer", "pk": true, "fk": false, "nullable": true },
        { "name": "title", "type": "string", "pk": false, "fk": false, "nullable": false }
      ]
    }
  ],
  "relations": [
    { "id": "REL-001", "from": "Loan", "to": "Book", "cardinality": "N:M", "label": "contains" }
  ]
}
```

Ids are sequential per collection (`REQ-001`, `ACT-001`, `UC-001`, `ENT-001`, `REL-001`) and remain stable after deletions. Documents without a schema version are migrated to version 1 on load; documents from a newer schema are rejected with a clear error.

## Configuration

| Setting | Default | Description |
| --- | --- | --- |
| Data directory | `./data` | Where `project.json` is stored. Override with `--data <dir>` or the `SAT_DATA_DIR` environment variable. |
| Schema version | `1` | Stored in the document as `schemaVersion`. |

```bash
SAT_DATA_DIR=~/analysis/library sat list
sat list --data ./my-project
```

The data directory is created on first write. Nothing else is configured and no network access is ever performed.

## Testing

The test suite uses the built-in Node.js test runner, with one file per module plus a CLI smoke test that spawns the CLI against a temporary directory.

```bash
node --test
# or
npm test
```

No test dependencies are required.

## Roadmap

- [ ] HTML and PDF export in addition to Markdown
- [ ] Import from CSV / Markdown tables
- [ ] Interactive use case diagram (PlantUML / Mermaid) output
- [ ] Requirement traceability matrix export
- [ ] Data dictionary export for the ERD
- [ ] Optional JSON Schema for editor autocompletion

## License

Released under the MIT License. Copyright (c) 2026 EruZerion. See [LICENSE](./LICENSE).
