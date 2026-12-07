import { describe, expect, it } from "vitest"
import {
  canDeleteService,
  normalizeServiceInput,
  normalizeServiceManagementReason,
} from "./model"

describe("service management", () => {
  it("normalizes and validates management reasons", () => {
    expect(normalizeServiceManagementReason("  Servicio   duplicado  ")).toBe(
      "Servicio duplicado",
    )
    expect(() => normalizeServiceManagementReason("No")).toThrow(
      "entre 5 y 500",
    )
  })

  it("allows hard deletion only without clinical references", () => {
    expect(
      canDeleteService({
        appointmentReferences: 0,
        treatmentPlanReferences: 0,
      }),
    ).toBe(true)
    expect(
      canDeleteService({
        appointmentReferences: 1,
        treatmentPlanReferences: 0,
      }),
    ).toBe(false)
  })

  it("validates price ranges and normalizes editable fields", () => {
    expect(
      normalizeServiceInput({
        name: "  Limpieza   profunda ",
        price: 600,
        maxPrice: 900,
        description: " Cuidado   preventivo ",
        durationMinutes: 45,
      }),
    ).toMatchObject({
      name: "Limpieza profunda",
      description: "Cuidado preventivo",
      durationMinutes: 45,
    })
    expect(() =>
      normalizeServiceInput({
        name: "Servicio",
        price: 900,
        maxPrice: 600,
      }),
    ).toThrow("precio máximo")
  })
})
