import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import {
  Archive,
  ChevronLeft,
  ChevronRight,
  Pencil,
  Plus,
  Search,
  Shield,
  Sparkles,
  UserRoundX,
  Wrench,
} from "lucide-react"
import {
  formatServicePrice,
  services as defaultServices,
  type Appointment,
  type Service,
} from "../shared/model"
import { Field, inputClass } from "../shared/ui"
import AppointmentForm from "../appointments/AppointmentForm"
import AppointmentOutcomeActions from "../appointments/AppointmentOutcomeActions"
import AppointmentStatusControl from "../appointments/AppointmentStatusControl"
import { listAppointments } from "../appointments/api"
import { listPatients } from "../patients/api"
import { getCurrentClinicRole } from "../shared/api"
import ServiceForm from "../services/ServiceForm"
import ServiceManagementDialog from "../services/ServiceManagementDialog"
import { listServices } from "../services/api"
import { updateClinicSettings } from "../settings/api"
import { DATA_CHANGED_EVENT } from "../../../lib/data-events"

const serviceGroups = [
  {
    id: "health",
    title: "Salud y Prevención",
    description: "Cuidado preventivo, encías y protección dental.",
    icon: Shield,
    iconClass: "bg-[#E8F5EF] text-[#31724A]",
    surfaceClass: "border-[#DCEBE3] bg-[#FBFDFC]",
  },
  {
    id: "aesthetic",
    title: "Estética y Diseño",
    description: "Tratamientos para mejorar forma, tono y apariencia.",
    icon: Sparkles,
    iconClass: "bg-[#EAF0FF] text-[#2457F5]",
    surfaceClass: "border-[#DDE5FA] bg-[#FCFDFF]",
  },
  {
    id: "restoration",
    title: "Corrección y Restauración",
    description: "Rehabilitación, ortodoncia y recuperación funcional.",
    icon: Wrench,
    iconClass: "bg-[#F2EDF9] text-[#7653A6]",
    surfaceClass: "border-[#E8E0F0] bg-[#FDFCFE]",
  },
] as const

export default function ManagementPage({
  section,
  onOpenRecord,
  onNewPatient,
  onEditPatient,
  onDeactivatePatient,
}: {
  section: string
  onOpenRecord: (patient: Appointment) => void
  onNewPatient: () => void
  onEditPatient: (patientId: string) => void
  onDeactivatePatient: (patient: Appointment) => void
}) {
  const [showAppointmentForm, setShowAppointmentForm] = useState(false)
  const [appointmentRows, setAppointmentRows] = useState<Appointment[]>([])
  const [patientRows, setPatientRows] = useState<Appointment[]>([])
  const [selectedDate, setSelectedDate] = useState(new Date())
  const [patientSearch, setPatientSearch] = useState("")
  const [patientPage, setPatientPage] = useState(0)
  const [patientTotal, setPatientTotal] = useState(0)
  const [isAdmin, setIsAdmin] = useState(false)
  const [refreshKey, setRefreshKey] = useState(0)
  const [catalogServices, setCatalogServices] =
    useState<Service[]>(defaultServices)
  const [configurationSaved, setConfigurationSaved] = useState(false)
  const [dataError, setDataError] = useState("")
  const selectedDateLabel = new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(selectedDate)

  useEffect(() => {
    const controller = new AbortController()
    setDataError("")
    listAppointments({
      date: selectedDate,
      pageSize: 100,
      signal: controller.signal,
    })
      .then((result) => {
        if (!controller.signal.aborted) setAppointmentRows(result.rows)
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setDataError("No fue posible cargar la agenda")
        }
      })
    return () => controller.abort()
  }, [refreshKey, selectedDate])

  useEffect(() => {
    let active = true
    getCurrentClinicRole()
      .then((role) => {
        if (active) setIsAdmin(role === "admin")
      })
      .catch(() => {
        if (active) setIsAdmin(false)
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDataError("")
      listPatients({
        search: patientSearch,
        page: patientPage,
        pageSize: 10,
      })
        .then((result) => {
          setPatientRows(result.rows)
          setPatientTotal(result.total)
        })
        .catch(() => setDataError("No fue posible cargar los pacientes"))
    }, 250)
    return () => window.clearTimeout(timer)
  }, [patientPage, patientSearch, refreshKey])

  useEffect(() => {
    const controller = new AbortController()
    listServices({
      includeInactive: section === "services" && isAdmin,
      signal: controller.signal,
    })
      .then((services) => {
        if (!controller.signal.aborted) setCatalogServices(services)
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setDataError("No fue posible cargar los servicios")
        }
      })
    return () => controller.abort()
  }, [isAdmin, refreshKey, section])

  useEffect(() => {
    const refresh = () => setRefreshKey((current) => current + 1)
    window.addEventListener(DATA_CHANGED_EVENT, refresh)
    return () => window.removeEventListener(DATA_CHANGED_EVENT, refresh)
  }, [])
  const patientTotalPages = Math.max(1, Math.ceil(patientTotal / 10))

  useEffect(() => {
    if (patientPage >= patientTotalPages) {
      setPatientPage(patientTotalPages - 1)
    }
  }, [patientPage, patientTotalPages])

  const [serviceToEdit, setServiceToEdit] =
    useState<Service | null | undefined>(undefined)
  const [serviceToManage, setServiceToManage] = useState<Service & {
    id: string
  } | null>(null)

  if (section === "agenda") {
    return (
      <motion.main
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-8"
      >
        {dataError && (
          <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {dataError}
          </p>
        )}
        <div className="mb-6 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#183247]">Agenda del día</h2>
            <p className="mt-1 text-[13px] text-[#81929D]">
              {selectedDateLabel.charAt(0).toUpperCase() +
                selectedDateLabel.slice(1)}{" "}
              · {appointmentRows.length} citas programadas
            </p>
          </div>
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-2 rounded-xl border border-[#DCE5EA] bg-white p-1">
              <button
                onClick={() =>
                  setSelectedDate((current) => {
                    const previous = new Date(current)
                    previous.setDate(previous.getDate() - 1)
                    return previous
                  })
                }
                className="grid size-10 place-items-center rounded-lg text-[#708793] hover:bg-[#F3F7F9]"
                aria-label="Día anterior"
              >
                <ChevronLeft size={17} />
              </button>
              <button
                onClick={() => setSelectedDate(new Date())}
                className="min-h-10 rounded-lg bg-[#E9F2F7] px-4 text-xs font-bold text-[#2457F5]"
              >
                Hoy
              </button>
              <button
                onClick={() =>
                  setSelectedDate((current) => {
                    const next = new Date(current)
                    next.setDate(next.getDate() + 1)
                    return next
                  })
                }
                className="grid size-10 place-items-center rounded-lg text-[#708793] hover:bg-[#F3F7F9]"
                aria-label="Día siguiente"
              >
                <ChevronRight size={17} />
              </button>
            </div>
            <button
              onClick={() => setShowAppointmentForm(true)}
              className="flex min-h-12 items-center gap-2 rounded-xl bg-[#2457F5] px-5 text-xs font-bold text-white hover:bg-[#1745D7]"
            >
              <Plus size={17} />
              Nueva cita
            </button>
          </div>
        </div>
        <section className="rounded-3xl border border-[#E1E9ED] bg-white p-6 shadow-[0_10px_30px_rgba(38,68,87,.045)]">
          <div className="space-y-3">
            {appointmentRows.map((appointment) => (
              <div
                key={appointment.id}
                className="grid min-h-[88px] grid-cols-[90px_1fr_1fr_140px_240px] items-center rounded-2xl border border-[#E7EDF0] px-5 transition hover:border-[#C8D9E1]"
              >
                <div>
                  <strong className="block text-sm text-[#284A5F]">
                    {appointment.time}
                  </strong>
                  <span className="text-[10px] text-[#91A0A9]">45 min</span>
                </div>
                <div className="flex items-center gap-3">
                  <span
                    className="grid size-10 place-items-center rounded-full text-[11px] font-bold text-[#3F6176]"
                    style={{ background: appointment.color }}
                  >
                    {appointment.initials}
                  </span>
                  <div>
                    <p className="text-[13px] font-bold text-[#29475A]">
                      {appointment.name}
                    </p>
                    <p className="text-[10px] text-[#8A9AA5]">
                      {appointment.age} años
                    </p>
                  </div>
                </div>
                <div>
                  <p className="text-[12px] font-semibold text-[#496272]">
                    {appointment.service}
                  </p>
                  <p className="mt-1 text-[10px] text-[#8A9AA5]">
                    {appointment.detail}
                  </p>
                </div>
                <AppointmentStatusControl appointment={appointment} />
                <div className="flex items-center justify-end gap-2">
                  <AppointmentOutcomeActions appointment={appointment} />
                  <button
                    onClick={() => onOpenRecord(appointment)}
                    className="min-h-11 rounded-xl bg-[#2457F5] px-4 text-[11px] font-bold text-white hover:bg-[#1745D7]"
                  >
                    Abrir expediente
                  </button>
                </div>
              </div>
            ))}
            {!appointmentRows.length && (
              <div className="grid min-h-40 place-items-center rounded-2xl border border-dashed border-[#DCE5EA] text-sm text-[#81929D]">
                No hay citas programadas para esta fecha.
              </div>
            )}
          </div>
        </section>
        <AnimatePresence>
          {showAppointmentForm && (
            <AppointmentForm
              defaultDate={[
                selectedDate.getFullYear(),
                String(selectedDate.getMonth() + 1).padStart(2, "0"),
                String(selectedDate.getDate()).padStart(2, "0"),
              ].join("-")}
              onClose={() => setShowAppointmentForm(false)}
            />
          )}
        </AnimatePresence>
      </motion.main>
    )
  }

  if (section === "patients") {
    return (
      <motion.main
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-8"
      >
        {dataError && (
          <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {dataError}
          </p>
        )}
        <section className="overflow-hidden rounded-3xl border border-[#E1E9ED] bg-white shadow-[0_10px_30px_rgba(38,68,87,.045)]">
          <div className="flex items-center justify-between border-b border-[#E7EDF0] p-6">
            <div>
              <h2 className="text-xl font-bold text-[#183247]">
                Directorio de pacientes
              </h2>
              <p className="mt-1 text-[12px] text-[#85959F]">
                {patientTotal} expedientes clínicos activos
              </p>
            </div>
            <div className="flex gap-3">
              <div className="relative w-[280px]">
                <Search
                  size={17}
                  className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8A9BA6]"
                />
                <input
                  value={patientSearch}
                  onChange={(event) => {
                    setPatientSearch(event.target.value)
                    setPatientPage(0)
                  }}
                  className="min-h-12 w-full rounded-xl border border-[#DCE5EA] pl-11 pr-4 text-xs outline-none focus:border-[#2457F5]"
                  placeholder="Buscar por nombre o teléfono..."
                />
              </div>
              <button
                onClick={onNewPatient}
                className="flex min-h-12 items-center gap-2 rounded-xl bg-[#2457F5] px-5 text-xs font-bold text-white hover:bg-[#1745D7]"
              >
                <Plus size={17} />
                Nuevo paciente
              </button>
            </div>
          </div>
          <div className="grid grid-cols-[1.3fr_.75fr_.9fr_.8fr_264px] bg-[#F8FAFB] px-6 py-3 text-[10px] font-bold uppercase tracking-[1px] text-[#8B9AA4]">
            <span>Paciente</span>
            <span>Teléfono</span>
            <span>Última consulta</span>
            <span>Próxima cita</span>
            <span />
          </div>
          <div className="divide-y divide-[#EBF0F2]">
            {patientRows.map((patient) => (
              <div
                key={patient.id}
                className="grid min-h-[82px] grid-cols-[1.3fr_.75fr_.9fr_.8fr_264px] items-center px-6 hover:bg-[#FBFDFD]"
              >
                <div className="flex items-center gap-3">
                  <span
                    className="grid size-10 place-items-center rounded-full text-[11px] font-bold text-[#3F6176]"
                    style={{ background: patient.color }}
                  >
                    {patient.initials}
                  </span>
                  <div>
                    <p className="text-[13px] font-bold text-[#29475A]">
                      {patient.name}
                    </p>
                    <p className="text-[10px] text-[#8A9AA5]">
                      ID AD-00{patient.id}82
                    </p>
                  </div>
                </div>
                <span className="text-[12px] text-[#536C7B]">
                  {patient.phone || "Sin teléfono"}
                </span>
                <span className="text-[12px] text-[#536C7B]">
                  {patient.lastConsultation
                    ? new Date(patient.lastConsultation).toLocaleDateString(
                        "es-MX",
                      )
                    : "Sin consultas"}
                </span>
                <span className="text-[12px] font-semibold text-[#3F7895]">
                  {patient.nextAppointment
                    ? new Date(patient.nextAppointment).toLocaleString(
                        "es-MX",
                        {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        },
                      )
                    : "Sin agendar"}
                </span>
                <div className="flex items-center justify-end gap-2">
                  <button
                    onClick={() =>
                      patient.patientId && onEditPatient(patient.patientId)
                    }
                    disabled={!patient.patientId}
                    className="grid size-10 place-items-center rounded-xl border border-[#D7E1E6] text-[#607886] hover:border-[#2457F5]/30 hover:bg-[#EAF0FF] hover:text-[#2457F5] disabled:opacity-40"
                    aria-label={`Editar a ${patient.name}`}
                    title="Editar paciente"
                  >
                    <Pencil size={15} />
                  </button>
                  {isAdmin && (
                    <button
                      onClick={() => onDeactivatePatient(patient)}
                      disabled={!patient.patientId}
                      className="grid size-10 place-items-center rounded-xl border border-[#E8D8D8] text-[#A35B5B] hover:border-[#D9B8B8] hover:bg-[#FFF3F2] disabled:opacity-40"
                      aria-label={`Desactivar a ${patient.name}`}
                      title="Desactivar paciente"
                    >
                      <UserRoundX size={15} />
                    </button>
                  )}
                  <button
                    onClick={() => onOpenRecord(patient)}
                    className="min-h-10 rounded-xl border border-[#2457F5]/30 px-4 text-[11px] font-bold text-[#2457F5] hover:bg-[#EAF0FF]"
                  >
                    Ver expediente
                  </button>
                </div>
              </div>
            ))}
            {!patientRows.length && (
              <div className="grid min-h-40 place-items-center text-sm text-[#81929D]">
                No se encontraron pacientes.
              </div>
            )}
          </div>
          <div className="flex items-center justify-between border-t border-[#E8EDF0] px-6 py-4">
            <span className="text-[11px] text-[#8797A1]">
              Mostrando {patientRows.length} de {patientTotal} pacientes
            </span>
            <div className="flex items-center gap-2">
              <button
                disabled={patientPage === 0}
                onClick={() =>
                  setPatientPage((current) => Math.max(0, current - 1))
                }
                className="grid size-10 place-items-center rounded-lg border border-[#DDE5E9] text-[#78909D] disabled:opacity-35"
                aria-label="Página anterior"
              >
                <ChevronLeft size={16} />
              </button>
              <span className="grid size-10 place-items-center rounded-lg bg-[#2457F5] text-xs font-bold text-white">
                {patientPage + 1}
              </span>
              <button
                disabled={patientPage + 1 >= patientTotalPages}
                onClick={() =>
                  setPatientPage((current) =>
                    Math.min(patientTotalPages - 1, current + 1),
                  )
                }
                className="grid size-10 place-items-center rounded-lg border border-[#DDE5E9] text-[#78909D] disabled:opacity-35"
                aria-label="Página siguiente"
              >
                <ChevronRight size={16} />
              </button>
            </div>
          </div>
        </section>
      </motion.main>
    )
  }

  if (section === "services") {
    return (
      <motion.main
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        className="p-8"
      >
        {dataError && (
          <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
            {dataError}
          </p>
        )}
        <div className="mb-6 flex items-end justify-between">
          <div>
            <h2 className="text-xl font-bold text-[#183247]">
              Catálogo de servicios
            </h2>
            <p className="mt-1 text-[13px] text-[#81929D]">
              Administra los tratamientos y precios de la clínica.
            </p>
          </div>
          {isAdmin && (
            <button
              onClick={() => setServiceToEdit(null)}
              className="flex min-h-12 items-center gap-2 rounded-xl bg-[#2457F5] px-5 text-xs font-bold text-white hover:bg-[#1745D7]"
            >
              <Plus size={17} />
              Agregar servicio
            </button>
          )}
        </div>
        <div className="space-y-6">
          {serviceGroups.map((group) => {
            const GroupIcon = group.icon
            const groupedServices = catalogServices.filter(
              (service) => service.group === group.id,
            )
            return (
              <section
                key={group.id}
                className={`rounded-3xl border p-6 ${group.surfaceClass}`}
              >
                <div className="mb-5 flex items-center gap-4">
                  <span
                    className={`grid size-12 place-items-center rounded-2xl ${group.iconClass}`}
                  >
                    <GroupIcon size={21} />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h3 className="text-[16px] font-bold text-[#244357]">
                        {group.title}
                      </h3>
                      <span className="rounded-full bg-white px-2.5 py-1 text-[10px] font-bold text-[#708793]">
                        {groupedServices.length}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[#81929D]">
                      {group.description}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-4">
                  {groupedServices.map((service) => (
                    <div
                      key={service.id ?? service.name}
                      className={`rounded-2xl border border-[#E1E9ED] bg-white p-5 shadow-[0_8px_24px_rgba(38,68,87,.04)] ${
                        service.active === false ? "opacity-65" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between">
                        <span
                          className={`grid size-10 place-items-center rounded-xl ${group.iconClass}`}
                        >
                          <GroupIcon size={18} />
                        </span>
                        {isAdmin && (
                          <div className="flex items-center gap-1">
                            <button
                              onClick={() => setServiceToEdit(service)}
                              className="grid size-10 place-items-center rounded-lg text-[#8798A2] hover:bg-[#F3F7F9]"
                              aria-label={`Editar ${service.name}`}
                              title="Editar servicio"
                            >
                              <Pencil size={16} />
                            </button>
                            {service.id && (
                              <button
                                onClick={() =>
                                  setServiceToManage({
                                    ...service,
                                    id: service.id!,
                                  })
                                }
                                className="grid size-10 place-items-center rounded-lg text-[#A35B5B] hover:bg-[#FFF3F2]"
                                aria-label={`Gestionar ${service.name}`}
                                title="Desactivar, reactivar o eliminar"
                              >
                                <Archive size={16} />
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                      <div className="mt-4 flex items-center gap-2">
                        <h4 className="text-[14px] font-bold text-[#29475A]">
                          {service.name}
                        </h4>
                        {service.active === false && (
                          <span className="rounded-full bg-[#F4E3E3] px-2 py-1 text-[9px] font-bold uppercase tracking-[.7px] text-[#9B4F52]">
                            Inactivo
                          </span>
                        )}
                      </div>
                      <p className="mt-1 text-[11px] text-[#8798A2]">
                        {service.description || "Tratamiento dental"} ·{" "}
                        {service.durationMinutes ?? 60} min
                      </p>
                      <div className="mt-4 flex items-end justify-between border-t border-[#E8EDF0] pt-4">
                        <span className="text-[10px] font-bold uppercase tracking-[1px] text-[#92A0A9]">
                          Precio
                        </span>
                        <strong className="text-[17px] text-[#2457F5]">
                          {formatServicePrice(service)}
                        </strong>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )
          })}
        </div>
        <AnimatePresence>
          {serviceToEdit !== undefined && (
            <ServiceForm
              service={serviceToEdit ?? undefined}
              onClose={() => setServiceToEdit(undefined)}
              onSave={(updatedService) => {
                setCatalogServices((current) =>
                  serviceToEdit
                    ? current.map((item) =>
                        item.name === serviceToEdit.name
                          ? updatedService
                          : item,
                      )
                    : [...current, updatedService],
                )
                setServiceToEdit(undefined)
              }}
            />
          )}
          {serviceToManage && (
            <ServiceManagementDialog
              service={serviceToManage}
              onClose={() => setServiceToManage(null)}
            />
          )}
        </AnimatePresence>
      </motion.main>
    )
  }

  return (
    <motion.main
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-8"
    >
      {dataError && (
        <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {dataError}
        </p>
      )}
      <form
        onSubmit={async (event) => {
          event.preventDefault()
          setConfigurationSaved(false)
          const form = new FormData(event.currentTarget)
          try {
            await updateClinicSettings({
              name: String(form.get("clinicName") || ""),
              doctorName: String(form.get("doctorName") || ""),
              phone: String(form.get("clinicPhone") || ""),
              email: String(form.get("clinicEmail") || ""),
              address: String(form.get("clinicAddress") || ""),
            })
            setConfigurationSaved(true)
          } catch {
            setConfigurationSaved(false)
            setDataError("No fue posible guardar la configuración")
          }
        }}
        className="max-w-[820px] rounded-3xl border border-[#E1E9ED] bg-white p-7 shadow-[0_10px_30px_rgba(38,68,87,.045)]"
      >
        <h2 className="text-xl font-bold text-[#183247]">
          Configuración de la clínica
        </h2>
        <p className="mt-1 text-[13px] text-[#81929D]">
          Información visible en documentos, recetas y comunicaciones.
        </p>
        <div className="mt-7 grid grid-cols-2 gap-5">
          <Field label="Nombre de la clínica">
            <input
              required
              name="clinicName"
              className={inputClass}
              defaultValue="Axial Dental"
            />
          </Field>
          <Field label="Doctor responsable">
            <input
              required
              name="doctorName"
              className={inputClass}
              defaultValue="Dr. Ricardo Álvarez"
            />
          </Field>
          <Field label="Teléfono">
            <input
              name="clinicPhone"
              className={inputClass}
              defaultValue="+52 55 4820 1902"
            />
          </Field>
          <Field label="Correo">
            <input
              className={inputClass}
              name="clinicEmail"
              defaultValue="contacto@axialdental.mx"
            />
          </Field>
          <div className="col-span-2">
            <Field label="Domicilio">
              <input
                name="clinicAddress"
                className={inputClass}
                placeholder="Dirección completa de la clínica"
              />
            </Field>
          </div>
        </div>
        <div className="mt-7 flex items-center gap-4">
          <button
            type="submit"
            className="min-h-12 rounded-xl bg-[#2457F5] px-6 text-xs font-bold text-white hover:bg-[#1745D7]"
          >
            Guardar configuración
          </button>
          {configurationSaved && (
            <span className="text-xs font-semibold text-[#31724A]">
              Configuración guardada correctamente
            </span>
          )}
        </div>
      </form>
    </motion.main>
  )
}
