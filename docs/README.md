# LendLoop documentation

Organised loosely along the [Diátaxis](https://diataxis.fr/) framework:

| Type | Document | Use it when you want to… |
| --- | --- | --- |
| Tutorial | [README → Quick start](../README.md#quick-start) | run the app for the first time |
| How-to | [CONTRIBUTING.md](../CONTRIBUTING.md) | set up a dev environment, run checks, add a migration |
| How-to | [PUSHING.md](../PUSHING.md) | publish this repo under your GitHub account |
| Reference | [API.md](API.md) · [openapi.yaml](openapi.yaml) | look up endpoints, status codes, payloads |
| Reference | [DATABASE.md](DATABASE.md) | understand tables, constraints and indexes (ERD) |
| Explanation | [ARCHITECTURE.md](ARCHITECTURE.md) | see how the system fits together (C4, DFD, sequences, state machine) |
| Explanation | [adr/](adr/) | understand why key decisions were made |

Diagram sources live in [`diagrams/`](diagrams/) as Mermaid (`.mmd`) with rendered SVGs
next to them. GitHub renders the Mermaid blocks inside the Markdown files directly.
To re-render the SVGs:

```bash
npx -p @mermaid-js/mermaid-cli mmdc -i docs/diagrams/erd.mmd -o docs/diagrams/erd.svg -b white -t neutral
```
