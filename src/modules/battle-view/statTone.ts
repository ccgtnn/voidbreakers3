// Damage can leave a boosted unit above its printed health.
export function statTone(value:number,base:number){
 return value>base?'stat-up':value<base?'stat-down':'stat-base'
}
