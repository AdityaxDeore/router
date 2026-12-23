import { afterEach, describe, expect, test, vi } from 'vitest'
import { createBrowserHistory } from '../src'
import type { RouterHistory } from '../src'

let history: RouterHistory

afterEach(() => {
  history.destroy()
})

/** Goes back like the button of the browser. */
const goBack = () =>
  new Promise((resolve) => {
    window.addEventListener('popstate', resolve, { once: true })
    window.history.back()
  })

describe('the answer of a blocker about the back button', () => {
  test.each([true, false])(
    'does not count once another navigation has taken place (blocked: %s)',
    async (isBlocked) => {
      history = createBrowserHistory()
      history.push('/list')
      history.flush()
      history.push('/form')
      history.flush()
      const unblock = history.block({
        enableBeforeUnload: false,
        blockerFn: async () => {
          await Promise.resolve()
          // For example because the session of the visitor has ended.
          history.push('/login', {}, { ignoreBlocker: true })
          return isBlocked
        },
      })
      const paths: Array<string> = []
      history.subscribe(({ location }) => paths.push(location.pathname))

      await goBack()
      await vi.waitUntil(() => window.location.pathname === '/login')
      await new Promise((resolve) => setTimeout(resolve, 20))
      expect(window.location.pathname).toBe('/login')
      expect(history.location.pathname).toBe('/login')
      expect(paths).toEqual(['/login'])

      unblock()
      await goBack()
      expect(window.location.pathname).toBe('/list')
      expect(history.location.pathname).toBe('/list')
      expect(paths).toEqual(['/login', '/list'])
    },
  )

  test('returns to the page that it keeps', async () => {
    history = createBrowserHistory()
    history.push('/list')
    history.flush()
    history.push('/form')
    history.flush()
    const blockerFn = vi.fn(async () => true)
    history.block({ enableBeforeUnload: false, blockerFn })

    await goBack()
    await vi.waitUntil(() => window.location.pathname === '/form')
    expect(history.location.pathname).toBe('/form')
    expect(blockerFn).toHaveBeenCalledTimes(1)

    await goBack()
    await vi.waitUntil(() => window.location.pathname === '/form')
    expect(blockerFn).toHaveBeenCalledTimes(2)
  })
})
