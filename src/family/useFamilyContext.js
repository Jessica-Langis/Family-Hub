import { useMemo } from 'react'
import useFamilyData, { useTick } from './useFamilyData'
import { useWeather } from '../hooks/useWeather'
import { deriveContext, now } from './context'

// The family's data, read for meaning (see context.js), kept current: it
// re-reads whenever the data changes and once a minute for the clock —
// countdowns, "that event's over" and time-of-day messages don't wait
// for the 15-minute data refresh.
export default function useFamilyContext() {
  const { data, status } = useFamilyData()
  const { days } = useWeather()
  useTick(60000)
  const minute = Math.floor(now().getTime() / 60000)
  const ctx = useMemo(() => deriveContext(data || {}, days, now()),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, days, minute])
  return { ctx, data: data || {}, status, weather: days }
}
