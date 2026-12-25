---
'@tanstack/router-core': patch
'@tanstack/react-router': patch
'@tanstack/solid-router': patch
'@tanstack/vue-router': patch
---

What is on screen decides alone what stays there while a page loads.

- A pending component stays for `pendingMinMs` also when a layout above it loads again and has no pending component.
- After an error or a 404, a layout that a loading page already shows stays on screen when another navigation to that layout replaces the load. It used to make room for its own pending component.
- In development, a route file that is saved while a page still loads replaces that load. The new code used to wait for it, so the fix for a loader that hangs needed a reload of the page.
