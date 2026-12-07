import { AXIAL_CLINIC_ID, supabase } from "../../../lib/supabase/client"
import type { Appointment } from "../shared/model"
import {
  calculateAge,
  normalizeDeactivationReason,
  normalizePatientInput,
  normalizePatientSearch,
  type PatientDetails,
  type PatientInput,
} from "./model"

export class PatientConflictError extends Error {
  constructor() {
    super(
      "Este paciente fue modificado por otra persona. Cierra el formulario y vuelve a intentarlo.",
    )
    this.name = "PatientConflictError"
  }
}

export class OpenAppointmentsRequireConfirmationError extends Error {
  constructor() {
    super(
      "Se detectaron citas abiertas. Confirma su cancelación para continuar.",
    )
    this.name = "OpenAppointmentsRequireConfirmationError"
  }
}

function patientDataError(error: { code?: string } | null, fallback: string) {
  if (error?.code === "PGRST116") {
    return new Error("El paciente no existe o ya no está disponible.")
  }
  if (error?.code === "23514") {
    return new Error("Revisa la longitud y el formato de los datos capturados.")
  }
  return new Error(fallback)
}

function patientPayload(input: PatientInput) {
  const normalized = normalizePatientInput(input)
  return {
    full_name: normalized.fullName,
    birth_date: normalized.birthDate || null,
    phone: normalized.phone,
    whatsapp: normalized.whatsapp || normalized.phone,
    email: normalized.email || null,
    sex: normalized.sex,
    address: normalized.address || null,
  }
}

export async function createPatient(input: PatientInput) {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) throw new Error("Tu sesión expiró. Inicia sesión nuevamente.")

  const { data, error } = await supabase
    .from("patients")
    .insert({
      clinic_id: AXIAL_CLINIC_ID,
      ...patientPayload(input),
      created_by: user.id,
    })
    .select()
    .single()

  if (error) {
    throw patientDataError(error, "No fue posible registrar al paciente.")
  }
  return data
}

export async function getPatient(patientId: string): Promise<PatientDetails> {
  const { data, error } = await supabase
    .from("patients")
    .select(
      "id,full_name,birth_date,phone,whatsapp,email,sex,address,updated_at",
    )
    .eq("clinic_id", AXIAL_CLINIC_ID)
    .eq("id", patientId)
    .single()

  if (error) {
    throw patientDataError(error, "No fue posible cargar al paciente.")
  }
  return {
    id: data.id,
    fullName: data.full_name,
    birthDate: data.birth_date ?? "",
    phone: data.phone,
    whatsapp: data.whatsapp ?? "",
    email: data.email ?? "",
    sex: data.sex,
    address: data.address ?? "",
    updatedAt: data.updated_at,
  }
}

export async function updatePatient(
  patientId: string,
  expectedUpdatedAt: string,
  input: PatientInput,
) {
  const { data, error } = await supabase
    .from("patients")
    .update(patientPayload(input))
    .eq("clinic_id", AXIAL_CLINIC_ID)
    .eq("id", patientId)
    .eq("updated_at", expectedUpdatedAt)
    .select("id,updated_at")
    .maybeSingle()

  if (error) {
    throw patientDataError(error, "No fue posible actualizar al paciente.")
  }
  if (!data) throw new PatientConflictError()
  return data
}

const openAppointmentStatuses = [
  "pending",
  "confirmed",
  "waiting",
  "in_progress",
]

export async function getPatientDeactivationImpact(patientId: string) {
  const { count, error } = await supabase
    .from("appointments")
    .select("id", { count: "exact", head: true })
    .eq("clinic_id", AXIAL_CLINIC_ID)
    .eq("patient_id", patientId)
    .in("status", openAppointmentStatuses)

  if (error) {
    throw patientDataError(
      error,
      "No fue posible revisar las citas del paciente.",
    )
  }
  return { openAppointments: count ?? 0 }
}

export async function deactivatePatient({
  patientId,
  reason,
  cancelOpenAppointments,
}: {
  patientId: string
  reason: string
  cancelOpenAppointments: boolean
}) {
  const normalizedReason = normalizeDeactivationReason(reason)
  const { data, error } = await supabase.rpc("deactivate_patient", {
    target_patient_id: patientId,
    deactivation_reason: normalizedReason,
    cancel_open_appointments: cancelOpenAppointments,
  })

  if (error?.code === "42501") {
    throw new Error(
      "Sólo un administrador puede desactivar pacientes o el registro ya no está disponible.",
    )
  }
  if (error?.code === "23514") {
    throw new OpenAppointmentsRequireConfirmationError()
  }
  if (error?.code === "55000") {
    throw new Error("El paciente ya se encuentra desactivado.")
  }
  if (error) {
    throw new Error("No fue posible desactivar al paciente.")
  }
  return data
}

export interface PatientListOptions {
  search?: string
  page?: number
  pageSize?: number
}

export async function listPatients(
  options: PatientListOptions = {},
): Promise<{
  rows: Appointment[]
  total: number
}> {
  const page = Math.max(0, Math.floor(options.page ?? 0))
  const pageSize = Math.min(
    100,
    Math.max(1, Math.floor(options.pageSize ?? 20)),
  )
  let query = supabase
    .from("patients")
    .select(
      "id,record_number,full_name,birth_date,phone,appointments(starts_at,status)",
      { count: "exact" },
    )
    .eq("clinic_id", AXIAL_CLINIC_ID)
    .eq("active", true)
    .order("full_name")

  const search = normalizePatientSearch(options.search)
  if (search) {
    query = query.or(`full_name.ilike.%${search}%,phone.ilike.%${search}%`)
  }

  const from = page * pageSize
  const { data, error, count } = await query.range(from, from + pageSize - 1)
  if (error) {
    throw patientDataError(error, "No fue posible cargar los pacientes.")
  }
  const rows = (data ?? []).map((patient, index) => {
    const initials = patient.full_name
      .split(" ")
      .slice(0, 2)
      .map((part: string) => part[0])
      .join("")
      .toUpperCase()
    const age = patient.birth_date ? calculateAge(patient.birth_date) : 0
    const patientAppointments = Array.isArray(patient.appointments)
      ? patient.appointments
      : []
    const now = Date.now()
    const completed = patientAppointments
      .filter((appointment) => appointment.status === "completed")
      .sort(
        (a, b) =>
          new Date(b.starts_at).getTime() - new Date(a.starts_at).getTime(),
      )[0]
    const upcoming = patientAppointments
      .filter(
        (appointment) =>
          new Date(appointment.starts_at).getTime() >= now &&
          !["cancelled", "no_show"].includes(appointment.status),
      )
      .sort(
        (a, b) =>
          new Date(a.starts_at).getTime() - new Date(b.starts_at).getTime(),
      )[0]

    return {
      id: Number(patient.record_number) || index + 100,
      patientId: patient.id,
      time: "",
      name: patient.full_name,
      initials,
      age,
      service: "Expediente clínico",
      detail: patient.phone,
      phone: patient.phone,
      lastConsultation: completed?.starts_at,
      nextAppointment: upcoming?.starts_at,
      status: "Atendido" as const,
      color: "#D9EAF3",
    }
  })
  return { rows, total: count ?? rows.length }
}
