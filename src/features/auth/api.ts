import { supabase } from "../../lib/supabase/client"
import { getCurrentClinicRole } from "../admin/shared/api"

export async function signInAdmin(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  })
  if (error) throw error

  try {
    const role = await getCurrentClinicRole()
    if (!role) {
      await supabase.auth.signOut()
      throw new Error(
        "La cuenta no tiene acceso activo a la clínica. Contacta a un administrador.",
      )
    }
  } catch (cause) {
    await supabase.auth.signOut()
    if (cause instanceof Error) throw cause
    throw new Error("No fue posible verificar los permisos de la cuenta.")
  }

  return data.session
}

export async function signOutAdmin() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}
