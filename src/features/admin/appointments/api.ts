import { AXIAL_CLINIC_ID, supabase } from "../../../lib/supabase/client"
import type {
  Appointment,
  AppointmentDatabaseStatus,
  PatientStatus,
} from "../shared/model"
import { normalizeAppointmentSearch, toPatientStatus } from "./model"

export interface CreateAppointmentInput {
  patientName: string
  phone: string
  date: string
  time: string
  serviceName: string
  status: string
  notes?: string
}

const statusMap: Record<string, string> = {
  Confirmada: "confirmed",
  "Por confirmar": "pending",
  "En espera": "waiting",
}

export interface AppointmentListOptions {
  date?: Date
  search?: string
  status?: PatientStatus | "Todos"
  page?: number
  pageSize?: number
  signal?: AbortSignal
}

export interface AppointmentListResult {
  rows: Appointment[]
  total: number
}

const databaseStatuses: Record<PatientStatus, string[]> = {
  "En espera": ["pending", "confirmed", "waiting"],
  "En consulta": ["in_progress"],
  Atendido: ["completed"],
  "Cita cancelada": ["cancelled", "no_show"],
}

export async function listAppointments(
  options: AppointmentListOptions = {},
): Promise<AppointmentListResult> {
  const page = Math.max(0, Math.floor(options.page ?? 0))
  const pageSize = Math.min(
    1000,
    Math.max(1, Math.floor(options.pageSize ?? 20)),
  )
  let query = supabase
    .from("appointments")
    .select(
      "id,starts_at,status,reason,contact_name,patients(id,full_name,birth_date),services(name)",
      { count: "exact" },
    )
    .eq("clinic_id", AXIAL_CLINIC_ID)
    .order("starts_at")

  if (options.date) {
    const start = new Date(options.date)
    start.setHours(0, 0, 0, 0)
    const end = new Date(start)
    end.setDate(end.getDate() + 1)
    query = query
      .gte("starts_at", start.toISOString())
      .lt("starts_at", end.toISOString())
  }

  const search = normalizeAppointmentSearch(options.search)
  if (search) {
    query = query.or(`contact_name.ilike.%${search}%,reason.ilike.%${search}%`)
  }

  if (options.status && options.status !== "Todos") {
    query = query.in("status", databaseStatuses[options.status])
  }
  if (options.signal) query = query.abortSignal(options.signal)

  const from = page * pageSize
  const { data, error, count } = await query.range(from, from + pageSize - 1)

  if (error) throw new Error("No fue posible cargar las citas.")
  const rows = (data ?? []).map((row, index) => {
    const patient = Array.isArray(row.patients) ? row.patients[0] : row.patients
    const service = Array.isArray(row.services) ? row.services[0] : row.services
    const name = patient?.full_name || row.contact_name || "Paciente"
    const initials = name
      .split(" ")
      .slice(0, 2)
      .map((part: string) => part[0])
      .join("")
      .toUpperCase()
    const age = patient?.birth_date
      ? Math.max(
          0,
          Math.floor(
            (Date.now() - new Date(patient.birth_date).getTime()) /
              31_557_600_000,
          ),
        )
      : 0

    return {
      id: index + 100,
      databaseId: row.id,
      databaseStatus: row.status as AppointmentDatabaseStatus,
      patientId: patient?.id,
      startsAt: row.starts_at,
      time: new Date(row.starts_at).toLocaleTimeString("es-MX", {
        hour: "2-digit",
        minute: "2-digit",
      }),
      name,
      initials,
      age,
      service: service?.name || row.reason || "Consulta",
      detail: row.reason || "Cita dental",
      status: toPatientStatus(row.status as AppointmentDatabaseStatus),
      color: "#D9EAF3",
    }
  })
  return { rows, total: count ?? rows.length }
}

export class AppointmentStatusConflictError extends Error {
  constructor() {
    super(
      "El estado de la cita cambió mientras la editabas. Actualiza la agenda e inténtalo de nuevo.",
    )
    this.name = "AppointmentStatusConflictError"
  }
}

export async function transitionAppointmentStatus({
  appointmentId,
  currentStatus,
  nextStatus,
  reason,
}: {
  appointmentId: string
  currentStatus: AppointmentDatabaseStatus
  nextStatus: AppointmentDatabaseStatus
  reason?: string
}) {
  const normalizedReason = reason?.trim().replace(/\s+/g, " ") || null
  if (normalizedReason && normalizedReason.length > 500) {
    throw new Error("El motivo no puede exceder 500 caracteres.")
  }

  const { data, error } = await supabase.rpc("transition_appointment_status", {
    target_appointment_id: appointmentId,
    expected_current_status: currentStatus,
    next_status: nextStatus,
    transition_reason: normalizedReason,
  })

  if (error?.code === "40001") throw new AppointmentStatusConflictError()
  if (error?.code === "42501") {
    throw new Error("Tu rol no permite realizar esta transición.")
  }
  if (error?.code === "22007") {
    throw new Error(
      "La ausencia sólo puede registrarse 15 minutos después de la hora de la cita.",
    )
  }
  if (error?.code === "22023" || error?.code === "23514") {
    throw new Error(
      "La transición seleccionada no es válida o requiere un motivo.",
    )
  }
  if (error) throw new Error("No fue posible actualizar el estado de la cita.")
  return data
}

export async function createAppointment(input: CreateAppointmentInput) {
  const [{ data: service }, { data: patient }, { data: auth }] =
    await Promise.all([
      supabase
        .from("services")
        .select("id")
        .eq("clinic_id", AXIAL_CLINIC_ID)
        .eq("name", input.serviceName)
        .maybeSingle(),
      supabase
        .from("patients")
        .select("id")
        .eq("clinic_id", AXIAL_CLINIC_ID)
        .ilike("full_name", input.patientName)
        .limit(1)
        .maybeSingle(),
      supabase.auth.getUser(),
    ])

  const startsAt = new Date(`${input.date}T${input.time}:00`)
  const { data, error } = await supabase
    .from("appointments")
    .insert({
      clinic_id: AXIAL_CLINIC_ID,
      patient_id: patient?.id ?? null,
      service_id: service?.id ?? null,
      contact_name: input.patientName,
      contact_phone: input.phone,
      starts_at: startsAt.toISOString(),
      status: statusMap[input.status] ?? "pending",
      notes: input.notes || null,
      source: "admin",
      created_by: auth.user?.id ?? null,
    })
    .select()
    .single()

  if (error) throw error
  return data
}
