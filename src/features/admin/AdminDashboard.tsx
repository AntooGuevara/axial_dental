import { useState } from "react"
import { AnimatePresence } from "framer-motion"
import ClinicalRecord from "./clinical-record/ClinicalRecord"
import Dashboard from "./dashboard/Dashboard"
import ManagementPage from "./management/ManagementPage"
import PatientDeactivateDialog from "./patients/PatientDeactivateDialog"
import PatientForm from "./patients/PatientForm"
import { Sidebar, Topbar } from "./shell/AdminShell"
import type { Appointment } from "./shared/model"

export default function AdminDashboard({ onLogout }: { onLogout: () => void }) {
  const [active, setActive] = useState("dashboard")
  const [showPatientForm, setShowPatientForm] = useState(false)
  const [patientToEditId, setPatientToEditId] = useState<string>()
  const [patientToDeactivate, setPatientToDeactivate] = useState<{
    id: string
    name: string
  } | null>(null)
  const [currentPatient, setCurrentPatient] = useState<Appointment | null>(null)

  const pageTitle = currentPatient
    ? "Expediente clínico"
    : active === "dashboard"
      ? "Panel de control"
      : active === "patients"
        ? "Pacientes y expedientes"
        : active === "agenda"
          ? "Agenda de citas"
          : active === "services"
            ? "Servicios y precios"
            : "Configuración"

  const handleNavigation = (value: string) => {
    setActive(value)
    setCurrentPatient(null)
  }

  return (
    <div className="min-h-screen bg-[#F4F7F9] text-[#183247]">
      <Sidebar
        active={active}
        onChange={handleNavigation}
        onLogout={onLogout}
      />
      <div className="ml-[252px] min-w-[900px]">
        <Topbar
          title={pageTitle}
          onNewPatient={() => {
            setPatientToEditId(undefined)
            setShowPatientForm(true)
          }}
        />
        {currentPatient ? (
          <ClinicalRecord
            patient={currentPatient}
            onBack={() => setCurrentPatient(null)}
          />
        ) : active === "dashboard" ? (
          <Dashboard
            onOpenRecord={setCurrentPatient}
            onViewAgenda={() => setActive("agenda")}
          />
        ) : (
          <ManagementPage
            section={active}
            onOpenRecord={setCurrentPatient}
            onNewPatient={() => {
              setPatientToEditId(undefined)
              setShowPatientForm(true)
            }}
            onEditPatient={(patientId) => {
              setPatientToEditId(patientId)
              setShowPatientForm(true)
            }}
            onDeactivatePatient={(patient) => {
              if (!patient.patientId) return
              setPatientToDeactivate({
                id: patient.patientId,
                name: patient.name,
              })
            }}
          />
        )}
      </div>
      <AnimatePresence>
        {showPatientForm && (
          <PatientForm
            patientId={patientToEditId}
            onClose={() => {
              setShowPatientForm(false)
              setPatientToEditId(undefined)
            }}
          />
        )}
        {patientToDeactivate && (
          <PatientDeactivateDialog
            patient={patientToDeactivate}
            onClose={() => setPatientToDeactivate(null)}
          />
        )}
      </AnimatePresence>
    </div>
  )
}
