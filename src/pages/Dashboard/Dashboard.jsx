import { Routes, Route, Navigate } from "react-router-dom";
import { useNewAuth } from "../../contexts/NewAuthContext";
import { useTheme } from "../../contexts/ThemeContext";
import Sidebar from "../../components/Sidebar";
import { AdminPermissionGate } from "../../components/AdminPermissionGate/AdminPermissionGate";
import DashboardOverview from "./pages/dashboardOverview/DashboardOverview";
import ClientsManagement from "./pages/clientManagment/ClientsManagement";
import Inventory from "./pages/inventory/Inventory";
import ScanLabels from "./pages/scanLabels/ScanLabels";
import Designs from "./pages/design/Designs";
import OrderManagement from "./pages/ordermanagment/OrderManagement";
import Invoice from "./pages/invoice/Invoice";
import Appointments from "./pages/apointments/Appointments";
import Finances from "./pages/finance/Finances";
import CRM from "./pages/crm/CRM";
import Settings from "./pages/settings/Settings";
// FASHION REFAB (paused): uncomment to turn it back on
// import MyScraps from "./pages/scraps/MyScraps";
import TicketingWidget from "../../components/TicketingWidget/TicketingWidget";
import AiAssistant from "../../components/AiAssistant/AiAssistant";
import BrandSetupPrompt from "../../components/BrandSetupPrompt/BrandSetupPrompt";
import { useNotificationSetup } from "../../hooks/useNotificationSetup";
import "./Dashboard.css";

import { useTranslation } from "react-i18next";
import { t as tx } from "../../i18n";

export const Dashboard = () => {
  const { t: tx } = useTranslation();
  const { user } = useNewAuth();
  const { actualTheme } = useTheme();

  // Listen for foreground FCM messages and show native notifications
  useNotificationSetup();

  // Use the new auth system
  const currentUser = user;

  if (!currentUser) {
    return (
      <div className="dashboard-loading">
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            alignItems: "center",
            height: "100vh",
            fontSize: "18px",
          }}
        >
          {tx("auto.loadingDashboard_a2fa")}
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      <Sidebar />
      <main className="dashboard-main" data-theme={actualTheme}>
        <Routes>
          <Route
            index
            element={
              <AdminPermissionGate requiredFeature="Dashboard Analytics">
                <DashboardOverview />
              </AdminPermissionGate>
            }
          />
          <Route
            path="clients"
            element={
              <AdminPermissionGate requiredFeature="Client Management">
                <ClientsManagement />
              </AdminPermissionGate>
            }
          />
          <Route
            path="inventory"
            element={
              <AdminPermissionGate requiredFeature="Inventory Tool">
                <Inventory />
              </AdminPermissionGate>
            }
          />
          <Route
            path="scan"
            element={
              <AdminPermissionGate requiredFeature="Inventory Tool">
                <ScanLabels />
              </AdminPermissionGate>
            }
          />
          <Route
            path="designs"
            element={
              <AdminPermissionGate requiredFeature="Design Management">
                <Designs />
              </AdminPermissionGate>
            }
          />
          <Route
            path="orders"
            element={
              <AdminPermissionGate requiredFeature="Custom Orders">
                <OrderManagement />
              </AdminPermissionGate>
            }
          />
          <Route
            path="invoice"
            element={
              <AdminPermissionGate requiredFeature="Invoicing">
                <Invoice />
              </AdminPermissionGate>
            }
          />
          <Route
            path="appointments"
            element={
              <AdminPermissionGate requiredFeature="Appointment Scheduling">
                <Appointments />
              </AdminPermissionGate>
            }
          />
          <Route
            path="finances"
            element={
              <AdminPermissionGate requiredFeature="Financial Reports">
                <Finances />
              </AdminPermissionGate>
            }
          />
          <Route
            path="crm"
            element={
              <AdminPermissionGate requiredFeature="CRM Tools">
                <CRM />
              </AdminPermissionGate>
            }
          />
          {/* FASHION REFAB (paused): uncomment to turn it back on
          <Route path="refab" element={<MyScraps />} />
          <Route path="scraps" element={<Navigate to="/dashboard/refab" replace />} />
          */}
          <Route
            path="settings"
            element={
              <AdminPermissionGate requiredFeature="Settings Management">
                <Settings />
              </AdminPermissionGate>
            }
          />
        </Routes>
      </main>
      <TicketingWidget />
      <AiAssistant />
      <BrandSetupPrompt />
    </div>
  );
};
