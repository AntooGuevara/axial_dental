import { AXIAL_CLINIC_ID, supabase } from "../../../lib/supabase/client"
import type { ClinicRole } from "./model"

export async function getCurrentClinicRole(): Promise<ClinicRole | null> {
  const {
    data: { user },
  } = await supabase.auth.getUser()
  if (!user) return null

  const { data, error } = await supabase
    .from("clinic_members")
    .select("role")
    .eq("clinic_id", AXIAL_CLINIC_ID)
    .eq("user_id", user.id)
    .eq("active", true)
    .maybeSingle()

  if (error) {
    throw new Error("No fue posible verificar los permisos del usuario.")
  }
  return data?.role as ClinicRole | undefined ?? null
}
