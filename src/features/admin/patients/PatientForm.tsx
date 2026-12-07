import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { Check, UserRound, X } from "lucide-react"
import { Field, inputClass } from "../shared/ui"
import { createPatient, getPatient, updatePatient } from "./api"
import {
  localDateString,
  type PatientDetails,
  type PatientInput,
} from "./model"
import { notifyDataChanged } from "../../../lib/data-events"

export default function PatientForm({
  patientId,
  onClose,
}: {
  patientId?: string
  onClose: () => void
}) {
  const [error, setError] = useState("")
  const [submitting, setSubmitting] = useState(false)
  const [loading, setLoading] = useState(Boolean(patientId))
  const [patient, setPatient] = useState<PatientDetails | null>(null)
  const isEditing = Boolean(patientId)

  useEffect(() => {
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !submitting) onClose()
    }
    window.addEventListener("keydown", closeOnEscape)
    return () => window.removeEventListener("keydown", closeOnEscape)
  }, [onClose, submitting])

  useEffect(() => {
    if (!patientId) return

    let active = true
    setLoading(true)
    getPatient(patientId)
      .then((result) => {
        if (active) setPatient(result)
      })
      .catch((cause) => {
        if (!active) return
        setError(
          cause instanceof Error
            ? cause.message
            : "No fue posible cargar el paciente",
        )
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [patientId])

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 grid place-items-center bg-[#173246]/40 p-6 backdrop-blur-[3px]"
      onMouseDown={(event) =>
        event.target === event.currentTarget && !submitting && onClose()
      }
      role="dialog"
      aria-modal="true"
      aria-labelledby="patient-form-title"
    >
      <motion.div
        initial={{ y: 18, opacity: 0, scale: 0.98 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 14, opacity: 0, scale: 0.98 }}
        className="w-full max-w-[860px] overflow-hidden rounded-3xl bg-white shadow-[0_30px_80px_rgba(21,52,72,.24)]"
      >
        <div className="flex items-start justify-between border-b border-[#E7EDF0] px-8 py-6">
          <div className="flex gap-4">
            <span className="grid size-12 place-items-center rounded-2xl bg-[#E8F2F7] text-[#2457F5]">
              <UserRound size={22} />
            </span>
            <div>
              <h2
                id="patient-form-title"
                className="text-xl font-bold tracking-[-0.4px] text-[#183247]"
              >
                {isEditing ? "Editar paciente" : "Registrar nuevo paciente"}
              </h2>
              <p className="mt-1 text-[13px] text-[#7D8F9B]">
                {isEditing
                  ? "Actualiza los datos de identificación y contacto."
                  : "Captura sus datos para crear un expediente clínico."}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={submitting}
            aria-label="Cerrar"
            className="grid size-12 place-items-center rounded-xl text-[#78909E] hover:bg-[#F1F5F7] disabled:opacity-40"
          >
            <X size={21} />
          </button>
        </div>

        {loading ? (
          <div
            className="grid min-h-[390px] place-items-center px-8 py-7 text-sm font-semibold text-[#718692]"
            aria-live="polite"
          >
            Cargando datos del paciente...
          </div>
        ) : isEditing && !patient ? (
          <div className="grid min-h-[390px] place-items-center px-8 py-7">
            <div className="text-center">
              <p className="text-sm font-semibold text-red-600">
                {error || "No fue posible cargar el paciente"}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="mt-5 min-h-11 rounded-xl border border-[#D8E2E7] px-6 text-[13px] font-bold text-[#516A79]"
              >
                Cerrar
              </button>
            </div>
          </div>
        ) : (
          <form
            key={patient?.id ?? "new-patient"}
            className="px-8 py-7"
            onSubmit={async (event) => {
              event.preventDefault()
              setError("")
              setSubmitting(true)
              const form = new FormData(event.currentTarget)
              const input: PatientInput = {
                fullName: String(form.get("fullName") || ""),
                birthDate: String(form.get("birthDate") || ""),
                phone: String(form.get("phone") || ""),
                whatsapp: String(form.get("whatsapp") || ""),
                email: String(form.get("email") || ""),
                sex: String(
                  form.get("sex") || "unspecified",
                ) as PatientInput["sex"],
                address: String(form.get("address") || ""),
              }
              try {
                if (patientId) {
                  await updatePatient(patientId, patient!.updatedAt, input)
                } else {
                  await createPatient(input)
                }
                notifyDataChanged()
                onClose()
              } catch (cause) {
                setError(
                  cause instanceof Error
                    ? cause.message
                    : "No fue posible guardar el paciente",
                )
              } finally {
                setSubmitting(false)
              }
            }}
          >
            <div className="mb-6 flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-full bg-[#2457F5] text-xs font-bold text-white">
                1
              </span>
              <h3 className="text-sm font-bold text-[#28465A]">
                Datos de identificación
              </h3>
              <div className="ml-2 h-px flex-1 bg-[#E6ECEF]" />
            </div>
            <div className="grid grid-cols-2 gap-x-5 gap-y-5">
              <Field label="Nombre completo">
                <input
                  required
                  name="fullName"
                  defaultValue={patient?.fullName}
                  minLength={2}
                  maxLength={160}
                  autoFocus
                  className={inputClass}
                  placeholder="Ej. Sofía Hernández García"
                />
              </Field>
              <Field label="Fecha de nacimiento">
                <input
                  required
                  name="birthDate"
                  type="date"
                  defaultValue={patient?.birthDate}
                  max={localDateString()}
                  className={inputClass}
                />
              </Field>
              <Field label="Teléfono celular y WhatsApp">
                <div className="mt-2 flex min-h-12 overflow-hidden rounded-xl border border-[#DCE5EA] bg-white focus-within:border-[#2457F5] focus-within:ring-4 focus-within:ring-[#EAF0FF]">
                  <span className="flex items-center border-r border-[#E1E8EC] px-3 text-sm text-[#506877]">
                    MX +52
                  </span>
                  <input
                    required
                    name="phone"
                    defaultValue={patient?.phone}
                    inputMode="tel"
                    minLength={7}
                    maxLength={30}
                    className="min-w-0 flex-1 px-4 text-sm outline-none"
                    placeholder="55 0000 0000"
                  />
                </div>
              </Field>
              <Field label="WhatsApp" optional>
                <input
                  name="whatsapp"
                  defaultValue={patient?.whatsapp}
                  inputMode="tel"
                  minLength={7}
                  maxLength={30}
                  className={inputClass}
                  placeholder="Si es diferente al teléfono"
                />
              </Field>
              <Field label="Correo electrónico" optional>
                <input
                  type="email"
                  name="email"
                  defaultValue={patient?.email}
                  maxLength={320}
                  className={inputClass}
                  placeholder="paciente@email.com"
                />
              </Field>
              <Field label="Sexo">
                <div className="mt-2 flex min-h-12 items-center gap-6 rounded-xl border border-[#DCE5EA] px-4">
                  {[
                    ["Femenino", "female"],
                    ["Masculino", "male"],
                    ["Otro", "other"],
                    ["No especificado", "unspecified"],
                  ].map(([option, value], index) => (
                    <label
                      key={option}
                      className="flex items-center gap-2 text-[13px] font-medium text-[#526A79]"
                    >
                      <input
                        defaultChecked={
                          patient ? patient.sex === value : index === 0
                        }
                        type="radio"
                        name="sex"
                        value={value}
                        className="accent-[#2457F5]"
                      />
                      {option}
                    </label>
                  ))}
                </div>
              </Field>
              <Field label="Domicilio completo">
                <textarea
                  name="address"
                  defaultValue={patient?.address}
                  maxLength={500}
                  className={`${inputClass} min-h-20 resize-none py-3`}
                  placeholder="Calle, número, colonia y ciudad"
                />
              </Field>
            </div>

            <div className="mt-8 flex items-center justify-end gap-3 border-t border-[#E7EDF0] pt-6">
              {error && (
                <p
                  className="mr-auto max-w-sm text-xs font-semibold text-red-600"
                  role="alert"
                >
                  {error}
                </p>
              )}
              <button
                type="button"
                onClick={() => !submitting && onClose()}
                disabled={submitting}
                className="min-h-12 rounded-xl border border-[#D8E2E7] px-6 text-[13px] font-bold text-[#516A79] hover:bg-[#F5F8FA]"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="flex min-h-12 items-center gap-2 rounded-xl bg-[#2457F5] px-6 text-[13px] font-bold text-white shadow-[0_8px_18px_rgba(36,87,245,.2)] hover:bg-[#1745D7] disabled:cursor-not-allowed disabled:opacity-60"
              >
                <Check size={18} />
                {submitting
                  ? "Guardando..."
                  : isEditing
                    ? "Guardar cambios"
                    : "Guardar y crear expediente"}
              </button>
            </div>
          </form>
        )}
      </motion.div>
    </motion.div>
  )
}
