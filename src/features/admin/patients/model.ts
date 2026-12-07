export type PatientSex = "female" | "male" | "other" | "unspecified"

export interface PatientInput {
  fullName: string
  birthDate?: string
  phone: string
  whatsapp?: string
  email?: string
  sex: PatientSex
  address?: string
}

export interface PatientDetails extends PatientInput {
  id: string
  updatedAt: string
}

export class PatientValidationError extends Error {
  constructor(message: string) {
    super(message)
    this.name = "PatientValidationError"
  }
}

function normalizePhone(value: string, label: string) {
  const normalized = value.trim()
  const digits = normalized.replace(/\D/g, "")
  if (digits.length < 7 || digits.length > 15 || normalized.length > 30) {
    throw new PatientValidationError(
      `${label} debe contener entre 7 y 15 dígitos.`,
    )
  }
  return normalized
}

export function localDateString(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-")
}

export function normalizePatientInput(
  input: PatientInput,
  today = new Date(),
): PatientInput {
  const fullName = input.fullName.trim().replace(/\s+/g, " ")
  if (fullName.length < 2 || fullName.length > 160) {
    throw new PatientValidationError(
      "El nombre debe contener entre 2 y 160 caracteres.",
    )
  }

  const birthDate = input.birthDate?.trim() || undefined
  const [birthYear, birthMonth, birthDay] = (birthDate ?? "")
    .split("-")
    .map(Number)
  const parsedBirthDate = new Date(
    Date.UTC(birthYear, birthMonth - 1, birthDay),
  )
  const isValidBirthDate =
    Boolean(birthDate) &&
    /^\d{4}-\d{2}-\d{2}$/.test(birthDate!) &&
    parsedBirthDate.getUTCFullYear() === birthYear &&
    parsedBirthDate.getUTCMonth() + 1 === birthMonth &&
    parsedBirthDate.getUTCDate() === birthDay
  if (birthDate && (!isValidBirthDate || birthDate > localDateString(today))) {
    throw new PatientValidationError(
      "La fecha de nacimiento no es válida ni puede estar en el futuro.",
    )
  }

  const phone = normalizePhone(input.phone, "El teléfono")
  const whatsapp = input.whatsapp?.trim()
    ? normalizePhone(input.whatsapp, "El WhatsApp")
    : phone
  const email = input.email?.trim().toLowerCase() || undefined
  if (
    email &&
    (email.length > 320 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
  ) {
    throw new PatientValidationError("El correo electrónico no es válido.")
  }

  const address = input.address?.trim().replace(/\s+/g, " ") || undefined
  if (address && address.length > 500) {
    throw new PatientValidationError(
      "El domicilio no puede exceder 500 caracteres.",
    )
  }

  const validSexes: PatientSex[] = ["female", "male", "other", "unspecified"]
  if (!validSexes.includes(input.sex)) {
    throw new PatientValidationError("Selecciona una opción de sexo válida.")
  }

  return {
    fullName,
    birthDate,
    phone,
    whatsapp,
    email,
    sex: input.sex,
    address,
  }
}

export function normalizePatientSearch(search?: string) {
  return (search ?? "")
    .trim()
    .slice(0, 80)
    .replace(/[^\p{L}\p{N}\s+.\-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
}

export function normalizeDeactivationReason(reason: string) {
  const normalized = reason.trim().replace(/\s+/g, " ")
  if (normalized.length < 5 || normalized.length > 500) {
    throw new PatientValidationError(
      "El motivo debe contener entre 5 y 500 caracteres.",
    )
  }
  return normalized
}

export function calculateAge(birthDate: string, today = new Date()) {
  const [year, month, day] = birthDate.split("-").map(Number)
  let age = today.getFullYear() - year
  const birthdayHasPassed =
    today.getMonth() + 1 > month ||
    (today.getMonth() + 1 === month && today.getDate() >= day)
  if (!birthdayHasPassed) age -= 1
  return Math.max(0, age)
}
