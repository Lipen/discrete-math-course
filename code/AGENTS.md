# AGENTS.md -- code/ (Rust study crates)

Rust workspace of self-contained study crates, one per discrete-math topic.
Each crate is a library, unit tests, and runnable examples a student works through on their own.

## Self-containment

- Crates are independent samples: no imports, no links, no cross-references between crates.
- No crate mentions the book, lectures, or the course in any README, doc comment, or example.
- References are one-way: the book may point a reader to a crate when the chapter matches it well, but crates never point back.
- Each crate explains its topic from first principles, as if it were the only source: definitions, the model, and the key results in self-contained terms.
- Theory is covered at the level of what the crate provides -- an overview, not a textbook.

## Language

- Everything in `code/` is English: identifiers, comments, doc comments, example output, READMEs.
  No Russian in `.rs` files.
- Doc comments: `///` for items, `//!` for modules.
  One sentence per line.
- Every public item gets a `///` comment; modules get `//!` with a brief explanation and, where useful, a doc-test example.
- Dashes in `.rs` text: ASCII `--` (or `-` or a colon), never `---` (Typst markup) and never `—` (U+2014).
  Prefer rewording over a dash.
- Avoid semicolons in prose and in printed output.
- Formulas in `.rs` text go in backticks: `a ≡ b (mod n)`.
- No filler comments: don't restate the code, don't narrate the obvious.

## Markdown (README.md, README.ru.md)

- Prose em-dash is `—` (U+2014), never `---` (that is a table separator or horizontal rule in markdown).
  Table separator rows keep `---`.
- One sentence per line, no word wrap.
- Tables are aligned: pads the pipes to equal width, separator `| --- | --- |`.
- Formulas use Katex: `$...$` inline, `$$...$$` display for the important ones.
- README commands run from the crate folder: `cargo run --example <name>`, never `-p <crate>`.
- No "hand-rolled", "from scratch", "written by hand" -- describe what the code does concretely.

## Crate layout

Every crate follows the same shape:

```
<crate>/
├── Cargo.toml
├── README.md            # guide: quick start, idea, API, demos
├── README.ru.md         # Russian version of the guide
├── assets/              # one diagram for the README
├── src/
│   └── lib.rs           # library entry point
└── examples/            # runnable demos, one idea each
```

## Conventions

- One crate = one topic; crates are independent (no intra-workspace dependencies).
- Dependencies: keep crates zero-dependency by default; add one only when it clearly pays off.
  Each crate must build, test, and run on its own.
- Teaching style: simple and transparent over clever.
  No generics or trait machinery where a plain type works; public fields are fine; algorithms are short and readable; doc comments explain the idea, not just the signature.
- Tests: unit tests next to the model they exercise, integration tests in `tests/`.
- Examples print their inputs, steps, and results; visualization examples write files (e.g. into a temp dir) and print absolute paths instead of dumping output to the terminal.

## Workflow

```bash
cargo build --workspace
cargo test --workspace
cargo clippy --workspace --all-targets   # must stay warning-free
cargo fmt -p <crate>                      # keep formatting clean
cargo run --example <name>                # from the crate folder
```
