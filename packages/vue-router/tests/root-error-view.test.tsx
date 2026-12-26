import * as Vue from 'vue'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/vue'
import {
  RouterProvider,
  createControlledPromise,
  createMemoryHistory,
  createRootRoute,
  createRoute,
  createRouter,
  notFound,
  rootRouteId,
  useRouteContext,
} from '../src'
import type { RootRouteOptions } from '../src'

type RootOptions = Pick<
  RootRouteOptions,
  | 'beforeLoad'
  | 'errorComponent'
  | 'loader'
  | 'onCatch'
  | 'pendingComponent'
  | 'shellComponent'
>

beforeEach(() => {
  vi.spyOn(console, 'warn').mockImplementation(() => {})
})

afterEach(() => {
  cleanup()
  vi.restoreAllMocks()
})

function fail(message: string) {
  return (): never => {
    throw new Error(message)
  }
}

function renderPage(component: () => Vue.VNode, rootOptions: RootOptions = {}) {
  const onCatch = vi.fn()
  const rootRoute = createRootRoute({
    shellComponent: Vue.defineComponent((_, { slots }) => {
      return () => <main>{slots.default?.()}</main>
    }),
    ...rootOptions,
  })
  const router = createRouter({
    routeTree: rootRoute.addChildren([
      createRoute({ getParentRoute: () => rootRoute, path: '/', component }),
      createRoute({
        getParentRoute: () => rootRoute,
        path: '/next',
        component: () => <p>Next page</p>,
      }),
    ]),
    history: createMemoryHistory(),
    defaultOnCatch: onCatch,
    defaultPendingMs: 0,
    defaultPendingMinMs: 0,
  })
  render(<RouterProvider router={router} />)
  return { onCatch, router }
}

test('an error that no route handles keeps the shell and is reported', async () => {
  const { onCatch, router } = renderPage(fail('Page failed'))
  const view = await screen.findByText('Page failed')
  const shell = screen.getByRole('main')
  expect(shell).toContainElement(view)
  expect(onCatch).toHaveBeenCalledOnce()
  expect(onCatch.mock.calls[0]![0]).toEqual(new Error('Page failed'))
  expect(console.warn).toHaveBeenCalledWith(
    expect.stringContaining("wasn't caught by any route"),
    new Error('Page failed'),
  )

  await router.navigate({ to: '/next' })
  expect(shell).toContainElement(await screen.findByText('Next page'))
})

test('a notFound() that no route handles keeps the shell', async () => {
  renderPage(() => {
    throw notFound()
  })
  const view = await screen.findByText('Not Found')
  expect(screen.getByRole('main')).toContainElement(view)
  expect(console.warn).toHaveBeenCalledWith(
    expect.stringContaining('a notFoundComponent option was not configured'),
  )
})

test('the root can turn off its own error component, but not the built-in view', async () => {
  renderPage(fail('Page failed'), { errorComponent: false })
  const view = await screen.findByText('Page failed')
  expect(screen.getByRole('main')).toContainElement(view)
})

test.each<[string, string, RootOptions]>([
  [
    'a shell',
    'No user',
    {
      // The shell also renders when the guard has failed. Its context has no
      // user then.
      beforeLoad: ({ location }) => {
        if (location.pathname === '/') {
          throw new Error('Signed out')
        }
        return { user: 'Ann' }
      },
      shellComponent: Vue.defineComponent((_, { slots }) => {
        const context: Vue.Ref<{ user?: string }> = useRouteContext({
          from: rootRouteId,
        })
        return () => {
          if (!context.value.user) {
            throw new Error('No user')
          }
          return <main>{slots.default?.()}</main>
        }
      }),
    },
  ],
  [
    'an error component of the root',
    'View failed',
    { errorComponent: fail('View failed') },
  ],
  [
    'a callback for errors',
    'Report failed',
    {
      errorComponent: () => <p>Root failed</p>,
      onCatch: fail('Report failed'),
    },
  ],
])(
  'the app recovers from %s that fails',
  async (_origin, message, rootOptions) => {
    const { router } = renderPage(fail('Page failed'), rootOptions)
    expect(await screen.findByText(message)).toBeInTheDocument()

    await router.navigate({ to: '/next' })
    const page = await screen.findByText('Next page')
    expect(screen.getByRole('main')).toContainElement(page)
  },
)

test('the app recovers from a pending component of the root that fails', async () => {
  const data = createControlledPromise<number>()
  renderPage(() => <p>Page</p>, {
    loader: () => data,
    pendingComponent: fail('Pending failed'),
  })
  expect(await screen.findByText('Pending failed')).toBeInTheDocument()

  data.resolve(1)
  const page = await screen.findByText('Page')
  expect(screen.getByRole('main')).toContainElement(page)
})
