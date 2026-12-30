//! Tree component kernels.
//!
//! See `docs/architecture/rust-engine/tree.md`
//! for the full design. The kernels compose `engine_core::arena::TreeArena`
//! and `engine_core::bitset::Bitset` into the four operations the JS tree
//! component needs: filter, flatten, select-descendants, cascade-up.
//!
//! Module status:
//!
//! - **Phase 1** ✓ `dataset`, `filter`, `flatten`, `cascade`
//! - **Phase 2** TODO TS bridge + wire into `<hk-tree>` component

pub mod cascade;
pub mod dataset;
pub mod filter;
pub mod flatten;

pub use cascade::{NodeState, cascade_up, select_descendants};
pub use dataset::TreeDataset;
pub use filter::{FilterMode, FilterSpec, filter};
pub use flatten::{FlatRow, flatten};
