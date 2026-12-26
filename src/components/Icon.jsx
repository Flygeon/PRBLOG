export function Icon({ name, class: cls, style, ...rest }) {
  return (
    <mat-icon
      role="img"
      aria-hidden="true"
      class={
        'mat-icon notranslate material-symbols-outlined material-icons mat-ligature-font mat-icon-no-color' +
        (cls ? ' ' + cls : '')
      }
      style={style}
      {...rest}
    >
      {name}
    </mat-icon>
  );
}

// For the few places where the original renders an icon without the mat-icon wrapper
export function SpanIcon({ name, class: cls, style }) {
  return (
    <span aria-hidden="true" class={'material-symbols-outlined' + (cls ? ' ' + cls : '')} style={style}>
      {name}
    </span>
  );
}

export function MaterialButton({ children, variant, class: cls, ...rest }) {
  // Renders the same DOM that Angular Material emits for matButton / matButton=filled / tonal
  const variantCls =
    variant === 'filled'
      ? 'mdc-button--unelevated mat-mdc-unelevated-button'
      : variant === 'tonal'
        ? 'mat-tonal-button'
        : 'mat-mdc-button';
  return (
    <button
      type="button"
      class={`mdc-button mat-mdc-button-base ${variantCls} mat-unthemed _mat-animation-noopable` + (cls ? ' ' + cls : '')}
      {...rest}
    >
      <span class="mat-mdc-button-persistent-ripple mdc-button__ripple"></span>
      {children}
      <span class="mat-focus-indicator"></span>
      <span class="mat-mdc-button-touch-target"></span>
    </button>
  );
}
