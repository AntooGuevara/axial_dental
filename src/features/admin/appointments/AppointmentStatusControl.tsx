import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { Check, ChevronDown, RefreshCw, X } from "lucide-react"
import { notifyDataChanged } from "../../../lib/data-events"
import { getCurrentClinicRole } from "../shared/api"
import type {
  Appointment,
  AppointmentDatabaseStatus,
  ClinicRole,
} from "../shared/model"
import { StatusBadge } from "../shared/ui"
import {
  AppointmentStatusConflictError,
  transitionAppointmentStatus,
} from "./api"
import {
  appointmentStatusLabels,
  appointmentStatusStyles,
  appointmentTransitionNeedsReason,
  getAllowedAppointmentTransitions,
} from "./model"
import useAppointmentClock from "./useAppointmentClock"

function AppointmentStatusDialog({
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
  const [selectedStatus, setSelectedStatus] =
    useState<AppointmentDatabaseStatus>()
  const [reason, setReason] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const now = useAppointmentClock(appointment.startsAt)

  const availableStatuses = (clinicRole: ClinicRole) =>
    getAllowedAppointmentTransitions(
      appointment.databaseStatus,
      clinicRole,
      appointment.startsAt,
      now,
    )
  const allowedStatuses = role ? availableStatuses(role) : []
  const reasonRequired = selectedStatus
    ? appointmentTransitionNeedsReason(selectedStatus)
    : false
  const canSubmit =
    Boolean(selectedStatus) &&
    !loading &&
    !submitting &&
    (!reasonRequired || reason.trim().length >= 5)

  useEffect(() => {
    let active = true
    getCurrentClinicRole()
      .then((result) => {
        if (!active) return
        setRole(result)
        if (result) {
          setSelectedStatus(availableStatuses(result)[0])
        }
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
      aria-labelledby="appointment-status-title"
    >
      <motion.form
        initial={{ y: 16, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 12, opacity: 0, scale: 0.98 }}
        className="w-full max-w-[620px] overflow-hidden rounded-3xl bg-white shadow-[0_30px_80px_rgba(21,52,72,.28)]"
        onSubmit={async (event) => {
          event.preventDefault()
          if (!canSubmit || !selectedStatus) return
          setError("")
          setSubmitting(true)
          try {
            await transitionAppointmentStatus({
              appointmentId: appointment.databaseId,
              currentStatus: appointment.databaseStatus,
              nextStatus: selectedStatus,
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
                : "No fue posible actualizar la cita.",
            )
          } finally {
            setSubmitting(false)
          }
        }}
      >
        <div className="flex items-start justify-between border-b border-[#E7EDF0] px-7 py-6">
          <div className="flex gap-4">
            <span className="grid size-12 place-items-center rounded-2xl bg-[#EAF0FF] text-[#2457F5]">
              <RefreshCw size={21} />
            </span>
            <div>
              <h2
                id="appointment-status-title"
                className="text-xl font-bold text-[#183247]"
              >
                Cambiar estado de cita
              </h2>
              <p className="mt-1 text-[12px] text-[#81929D]">
                {appointment.name} · {appointment.time}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            className="grid size-11 place-items-center rounded-xl text-[#78909E] hover:bg-[#F1F5F7] disabled:opacity-40"
            aria-label="Cerrar"
          >
            <X size={20} />
          </button>
        </div>

        <div className="space-y-6 p-7">
          <div className="flex items-center justify-between rounded-2xl bg-[#F6F9FA] px-4 py-3">
            <span className="text-xs font-semibold text-[#718692]">
              Estado actual
            </span>
            <span
              className={`inline-flex min-h-8 items-center rounded-full px-3 text-xs font-semibold ${appointmentStatusStyles[appointment.databaseStatus]}`}
            >
              {appointmentStatusLabels[appointment.databaseStatus]}
            </span>
          </div>

          {loading ? (
            <p className="text-sm font-semibold text-[#718692]">
              Cargando transiciones disponibles...
            </p>
          ) : allowedStatuses.length ? (
            <fieldset>
              <legend className="text-[13px] font-semibold text-[#385064]">
                Nuevo estado
              </legend>
              <div className="mt-3 grid grid-cols-2 gap-3">
                {allowedStatuses.map((status) => (
                  <label
                    key={status}
                    className={`flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border px-4 text-[13px] font-semibold transition ${
                      selectedStatus === status
                        ? "border-[#2457F5] bg-[#F4F7FF] text-[#2457F5] ring-2 ring-[#EAF0FF]"
                        : "border-[#DCE5EA] text-[#516A79] hover:bg-[#F8FAFB]"
                    }`}
                  >
                    <input
                      type="radio"
                      name="nextStatus"
                      value={status}
                      checked={selectedStatus === status}
                      onChange={() => {
                        setSelectedStatus(status)
                        setError("")
                      }}
                      className="accent-[#2457F5]"
                    />
                    {appointmentStatusLabels[status]}
                  </label>
                ))}
              </div>
            </fieldset>
          ) : (
            <p className="rounded-xl bg-[#F5F8FA] px-4 py-3 text-xs font-semibold text-[#718692]">
              Tu rol no tiene una transición disponible para este estado.
            </p>
          )}

          {selectedStatus && (
            <label className="block text-[13px] font-semibold text-[#385064]">
              Motivo o nota del cambio
              <span className="ml-1 font-normal text-[#91A0AB]">
                {reasonRequired ? "(obligatorio)" : "(opcional)"}
              </span>
              <textarea
                required={reasonRequired}
                minLength={reasonRequired ? 5 : undefined}
                maxLength={500}
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                className="mt-2 min-h-24 w-full resize-none rounded-xl border border-[#DCE5EA] px-4 py-3 text-sm outline-none focus:border-[#2457F5] focus:ring-4 focus:ring-[#EAF0FF]"
                placeholder={
                  reasonRequired
                    ? "Explica el motivo de la cancelación o ausencia"
                    : "Agrega contexto para el historial de la cita"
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
            Cancelar
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="flex min-h-12 items-center gap-2 rounded-xl bg-[#2457F5] px-6 text-[13px] font-bold text-white hover:bg-[#1745D7] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <Check size={18} />
            {submitting ? "Actualizando..." : "Guardar estado"}
          </button>
        </div>
      </motion.form>
    </motion.div>
  )
}

export default function AppointmentStatusControl({
  appointment,
}: {
  appointment: Appointment
}) {
  const [open, setOpen] = useState(false)
  const databaseId = appointment.databaseId
  const databaseStatus = appointment.databaseStatus

  if (!databaseId || !databaseStatus) {
    return <StatusBadge status={appointment.status} />
  }

  const terminal = ["completed", "cancelled", "no_show"].includes(
    databaseStatus,
  )
  const editableAppointment = {
    ...appointment,
    databaseId,
    databaseStatus,
  }

  return (
    <>
      <button
        type="button"
        onClick={() => !terminal && setOpen(true)}
        disabled={terminal}
        className={`inline-flex min-h-9 items-center gap-1.5 rounded-full px-3 text-[12px] font-semibold ${appointmentStatusStyles[databaseStatus]} disabled:cursor-default`}
        aria-label={
          terminal
            ? `Estado ${appointmentStatusLabels[databaseStatus]}`
            : `Cambiar estado actual: ${appointmentStatusLabels[databaseStatus]}`
        }
      >
        <span className="size-1.5 rounded-full bg-current" />
        {appointmentStatusLabels[databaseStatus]}
        {!terminal && <ChevronDown size={13} />}
      </button>
      <AnimatePresence>
        {open && (
          <AppointmentStatusDialog
            appointment={editableAppointment}
            onClose={() => setOpen(false)}
          />
        )}
      </AnimatePresence>
    </>
  )
}
