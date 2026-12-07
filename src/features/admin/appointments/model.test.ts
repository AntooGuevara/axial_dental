import { describe, expect, it } from "vitest"
import {
  appointmentTransitionNeedsReason,
  getAllowedAppointmentTransitions,
  normalizeAppointmentSearch,
  toPatientStatus,
} from "./model"

describe("appointment status transitions", () => {
  it("keeps terminal statuses immutable", () => {
    expect(getAllowedAppointmentTransitions("completed", "admin")).toEqual([])
    expect(getAllowedAppointmentTransitions("cancelled", "doctor")).toEqual([])
    expect(getAllowedAppointmentTransitions("no_show", "receptionist")).toEqual(
      [],
    )
  })

  it("reserves clinical transitions for doctors and administrators", () => {
    expect(getAllowedAppointmentTransitions("waiting", "receptionist")).toEqual(
      ["cancelled", "no_show"],
    )
    expect(getAllowedAppointmentTransitions("waiting", "doctor")).toContain(
      "in_progress",
    )
    expect(
      getAllowedAppointmentTransitions("in_progress", "receptionist"),
    ).toEqual([])
    expect(getAllowedAppointmentTransitions("in_progress", "admin")).toEqual([
      "completed",
      "cancelled",
    ])
  })

  it("maps database statuses to dashboard groups", () => {
    expect(toPatientStatus("confirmed")).toBe("En espera")
    expect(toPatientStatus("in_progress")).toBe("En consulta")
    expect(toPatientStatus("no_show")).toBe("Cita cancelada")
  })

  it("requires a reason for cancellations and no-shows", () => {
    expect(appointmentTransitionNeedsReason("cancelled")).toBe(true)
    expect(appointmentTransitionNeedsReason("no_show")).toBe(true)
    expect(appointmentTransitionNeedsReason("completed")).toBe(false)
  })

  it("hides no-show until the scheduled time", () => {
    expect(
      getAllowedAppointmentTransitions(
        "confirmed",
        "admin",
        "2025-06-01T11:00:00.000Z",
        new Date("2025-06-01T10:00:00.000Z"),
      ),
    ).not.toContain("no_show")
    expect(
      getAllowedAppointmentTransitions(
        "confirmed",
        "admin",
        "2025-06-01T11:00:00.000Z",
        new Date("2025-06-01T11:14:59.000Z"),
      ),
    ).not.toContain("no_show")
    expect(
      getAllowedAppointmentTransitions(
        "confirmed",
        "admin",
        "2025-06-01T11:00:00.000Z",
        new Date("2025-06-01T11:15:00.000Z"),
      ),
    ).toContain("no_show")
  })

  it("removes PostgREST control characters from appointment searches", () => {
    expect(normalizeAppointmentSearch(' Ana%,("López") ')).toBe("Ana López")
  })
})
