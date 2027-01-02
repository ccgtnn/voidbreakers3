// Provisional test data only. One unit per completed job.
export function outpost() {
  return {
    capacity: 8,
    materials: {
      scrap: { name: 'Лом', space: 1 },
      ingot: { name: 'Слиток', space: 1 },
      panel: { name: 'Обшивка', space: 2 },
    },
    stock: { scrap: 6 },
    recipes: [
      { site: 'kiln', name: 'Плавильня', cost: { scrap: 2 }, output: 'ingot', ticks: 60 },
      { site: 'dock', name: 'Сборочный цех', cost: { ingot: 1 }, output: 'panel', ticks: 80 },
    ],
  }
}
