import type { CardDefinition } from '../../../shared/contracts/cards.ts'

// Neutral support cards for the first integrated match.
export const neutral: readonly CardDefinition[] = [
  {
    "id": "VB2-067",
    "faction": "neutral",
    "name": "Детёныш скалозуба",
    "artId": "vb2-067",
    "rarity": "common",
    "cost": 1,
    "text": "Без способности.",
    "beast": true,
    "kind": "unit",
    "attack": 1,
    "health": 3,
    "abilities": []
  },
  {
    "id": "VB2-068",
    "faction": "neutral",
    "name": "Карманный медбот",
    "artId": "vb2-068",
    "rarity": "rare",
    "cost": 1,
    "text": "После гибели восстанавливает вашему герою 3 здоровья.",
    "kind": "unit",
    "attack": 1,
    "health": 2,
    "abilities": [
      {
        "on": "death",
        "effect": {
          "kind": "heal",
          "scope": "ownHero",
          "amount": 3
        }
      }
    ]
  },
  {
    "id": "VB2-069",
    "faction": "neutral",
    "name": "Охранник станции",
    "artId": "vb2-069",
    "rarity": "common",
    "cost": 2,
    "text": "Провокация.",
    "kind": "unit",
    "attack": 2,
    "health": 3,
    "abilities": [],
    "keywords": [
      "taunt"
    ]
  },
  {
    "id": "VB2-071",
    "faction": "neutral",
    "name": "Наёмный стрелок",
    "artId": "vb2-071",
    "rarity": "common",
    "cost": 2,
    "text": "При выходе наносит существу 1 урон.",
    "kind": "unit",
    "attack": 2,
    "health": 2,
    "abilities": [
      {
        "on": "deploy",
        "effect": {
          "kind": "damage",
          "scope": "chosen",
          "amount": 1
        }
      }
    ],
    "aim": "anyUnit"
  },
  {
    "id": "VB2-075",
    "faction": "neutral",
    "name": "Межзвёздный курьер",
    "artId": "vb2-075",
    "rarity": "common",
    "cost": 3,
    "text": "После гибели возьмите карту.",
    "kind": "unit",
    "attack": 2,
    "health": 3,
    "abilities": [
      {
        "on": "death",
        "effect": {
          "kind": "draw",
          "count": 1
        }
      }
    ]
  },
  {
    "id": "VB2-076",
    "faction": "neutral",
    "name": "Панцирный краб",
    "artId": "vb2-076",
    "rarity": "common",
    "cost": 3,
    "text": "Без способности.",
    "beast": true,
    "kind": "unit",
    "attack": 3,
    "health": 4,
    "abilities": []
  },
  {
    "id": "VB2-077",
    "faction": "neutral",
    "name": "Полевой хирург",
    "artId": "vb2-077",
    "rarity": "common",
    "cost": 3,
    "text": "При выходе восстановите 3 здоровья.",
    "kind": "unit",
    "attack": 3,
    "health": 3,
    "abilities": [
      {
        "on": "deploy",
        "effect": {
          "kind": "heal",
          "scope": "chosen",
          "amount": 3
        }
      }
    ],
    "aim": "anyCharacter"
  },
  {
    "id": "VB2-085",
    "faction": "neutral",
    "name": "Бронированный варан",
    "artId": "vb2-085",
    "rarity": "common",
    "cost": 5,
    "text": "Без способности.",
    "beast": true,
    "kind": "unit",
    "attack": 5,
    "health": 6,
    "abilities": []
  },
  {
    "id": "VB2-087",
    "faction": "neutral",
    "name": "Титан пустошей",
    "artId": "vb2-087",
    "rarity": "common",
    "cost": 6,
    "text": "Без способности.",
    "kind": "unit",
    "attack": 6,
    "health": 7,
    "abilities": []
  }
]
