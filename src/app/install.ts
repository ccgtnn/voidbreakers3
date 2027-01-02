import {ref, shallowRef} from 'vue'
type InstallEvent = Event & {prompt(): Promise<void>}
export const install = shallowRef<InstallEvent>()
export const offline = ref('')
if(import.meta.env.PROD && import.meta.env.MODE !== 'standalone' && location.protocol !== 'file:'){
  window.addEventListener('beforeinstallprompt', event=>{
    event.preventDefault()
    install.value=event as InstallEvent
  })
  window.addEventListener('appinstalled',()=>{install.value=undefined})
  if('serviceWorker' in navigator){
    offline.value='Загрузка для офлайна…'
    navigator.serviceWorker.register('./sw.js',{updateViaCache:'none'}).then(reg=>{
      reg.installing?.addEventListener('statechange',event=>{
        if((event.target as ServiceWorker).state==='redundant' && !reg.active) offline.value='Офлайн недоступен'
      })
      return navigator.serviceWorker.ready
    }).then(()=>{offline.value='Офлайн готов'}).catch(()=>{offline.value='Офлайн недоступен'})
  }
}
export async function installGame(){
  const event=install.value
  install.value=undefined
  await event?.prompt()
}
