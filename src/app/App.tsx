import { lazy, Suspense, useEffect, useState } from "react"
import { AnimatePresence, motion } from "framer-motion"
import { signOutAdmin } from "../features/auth/api"
import { getCurrentClinicRole } from "../features/admin/shared/api"
import { supabase } from "../lib/supabase/client"

const AdminDashboard = lazy(() => import("../features/admin/AdminDashboard"))
const Landing = lazy(() => import("../features/landing/Landing"))

function LoadingScreen() {
  return (
    <div className="grid min-h-screen place-items-center bg-[#F4F7F9] text-sm font-semibold text-[#617481]">
      Cargando Axial Dental...
    </div>
  )
}

export default function App() {
  const [view, setView] = useState<"landing" | "admin">("landing")
  const [authReady, setAuthReady] = useState(false)

  useEffect(() => {
    let active = true
    let authCheck = 0

    const resolveSession = async (hasSession: boolean) => {
      const currentCheck = ++authCheck
      if (!hasSession) {
        if (active && currentCheck === authCheck) {
          setView("landing")
          setAuthReady(true)
        }
        return
      }

      try {
        const role = await getCurrentClinicRole()
        if (!active || currentCheck !== authCheck) return
        if (!role) {
          await supabase.auth.signOut()
          setView("landing")
        } else {
          setView("admin")
        }
      } catch {
        if (active && currentCheck === authCheck) setView("landing")
      } finally {
        if (active && currentCheck === authCheck) setAuthReady(true)
      }
    }

    void supabase.auth.getSession().then(({ data }) => {
      void resolveSession(Boolean(data.session))
    })
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      void resolveSession(Boolean(session))
    })
    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [])

  if (!authReady) {
    return <LoadingScreen />
  }

  return (
    <Suspense fallback={<LoadingScreen />}>
      <AnimatePresence mode="wait">
        {view === "landing" ? (
          <motion.div
            key="landing"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <Landing onEnterAdmin={() => setView("admin")} />
          </motion.div>
        ) : (
          <motion.div
            key="admin"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <AdminDashboard
              onLogout={async () => {
                await signOutAdmin()
                setView("landing")
              }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </Suspense>
  )
}
