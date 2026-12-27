import { getRoute } from './route-hooks'
import type { AnyRouteMatch } from './Matches'
import type { AnyRouter, HydrationHandoff } from './router'

const pendingUi = (router: AnyRouter, match: AnyRouteMatch) =>
  getRoute(router, match).options.pendingComponent ??
  (router.options as any).defaultPendingComponent

/**
 * The document of a shell shows the root and the pending UI of the page that it
 * was rendered for, whatever this URL leads to. Returns the matches of that
 * page, or those of this URL if they look the same.
 */
export function getShellMatches(
  router: AnyRouter,
  own: Array<AnyRouteMatch>,
  controller: AbortController,
): Array<AnyRouteMatch> {
  const matches = router.matchRoutes(router._document!, {
    _controller: controller,
  })
  const [root, page] = matches
  if (
    // With a rewrite that depends on the host, its URL can lead nowhere here.
    !page ||
    (root!.id === own[0]!.id &&
      !own.some((match) => match._outlet) &&
      pendingUi(router, page) === pendingUi(router, own[1]!))
  ) {
    return own
  }
  // Like in every document, the root reads the search and params of this URL.
  matches[0] = {
    ...own[0]!,
    id: root!.id,
    loaderDeps: root!.loaderDeps,
    _outlet: root!._outlet,
  }
  return matches
}

/**
 * What the first load gets instead of the page that the shell shows. The root
 * keeps its data and context. With another root or at an unknown URL, it loads
 * like in any navigation.
 */
export function leaveShell(
  router: AnyRouter,
  controller: AbortController,
): ReturnType<HydrationHandoff> {
  const matches = router.matchRoutes(router.latestLocation)
  return [
    controller,
    matches,
    matches[0]!.id === router._committed[0]?.id &&
    !matches.some((match) => match._outlet)
      ? 1
      : undefined,
  ]
}
