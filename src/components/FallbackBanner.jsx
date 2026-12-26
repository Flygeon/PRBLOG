import { Icon } from './Icon.jsx';

export function FallbackBanner({ text }) {
  if (!text) return null;
  return (
    <app-fallback-banner>
      <p role="note" class="fallback-banner">
        <Icon name="translate" />
        <span>{text}</span>
      </p>
    </app-fallback-banner>
  );
}
