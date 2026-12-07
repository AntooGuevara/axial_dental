import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { AlertTriangle, CalendarX, UserRoundX, X } from "lucide-react"
import { notifyDataChanged } from "../../../lib/data-events"
import {
  OpenAppointmentsRequireConfirmationError,
  deactivatePatient,
  getPatientDeactivationImpact,
} from "./api"

interface DeactivationPatient {
  id: string
  name: string
}

export default function PatientDeactivateDialog({
  patient,
  onClose,
}: {
  patient: DeactivationPatient
  onClose: () => void
}) {
  const [openAppointments, setOpenAppointments] = useState(0)
  const [loading, setLoading] = useState(true)
  const [impactReady, setImpactReady] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [cancelAppointments, setCancelAppointments] = useState(false)
  const [reason, setReason] = useState("")
  const [confirmation, setConfirmation] = useState("")
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    getPatientDeactivationImpact(patient.id)
      .then(({ openAppointments: count }) => {
        if (!active) return
        setOpenAppointments(count)
        setImpactReady(true)
      })
      .catch((cause) => {
        if (!active) return
        setError(
          cause instanceof Error
            ? cause.message
            : "No fue posible revisar al paciente.",
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [patient.id])

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) onClose()
    }
    window.addEventListener("keydown", closeOnEscape)
    return () => window.removeEventListener("keydown", closeOnEscape)
  }, [onClose, submitting])

  const canSubmit =
    !loading &&
    impactReady &&
    !submitting &&
    reason.trim().length >= 5 &&
    confirmation === "DESACTIVAR" &&
    (openAppointments === 0 || cancelAppointments)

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
      aria-labelledby="deactivate-patient-title"
    >
      <motion.form
        initial={{ y: 16, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 12, opacity: 0, scale: 0.98 }}
        className="w-full max-w-[620px] overflow-hidden rounded-3xl bg-white shadow-[0_30px_80px_rgba(21,52,72,.28)]"
        onSubmit={async (event) => {
          event.preventDefault()
          if (!canSubmit) return
          setError("")
          setSubmitting(true)
          try {
            await deactivatePatient({
              patientId: patient.id,
              reason,
              cancelOpenAppointments: cancelAppointments,
            })
            notifyDataChanged()
            onClose()
          } catch (cause) {
            if (cause instanceof OpenAppointmentsRequireConfirmationError) {
              try {
                const impact = await getPatientDeactivationImpact(patient.id)
                setOpenAppointments(impact.openAppointments)
                setCancelAppointments(false)
                setImpactReady(true)
              } catch {
                setImpactReady(false)
              }
            }
            setError(
              cause instanceof Error
                ? cause.message
                : "No fue posible desactivar al paciente.",
            )
          } finally {
            setSubmitting(false)
          }
        }}
      >
        <div className="flex items-start justify-between border-b border-[#F0E2E2] bg-[#FFF9F8] px-7 py-6">
          <div className="flex gap-4">
            <span className="grid size-12 place-items-center rounded-2xl bg-[#FBE8E7] text-[#B54D4D]">
              <UserRoundX size={22} />
            </span>
            <div>
              <h2
                id="deactivate-patient-title"
                className="text-xl font-bold text-[#183247]"
              >
                Desactivar paciente
              </h2>
              <p className="mt-1 text-[12px] text-[#7D8F9B]">
                Esta acción está restringida a administradores.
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
            <div>
              <p className="text-[13px] font-bold text-[#713A3A]">
                {patient.name} dejará de aparecer en el directorio activo.
              </p>
              <p className="mt-1 text-[12px] leading-5 text-[#8A5A5A]">
                Su expediente, consultas, odontograma y archivos no serán
                eliminados. La operación quedará registrada para auditoría.
              </p>
            </div>
          </div>

          {loading ? (
            <p className="rounded-xl bg-[#F5F8FA] px-4 py-3 text-xs font-semibold text-[#718692]">
              Revisando citas abiertas...
            </p>
          ) : openAppointments > 0 ? (
            <label className="flex cursor-pointer gap-3 rounded-2xl border border-[#E9D9B9] bg-[#FFF9EA] p-4">
              <input
                type="checkbox"
                checked={cancelAppointments}
                onChange={(event) =>
                  setCancelAppointments(event.target.checked)
                }
                className="mt-1 size-4 accent-[#B87922]"
              />
              <span>
                <span className="flex items-center gap-2 text-[13px] font-bold text-[#78531E]">
                  <CalendarX size={17} />
                  Cancelar {openAppointments}{" "}
                  {openAppointments === 1 ? "cita abierta" : "citas abiertas"}
                </span>
                <span className="mt-1 block text-[11px] leading-5 text-[#8B6B3C]">
                  Debes confirmar esta opción para evitar citas activas
                  asociadas a un paciente desactivado.
                </span>
              </span>
            </label>
          ) : (
            <p className="rounded-xl bg-[#F0F7F3] px-4 py-3 text-xs font-semibold text-[#397057]">
              El paciente no tiene citas abiertas.
            </p>
          )}

          <label className="block text-[13px] font-semibold text-[#385064]">
            Motivo de desactivación
            <textarea
              required
              autoFocus
              minLength={5}
              maxLength={500}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="mt-2 min-h-24 w-full resize-none rounded-xl border border-[#DCE5EA] px-4 py-3 text-sm outline-none focus:border-[#2457F5] focus:ring-4 focus:ring-[#EAF0FF]"
              placeholder="Ej. Registro duplicado o solicitud del paciente"
            />
          </label>

          <label className="block text-[13px] font-semibold text-[#385064]">
            Escribe <strong>DESACTIVAR</strong> para confirmar
            <input
              required
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
              className="mt-2 min-h-12 w-full rounded-xl border border-[#DCE5EA] px-4 text-sm outline-none focus:border-[#B54D4D] focus:ring-4 focus:ring-[#FBE8E7]"
              autoComplete="off"
            />
          </label>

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
            Conservar paciente
          </button>
          <button
            type="submit"
            disabled={!canSubmit}
            className="flex min-h-12 items-center gap-2 rounded-xl bg-[#B54D4D] px-6 text-[13px] font-bold text-white hover:bg-[#963B3B] disabled:cursor-not-allowed disabled:opacity-45"
          >
            <UserRoundX size={18} />
            {submitting ? "Desactivando..." : "Desactivar paciente"}
          </button>
        </div>
      </motion.form>
    </motion.div>
  )
}
