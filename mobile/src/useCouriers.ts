import { useEffect, useState } from 'react'
import { fetchCouriers } from './api'

const defaults = [
  {
    code: 'paper-swallow',
    label: 'Andorinha de Papel',
    image: require('../assets/couriers/paper-swallow-icon.png'),
  },
  {
    code: 'postal-cat',
    label: 'Gatinho Carteiro',
    image: require('../assets/couriers/postal-cat-icon.png'),
  },
  {
    code: 'little-dragon',
    label: 'Dragão Mensageiro',
    image: require('../assets/couriers/little-dragon-icon.png'),
  },
]

export function useCouriers() {
  const [catalog, setCatalog] = useState({
    all: defaults,
    active: defaults,
    loaded: false,
  })
  useEffect(() => {
    let current = true
    fetchCouriers().then(({ data }) => {
      if (!current) return
      const all = data.map(({ code, label, art, active, image_url }) => ({
        code,
        label,
        active,
        image: image_url
          ? { uri: image_url }
          : defaults.find((item) => item.code === art)?.image ?? defaults[0].image,
      }))
      const active = all.filter((item) => item.active)
      if (active.length) setCatalog({ all, active, loaded: true })
    }).catch(() => {
      // Keep bundled illustrations available offline.
    })
    return () => { current = false }
  }, [])
  return catalog
}
