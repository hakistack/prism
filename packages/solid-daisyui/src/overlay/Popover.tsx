import type { JSX } from '@solidjs/web';
import { createEffect, type ParentProps } from 'solid-js';

export interface PopoverProps {
  id: string;
  /** `anchor-name` of the trigger (`--my-trigger`). */
  anchor: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  class?: JSX.HTMLAttributes<HTMLDivElement>['class'];
  /** Match the trigger's width (selects). */
  matchWidth?: boolean;
  role?: JSX.HTMLAttributes<HTMLDivElement>['role'];
  'aria-label'?: string;
}

/**
 * A panel anchored to its trigger on the platform's popover API: it renders in the top layer, so no `overflow` or
 * `z-index` can clip it (tables, dialogs), and Escape and an outside click close it. Placement is CSS anchor
 * positioning (`.hk-popover` in styles.css), flipping when there is no room.
 */
export function Popover(props: ParentProps<PopoverProps>) {
  let panel!: HTMLDivElement;

  createEffect(
    () => props.open,
    (open) => {
      if (!panel.isConnected) return;
      // showPopover() throws when already open; the attribute guard keeps platform-initiated closes idempotent.
      const isOpen = panel.matches(':popover-open, [data-popover-open]');
      if (open && !isOpen) panel.showPopover();
      else if (!open && isOpen) panel.hidePopover();
    },
  );

  return (
    <div
      ref={panel}
      id={props.id}
      popover="auto"
      class={['hk-popover', props.class]}
      style={{ 'position-anchor': props.anchor, 'min-width': props.matchWidth ? 'anchor-size(width)' : undefined }}
      role={props.role}
      aria-label={props['aria-label']}
      onToggle={(event) => {
        const open = event.newState === 'open';
        if (event.target === panel && open !== props.open) props.onOpenChange(open);
      }}
    >
      {props.children}
    </div>
  );
}
