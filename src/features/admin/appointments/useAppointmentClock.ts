import { useEffect, useState } from "react"
import { NO_SHOW_GRACE_MINUTES } from "./model"

export default function useAppointmentClock(startsAt?: string) {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    setNow(new Date())
    if (!startsAt) return

    const availableAt =
      new Date(startsAt).getTime() + NO_SHOW_GRACE_MINUTES * 60_000
    if (!Number.isFinite(availableAt)) return

    let timer: number | undefined
    const schedule = () => {
      const remaining = availableAt - Date.now()
      if (remaining <= 0) {
        setNow(new Date())
        return
      }
      timer = window.setTimeout(schedule, Math.min(remaining + 25, 60_000))
    }
    schedule()

    return () => {
      if (timer !== undefined) window.clearTimeout(timer)
    }
  }, [startsAt])

  return now
}
