import { AXIAL_CLINIC_ID, supabase } from "../../../lib/supabase/client"
import { services, type Service } from "../shared/model"
import { validateClinicalFiles } from "./model"

export interface MedicalHistoryInput {
  consultationReason: string
  chronicConditions: string[]
  chronicConditionDetails: string
  currentMedications: string
  dentalHistory: string
  bloodPressure: string
  weightKg?: number
  temperatureC?: number
}

export interface ClinicalDraftInput {
  patientId: string
  appointmentId?: string
  recordId?: string
  history: MedicalHistoryInput
  diagnosis: string
  toothStates: Record<number, string>
  status?: "draft" | "completed"
  outcome?: string
  instructions?: string
  nextReviewDate?: string
}

export interface ClinicalRecordRow {
  id: string
  appointment_id: string | null
  diagnosis: string | null
  clinical_notes: string | null
  patient_instructions: string | null
  outcome: string | null
  next_review_date: string | null
  status: string
  created_at: string
  odontogram_entries: Array<{
    tooth_number: number
    condition: string
  }>
}

export interface ClinicalFileRow {
  id: string
  original_name: string
  mime_type: string
  size_bytes: number
  category: string
  created_at: string
}

const conditionMap: Record<string, string> = {
  sano: "healthy",
  caries: "caries",
  resina: "resin",
  extraccion: "extraction",
}

async function currentUserId() {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  return user?.id ?? null
}

export async function loadClinicalData(patientId: string) {
  const [history, allergies, records, files] = await Promise.all([
    supabase
      .from("medical_histories")
      .select("*")
      .eq("patient_id", patientId)
      .maybeSingle(),
    supabase
      .from("patient_allergies")
      .select("id,allergen,reaction")
      .eq("patient_id", patientId)
      .eq("active", true)
      .order("created_at"),
    supabase
      .from("clinical_records")
      .select(
        "id,appointment_id,diagnosis,clinical_notes,patient_instructions,outcome,next_review_date,status,created_at,odontogram_entries(tooth_number,condition)",
      )
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false }),
    supabase
      .from("clinical_files")
      .select("id,original_name,mime_type,size_bytes,category,created_at")
      .eq("patient_id", patientId)
      .order("created_at", { ascending: false }),
  ])

  const error =
    history.error || allergies.error || records.error || files.error || null
  if (error) throw error

  return {
    history: history.data,
    allergies: allergies.data ?? [],
    records: (records.data ?? []) as ClinicalRecordRow[],
    files: (files.data ?? []) as ClinicalFileRow[],
  }
}

export async function saveClinicalDraft(input: ClinicalDraftInput) {
  const userId = await currentUserId()
  const { error: historyError } = await supabase
    .from("medical_histories")
    .upsert(
      {
        patient_id: input.patientId,
        clinic_id: AXIAL_CLINIC_ID,
        consultation_reason: input.history.consultationReason,
        chronic_conditions: input.history.chronicConditions,
        chronic_condition_details: input.history.chronicConditionDetails,
        current_medications: input.history.currentMedications,
        dental_history: input.history.dentalHistory,
        blood_pressure: input.history.bloodPressure,
        weight_kg: input.history.weightKg ?? null,
        temperature_c: input.history.temperatureC ?? null,
        updated_by: userId,
      },
      { onConflict: "patient_id" },
    )
  if (historyError) throw historyError

  const recordPayload = {
    clinic_id: AXIAL_CLINIC_ID,
    patient_id: input.patientId,
    appointment_id: input.appointmentId ?? null,
    doctor_id: userId,
    diagnosis: input.diagnosis,
    outcome: input.outcome || null,
    patient_instructions: input.instructions || null,
    next_review_date: input.nextReviewDate || null,
    status: input.status ?? "draft",
    completed_at:
      input.status === "completed" ? new Date().toISOString() : null,
  }

  const recordQuery = input.recordId
    ? supabase
        .from("clinical_records")
        .update(recordPayload)
        .eq("id", input.recordId)
    : supabase.from("clinical_records").insert(recordPayload)

  const { data: record, error: recordError } = await recordQuery
    .select()
    .single()
  if (recordError) throw recordError

  const odontogramRows = Object.entries(input.toothStates).map(
    ([toothNumber, condition]) => ({
      clinic_id: AXIAL_CLINIC_ID,
      patient_id: input.patientId,
      clinical_record_id: record.id,
      tooth_number: Number(toothNumber),
      condition: conditionMap[condition] ?? "healthy",
      created_by: userId,
    }),
  )

  if (odontogramRows.length) {
    const { error } = await supabase
      .from("odontogram_entries")
      .upsert(odontogramRows, { onConflict: "clinical_record_id,tooth_number" })
    if (error) throw error
  }

  return record
}

export async function addAllergy(
  patientId: string,
  allergen: string,
  reaction: string,
) {
  const { data, error } = await supabase
    .from("patient_allergies")
    .insert({
      clinic_id: AXIAL_CLINIC_ID,
      patient_id: patientId,
      allergen,
      reaction: reaction || null,
      created_by: await currentUserId(),
    })
    .select("id,allergen,reaction")
    .single()
  if (error) throw error
  return data
}

export async function removeAllergy(id: string) {
  const { error } = await supabase
    .from("patient_allergies")
    .update({ active: false })
    .eq("id", id)
  if (error) throw error
}

export async function saveTreatmentPlan(
  patientId: string,
  clinicalRecordId: string | undefined,
  selectedServices: Service[],
) {
  const { data: catalog, error: catalogError } = await supabase
    .from("services")
    .select("id,name")
    .eq("clinic_id", AXIAL_CLINIC_ID)
    .in(
      "name",
      selectedServices.map((service) => service.name),
    )
  if (catalogError) throw catalogError

  const { data: plan, error: planError } = await supabase
    .from("treatment_plans")
    .insert({
      clinic_id: AXIAL_CLINIC_ID,
      patient_id: patientId,
      clinical_record_id: clinicalRecordId ?? null,
      status: "proposed",
      created_by: await currentUserId(),
    })
    .select("id")
    .single()
  if (planError) throw planError

  const { error: itemsError } = await supabase
    .from("treatment_plan_items")
    .insert(
      selectedServices.map((service, index) => ({
        treatment_plan_id: plan.id,
        service_id:
          catalog?.find((item) => item.name === service.name)?.id ?? null,
        service_name: service.name,
        unit_price: service.price,
        sort_order: index,
      })),
    )
  if (itemsError) throw itemsError
  return plan
}

export async function uploadClinicalFiles(
  patientId: string,
  clinicalRecordId: string | undefined,
  files: File[],
) {
  validateClinicalFiles(files)
  const userId = await currentUserId()
  if (!userId) throw new Error("Tu sesión expiró. Inicia sesión nuevamente.")
  const uploaded = []

  for (const file of files) {
    const safeName =
      file.name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(-120) || "archivo"
    const path = `${AXIAL_CLINIC_ID}/${patientId}/${crypto.randomUUID()}-${safeName}`
    const { error: uploadError } = await supabase.storage
      .from("clinical-files")
      .upload(path, file, { upsert: false })
    if (uploadError) throw uploadError

    const category = file.type === "application/pdf" ? "pdf" : "xray"
    const { data, error } = await supabase
      .from("clinical_files")
      .insert({
        clinic_id: AXIAL_CLINIC_ID,
        patient_id: patientId,
        clinical_record_id: clinicalRecordId ?? null,
        storage_path: path,
        original_name: file.name,
        mime_type: file.type,
        size_bytes: file.size,
        category,
        uploaded_by: userId,
      })
      .select("id,original_name,mime_type,size_bytes,category,created_at")
      .single()
    if (error) {
      await supabase.storage.from("clinical-files").remove([path])
      throw error
    }
    uploaded.push(data)
  }

  return uploaded
}

export { services }
