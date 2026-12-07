import { describe, expect, it } from "vitest"
import { validateClinicalFiles } from "./model"

function clinicalFile(name: string, type: string, size: number) {
  return { name, type, size } as File
}

describe("validateClinicalFiles", () => {
  it("accepts supported clinical documents", () => {
    expect(() =>
      validateClinicalFiles([
        clinicalFile("radiografia.webp", "image/webp", 1024),
        clinicalFile("consentimiento.pdf", "application/pdf", 2048),
      ]),
    ).not.toThrow()
  })

  it("rejects unsupported file types", () => {
    expect(() =>
      validateClinicalFiles([clinicalFile("notas.svg", "image/svg+xml", 1024)]),
    ).toThrow("sólo se permiten")
  })

  it("rejects files larger than the storage limit", () => {
    expect(() =>
      validateClinicalFiles([
        clinicalFile("radiografia.png", "image/png", 20 * 1024 * 1024 + 1),
      ]),
    ).toThrow("20 MB")
  })
})
