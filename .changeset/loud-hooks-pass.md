---
'@tanstack/router-core': patch
---

An error in a route's `onEnter`, `onStay` or `onLeave` no longer interrupts the navigation. In Solid and Vue, `router.state.isLoading` stayed `true` until the next navigation. In all adapters, the callbacks of the other routes and the events `onLoad` and `onBeforeRouteMount` were skipped. The error itself is still an uncaught error.
