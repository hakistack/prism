import { ChevronFirst, ChevronLast, ChevronLeft, ChevronRight } from '../icons.js';
import { For, Show } from 'solid-js';

import { useUi } from '../config/UiProvider.jsx';
import { pageNumbers } from './engine.js';

const navName = (pagination: string, label: string | undefined) => (label ? `${pagination}: ${label}` : pagination);

const DEFAULT_SIZES = [10, 20, 50] as const;

function PageSize(props: { value: number; options?: readonly number[]; disabled?: boolean; onChange?: (size: number) => void }) {
  const ui = useUi();
  const sizes = () => [...new Set([...(props.options ?? DEFAULT_SIZES), props.value])].sort((a, b) => a - b);
  return (
    <Show when={props.onChange}>
      {(onChange) => (
        <label class="flex items-center gap-2 text-sm">
          <span class="text-base-content-muted">{ui.labels.itemsPerPage}</span>
          <select
            class="select select-sm w-auto"
            value={props.value}
            disabled={props.disabled}
            onChange={(event) => onChange()(Number(event.currentTarget.value))}
          >
            <For each={sizes()}>{(size) => <option value={size}>{size}</option>}</For>
          </select>
        </label>
      )}
    </Show>
  );
}

export interface PagerProps {
  page: number;
  pageSize: number;
  total: number;
  pageSizeOptions?: readonly number[];
  disabled?: boolean;
  /** What is paged, to tell apart several pagers on a page. */
  label?: string;
  /** Previous / next with "Page 2 of 5" instead of numbers. */
  compact?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange?: (size: number) => void;
}

/** Numbered pagination with range text and page size. */
export function Pager(props: PagerProps) {
  const ui = useUi();
  const pages = () => Math.max(1, Math.ceil(props.total / props.pageSize));
  const from = () => (props.total ? (props.page - 1) * props.pageSize + 1 : 0);
  const to = () => Math.min(props.page * props.pageSize, props.total);
  const Step = (step: { to: number; label: string; icon: typeof ChevronLeft; disabled: boolean }) => (
    <button
      type="button"
      class="btn btn-sm btn-ghost btn-square"
      aria-label={step.label}
      title={step.label}
      disabled={step.disabled || props.disabled}
      onClick={() => props.onPageChange(step.to)}
    >
      <step.icon size={16} aria-hidden="true" />
    </button>
  );

  return (
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-base-content-muted text-sm tabular-nums">{ui.labels.rangeOfTotal(from(), to(), props.total)}</p>
      <div class="flex flex-wrap items-center gap-3">
        <PageSize value={props.pageSize} options={props.pageSizeOptions} disabled={props.disabled} onChange={props.onPageSizeChange} />
        <nav aria-label={navName(ui.labels.pagination, props.label)} class="flex items-center gap-1">
          <Step to={1} label={ui.labels.firstPage} icon={ChevronFirst} disabled={props.page <= 1} />
          <Step to={props.page - 1} label={ui.labels.previousPage} icon={ChevronLeft} disabled={props.page <= 1} />
          <Show
            when={!props.compact}
            fallback={
              <span class="px-2 text-sm tabular-nums" aria-current="page">
                {ui.labels.pageOfTotal(props.page, pages())}
              </span>
            }
          >
            <For each={pageNumbers(props.page, pages())} keyed={false}>
              {(item) => (
                <Show when={item() !== '…'} fallback={<span class="text-base-content-muted px-1">…</span>}>
                  <button
                    type="button"
                    class={['btn btn-sm btn-square tabular-nums', item() === props.page ? 'btn-primary' : 'btn-ghost']}
                    // The current page is named by its visible number (WCAG 2.5.3).
                    aria-label={item() === props.page ? undefined : ui.labels.goToPage(Number(item()))}
                    aria-current={item() === props.page ? 'page' : undefined}
                    disabled={props.disabled}
                    onClick={() => item() !== props.page && props.onPageChange(Number(item()))}
                  >
                    {item()}
                  </button>
                </Show>
              )}
            </For>
          </Show>
          <Step to={props.page + 1} label={ui.labels.nextPage} icon={ChevronRight} disabled={props.page >= pages()} />
          <Step to={pages()} label={ui.labels.lastPage} icon={ChevronLast} disabled={props.page >= pages()} />
        </nav>
      </div>
    </div>
  );
}

export interface CursorPagerProps {
  pageSize: number;
  hasPrevious: boolean;
  hasNext: boolean;
  pageSizeOptions?: readonly number[];
  disabled?: boolean;
  /** What is paged, to tell apart several pagers on a page. */
  label?: string;
  onPrevious: () => void;
  onNext: () => void;
  onPageSizeChange?: (size: number) => void;
}

/** Previous / next, for APIs that page by cursor. */
export function CursorPager(props: CursorPagerProps) {
  const ui = useUi();
  return (
    <div class="flex flex-wrap items-center justify-end gap-3">
      <PageSize value={props.pageSize} options={props.pageSizeOptions} disabled={props.disabled} onChange={props.onPageSizeChange} />
      <nav aria-label={navName(ui.labels.pagination, props.label)} class="flex items-center gap-2">
        <button type="button" class="btn btn-sm" disabled={!props.hasPrevious || props.disabled} onClick={() => props.onPrevious()}>
          <ChevronLeft size={16} aria-hidden="true" />
          {ui.labels.previous}
        </button>
        <button type="button" class="btn btn-sm" disabled={!props.hasNext || props.disabled} onClick={() => props.onNext()}>
          {ui.labels.next}
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </nav>
    </div>
  );
}
