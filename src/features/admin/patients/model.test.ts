import { describe, expect, it } from "vitest"
import {
  PatientValidationError,
  calculateAge,
  normalizeDeactivationReason,
  normalizePatientInput,
  normalizePatientSearch,
} from "./model"

const validPatient = {
  fullName: "  Ana   López ",
  birthDate: "1990-06-15",
  phone: "55 1234 5678",
  email: " ANA@EXAMPLE.COM ",
  sex: "female" as const,
  address: " Calle   Uno 10 ",
}

describe("patient input normalization", () => {
  it("normalizes text and uses the phone as WhatsApp by default", () => {
    expect(normalizePatientInput(validPatient, new Date(2025, 0, 1))).toEqual({
      fullName: "Ana López",
      birthDate: "1990-06-15",
      phone: "55 1234 5678",
      whatsapp: "55 1234 5678",
      email: "ana@example.com",
      sex: "female",
      address: "Calle Uno 10",
    })
  })

  it("rejects future dates and invalid contact data", () => {
    expect(() =>
      normalizePatientInput(
        { ...validPatient, birthDate: "2026-01-01" },
        new Date(2025, 0, 1),
      ),
    ).toThrow(PatientValidationError)
    expect(() =>
      normalizePatientInput({
        ...validPatient,
        birthDate: "2025-02-31",
      }),
    ).toThrow("fecha de nacimiento")
    expect(() =>
      normalizePatientInput({ ...validPatient, phone: "123" }),
    ).toThrow("El teléfono")
  })
})

describe("patient directory helpers", () => {
  it("removes PostgREST control characters from search terms", () => {
    expect(normalizePatientSearch(' Ana%,("López") ')).toBe("Ana López")
  })

  it("calculates age using whether the birthday has passed", () => {
    expect(calculateAge("2000-11-20", new Date(2025, 10, 19))).toBe(24)
    expect(calculateAge("2000-11-20", new Date(2025, 10, 20))).toBe(25)
  })

  it("requires a meaningful deactivation reason", () => {
    expect(normalizeDeactivationReason("  Registro   duplicado  ")).toBe(
      "Registro duplicado",
    )
    expect(() => normalizeDeactivationReason("No")).toThrow(
      PatientValidationError,
    )
    expect(() => normalizeDeactivationReason("x".repeat(501))).toThrow(
      PatientValidationError,
    )
  })
})
