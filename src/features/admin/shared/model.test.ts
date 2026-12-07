import { describe, expect, it } from "vitest"
import { formatServicePrice, services, statusStyles } from "./model"

describe("service catalog", () => {
  it("contains the twelve official Axial Dental services", () => {
    expect(services).toHaveLength(12)
    expect(services.map((service) => service.name)).toContain("Implantes")
  })

  it("keeps the official 4/3/5 service distribution", () => {
    expect(
      services.filter((service) => service.group === "health"),
    ).toHaveLength(4)
    expect(
      services.filter((service) => service.group === "aesthetic"),
    ).toHaveLength(3)
    expect(
      services.filter((service) => service.group === "restoration"),
    ).toHaveLength(5)
  })

  it("formats fixed prices in Mexican notation", () => {
    expect(formatServicePrice({ name: "Limpieza", price: 600 })).toBe("$600")
    expect(formatServicePrice({ name: "Implantes", price: 25000 })).toBe(
      "$25,000",
    )
  })

  it("formats price ranges without losing the maximum", () => {
    expect(
      formatServicePrice({
        name: "Extracción",
        price: 800,
        maxPrice: 2500,
      }),
    ).toBe("$800 – $2,500")
  })
})

describe("appointment statuses", () => {
  it("has a visual treatment for every supported status", () => {
    expect(Object.keys(statusStyles).sort()).toEqual(
      ["Atendido", "Cita cancelada", "En consulta", "En espera"].sort(),
    )
  })
})
