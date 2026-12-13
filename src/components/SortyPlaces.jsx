import { useMemo, useState } from 'react'
import { LocateFixed, MapPin, Navigation } from 'lucide-react'
import zips from '../data/nyc-zips.json'
import { locate } from '../lib/geo'
import { nearest, placeOptions } from '../lib/sortyPlaces'
import { placeDirections } from '../lib/guideOptions'

export default function SortyPlaces({ id, method, origin, setOrigin, onMap, chinese }) {
  const [zip, setZip] = useState('')
  const [status, setStatus] = useState('')
  const [pending, setPending] = useState(false)
  const options = useMemo(() => placeOptions(id, method), [id, method])
  const sites = origin ? nearest(options, origin.point) : []
  const t = (en, zh) => chinese ? zh : en
  if (!options.length) return <p className="sorty-empty">{t('No mapped drop-offs for this option. Check the guide for other ways to handle this item.', '这个选项没有对应的投放点，请打开指南查看其他处理方法。')}</p>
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
  return <section className="sorty-near" aria-label={t('Nearby places', '附近地点')}>
    <b>{origin ? t('Nearest matches', '附近匹配的地点') : t('Find nearby places', '查找附近地点')}</b>
    <form onSubmit={useZip}>
      <input inputMode="numeric" aria-label="NYC ZIP code" placeholder={t('NYC ZIP', '纽约邮编')} maxLength={5} value={zip}
        onChange={e => { setZip(e.target.value.replace(/\D/g, '')); setStatus('') }} />
      <button type="submit" disabled={pending || zip.length !== 5}>{t('Go', '查找')}</button>
      <button type="button" disabled={pending} onClick={useLocation}><LocateFixed size={14} />{pending ? '…' : t('Near me', '定位')}</button>
    </form>
    {status && <div role="status">{status}</div>}
    {origin && <>
      <div className="sorty-distance">{origin.zip ? t('From the center of ', '距邮编中心 ') + origin.zip : t('From your location', '距当前位置')}
        {' · '}{t('straight line', '直线距离')}
        <button type="button" className="linkish" onClick={() => { setOrigin(null); setStatus('') }}>{t('Clear', '清除')}</button>
      </div>
      {sites.map(({ site, miles, map, key, title }) => <div className="sorty-place" key={key}>
        <div><b>{site.name}</b><span>{miles.toFixed(1)} mi</span></div>
        {site.address && <div>{site.address}</div>}
        <small>{title}</small>
        <div className="sorty-links">
          <a href={placeDirections(site)} target="_blank" rel="noreferrer"><Navigation size={13} />{t('Directions', '路线')}</a>
          {map && <button type="button" onClick={() => onMap(map)}><MapPin size={13} />{t('Map', '地图')}</button>}
        </div>
      </div>)}
      <small>{t('Confirm hours and acceptance before visiting.', '出发前请确认开放时间和接收条件。')}</small>
    </>}
  </section>
}
