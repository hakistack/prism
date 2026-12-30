import { AfterViewInit, Directive, ElementRef, inject } from '@angular/core';

/**
 * Focuses its host element once the view is ready (`<input appAutoFocus>`), e.g. the first field of a dialog.
 */
@Directive({
  selector: '[appAutoFocus]',
})
export class AutoFocusDirective implements AfterViewInit {
  private readonly el = inject<ElementRef<HTMLElement>>(ElementRef);

  ngAfterViewInit(): void {
    queueMicrotask(() => this.el.nativeElement.focus());
  }
}
