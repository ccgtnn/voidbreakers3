<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef } from 'vue'
import { startBattle, dispatch, project, getLegalActions } from '../../modules/battle'
import type { BattleState } from '../../modules/battle'
import { draft, playable, template } from './pveDraft'
import { pveCatalog, pveDecks, PVE_VERSION, CARD_CATALOG_VERSION, pveArtUrl, starterCatalog, starterDecks, trialCatalog, trialDecks, trialVersion } from '../../modules/cards'
import { BattleArena, opponentDelay } from '../../modules/battle-view'
import type { BattleView, Command } from '../../shared/contracts/battle'
import { chooseOpponent } from './opponent'
import type { CampaignFight } from './campaignFlow'
const props=defineProps<{ reducedMotion:boolean; fight?:CampaignFight }>()
const emit=defineEmits<{ finish:[BattleView]; leave:[string, boolean]; restart:[string] }>()
const fight=props.fight // keyed by matchId for the lifetime of this page
const classic=ref(!!fight)
const trial=ref(false)
const decks=computed(()=>trial.value?trialDecks:pveDecks)
const faction=ref(template.value%8)
const deckChoices=computed(()=>trial.value?[faction.value===7?7:faction.value+8]:[faction.value,faction.value+8])
const first=ref<0|1>(0)
const cover=ref(true)
const comparisonSeed=ref('482')
const enemy=ref(faction.value===0?1:0)
const rivals=computed(()=>decks.value.map((d,i)=>({...d,i})).filter(d=>d.i%8!==faction.value))
function changeFaction(){
 if(enemy.value%8===faction.value) enemy.value=rivals.value[0]!.i
}
function changeTrial(){
 if(String(comparisonSeed.value)===(trial.value?'482':'14'))comparisonSeed.value=trial.value?'14':'482'
 faction.value=trial.value?7:template.value%8
 enemy.value=faction.value===0?1:0
}
const custom=ref(false)
let seed=0
const portrait=(id:string)=>decks.value.find(d=>d.id===id)?.art ?? (id==='hounds'?'vb2-004':'vb2-015')
const state=shallowRef<BattleState>()
const selectedDeck=ref(0),busy=ref(false),error=ref('')
let timer:ReturnType<typeof setTimeout>|undefined,serial=0,botSteps=0
const playerDeck=computed(()=>{
 if(fight) return fight.player
 if(classic.value) return starterDecks[selectedDeck.value]!
 const d=decks.value[selectedDeck.value]!
 return custom.value ? {...d, name:'Моя · '+d.name, cards:draft(selectedDeck.value)} : d
})
const catalog=computed(()=>classic.value?starterCatalog:trial.value?trialCatalog:pveCatalog)
const enemyDeck=computed(()=>fight?.enemy ?? (classic.value?starterDecks[1-selectedDeck.value]!:decks.value[enemy.value]!))
const view=computed(()=>state.value?project(state.value,0):undefined)
const actions=computed(()=>state.value&&!busy.value?getLegalActions(catalog.value,state.value,0):[])
function clearTimer(){if(timer!==undefined)clearTimeout(timer);timer=undefined;serial++;busy.value=false}
function start(index=selectedDeck.value,legacy=classic.value,edited=custom.value,replay=false){
 if(fight || (edited && (trial.value || !playable(index))))return
 classic.value=legacy;custom.value=edited
 clearTimer();selectedDeck.value=index;error.value='';botSteps=0
 if(!replay){
  const chosen=Number(comparisonSeed.value)
  seed=!state.value&&!legacy&&String(comparisonSeed.value).trim()&&Number.isSafeInteger(chosen)&&chosen>=0&&chosen<=0xffffffff
   ?chosen:crypto.getRandomValues(new Uint32Array(1))[0]!
 }
 state.value=startBattle(catalog.value,{matchId:'match-'+Date.now()+'-'+seed,catalogVersion:legacy?CARD_CATALOG_VERSION:trial.value?trialVersion:PVE_VERSION,seed,
  ...(legacy?{}:{coinOpeningFirst:first.value,rules:{cover:cover.value}}),decks:[playerDeck.value.cards,enemyDeck.value.cards]})
 scheduleBot()
}
if(fight) state.value=startBattle(starterCatalog,fight.setup)
function stop(){
 if(fight){emit('leave',fight.setup.matchId,view.value?.winner!==null);return}
 clearTimer();state.value=undefined;error.value=''}
function deliver(command:Command){
 if(!state.value)return false
 const result=dispatch(catalog.value,state.value,command)
 if(!result.ok){error.value='Действие недоступно. Выбери другую цель.';return false}
 error.value='';state.value=result.state
 if(fight && view.value && view.value.winner!==null) emit('finish',view.value)
 return true
}
function scheduleBot(){
 if(!state.value||state.value.active!==1||state.value.winner!==null){busy.value=false;return}
 busy.value=true;const run=serial
 timer=setTimeout(()=>{
  timer=undefined
  if(run!==serial||!state.value)return
  const legal=getLegalActions(catalog.value,state.value,1)
  const next=++botSteps>40?legal.find(x=>x.kind==='end'):chooseOpponent(project(state.value,1),legal,catalog.value)
  if(next&&deliver(next)){scheduleBot();return}
  const fallback=legal.find(x=>x.kind==='end');if(fallback)deliver(fallback)
  busy.value=false
 },opponentDelay(view.value!.events,props.reducedMotion))
}
function command(cmd:Command){
 if(!state.value||cmd.side!==0||busy.value)return
 if(deliver(cmd)&&state.value.active===1&&state.value.winner===null){botSteps=0;scheduleBot()}
}
onUnmounted(clearTimer)
</script>
<template>
 <BattleArena v-if="view" :key="view.matchId" :view="view" :legal="actions" :catalog="catalog" :art="pveArtUrl" :player-name="playerDeck.name" :enemy-name="enemyDeck.name" :player-art="portrait(playerDeck.id)" :enemy-art="portrait(enemyDeck.id)" :busy="busy" :error="error" :reduced-motion="props.reducedMotion" @command="command" @restart="!fight && start()" @leave="stop">
  <template v-if="fight" #resultActions>
   <button class="end-turn" @click="stop">Вернуться в кампанию</button>
   <button class="dialog-secondary" @click="emit('restart',fight.setup.matchId)">Сыграть снова</button>
  </template>
  <template v-else-if="!classic" #resultActions>
   <button class="end-turn" @click="start()">Новая раздача</button>
   <button class="dialog-secondary" @click="start(selectedDeck,classic,custom,true)">Повторить раздачу</button>
   <button class="dialog-secondary" @click="stop">Выбор колоды</button>
   <a class="dialog-secondary" href="#/">Главное меню</a>
  </template>
 </BattleArena>
 <main v-else class="battle-select">
  <a class="pick-back" href="#/">← Главное меню</a>
  <a v-if="!trial" class="pick-back editor-link" href="#/decks">Мои колоды →</a>
  <h1>Сражение</h1><p class="pick-subtitle">{{trial?'База 03 · эксперимент':'База 02 · 8 фракций · 16 колод'}}</p>
  <label class="trial-switch"><input v-model="trial" type="checkbox" @change="changeTrial"> <strong>Испытание Шквала и легендарок</strong></label>
  <p v-if="trial" class="trial-note">Шквал — Безупречные и Поросль. Гелиос — Орден Солнца. Призма — Коллегия. Раздача 14 даёт пробную карту на старте при первом ходе. Арты временные.</p>
  <label>Моя фракция
   <select v-model="faction" @change="changeFaction">
    <template v-if="trial"><option :value="7">Безупречные</option><option :value="3">Поросль</option><option :value="0">Орден Солнца · Гелиос</option><option :value="1">Коллегия · Призма</option></template>
    <template v-else><option v-for="(d,i) in pveDecks.slice(0,8)" :key="d.id" :value="i">{{d.factionName}}</option></template>
   </select>
  </label>
  <label>Противник
   <select v-model="enemy">
    <option v-for="d in rivals" :key="d.id" :value="d.i">{{d.factionName}} · {{d.name}}</option>
   </select>
  </label>
  <label>Порядок хода
   <select v-model="first">
    <option :value="0">Хожу первым</option>
    <option :value="1">Хожу вторым · +1 карта и Монетка</option>
   </select>
  </label>
  <label>Правило рядов
   <select v-model="cover"><option :value="true">Прикрытие включено</option><option :value="false">Прикрытие выключено</option></select>
   <small>Передний отряд прикрывает задний в той же колонке от атак. Заклинания игнорируют прикрытие.</small>
  </label>
  <label>Seed раздачи (пусто — случайная)
   <input v-model="comparisonSeed" type="number" min="0" max="4294967295" inputmode="numeric">
  </label>
  <template v-for="i in deckChoices" :key="i">
   <button class="pve-choice" @click="start(i,false,false)">
    <img :src="pveArtUrl(decks[i]!.art)" alt="">
    <span class="deck-choice-info"><strong>{{decks[i]!.name}}</strong><span>{{decks[i]!.description}}</span><small>Начать бой →</small></span>
   </button>
   <div v-if="!trial" class="custom">
    <a href="#/decks" @click="template=i">Состав и изменения</a>
    <button v-if="draft(i)!==pveDecks[i]!.cards" :disabled="!playable(i)" @click="start(i,false,true)">{{playable(i)?'Играть своей':'Черновик · '+draft(i).length+'/20'}}</button>
   </div>
  </template>
  <h2 v-if="!trial">Учебные бои</h2>
  <button v-for="(deck,i) in trial?[]:starterDecks" :key="deck.id" class="deck-choice" @click="start(i,true,false)">
   <img :src="pveArtUrl(i===0?'vb2-004':'vb2-015')" alt="">
   <span class="deck-choice-info"><strong>{{deck.name}}</strong><span>{{deck.description}}</span><small>{{deck.cards.length}} карт · Начать бой</small></span>
  </button>
 </main>
</template>
<style scoped>
.battle-select{max-width:530px;margin:auto;padding:18px 20px 40px;min-height:100dvh;background:radial-gradient(ellipse at 50% 0,#45414b55,transparent 55%)}
.pick-back{display:inline-flex;min-height:44px;align-items:center;color:#dfc78f;font-size:14px}.battle-select h1{font:500 44px/1.1 Georgia,serif;margin:22px 0 5px;color:#fff1d9}.pick-subtitle{color:#b8b4b1;margin:0 0 25px}:is(.deck-choice,.pve-choice){position:relative;isolation:isolate;width:100%;min-height:184px;display:flex;align-items:end;text-align:left;overflow:hidden;border:1px solid #bc9664;border-radius:14px;background:#20242c;color:#fff0d5;margin-bottom:15px;cursor:pointer;box-shadow:0 8px 26px #0007}:is(.deck-choice,.pve-choice) img{position:absolute;z-index:-2;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 33%}:is(.deck-choice,.pve-choice):after{content:'';position:absolute;z-index:-1;inset:0;background:linear-gradient(90deg,#10131be8,#11172270 68%,transparent),linear-gradient(0deg,#050608d9,transparent 75%)}.deck-choice-info{display:grid;gap:6px;padding:20px 14px;width:75%;text-shadow:0 1px 4px #000}.deck-choice-info strong{font:600 27px/1 Georgia,serif}.deck-choice-info span{line-height:1.25;font-size:13px;color:#e6dbcb}.deck-choice-info small{font-size:12px;color:#efce8b;margin-top:8px}:is(.deck-choice,.pve-choice):active{filter:brightness(1.2)}
.editor-link{float:right}
.trial-switch{display:flex;align-items:center;gap:10px;min-height:44px;padding:8px 12px;border:1px solid #826d4d;border-radius:9px;background:#24252b}.trial-switch input{width:22px;height:22px;accent-color:#c7a567}.trial-switch strong{font-size:15px}.trial-note{color:#cfbfa5;font-size:13px;line-height:1.45;margin:-4px 0 16px}
label{display:grid;gap:5px;color:#dfc78f;font-size:13px;margin-bottom:14px}
select,input,.custom button{background:#1c232f;border:1px solid #826d4d;color:#f8e4c4;border-radius:9px;padding:8px;min-height:44px;min-width:0;width:100%;font-size:15px}
.custom{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:14px;margin:-12px 0 18px}
.custom a{color:#dfc78f;display:grid;align-items:center;min-height:44px}
.custom button{width:auto;cursor:pointer}.custom button:disabled{opacity:.6}
h2{font:26px Georgia,serif;color:#f6eacd}
@media(max-width:400px){.deck-choice-info{width:95%}.battle-select{padding:12px}}
</style>
