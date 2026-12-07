export type PatientStatus = "En espera" | "En consulta" | "Atendido" | "Cita cancelada"
export type ClinicRole = "admin" | "doctor" | "receptionist"
export type AppointmentDatabaseStatus = "pending" | "confirmed" | "waiting" | "in_progress" | "completed" | "cancelled" | "no_show"
export type ClinicalTab = "anamnesis" | "evaluacion" | "archivos"

export interface Appointment {
  id: number
  databaseId?: string
  databaseStatus?: AppointmentDatabaseStatus
  patientId?: string
  startsAt?: string
  time: string
  name: string
  initials: string
  age: number
  service: string
  detail: string
  phone?: string
  lastConsultation?: string
  nextAppointment?: string
  status: PatientStatus
  color: string
}

export interface Service {
  id?: string
  name: string
  price: number
  maxPrice?: number
  group?: "health" | "aesthetic" | "restoration"
  active?: boolean
  description?: string
  durationMinutes?: number
}

export const appointments: Appointment[] = [
  {
    id: 1,
    time: "09:00",
    name: "Mariana Rodríguez",
    initials: "MR",
    age: 34,
    service: "Limpieza dental",
    detail: "Consulta de seguimiento",
    status: "En consulta",
    color: "#D9EAF3",
  },
  {
    id: 2,
    time: "10:30",
    name: "Carlos Mendoza",
    initials: "CM",
    age: 42,
    service: "Resinas",
    detail: "Pieza 26 · Primera vez",
    status: "En espera",
    color: "#E7E6F4",
  },
  {
    id: 3,
    time: "12:00",
    name: "Ana Sofía Herrera",
    initials: "AH",
    age: 27,
    service: "Valoración ortodoncia",
    detail: "Consulta inicial",
    status: "Atendido",
    color: "#E4F0E8",
  },
  {
    id: 4,
    time: "13:30",
    name: "Luis Hernández",
    initials: "LH",
    age: 51,
    service: "Endodoncia",
    detail: "Pieza 14 · Sesión 2",
    status: "En espera",
    color: "#F4E7DE",
  },
  {
    id: 5,
    time: "16:00",
    name: "Fernanda López",
    initials: "FL",
    age: 30,
    service: "Blanqueamiento",
    detail: "Sesión única",
    status: "Cita cancelada",
    color: "#F2E2E2",
  },
]

export const services: Service[] = [
  { name: "Limpieza", price: 600, group: "health" },
  { name: "Blanqueamiento", price: 2500, group: "aesthetic" },
  { name: "Resinas", price: 1000, group: "aesthetic" },
  { name: "Endodoncia", price: 3500, group: "restoration" },
  { name: "Prótesis fija", price: 4500, group: "restoration" },
  { name: "Prótesis removible", price: 3000, group: "restoration" },
  { name: "Guarda oclusal", price: 600, group: "health" },
  { name: "Brackets", price: 5000, group: "restoration" },
  {
    name: "Carillas de resina",
    price: 1000,
    maxPrice: 2000,
    group: "aesthetic",
  },
  { name: "Tratamiento periodontal", price: 1500, group: "health" },
  { name: "Implantes", price: 25000, group: "restoration" },
  {
    name: "Extracción",
    price: 800,
    maxPrice: 2500,
    group: "health",
  },
]

export function formatServicePrice(service: Service) {
  const minimum = `$${service.price.toLocaleString("es-MX")}`
  return service.maxPrice
    ? `${minimum} – $${service.maxPrice.toLocaleString("es-MX")}`
    : minimum
}

export const statusStyles: Record<PatientStatus, string> = {
  "En espera": "bg-[#FFF4D8] text-[#8A651D]",
  "En consulta": "bg-[#DDEEF7] text-[#2F6F91]",
  Atendido: "bg-[#E0F1E6] text-[#31724A]",
  "Cita cancelada": "bg-[#F4E3E3] text-[#9B4F52]",
}
