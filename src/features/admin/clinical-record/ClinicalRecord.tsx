import { useEffect, useMemo, useRef, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import {
  Activity,
  Check,
  ChevronLeft,
  ClipboardList,
  FileImage,
  FileText,
  MoreHorizontal,
  Paperclip,
  Stethoscope,
  UploadCloud,
  X,
} from "lucide-react"
import {
  formatServicePrice,
  services as defaultServices,
  type Appointment,
  type ClinicalTab,
  type Service,
} from "../shared/model"
import { Field, StatusBadge, inputClass } from "../shared/ui"
import {
  addAllergy,
  type ClinicalFileRow,
  type ClinicalRecordRow,
  loadClinicalData,
  removeAllergy,
  saveClinicalDraft,
  saveTreatmentPlan,
  uploadClinicalFiles,
} from "./api"
import { listServices } from "../services/api"

const upperTeeth = [
  18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28,
]
const lowerTeeth = [
  48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38,
]

const conditionFromDatabase: Record<string, string> = {
  healthy: "sano",
  caries: "caries",
  resin: "resina",
  extraction: "extraccion",
}

function Tooth({
  number,
  state,
  onClick,
}: {
  number: number
  state?: string
  onClick: () => void
}) {
  const stateColors: Record<string, string> = {
    caries: "bg-[#E57B7D] border-[#D56669]",
    resina: "bg-[#6FA8C4] border-[#5D95B0]",
    extraccion: "bg-[#8897A1] border-[#73818A]",
    sano: "bg-white border-[#CBD8DF]",
  }
  return (
    <button
      type="button"
      onClick={onClick}
      className="group flex min-h-16 flex-col items-center justify-end gap-1"
    >
      <span
        className={`relative block h-9 w-7 rounded-[45%_45%_38%_38%] border-2 transition group-hover:-translate-y-1 ${
          stateColors[state || "sano"]
        }`}
      >
        <span className="absolute left-1/2 top-0 h-3 w-px -translate-x-1/2 bg-black/10" />
      </span>
      <span className="text-[9px] font-bold text-[#83949F]">{number}</span>
    </button>
  )
}

export default function ClinicalRecord({
  patient,
  onBack,
}: {
  patient: Appointment
  onBack: () => void
}) {
  const [tab, setTab] = useState<ClinicalTab>("anamnesis")
  const [selectedServices, setSelectedServices] = useState<number[]>([0, 1])
  const [catalogServices, setCatalogServices] = useState(defaultServices)
  const [toothStates, setToothStates] = useState<Record<number, string>>({
    16: "caries",
    11: "resina",
    36: "extraccion",
  })
  const [history, setHistory] = useState({
    consultationReason:
      "Sensibilidad dental y dolor intermitente en molar superior izquierdo.",
    chronicConditions: ["Hipertensión"],
    chronicConditionDetails: "",
    currentMedications: "Losartán 50 mg, una vez al día.",
    dentalHistory:
      "Extracción de terceros molares en 2019. Profilaxis cada 6 meses. Sin tratamiento de ortodoncia previo.",
    bloodPressure: "120/80",
    weightKg: "67",
    temperatureC: "36.5",
  })
  const [diagnosis, setDiagnosis] = useState(
    "Caries oclusal activa en pieza 16 y sensibilidad asociada. Restauración en pieza 11 en buen estado.",
  )
  const [allergies, setAllergies] = useState<Array<{
    id?: string
    allergen: string
    reaction?: string | null
  }>>([{ allergen: "Penicilina" }])
  const [recordId, setRecordId] = useState<string>()
  const [clinicalHistory, setClinicalHistory] = useState<ClinicalRecordRow[]>(
    [],
  )
  const [clinicalFiles, setClinicalFiles] = useState<ClinicalFileRow[]>([])
  const [showAllergyForm, setShowAllergyForm] = useState(false)
  const [showHistory, setShowHistory] = useState(false)
  const [showFinalizeForm, setShowFinalizeForm] = useState(false)
  const [saveNotice, setSaveNotice] = useState("")
  const fileRef = useRef<HTMLInputElement>(null)
  const total = useMemo(
    () =>
      selectedServices.reduce(
        (sum, index) => sum + (catalogServices[index]?.price ?? 0),
        0,
      ),
    [catalogServices, selectedServices],
  )
  const hasRange = selectedServices.some(
    (index) => catalogServices[index]?.maxPrice !== undefined,
  )

  useEffect(() => {
    listServices()
      .then(setCatalogServices)
      .catch(() => setSaveNotice("No fue posible cargar los precios actuales"))
  }, [])

  useEffect(() => {
    if (!patient.patientId) return
    loadClinicalData(patient.patientId)
      .then((data) => {
        if (data.history) {
          setHistory({
            consultationReason: data.history.consultation_reason ?? "",
            chronicConditions: data.history.chronic_conditions ?? [],
            chronicConditionDetails:
              data.history.chronic_condition_details ?? "",
            currentMedications: data.history.current_medications ?? "",
            dentalHistory: data.history.dental_history ?? "",
            bloodPressure: data.history.blood_pressure ?? "",
            weightKg: data.history.weight_kg?.toString() ?? "",
            temperatureC: data.history.temperature_c?.toString() ?? "",
          })
        } else {
          setHistory({
            consultationReason: "",
            chronicConditions: [],
            chronicConditionDetails: "",
            currentMedications: "",
            dentalHistory: "",
            bloodPressure: "",
            weightKg: "",
            temperatureC: "",
          })
        }
        setAllergies(data.allergies)
        setClinicalHistory(data.records)
        setClinicalFiles(data.files)
        const currentRecord = data.records.find(
          (record) =>
            patient.databaseId && record.appointment_id === patient.databaseId,
        )
        const latestRecord = data.records[0]
        setRecordId(currentRecord?.id)
        setDiagnosis(currentRecord?.diagnosis ?? "")
        if (latestRecord) {
          const states: Record<number, string> = {}
          for (const tooth of latestRecord.odontogram_entries ?? []) {
            states[tooth.tooth_number] =
              conditionFromDatabase[tooth.condition] ?? "sano"
          }
          setToothStates(states)
        } else {
          setToothStates({})
        }
      })
      .catch((cause) =>
        setSaveNotice(
          cause instanceof Error
            ? cause.message
            : "No fue posible cargar el expediente",
        ),
      )
  }, [patient.databaseId, patient.patientId])

  const persistDraft = async (
    options: {
      status?: "draft" | "completed"
      outcome?: string
      instructions?: string
      nextReviewDate?: string
    } = {},
  ) => {
    if (!patient.patientId) {
      setSaveNotice(
        "Este paciente de demostración todavía no existe en Supabase",
      )
      return undefined
    }
    const record = await saveClinicalDraft({
      patientId: patient.patientId,
      appointmentId: patient.databaseId,
      recordId,
      history: {
        consultationReason: history.consultationReason,
        chronicConditions: history.chronicConditions,
        chronicConditionDetails: history.chronicConditionDetails,
        currentMedications: history.currentMedications,
        dentalHistory: history.dentalHistory,
        bloodPressure: history.bloodPressure,
        weightKg: Number(history.weightKg) || undefined,
        temperatureC: Number(history.temperatureC) || undefined,
      },
      diagnosis,
      toothStates,
      ...options,
    })
    setRecordId(record.id)
    return record
  }

  const cycleTooth = (number: number) => {
    const states = ["sano", "caries", "resina", "extraccion"]
    const current = states.indexOf(toothStates[number] || "sano")
    const next = states[(current + 1) % states.length]
    setToothStates((previous) => ({ ...previous, [number]: next }))
  }

  return (
    <motion.main
      initial={{ opacity: 0, x: 12 }}
      animate={{ opacity: 1, x: 0 }}
      className="p-8"
    >
      <button
        onClick={onBack}
        className="mb-5 flex min-h-11 items-center gap-2 rounded-xl px-2 text-[13px] font-bold text-[#527083] hover:bg-white"
      >
        <ChevronLeft size={18} />
        Volver al seguimiento
      </button>

      <section className="overflow-hidden rounded-3xl border border-[#E1E9ED] bg-white shadow-[0_10px_30px_rgba(38,68,87,.045)]">
        <div className="flex items-center justify-between border-b border-[#E6ECEF] px-7 py-6">
          <div className="flex items-center gap-4">
            <span
              className="grid size-14 place-items-center rounded-2xl text-sm font-bold text-[#355A70]"
              style={{ background: patient.color }}
            >
              {patient.initials}
            </span>
            <div>
              <div className="flex items-center gap-3">
                <h2 className="text-xl font-bold tracking-[-0.4px] text-[#183247]">
                  {patient.name}
                </h2>
                <StatusBadge status="En consulta" />
              </div>
              <p className="mt-1 text-[12px] text-[#81929D]">
                {patient.age} años · Paciente #AD-00{patient.id}82 · Última
                consulta: 04 jun 2025
              </p>
            </div>
          </div>
          <button
            onClick={() => setShowHistory(true)}
            className="flex min-h-12 items-center gap-2 rounded-xl border border-[#DCE5EA] px-5 text-[13px] font-bold text-[#506A7A]"
          >
            <ClipboardList size={18} />
            Ver historial
          </button>
        </div>

        <div className="flex gap-7 border-b border-[#E6ECEF] px-7">
          {[
            ["anamnesis", "Anamnesis e historial", FileText],
            ["evaluacion", "Evaluación y diagnóstico", Stethoscope],
            ["archivos", "Archivos y radiografías", Paperclip],
          ].map(([id, label, Icon]) => (
            <button
              key={id as string}
              onClick={() => setTab(id as ClinicalTab)}
              className={`relative flex min-h-16 items-center gap-2 text-[13px] font-bold ${
                tab === id ? "text-[#2457F5]" : "text-[#84949F]"
              }`}
            >
              <Icon size={18} />
              {label as string}
              {tab === id && (
                <motion.span
                  layoutId="tab-line"
                  className="absolute inset-x-0 bottom-0 h-[3px] rounded-t bg-[#2457F5]"
                />
              )}
            </button>
          ))}
        </div>

        <div className="min-h-[560px] p-7">
          <AnimatePresence mode="wait">
            {tab === "anamnesis" && (
              <motion.div
                key="anamnesis"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="grid grid-cols-2 gap-7"
              >
                <div className="space-y-5">
                  <Field label="Motivo principal de consulta">
                    <textarea
                      className={`${inputClass} min-h-28 resize-none py-3`}
                      value={history.consultationReason}
                      onChange={(event) =>
                        setHistory((current) => ({
                          ...current,
                          consultationReason: event.target.value,
                        }))
                      }
                    />
                  </Field>
                  <Field label="Antecedentes médicos y enfermedades crónicas">
                    <div className="mt-2 rounded-xl border border-[#DCE5EA] p-4">
                      <div className="grid grid-cols-2 gap-3">
                        {[
                          "Diabetes",
                          "Hipertensión",
                          "Cardiopatías",
                          "Asma",
                          "Embarazo",
                          "Ninguno",
                        ].map((item, index) => (
                          <label
                            key={item}
                            className="flex items-center gap-2 text-[13px] font-medium text-[#526A79]"
                          >
                            <input
                              type="checkbox"
                              checked={history.chronicConditions.includes(item)}
                              onChange={(event) =>
                                setHistory((current) => ({
                                  ...current,
                                  chronicConditions: event.target.checked
                                    ? [...current.chronicConditions, item]
                                    : current.chronicConditions.filter(
                                        (condition) => condition !== item,
                                      ),
                                }))
                              }
                              className="size-4 accent-[#2457F5]"
                            />
                            {item}
                          </label>
                        ))}
                      </div>
                      <input
                        className={`${inputClass} mt-4`}
                        value={history.chronicConditionDetails}
                        onChange={(event) =>
                          setHistory((current) => ({
                            ...current,
                            chronicConditionDetails: event.target.value,
                          }))
                        }
                        placeholder="Detalles adicionales..."
                      />
                    </div>
                  </Field>
                  <Field label="Medicamentos actuales">
                    <textarea
                      className={`${inputClass} min-h-24 resize-none py-3`}
                      value={history.currentMedications}
                      onChange={(event) =>
                        setHistory((current) => ({
                          ...current,
                          currentMedications: event.target.value,
                        }))
                      }
                    />
                  </Field>
                </div>
                <div className="space-y-5">
                  <div className="rounded-2xl border border-[#F0D5D6] bg-[#FFF9F9] p-5">
                    <div className="mb-3 flex items-center justify-between">
                      <label className="text-[13px] font-bold text-[#823F43]">
                        Alergias activas
                      </label>
                      <span className="rounded-full bg-[#F3DCDC] px-3 py-1 text-[10px] font-bold uppercase text-[#A44D51]">
                        Alerta clínica
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {allergies.map((allergy) => (
                        <button
                          key={allergy.id ?? allergy.allergen}
                          type="button"
                          onClick={async () => {
                            try {
                              if (allergy.id) await removeAllergy(allergy.id)
                              setAllergies((current) =>
                                current.filter((item) => item !== allergy),
                              )
                            } catch (cause) {
                              setSaveNotice(
                                cause instanceof Error
                                  ? cause.message
                                  : "No fue posible eliminar la alergia",
                              )
                            }
                          }}
                          className="flex min-h-9 items-center gap-2 rounded-lg bg-[#D9676B] px-3 text-xs font-bold text-white"
                          title="Eliminar alergia"
                        >
                          {allergy.allergen} <X size={13} />
                        </button>
                      ))}
                      <button
                        type="button"
                        onClick={() => setShowAllergyForm(true)}
                        className="min-h-9 rounded-lg border border-dashed border-[#D8AEB0] px-3 text-xs font-semibold text-[#A05A5D]"
                      >
                        + Agregar alergia
                      </button>
                    </div>
                  </div>
                  <Field label="Antecedentes odontológicos previos">
                    <textarea
                      className={`${inputClass} min-h-32 resize-none py-3`}
                      value={history.dentalHistory}
                      onChange={(event) =>
                        setHistory((current) => ({
                          ...current,
                          dentalHistory: event.target.value,
                        }))
                      }
                    />
                  </Field>
                  <div className="rounded-2xl bg-[#F2F7F9] p-5">
                    <div className="flex items-start gap-3">
                      <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-[#DDECF3] text-[#2457F5]">
                        <Activity size={18} />
                      </span>
                      <div>
                        <p className="text-[13px] font-bold text-[#365366]">
                          Signos vitales
                        </p>
                        <div className="mt-3 grid grid-cols-3 gap-3">
                          {[
                            ["Presión", "bloodPressure", history.bloodPressure],
                            ["Peso kg", "weightKg", history.weightKg],
                            [
                              "Temperatura °C",
                              "temperatureC",
                              history.temperatureC,
                            ],
                          ].map(([label, key, value]) => (
                            <label
                              key={key}
                              className="text-[10px] text-[#8999A3]"
                            >
                              {label}
                              <input
                                value={value}
                                onChange={(event) =>
                                  setHistory((current) => ({
                                    ...current,
                                    [key]: event.target.value,
                                  }))
                                }
                                className="mt-1 min-h-9 w-full rounded-lg border border-[#DCE5EA] px-2 text-xs font-bold text-[#26485D] outline-none focus:border-[#2457F5]"
                              />
                            </label>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}

            {tab === "evaluacion" && (
              <motion.div
                key="evaluacion"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="grid grid-cols-[1.35fr_.8fr] gap-7"
              >
                <div className="space-y-6">
                  <Field label="Diagnóstico general">
                    <textarea
                      className={`${inputClass} min-h-24 resize-none py-3`}
                      value={diagnosis}
                      onChange={(event) => setDiagnosis(event.target.value)}
                    />
                  </Field>
                  <div className="rounded-2xl border border-[#DFE8EC] p-5">
                    <div className="flex items-center justify-between">
                      <div>
                        <h3 className="text-sm font-bold text-[#28485C]">
                          Odontograma
                        </h3>
                        <p className="mt-1 text-[11px] text-[#8697A1]">
                          Selecciona un diente para cambiar su estado clínico.
                        </p>
                      </div>
                      <div className="flex gap-3 text-[9px] font-bold text-[#718692]">
                        {[
                          ["#E57B7D", "Caries"],
                          ["#6FA8C4", "Resina"],
                          ["#8897A1", "Extracción"],
                        ].map(([color, label]) => (
                          <span
                            key={label}
                            className="flex items-center gap-1.5"
                          >
                            <i
                              className="size-2.5 rounded-full"
                              style={{ background: color }}
                            />
                            {label}
                          </span>
                        ))}
                      </div>
                    </div>
                    <div className="mt-6 overflow-x-auto rounded-xl bg-[#F7FAFB] px-4 py-5">
                      <div className="grid min-w-[640px] grid-cols-16 gap-1">
                        {upperTeeth.map((toothNumber) => (
                          <Tooth
                            key={toothNumber}
                            number={toothNumber}
                            state={toothStates[toothNumber]}
                            onClick={() => cycleTooth(toothNumber)}
                          />
                        ))}
                      </div>
                      <div className="my-3 h-px bg-[#DDE6EA]" />
                      <div className="grid min-w-[640px] grid-cols-16 gap-1">
                        {lowerTeeth.map((toothNumber) => (
                          <Tooth
                            key={toothNumber}
                            number={toothNumber}
                            state={toothStates[toothNumber]}
                            onClick={() => cycleTooth(toothNumber)}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="rounded-2xl border border-[#DFE8EC]">
                  <div className="border-b border-[#E4EAED] p-5">
                    <h3 className="text-sm font-bold text-[#28485C]">
                      Plan de tratamiento
                    </h3>
                    <p className="mt-1 text-[11px] text-[#8697A1]">
                      Selecciona servicios para generar el presupuesto.
                    </p>
                  </div>
                  <div className="divide-y divide-[#EDF1F3] px-5">
                    {catalogServices.map((service, index) => {
                      const checked = selectedServices.includes(index)
                      return (
                        <label
                          key={service.name}
                          className="flex min-h-14 cursor-pointer items-center justify-between"
                        >
                          <span className="flex items-center gap-3 text-[12px] font-semibold text-[#405B6C]">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedServices((current) =>
                                  checked
                                    ? current.filter((item) => item !== index)
                                    : [...current, index],
                                )
                              }
                              className="size-4 accent-[#2457F5]"
                            />
                            {service.name}
                          </span>
                          <strong className="text-[12px] text-[#294A5E]">
                            {formatServicePrice(service)}
                          </strong>
                        </label>
                      )
                    })}
                  </div>
                  <div className="m-4 rounded-xl bg-[#EAF3F7] p-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#527082]">
                        Total estimado{hasRange ? " desde" : ""}
                      </span>
                      <strong className="text-xl text-[#2457F5]">
                        ${total.toLocaleString("es-MX")}
                      </strong>
                    </div>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          if (!patient.patientId) {
                            throw new Error(
                              "Este paciente de demostración todavía no existe en Supabase",
                            )
                          }
                          const record = await persistDraft()
                          await saveTreatmentPlan(
                            patient.patientId,
                            record?.id ?? recordId,
                            selectedServices
                              .map((index) => catalogServices[index])
                              .filter(
                                (service): service is Service =>
                                  service !== undefined,
                              ),
                          )
                          setSaveNotice("Plan de tratamiento guardado")
                        } catch (cause) {
                          setSaveNotice(
                            cause instanceof Error
                              ? cause.message
                              : "No fue posible guardar el plan",
                          )
                        }
                      }}
                      className="mt-4 min-h-11 w-full rounded-xl bg-[#2457F5] text-xs font-bold text-white hover:bg-[#1745D7]"
                    >
                      Guardar plan y presupuesto
                    </button>
                  </div>
                </div>
              </motion.div>
            )}

            {tab === "archivos" && (
              <motion.div
                key="archivos"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
              >
                <input
                  ref={fileRef}
                  type="file"
                  multiple
                  accept="image/*,.pdf"
                  className="hidden"
                  onChange={async (event) => {
                    const files = Array.from(event.target.files ?? [])
                    if (!files.length) return
                    if (!patient.patientId) {
                      setSaveNotice(
                        "Este paciente de demostración todavía no existe en Supabase",
                      )
                      return
                    }
                    try {
                      const uploaded = await uploadClinicalFiles(
                        patient.patientId,
                        recordId,
                        files,
                      )
                      setClinicalFiles((current) => [...uploaded, ...current])
                      setSaveNotice("Archivos subidos correctamente")
                    } catch (cause) {
                      setSaveNotice(
                        cause instanceof Error
                          ? cause.message
                          : "No fue posible subir los archivos",
                      )
                    } finally {
                      event.target.value = ""
                    }
                  }}
                />
                <button
                  onClick={() => fileRef.current?.click()}
                  className="flex min-h-56 w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#BFD1DA] bg-[#F8FBFC] transition hover:border-[#6F9CB4] hover:bg-[#F1F7F9]"
                >
                  <span className="grid size-14 place-items-center rounded-2xl bg-[#E2F0F6] text-[#2457F5]">
                    <UploadCloud size={26} />
                  </span>
                  <strong className="mt-4 text-sm text-[#304F62]">
                    Arrastra tus archivos aquí o haz clic para explorar
                  </strong>
                  <span className="mt-2 text-[11px] text-[#8798A2]">
                    Radiografías, fotografías clínicas o PDF · Máximo 20 MB
                  </span>
                </button>
                <div className="mt-7">
                  <div className="mb-4 flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#294A5E]">
                      Archivos del paciente
                    </h3>
                    <span className="text-[11px] text-[#8797A1]">
                      {clinicalFiles.length} archivos
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-4">
                    {clinicalFiles.map((file) => {
                      const Icon =
                        file.mime_type === "application/pdf"
                          ? FileText
                          : FileImage
                      return (
                        <div
                          key={file.id}
                          className="flex items-center gap-3 rounded-2xl border border-[#E0E8EC] p-4"
                        >
                          <span
                            className={`grid size-12 place-items-center rounded-xl ${
                              file.mime_type === "application/pdf"
                                ? "bg-[#F4E7E7] text-[#A65A5D]"
                                : "bg-[#E7F1F5] text-[#2457F5]"
                            }`}
                          >
                            <Icon size={21} />
                          </span>
                          <div className="min-w-0">
                            <p className="truncate text-[12px] font-bold text-[#355266]">
                              {file.original_name}
                            </p>
                            <p className="mt-1 text-[10px] text-[#8C9AA3]">
                              {(file.size_bytes / 1024 / 1024).toFixed(1)} MB ·{" "}
                              {new Date(file.created_at).toLocaleDateString(
                                "es-MX",
                              )}
                            </p>
                          </div>
                          <MoreHorizontal
                            size={17}
                            className="ml-auto shrink-0 text-[#8A9AA4]"
                          />
                        </div>
                      )
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-[#E5ECEF] bg-[#FAFCFC] px-7 py-5">
          {saveNotice && (
            <span className="mr-auto text-xs font-semibold text-[#31724A]">
              {saveNotice}
            </span>
          )}
          <button
            type="button"
            onClick={async () => {
              try {
                await persistDraft()
                setSaveNotice("Borrador guardado correctamente")
              } catch (cause) {
                setSaveNotice(
                  cause instanceof Error
                    ? cause.message
                    : "No fue posible guardar el borrador",
                )
              }
            }}
            className="min-h-12 rounded-xl border border-[#D7E1E6] bg-white px-6 text-[13px] font-bold text-[#566D7B]"
          >
            Guardar borrador
          </button>
          <button
            onClick={() => setShowFinalizeForm(true)}
            className="flex min-h-12 items-center gap-2 rounded-xl bg-[#2457F5] px-6 text-[13px] font-bold text-white shadow-[0_8px_18px_rgba(36,87,245,.2)] hover:bg-[#1745D7]"
          >
            <Check size={18} />
            Finalizar consulta
          </button>
        </div>
      </section>
      <AnimatePresence>
        {showAllergyForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 grid place-items-center bg-[#173246]/40 p-6 backdrop-blur-[3px]"
            onMouseDown={(event) =>
              event.target === event.currentTarget && setShowAllergyForm(false)
            }
          >
            <motion.form
              initial={{ y: 12, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 10, opacity: 0 }}
              onSubmit={(event) => {
                event.preventDefault()
                const form = new FormData(event.currentTarget)
                const allergy = String(form.get("allergy") || "").trim()
                const reaction = String(form.get("reaction") || "").trim()
                if (!allergy) return
                if (!patient.patientId) {
                  setAllergies((current) => [
                    ...current,
                    { allergen: allergy, reaction },
                  ])
                  setShowAllergyForm(false)
                  return
                }
                void addAllergy(patient.patientId, allergy, reaction)
                  .then((created) => {
                    setAllergies((current) => [...current, created])
                    setShowAllergyForm(false)
                  })
                  .catch((cause) =>
                    setSaveNotice(
                      cause instanceof Error
                        ? cause.message
                        : "No fue posible guardar la alergia",
                    ),
                  )
              }}
              className="w-full max-w-md rounded-3xl bg-white p-7 shadow-[0_30px_80px_rgba(21,52,72,.24)]"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[#183247]">
                    Agregar alergia
                  </h2>
                  <p className="mt-1 text-xs text-[#81929D]">
                    Registra una alerta visible en el expediente.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAllergyForm(false)}
                  className="grid size-11 place-items-center rounded-xl hover:bg-[#F1F5F7]"
                >
                  <X size={19} />
                </button>
              </div>
              <label className="mt-6 block text-[13px] font-semibold text-[#385064]">
                Sustancia o medicamento
                <input
                  autoFocus
                  required
                  name="allergy"
                  className={inputClass}
                  placeholder="Ej. Ibuprofeno"
                />
              </label>
              <label className="mt-4 block text-[13px] font-semibold text-[#385064]">
                Reacción conocida
                <textarea
                  name="reaction"
                  className={`${inputClass} min-h-20 resize-none py-3`}
                  placeholder="Describe la reacción..."
                />
              </label>
              <button
                type="submit"
                className="mt-6 min-h-12 w-full rounded-xl bg-[#2457F5] text-[13px] font-bold text-white hover:bg-[#1745D7]"
              >
                Guardar alergia
              </button>
            </motion.form>
          </motion.div>
        )}
        {showHistory && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 grid place-items-center bg-[#173246]/40 p-6 backdrop-blur-[3px]"
            onMouseDown={(event) =>
              event.target === event.currentTarget && setShowHistory(false)
            }
          >
            <motion.div
              initial={{ y: 12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 10, opacity: 0 }}
              className="w-full max-w-2xl rounded-3xl bg-white p-7 shadow-[0_30px_80px_rgba(21,52,72,.24)]"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[#183247]">
                    Historial de consultas
                  </h2>
                  <p className="mt-1 text-xs text-[#81929D]">{patient.name}</p>
                </div>
                <button
                  onClick={() => setShowHistory(false)}
                  className="grid size-11 place-items-center rounded-xl hover:bg-[#F1F5F7]"
                >
                  <X size={19} />
                </button>
              </div>
              <div className="mt-6 space-y-3">
                {clinicalHistory.map((record) => (
                  <div
                    key={record.id}
                    className="grid grid-cols-[110px_130px_1fr] rounded-2xl border border-[#E4EBEF] p-4 text-xs"
                  >
                    <strong className="text-[#294A5E]">
                      {new Date(record.created_at).toLocaleDateString("es-MX")}
                    </strong>
                    <span className="font-semibold text-[#2457F5]">
                      {record.status === "completed"
                        ? "Completada"
                        : "Borrador"}
                    </span>
                    <span className="text-[#718590]">
                      {record.diagnosis || "Sin diagnóstico registrado"}
                    </span>
                  </div>
                ))}
                {!clinicalHistory.length && (
                  <p className="rounded-2xl bg-[#F6F9FA] p-6 text-center text-xs text-[#718590]">
                    Aún no hay consultas guardadas para este paciente.
                  </p>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
        {showFinalizeForm && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 grid place-items-center bg-[#173246]/40 p-6 backdrop-blur-[3px]"
            onMouseDown={(event) =>
              event.target === event.currentTarget && setShowFinalizeForm(false)
            }
          >
            <motion.form
              initial={{ y: 12, opacity: 0, scale: 0.98 }}
              animate={{ y: 0, opacity: 1, scale: 1 }}
              exit={{ y: 10, opacity: 0 }}
              onSubmit={async (event) => {
                event.preventDefault()
                const form = new FormData(event.currentTarget)
                try {
                  await persistDraft({
                    status: "completed",
                    outcome: String(form.get("outcome") || ""),
                    instructions: String(form.get("instructions") || ""),
                    nextReviewDate: String(form.get("nextReviewDate") || ""),
                  })
                  setShowFinalizeForm(false)
                  onBack()
                } catch (cause) {
                  setSaveNotice(
                    cause instanceof Error
                      ? cause.message
                      : "No fue posible finalizar la consulta",
                  )
                }
              }}
              className="w-full max-w-xl rounded-3xl bg-white p-7 shadow-[0_30px_80px_rgba(21,52,72,.24)]"
            >
              <div className="flex items-start justify-between">
                <div>
                  <h2 className="text-lg font-bold text-[#183247]">
                    Finalizar consulta
                  </h2>
                  <p className="mt-1 text-xs text-[#81929D]">
                    Registra las indicaciones y el seguimiento de {patient.name}
                    .
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowFinalizeForm(false)}
                  className="grid size-11 place-items-center rounded-xl hover:bg-[#F1F5F7]"
                >
                  <X size={19} />
                </button>
              </div>
              <div className="mt-6 grid grid-cols-2 gap-5">
                <Field label="Resultado de la consulta">
                  <select name="outcome" className={inputClass}>
                    <option>Tratamiento completado</option>
                    <option>Requiere seguimiento</option>
                    <option>Tratamiento en curso</option>
                    <option>Referido a especialista</option>
                  </select>
                </Field>
                <Field label="Próxima revisión" optional>
                  <input
                    name="nextReviewDate"
                    type="date"
                    className={inputClass}
                  />
                </Field>
                <div className="col-span-2">
                  <Field label="Indicaciones para el paciente">
                    <textarea
                      required
                      name="instructions"
                      className={`${inputClass} min-h-24 resize-none py-3`}
                      placeholder="Cuidados posteriores, medicamentos y recomendaciones..."
                    />
                  </Field>
                </div>
              </div>
              <button
                type="submit"
                className="mt-6 flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#2457F5] text-[13px] font-bold text-white hover:bg-[#1745D7]"
              >
                <Check size={18} />
                Confirmar y finalizar
              </button>
            </motion.form>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.main>
  )
}
