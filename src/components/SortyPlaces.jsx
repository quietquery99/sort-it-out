import { evidence, evidenceLabels } from '../lib/evidence'
import { useMemo, useState } from 'react'
import { LocateFixed, MapPin, Navigation } from 'lucide-react'
import zips from '../data/nyc-zips.json'
import { locate } from '../lib/geo'
import { contactOption, nearest, placeOptions } from '../lib/sortyPlaces'
import { placeDirections } from '../lib/guideOptions'

export default function SortyPlaces({ id, method, ruleId, origin, setOrigin, onMap, ui, language }) {
  const [zip, setZip] = useState('')
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState(false)
  const options = useMemo(() => placeOptions(id, method, ruleId), [id, method, ruleId])
  const sites = origin ? nearest(options, origin.point) : []
  const t = (en, zh) => language === 'zh' ? zh : en
  if (!options.length) {
    const next = contactOption(id,method,ruleId)
    return <section className="sorty-empty">
      {t('No mapped drop-offs for this option.', '这个选项没有对应的投放点。')}
      {next?.contacts.length>0 && <details><summary>{t('Phone contacts','电话联系')} ({next.contacts.length})</summary>
        {next.contacts.map(p=><div key={p.name+p.phone}><a href={'tel:'+p.phone.replace(/[^+\d]/g,'')}>{p.name} · {p.phone}</a></div>)}</details>}
      {next?.link && <div><a href={next.link[0]} target="_blank" rel="noreferrer">{next.link[1]}</a></div>}
      {next?.directory && <button onClick={()=>onMap(next.directory.filter)}>{t('Other directory leads','其他可咨询的地点')}</button>}
    </section>
  }
  function useZip(e) {
    e.preventDefault()
    if (!zips[zip]) {
      setStatus(t('Enter a valid NYC ZIP code.', '请输入有效的纽约市邮编。'))
      return
    }
    setStatus('')
    setOrigin({ zip, point: zips[zip] })
    setZip('')
  }
  function useLocation() {
    setPending(true)
    setStatus('')
    locate(point => {
      setPending(false)
      setOrigin({ point })
      setZip('')
    }, message => {
      setPending(false)
      setStatus(t(message + ' You can use a ZIP instead.', '定位失败，请输入邮编。'))
    })
  }
  return <section className="sorty-near" aria-label={ui.nearby}>
    <b>{origin ? t('Nearest matches', '附近匹配的地点') : t('Find nearby places', '查找附近地点')}</b>
    <form onSubmit={useZip}>
      <input inputMode="numeric" aria-label={language === 'en' ? 'NYC ZIP code' : ui.zip} placeholder={ui.zip} maxLength={5} value={zip}
        onChange={e => { setZip(e.target.value.replace(/\D/g, '')); setStatus('') }} />
      <button type="submit" disabled={pending || zip.length !== 5}>{ui.go}</button>
      <button type="button" disabled={pending} onClick={useLocation}><LocateFixed size={14} />{pending ? '…' : ui.locate}</button>
    </form>
    {status && <div role="status">{status}</div>}
    {origin && <>
      <div className="sorty-distance">{origin.zip ? t('From the center of ', '距邮编中心 ') + origin.zip : t('From your location', '距当前位置')}
        {' · '}{t('straight line', '直线距离')}
        <button type="button" className="linkish" onClick={() => { setOrigin(null); setStatus('') }}>{ui.clear}</button>
      </div>
      {sites.map(({ site, miles, map, key, title }) => <div className="sorty-place" key={key}>
        <div><b>{site.name}</b><span>{miles.toFixed(1)} mi</span></div>
        {site.address && <div>{site.address}</div>}
        <small>{title} · {t(evidenceLabels[evidence(site)], ({confirmed:'机构已确认',public:'公开资料列明',contact:'请先联系',license:'仅有营业许可'})[evidence(site)])}</small>
        <div className="sorty-links">
          <a href={placeDirections(site)} target="_blank" rel="noreferrer"><Navigation size={13} />{ui.directions}</a>
          {map && <button type="button" onClick={() => onMap(map)}><MapPin size={13} />{ui.map}</button>}
        </div>
      </div>)}
      <small>{t('Confirm hours and acceptance before visiting.', '出发前请确认开放时间和接收条件。')}</small>
    </>}
  </section>
}
