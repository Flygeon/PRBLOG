import { peekPage } from '../lib/api.js';
import { Markdown } from '../components/Markdown.jsx';

export function About({ pageId, s, onOpenImage }) {
  const page = peekPage(pageId) ?? { markdown: '', fallback: false };

  return (
    <app-about>
      <div class="about">
        <Markdown source={page.markdown} s={s} onOpenImage={onOpenImage} />
      </div>
    </app-about>
  );
}
