import { useState } from "react"
import { motion } from "framer-motion"
import { Check, CircleDollarSign, X } from "lucide-react"
import type { Service } from "../shared/model"
import { Field, inputClass } from "../shared/ui"
import { saveService } from "./api"
import { notifyDataChanged } from "../../../lib/data-events"

export default function ServiceForm({
  service,
  onClose,
  onSave,
}: {
  service?: Service
  onClose: () => void
  onSave: (service: Service) => void
}) {
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)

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
          const maxPrice = Number(form.get("maxPrice")) || undefined
          const updatedService = {
            id: service?.id,
            name: String(form.get("name") || "").trim(),
            price: Number(form.get("price")) || 0,
            maxPrice,
            group: String(
              form.get("group") || "restoration",
            ) as "health" | "aesthetic" | "restoration",
            active: service?.active ?? true,
            durationMinutes: Number(form.get("durationMinutes")) || 60,
            description: String(form.get("description") || ""),
          }
          try {
            const savedService = await saveService(updatedService)
            notifyDataChanged()
            onSave(savedService)
          } catch (cause) {
            setError(
              cause instanceof Error
                ? cause.message
                : "No fue posible guardar el servicio",
            )
          } finally {
            setSubmitting(false)
          }
        }}
        className="w-full max-w-[620px] overflow-hidden rounded-3xl bg-white shadow-[0_30px_80px_rgba(21,52,72,.24)]"
      >
        <div className="flex items-start justify-between border-b border-[#E7EDF0] px-7 py-6">
          <div className="flex gap-4">
            <span className="grid size-12 place-items-center rounded-2xl bg-[#EAF0FF] text-[#2457F5]">
              <CircleDollarSign size={22} />
            </span>
            <div>
              <h2 className="text-xl font-bold text-[#183247]">
                {service ? "Editar servicio" : "Agregar servicio"}
              </h2>
              <p className="mt-1 text-[12px] text-[#81929D]">
                Configura la información que aparecerá en el cotizador.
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
          <div className="col-span-2">
            <Field label="Nombre del servicio">
              <input
                required
                name="name"
                defaultValue={service?.name}
                className={inputClass}
                placeholder="Ej. Limpieza dental"
              />
            </Field>
          </div>
          <Field label="Precio mínimo">
            <input
              required
              name="price"
              type="number"
              min="0"
              defaultValue={service?.price}
              className={inputClass}
              placeholder="0"
            />
          </Field>
          <Field label="Precio máximo" optional>
            <input
              type="number"
              name="maxPrice"
              min="0"
              defaultValue={service?.maxPrice}
              className={inputClass}
              placeholder="Solo si maneja rango"
            />
          </Field>
          <Field label="Categoría">
            <select
              name="group"
              className={inputClass}
              defaultValue={service?.group ?? "restoration"}
            >
              <option value="health">Salud y Prevención</option>
              <option value="aesthetic">Estética y Diseño</option>
              <option value="restoration">Corrección y Restauración</option>
            </select>
          </Field>
          <Field label="Duración estimada">
            <select
              name="durationMinutes"
              className={inputClass}
              defaultValue={service?.durationMinutes ?? 60}
            >
              <option value={30}>30 min</option>
              <option value={60}>45–60 min</option>
              <option value={90}>90 min</option>
              <option value={120}>Varias sesiones</option>
            </select>
          </Field>
          <div className="col-span-2">
            <Field label="Descripción">
              <textarea
                name="description"
                defaultValue={service?.description}
                maxLength={1000}
                className={`${inputClass} min-h-24 resize-none py-3`}
                placeholder="Describe brevemente el tratamiento..."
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
            {submitting ? "Guardando..." : "Guardar servicio"}
          </button>
        </div>
      </motion.form>
    </motion.div>
  )
}
