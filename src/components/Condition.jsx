import { useMemo, useState } from 'react'
import { conditionGroup, rankByCondition } from '../lib/condition'

const labels = {
  en:['Item condition','All options','Still usable','Damaged'],
  zh:['物品状况','全部方式','还能使用','已有损坏'],
  es:['Estado','Todas las opciones','Se puede usar','Dañado'],
}
export function useCondition(name, choices, language='en') {
  const [state,set] = useState({})
  const group = conditionGroup(name)
  const value = group && group === state.group ? state.value : ''
  const sorted = useMemo(()=>rankByCondition(choices,value), [choices,value])
  const [heading,...copy] = labels[language] || labels.en
  const picker = group && <div className="item-condition" role="group" aria-label={heading}>
    <b>{heading}</b>
    {['','usable','damaged'].map((key,i)=><button type="button" key={key} className={'chip'+(value===key?' on':'')}
      aria-pressed={value===key} onClick={()=>set({group,value:key})}>{copy[i]}</button>)}
  </div>
  return [sorted,picker,value]
}
