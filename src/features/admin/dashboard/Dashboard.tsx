import { useEffect, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import {
  CalendarDays,
  Check,
  ChevronLeft,
  ChevronRight,
  Clock3,
  FileText,
  Search,
  SlidersHorizontal,
  Stethoscope,
} from "lucide-react"
import { type Appointment, type PatientStatus } from "../shared/model"
import AppointmentForm from "../appointments/AppointmentForm"
import AppointmentOutcomeActions from "../appointments/AppointmentOutcomeActions"
import AppointmentStatusControl from "../appointments/AppointmentStatusControl"
import { listAppointments } from "../appointments/api"
import { DATA_CHANGED_EVENT } from "../../../lib/data-events"

export default function Dashboard({
  onOpenRecord,
  onViewAgenda,
}: {
  onOpenRecord: (patient: Appointment) => void
  onViewAgenda: () => void
}) {
  const [filter, setFilter] = useState<PatientStatus | "Todos">("Todos")
  const [search, setSearch] = useState("")
  const [appointmentRows, setAppointmentRows] = useState<Appointment[]>([])
  const [summaryRows, setSummaryRows] = useState<Appointment[]>([])
  const [page, setPage] = useState(0)
  const [total, setTotal] = useState(0)
  const [refreshKey, setRefreshKey] = useState(0)
  const [loadError, setLoadError] = useState("")
  const [appointmentToSchedule, setAppointmentToSchedule] =
    useState<Appointment | null>(null)
  useEffect(() => {
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setLoadError("")
      Promise.all([
        listAppointments({
          date: new Date(),
          search,
          status: filter,
          page,
          pageSize: 5,
          signal: controller.signal,
        }),
        listAppointments({
          date: new Date(),
          pageSize: 1000,
          signal: controller.signal,
        }),
      ])
        .then(([pageData, summaryData]) => {
          if (controller.signal.aborted) return
          setAppointmentRows(pageData.rows)
          setTotal(pageData.total)
          setSummaryRows(summaryData.rows)
        })
        .catch(() => {
          if (controller.signal.aborted) return
          setAppointmentRows([])
          setSummaryRows([])
          setTotal(0)
          setLoadError("No fue posible cargar las citas de Supabase")
        })
    }, 250)
    return () => {
      window.clearTimeout(timer)
      controller.abort()
    }
  }, [filter, page, refreshKey, search])

  useEffect(() => {
    const refresh = () => setRefreshKey((current) => current + 1)
    window.addEventListener(DATA_CHANGED_EVENT, refresh)
    return () => window.removeEventListener(DATA_CHANGED_EVENT, refresh)
  }, [])

  const totalPages = Math.max(1, Math.ceil(total / 5))
  const todayLabel = new Intl.DateTimeFormat("es-MX", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(new Date())
  const waitingCount = summaryRows.filter(
    (appointment) => appointment.status === "En espera",
  ).length
  const activeCount = summaryRows.filter(
    (appointment) => appointment.status === "En consulta",
  ).length
  const completedCount = summaryRows.filter(
    (appointment) => appointment.status === "Atendido",
  ).length

  return (
    <motion.main
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="p-8"
    >
      {loadError && (
        <p className="mb-4 rounded-xl bg-red-50 px-4 py-3 text-xs font-semibold text-red-700">
          {loadError}
        </p>
      )}
      <section className="mb-7 grid grid-cols-[1.5fr_repeat(3,1fr)] gap-4">
        <div className="rounded-2xl bg-[#183D57] p-5 text-white shadow-[0_12px_30px_rgba(24,61,87,.16)]">
          <p className="text-[12px] font-medium text-white/65">
            Resumen de hoy
          </p>
          <div className="mt-3 flex items-end justify-between">
            <div>
              <span className="text-[31px] font-bold tracking-[-1px]">
                {summaryRows.length}
              </span>
              <span className="ml-2 text-xs text-white/70">
                citas programadas
              </span>
            </div>
            <CalendarDays className="text-[#94BED3]" size={28} />
          </div>
        </div>
        {[
          ["En espera", String(waitingCount), Clock3, "#FFF4D8", "#9B762A"],
          [
            "En consulta",
            String(activeCount),
            Stethoscope,
            "#E2F0F7",
            "#3F7895",
          ],
          ["Atendidos", String(completedCount), Check, "#E4F1E8", "#3E7A53"],
        ].map(([label, value, Icon, bg, color]) => (
          <div
            key={label as string}
            className="rounded-2xl border border-[#E5EBEE] bg-white p-5"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-[12px] font-medium text-[#7E909C]">
                  {label as string}
                </p>
                <p className="mt-2 text-[28px] font-bold tracking-[-0.7px] text-[#183247]">
                  {value as string}
                </p>
              </div>
              <span
                className="grid size-11 place-items-center rounded-xl"
                style={{ background: bg as string, color: color as string }}
              >
                <Icon size={20} />
              </span>
            </div>
          </div>
        ))}
      </section>

      <section className="overflow-hidden rounded-3xl border border-[#E1E9ED] bg-white shadow-[0_10px_30px_rgba(38,68,87,.045)]">
        <div className="border-b border-[#E8EDF0] px-6 pb-5 pt-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-[18px] font-bold tracking-[-0.3px] text-[#183247]">
                Seguimiento de pacientes en consulta
              </h2>
              <p className="mt-1 text-[12px] text-[#84949E]">
                {todayLabel.charAt(0).toUpperCase() + todayLabel.slice(1)} ·{" "}
                {summaryRows.length} citas
              </p>
            </div>
            <button
              onClick={onViewAgenda}
              className="flex min-h-12 items-center gap-2 rounded-xl border border-[#DCE5EA] px-4 text-[13px] font-semibold text-[#536B7A]"
            >
              <CalendarDays size={17} />
              Ver agenda completa
            </button>
          </div>
          <div className="mt-5 flex items-center justify-between gap-5">
            <div className="relative max-w-[380px] flex-1">
              <Search
                className="absolute left-4 top-1/2 -translate-y-1/2 text-[#8FA0AA]"
                size={18}
              />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value)
                  setPage(0)
                }}
                className="min-h-12 w-full rounded-xl border border-[#DDE5E9] bg-[#FAFCFD] pl-11 pr-4 text-[13px] outline-none focus:border-[#2457F5] focus:ring-4 focus:ring-[#EAF0FF]"
                placeholder="Buscar paciente o servicio..."
              />
            </div>
            <div className="flex items-center gap-2">
              <SlidersHorizontal size={17} className="mr-1 text-[#83949F]" />
              {([
                "Todos",
                "En espera",
                "En consulta",
                "Atendido",
                "Cita cancelada",
              ] as const).map((item) => (
                <button
                  key={item}
                  onClick={() => {
                    setFilter(item)
                    setPage(0)
                  }}
                  className={`min-h-10 rounded-lg px-3.5 text-[11px] font-bold transition ${
                    filter === item
                      ? "bg-[#EAF0FF] text-[#2457F5]"
                      : "text-[#7A8C98] hover:bg-[#F3F7F9]"
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-[80px_1.25fr_1fr_135px_270px] items-center bg-[#F8FAFB] px-6 py-3 text-[10px] font-bold uppercase tracking-[1px] text-[#8B9AA4]">
          <span>Hora</span>
          <span>Paciente</span>
          <span>Servicio / motivo</span>
          <span>Estado</span>
          <span className="text-right">Acciones rápidas</span>
        </div>
        <div className="divide-y divide-[#EBF0F2]">
          {appointmentRows.map((appointment) => (
            <div
              key={appointment.id}
              className="grid min-h-[86px] grid-cols-[80px_1.25fr_1fr_135px_270px] items-center px-6 transition hover:bg-[#FBFDFD]"
            >
              <span className="text-[13px] font-bold text-[#365064]">
                {appointment.time}
              </span>
              <div className="flex items-center gap-3">
                <span
                  className="grid size-10 shrink-0 place-items-center rounded-full text-[11px] font-bold text-[#3F6176]"
                  style={{ background: appointment.color }}
                >
                  {appointment.initials}
                </span>
                <div>
                  <p className="text-[13px] font-bold text-[#243F52]">
                    {appointment.name}
                  </p>
                  <p className="mt-1 text-[11px] text-[#8A9AA5]">
                    {appointment.age} años · ID 00{appointment.id}82
                  </p>
                </div>
              </div>
              <div>
                <p className="text-[13px] font-semibold text-[#405A6B]">
                  {appointment.service}
                </p>
                <p className="mt-1 text-[11px] text-[#8999A3]">
                  {appointment.detail}
                </p>
              </div>
              <AppointmentStatusControl appointment={appointment} />
              <div className="flex justify-end gap-2">
                <AppointmentOutcomeActions appointment={appointment} />
                {appointment.status === "Cita cancelada" ? (
                  <button
                    onClick={() => setAppointmentToSchedule(appointment)}
                    className="min-h-10 rounded-lg border border-[#DDE5E9] px-4 text-[11px] font-bold text-[#617683]"
                  >
                    Reagendar
                  </button>
                ) : appointment.databaseStatus === "completed" ? (
                  <button
                    onClick={() => onOpenRecord(appointment)}
                    className="flex min-h-11 items-center gap-2 rounded-xl border border-[#DCE5EA] px-4 text-[11px] font-bold text-[#536B7A] hover:bg-[#F5F8FA]"
                  >
                    <FileText size={16} />
                    Ver expediente
                  </button>
                ) : (
                  <button
                    onClick={() => onOpenRecord(appointment)}
                    className="flex min-h-11 items-center gap-2 rounded-xl bg-[#2457F5] px-4 text-[11px] font-bold text-white shadow-[0_6px_14px_rgba(36,87,245,.17)] hover:bg-[#1745D7]"
                  >
                    <FileText size={16} />
                    Abrir expediente en consulta
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
        {appointmentRows.length === 0 && (
          <div className="grid min-h-48 place-items-center text-sm text-[#81939F]">
            No se encontraron pacientes con estos filtros.
          </div>
        )}
        <div className="flex items-center justify-between border-t border-[#E8EDF0] px-6 py-4">
          <p className="text-[11px] text-[#8797A1]">
            Mostrando {appointmentRows.length} de {total} citas
          </p>
          <div className="flex items-center gap-2">
            <button
              disabled={page === 0}
              onClick={() => setPage((current) => Math.max(0, current - 1))}
              className="grid size-10 place-items-center rounded-lg border border-[#DDE5E9] text-[#78909D] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronLeft size={16} />
            </button>
            <button className="grid size-10 place-items-center rounded-lg bg-[#2457F5] text-xs font-bold text-white">
              {page + 1}
            </button>
            <button
              disabled={page + 1 >= totalPages}
              onClick={() =>
                setPage((current) => Math.min(totalPages - 1, current + 1))
              }
              className="grid size-10 place-items-center rounded-lg border border-[#DDE5E9] text-[#78909D] disabled:cursor-not-allowed disabled:opacity-35"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      </section>
      <AnimatePresence>
        {appointmentToSchedule && (
          <AppointmentForm
            title="Reagendar cita"
            patientName={appointmentToSchedule.name}
            onClose={() => setAppointmentToSchedule(null)}
          />
        )}
      </AnimatePresence>
    </motion.main>
  )
}
