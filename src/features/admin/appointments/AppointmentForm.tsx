import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { CalendarPlus, Check, X } from "lucide-react"
import { services as defaultServices } from "../shared/model"
import { Field, inputClass } from "../shared/ui"
import { createAppointment } from "./api"
import { listServices } from "../services/api"
import { notifyDataChanged } from "../../../lib/data-events"

export default function AppointmentForm({
  patientName = "",
  defaultDate = "",
  title = "Nueva cita",
  onClose,
}: {
  patientName?: string
  defaultDate?: string
  title?: string
  onClose: () => void
}) {
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [catalogServices, setCatalogServices] = useState(defaultServices)

  useEffect(() => {
    listServices()
      .then(setCatalogServices)
      .catch(() => setError("No fue posible cargar el catálogo actualizado"))
  }, [])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-center bg-[#173246]/40 p-6 backdrop-blur-[3px]"
      onMouseDown={(event) => event.target === event.currentTarget && onClose()}
    >
      <motion.form
        initial={{ y: 16, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 12, opacity: 0, scale: 0.98 }}
        onSubmit={async (event) => {
          event.preventDefault()
          setError("")
          setSubmitting(true)
          const form = new FormData(event.currentTarget)
          try {
            await createAppointment({
              patientName: String(form.get("patientName") || ""),
              phone: String(form.get("phone") || ""),
              date: String(form.get("date") || ""),
              time: String(form.get("time") || ""),
              serviceName: String(form.get("serviceName") || ""),
              status: String(form.get("status") || ""),
              notes: String(form.get("notes") || ""),
            })
            notifyDataChanged()
            onClose()
          } catch (cause) {
            setError(
              cause instanceof Error
                ? cause.message
                : "No fue posible guardar la cita",
            )
          } finally {
            setSubmitting(false)
          }
        }}
        className="w-full max-w-[680px] overflow-hidden rounded-3xl bg-white shadow-[0_30px_80px_rgba(21,52,72,.24)]"
      >
        <div className="flex items-start justify-between border-b border-[#E7EDF0] px-7 py-6">
          <div className="flex gap-4">
            <span className="grid size-12 place-items-center rounded-2xl bg-[#EAF0FF] text-[#2457F5]">
              <CalendarPlus size={22} />
            </span>
            <div>
              <h2 className="text-xl font-bold text-[#183247]">{title}</h2>
              <p className="mt-1 text-[12px] text-[#81929D]">
                Programa el tratamiento y confirma los datos del paciente.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="grid size-12 place-items-center rounded-xl text-[#78909E] hover:bg-[#F1F5F7]"
            aria-label="Cerrar"
          >
            <X size={20} />
          </button>
        </div>
        <div className="grid grid-cols-2 gap-5 p-7">
          <Field label="Paciente">
            <input
              required
              name="patientName"
              defaultValue={patientName}
              className={inputClass}
              placeholder="Nombre completo"
            />
          </Field>
          <Field label="Teléfono">
            <input
              required
              name="phone"
              className={inputClass}
              placeholder="55 0000 0000"
            />
          </Field>
          <Field label="Fecha">
            <input
              required
              name="date"
              type="date"
              defaultValue={defaultDate}
              className={inputClass}
            />
          </Field>
          <Field label="Hora">
            <input required name="time" type="time" className={inputClass} />
          </Field>
          <Field label="Servicio">
            <select
              required
              name="serviceName"
              className={inputClass}
              defaultValue=""
            >
              <option value="" disabled>
                Selecciona un tratamiento
              </option>
              {catalogServices.map((service) => (
                <option key={service.name}>{service.name}</option>
              ))}
            </select>
          </Field>
          <Field label="Estado">
            <select
              name="status"
              className={inputClass}
              defaultValue="Confirmada"
            >
              <option>Confirmada</option>
              <option>Por confirmar</option>
              <option>En espera</option>
            </select>
          </Field>
          <div className="col-span-2">
            <Field label="Notas de la cita" optional>
              <textarea
                name="notes"
                className={`${inputClass} min-h-24 resize-none py-3`}
                placeholder="Motivo, pieza dental o indicaciones especiales..."
              />
            </Field>
          </div>
        </div>
        <div className="flex justify-end gap-3 border-t border-[#E7EDF0] bg-[#FAFCFD] px-7 py-5">
          {error && (
            <p className="mr-auto max-w-xs text-xs font-semibold text-red-600">
              {error}
            </p>
          )}
          <button
            type="button"
            onClick={onClose}
            className="min-h-12 rounded-xl border border-[#D8E2E7] px-6 text-[13px] font-bold text-[#516A79]"
          >
            Cancelar
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="flex min-h-12 items-center gap-2 rounded-xl bg-[#2457F5] px-6 text-[13px] font-bold text-white hover:bg-[#1745D7]"
          >
            <Check size={18} />
            {submitting ? "Guardando..." : "Guardar cita"}
          </button>
        </div>
      </motion.form>
    </motion.div>
  )
}
