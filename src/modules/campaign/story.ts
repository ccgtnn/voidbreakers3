import type { CardId } from '../../shared/contracts/cards.ts'

export interface Chapter {
  readonly id: string
  readonly title: string
  readonly opponent: string
  readonly portrait: CardId
  readonly briefing: string
  readonly ending: string
  readonly scenario: {
    readonly id: string
    readonly player: string
    readonly enemy: string
  }
}

export interface Campaign {
  readonly id: string
  readonly title: string
  readonly category: string
  readonly cover: CardId
  readonly synopsis: string
  readonly chapters: readonly [Chapter, ...Chapter[]]
}

// Draft story. Array order determines the route. Battles use the ordinary starter decks.
export const zeroPier: Campaign = {
  id: 'zero-pier',
  title: 'Нулевой причал',
  category: 'Вольные легионы',
  cover: 'VB2-075',
  synopsis: 'Курьер Тик везёт горячую пиццу на причал, который исчез с карты семь лет назад. Кто там до сих пор ждёт ужин?',
  chapters: [
    {
      id: 'zero-pier/gate',
      title: 'Стоп, курьер!',
      opponent: 'Инспектор Горн',
      portrait: 'VB2-069',
      briefing: '«Адреса нет. Пиццу оставь на досмотр». Горн опускает решётку. Тик стучит в стену шлюза, как велели в заказе. С той стороны ему отвечают сотни рук. Прорвись через кордон.',
      ending: 'За стеной прячется целый жилой док. Горн сверяет печати и бледнеет. По бумагам эти люди давно покинули станцию. На каждом листе — росчерк золотого пера.',
      scenario: { id: 'pier-cordon', player: 'hounds', enemy: 'mammoths' },
    },
    {
      id: 'zero-pier/ink',
      title: 'Золотое перо',
      opponent: 'Вербовщик Лисс',
      portrait: 'VB2-004',
      briefing: 'Горн ведёт Тика в контору Гончих. Лисс уже продал «пустой» док на лом. «Найдёте хоть одну свежую подпись жильца — сделка отменяется». Пока он говорит, его люди жгут архив. Отбей журнал заказов.',
      ending: 'Последняя строка ещё тёплая. «Пицца с двойным сыром. При получении нужна подпись». Заказ сделала смотрительница дока. Осталось вручить ужин до того, как буксир сорвёт причал с креплений.',
      scenario: { id: 'pier-ledger', player: 'mammoths', enemy: 'hounds' },
    },
    {
      id: 'zero-pier/tow',
      title: 'Пока не остыло',
      opponent: 'Буксир «Бивень»',
      portrait: 'VB2-015',
      briefing: '«Бивень» натянул тросы. Поперёк последнего перехода шагает бронированная крепость. Даже Гончие поняли, кого Лисс продал вместе с доком. Веди их на абордаж и дай Тику проскочить к двери.',
      ending: 'Смотрительница расписывается на крышке. Станция признаёт адрес жилым, и тросы с грохотом падают. На карте загорается «Нулевой причал». Тик открывает коробку. «А где восьмой кусок?» Тик молча смахивает сыр с усов.',
      scenario: { id: 'pier-tug', player: 'hounds', enemy: 'mammoths' },
    },
  ],
}
