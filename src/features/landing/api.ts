import { supabase } from "../../lib/supabase/client"

export interface AppointmentRequest {
  name: string
  phone: string
  email: string
  date: string
  time: string
  service: string
  comments?: string
}

export interface PublicService {
  name: string
  minPrice: number
  maxPrice?: number
}

export async function listPublicServices(): Promise<PublicService[]> {
  const { data, error } = await supabase
    .from("services")
    .select("name,min_price,max_price")
    .eq("active", true)
    .order("name")

  if (error) throw error
  return (data ?? []).map((service) => ({
    name: service.name,
    minPrice: Number(service.min_price),
    maxPrice:
      service.max_price === null ? undefined : Number(service.max_price),
  }))
}

export async function requestAppointment(input: AppointmentRequest) {
  const requestedStart = new Date(`${input.date}T${input.time}:00`)
  const { data, error } = await supabase.rpc("request_public_appointment", {
    patient_name: input.name,
    patient_phone: input.phone,
    patient_email: input.email,
    requested_start: requestedStart.toISOString(),
    requested_service: input.service,
    comments: input.comments || null,
  })
  if (error) throw error
  return data
}
