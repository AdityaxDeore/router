---
'@tanstack/vue-router': patch
---

Make the `<Navigate>` component of Vue navigate. It registered its lifecycle hook outside of a component instance, so rendering it did nothing.
