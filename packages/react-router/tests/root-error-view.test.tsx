import * as React from 'react'
import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { act, cleanup, render, screen } from '@testing-library/react'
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
  vi.spyOn(console, 'error').mockImplementation(() => {})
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

function renderPage(
  component: () => React.ReactNode,
  rootOptions: RootOptions = {},
) {
  const onCatch = vi.fn()
  const rootRoute = createRootRoute({
    shellComponent: ({ children }) => <main>{children}</main>,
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

  await act(() => router.navigate({ to: '/next' }))
  expect(shell).toContainElement(screen.getByText('Next page'))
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
      shellComponent: function Shell({ children }) {
        const context: { user?: string } = useRouteContext({
          from: rootRouteId,
        })
        if (!context.user) {
          throw new Error('No user')
        }
        return <main>{children}</main>
      },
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

    await act(() => router.navigate({ to: '/next' }))
    expect(screen.getByRole('main')).toContainElement(
      screen.getByText('Next page'),
    )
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
