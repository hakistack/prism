//! Search kernels.
//!
//! Two consumers, two modules:
//!
//! - `fuzzy` — bitap / `nucleo-matcher` ranked search for `hk-command-palette`
//!   and `hk-select`. See `docs/architecture/rust-engine/command-palette.md`.
//! - `pdf` — substring + offset-map search across pre-extracted page text for
//!   `hk-pdf-viewer`. See `docs/architecture/rust-engine/pdf-viewer-pdfjs-era.md`.
//!
//! Both share `engine-core` primitives (string folding, `memmem`, FxHash).

pub mod fuzzy;
pub mod pdf;
