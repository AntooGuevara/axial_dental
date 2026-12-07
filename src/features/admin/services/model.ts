import type { Service } from "../shared/model"

export type ServiceAction = "deactivate" | "reactivate" | "delete"

export function normalizeServiceManagementReason(reason: string) {
  const normalized = reason.trim().replace(/\s+/g, " ")
  if (normalized.length < 5 || normalized.length > 500) {
    throw new Error("El motivo debe contener entre 5 y 500 caracteres.")
  }
  return normalized
}

export function canDeleteService({
  appointmentReferences,
  treatmentPlanReferences,
}: {
  appointmentReferences: number
  treatmentPlanReferences: number
}) {
  return appointmentReferences === 0 && treatmentPlanReferences === 0
}

export function normalizeServiceInput(service: Service): Service {
  const name = service.name.trim().replace(/\s+/g, " ")
  const description =
    service.description?.trim().replace(/\s+/g, " ") || undefined
  const durationMinutes = Math.floor(service.durationMinutes ?? 60)

  if (name.length < 2 || name.length > 160) {
    throw new Error("El nombre debe contener entre 2 y 160 caracteres.")
  }
  if (!Number.isFinite(service.price) || service.price < 0) {
    throw new Error("El precio mínimo no es válido.")
  }
  if (
    service.maxPrice !== undefined &&
    (!Number.isFinite(service.maxPrice) || service.maxPrice < service.price)
  ) {
    throw new Error("El precio máximo debe ser mayor o igual al mínimo.")
  }
  if (durationMinutes < 5 || durationMinutes > 480) {
    throw new Error("La duración debe estar entre 5 y 480 minutos.")
  }
  if (description && description.length > 1000) {
    throw new Error("La descripción no puede exceder 1000 caracteres.")
  }

  return {
    ...service,
    name,
    description,
    durationMinutes,
  }
}
