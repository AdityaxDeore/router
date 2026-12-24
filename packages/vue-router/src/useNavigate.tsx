import * as Vue from 'vue'
import { useRouter } from './useRouter'
import type {
  AnyRouter,
  FromPathOption,
  NavigateOptions,
  RegisteredRouter,
  UseNavigateResult,
} from '@tanstack/router-core'

export function useNavigate<
  TRouter extends AnyRouter = RegisteredRouter,
  TDefaultFrom extends string = string,
>(_defaultOpts?: {
  from?: FromPathOption<TRouter, TDefaultFrom>
}): UseNavigateResult<TDefaultFrom> {
  const { navigate } = useRouter()

  return ((options: NavigateOptions) => {
    return navigate({ from: _defaultOpts?.from, ...options })
  }) as UseNavigateResult<TDefaultFrom>
}

/** Navigates as soon as it is mounted, see `NavigateOptions` for its props. */
export const Navigate = /* @__PURE__ */ Vue.defineComponent({
  name: 'Navigate',
  inheritAttrs: false,
  setup(_, { attrs }) {
    const { navigate } = useRouter()

    Vue.onMounted(() => {
      navigate({ ...attrs })
    })

    return () => null
  },
}) as unknown as <
  TRouter extends AnyRouter = RegisteredRouter,
  const TFrom extends string = string,
  const TTo extends string | undefined = undefined,
  const TMaskFrom extends string = TFrom,
  const TMaskTo extends string = '',
>(
  props: NavigateOptions<TRouter, TFrom, TTo, TMaskFrom, TMaskTo>,
) => null
