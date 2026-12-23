import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { catalogOptions, couriers, type CourierRecord } from './couriers'
import { fetchCouriers } from '../../services/api'

function useCatalogState() {
  const [records, setRecords] = useState<CourierRecord[]>([])
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let current = true
    fetchCouriers().then(({ data }) => {
      if (current) setRecords(data)
    }).catch(() => {
      if (current) setFailed(true)
    })
    return () => { current = false }
  }, [])

  return useMemo(() => {
    const options = catalogOptions(records)
    const active = records.length ? options.filter((item) => item.active) : couriers
    const lookup = (code: string) => options.find((item) => item.code === code)
      ?? couriers.find((item) => item.code === code) ?? couriers[0]
    return { active, lookup, records, setRecords, failed }
  }, [records, failed])
}

const Catalog = createContext<ReturnType<typeof useCatalogState> | null>(null)

export function CourierCatalog({ children }: { children: ReactNode }) {
  const state = useCatalogState()
  return <Catalog.Provider value={state}>{children}</Catalog.Provider>
}

export function useCouriers() {
  const value = useContext(Catalog)
  if (!value) throw new Error('Catálogo indisponível')
  return value
}
