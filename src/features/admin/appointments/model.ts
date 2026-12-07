import type {
  AppointmentDatabaseStatus,
  ClinicRole,
  PatientStatus,
} from "../shared/model"

export const NO_SHOW_GRACE_MINUTES = 15

export const appointmentStatusLabels: Record<AppointmentDatabaseStatus, string> =
  {
    pending: "Por confirmar",
    confirmed: "Confirmada",
    waiting: "En espera",
    in_progress: "En consulta",
    completed: "Atendida",
    cancelled: "Cancelada",
    no_show: "No asistió",
  }

export const appointmentStatusStyles: Record<AppointmentDatabaseStatus, string> =
  {
    pending: "bg-[#FFF4D8] text-[#8A651D]",
    confirmed: "bg-[#EAF0FF] text-[#2457F5]",
    waiting: "bg-[#FCEEDB] text-[#96651C]",
    in_progress: "bg-[#DDEEF7] text-[#2F6F91]",
    completed: "bg-[#E0F1E6] text-[#31724A]",
    cancelled: "bg-[#F4E3E3] text-[#9B4F52]",
    no_show: "bg-[#EEE9F3] text-[#6D5A7E]",
  }

const transitions: Record<AppointmentDatabaseStatus, AppointmentDatabaseStatus[]> =
  {
    pending: ["confirmed", "waiting", "cancelled", "no_show"],
    confirmed: ["waiting", "in_progress", "cancelled", "no_show"],
    waiting: ["in_progress", "cancelled", "no_show"],
    in_progress: ["completed", "cancelled"],
    completed: [],
    cancelled: [],
    no_show: [],
  }

export function getAllowedAppointmentTransitions(
  status: AppointmentDatabaseStatus,
  role: ClinicRole,
  startsAt?: string,
  now = new Date(),
) {
  if (status === "in_progress" && role === "receptionist") return []

  return transitions[status].filter((nextStatus) => {
    const roleAllowsTransition =
      !["in_progress", "completed"].includes(nextStatus) ||
      role === "admin" ||
      role === "doctor"
    const timeAllowsTransition =
      nextStatus !== "no_show" ||
      !startsAt ||
      new Date(startsAt).getTime() + NO_SHOW_GRACE_MINUTES * 60_000 <=
        now.getTime()
    return roleAllowsTransition && timeAllowsTransition
  })
}

export function toPatientStatus(
  status: AppointmentDatabaseStatus,
): PatientStatus {
  if (status === "in_progress") return "En consulta"
  if (status === "completed") return "Atendido"
  if (status === "cancelled" || status === "no_show") {
    return "Cita cancelada"
  }
  return "En espera"
}

export function appointmentTransitionNeedsReason(
  status: AppointmentDatabaseStatus,
) {
  return status === "cancelled" || status === "no_show"
}

export function normalizeAppointmentSearch(search?: string) {
  return (search ?? "")
    .trim()
    .slice(0, 80)
    .replace(/[^\p{L}\p{N}\s+.\-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
}
