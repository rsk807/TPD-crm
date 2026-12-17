/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from "react";
import { BrowserRouter, Routes, Route, Navigate, Link } from "react-router-dom";
import { AppLayout } from "./components/AppLayout";
import { DashboardPage } from "./pages/Dashboard";
import { LoginPage } from "./pages/Login";
import { AcceptInvitationPage } from "./pages/AcceptInvitation";
import SalesDashboard from "./pages/sales/SalesDashboard";
import { MarketingLeadsPage } from "./pages/sales/MarketingLeads";
import LeadsPage from "./pages/sales/Leads";
import PipelinePage from "./pages/sales/Pipeline";
import { LeadCreatePage } from "./pages/sales/LeadCreate";
import { LeadEditPage } from "./pages/sales/LeadEdit";
import QuotationsPage from "./pages/sales/Quotations";
import { QuotationCreatePage } from "./pages/sales/QuotationCreate";
import { QuotationViewPage } from "./pages/sales/QuotationView";
import OrdersPage from "./pages/sales/Orders";
import OrderCreatePage from "./pages/sales/OrderCreate";
import OrderViewPage from "./pages/sales/OrderView";
import InvoicesPage from "./pages/sales/Invoices";
import { InvoiceCreatePage } from "./pages/sales/InvoiceCreate";
import { InvoiceViewPage } from "./pages/sales/InvoiceView";
import { InvoiceRecordPaymentPage } from "./pages/sales/InvoiceRecordPayment";
import PaymentsPage from "./pages/sales/Payments";
import PaymentCreatePage from "./pages/sales/PaymentCreate";
import PaymentViewPage from "./pages/sales/PaymentView";
import SalesForecastingPage from "./pages/sales/Forecast";
import PurchaseDashboard from "./pages/purchase/PurchaseDashboard";
import VendorsPage from "./pages/purchase/Vendors";
import VendorDetailPage from "./pages/purchase/VendorDetail";
import PurchaseOrdersPage from "./pages/purchase/PurchaseOrders";
import PurchaseOrderCreatePage from "./pages/purchase/PurchaseOrderCreate";
import PurchaseOrderViewPage from "./pages/purchase/PurchaseOrderView";
import GoodsReceiptPage from "./pages/purchase/GoodsReceipt";
import BillsPage from "./pages/purchase/Bills";
import BillCreatePage from "./pages/purchase/BillCreate";
import BillViewPage from "./pages/purchase/BillView";
import InventoryDashboard from "./pages/inventory/InventoryDashboard";
import InvProductsPage from "./pages/inventory/Products";
import InvCategoriesPage from "./pages/inventory/Categories";
import StockPage from "./pages/inventory/Stock";
import ProductCreatePage from "./pages/inventory/ProductCreate";
import ProductViewPage from "./pages/inventory/ProductView";
import SupportDashboard from "./pages/support/SupportDashboard";
import TicketsPage from "./pages/support/Tickets";
import TicketCreatePage from "./pages/support/TicketCreate";
import TicketDetailPage from "./pages/support/TicketDetail";
import TicketEditPage from "./pages/support/TicketEdit";
import SupportCategoriesPage from "./pages/support/SupportCategories";
import CRMDashboard from "./pages/crm/CRMDashboard";
import CRM_Todos from "./pages/crm/Todos";
import TodoGroups from "./pages/crm/TodoGroups";
import UsersPage from "./pages/crm/Users";
import DepartmentsPage from "./pages/crm/Departments";
import CRMCustomers from "./pages/crm/Customers";
import ContactsPage from "./pages/crm/Contacts";

// Finance Module
import FinanceDashboard from "./pages/finance/FinanceDashboard";
import ExpensesPage from "./pages/finance/Expenses";
import ExpenseCreatePage from "./pages/finance/ExpenseCreate";
import LedgerPage from "./pages/finance/Ledger";
import ExpenseCategoriesPage from "./pages/finance/ExpenseCategories";

// Reports Module
import SalesReport from "./pages/reports/SalesReport";
import PurchaseReport from "./pages/reports/PurchaseReport";
import StockReport from "./pages/reports/StockReport";
import FinanceReport from "./pages/reports/FinanceReport";
import CRMEfficiencyReport from "./pages/reports/CRMEfficiencyReport";

// System Module
import RolesPage from "./pages/system/Roles";
import PermissionsPage from "./pages/system/Permissions";
import DocumentationPage from "./pages/system/Documentation";
import CalendarPage from "./pages/calendar/Calendar";
import GeneralSettings from "./pages/system/settings/General";
import EmailSettings from "./pages/system/settings/Email";
import ModuleManager from "./pages/system/settings/Modules";
import CurrenciesPage from "./pages/system/settings/Currencies";
import TaxRatesPage from "./pages/system/settings/TaxRates";
import EmailTemplatesPage from "./pages/system/settings/EmailTemplates";
import NumberSeriesPage from "./pages/system/settings/NumberSeries";
import AuditLogPage from "./pages/system/settings/AuditLog";
import SystemInfoPage from "./pages/system/settings/SystemInfo";
import DataExplorerPage from "./pages/system/DataExplorer";
import SystemOperationsPage from "./pages/system/SystemOperations";
import { ProfilePage } from "./pages/Profile";

import { Toaster } from "@/components/ui/sonner";
import { AuthProvider, useAuth } from "./lib/AuthContext";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
      <Routes>
        {/* Auth Routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/accept-invitation" element={<AcceptInvitationPage />} />

        {/* Protected App Routes */}
        <Route element={<AppLayout />}>
          <Route path="/" element={<Navigate to="/dashboard" replace />} />
          <Route path="/dashboard" element={<PermissionGuard required="dashboard.view"><DashboardPage /></PermissionGuard>} />
          <Route path="/profile" element={<ProfilePage />} />
          
          {/* CRM Module */}
          <Route path="/crm/dashboard" element={<PermissionGuard required="crm.dashboard.view"><CRMDashboard /></PermissionGuard>} />
          <Route path="/crm/todos" element={<PermissionGuard required="todo.view"><CRM_Todos /></PermissionGuard>} />
          <Route path="/crm/todo-groups" element={<PermissionGuard required="todo-group.view"><TodoGroups /></PermissionGuard>} />
          <Route path="/crm/users" element={<PermissionGuard required={["user.view"]}><UsersPage /></PermissionGuard>} />
          <Route path="/crm/departments" element={<PermissionGuard required="department.view"><DepartmentsPage /></PermissionGuard>} />
          <Route path="/crm/customers" element={<PermissionGuard required="customer.view"><CRMCustomers /></PermissionGuard>} />
          <Route path="/crm/contacts" element={<PermissionGuard required={["contact.view"]}><ContactsPage /></PermissionGuard>} />

          {/* Sales Module */}
          <Route path="/sales/dashboard" element={<PermissionGuard required={["sales.dashboard.view", "invoice.view"]}><SalesDashboard /></PermissionGuard>} />
          <Route path="/sales/marketing-leads" element={<PermissionGuard required="lead.view"><MarketingLeadsPage /></PermissionGuard>} />
          <Route path="/sales/leads" element={<PermissionGuard required="lead.view"><LeadsPage /></PermissionGuard>} />
          <Route path="/sales/leads/new" element={<PermissionGuard required="lead.create"><LeadCreatePage /></PermissionGuard>} />
          <Route path="/sales/leads/:id/edit" element={<PermissionGuard required={["lead.update", "lead.create"]}><LeadEditPage /></PermissionGuard>} />
          <Route path="/sales/pipeline" element={<PermissionGuard required="lead.view"><PipelinePage /></PermissionGuard>} />
          <Route path="/sales/forecast" element={<PermissionGuard required="lead.view"><SalesForecastingPage /></PermissionGuard>} />
          <Route path="/sales/quotations" element={<PermissionGuard required="quotation.view"><QuotationsPage /></PermissionGuard>} />
          <Route path="/sales/quotations/new" element={<PermissionGuard required="quotation.create"><QuotationCreatePage /></PermissionGuard>} />
          <Route path="/sales/quotations/:id" element={<PermissionGuard required="quotation.view"><QuotationViewPage /></PermissionGuard>} />
          <Route path="/sales/quotations/:id/edit" element={<PermissionGuard required={["quotation.update", "quotation.create"]}><QuotationCreatePage /></PermissionGuard>} />
          <Route path="/sales/orders" element={<PermissionGuard required={["order.view"]}><OrdersPage /></PermissionGuard>} />
          <Route path="/sales/orders/new" element={<PermissionGuard required="order.create"><OrderCreatePage /></PermissionGuard>} />
          <Route path="/sales/orders/:id" element={<PermissionGuard required={["order.view"]}><OrderViewPage /></PermissionGuard>} />
          <Route path="/sales/orders/:id/edit" element={<PermissionGuard required={["order.update", "order.create"]}><OrderCreatePage /></PermissionGuard>} />
          <Route path="/sales/invoices" element={<PermissionGuard required="invoice.view"><InvoicesPage /></PermissionGuard>} />
          <Route path="/sales/invoices/new" element={<PermissionGuard required="invoice.create"><InvoiceCreatePage /></PermissionGuard>} />
          <Route path="/sales/invoices/:id" element={<PermissionGuard required="invoice.view"><InvoiceViewPage /></PermissionGuard>} />
          <Route path="/sales/invoices/:id/record-payment" element={<PermissionGuard required="payment.create"><InvoiceRecordPaymentPage /></PermissionGuard>} />
          <Route path="/sales/invoices/:id/edit" element={<PermissionGuard required={["invoice.update", "invoice.create"]}><InvoiceCreatePage /></PermissionGuard>} />
          <Route path="/sales/payments" element={<PermissionGuard required="payment.view"><PaymentsPage /></PermissionGuard>} />
          <Route path="/sales/payments/create" element={<PermissionGuard required="payment.create"><PaymentCreatePage /></PermissionGuard>} />
          <Route path="/sales/payments/:id" element={<PermissionGuard required="payment.view"><PaymentViewPage /></PermissionGuard>} />

          {/* Purchase Module */}
          <Route path="/purchase/dashboard" element={<PermissionGuard required="purchase.dashboard.view"><PurchaseDashboard /></PermissionGuard>} />
          <Route path="/purchase/vendors" element={<PermissionGuard required="vendor.view"><VendorsPage /></PermissionGuard>} />
          <Route path="/purchase/vendors/:id" element={<PermissionGuard required="vendor.view"><VendorDetailPage /></PermissionGuard>} />
          <Route path="/purchase/orders" element={<PermissionGuard required="purchase_order.view"><PurchaseOrdersPage /></PermissionGuard>} />
          <Route path="/purchase/orders/new" element={<PermissionGuard required="purchase_order.create"><PurchaseOrderCreatePage /></PermissionGuard>} />
          <Route path="/purchase/orders/:id" element={<PermissionGuard required="purchase_order.view"><PurchaseOrderViewPage /></PermissionGuard>} />
          <Route path="/purchase/orders/:id/edit" element={<PermissionGuard required={["purchase_order.update", "purchase_order.manage"]}><PurchaseOrderCreatePage /></PermissionGuard>} />
          <Route path="/purchase/orders/:id/receive" element={<PermissionGuard required={["purchase_order.update", "purchase_order.manage"]}><GoodsReceiptPage /></PermissionGuard>} />
          <Route path="/purchase/bills" element={<PermissionGuard required="bill.view"><BillsPage /></PermissionGuard>} />
          <Route path="/purchase/bills/new" element={<PermissionGuard required="bill.create"><BillCreatePage /></PermissionGuard>} />
          <Route path="/purchase/bills/:id" element={<PermissionGuard required="bill.view"><BillViewPage /></PermissionGuard>} />
          <Route path="/purchase/bills/:id/edit" element={<PermissionGuard required={["bill.create", "bill.update", "bill.manage"]}><BillCreatePage /></PermissionGuard>} />

          {/* Inventory Module */}
          <Route path="/inventory/dashboard" element={<PermissionGuard required="stock.view"><InventoryDashboard /></PermissionGuard>} />
          <Route path="/inventory/products" element={<PermissionGuard required="product.view"><InvProductsPage /></PermissionGuard>} />
          <Route path="/inventory/products/new" element={<PermissionGuard required="product.create"><ProductCreatePage /></PermissionGuard>} />
          <Route path="/inventory/products/:id" element={<PermissionGuard required="product.view"><ProductViewPage /></PermissionGuard>} />
          <Route path="/inventory/products/:id/edit" element={<PermissionGuard required={["product.create", "product.update"]}><ProductCreatePage /></PermissionGuard>} />
          <Route path="/inventory/categories" element={<PermissionGuard required={["product.view"]}><InvCategoriesPage /></PermissionGuard>} />
          <Route path="/inventory/stock" element={<PermissionGuard required="stock.view"><StockPage /></PermissionGuard>} />

          {/* Support Module */}
          <Route path="/support/dashboard" element={<PermissionGuard required={["support.dashboard.view", "ticket.view"]}><SupportDashboard /></PermissionGuard>} />
          <Route path="/support/tickets" element={<PermissionGuard required={["ticket.view", "ticket.manage"]}><TicketsPage /></PermissionGuard>} />
          <Route path="/support/tickets/new" element={<PermissionGuard required={["ticket.create"]}><TicketCreatePage /></PermissionGuard>} />
          <Route path="/support/tickets/:id" element={<PermissionGuard required={["ticket.view", "ticket.manage"]}><TicketDetailPage /></PermissionGuard>} />
          <Route path="/support/tickets/:id/edit" element={<PermissionGuard required={["ticket.update", "ticket.manage"]}><TicketEditPage /></PermissionGuard>} />
          <Route path="/support/categories" element={<PermissionGuard required={["support_category.view", "support_category.manage"]}><SupportCategoriesPage /></PermissionGuard>} />

          {/* Finance Module */}
          <Route path="/finance/dashboard" element={<PermissionGuard required="finance.view"><FinanceDashboard /></PermissionGuard>} />
          <Route path="/finance/expenses" element={<PermissionGuard required="expense.view"><ExpensesPage /></PermissionGuard>} />
          <Route path="/finance/expenses/new" element={<PermissionGuard required="expense.create"><ExpenseCreatePage /></PermissionGuard>} />
          <Route path="/finance/expenses/:id/edit" element={<PermissionGuard required={["expense.update", "expense.create"]}><ExpenseCreatePage /></PermissionGuard>} />
          <Route path="/finance/ledger" element={<PermissionGuard required="ledger.view"><LedgerPage /></PermissionGuard>} />
          <Route path="/finance/categories" element={<PermissionGuard required="categories.view"><ExpenseCategoriesPage /></PermissionGuard>} />

          {/* Reports Module */}
          <Route path="/reports/sales" element={<PermissionGuard required={["reports.sales"]}><SalesReport /></PermissionGuard>} />
          <Route path="/sales/reports/revenue" element={<PermissionGuard required={["reports.sales"]}><SalesReport /></PermissionGuard>} />
          <Route path="/reports/purchase" element={<PermissionGuard required={["reports.purchase"]}><PurchaseReport /></PermissionGuard>} />
          <Route path="/reports/stock" element={<PermissionGuard required={["reports.stock"]}><StockReport /></PermissionGuard>} />
          <Route path="/reports/finance" element={<PermissionGuard required={["reports.finance"]}><FinanceReport /></PermissionGuard>} />
          <Route path="/reports/efficiency" element={<PermissionGuard required="reports.sales"><CRMEfficiencyReport /></PermissionGuard>} />

          {/* Organization Calendar */}
          <Route path="/calendar" element={<PermissionGuard required="dashboard.view"><CalendarPage /></PermissionGuard>} />

          {/* System Module */}
          <Route path="/system/roles" element={<PermissionGuard required="role.view"><RolesPage /></PermissionGuard>} />
          <Route path="/system/permissions" element={<PermissionGuard required="permission.view"><PermissionsPage /></PermissionGuard>} />
          <Route path="/system/docs" element={<PermissionGuard required="settings.view"><DocumentationPage /></PermissionGuard>} />
          
          {/* Settings Sub-routes */}
          <Route path="/system/settings" element={<Navigate to="/system/settings/general" replace />} />
          <Route path="/system/settings/general" element={<PermissionGuard required="settings.view"><GeneralSettings /></PermissionGuard>} />
          <Route path="/system/settings/email" element={<PermissionGuard required="settings.view"><EmailSettings /></PermissionGuard>} />
          <Route path="/system/settings/modules" element={<PermissionGuard required="settings.view"><ModuleManager /></PermissionGuard>} />
          <Route path="/system/settings/currencies" element={<PermissionGuard required="settings.view"><CurrenciesPage /></PermissionGuard>} />
          <Route path="/system/settings/tax-rates" element={<PermissionGuard required="settings.view"><TaxRatesPage /></PermissionGuard>} />
          <Route path="/system/settings/templates" element={<PermissionGuard required="settings.view"><EmailTemplatesPage /></PermissionGuard>} />
          <Route path="/system/settings/number-series" element={<PermissionGuard required="settings.view"><NumberSeriesPage /></PermissionGuard>} />
          <Route path="/system/settings/audit-log" element={<PermissionGuard required="audit.view"><AuditLogPage /></PermissionGuard>} />
          <Route path="/system/settings/system-info" element={<PermissionGuard required="settings.view"><SystemInfoPage /></PermissionGuard>} />
          <Route path="/system/explorer" element={<PermissionGuard required="audit.view"><DataExplorerPage /></PermissionGuard>} />
          <Route path="/system/operations" element={<PermissionGuard required={["settings.view", "audit.view"]}><SystemOperationsPage /></PermissionGuard>} />

          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Route>
      </Routes>
      <Toaster position="top-right" />
    </BrowserRouter>
    </AuthProvider>
  );
}

function PermissionGuard({ required, children }: { required: string | string[]; children: React.ReactNode }) {
  const { user, canAccess } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  // canAccess already lets Super Admin / Admin through.
  if (!canAccess(required)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] max-w-md mx-auto text-center space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
        <div className="h-16 w-16 rounded-2xl bg-rose-50 dark:bg-rose-950/20 text-rose-600 flex items-center justify-center shadow-lg shadow-rose-600/10">
          <svg xmlns="http://www.w3.org/2000/svg" className="h-8 w-8" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
            <path strokeLinecap="round" strokeLinejoin="round" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
          </svg>
        </div>
        <div className="space-y-2">
          <h2 className="text-2xl font-bold tracking-tight text-slate-800 dark:text-slate-200 font-sans">Access Restricted</h2>
          <p className="text-sm text-slate-500 font-medium">
            You do not have the necessary permissions ({typeof required === 'string' ? required : required.join(', ')}) to view this module. Please contact your system administrator.
          </p>
        </div>
        <Link to="/dashboard" className="px-5 py-2.5 bg-blue-600 text-white rounded-xl font-bold text-sm shadow-md hover:bg-blue-700 transition-colors">
          Return to Dashboard
        </Link>
      </div>
    );
  }

  return <>{children}</>;
}
