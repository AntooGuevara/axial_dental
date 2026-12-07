import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { AlertTriangle, CalendarX2, Check, UserX, X } from "lucide-react"
import { notifyDataChanged } from "../../../lib/data-events"
import { getCurrentClinicRole } from "../shared/api"
import type {
  Appointment,
  AppointmentDatabaseStatus,
  ClinicRole,
} from "../shared/model"
import {
  AppointmentStatusConflictError,
  transitionAppointmentStatus,
} from "./api"
import {
  NO_SHOW_GRACE_MINUTES,
  appointmentStatusLabels,
  getAllowedAppointmentTransitions,
} from "./model"
import useAppointmentClock from "./useAppointmentClock"

type AppointmentOutcome = "cancelled" | "no_show"

function AppointmentOutcomeDialog({
  appointment,
  onClose,
}: {
  appointment: Appointment & {
    databaseId: string
    databaseStatus: AppointmentDatabaseStatus
  }
  onClose: () => void
}) {
  const [role, setRole] = useState<ClinicRole | null>(null)
  const [outcome, setOutcome] = useState<AppointmentOutcome>()
  const [reason, setReason] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const now = useAppointmentClock(appointment.startsAt)

  const availableOutcomes = (clinicRole: ClinicRole) =>
    getAllowedAppointmentTransitions(
      appointment.databaseStatus,
      clinicRole,
      appointment.startsAt,
      now,
    ).filter(
      (status): status is AppointmentOutcome =>
        status === "cancelled" || status === "no_show",
    )
  const outcomes = role ? availableOutcomes(role) : []
  const noShowGracePending =
    ["pending", "confirmed", "waiting"].includes(appointment.databaseStatus) &&
    Boolean(appointment.startsAt) &&
    new Date(appointment.startsAt!).getTime() + NO_SHOW_GRACE_MINUTES * 60_000 >
      now.getTime()
  const canSubmit =
    Boolean(outcome) && reason.trim().length >= 5 && !loading && !submitting

  useEffect(() => {
    let active = true
    getCurrentClinicRole()
      .then((result) => {
        if (!active) return
        setRole(result)
        if (result) setOutcome(availableOutcomes(result)[0])
      })
      .catch(() => {
        if (active) setError("No fue posible verificar tus permisos.")
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [appointment.databaseStatus, appointment.startsAt])

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) onClose()
    }
    window.addEventListener("keydown", closeOnEscape)
    return () => window.removeEventListener("keydown", closeOnEscape)
  }, [onClose, submitting])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] grid place-items-center bg-[#173246]/45 p-6 backdrop-blur-[3px]"
      onMouseDown={(event) =>
        event.target === event.currentTarget && !submitting && onClose()
      }
      role="dialog"
      aria-modal="true"
      aria-labelledby="appointment-outcome-title"
    >
      <motion.form
        initial={{ y: 16, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 12, opacity: 0, scale: 0.98 }}
        className="w-full max-w-[600px] overflow-hidden rounded-3xl bg-white shadow-[0_30px_80px_rgba(21,52,72,.28)]"
        onSubmit={async (event) => {
          event.preventDefault()
          if (!canSubmit || !outcome) return
          setError("")
          setSubmitting(true)
          try {
            await transitionAppointmentStatus({
              appointmentId: appointment.databaseId,
              currentStatus: appointment.databaseStatus,
              nextStatus: outcome,
              reason,
            })
            notifyDataChanged()
            onClose()
          } catch (cause) {
            if (cause instanceof AppointmentStatusConflictError) {
              notifyDataChanged()
            }
            setError(
              cause instanceof Error
                ? cause.message
                : "No fue posible registrar la incidencia.",
            )
          } finally {
            setSubmitting(false)
          }
        }}
      >
        <div className="flex items-start justify-between border-b border-[#F0E2E2] bg-[#FFF9F8] px-7 py-6">
          <div className="flex gap-4">
            <span className="grid size-12 place-items-center rounded-2xl bg-[#FBE8E7] text-[#B54D4D]">
              <CalendarX2 size={22} />
            </span>
            <div>
              <h2
                id="appointment-outcome-title"
                className="text-xl font-bold text-[#183247]"
              >
                Cancelación o ausencia
              </h2>
              <p className="mt-1 text-[12px] text-[#7D8F9B]">
                {appointment.name} · {appointment.time}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="grid size-11 place-items-center rounded-xl text-[#78909E] hover:bg-white disabled:opacity-40"
            aria-label="Cerrar"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-5 p-7">
          <div className="flex gap-3 rounded-2xl border border-[#F1D5D2] bg-[#FFF8F7] p-4">
            <AlertTriangle
              size={20}
              className="mt-0.5 shrink-0 text-[#B54D4D]"
            />
            <p className="text-[12px] leading-5 text-[#805050]">
              Este resultado es terminal. La cita conservará su expediente y
              quedará disponible para reagendarse como una nueva cita.
            </p>
          </div>

          {loading ? (
            <p className="text-sm font-semibold text-[#718692]">
              Verificando opciones disponibles...
            </p>
          ) : outcomes.length ? (
            <fieldset>
              <legend className="text-[13px] font-semibold text-[#385064]">
                Resultado de la cita
              </legend>
              <div className="mt-3 grid grid-cols-2 gap-3">
                {outcomes.map((status) => (
                  <label
                    key={status}
                    className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-xl border px-4 text-[13px] font-semibold ${
                      outcome === status
                        ? "border-[#B54D4D] bg-[#FFF5F4] text-[#9B4747] ring-2 ring-[#FBE8E7]"
                        : "border-[#DCE5EA] text-[#516A79]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="outcome"
                      value={status}
                      checked={outcome === status}
                      onChange={() => {
                        setOutcome(status)
                        setError("")
                      }}
                      className="accent-[#B54D4D]"
                    />
                    {status === "cancelled" ? (
                      <CalendarX2 size={17} />
                    ) : (
                      <UserX size={17} />
                    )}
                    {appointmentStatusLabels[status]}
                  </label>
                ))}
              </div>
              {noShowGracePending && (
                <p className="mt-2 text-[11px] leading-5 text-[#8A9AA5]">
                  “No asistió” estará disponible {NO_SHOW_GRACE_MINUTES} minutos
                  después de la hora programada.
                </p>
              )}
            </fieldset>
          ) : (
            <p className="rounded-xl bg-[#F5F8FA] px-4 py-3 text-xs font-semibold text-[#718692]">
              Tu rol no puede registrar una incidencia para este estado.
            </p>
          )}

          {outcome && (
            <label className="block text-[13px] font-semibold text-[#385064]">
              Motivo
              <span className="ml-1 font-normal text-[#91A0AB]">
                (obligatorio)
              </span>
              <textarea
                required
                autoFocus
                minLength={5}
                maxLength={500}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="mt-2 min-h-24 w-full resize-none rounded-xl border border-[#DCE5EA] px-4 py-3 text-sm outline-none focus:border-[#B54D4D] focus:ring-4 focus:ring-[#FBE8E7]"
                placeholder={
                  outcome === "cancelled"
                    ? "Ej. El paciente solicitó cancelar"
                    : "Ej. No se presentó ni respondió al seguimiento"
                }
              />
            </label>
          )}

          {error && (
            <p
              className="rounded-xl bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
              role="alert"
            >
              {error}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-3 border-t border-[#E7EDF0] bg-[#FAFCFD] px-7 py-5">
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="min-h-12 rounded-xl border border-[#D8E2E7] px-6 text-[13px] font-bold text-[#516A79] disabled:opacity-40"
          >
            Volver
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="flex min-h-12 items-center gap-2 rounded-xl bg-[#B54D4D] px-6 text-[13px] font-bold text-white hover:bg-[#963B3B] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Check size={18} />
            {submitting ? "Registrando..." : "Confirmar resultado"}
          </button>
        </div>
      </motion.form>
    </motion.div>
  )
}

export default function AppointmentOutcomeActions({
  appointment,
}: {
  appointment: Appointment
}) {
  const [open, setOpen] = useState(false)
  const databaseId = appointment.databaseId
  const databaseStatus = appointment.databaseStatus
  const terminal =
    !databaseStatus ||
    ["completed", "cancelled", "no_show"].includes(databaseStatus)

  if (!databaseId || !databaseStatus || terminal) return null

  const editableAppointment = {
    ...appointment,
    databaseId,
    databaseStatus,
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="grid size-10 shrink-0 place-items-center rounded-xl border border-[#E8D8D8] text-[#A35B5B] hover:border-[#D9B8B8] hover:bg-[#FFF3F2]"
        aria-label={`Cancelar o registrar ausencia de ${appointment.name}`}
        title="Cancelar o registrar ausencia"
      >
        <CalendarX2 size={16} />
      </button>
      <AnimatePresence>
        {open && (
          <AppointmentOutcomeDialog
            appointment={editableAppointment}
            onClose={() => setOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  )
}
