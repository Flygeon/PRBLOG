import { getPost } from './api.js';

export function postHref(post) {
  return post.link || '/articles/' + post.slug;
}

export function prefetchPost(post) {
  if (!post.link) getPost(post.slug).catch(() => {});
}

export function postLinkProps(post) {
  return {
    href: postHref(post),
    onMouseEnter: () => prefetchPost(post),
    onFocus: () => prefetchPost(post),
  };
}
