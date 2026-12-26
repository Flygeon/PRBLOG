import { peekProjects } from '../lib/api.js';
import { Icon } from '../components/Icon.jsx';

export function Projects({ s, onOpenViewer }) {
  const projects = peekProjects() ?? [];
  const wheelRef = { track: null, target: 0, timer: 0 };

  const onWheel = (e) => {
    const track = e.currentTarget;
    if (e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return;
    const max = track.scrollWidth - track.clientWidth;
    if (max <= 0) return;
    const mult = e.deltaMode === 1 ? 40 : e.deltaMode === 2 ? track.clientWidth : 1;
    const delta = e.deltaY * mult;
    const current = wheelRef.track === track ? wheelRef.target : track.scrollLeft;
    if ((delta > 0 && current >= max - 1) || (delta < 0 && current <= 1)) return;
    e.preventDefault();
    const target = Math.min(max, Math.max(0, current + delta));
    if (wheelRef.timer) clearTimeout(wheelRef.timer);
    wheelRef.track = track;
    wheelRef.target = target;
    wheelRef.timer = setTimeout(() => {
      wheelRef.track = null;
    }, 250);
    track.scrollTo({ left: target, behavior: Math.abs(delta) >= 50 ? 'smooth' : 'instant' });
  };

  const openViewer = (project, start) => {
    const count = project.images.length;
    onOpenViewer?.(
      project.images.map((img, i) => ({
        ...img,
        alt: s.projects.screenshot(project.name, count > 1 ? i + 1 : null),
        caption: project.name,
      })),
      start,
    );
  };

  return (
    <app-projects>
      <div class="projects">
        <h1 class="projects__title">{s.nav.projects}</h1>
        {projects.length === 0 ? <p class="projects__empty">{s.projects.empty}</p> : null}
        {projects.map((p, pi) => (
          <section class="project" key={p.name}>
            <header class="project__head">
              {p.icon ? (
                <img width="64" height="64" alt="" class="project__icon" src={p.icon.src || p.icon} />
              ) : (
                <span aria-hidden="true" class="project__icon project__icon--letter">
                  {p.name.charAt(0)}
                </span>
              )}
              <div class="project__titles">
                <h2 class="project__name">{p.name}</h2>
                {p.type ? <span class="project__type">{p.type}</span> : null}
              </div>
              {p.link ? (
                <a
                  class="mdc-button mat-mdc-button-base project__open mat-tonal-button mat-unthemed _mat-animation-noopable"
                  target="_blank"
                  rel="noopener"
                  href={p.link}
                >
                  <span class="mat-mdc-button-persistent-ripple mdc-button__ripple"></span>
                  <Icon name="open_in_new" />
                  <span class="mdc-button__label"> {s.projects.open} </span>
                  <span class="mat-focus-indicator"></span>
                  <span class="mat-mdc-button-touch-target"></span>
                </a>
              ) : null}
            </header>
            {p.description ? (
              <div class="project__desc" dangerouslySetInnerHTML={{ __html: p.descriptionHtml || `<p>${p.description}</p>` }} />
            ) : null}
            {p.images && p.images.length ? (
              <div
                class={'project__shots' + (p.images.length > 1 ? ' project__shots--multi' : '')}
                onWheel={onWheel}
              >
                {p.images.map((img, i) => (
                  <button
                    type="button"
                    class="project__shot"
                    key={img.src}
                    style={{ '--ratio': img.width && img.height ? String(img.width / img.height) : null }}
                    aria-label={s.projects.enlarge(p.images.length > 1 ? i + 1 : null)}
                    onClick={() => openViewer(p, i)}
                  >
                    <img
                      src={img.src}
                      alt={s.projects.screenshot(p.name, p.images.length > 1 ? i + 1 : null)}
                      width={img.width}
                      height={img.height}
                      loading={i > 0 || pi > 1 ? 'lazy' : null}
                    />
                  </button>
                ))}
              </div>
            ) : null}
          </section>
        ))}
      </div>
    </app-projects>
  );
}
