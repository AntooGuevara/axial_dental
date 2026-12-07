import { AXIAL_CLINIC_ID, supabase } from "../../../lib/supabase/client"

export interface ClinicSettingsInput {
  name: string
  doctorName: string
  phone: string
  email: string
  address?: string
}

export async function updateClinicSettings(input: ClinicSettingsInput) {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  const { data, error } = await supabase
    .from("clinics")
    .update({
      name: input.name,
      phone: input.phone,
      email: input.email,
      address: input.address || null,
    })
    .eq("id", AXIAL_CLINIC_ID)
    .select()
    .single()

  if (error) throw error
  if (user) {
    const { error: profileError } = await supabase
      .from("profiles")
      .update({ full_name: input.doctorName })
      .eq("id", user.id)
    if (profileError) throw profileError
  }
  return data
}
