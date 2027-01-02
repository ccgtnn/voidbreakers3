<script setup lang="ts">
import { computed, onUnmounted, ref, shallowRef } from 'vue'
import { startBattle, dispatch, project, getLegalActions } from '../../modules/battle'
import type { BattleState } from '../../modules/battle'
import { CARD_CATALOG_VERSION, cardArtUrl, starterCatalog, starterDecks } from '../../modules/cards'
import { BattleArena, opponentDelay } from '../../modules/battle-view'
import type { BattleView, Command } from '../../shared/contracts/battle'
import { chooseOpponent } from './opponent'
import type { CampaignFight } from './campaignFlow'
const props=defineProps<{ reducedMotion:boolean; fight?:CampaignFight }>()
const emit=defineEmits<{ finish:[BattleView]; leave:[string, boolean]; restart:[string] }>()
const fight=props.fight // keyed by matchId for the lifetime of this page
const portrait=(id:string)=>id==='hounds'?'vb2-004':'vb2-015'
const state=shallowRef<BattleState>()
const selectedDeck=ref(0),busy=ref(false),error=ref('')
let timer:ReturnType<typeof setTimeout>|undefined,serial=0,botSteps=0
const playerDeck=computed(()=>fight?.player ?? starterDecks[selectedDeck.value]!)
const enemyDeck=computed(()=>fight?.enemy ?? starterDecks[1-selectedDeck.value]!)
const view=computed(()=>state.value?project(state.value,0):undefined)
const actions=computed(()=>state.value&&!busy.value?getLegalActions(starterCatalog,state.value,0):[])
function clearTimer(){if(timer!==undefined)clearTimeout(timer);timer=undefined;serial++;busy.value=false}
function start(index=selectedDeck.value){
 clearTimer();selectedDeck.value=index;error.value='';botSteps=0
 const seed=crypto.getRandomValues(new Uint32Array(1))[0]!
 state.value=startBattle(starterCatalog,{matchId:'match-'+Date.now()+'-'+seed,catalogVersion:CARD_CATALOG_VERSION,seed,decks:[playerDeck.value.cards,enemyDeck.value.cards]})
}
if(fight) state.value=startBattle(starterCatalog,fight.setup)
function stop(){
 if(fight){emit('leave',fight.setup.matchId,view.value?.winner!==null);return}
 clearTimer();state.value=undefined;error.value=''}
function deliver(command:Command){
 if(!state.value)return false
 const result=dispatch(starterCatalog,state.value,command)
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
  const legal=getLegalActions(starterCatalog,state.value,1)
  const next=++botSteps>40?legal.find(x=>x.kind==='end'):chooseOpponent(project(state.value,1),legal,starterCatalog)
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
 <BattleArena v-if="view" :key="view.matchId" :view="view" :legal="actions" :catalog="starterCatalog" :art="cardArtUrl" :player-name="playerDeck.name" :enemy-name="enemyDeck.name" :player-art="portrait(playerDeck.id)" :enemy-art="portrait(enemyDeck.id)" :busy="busy" :error="error" :reduced-motion="props.reducedMotion" @command="command" @restart="!fight && start()" @leave="stop">
  <template v-if="fight" #resultActions>
   <button class="end-turn" @click="stop">Вернуться в кампанию</button>
   <button class="dialog-secondary" @click="emit('restart',fight.setup.matchId)">Сыграть снова</button>
  </template>
 </BattleArena>
 <main v-else class="battle-select">
  <a class="pick-back" href="#/">← Главное меню</a>
  <h1>Сражение</h1><p class="pick-subtitle">Выбери колоду</p>
  <button v-for="(deck,i) in starterDecks" :key="deck.id" class="deck-choice" @click="start(i)">
   <img :src="cardArtUrl(i===0?'vb2-004':'vb2-015')" alt="">
   <span class="deck-choice-info"><strong>{{deck.name}}</strong><span>{{deck.description}}</span><small>{{deck.cards.length}} карт · Начать бой</small></span>
  </button>
 </main>
</template>
<style scoped>
.battle-select{max-width:530px;margin:auto;padding:18px 20px 40px;min-height:100dvh;background:radial-gradient(ellipse at 50% 0,#45414b55,transparent 55%)}
.pick-back{display:inline-flex;min-height:44px;align-items:center;color:#dfc78f;font-size:14px}.battle-select h1{font:500 44px/1.1 Georgia,serif;margin:22px 0 5px;color:#fff1d9}.pick-subtitle{color:#b8b4b1;margin:0 0 25px}.deck-choice{position:relative;isolation:isolate;width:100%;min-height:184px;display:flex;align-items:end;text-align:left;overflow:hidden;border:1px solid #bc9664;border-radius:14px;background:#20242c;color:#fff0d5;margin-bottom:15px;cursor:pointer;box-shadow:0 8px 26px #0007}.deck-choice img{position:absolute;z-index:-2;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 33%}.deck-choice:after{content:'';position:absolute;z-index:-1;inset:0;background:linear-gradient(90deg,#10131be8,#11172270 68%,transparent),linear-gradient(0deg,#050608d9,transparent 75%)}.deck-choice-info{display:grid;gap:6px;padding:20px 14px;width:75%;text-shadow:0 1px 4px #000}.deck-choice-info strong{font:600 27px/1 Georgia,serif}.deck-choice-info span{line-height:1.25;font-size:13px;color:#e6dbcb}.deck-choice-info small{font-size:12px;color:#efce8b;margin-top:8px}.deck-choice:active{filter:brightness(1.2)}
</style>
