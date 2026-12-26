import { useEffect, useState } from 'preact/hooks';
import { Icon } from './Icon.jsx';

const cache = new Map();

const LANG_COLORS = {
  TypeScript: '#3178c6', JavaScript: '#f1e05a', Python: '#3572a5', Java: '#b07219', Kotlin: '#a97bff',
  Swift: '#f05138', 'Objective-C': '#438eff', C: '#555555', 'C++': '#f34b7d', 'C#': '#178600',
  Go: '#00add8', Rust: '#dea584', Ruby: '#701516', PHP: '#4f5d95', Dart: '#00b4ab', Scala: '#c22d40',
  Perl: '#0298c3', Lua: '#000080', Haskell: '#5e5086', Elixir: '#6e4a7e', Clojure: '#db5855',
  R: '#198ce7', Shell: '#89e051', PowerShell: '#012456', HTML: '#e34c26', CSS: '#563d7c',
  SCSS: '#c6538c', Vue: '#41b883', Svelte: '#ff3e00', Astro: '#ff5a03', Markdown: '#083fa1',
  Dockerfile: '#384d54', Makefile: '#427819', Nix: '#7e7eff', Zig: '#ec915c', Julia: '#a270ba', MDX: '#fcb32c',
};

function loadRepo(repo) {
  if (!cache.has(repo)) {
    const p = fetch(`https://api.github.com/repos/${repo}`, {
      headers: { Accept: 'application/vnd.github+json' },
    }).then((r) => {
      if (!r.ok) throw new Error(`GitHub API ${r.status}`);
      return r.json();
    });
    cache.set(repo, p);
    p.catch(() => cache.delete(repo));
  }
  return cache.get(repo);
}

function formatK(n) {
  return n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, '') + 'k' : String(n);
}

export function RepoCard({ repo, s }) {
  const [state, setState] = useState({ loading: true, error: null, info: null });

  useEffect(() => {
    let alive = true;
    setState({ loading: true, error: null, info: null });
    loadRepo(repo)
      .then((info) => alive && setState({ loading: false, error: null, info }))
      .catch(() => alive && setState({ loading: false, error: s.markdown.loadFailed, info: null }));
    return () => {
      alive = false;
    };
  }, [repo]);

  const { loading, error, info } = state;

  return (
    <a class="repo-card" target="_blank" rel="noopener" href={`https://github.com/${repo}`}>
      <div class="repo-card__head">
        {info?.owner?.avatar_url ? (
          <img class="repo-card__avatar" alt="" width="40" height="40" src={info.owner.avatar_url + '&s=64'} />
        ) : (
          <div class="repo-card__avatar repo-card__avatar--placeholder">
            <Icon name="code" />
          </div>
        )}
        <div class="repo-card__title">
          <div class="repo-card__name">{repo}</div>
          <div class="repo-card__desc">
            {loading ? (
              <> {s.markdown.repoLoading} </>
            ) : error ? (
              <> {error} </>
            ) : info?.description ? (
              <> {info.description} </>
            ) : (
              <> {s.markdown.repo} </>
            )}
          </div>
        </div>
        <Icon name="open_in_new" class="repo-card__open" />
      </div>
      {info && (
        <div class="repo-card__meta">
          {info.language && (
            <span class="repo-card__pill">
              <span class="repo-card__lang-dot" style={{ backgroundColor: LANG_COLORS[info.language] ?? '#8e8e8e' }}></span>
              {' '}
              {info.language}
              {' '}
            </span>
          )}
          <span class="repo-card__pill">
            <Icon name="star" />
            {formatK(info.stargazers_count ?? 0)}
          </span>
          <span class="repo-card__pill">
            <Icon name="fork_right" />
            {formatK(info.forks_count ?? 0)}
          </span>
          {info.license && (
            <span class="repo-card__pill">
              <Icon name="balance" />
              {info.license.spdx_id}
            </span>
          )}
        </div>
      )}
    </a>
  );
}
