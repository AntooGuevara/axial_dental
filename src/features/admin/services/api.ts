import { AXIAL_CLINIC_ID, supabase } from "../../../lib/supabase/client"
import type { Service } from "../shared/model"
import {
  canDeleteService,
  normalizeServiceInput,
  normalizeServiceManagementReason,
  type ServiceAction,
} from "./model"

function resolveServiceGroup(
  name: string,
  category?: string | null,
): "health" | "aesthetic" | "restoration" {
  if (category === "Salud y Prevención") return "health"
  if (category === "Estética y Diseño") return "aesthetic"
  if (category === "Corrección y Restauración") return "restoration"
  if (
    [
      "Limpieza",
      "Guarda oclusal",
      "Tratamiento periodontal",
      "Extracción",
    ].includes(name)
  ) {
    return "health"
  }
  if (["Blanqueamiento", "Carillas de resina", "Resinas"].includes(name)) {
    return "aesthetic"
  }
  return "restoration"
}

export async function listServices(
  options: ServiceListOptions = {},
): Promise<Service[]> {
  let query = supabase
    .from("services")
    .select(
      "id,name,min_price,max_price,category,active,description,duration_minutes",
    )
    .eq("clinic_id", AXIAL_CLINIC_ID)
    .order("name")
  if (!options.includeInactive) query = query.eq("active", true)
  if (options.signal) query = query.abortSignal(options.signal)

  const { data, error } = await query

  if (error) throw new Error("No fue posible cargar los servicios.")
  return (data ?? []).map(mapService)
}

interface ServiceListOptions {
  includeInactive?: boolean
  signal?: AbortSignal
}

export async function saveService(service: Service) {
  const normalized = normalizeServiceInput(service)
  const payload = {
    clinic_id: AXIAL_CLINIC_ID,
    name: normalized.name,
    min_price: normalized.price,
    max_price: normalized.maxPrice ?? null,
    duration_minutes: normalized.durationMinutes ?? 60,
    description: normalized.description ?? null,
    active: normalized.active ?? true,
    category:
      normalized.group === "health"
        ? "Salud y Prevención"
        : normalized.group === "aesthetic"
          ? "Estética y Diseño"
          : "Corrección y Restauración",
  }
  const query = normalized.id
    ? supabase
        .from("services")
        .update(payload)
        .eq("clinic_id", AXIAL_CLINIC_ID)
        .eq("id", normalized.id)
    : supabase.from("services").insert(payload)

  const { data, error } = await query
    .select(
      "id,name,min_price,max_price,category,active,description,duration_minutes",
    )
    .single()

  if (error?.code === "23505") {
    throw new Error(
      "Ya existe un servicio con este nombre. Reactívalo si está inactivo.",
    )
  }
  if (error) throw new Error("No fue posible guardar el servicio.")
  return mapService(data)
}

function mapService(service: {
  id: string
  name: string
  min_price: number | string
  max_price: number | string | null
  category: string | null
  active: boolean
  description: string | null
  duration_minutes: number
}): Service {
  return {
    id: service.id,
    name: service.name,
    price: Number(service.min_price),
    maxPrice:
      service.max_price === null ? undefined : Number(service.max_price),
    group: resolveServiceGroup(service.name, service.category),
    active: service.active,
    description: service.description ?? undefined,
    durationMinutes: service.duration_minutes,
  }
}

export interface ServiceRemovalImpact {
  active: boolean
  appointmentReferences: number
  treatmentPlanReferences: number
  canDelete: boolean
}

export async function getServiceRemovalImpact(
  serviceId: string,
): Promise<ServiceRemovalImpact> {
  const { data, error } = await supabase.rpc("get_service_removal_impact", {
    target_service_id: serviceId,
  })
  if (error) {
    throw new Error("No fue posible revisar las referencias del servicio.")
  }
  if (!data) throw new Error("El servicio ya no está disponible.")
  return {
    active: Boolean(data.active),
    appointmentReferences: Number(data.appointmentReferences ?? 0),
    treatmentPlanReferences: Number(data.treatmentPlanReferences ?? 0),
    canDelete:
      Boolean(data.canDelete) &&
      canDeleteService({
        appointmentReferences: Number(data.appointmentReferences ?? 0),
        treatmentPlanReferences: Number(data.treatmentPlanReferences ?? 0),
      }),
  }
}

export async function manageServiceStatus({
  serviceId,
  action,
  reason,
}: {
  serviceId: string
  action: ServiceAction
  reason: string
}) {
  const normalizedReason = normalizeServiceManagementReason(reason)

  const { data, error } = await supabase.rpc("manage_service_status", {
    target_service_id: serviceId,
    requested_action: action,
    action_reason: normalizedReason,
  })

  if (error?.code === "23503") {
    throw new Error(
      "El servicio tiene referencias clínicas y sólo puede desactivarse.",
    )
  }
  if (error?.code === "42501") {
    throw new Error("Sólo un administrador puede gestionar servicios.")
  }
  if (error?.code === "55000") {
    throw new Error("El servicio ya se encuentra en ese estado.")
  }
  if (error) throw new Error("No fue posible gestionar el servicio.")
  return data
}
