import { defineComponent, h } from 'vue'
const LoadingView = defineComponent({
  name: 'LoadingView',
  setup: () => () => h('div', { class: 'route-status', role: 'status' }, 'Загрузка раздела…'),
})
const ErrorView = defineComponent({
  name: 'ErrorView',
  setup: () => () => h('div', { class: 'route-status', role: 'alert' }, [
    h('p', 'Не удалось загрузить раздел.'),
    h('button', { class: 'secondary-button', onClick: () => window.location.reload() }, 'Повторить загрузку'),
  ]),
})
export const lazyViewOptions = { delay: 180, timeout: 20_000, loadingComponent: LoadingView, errorComponent: ErrorView }
