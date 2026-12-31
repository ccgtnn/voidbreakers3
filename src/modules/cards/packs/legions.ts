import type { CardDefinition } from '../../../shared/contracts/cards.ts'

// Original VB2 release IDs, native v1 recipes. This is not the full faction.
export const legions: readonly CardDefinition[] = [
  {
    "id": "VB2-002",
    "faction": "legions",
    "name": "Кровавый след",
    "artId": "vb2-002",
    "rarity": "common",
    "cost": 1,
    "text": "Нанесите 1 урон. Если цель уже была ранена, нанесите 3.",
    "kind": "spell",
    "aim": "anyCharacter",
    "effect": {
      "kind": "woundedDamage",
      "scope": "chosen",
      "amount": 1,
      "woundedAmount": 3
    }
  },
  {
    "id": "VB2-004",
    "faction": "legions",
    "name": "Вербовщик Гончих",
    "artId": "vb2-004",
    "rarity": "rare",
    "cost": 2,
    "text": "Призывает пирата Гончих 1/1 с натиском.",
    "kind": "unit",
    "attack": 2,
    "health": 2,
    "abilities": [
      {
        "on": "deploy",
        "effect": {
          "kind": "summon",
          "cardId": "VB2-TOKEN-HOUND-PIRATE",
          "count": 1
        }
      }
    ]
  },
  {
    "id": "VB2-006",
    "faction": "legions",
    "name": "На абордаж!",
    "artId": "vb2-006",
    "rarity": "rare",
    "cost": 3,
    "text": "Призовите трёх пиратов Гончих 1/1 с натиском.",
    "kind": "spell",
    "effect": {
      "kind": "summon",
      "cardId": "VB2-TOKEN-HOUND-PIRATE",
      "count": 3
    }
  },
  {
    "id": "VB2-013",
    "faction": "legions",
    "name": "Бронепехотинец",
    "artId": "vb2-013",
    "rarity": "rare",
    "cost": 4,
    "text": "Провокация. После гибели даёт 3 брони.",
    "kind": "unit",
    "attack": 3,
    "health": 6,
    "abilities": [
      {
        "on": "death",
        "effect": {
          "kind": "armor",
          "scope": "ownHero",
          "amount": 3
        }
      }
    ],
    "keywords": [
      "taunt"
    ]
  },
  {
    "id": "VB2-015",
    "faction": "legions",
    "name": "Мобильный бастион",
    "artId": "vb2-015",
    "rarity": "epic",
    "cost": 7,
    "text": "Провокация. В конце вашего хода даёт 3 брони.",
    "kind": "unit",
    "attack": 5,
    "health": 9,
    "abilities": [
      {
        "on": "turnEnd",
        "effect": {
          "kind": "armor",
          "scope": "ownHero",
          "amount": 3
        }
      }
    ],
    "keywords": [
      "taunt"
    ]
  },
  {
    "id": "VB2-TOKEN-HOUND-PIRATE",
    "faction": "legions",
    "name": "Пират Гончих",
    "artId": "06",
    "rarity": "common",
    "cost": 1,
    "text": "Натиск.",
    "kind": "unit",
    "attack": 1,
    "health": 1,
    "token": true,
    "keywords": [
      "rush"
    ],
    "abilities": []
  }
]
