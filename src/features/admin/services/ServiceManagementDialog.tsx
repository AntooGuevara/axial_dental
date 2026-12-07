import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { Archive, Check, RotateCcw, Trash2, X } from "lucide-react"
import { notifyDataChanged } from "../../../lib/data-events"
import type { Service } from "../shared/model"
import {
  getServiceRemovalImpact,
  manageServiceStatus,
  type ServiceRemovalImpact,
} from "./api"
import type { ServiceAction } from "./model"

export default function ServiceManagementDialog({
  service,
  onClose,
}: {
  service: Service & { id: string }
  onClose: () => void
}) {
  const [impact, setImpact] = useState<ServiceRemovalImpact>()
  const [action, setAction] = useState<ServiceAction>(
    service.active === false ? "reactivate" : "deactivate",
  )
  const [reason, setReason] = useState("")
  const [confirmation, setConfirmation] = useState("")
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState("")

  useEffect(() => {
    let active = true
    getServiceRemovalImpact(service.id)
      .then((result) => {
        if (!active) return
        setImpact(result)
        setAction(result.active ? "deactivate" : "reactivate")
      })
      .catch((cause) => {
        if (!active) return
        setError(
          cause instanceof Error
            ? cause.message
            : "No fue posible revisar el servicio.",
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [service.id])

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) onClose()
    }
    window.addEventListener("keydown", closeOnEscape)
    return () => window.removeEventListener("keydown", closeOnEscape)
  }, [onClose, submitting])

  const canSubmit =
    Boolean(impact) &&
    !loading &&
    !submitting &&
    reason.trim().length >= 5 &&
    (action !== "delete" || confirmation === "ELIMINAR")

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
      aria-labelledby="service-management-title"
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
            await manageServiceStatus({
              serviceId: service.id,
              action,
              reason,
            })
            notifyDataChanged()
            onClose()
          } catch (cause) {
            setError(
              cause instanceof Error
                ? cause.message
                : "No fue posible gestionar el servicio.",
            )
          } finally {
            setSubmitting(false)
          }
        }}
      >
        <div className="flex items-start justify-between border-b border-[#E7EDF0] px-7 py-6">
          <div className="flex gap-4">
            <span className="grid size-12 place-items-center rounded-2xl bg-[#F2EDF9] text-[#7653A6]">
              <Archive size={21} />
            </span>
            <div>
              <h2
                id="service-management-title"
                className="text-xl font-bold text-[#183247]"
              >
                Gestionar servicio
              </h2>
              <p className="mt-1 text-[12px] text-[#81929D]">{service.name}</p>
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

        <div className="space-y-5 p-7">
          {loading ? (
            <p className="text-sm font-semibold text-[#718692]">
              Revisando referencias clínicas...
            </p>
          ) : impact ? (
            <>
              <div className="grid grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#F5F8FA] p-4">
                  <span className="text-[10px] font-bold uppercase tracking-[1px] text-[#8A9AA5]">
                    Citas relacionadas
                  </span>
                  <strong className="mt-1 block text-xl text-[#29475A]">
                    {impact.appointmentReferences}
                  </strong>
                </div>
                <div className="rounded-xl bg-[#F5F8FA] p-4">
                  <span className="text-[10px] font-bold uppercase tracking-[1px] text-[#8A9AA5]">
                    Planes de tratamiento
                  </span>
                  <strong className="mt-1 block text-xl text-[#29475A]">
                    {impact.treatmentPlanReferences}
                  </strong>
                </div>
              </div>

              <fieldset>
                <legend className="text-[13px] font-semibold text-[#385064]">
                  Acción
                </legend>
                <div className="mt-3 space-y-3">
                  {impact.active ? (
                    <label className="flex cursor-pointer gap-3 rounded-xl border border-[#DCE5EA] p-4">
                      <input
                        type="radio"
                        name="action"
                        checked={action === "deactivate"}
                        onChange={() => {
                          setAction("deactivate")
                          setConfirmation("")
                        }}
                        className="mt-1 accent-[#2457F5]"
                      />
                      <span>
                        <span className="block text-[13px] font-bold text-[#29475A]">
                          Desactivar
                        </span>
                        <span className="mt-1 block text-[11px] leading-5 text-[#81929D]">
                          Oculta el servicio de reservas y cotizaciones sin
                          alterar su historial.
                        </span>
                      </span>
                    </label>
                  ) : (
                    <label className="flex cursor-pointer gap-3 rounded-xl border border-[#DCE5EA] p-4">
                      <input
                        type="radio"
                        name="action"
                        checked={action === "reactivate"}
                        onChange={() => {
                          setAction("reactivate")
                          setConfirmation("")
                        }}
                        className="mt-1 accent-[#2457F5]"
                      />
                      <RotateCcw size={17} className="mt-0.5 text-[#2457F5]" />
                      <span>
                        <span className="block text-[13px] font-bold text-[#29475A]">
                          Reactivar
                        </span>
                        <span className="mt-1 block text-[11px] leading-5 text-[#81929D]">
                          Vuelve a mostrarlo en reservas y cotizaciones.
                        </span>
                      </span>
                    </label>
                  )}

                  <label
                    className={`flex gap-3 rounded-xl border p-4 ${
                      impact.canDelete
                        ? "cursor-pointer border-[#E8D8D8]"
                        : "cursor-not-allowed border-[#E7EDF0] bg-[#F8FAFB] opacity-60"
                    }`}
                  >
                    <input
                      type="radio"
                      name="action"
                      disabled={!impact.canDelete}
                      checked={action === "delete"}
                      onChange={() => setAction("delete")}
                      className="mt-1 accent-[#B54D4D]"
                    />
                    <Trash2 size={17} className="mt-0.5 text-[#B54D4D]" />
                    <span>
                      <span className="block text-[13px] font-bold text-[#8E4545]">
                        Eliminar definitivamente
                      </span>
                      <span className="mt-1 block text-[11px] leading-5 text-[#8A6A6A]">
                        {impact.canDelete
                          ? "Disponible porque el servicio nunca ha sido utilizado."
                          : "No disponible mientras existan referencias clínicas."}
                      </span>
                    </span>
                  </label>
                </div>
              </fieldset>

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
                  className="mt-2 min-h-24 w-full resize-none rounded-xl border border-[#DCE5EA] px-4 py-3 text-sm outline-none focus:border-[#2457F5] focus:ring-4 focus:ring-[#EAF0FF]"
                  placeholder="Describe por qué se realiza este cambio"
                />
              </label>

              {action === "delete" && (
                <label className="block text-[13px] font-semibold text-[#8E4545]">
                  Escribe <strong>ELIMINAR</strong> para confirmar
                  <input
                    value={confirmation}
                    onChange={(event) => setConfirmation(event.target.value)}
                    className="mt-2 min-h-12 w-full rounded-xl border border-[#E3CACA] px-4 text-sm outline-none focus:border-[#B54D4D] focus:ring-4 focus:ring-[#FBE8E7]"
                    autoComplete="off"
                  />
                </label>
              )}
            </>
          ) : null}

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
            className={`flex min-h-12 items-center gap-2 rounded-xl px-6 text-[13px] font-bold text-white disabled:cursor-not-allowed disabled:opacity-45 ${
              action === "delete"
                ? "bg-[#B54D4D] hover:bg-[#963B3B]"
                : "bg-[#2457F5] hover:bg-[#1745D7]"
            }`}
          >
            <Check size={18} />
            {submitting
              ? "Procesando..."
              : action === "delete"
                ? "Eliminar servicio"
                : action === "reactivate"
                  ? "Reactivar servicio"
                  : "Desactivar servicio"}
          </button>
        </div>
      </motion.form>
    </motion.div>
  )
}
