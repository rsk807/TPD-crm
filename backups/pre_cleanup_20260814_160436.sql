--
-- PostgreSQL database dump
--

\restrict vBaiFvkfap6QFn1DCbv1DroK5wvv1Bt8ijcsTmk1gyTEf86DXinKVJQv49qvKyW

-- Dumped from database version 17.10
-- Dumped by pg_dump version 17.10

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'WIN1252';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: _RoleToUser; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public."_RoleToUser" (
    "A" text NOT NULL,
    "B" text NOT NULL
);


ALTER TABLE public."_RoleToUser" OWNER TO orbit_admin;

--
-- Name: _TodoAssignees; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public."_TodoAssignees" (
    "A" text NOT NULL,
    "B" text NOT NULL
);


ALTER TABLE public."_TodoAssignees" OWNER TO orbit_admin;

--
-- Name: activities; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.activities (
    id text NOT NULL,
    type text NOT NULL,
    message text NOT NULL,
    "vendorId" text,
    "userId" text,
    "entityId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.activities OWNER TO orbit_admin;

--
-- Name: app_modules; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.app_modules (
    id text NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    "isEnabled" boolean DEFAULT true NOT NULL,
    description text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.app_modules OWNER TO orbit_admin;

--
-- Name: audit_logs; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.audit_logs (
    id text NOT NULL,
    "userId" text,
    action text NOT NULL,
    module text NOT NULL,
    details text,
    "ipAddress" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.audit_logs OWNER TO orbit_admin;

--
-- Name: categories; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.categories (
    id text NOT NULL,
    name text NOT NULL,
    type text NOT NULL,
    description text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.categories OWNER TO orbit_admin;

--
-- Name: contacts; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.contacts (
    id text NOT NULL,
    "firstName" text NOT NULL,
    "lastName" text NOT NULL,
    email text,
    phone text,
    "altPhone" text,
    "jobTitle" text,
    department text,
    "customerId" text,
    status text DEFAULT 'Active'::text NOT NULL,
    "isPrimary" boolean DEFAULT false NOT NULL,
    type text DEFAULT 'Individual'::text NOT NULL,
    "assignedUserId" text,
    "preferredCommunication" text DEFAULT 'Email'::text,
    tags text[] DEFAULT ARRAY[]::text[],
    "followUpDate" timestamp(3) without time zone,
    address text,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.contacts OWNER TO orbit_admin;

--
-- Name: currencies; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.currencies (
    id text NOT NULL,
    code text NOT NULL,
    name text NOT NULL,
    symbol text NOT NULL,
    rate double precision DEFAULT 1.0 NOT NULL,
    "isDefault" boolean DEFAULT false NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.currencies OWNER TO orbit_admin;

--
-- Name: customers; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.customers (
    id text NOT NULL,
    name text NOT NULL,
    email text,
    phone text,
    type text DEFAULT 'Company'::text NOT NULL,
    status text DEFAULT 'Active'::text NOT NULL,
    source text,
    "assignedUserId" text,
    "companyName" text,
    "nextFollowUp" timestamp(3) without time zone,
    notes text,
    address text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.customers OWNER TO orbit_admin;

--
-- Name: departments; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.departments (
    id text NOT NULL,
    name text NOT NULL,
    description text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.departments OWNER TO orbit_admin;

--
-- Name: email_templates; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.email_templates (
    id text NOT NULL,
    name text NOT NULL,
    subject text NOT NULL,
    body text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.email_templates OWNER TO orbit_admin;

--
-- Name: expenses; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.expenses (
    id text NOT NULL,
    amount double precision NOT NULL,
    date timestamp(3) without time zone NOT NULL,
    description text,
    "categoryId" text NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    "paymentMethod" text,
    merchant text,
    reference text,
    "receiptUrl" text,
    "approvedBy" text,
    "approvalDate" timestamp(3) without time zone,
    "rejectionReason" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.expenses OWNER TO orbit_admin;

--
-- Name: finance_dashboard_cache; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.finance_dashboard_cache (
    id text NOT NULL,
    key text NOT NULL,
    value jsonb NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.finance_dashboard_cache OWNER TO orbit_admin;

--
-- Name: goods_receipt_items; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.goods_receipt_items (
    id text NOT NULL,
    "receiptId" text NOT NULL,
    "purchaseOrderItemId" text NOT NULL,
    "productId" text,
    "productName" text NOT NULL,
    quantity double precision DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.goods_receipt_items OWNER TO orbit_admin;

--
-- Name: goods_receipts; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.goods_receipts (
    id text NOT NULL,
    number text NOT NULL,
    "purchaseOrderId" text NOT NULL,
    "vendorId" text NOT NULL,
    date timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "receivedBy" text,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.goods_receipts OWNER TO orbit_admin;

--
-- Name: inventory_adjustments; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.inventory_adjustments (
    id text NOT NULL,
    "productId" text NOT NULL,
    "oldQty" integer NOT NULL,
    "newQty" integer NOT NULL,
    difference integer NOT NULL,
    reason text NOT NULL,
    "approvedBy" text,
    notes text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.inventory_adjustments OWNER TO orbit_admin;

--
-- Name: inventory_categories; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.inventory_categories (
    id text NOT NULL,
    name text NOT NULL,
    slug text NOT NULL,
    description text,
    status text DEFAULT 'Active'::text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.inventory_categories OWNER TO orbit_admin;

--
-- Name: inventory_movements; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.inventory_movements (
    id text NOT NULL,
    "productId" text NOT NULL,
    "warehouseId" text,
    type text NOT NULL,
    quantity integer NOT NULL,
    "beforeStock" integer DEFAULT 0 NOT NULL,
    "afterStock" integer DEFAULT 0 NOT NULL,
    "referenceType" text,
    "referenceId" text,
    cost double precision,
    notes text,
    "createdBy" text,
    date timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.inventory_movements OWNER TO orbit_admin;

--
-- Name: inventory_products; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.inventory_products (
    id text NOT NULL,
    sku text NOT NULL,
    name text NOT NULL,
    description text,
    "categoryId" text,
    "vendorId" text,
    "costPrice" double precision DEFAULT 0 NOT NULL,
    "sellingPrice" double precision DEFAULT 0 NOT NULL,
    "currentStock" integer DEFAULT 0 NOT NULL,
    "minimumStock" integer DEFAULT 10 NOT NULL,
    "reorderLevel" integer DEFAULT 15 NOT NULL,
    unit text DEFAULT 'pc'::text NOT NULL,
    status text DEFAULT 'In Stock'::text NOT NULL,
    type text DEFAULT 'Product'::text NOT NULL,
    "isTracked" boolean DEFAULT true NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "warehouseId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.inventory_products OWNER TO orbit_admin;

--
-- Name: invoices; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.invoices (
    id text NOT NULL,
    number text NOT NULL,
    "customerId" text NOT NULL,
    "customerName" text,
    "issueDate" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "dueDate" timestamp(3) without time zone NOT NULL,
    amount double precision NOT NULL,
    discount double precision DEFAULT 0 NOT NULL,
    "discountType" text DEFAULT 'Fixed'::text NOT NULL,
    "discountValue" double precision DEFAULT 0 NOT NULL,
    "taxAmount" double precision DEFAULT 0 NOT NULL,
    "totalAmount" double precision NOT NULL,
    balance double precision DEFAULT 0 NOT NULL,
    status text DEFAULT 'draft'::text NOT NULL,
    items jsonb,
    notes text,
    terms text,
    "orderId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.invoices OWNER TO orbit_admin;

--
-- Name: leads; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.leads (
    id text NOT NULL,
    title text NOT NULL,
    "companyName" text NOT NULL,
    "contactPerson" text NOT NULL,
    email text,
    phone text,
    source text,
    "pipelineStage" text DEFAULT 'New'::text NOT NULL,
    value double precision DEFAULT 0 NOT NULL,
    "assignedUserId" text,
    priority text DEFAULT 'Medium'::text NOT NULL,
    notes text,
    "expectedCloseDate" timestamp(3) without time zone,
    tags text[] DEFAULT ARRAY[]::text[],
    status text DEFAULT 'Open'::text NOT NULL,
    "dpiitNumber" text,
    "industryVertical" text,
    "altPhone" text,
    "linkedinUrl" text,
    website text,
    "companyUrl" text,
    address text,
    city text,
    state text,
    zipcode text,
    "sortOrder" integer DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.leads OWNER TO orbit_admin;

--
-- Name: ledger_entries; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.ledger_entries (
    id text NOT NULL,
    date timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    description text NOT NULL,
    type text DEFAULT 'expense'::text NOT NULL,
    debit double precision DEFAULT 0 NOT NULL,
    credit double precision DEFAULT 0 NOT NULL,
    balance double precision NOT NULL,
    reference text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.ledger_entries OWNER TO orbit_admin;

--
-- Name: locations; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.locations (
    id text NOT NULL,
    name text NOT NULL,
    address text,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.locations OWNER TO orbit_admin;

--
-- Name: notifications; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.notifications (
    id text NOT NULL,
    "userId" text,
    "targetRole" text,
    title text NOT NULL,
    message text NOT NULL,
    type text DEFAULT 'password_reset'::text NOT NULL,
    "requestId" text,
    "isRead" boolean DEFAULT false NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.notifications OWNER TO orbit_admin;

--
-- Name: number_series; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.number_series (
    id text NOT NULL,
    name text NOT NULL,
    prefix text NOT NULL,
    "lastNumber" integer DEFAULT 0 NOT NULL,
    padding integer DEFAULT 4 NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.number_series OWNER TO orbit_admin;

--
-- Name: orders; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.orders (
    id text NOT NULL,
    number text NOT NULL,
    "customerId" text NOT NULL,
    "customerName" text,
    title text,
    "issueDate" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "deliveryDate" timestamp(3) without time zone,
    subtotal double precision DEFAULT 0 NOT NULL,
    discount double precision DEFAULT 0 NOT NULL,
    "discountType" text DEFAULT 'Fixed'::text NOT NULL,
    "discountValue" double precision DEFAULT 0 NOT NULL,
    "taxAmount" double precision DEFAULT 0 NOT NULL,
    "totalAmount" double precision DEFAULT 0 NOT NULL,
    status text DEFAULT 'Draft'::text NOT NULL,
    items jsonb,
    notes text,
    terms text,
    "quotationId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.orders OWNER TO orbit_admin;

--
-- Name: password_reset_requests; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.password_reset_requests (
    id text NOT NULL,
    "userId" text NOT NULL,
    "userName" text NOT NULL,
    "userEmail" text NOT NULL,
    status text DEFAULT 'Pending'::text NOT NULL,
    "approverId" text,
    "approvedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.password_reset_requests OWNER TO orbit_admin;

--
-- Name: payments; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.payments (
    id text NOT NULL,
    "receiptNumber" text NOT NULL,
    "invoiceId" text NOT NULL,
    "customerId" text,
    "customerName" text,
    amount double precision NOT NULL,
    date timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    method text NOT NULL,
    status text DEFAULT 'Success'::text NOT NULL,
    note text,
    reference text,
    "refundAmount" double precision,
    "refundDate" timestamp(3) without time zone,
    "refundReason" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.payments OWNER TO orbit_admin;

--
-- Name: permissions; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.permissions (
    id text NOT NULL,
    name text NOT NULL,
    description text,
    module text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.permissions OWNER TO orbit_admin;

--
-- Name: purchase_order_items; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.purchase_order_items (
    id text NOT NULL,
    "purchaseOrderId" text NOT NULL,
    "productId" text,
    "productName" text NOT NULL,
    description text,
    quantity double precision DEFAULT 1 NOT NULL,
    "receivedQuantity" double precision DEFAULT 0 NOT NULL,
    "unitPrice" double precision DEFAULT 0 NOT NULL,
    "taxPercent" double precision DEFAULT 0 NOT NULL,
    "taxAmount" double precision DEFAULT 0 NOT NULL,
    "discountType" text DEFAULT 'Fixed'::text NOT NULL,
    "discountValue" double precision DEFAULT 0 NOT NULL,
    "discountAmount" double precision DEFAULT 0 NOT NULL,
    "totalAmount" double precision DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.purchase_order_items OWNER TO orbit_admin;

--
-- Name: purchase_orders; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.purchase_orders (
    id text NOT NULL,
    number text NOT NULL,
    "vendorId" text NOT NULL,
    "vendorName" text,
    "issueDate" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "deliveryDate" timestamp(3) without time zone,
    "expectedDelivery" timestamp(3) without time zone,
    currency text DEFAULT 'USD'::text NOT NULL,
    subtotal double precision DEFAULT 0 NOT NULL,
    "taxAmount" double precision DEFAULT 0 NOT NULL,
    "discountType" text DEFAULT 'Fixed'::text NOT NULL,
    "discountValue" double precision DEFAULT 0 NOT NULL,
    "discountAmount" double precision DEFAULT 0 NOT NULL,
    "totalAmount" double precision DEFAULT 0 NOT NULL,
    status text DEFAULT 'Draft'::text NOT NULL,
    notes text,
    terms text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.purchase_orders OWNER TO orbit_admin;

--
-- Name: quotations; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.quotations (
    id text NOT NULL,
    number text NOT NULL,
    "customerId" text NOT NULL,
    "customerName" text,
    title text,
    "issueDate" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "validUntil" timestamp(3) without time zone NOT NULL,
    subtotal double precision DEFAULT 0 NOT NULL,
    discount double precision DEFAULT 0 NOT NULL,
    "discountType" text DEFAULT 'Fixed'::text NOT NULL,
    "discountValue" double precision DEFAULT 0 NOT NULL,
    "taxAmount" double precision DEFAULT 0 NOT NULL,
    "totalAmount" double precision DEFAULT 0 NOT NULL,
    status text DEFAULT 'Draft'::text NOT NULL,
    items jsonb,
    notes text,
    terms text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.quotations OWNER TO orbit_admin;

--
-- Name: role_permissions; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.role_permissions (
    id text NOT NULL,
    "roleId" text NOT NULL,
    "permissionId" text NOT NULL
);


ALTER TABLE public.role_permissions OWNER TO orbit_admin;

--
-- Name: roles; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.roles (
    id text NOT NULL,
    name text NOT NULL,
    description text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.roles OWNER TO orbit_admin;

--
-- Name: settings; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.settings (
    id text NOT NULL,
    key text NOT NULL,
    value text NOT NULL,
    "group" text DEFAULT 'general'::text NOT NULL
);


ALTER TABLE public.settings OWNER TO orbit_admin;

--
-- Name: tax_rates; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.tax_rates (
    id text NOT NULL,
    name text NOT NULL,
    rate double precision NOT NULL,
    "isActive" boolean DEFAULT true NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.tax_rates OWNER TO orbit_admin;

--
-- Name: ticket_activities; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.ticket_activities (
    id text NOT NULL,
    "ticketId" text NOT NULL,
    "userId" text,
    action text NOT NULL,
    "oldValue" text,
    "newValue" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.ticket_activities OWNER TO orbit_admin;

--
-- Name: ticket_messages; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.ticket_messages (
    id text NOT NULL,
    "ticketId" text NOT NULL,
    "userId" text,
    "isCustomer" boolean DEFAULT false NOT NULL,
    content text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.ticket_messages OWNER TO orbit_admin;

--
-- Name: ticket_notes; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.ticket_notes (
    id text NOT NULL,
    "ticketId" text NOT NULL,
    "userId" text,
    content text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL
);


ALTER TABLE public.ticket_notes OWNER TO orbit_admin;

--
-- Name: tickets; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.tickets (
    id text NOT NULL,
    "ticketNumber" text,
    subject text NOT NULL,
    "customerId" text,
    "customerName" text,
    department text NOT NULL,
    category text,
    priority text DEFAULT 'Medium'::text NOT NULL,
    status text DEFAULT 'Open'::text NOT NULL,
    source text DEFAULT 'Web'::text NOT NULL,
    "slaDueDate" timestamp(3) without time zone,
    "assignedUserId" text,
    description text NOT NULL,
    "attachmentUrl" text,
    "resolvedAt" timestamp(3) without time zone,
    "closedAt" timestamp(3) without time zone,
    "lastActivityAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.tickets OWNER TO orbit_admin;

--
-- Name: todo_groups; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.todo_groups (
    id text NOT NULL,
    name text NOT NULL,
    description text,
    color text DEFAULT 'blue'::text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.todo_groups OWNER TO orbit_admin;

--
-- Name: todos; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.todos (
    id text NOT NULL,
    title text NOT NULL,
    description text,
    priority text DEFAULT 'Medium'::text NOT NULL,
    status text DEFAULT 'Pending'::text NOT NULL,
    "dueDate" timestamp(3) without time zone,
    "groupId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.todos OWNER TO orbit_admin;

--
-- Name: user_invitations; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.user_invitations (
    id text NOT NULL,
    email text NOT NULL,
    name text NOT NULL,
    "departmentId" text NOT NULL,
    "roleId" text NOT NULL,
    token text,
    status text DEFAULT 'Pending'::text NOT NULL,
    "expiresAt" timestamp(3) without time zone NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.user_invitations OWNER TO orbit_admin;

--
-- Name: users; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.users (
    id text NOT NULL,
    email text NOT NULL,
    password text NOT NULL,
    "firstName" text,
    "lastName" text,
    "employeeCode" text,
    mobile text,
    designation text,
    "departmentId" text,
    "reportingManagerId" text,
    "approverId" text,
    "locationId" text,
    "loginAccess" boolean DEFAULT true NOT NULL,
    "lastLogin" timestamp(3) without time zone,
    "isActive" boolean DEFAULT true NOT NULL,
    status text DEFAULT 'Active'::text NOT NULL,
    "deletedAt" timestamp(3) without time zone,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.users OWNER TO orbit_admin;

--
-- Name: vendor_bill_items; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.vendor_bill_items (
    id text NOT NULL,
    "billId" text NOT NULL,
    "productId" text,
    "productName" text,
    description text,
    quantity double precision DEFAULT 1 NOT NULL,
    "unitPrice" double precision DEFAULT 0 NOT NULL,
    "taxPercent" double precision DEFAULT 0 NOT NULL,
    "taxAmount" double precision DEFAULT 0 NOT NULL,
    "discountPercent" double precision DEFAULT 0 NOT NULL,
    "discountAmount" double precision DEFAULT 0 NOT NULL,
    "lineTotal" double precision DEFAULT 0 NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.vendor_bill_items OWNER TO orbit_admin;

--
-- Name: vendor_bill_payments; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.vendor_bill_payments (
    id text NOT NULL,
    "billId" text NOT NULL,
    amount double precision NOT NULL,
    "paymentMethod" text NOT NULL,
    "referenceNo" text,
    "paymentDate" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    notes text,
    "createdBy" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.vendor_bill_payments OWNER TO orbit_admin;

--
-- Name: vendor_bills; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.vendor_bills (
    id text NOT NULL,
    number text NOT NULL,
    "vendorId" text NOT NULL,
    "vendorName" text,
    "purchaseOrderId" text,
    "issueDate" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "dueDate" timestamp(3) without time zone NOT NULL,
    currency text DEFAULT 'USD'::text NOT NULL,
    subtotal double precision DEFAULT 0 NOT NULL,
    "taxAmount" double precision DEFAULT 0 NOT NULL,
    "discountAmount" double precision DEFAULT 0 NOT NULL,
    "totalAmount" double precision DEFAULT 0 NOT NULL,
    "paidAmount" double precision DEFAULT 0 NOT NULL,
    balance double precision DEFAULT 0 NOT NULL,
    status text DEFAULT 'unpaid'::text NOT NULL,
    notes text,
    terms text,
    "createdBy" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.vendor_bills OWNER TO orbit_admin;

--
-- Name: vendors; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.vendors (
    id text NOT NULL,
    name text NOT NULL,
    "contactPerson" text,
    email text,
    phone text,
    website text,
    "taxNumber" text,
    currency text DEFAULT 'USD'::text NOT NULL,
    "paymentTerms" integer DEFAULT 30 NOT NULL,
    "billingAddressLine1" text,
    "billingAddressLine2" text,
    city text,
    state text,
    country text,
    postcode text,
    status text DEFAULT 'Active'::text NOT NULL,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.vendors OWNER TO orbit_admin;

--
-- Name: warehouses; Type: TABLE; Schema: public; Owner: orbit_admin
--

CREATE TABLE public.warehouses (
    id text NOT NULL,
    name text NOT NULL,
    location text,
    "managerId" text,
    "createdAt" timestamp(3) without time zone DEFAULT CURRENT_TIMESTAMP NOT NULL,
    "updatedAt" timestamp(3) without time zone NOT NULL
);


ALTER TABLE public.warehouses OWNER TO orbit_admin;

--
-- Data for Name: _RoleToUser; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public."_RoleToUser" ("A", "B") FROM stdin;
16dd264e-aec8-4aa2-89ee-97bde9eb76bb	7815b46e-0349-4cf2-b724-08a5ed7410e7
04b434a2-5c00-4224-aaf7-bbc1914b9ec2	de138bf7-d40f-4b8b-841e-49089728aa46
e00ee4dd-ff57-4694-b46f-9731a69319ec	c4ef4694-142e-4001-bd5b-c0f1b2ca2edf
f4bdd61b-db4f-41b2-929b-cec6b935f6f2	e6782f18-fe3b-479e-ab2a-4d8980b2d7ac
5c0acda6-f814-446f-827c-b16868c61dcf	c42de54b-8014-4b22-bb0e-6379c7d8a05b
62607d28-ce33-4085-a74b-4cfabc82a0ba	e92ccf2a-c4ae-454d-a60b-1bb677919f80
a402f92d-f9f8-4668-bd78-d444445f651e	68ad6db6-e5c9-41fe-821d-0ce10f9c0355
16dd264e-aec8-4aa2-89ee-97bde9eb76bb	632e03da-05fc-402b-8dd5-365f144edcd7
df83012f-102d-4ffb-93d5-caeaeadfd14f	6dc0ad47-12ef-49ce-97b1-1b61531c9d5e
8186ae5f-77b5-42bb-88dc-e56eb0061183	89a16210-5252-435e-baaf-6755fddc4306
8186ae5f-77b5-42bb-88dc-e56eb0061183	ed2ddb3b-03bb-41b4-a5e2-c451a503739a
8186ae5f-77b5-42bb-88dc-e56eb0061183	7842336d-04af-451f-b1ac-2a23f7f99f7d
56be2b46-1f4d-496c-b541-aa526719ea94	bf49feca-e6eb-4783-90a0-9a9b68fefc50
56be2b46-1f4d-496c-b541-aa526719ea94	6babeee5-a7ae-4ad0-a379-f5dd766c84e8
56be2b46-1f4d-496c-b541-aa526719ea94	1205d820-f322-4cd2-8f03-4743835c858a
56be2b46-1f4d-496c-b541-aa526719ea94	ae4d8684-41b3-4cc4-9260-e80f69e50877
56be2b46-1f4d-496c-b541-aa526719ea94	6b4e4ea2-22a7-4e96-bd7f-0a7cf9e9ef4c
56be2b46-1f4d-496c-b541-aa526719ea94	e94ae012-c816-4720-91f8-9efe0293d885
56be2b46-1f4d-496c-b541-aa526719ea94	2feba58b-2d4a-47a1-8577-aecccbee7e92
56be2b46-1f4d-496c-b541-aa526719ea94	1d9b4b07-6410-439d-a04e-0cd144b5aa52
56be2b46-1f4d-496c-b541-aa526719ea94	d3191b20-98c0-4697-8602-d4a242e5e509
\.


--
-- Data for Name: _TodoAssignees; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public."_TodoAssignees" ("A", "B") FROM stdin;
17d554e0-4337-48e0-9365-b73e74b47bf9	ed2ddb3b-03bb-41b4-a5e2-c451a503739a
b62273fd-db3b-41d3-9516-62c9a9451871	ed2ddb3b-03bb-41b4-a5e2-c451a503739a
d2439000-18ca-4f93-8564-166d0a6cd851	ed2ddb3b-03bb-41b4-a5e2-c451a503739a
3a795e51-5559-40f7-83be-6721152438b6	ed2ddb3b-03bb-41b4-a5e2-c451a503739a
c55a8029-fd51-4212-a538-3c5fe8d5941a	ed2ddb3b-03bb-41b4-a5e2-c451a503739a
3480e2b2-7379-4977-afaf-948c06c3d62d	ed2ddb3b-03bb-41b4-a5e2-c451a503739a
117e6f56-74f4-4b16-908c-9860f5113a75	ed2ddb3b-03bb-41b4-a5e2-c451a503739a
d144ad60-873f-4880-be08-d318558c1792	ed2ddb3b-03bb-41b4-a5e2-c451a503739a
2e99552b-221d-4eba-9154-e44908daf2d5	ed2ddb3b-03bb-41b4-a5e2-c451a503739a
b2f50bc2-5a0b-4cbb-8912-be17536c4754	ed2ddb3b-03bb-41b4-a5e2-c451a503739a
5ce25b24-d641-47dc-b814-8335f8ca55d0	ed2ddb3b-03bb-41b4-a5e2-c451a503739a
369d2299-b692-4499-b1cc-d276e5de9442	ed2ddb3b-03bb-41b4-a5e2-c451a503739a
e9390afb-6b60-4182-b15c-e7b9d4b84338	ed2ddb3b-03bb-41b4-a5e2-c451a503739a
c67a191a-022d-48d7-9798-52652da9e9cd	ed2ddb3b-03bb-41b4-a5e2-c451a503739a
cc165876-53a9-45c9-8107-a1fce1ab0c8e	ed2ddb3b-03bb-41b4-a5e2-c451a503739a
\.


--
-- Data for Name: activities; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.activities (id, type, message, "vendorId", "userId", "entityId", "createdAt") FROM stdin;
d4e5037d-52aa-4f64-9b9a-b788c23b3e3d	Created	Vendor "Audit Vendor Inc" was created.	\N	\N	\N	2026-08-12 09:50:27.221
e70f7fc3-f18f-4520-ac4a-4fe94800c49c	Created	Vendor "UI Vendor 1786528641390" was created.	\N	\N	\N	2026-08-12 09:57:21.486
\.


--
-- Data for Name: app_modules; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.app_modules (id, name, slug, "isEnabled", description, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: audit_logs; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.audit_logs (id, "userId", action, module, details, "ipAddress", "createdAt") FROM stdin;
ff94f4db-431a-4c0c-aef4-00f10f0b8dfe	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 09:18:54.646
2654c963-9b13-453d-aed1-6ea6a018ee70	\N	LOGIN_FAILED	auth	Failed login attempt for email: admin@example.com	127.0.0.1	2026-08-12 09:28:18.352
39ee9b82-6988-4569-9030-521b905e25ab	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 09:30:42.803
cdd4c760-538b-48be-bd7d-8921e73d3c87	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 09:33:01.036
f7e19fa4-0be4-4f8c-b11b-e8dd50e725ee	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 09:35:02.493
f35ed6c1-bc66-4847-8d99-c86984540921	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGOUT	auth	User logged out	127.0.0.1	2026-08-12 09:35:21.767
30eb649a-2bc2-4d15-96ac-cf7e28438f61	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 09:35:41.267
310ff6f6-618d-4939-b778-4864c790d213	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 09:50:26.175
76f92e72-79a7-40d3-a3b2-4139b0281dbb	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 09:53:37.022
94d102d3-9ee8-4f09-8bd2-ef93390f0df7	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 09:53:59.397
a538dc33-9307-4b15-9e03-0345f4b671ae	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE_PO	PURCHASE	Created PO PO-AUDIT-1786528439650	\N	2026-08-12 09:53:59.687
4db75b85-8b1b-423d-a0e2-61154f498d99	7815b46e-0349-4cf2-b724-08a5ed7410e7	DELETE_PO	PURCHASE	Deleted PO PO-AUDIT-1786528439650	\N	2026-08-12 09:53:59.705
f97d8a13-9c51-4d39-8556-f36d9ff0dab9	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 09:54:28.928
370cd74a-67e7-4f3c-8978-54ff9ad53926	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 09:56:59.834
1dfddaf8-8cd5-45e6-9add-01f3fc7a6ee5	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 09:57:20.484
21a7949e-1305-4ce1-9ab2-1b41780b5efa	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 10:07:27.446
0d355bb5-d46e-4fc4-be89-82d146350a4d	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 10:15:52.545
e0e3100a-ed65-45cf-9753-a17d8ded9378	\N	LOGIN_FAILED	auth	Failed login attempt for email: admin@veltroxcrm.com	127.0.0.1	2026-08-12 10:36:29.759
5915221c-809e-4210-87d2-5a05401bd692	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 10:37:17.459
6310926f-3d12-4965-bb84-bc95876a4c96	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 10:39:56.299
17c3908b-3915-4cc6-8f17-8585e850730f	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 10:42:56.603
af82d9db-968f-4385-b87d-3753831bdaeb	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGOUT	auth	User logged out	127.0.0.1	2026-08-12 10:59:25.855
10a7da0f-0039-46f7-bf42-618980a8de43	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 10:59:55.557
53413337-3f1d-4e16-a049-15c61b98f672	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGOUT	auth	User logged out	127.0.0.1	2026-08-12 11:03:11.012
5897ddc0-e193-4a20-b7b8-b36ae54c5d32	de138bf7-d40f-4b8b-841e-49089728aa46	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 11:03:26.162
071190c3-c750-42fb-bc3c-1e97c91cc9a4	de138bf7-d40f-4b8b-841e-49089728aa46	LOGOUT	auth	User logged out	127.0.0.1	2026-08-12 11:04:01.581
3bf7c7ce-09f1-4cdc-9013-6237442dadcb	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-12 11:04:14.255
5b7b9912-f660-4905-9a58-afa07114b0e3	c4ef4694-142e-4001-bd5b-c0f1b2ca2edf	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:33:54.639
a61caf3b-29ca-48fc-bbfb-4317f85b041e	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:34:18.241
b7ee3676-c977-48fe-9f27-537145651d43	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:35:24.812
ac4028f9-5e2c-4780-ba41-3834ccb984c0	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:35:54.952
7ee655f8-285a-4459-aba4-7883e396d327	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:38:22.047
b9289c98-23c0-4d90-94e8-88c8758ef82d	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	users	POST /api/users {"email":"uat_superadmin@orbit.com","password":"***","firstName":"UAT","lastName":"SuperAdmin","roleIds":["16dd264e-aec8-4aa2-89ee-97bde9eb76bb"]}	127.0.0.1	2026-08-13 10:38:22.338
17fd7da6-5226-42f7-bc6e-a6f59dd4f7d8	632e03da-05fc-402b-8dd5-365f144edcd7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:38:22.466
f597c0d7-a07f-4330-b2a4-54a65b3b0c88	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	users	POST /api/users {"email":"uat_admin@orbit.com","password":"***","firstName":"UAT","lastName":"Admin","roleIds":["df83012f-102d-4ffb-93d5-caeaeadfd14f"]}	127.0.0.1	2026-08-13 10:38:22.721
9f85e647-6616-4230-82d1-ff02ab91844b	6dc0ad47-12ef-49ce-97b1-1b61531c9d5e	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:38:22.924
967e2b7c-2426-4b1d-b753-653fb295c4a0	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	users	POST /api/users {"email":"uat_salesmanager@orbit.com","password":"***","firstName":"UAT","lastName":"SalesManager","roleIds":["8186ae5f-77b5-42bb-88dc-e56eb0061183"]}	127.0.0.1	2026-08-13 10:38:23.093
8b3c8c39-86d2-4875-b73f-b06ee1ba0a77	89a16210-5252-435e-baaf-6755fddc4306	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:38:23.211
9602f955-f9aa-4b5a-aab5-8b41e86e207b	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	users	POST /api/users {"email":"uat_repa@orbit.com","password":"***","firstName":"UAT","lastName":"RepA","roleIds":["8186ae5f-77b5-42bb-88dc-e56eb0061183"]}	127.0.0.1	2026-08-13 10:38:23.353
0c9e7ebf-f87a-4e39-bd92-9f7c3ab1b230	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:38:23.472
29499470-9048-4806-8906-5459fa56ea69	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	users	POST /api/users {"email":"uat_repb@orbit.com","password":"***","firstName":"UAT","lastName":"RepB","roleIds":["8186ae5f-77b5-42bb-88dc-e56eb0061183"]}	127.0.0.1	2026-08-13 10:38:23.632
f0d904c7-66a9-442e-aeb6-37f4e1580c74	7842336d-04af-451f-b1ac-2a23f7f99f7d	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:38:23.765
c91459c3-ab76-440a-9efe-fcd47d76e8ff	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	users	POST /api/users {"email":"uat_emp@orbit.com","password":"***","firstName":"UAT","lastName":"Employee","roleIds":["56be2b46-1f4d-496c-b541-aa526719ea94"]}	127.0.0.1	2026-08-13 10:38:23.924
4d9044ee-775b-4ba1-a547-23902c0ed8bc	bf49feca-e6eb-4783-90a0-9a9b68fefc50	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:38:24.038
c1d02ff2-344f-410d-87b5-02e837644f2a	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	CREATE	customers	POST /api/customers {"name":"Customer Alpha","email":"alpha@corp.com","phone":"1234567890","companyName":"Alpha Corp"}	127.0.0.1	2026-08-13 10:38:24.073
80208e9d-3054-4829-8c9d-b5ff6dbf107a	7842336d-04af-451f-b1ac-2a23f7f99f7d	CREATE	customers	POST /api/customers {"name":"Customer Beta","email":"beta@corp.com","phone":"0987654321","companyName":"Beta Corp"}	127.0.0.1	2026-08-13 10:38:24.102
88f1c879-8dd2-4214-a09d-2bb9ac77c636	7842336d-04af-451f-b1ac-2a23f7f99f7d	ACCESS_DENIED	customers	DELETE /api/customers/6f186328-b738-4f01-bf05-4c10c938d85b {} [needs customer.delete]	127.0.0.1	2026-08-13 10:38:24.22
cd557e1d-60d5-4b1e-a911-f16e317f4f9f	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	ACCESS_DENIED	todos	POST /api/todos {"title":"Call Alpha Corp CEO","priority":"High","dueDate":"2026-08-13T10:38:24.344Z"} [needs todo.create]	127.0.0.1	2026-08-13 10:38:24.368
047c12a3-54f9-413a-ac1c-50d7fc90dc2e	6dc0ad47-12ef-49ce-97b1-1b61531c9d5e	ACCESS_DENIED	roles	PUT /api/roles/16dd264e-aec8-4aa2-89ee-97bde9eb76bb {"description":"Tampered Super Admin"} [needs role.manage]	127.0.0.1	2026-08-13 10:38:24.423
d70796d4-dfa2-4c46-98c9-c3129caba3cc	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:38:52.489
db0ffac7-0427-4260-837f-36429087bb6f	632e03da-05fc-402b-8dd5-365f144edcd7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:38:52.8
b7e79102-66f6-4429-b0c0-2e110c217be4	6dc0ad47-12ef-49ce-97b1-1b61531c9d5e	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:38:53.149
32b1a50d-de43-47cc-b391-5325cd731986	89a16210-5252-435e-baaf-6755fddc4306	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:38:53.441
a04c0de2-13bf-42b7-9e9e-0aa555a7c603	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:38:53.687
d8a11fcb-7a7c-4cf2-a0b9-c2bac65d2742	7842336d-04af-451f-b1ac-2a23f7f99f7d	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:38:53.941
62c72424-1994-4b32-8dcd-55c023aacbc9	bf49feca-e6eb-4783-90a0-9a9b68fefc50	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:38:54.181
dfc2d3c9-2616-4d90-be2d-dac5c47b6339	632e03da-05fc-402b-8dd5-365f144edcd7	CREATE	customers	POST /api/customers {"name":"Acme Global","companyName":"Acme Corp","email":"contact@acme.com","phone":"555-0199","type":"Company","source":"Website"}	127.0.0.1	2026-08-13 10:38:54.209
b01b9617-ccbf-416f-9447-c9d1964a2965	632e03da-05fc-402b-8dd5-365f144edcd7	UPDATE	customers	PUT /api/customers/af13bba9-4283-41cf-a468-38dd60e35788 {"name":"Acme Global Inc"}	127.0.0.1	2026-08-13 10:38:54.238
3e2bf7e7-3153-4c6e-9ae3-a0b525476e7e	632e03da-05fc-402b-8dd5-365f144edcd7	UPDATE	customers	PUT /api/customers/af13bba9-4283-41cf-a468-38dd60e35788 {"assignedUserId":"ed2ddb3b-03bb-41b4-a5e2-c451a503739a"}	127.0.0.1	2026-08-13 10:38:54.267
48088dc3-a0bb-4efd-94b9-1f588d95d777	632e03da-05fc-402b-8dd5-365f144edcd7	CREATE	leads	POST /api/leads {"title":"Enterprise Tech Contract","companyName":"TechCorp","contactPerson":"Sarah Jenkins","email":"sarah@techcorp.com","value":120000,"pipelineStage":"New"}	127.0.0.1	2026-08-13 10:38:54.326
8ec43d62-3849-4b0d-b3c4-386cc28758a5	632e03da-05fc-402b-8dd5-365f144edcd7	UPDATE	leads	PUT /api/leads/7c6c10c0-6042-4eb1-9b7d-037af47afd13 {"assignedUserId":"ed2ddb3b-03bb-41b4-a5e2-c451a503739a"}	127.0.0.1	2026-08-13 10:38:54.354
eb0593df-9a3a-4e0f-a12f-ac831e6365f1	632e03da-05fc-402b-8dd5-365f144edcd7	UPDATE	leads	PATCH /api/leads/7c6c10c0-6042-4eb1-9b7d-037af47afd13/stage {"pipelineStage":"Proposal"}	127.0.0.1	2026-08-13 10:38:54.386
77758191-85dd-4b56-baf4-fc19590e3afe	632e03da-05fc-402b-8dd5-365f144edcd7	DELETE	leads	DELETE /api/leads/7c6c10c0-6042-4eb1-9b7d-037af47afd13 {}	127.0.0.1	2026-08-13 10:38:54.424
431ef654-ba71-4614-852e-1738d6c39eef	632e03da-05fc-402b-8dd5-365f144edcd7	CREATE	todos	POST /api/todos {"title":"Quarterly Review Meeting","priority":"High","dueDate":"2026-08-13T10:38:54.417Z","assigneeIds":["ed2ddb3b-03bb-41b4-a5e2-c451a503739a"]}	127.0.0.1	2026-08-13 10:38:54.466
0e38fffd-776b-46fe-b3f7-25f43caad887	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	ACCESS_DENIED	todos	PUT /api/todos/17d554e0-4337-48e0-9365-b73e74b47bf9 {"status":"Completed"} [needs todo.update,todo.manage]	127.0.0.1	2026-08-13 10:38:54.494
6ce14d11-d980-400d-bf24-5497f4a883ea	632e03da-05fc-402b-8dd5-365f144edcd7	CREATE	users	POST /api/users {"email":"temp_user@orbit.com","password":"***","firstName":"Temp","lastName":"Tester","roleIds":["56be2b46-1f4d-496c-b541-aa526719ea94"]}	127.0.0.1	2026-08-13 10:38:54.624
d3f051f7-2652-4e4c-ad90-a9590419f7ad	632e03da-05fc-402b-8dd5-365f144edcd7	UPDATE	users	PUT /api/users/6babeee5-a7ae-4ad0-a379-f5dd766c84e8 {"firstName":"TempUpdated"}	127.0.0.1	2026-08-13 10:38:54.651
c46e497a-66de-410c-9f80-ad4e4304fe4b	632e03da-05fc-402b-8dd5-365f144edcd7	UPDATE	users	PUT /api/users/6babeee5-a7ae-4ad0-a379-f5dd766c84e8 {"loginAccess":false}	127.0.0.1	2026-08-13 10:38:54.693
3fc588df-daea-4c6d-a8ea-bd3a74f9f62f	632e03da-05fc-402b-8dd5-365f144edcd7	CREATE	roles	POST /api/roles {"name":"Custom Test Role","description":"A custom role for UAT","permissionIds":[]}	127.0.0.1	2026-08-13 10:38:54.727
f5dea88e-49c2-4d38-a852-0ed9e2d0b36e	632e03da-05fc-402b-8dd5-365f144edcd7	DELETE	roles	DELETE /api/roles/ebf3bc4b-e821-45f9-b14e-d078c29ba87f {}	127.0.0.1	2026-08-13 10:38:54.8
b83bc016-d6d3-41d0-a7f5-9f81740b413a	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	CREATE	customers	POST /api/customers {"name":"Tenant A Corp","email":"a@tenant.com"}	127.0.0.1	2026-08-13 10:38:54.822
c07de34a-f966-4c4a-a430-ee0c923e15e0	7842336d-04af-451f-b1ac-2a23f7f99f7d	CREATE	customers	POST /api/customers {"name":"Tenant B Corp","email":"b@tenant.com"}	127.0.0.1	2026-08-13 10:38:54.844
d4ca2bb3-85fd-4794-b6bd-9a2ae2a4e873	6dc0ad47-12ef-49ce-97b1-1b61531c9d5e	ACCESS_DENIED	roles	PUT /api/roles/16dd264e-aec8-4aa2-89ee-97bde9eb76bb {"description":"Hacked"} [needs role.manage]	127.0.0.1	2026-08-13 10:38:54.959
94ab3d40-aa8f-4212-9814-28081e1cda3e	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:50:04.652
42586817-cfd3-467c-80d8-706bfb9dbdce	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:50:04.817
419e8e88-21dc-4e1c-95bc-8c8b6ae0a2b6	7842336d-04af-451f-b1ac-2a23f7f99f7d	PASSWORD_RESET_REQUESTED	auth	Requested password reset for uat_repb@orbit.com	127.0.0.1	2026-08-13 10:50:04.918
8e7a26b1-115b-4b56-a2ad-7ade7a67d26d	bf49feca-e6eb-4783-90a0-9a9b68fefc50	PASSWORD_RESET_REQUESTED	auth	Requested password reset for uat_emp@orbit.com	127.0.0.1	2026-08-13 10:50:04.938
87c20df9-38c4-4bfa-b65c-d6477fbf899d	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	todos	POST /api/todos {"title":"Client Onboarding Follow-up","priority":"High","assigneeIds":["ed2ddb3b-03bb-41b4-a5e2-c451a503739a"]}	127.0.0.1	2026-08-13 10:50:05.018
fd5689de-b2d9-4197-897e-cd067e1dfe37	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"description":"Updated Sales role description via UAT"}	127.0.0.1	2026-08-13 10:50:05.141
e60ac403-e492-493b-99de-ca6bfdfcca02	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"name":"sales","description":"Sales Executive role"}	127.0.0.1	2026-08-13 10:50:05.173
f66ca61c-68a2-452e-996f-5303affc0f95	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:50:37.131
c9caf36a-bc6d-4281-9c98-39d030ad8949	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:50:37.273
d0577786-c594-458a-9d9c-121cdeb240af	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	todos	POST /api/todos {"title":"Client Onboarding Follow-up","priority":"High","assigneeIds":["ed2ddb3b-03bb-41b4-a5e2-c451a503739a"]}	127.0.0.1	2026-08-13 10:50:37.342
27d1c205-8cff-48a1-9eb1-ee2a3edbb741	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"description":"Updated Sales role description via UAT"}	127.0.0.1	2026-08-13 10:50:37.448
9c30b749-3626-4e0a-adf8-081e9e7a08ef	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"name":"sales","description":"Sales Executive role"}	127.0.0.1	2026-08-13 10:50:37.479
ee405a34-cef0-4a52-ac66-d24f2738f722	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:51:00.112
75935c8b-a767-4400-bcde-db309b880dbf	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:51:00.303
a1003736-b2e5-42c1-a57d-4e8ff688c759	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	todos	POST /api/todos {"title":"Client Onboarding Follow-up","priority":"High","assigneeIds":["ed2ddb3b-03bb-41b4-a5e2-c451a503739a"]}	127.0.0.1	2026-08-13 10:51:00.421
d1875ec0-ad50-4d4b-aeb2-430cc3b8ab14	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	UPDATE	todos	PUT /api/todos/3a795e51-5559-40f7-83be-6721152438b6 {"status":"Completed"}	127.0.0.1	2026-08-13 10:51:00.447
bf9c078b-279d-4c59-aaf7-ecab3d1a3817	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"description":"Updated Sales role description via UAT"}	127.0.0.1	2026-08-13 10:51:00.564
a3a4d514-cb22-4512-93a9-96e7e0b3e38f	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"name":"sales","description":"Sales Executive role"}	127.0.0.1	2026-08-13 10:51:00.602
8ec23c9e-2503-4f02-9e2c-1be01f1d4e1a	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:51:16.447
d3c9e994-fa3c-42d7-bbd5-b4032e4b1237	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:51:16.616
d735bdfa-8447-4635-ab69-831cb3447e0a	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	users	POST /api/users {"email":"reset_test_1786618276605@orbit.com","password":"***","firstName":"Reset","lastName":"Tester"}	127.0.0.1	2026-08-13 10:51:16.767
9185efcf-3326-4cbe-8db5-e6901c723a59	408357f8-3a32-45a9-ba52-006644cd21c4	PASSWORD_RESET_REQUESTED	auth	Requested password reset for reset_test_1786618276605@orbit.com	127.0.0.1	2026-08-13 10:51:16.85
1d00942b-e9e2-47ac-9052-637bf934faa5	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	todos	POST /api/todos {"title":"Client Onboarding Follow-up","priority":"High","assigneeIds":["ed2ddb3b-03bb-41b4-a5e2-c451a503739a"]}	127.0.0.1	2026-08-13 10:51:16.908
5cca0c8d-726e-423b-b0c4-243842751086	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	UPDATE	todos	PUT /api/todos/c55a8029-fd51-4212-a538-3c5fe8d5941a {"status":"Completed"}	127.0.0.1	2026-08-13 10:51:16.928
2ec13b31-91e8-4fca-9c44-6f049b4c9662	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"description":"Updated Sales role description via UAT"}	127.0.0.1	2026-08-13 10:51:17.013
4d1a95a5-9ba6-451b-9153-f274eb8a032a	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"name":"sales","description":"Sales Executive role"}	127.0.0.1	2026-08-13 10:51:17.058
2099abc4-8f2e-4007-a24e-0db89e54762f	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:51:28.867
d2a047b0-8516-4526-aa22-1bf73a6a407c	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:51:29.013
e175ce74-1755-4f2d-a76c-7b6446a5205d	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	users	POST /api/users {"email":"reset_test_1786618289007@orbit.com","password":"***","firstName":"Reset","lastName":"Tester"}	127.0.0.1	2026-08-13 10:51:29.168
e11b932f-b07f-412b-b79d-0d3ea078ab25	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	todos	POST /api/todos {"title":"Client Onboarding Follow-up","priority":"High","assigneeIds":["ed2ddb3b-03bb-41b4-a5e2-c451a503739a"]}	127.0.0.1	2026-08-13 10:51:29.224
35b58a48-dfa6-4a81-a4e3-1830c469d876	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	UPDATE	todos	PUT /api/todos/3480e2b2-7379-4977-afaf-948c06c3d62d {"status":"Completed"}	127.0.0.1	2026-08-13 10:51:29.241
c4bb3239-f17b-4664-a5fa-230830113aea	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"description":"Updated Sales role description via UAT"}	127.0.0.1	2026-08-13 10:51:29.331
e6e64c94-80a8-4bf5-909d-3111f8aaa072	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"name":"sales","description":"Sales Executive role"}	127.0.0.1	2026-08-13 10:51:29.364
8121c110-cf14-4d61-9bc9-48d3b00f9d68	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:51:47.007
f7641adb-863a-4f99-ae06-78836ac27eff	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:51:47.147
150c27b0-ed6a-4ac1-92b7-a580966b6ed1	89a16210-5252-435e-baaf-6755fddc4306	PASSWORD_RESET_REQUESTED	auth	Requested password reset for uat_salesmanager@orbit.com	127.0.0.1	2026-08-13 10:51:47.167
47dff54a-f159-4315-b1a1-82690210d163	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	todos	POST /api/todos {"title":"Client Onboarding Follow-up","priority":"High","assigneeIds":["ed2ddb3b-03bb-41b4-a5e2-c451a503739a"]}	127.0.0.1	2026-08-13 10:51:47.221
bc527df9-3b6e-4c53-bc80-5bb7b291821f	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	UPDATE	todos	PUT /api/todos/117e6f56-74f4-4b16-908c-9860f5113a75 {"status":"Completed"}	127.0.0.1	2026-08-13 10:51:47.239
9efbae5e-be4b-4aaa-b587-3f6f179f49e9	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"description":"Updated Sales role description via UAT"}	127.0.0.1	2026-08-13 10:51:47.317
a3e32e7e-dcd7-4d7f-b165-34963ee0e83d	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"name":"sales","description":"Sales Executive role"}	127.0.0.1	2026-08-13 10:51:47.349
15d5c818-d3f8-4a99-981e-5a67d521fd0c	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:52:02.746
f49010f4-2832-402e-9eba-44d15a72ce10	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:52:02.909
94f2c60c-ed93-41e2-ad0f-34d0cf1ec47f	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	todos	POST /api/todos {"title":"Client Onboarding Follow-up","priority":"High","assigneeIds":["ed2ddb3b-03bb-41b4-a5e2-c451a503739a"]}	127.0.0.1	2026-08-13 10:52:02.971
c2231cff-a8da-4e07-b33d-b4e5514d4bb5	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	UPDATE	todos	PUT /api/todos/d144ad60-873f-4880-be08-d318558c1792 {"status":"Completed"}	127.0.0.1	2026-08-13 10:52:02.989
bd910c6f-50f8-4780-9bad-77ae38aa465c	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"description":"Updated Sales role description via UAT"}	127.0.0.1	2026-08-13 10:52:03.064
8615b4dc-22ba-4e3f-a9a2-424ab99edbe6	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"name":"sales","description":"Sales Executive role"}	127.0.0.1	2026-08-13 10:52:03.093
2a921dba-f72a-4972-b6b0-af3fe0ed8d35	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:52:16.21
a5125439-d851-41d0-9ff0-2ccc986abfa5	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:52:16.362
a2855707-8d08-4f10-8f57-d5b7f3046290	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	users	POST /api/users {"email":"reset_user_1786618336367@orbit.com","password":"***","firstName":"ResetTest","lastName":"User"}	127.0.0.1	2026-08-13 10:52:16.507
7c225cf3-4c1b-424b-85e7-9463f32deb6f	dfad55ff-04d8-44c9-8af8-f09f2c09435c	PASSWORD_RESET_REQUESTED	auth	Requested password reset for reset_user_1786618336367@orbit.com	127.0.0.1	2026-08-13 10:52:16.523
9f5f904b-d18d-4876-bd6d-64bebb954bad	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	todos	POST /api/todos {"title":"Client Onboarding Follow-up","priority":"High","assigneeIds":["ed2ddb3b-03bb-41b4-a5e2-c451a503739a"]}	127.0.0.1	2026-08-13 10:52:16.569
cb75ed76-e370-49be-9983-da3f975a7399	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	UPDATE	todos	PUT /api/todos/2e99552b-221d-4eba-9154-e44908daf2d5 {"status":"Completed"}	127.0.0.1	2026-08-13 10:52:16.593
1a04e6ad-b37f-4ade-9635-6549a63815c3	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"description":"Updated Sales role description via UAT"}	127.0.0.1	2026-08-13 10:52:16.688
81e8edd4-a37a-4ccd-8ca5-946f7c87b686	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"name":"sales","description":"Sales Executive role"}	127.0.0.1	2026-08-13 10:52:16.719
0c21ca52-afec-46a3-9b16-4a73afebf5be	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:52:35.305
dca975f5-6847-4bd1-9c34-84fc42bad829	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:52:35.441
67f58c37-080e-4a88-acb5-2c8a68c21ad3	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	users	POST /api/users {"email":"reset_user_1786618355443@orbit.com","password":"***","firstName":"ResetTest","lastName":"User","roleIds":["56be2b46-1f4d-496c-b541-aa526719ea94"]}	127.0.0.1	2026-08-13 10:52:35.622
2c0c957a-0bf8-47d3-b94f-8f912f6bc194	1205d820-f322-4cd2-8f03-4743835c858a	PASSWORD_RESET_REQUESTED	auth	Requested password reset for reset_user_1786618355443@orbit.com	127.0.0.1	2026-08-13 10:52:35.642
feed1255-448a-449b-8fe4-92f004cfce3b	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	todos	POST /api/todos {"title":"Client Onboarding Follow-up","priority":"High","assigneeIds":["ed2ddb3b-03bb-41b4-a5e2-c451a503739a"]}	127.0.0.1	2026-08-13 10:52:35.685
d08109cc-c5f3-4231-b92a-dce625578790	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	UPDATE	todos	PUT /api/todos/b2f50bc2-5a0b-4cbb-8912-be17536c4754 {"status":"Completed"}	127.0.0.1	2026-08-13 10:52:35.702
43045159-828e-4476-9259-d48ce13357a5	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"description":"Updated Sales role description via UAT"}	127.0.0.1	2026-08-13 10:52:35.783
8ee0ba3b-5ceb-4b42-8784-38e10ae57d3d	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"name":"sales","description":"Sales Executive role"}	127.0.0.1	2026-08-13 10:52:35.809
a22170b4-6074-49a8-8dcc-d9f2ea15c250	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:52:59.693
2c823065-eb3a-4b07-906c-53e008b031ec	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:52:59.903
4a429992-96b4-445f-951a-95c1b8951193	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	users	POST /api/users {"email":"reset_user_1786618379908@orbit.com","password":"***","firstName":"ResetTest","lastName":"User","roleIds":["56be2b46-1f4d-496c-b541-aa526719ea94"]}	127.0.0.1	2026-08-13 10:53:00.169
9043c906-7a85-4430-a330-48fd1fff164c	ae4d8684-41b3-4cc4-9260-e80f69e50877	PASSWORD_RESET_REQUESTED	auth	Requested password reset for reset_user_1786618379908@orbit.com	127.0.0.1	2026-08-13 10:53:00.186
e77174ea-c167-42b3-9a05-b2224c3a1d94	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	todos	POST /api/todos {"title":"Client Onboarding Follow-up","priority":"High","assigneeIds":["ed2ddb3b-03bb-41b4-a5e2-c451a503739a"]}	127.0.0.1	2026-08-13 10:53:00.239
494f3900-5411-4189-bd23-61970703bb41	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	UPDATE	todos	PUT /api/todos/5ce25b24-d641-47dc-b814-8335f8ca55d0 {"status":"Completed"}	127.0.0.1	2026-08-13 10:53:00.253
f0f96f93-000c-4e7d-ae68-086c4617669b	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"description":"Updated Sales role description via UAT"}	127.0.0.1	2026-08-13 10:53:00.33
54982202-542b-443a-b833-4e06caabbdcc	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"name":"sales","description":"Sales Executive role"}	127.0.0.1	2026-08-13 10:53:00.362
e6f1f24a-4c82-4513-90ca-bca9d134efb8	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:53:09.621
43e9486a-3fd4-407e-a985-0a76ae5d3d1f	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:53:09.816
a8d30727-9626-4c57-b3af-e98e2b134ec0	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	users	POST /api/users {"email":"reset_user_1786618389811@orbit.com","password":"***","firstName":"ResetTest","lastName":"User","roleIds":["56be2b46-1f4d-496c-b541-aa526719ea94"]}	127.0.0.1	2026-08-13 10:53:09.989
8ceb5c47-f843-483f-8d5d-a10528beec45	6b4e4ea2-22a7-4e96-bd7f-0a7cf9e9ef4c	PASSWORD_RESET_REQUESTED	auth	Requested password reset for reset_user_1786618389811@orbit.com	127.0.0.1	2026-08-13 10:53:10.004
8fccb0b2-4f72-4827-be9d-cb9e49c4d0d2	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	todos	POST /api/todos {"title":"Client Onboarding Follow-up","priority":"High","assigneeIds":["ed2ddb3b-03bb-41b4-a5e2-c451a503739a"]}	127.0.0.1	2026-08-13 10:53:10.047
93616a4a-11ab-415f-8e25-6b692856654b	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	UPDATE	todos	PUT /api/todos/369d2299-b692-4499-b1cc-d276e5de9442 {"status":"Completed"}	127.0.0.1	2026-08-13 10:53:10.06
01d979e1-3f4b-464b-b8dd-a915db53b3ac	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"description":"Updated Sales role description via UAT"}	127.0.0.1	2026-08-13 10:53:10.119
4dfb3f96-23b7-454a-b73c-50ac481b64dd	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"name":"sales","description":"Sales Executive role"}	127.0.0.1	2026-08-13 10:53:10.155
e4e06240-fa20-451e-9737-50aff637dc46	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:53:18.823
da6269f5-9499-4191-ac71-efdac41f08d5	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:53:18.966
4f7b2fc4-81f0-46c9-9c11-60be0abd6d02	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	users	POST /api/users {"email":"reset_user_1786618398966@orbit.com","password":"***","firstName":"ResetTest","lastName":"User","roleIds":["56be2b46-1f4d-496c-b541-aa526719ea94"]}	127.0.0.1	2026-08-13 10:53:19.135
77099310-9b52-468d-933a-a996d021a49f	e94ae012-c816-4720-91f8-9efe0293d885	PASSWORD_RESET_REQUESTED	auth	Requested password reset for reset_user_1786618398966@orbit.com	127.0.0.1	2026-08-13 10:53:19.16
b92fea59-e670-453f-b2f0-6a08a5ce32a9	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	todos	POST /api/todos {"title":"Client Onboarding Follow-up","priority":"High","assigneeIds":["ed2ddb3b-03bb-41b4-a5e2-c451a503739a"]}	127.0.0.1	2026-08-13 10:53:19.213
52a8eca7-c3de-48ec-b953-f41b56906656	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	UPDATE	todos	PUT /api/todos/e9390afb-6b60-4182-b15c-e7b9d4b84338 {"status":"Completed"}	127.0.0.1	2026-08-13 10:53:19.235
da58add8-659a-4a34-b67d-261bbfaaa17e	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"description":"Updated Sales role description via UAT"}	127.0.0.1	2026-08-13 10:53:19.342
7ad97830-f19d-4e62-8455-d467159085ad	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"name":"sales","description":"Sales Executive role"}	127.0.0.1	2026-08-13 10:53:19.377
51bc7c6a-ff40-4d1e-925f-6e66b60d91a1	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:53:44.192
be5b5809-1d35-43c2-81d9-0b30c5ad9df8	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:53:44.353
7a0defb2-959a-4f5e-a580-39e3fcfb3e0d	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	users	POST /api/users {"email":"reset_user_1786618424356@orbit.com","password":"***","firstName":"ResetTest","lastName":"User","roleIds":["56be2b46-1f4d-496c-b541-aa526719ea94"]}	127.0.0.1	2026-08-13 10:53:44.552
a0ed8eed-c638-47b6-ab24-1a2d17a1907d	2feba58b-2d4a-47a1-8577-aecccbee7e92	PASSWORD_RESET_REQUESTED	auth	Requested password reset for reset_user_1786618424356@orbit.com	127.0.0.1	2026-08-13 10:53:44.631
98ef7c15-6515-405c-bff4-5461d7346362	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:53:54.314
d7ae1539-bab8-418c-95d4-1cab4fc81fe9	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:53:54.454
64d55210-beb3-48ef-ba74-a4c04c1b212c	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	users	POST /api/users {"email":"reset_user_1786618434457@orbit.com","password":"***","firstName":"ResetTest","lastName":"User","roleIds":["56be2b46-1f4d-496c-b541-aa526719ea94"]}	127.0.0.1	2026-08-13 10:53:54.62
fd12c90b-b8ed-484e-ae78-992decde06a6	1d9b4b07-6410-439d-a04e-0cd144b5aa52	PASSWORD_RESET_REQUESTED	auth	Requested password reset for reset_user_1786618434457@orbit.com	127.0.0.1	2026-08-13 10:53:54.634
96cb617f-a283-4a83-a6c6-99988b2f36e8	1d9b4b07-6410-439d-a04e-0cd144b5aa52	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:53:54.765
3bfccdc4-2a26-461c-91a2-a833b325c7b7	1d9b4b07-6410-439d-a04e-0cd144b5aa52	LOGIN_FAILED	auth	Invalid password	127.0.0.1	2026-08-13 10:53:54.928
1c07d2db-bc9a-495c-8dcf-1b20c743e623	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	todos	POST /api/todos {"title":"Client Onboarding Follow-up","priority":"High","assigneeIds":["ed2ddb3b-03bb-41b4-a5e2-c451a503739a"]}	127.0.0.1	2026-08-13 10:53:55.006
5097130f-1a1b-495a-868f-a2d230d9c279	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	UPDATE	todos	PUT /api/todos/c67a191a-022d-48d7-9798-52652da9e9cd {"status":"Completed"}	127.0.0.1	2026-08-13 10:53:55.034
1f4e46a5-7fef-4e95-906d-4e98b72f7e96	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"description":"Updated Sales role description via UAT"}	127.0.0.1	2026-08-13 10:53:55.119
8250651c-6527-4c28-a298-0fd28bb12c6d	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"name":"sales","description":"Sales Executive role"}	127.0.0.1	2026-08-13 10:53:55.149
52ca8030-759a-4953-8db4-de1ebd009ed3	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:54:33.167
047f69a0-d2eb-4bc7-907d-dd1c546137d0	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:54:33.315
988ea95e-c0e4-41c8-84a3-93a35a8ac59f	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	users	POST /api/users {"email":"reset_user_1786618473316@orbit.com","password":"***","firstName":"ResetTest","lastName":"User","roleIds":["56be2b46-1f4d-496c-b541-aa526719ea94"]}	127.0.0.1	2026-08-13 10:54:33.489
6aaf468c-29ae-4617-903c-c14585410008	d3191b20-98c0-4697-8602-d4a242e5e509	PASSWORD_RESET_REQUESTED	auth	Requested password reset for reset_user_1786618473316@orbit.com	127.0.0.1	2026-08-13 10:54:33.505
1b56a4ec-dd86-4fb2-ab9d-22664dbba719	d3191b20-98c0-4697-8602-d4a242e5e509	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:54:33.64
c17de5df-90b0-4fd7-b53a-a15d695a586c	7815b46e-0349-4cf2-b724-08a5ed7410e7	PASSWORD_RESET_APPROVED	auth	Approved password reset request for user reset_user_1786618473316@orbit.com	127.0.0.1	2026-08-13 10:54:33.797
4394cf0a-e292-4340-914e-7f105b7d04af	d3191b20-98c0-4697-8602-d4a242e5e509	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-13 10:54:33.929
346371b9-5fe1-4ca4-b8c1-0d90cc262a3c	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	todos	POST /api/todos {"title":"Client Onboarding Follow-up","priority":"High","assigneeIds":["ed2ddb3b-03bb-41b4-a5e2-c451a503739a"]}	127.0.0.1	2026-08-13 10:54:33.974
ea585e13-403f-4a65-9119-84b79006b840	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	UPDATE	todos	PUT /api/todos/cc165876-53a9-45c9-8107-a1fce1ab0c8e {"status":"Completed"}	127.0.0.1	2026-08-13 10:54:33.995
fa6639df-cd83-4723-8ceb-450df074cad0	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"description":"Updated Sales role description via UAT"}	127.0.0.1	2026-08-13 10:54:34.071
c80f2d21-a2a7-4c0d-965f-a32712bd8295	7815b46e-0349-4cf2-b724-08a5ed7410e7	UPDATE	roles	PUT /api/roles/8186ae5f-77b5-42bb-88dc-e56eb0061183 {"name":"sales","description":"Sales Executive role"}	127.0.0.1	2026-08-13 10:54:34.103
0168f056-a86e-41ef-84ba-d316113dd60b	c4ef4694-142e-4001-bd5b-c0f1b2ca2edf	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-14 08:48:09.835
40b15068-fa6e-4e33-a80e-7cf3e6e37ce4	c4ef4694-142e-4001-bd5b-c0f1b2ca2edf	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-14 08:51:13.41
f3263824-7750-454d-b738-331d00e6e1c3	c4ef4694-142e-4001-bd5b-c0f1b2ca2edf	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-14 08:52:26.637
45dc70d6-1cc8-435f-9cdd-200da5bf5051	c4ef4694-142e-4001-bd5b-c0f1b2ca2edf	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-14 08:54:43.014
5f513aee-6cb8-450e-a69b-d797bf1381ac	c4ef4694-142e-4001-bd5b-c0f1b2ca2edf	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-14 08:56:04.065
e46badc4-c926-4133-b86e-2029463e5f31	c4ef4694-142e-4001-bd5b-c0f1b2ca2edf	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-14 08:57:20.446
c118ffb0-4c3f-4c1b-af82-0b60f6d2b3e3	c4ef4694-142e-4001-bd5b-c0f1b2ca2edf	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-14 09:00:49.136
64462df9-099e-4c1e-952c-cb5aa9bdf311	\N	LOGIN_FAILED	auth	Failed login attempt for email: admin@veltroxcrm.com	127.0.0.1	2026-08-14 09:06:50.485
e17e7347-6a50-493c-b3f7-9babded6fc1b	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-14 09:08:00.783
c7e79565-c02e-4abb-a318-98d340111557	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGOUT	auth	User logged out	127.0.0.1	2026-08-14 09:13:44.43
f4f032d1-e9ab-4603-9c24-88c3fe376a06	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGOUT	auth	User logged out	127.0.0.1	2026-08-14 09:13:44.762
ca3e2eec-623b-4078-bbe3-d01403042400	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-14 09:17:26.242
7f46c1e0-0888-46be-af19-6f98324a8526	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-14 09:20:23.192
f19bfe1a-129f-4171-bbf0-5e936ce53ff7	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGOUT	auth	User logged out	127.0.0.1	2026-08-14 09:20:23.393
f3abf738-dbdf-4fbb-9d89-615fba691bbb	7815b46e-0349-4cf2-b724-08a5ed7410e7	PASSWORD_RESET_REQUESTED	auth	Requested password reset for admin@example.com	127.0.0.1	2026-08-14 09:21:35.222
c4f913fb-4811-42c2-b292-763cc86c600c	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-14 09:21:35.369
635ca33c-4d2a-49b8-b924-af5756b63aeb	c4ef4694-142e-4001-bd5b-c0f1b2ca2edf	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-14 09:28:53.303
a2da855c-bd13-4d8c-953c-59add6878e40	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGOUT	auth	User logged out	127.0.0.1	2026-08-14 09:29:40.689
a88229c8-e18f-4a32-b472-da13838835ff	7815b46e-0349-4cf2-b724-08a5ed7410e7	LOGIN_SUCCESS	auth	User logged in successfully	127.0.0.1	2026-08-14 09:30:22.938
81d624a6-5c13-4baa-a857-2513a8f584cf	7815b46e-0349-4cf2-b724-08a5ed7410e7	CREATE	contacts	POST /api/contacts {"id":"","firstName":"demo","lastName":"demok","email":"","phone":"+91 9661389261","altPhone":"","jobTitle":"","department":"","customerId":null,"status":"Lead","isPrimary":false,"type":"Agent","assignedUserId":null,"preferredCommunication":"Email","tags":[],"followUpDate":"2026-08-29T00:00:00.000Z","address":"","notes":""}	127.0.0.1	2026-08-14 09:39:31.613
2a128978-3111-4262-b0a2-0a0019f5c1e5	7815b46e-0349-4cf2-b724-08a5ed7410e7	DELETE	contacts	DELETE /api/contacts/e504ac95-d532-443d-a95a-df1d8ebdd6ad {}	127.0.0.1	2026-08-14 09:39:39.83
\.


--
-- Data for Name: categories; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.categories (id, name, type, description, "isActive", "createdAt", "updatedAt") FROM stdin;
a753be9a-6edd-4f73-93a0-7194a666cb6e	Audit Expense Category	expense	\N	t	2026-08-12 09:53:37.115	2026-08-12 09:53:37.115
\.


--
-- Data for Name: contacts; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.contacts (id, "firstName", "lastName", email, phone, "altPhone", "jobTitle", department, "customerId", status, "isPrimary", type, "assignedUserId", "preferredCommunication", tags, "followUpDate", address, notes, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: currencies; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.currencies (id, code, name, symbol, rate, "isDefault", "isActive", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: customers; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.customers (id, name, email, phone, type, status, source, "assignedUserId", "companyName", "nextFollowUp", notes, address, "createdAt", "updatedAt") FROM stdin;
4e18f00f-3333-4fe1-98a0-be1ee230f05f	Global Trade Corp	contact@globaltrade.com	\N	Company	Active	\N	\N	\N	\N	\N	\N	2026-08-12 09:16:55.9	2026-08-12 09:16:55.9
35372a46-2c66-4d44-9338-6a796e55350a	TechFlow Solutions	hello@techflow.io	\N	Company	Active	\N	\N	\N	\N	\N	\N	2026-08-12 09:16:55.905	2026-08-12 09:16:55.905
baf383f2-5799-4f37-befc-e594aec33820	Nexa Logistics	ops@nexalog.com	\N	Company	Active	\N	\N	\N	\N	\N	\N	2026-08-12 09:16:55.907	2026-08-12 09:16:55.907
6f186328-b738-4f01-bf05-4c10c938d85b	Customer Alpha	alpha@corp.com	1234567890	Company	Active	\N	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	Alpha Corp	\N	\N	\N	2026-08-13 10:38:24.064	2026-08-13 10:38:24.064
e292a4b7-69a2-4085-b8aa-4e28f7a63e4d	Customer Beta	beta@corp.com	0987654321	Company	Active	\N	7842336d-04af-451f-b1ac-2a23f7f99f7d	Beta Corp	\N	\N	\N	2026-08-13 10:38:24.094	2026-08-13 10:38:24.094
af13bba9-4283-41cf-a468-38dd60e35788	Acme Global Inc	contact@acme.com	555-0199	Company	Active	Website	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	Acme Corp	\N	\N	\N	2026-08-13 10:38:54.204	2026-08-13 10:38:54.259
99ee2ed5-2015-43c8-8a1b-a2c9ccc9fefa	Tenant A Corp	a@tenant.com	\N	Company	Active	\N	ed2ddb3b-03bb-41b4-a5e2-c451a503739a	\N	\N	\N	\N	2026-08-13 10:38:54.816	2026-08-13 10:38:54.816
c9b7fe5a-6406-42a0-8759-03e3a32669fb	Tenant B Corp	b@tenant.com	\N	Company	Active	\N	7842336d-04af-451f-b1ac-2a23f7f99f7d	\N	\N	\N	\N	2026-08-13 10:38:54.838	2026-08-13 10:38:54.838
\.


--
-- Data for Name: departments; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.departments (id, name, description, "isActive", "createdAt", "updatedAt") FROM stdin;
e6a1f5cd-0834-4e3c-857a-c8cceede0259	Management	Upper management	t	2026-08-13 10:26:55.604	2026-08-13 10:26:55.604
6d26085e-7d85-45f2-9a49-cd6033c1866c	Sales	Sales and marketing	t	2026-08-13 10:26:55.613	2026-08-13 10:26:55.613
c313f52b-69c1-407d-afff-66d73790873e	Finance	Accounts and taxation	t	2026-08-13 10:26:55.616	2026-08-13 10:26:55.616
eba1f3fe-1077-495a-ac22-3340a8a0a458	Inventory	Warehouse and stock	t	2026-08-13 10:26:55.62	2026-08-13 10:26:55.62
1fe79653-dff4-4944-8dd9-855b62957bcd	Purchase	Procurement	t	2026-08-13 10:26:55.624	2026-08-13 10:26:55.624
651a21f0-e412-4a8e-9f83-9f416026360e	Operations	Daily operations	t	2026-08-13 10:26:55.627	2026-08-13 10:26:55.627
3d8aabaf-df3e-45ba-8f7c-fc05cf1bc490	Support	Customer service	t	2026-08-13 10:26:55.63	2026-08-13 10:26:55.63
9dc054ec-ed6a-490f-8079-c098ee9774ee	HR	Human resources	t	2026-08-13 10:26:55.633	2026-08-13 10:26:55.633
73aaab4e-c416-4a95-afd8-8128e2e141ee	IT	Technical support and development	t	2026-08-13 10:26:55.638	2026-08-13 10:26:55.638
\.


--
-- Data for Name: email_templates; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.email_templates (id, name, subject, body, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: expenses; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.expenses (id, amount, date, description, "categoryId", status, "paymentMethod", merchant, reference, "receiptUrl", "approvedBy", "approvalDate", "rejectionReason", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: finance_dashboard_cache; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.finance_dashboard_cache (id, key, value, "updatedAt") FROM stdin;
\.


--
-- Data for Name: goods_receipt_items; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.goods_receipt_items (id, "receiptId", "purchaseOrderItemId", "productId", "productName", quantity, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: goods_receipts; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.goods_receipts (id, number, "purchaseOrderId", "vendorId", date, "receivedBy", notes, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: inventory_adjustments; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.inventory_adjustments (id, "productId", "oldQty", "newQty", difference, reason, "approvedBy", notes, "createdAt") FROM stdin;
\.


--
-- Data for Name: inventory_categories; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.inventory_categories (id, name, slug, description, status, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: inventory_movements; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.inventory_movements (id, "productId", "warehouseId", type, quantity, "beforeStock", "afterStock", "referenceType", "referenceId", cost, notes, "createdBy", date) FROM stdin;
16f056f7-17d3-4da5-ae39-3f911f281fb1	12004561-ae10-44a3-ad74-b9f18dfbb0a3	\N	IN	50	0	0	MANUAL	\N	150	Initial Stock Entry	7815b46e-0349-4cf2-b724-08a5ed7410e7	2026-08-12 09:50:27.336
30b0e5cd-19f8-439a-ba6a-2109aa430f6d	0d8b47b2-6ffe-4dd0-abd7-c415ec84ea1e	\N	IN	20	0	0	MANUAL	\N	50	Initial Stock Entry	7815b46e-0349-4cf2-b724-08a5ed7410e7	2026-08-12 09:57:21.744
\.


--
-- Data for Name: inventory_products; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.inventory_products (id, sku, name, description, "categoryId", "vendorId", "costPrice", "sellingPrice", "currentStock", "minimumStock", "reorderLevel", unit, status, type, "isTracked", "isActive", "warehouseId", "createdAt", "updatedAt") FROM stdin;
12004561-ae10-44a3-ad74-b9f18dfbb0a3	SKU-AUDIT-001	Audit Product	\N	\N	\N	150	250	50	10	15	pc	In Stock	Product	t	t	\N	2026-08-12 09:50:27.329	2026-08-12 09:50:27.329
0d8b47b2-6ffe-4dd0-abd7-c415ec84ea1e	SKU-UI-1786528641720	UI Product	\N	\N	\N	50	100	20	10	15	pc	In Stock	Product	t	t	\N	2026-08-12 09:57:21.737	2026-08-12 09:57:21.737
\.


--
-- Data for Name: invoices; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.invoices (id, number, "customerId", "customerName", "issueDate", "dueDate", amount, discount, "discountType", "discountValue", "taxAmount", "totalAmount", balance, status, items, notes, terms, "orderId", "createdAt", "updatedAt") FROM stdin;
896a7871-5e55-4efa-a68c-09da3f7e3f30	INV-2026-0003	cust-3	Zenith Design	2026-08-09 09:16:18.828	2026-08-26 09:16:18.828	18762	0	Fixed	0	2814.3	21576.3	0	paid	[{"price": 18762, "total": 18762, "quantity": 1, "description": "Service Implementation"}]	Thank you for your business!	\N	\N	2026-08-12 09:16:18.831	2026-08-12 09:16:18.831
e3ca8d23-fb58-47ca-bfdd-0eddf0553c4a	INV-2026-0004	cust-4	Alpha Tech	2026-08-08 09:16:18.83	2026-08-26 09:16:18.83	2725	0	Fixed	0	408.75	3133.75	0	unpaid	[{"price": 2725, "total": 2725, "quantity": 1, "description": "Service Implementation"}]	Thank you for your business!	\N	\N	2026-08-12 09:16:18.833	2026-08-12 09:16:18.833
b29e3a36-71f2-4b88-8c4d-51de1c6f2179	INV-2026-0005	cust-5	Blue Sky Media	2026-08-07 09:16:18.832	2026-08-26 09:16:18.832	5818	0	Fixed	0	872.6999999999999	6690.7	0	overdue	[{"price": 5818, "total": 5818, "quantity": 1, "description": "Service Implementation"}]	Thank you for your business!	\N	\N	2026-08-12 09:16:18.836	2026-08-12 09:16:18.836
cd5cf2f4-10c2-494f-b849-7c59781f9a0c	INV-2026-0006	cust-6	Prime Properties	2026-08-06 09:16:18.836	2026-08-26 09:16:18.836	11544	0	Fixed	0	1731.6	13275.6	0	paid	[{"price": 11544, "total": 11544, "quantity": 1, "description": "Service Implementation"}]	Thank you for your business!	\N	\N	2026-08-12 09:16:18.839	2026-08-12 09:16:18.839
ba99abbb-2206-4fa7-9967-c35d335af859	INV-2026-0007	cust-7	Global Trade Corp	2026-08-05 09:16:18.839	2026-08-26 09:16:18.839	11458	0	Fixed	0	1718.7	13176.7	0	unpaid	[{"price": 11458, "total": 11458, "quantity": 1, "description": "Service Implementation"}]	Thank you for your business!	\N	\N	2026-08-12 09:16:18.842	2026-08-12 09:16:18.842
52fa1883-cb12-46fe-b425-8de401da1158	INV-2026-0008	cust-8	TechFlow Solutions	2026-08-04 09:16:18.841	2026-08-26 09:16:18.841	15285	0	Fixed	0	2292.75	17577.75	0	unpaid	[{"price": 15285, "total": 15285, "quantity": 1, "description": "Service Implementation"}]	Thank you for your business!	\N	\N	2026-08-12 09:16:18.844	2026-08-12 09:16:18.844
ed64d85e-83b8-4a11-b05e-effb36fa5ec9	INV-2026-0009	cust-9	Nexa Logistics	2026-08-03 09:16:18.843	2026-08-26 09:16:18.843	8495	0	Fixed	0	1274.25	9769.25	0	paid	[{"price": 8495, "total": 8495, "quantity": 1, "description": "Service Implementation"}]	Thank you for your business!	\N	\N	2026-08-12 09:16:18.846	2026-08-12 09:16:18.846
753293d7-7d24-49d0-8c53-9ee5bb7f852b	INV-2026-0010	cust-10	Zenith Design	2026-08-02 09:16:18.845	2026-08-26 09:16:18.845	19628	0	Fixed	0	2944.2	22572.2	0	overdue	[{"price": 19628, "total": 19628, "quantity": 1, "description": "Service Implementation"}]	Thank you for your business!	\N	\N	2026-08-12 09:16:18.848	2026-08-12 09:16:18.848
7e2ab482-5132-45cb-9162-a54bcc13d99d	INV-2026-0001	cust-1	TechFlow Solutions	2026-08-11 09:16:18.821	2026-08-26 09:16:18.821	10746	0	Fixed	0	1611.9	12357.9	500	partial	[{"price": 10746, "total": 10746, "quantity": 1, "description": "Service Implementation"}]	Thank you for your business!	\N	\N	2026-08-12 09:16:18.826	2026-08-12 09:54:29.112
5ab4c68b-968a-4ae4-9a07-3d90c4f9a264	INV-2026-0002	cust-2	Nexa Logistics	2026-08-10 09:16:18.826	2026-08-26 09:16:18.826	18695	0	Fixed	0	2804.25	21499.25	0	paid	[{"price": 18695, "total": 18695, "quantity": 1, "description": "Service Implementation"}]	Thank you for your business!	\N	\N	2026-08-12 09:16:18.829	2026-08-12 09:57:21.019
\.


--
-- Data for Name: leads; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.leads (id, title, "companyName", "contactPerson", email, phone, source, "pipelineStage", value, "assignedUserId", priority, notes, "expectedCloseDate", tags, status, "dpiitNumber", "industryVertical", "altPhone", "linkedinUrl", website, "companyUrl", address, city, state, zipcode, "sortOrder", "createdAt", "updatedAt") FROM stdin;
a1f7e833-3f8e-43b2-b3cb-378ef7e4c056	Project 1: Digital Transformation	TechFlow Solutions	Client Contact 1	client1@example.com	+1-800-001	Referral	Contacted	5000	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.589	2026-08-12 09:16:12.589
3e1d53d3-e640-4fbf-baf0-469904871f33	Project 2: Digital Transformation	Nexa Logistics	Client Contact 2	client2@example.com	+1-800-002	Cold Call	Qualified	10000	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.596	2026-08-12 09:16:12.596
f4cc92b9-3af6-431e-81f3-137c780d18af	Project 3: Digital Transformation	Zenith Design	Client Contact 3	client3@example.com	+1-800-003	Partner	Proposal	15000	7815b46e-0349-4cf2-b724-08a5ed7410e7	High	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.6	2026-08-12 09:16:12.6
dd21565b-55c3-4083-b547-048dc9bbff3e	Project 4: Digital Transformation	Alpha Tech	Client Contact 4	client4@example.com	+1-800-004	Website	Negotiation	20000	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.604	2026-08-12 09:16:12.604
4012cef5-7c0f-45d1-a8d6-cdf526e57b7c	Project 5: Digital Transformation	Blue Sky Media	Client Contact 5	client5@example.com	+1-800-005	Referral	Won	25000	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.608	2026-08-12 09:16:12.608
2f07f240-23f1-4437-a80e-27fe230f0721	Project 6: Digital Transformation	Prime Properties	Client Contact 6	client6@example.com	+1-800-006	Cold Call	Lost	30000	7815b46e-0349-4cf2-b724-08a5ed7410e7	High	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.612	2026-08-12 09:16:12.612
563a1118-8f92-4111-8eab-9113fc61c3fb	Project 7: Digital Transformation	Global Trade Corp	Client Contact 7	client7@example.com	+1-800-007	Partner	New	35000	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.616	2026-08-12 09:16:12.616
e56f98a1-4ada-4abf-aea5-aeb5382b2f69	Project 8: Digital Transformation	TechFlow Solutions	Client Contact 8	client8@example.com	+1-800-008	Website	Contacted	40000	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.618	2026-08-12 09:16:12.618
1a4bbcd6-8049-4c60-8598-fc4dc0bf255e	Project 9: Digital Transformation	Nexa Logistics	Client Contact 9	client9@example.com	+1-800-009	Referral	Qualified	45000	7815b46e-0349-4cf2-b724-08a5ed7410e7	High	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.62	2026-08-12 09:16:12.62
5632eba6-cdc5-4ac3-a041-2ea89e471241	Project 10: Digital Transformation	Zenith Design	Client Contact 10	client10@example.com	+1-800-0010	Cold Call	Proposal	50000	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.622	2026-08-12 09:16:12.622
f25cb64d-45ff-4a40-84e6-90e9d9c61623	Project 11: Digital Transformation	Alpha Tech	Client Contact 11	client11@example.com	+1-800-0011	Partner	Negotiation	55000	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.624	2026-08-12 09:16:12.624
05ce7b24-56da-4e4b-811c-ceaaa1ef6ecc	Project 12: Digital Transformation	Blue Sky Media	Client Contact 12	client12@example.com	+1-800-0012	Website	Won	60000	7815b46e-0349-4cf2-b724-08a5ed7410e7	High	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.628	2026-08-12 09:16:12.628
586ba9b3-ffc5-4b21-b9e5-2d89c2e949bc	Project 13: Digital Transformation	Prime Properties	Client Contact 13	client13@example.com	+1-800-0013	Referral	Lost	65000	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.631	2026-08-12 09:16:12.631
e94c73b8-66fd-4078-94c0-15bac87e3ae4	Project 14: Digital Transformation	Global Trade Corp	Client Contact 14	client14@example.com	+1-800-0014	Cold Call	New	70000	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.633	2026-08-12 09:16:12.633
b5e8800e-1a5e-47f7-acf2-67eb66b5a4dc	Project 15: Digital Transformation	TechFlow Solutions	Client Contact 15	client15@example.com	+1-800-0015	Partner	Contacted	75000	7815b46e-0349-4cf2-b724-08a5ed7410e7	High	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.635	2026-08-12 09:16:12.635
c27f8b5b-6c28-425d-96c8-33b5e616bd8b	Project 16: Digital Transformation	Nexa Logistics	Client Contact 16	client16@example.com	+1-800-0016	Website	Qualified	80000	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.638	2026-08-12 09:16:12.638
f42a82c2-8157-43d8-a8a1-7edab2216232	Project 17: Digital Transformation	Zenith Design	Client Contact 17	client17@example.com	+1-800-0017	Referral	Proposal	85000	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.64	2026-08-12 09:16:12.64
f2ec1019-8ddf-4d39-87fc-a57b0d551082	Project 18: Digital Transformation	Alpha Tech	Client Contact 18	client18@example.com	+1-800-0018	Cold Call	Negotiation	90000	7815b46e-0349-4cf2-b724-08a5ed7410e7	High	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.642	2026-08-12 09:16:12.642
f2d64bc9-b7d4-4611-8d24-07922bddfcde	Project 19: Digital Transformation	Blue Sky Media	Client Contact 19	client19@example.com	+1-800-0019	Partner	Won	95000	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.646	2026-08-12 09:16:12.646
f56df0ac-f3b9-4c0c-9966-a8f6c0ba85d8	Project 20: Digital Transformation	Prime Properties	Client Contact 20	client20@example.com	+1-800-0020	Website	Lost	100000	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	\N	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:12.648	2026-08-12 09:16:12.648
4905cb81-9b96-439d-ae60-941125182940	Opportunity 1: Cloud Project	TechFlow Solutions	Contact Person 1	contact1@techflowsolutions.com	+1 555-0101	Referral	Contacted	16937	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	Automated seed note for lead 1. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.767	2026-08-12 09:16:18.767
4f18b1f9-7a45-4aca-b1d6-d9b180a63903	Opportunity 2: Branding Project	Nexa Logistics	Contact Person 2	contact2@nexalogistics.com	+1 555-0102	Cold Call	Qualified	40463	7815b46e-0349-4cf2-b724-08a5ed7410e7	High	Automated seed note for lead 2. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.773	2026-08-12 09:16:18.773
e4c3f58e-3939-44c1-83a6-40255864f5b1	Opportunity 3: Analytics Project	Zenith Design	Contact Person 3	contact3@zenithdesign.com	+1 555-0103	Partner	Proposal	60963	7815b46e-0349-4cf2-b724-08a5ed7410e7	Urgent	Automated seed note for lead 3. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.776	2026-08-12 09:16:18.776
35019b32-0af1-4800-99bc-850942854a01	Opportunity 4: Software Project	Alpha Tech	Contact Person 4	contact4@alphatech.com	+1 555-0104	Trade Show	Negotiation	73336	7815b46e-0349-4cf2-b724-08a5ed7410e7	Low	Automated seed note for lead 4. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.779	2026-08-12 09:16:18.779
2c2035f3-7088-4728-a4c5-6b2386f85193	Opportunity 5: Cloud Project	Blue Sky Media	Contact Person 5	contact5@blueskymedia.com	+1 555-0105	Website	Won	70024	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	Automated seed note for lead 5. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.781	2026-08-12 09:16:18.781
5619f924-17a6-46da-8625-c14b39b3205f	Opportunity 6: Branding Project	Prime Properties	Contact Person 6	contact6@primeproperties.com	+1 555-0106	Referral	Lost	38832	7815b46e-0349-4cf2-b724-08a5ed7410e7	High	Automated seed note for lead 6. Interested in full service migration.	\N	{}	Closed	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.784	2026-08-12 09:16:18.784
63819d94-0998-43f0-a3c1-f4496d5ddfa0	Opportunity 7: Analytics Project	Global Trade Corp	Contact Person 7	contact7@globaltradecorp.com	+1 555-0107	Cold Call	New	92613	7815b46e-0349-4cf2-b724-08a5ed7410e7	Urgent	Automated seed note for lead 7. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.786	2026-08-12 09:16:18.786
e753870b-0c92-4dfe-8158-4bc6583dbd83	Opportunity 8: Software Project	TechFlow Solutions	Contact Person 8	contact8@techflowsolutions.com	+1 555-0108	Partner	Contacted	12779	7815b46e-0349-4cf2-b724-08a5ed7410e7	Low	Automated seed note for lead 8. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.791	2026-08-12 09:16:18.791
e9f2e5ae-9426-4c60-b5a6-31f87e19a520	Opportunity 9: Cloud Project	Nexa Logistics	Contact Person 9	contact9@nexalogistics.com	+1 555-0109	Trade Show	Qualified	101830	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	Automated seed note for lead 9. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.794	2026-08-12 09:16:18.794
4eeb13da-94ec-44c0-bead-004a151b106a	Opportunity 10: Branding Project	Zenith Design	Contact Person 10	contact10@zenithdesign.com	+1 555-01010	Website	Proposal	94381	7815b46e-0349-4cf2-b724-08a5ed7410e7	High	Automated seed note for lead 10. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.796	2026-08-12 09:16:18.796
d015a31c-0096-4173-b7d1-a62a2960e3d5	Opportunity 11: Analytics Project	Alpha Tech	Contact Person 11	contact11@alphatech.com	+1 555-01011	Referral	Negotiation	104565	7815b46e-0349-4cf2-b724-08a5ed7410e7	Urgent	Automated seed note for lead 11. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.798	2026-08-12 09:16:18.798
ecb8dd37-25f7-4475-84e4-992bedf0daa4	Opportunity 12: Software Project	Blue Sky Media	Contact Person 12	contact12@blueskymedia.com	+1 555-01012	Cold Call	Won	47925	7815b46e-0349-4cf2-b724-08a5ed7410e7	Low	Automated seed note for lead 12. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.8	2026-08-12 09:16:18.8
b2c7f029-a4db-4fec-a2ed-9ec096479a8f	Opportunity 13: Cloud Project	Prime Properties	Contact Person 13	contact13@primeproperties.com	+1 555-01013	Partner	Lost	51657	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	Automated seed note for lead 13. Interested in full service migration.	\N	{}	Closed	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.803	2026-08-12 09:16:18.803
c27deb05-3957-47b1-b4ff-adc5350a67d9	Opportunity 14: Branding Project	Global Trade Corp	Contact Person 14	contact14@globaltradecorp.com	+1 555-01014	Trade Show	New	62359	7815b46e-0349-4cf2-b724-08a5ed7410e7	High	Automated seed note for lead 14. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.806	2026-08-12 09:16:18.806
2b209ad3-c762-4cf3-8252-e49307fbc826	Opportunity 15: Analytics Project	TechFlow Solutions	Contact Person 15	contact15@techflowsolutions.com	+1 555-01015	Website	Contacted	67258	7815b46e-0349-4cf2-b724-08a5ed7410e7	Urgent	Automated seed note for lead 15. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.808	2026-08-12 09:16:18.808
0298b765-4bb4-41f2-91ab-eee14a58374f	Opportunity 16: Software Project	Nexa Logistics	Contact Person 16	contact16@nexalogistics.com	+1 555-01016	Referral	Qualified	80975	7815b46e-0349-4cf2-b724-08a5ed7410e7	Low	Automated seed note for lead 16. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.811	2026-08-12 09:16:18.811
a8cb6289-99c3-4554-a9f7-251c2328ea40	Opportunity 17: Cloud Project	Zenith Design	Contact Person 17	contact17@zenithdesign.com	+1 555-01017	Cold Call	Proposal	40704	7815b46e-0349-4cf2-b724-08a5ed7410e7	Medium	Automated seed note for lead 17. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.813	2026-08-12 09:16:18.813
07c15a12-18ec-4be4-b1f0-7ef610dd6155	Opportunity 18: Branding Project	Alpha Tech	Contact Person 18	contact18@alphatech.com	+1 555-01018	Partner	Negotiation	96569	7815b46e-0349-4cf2-b724-08a5ed7410e7	High	Automated seed note for lead 18. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.816	2026-08-12 09:16:18.816
33adee5d-89f3-4015-92cc-07417e635f69	Opportunity 19: Analytics Project	Blue Sky Media	Contact Person 19	contact19@blueskymedia.com	+1 555-01019	Trade Show	Won	99422	7815b46e-0349-4cf2-b724-08a5ed7410e7	Urgent	Automated seed note for lead 19. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.818	2026-08-12 09:16:18.818
993fcb47-139b-45f5-9878-d5be9342fa41	Opportunity 20: Software Project	Prime Properties	Contact Person 20	contact20@primeproperties.com	+1 555-01020	Website	Lost	37648	7815b46e-0349-4cf2-b724-08a5ed7410e7	Low	Automated seed note for lead 20. Interested in full service migration.	\N	{}	Closed	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-12 09:16:18.82	2026-08-12 09:16:18.82
cfead438-3a13-44d6-a441-fd7f8a09cf7f	Opportunity 1: Cloud Project	TechFlow Solutions	Contact Person 1	contact1@techflowsolutions.com	+1 555-0101	Referral	Contacted	31309	2cfc328e-bad6-43d5-8603-405802450d8c	Medium	Automated seed note for lead 1. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.605	2026-08-13 10:27:22.605
00bb4005-1195-48f5-b490-453ca2ab29e2	Opportunity 2: Branding Project	Nexa Logistics	Contact Person 2	contact2@nexalogistics.com	+1 555-0102	Cold Call	Qualified	41284	2cfc328e-bad6-43d5-8603-405802450d8c	High	Automated seed note for lead 2. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.615	2026-08-13 10:27:22.615
da8826b4-998d-40cb-a61e-bd14fc31e9b8	Opportunity 3: Analytics Project	Zenith Design	Contact Person 3	contact3@zenithdesign.com	+1 555-0103	Partner	Proposal	87729	2cfc328e-bad6-43d5-8603-405802450d8c	Urgent	Automated seed note for lead 3. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.617	2026-08-13 10:27:22.617
73333c68-5035-45da-9635-dbadd85d42d9	Opportunity 4: Software Project	Alpha Tech	Contact Person 4	contact4@alphatech.com	+1 555-0104	Trade Show	Negotiation	45313	2cfc328e-bad6-43d5-8603-405802450d8c	Low	Automated seed note for lead 4. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.621	2026-08-13 10:27:22.621
ff37eb0f-7dc6-4781-ba08-ef0f7b651ef3	Opportunity 5: Cloud Project	Blue Sky Media	Contact Person 5	contact5@blueskymedia.com	+1 555-0105	Website	Won	56060	2cfc328e-bad6-43d5-8603-405802450d8c	Medium	Automated seed note for lead 5. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.623	2026-08-13 10:27:22.623
799acfbb-dc54-463b-ab6e-f2f843a22394	Opportunity 6: Branding Project	Prime Properties	Contact Person 6	contact6@primeproperties.com	+1 555-0106	Referral	Lost	26481	2cfc328e-bad6-43d5-8603-405802450d8c	High	Automated seed note for lead 6. Interested in full service migration.	\N	{}	Closed	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.627	2026-08-13 10:27:22.627
d52d2fd0-d8c5-43a0-b92d-4169508f99aa	Opportunity 7: Analytics Project	Global Trade Corp	Contact Person 7	contact7@globaltradecorp.com	+1 555-0107	Cold Call	New	23725	2cfc328e-bad6-43d5-8603-405802450d8c	Urgent	Automated seed note for lead 7. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.631	2026-08-13 10:27:22.631
41365f60-ea41-4b0c-a8d0-9491d7786acd	Opportunity 8: Software Project	TechFlow Solutions	Contact Person 8	contact8@techflowsolutions.com	+1 555-0108	Partner	Contacted	80413	2cfc328e-bad6-43d5-8603-405802450d8c	Low	Automated seed note for lead 8. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.634	2026-08-13 10:27:22.634
bf67c150-7e0e-4985-bbef-6bc3f2953559	Opportunity 9: Cloud Project	Nexa Logistics	Contact Person 9	contact9@nexalogistics.com	+1 555-0109	Trade Show	Qualified	104311	2cfc328e-bad6-43d5-8603-405802450d8c	Medium	Automated seed note for lead 9. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.639	2026-08-13 10:27:22.639
3188a906-cb9f-4dff-b298-c497e56adec7	Opportunity 10: Branding Project	Zenith Design	Contact Person 10	contact10@zenithdesign.com	+1 555-01010	Website	Proposal	17974	2cfc328e-bad6-43d5-8603-405802450d8c	High	Automated seed note for lead 10. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.642	2026-08-13 10:27:22.642
2cb55d40-9de3-4d08-80c3-7e152afc3243	Opportunity 11: Analytics Project	Alpha Tech	Contact Person 11	contact11@alphatech.com	+1 555-01011	Referral	Negotiation	104177	2cfc328e-bad6-43d5-8603-405802450d8c	Urgent	Automated seed note for lead 11. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.646	2026-08-13 10:27:22.646
7a2bfae4-c525-472c-8430-0e42567f90cf	Opportunity 12: Software Project	Blue Sky Media	Contact Person 12	contact12@blueskymedia.com	+1 555-01012	Cold Call	Won	10799	2cfc328e-bad6-43d5-8603-405802450d8c	Low	Automated seed note for lead 12. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.649	2026-08-13 10:27:22.649
cde9c6cf-223e-42d1-bba9-30e5fda6c72f	Opportunity 13: Cloud Project	Prime Properties	Contact Person 13	contact13@primeproperties.com	+1 555-01013	Partner	Lost	61444	2cfc328e-bad6-43d5-8603-405802450d8c	Medium	Automated seed note for lead 13. Interested in full service migration.	\N	{}	Closed	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.651	2026-08-13 10:27:22.651
958c9717-6aad-4037-9c73-5e820a6aaad8	Opportunity 14: Branding Project	Global Trade Corp	Contact Person 14	contact14@globaltradecorp.com	+1 555-01014	Trade Show	New	87081	2cfc328e-bad6-43d5-8603-405802450d8c	High	Automated seed note for lead 14. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.654	2026-08-13 10:27:22.654
1ef1c6fe-8bc0-4aa3-9ed9-806843418aa3	Opportunity 15: Analytics Project	TechFlow Solutions	Contact Person 15	contact15@techflowsolutions.com	+1 555-01015	Website	Contacted	75811	2cfc328e-bad6-43d5-8603-405802450d8c	Urgent	Automated seed note for lead 15. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.657	2026-08-13 10:27:22.657
14a8d554-f0c5-47f5-9a48-29e5ef8ef4ce	Opportunity 16: Software Project	Nexa Logistics	Contact Person 16	contact16@nexalogistics.com	+1 555-01016	Referral	Qualified	75192	2cfc328e-bad6-43d5-8603-405802450d8c	Low	Automated seed note for lead 16. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.659	2026-08-13 10:27:22.659
989ee520-4b2d-4584-9c0e-2dbf507c898b	Opportunity 17: Cloud Project	Zenith Design	Contact Person 17	contact17@zenithdesign.com	+1 555-01017	Cold Call	Proposal	10060	2cfc328e-bad6-43d5-8603-405802450d8c	Medium	Automated seed note for lead 17. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.663	2026-08-13 10:27:22.663
9faca1df-2af5-471b-9edf-e7cea1cff508	Opportunity 18: Branding Project	Alpha Tech	Contact Person 18	contact18@alphatech.com	+1 555-01018	Partner	Negotiation	104522	2cfc328e-bad6-43d5-8603-405802450d8c	High	Automated seed note for lead 18. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.666	2026-08-13 10:27:22.666
fef3fd1f-d9fb-4ed5-ba5f-81e52a821b1a	Opportunity 19: Analytics Project	Blue Sky Media	Contact Person 19	contact19@blueskymedia.com	+1 555-01019	Trade Show	Won	81740	2cfc328e-bad6-43d5-8603-405802450d8c	Urgent	Automated seed note for lead 19. Interested in full service migration.	\N	{}	Open	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.668	2026-08-13 10:27:22.668
d0ffee25-5057-4188-9301-d9985ac6a528	Opportunity 20: Software Project	Prime Properties	Contact Person 20	contact20@primeproperties.com	+1 555-01020	Website	Lost	23796	2cfc328e-bad6-43d5-8603-405802450d8c	Low	Automated seed note for lead 20. Interested in full service migration.	\N	{}	Closed	\N	\N	\N	\N	\N	\N	\N	\N	\N	\N	0	2026-08-13 10:27:22.671	2026-08-13 10:27:22.671
\.


--
-- Data for Name: ledger_entries; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.ledger_entries (id, date, description, type, debit, credit, balance, reference, "createdAt", "updatedAt") FROM stdin;
b4d578df-81df-4a1e-8abf-4558031106d2	2026-08-12 09:54:29.123	Vendor Bill Recognition: BILL-AUDIT-1786528469123 - Audit Vendor Inc	expense	1050	0	-1050	BILL-AUDIT-1786528469123	2026-08-12 09:54:29.159	2026-08-12 09:54:29.159
\.


--
-- Data for Name: locations; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.locations (id, name, address, "isActive", "createdAt", "updatedAt") FROM stdin;
054a9230-6e0b-41bf-aa9c-608fcf80e211	Head Office	123 Main St, New York	t	2026-08-13 10:26:55.641	2026-08-13 10:26:55.641
fd7e9e1b-5965-4fee-8f9a-47dc167ab51d	Kosamba Factory	Plot 45, Industrial Zone	t	2026-08-13 10:26:55.648	2026-08-13 10:26:55.648
ff4d249f-e0df-4a3b-b362-a08d01b50986	Remote Office	Virtual	t	2026-08-13 10:26:55.652	2026-08-13 10:26:55.652
\.


--
-- Data for Name: notifications; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.notifications (id, "userId", "targetRole", title, message, type, "requestId", "isRead", "createdAt") FROM stdin;
e182161c-b10a-4d36-ae1a-ac782e404540	\N	admin	Password Reset Request	UAT RepB has requested a password reset.\nRequested at: Aug 13, 2026, 04:20 PM	password_reset	491ab3f5-f758-4cba-94ec-7b798101515f	f	2026-08-13 10:50:04.913
76b4715c-2f95-42ad-9b7b-23fdcbc8d240	\N	admin	Password Reset Request	UAT Employee has requested a password reset.\nRequested at: Aug 13, 2026, 04:20 PM	password_reset	98ae2d99-6ec0-42e5-a296-fa77326c68d5	f	2026-08-13 10:50:04.935
a3c01efd-1345-46b6-9e45-5721b9dd06a0	\N	admin	Password Reset Request	Reset Tester has requested a password reset.\nRequested at: Aug 13, 2026, 04:21 PM	password_reset	5f7cc06b-db3b-4fdf-9b1b-9a97605f616b	f	2026-08-13 10:51:16.847
73b915f1-a25f-4e60-9d75-939ae16b5c6b	\N	admin	Password Reset Request	UAT SalesManager has requested a password reset.\nRequested at: Aug 13, 2026, 04:21 PM	password_reset	60981996-b45b-4d75-8c6a-986e5cea6a5c	f	2026-08-13 10:51:47.164
24e97454-ff34-4eec-99e0-23fdcbcd0927	\N	admin	Password Reset Request	ResetTest User has requested a password reset.\nRequested at: Aug 13, 2026, 04:22 PM	password_reset	103ec000-6c91-415b-92e1-c13ff16bc5a2	f	2026-08-13 10:52:16.52
5ce9e764-691e-43cb-a45f-e0c965bca62d	\N	admin	Password Reset Request	ResetTest User has requested a password reset.\nRequested at: Aug 13, 2026, 04:22 PM	password_reset	abffac34-768d-41e6-9d7f-0a62a0dae5ec	f	2026-08-13 10:52:35.64
2d6cd1e1-1a27-4a51-891c-2cc2b85ae57a	\N	admin	Password Reset Request	ResetTest User has requested a password reset.\nRequested at: Aug 13, 2026, 04:23 PM	password_reset	1ad765a7-b165-4a8c-9c0b-63f3c49919a1	f	2026-08-13 10:53:00.184
abdd6ce3-1860-47d5-b362-d15d67c1c09e	\N	admin	Password Reset Request	ResetTest User has requested a password reset.\nRequested at: Aug 13, 2026, 04:23 PM	password_reset	5e55470c-be07-4906-b384-f92c04df5629	f	2026-08-13 10:53:10.002
4466e5c8-bad2-4739-8648-08dbc8795511	\N	admin	Password Reset Request	ResetTest User has requested a password reset.\nRequested at: Aug 13, 2026, 04:23 PM	password_reset	efd5bfa3-962e-4b5a-9239-aa965ad2e01f	f	2026-08-13 10:53:19.158
4706c3db-07da-4db5-8614-decd210ade9b	\N	admin	Password Reset Request	ResetTest User has requested a password reset.\nRequested at: Aug 13, 2026, 04:23 PM	password_reset	06142777-cc9e-4813-8b75-c9ed53f08158	f	2026-08-13 10:53:44.627
71c4a50a-4325-441f-9aa8-1e5fdd6ba8c8	\N	admin	Password Reset Request	ResetTest User has requested a password reset.\nRequested at: Aug 13, 2026, 04:23 PM	password_reset	e1d61481-f0a2-4c0a-9f73-6d30dcea01b2	f	2026-08-13 10:53:54.632
89156405-e6ca-47a0-a9c9-88b01bc5f0d0	\N	admin	Password Reset Request	ResetTest User has requested a password reset.\nRequested at: Aug 13, 2026, 04:24 PM	password_reset	f3a8bf15-cc2d-441e-8312-1666e6eb261d	f	2026-08-13 10:54:33.503
704dafd1-4324-411c-98c7-c199a88fd5ec	d3191b20-98c0-4697-8602-d4a242e5e509	\N	Password Reset Approved	Your password reset request has been approved. Please use the temporary password provided by your administrator.	password_reset_approved	f3a8bf15-cc2d-441e-8312-1666e6eb261d	f	2026-08-13 10:54:33.794
709f8d43-366d-49d0-a046-fb7f465bf1bf	\N	admin	Password Reset Request	System Administrator has requested a password reset.\nRequested at: Aug 14, 2026, 02:51 PM	password_reset	bfb6e861-df56-4f81-b92e-5bfe4df17d7e	f	2026-08-14 09:21:35.217
\.


--
-- Data for Name: number_series; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.number_series (id, name, prefix, "lastNumber", padding, "isActive", "createdAt", "updatedAt") FROM stdin;
9d201df1-c1e4-4513-ac9a-3623da7de639	quotation	QT-2026-	0	4	t	2026-08-12 09:16:12.574	2026-08-12 09:16:12.574
c2ccfbe7-19ef-41d9-b35c-0b8682e470c1	order	SO-2026-	0	4	t	2026-08-12 09:16:12.582	2026-08-12 09:16:12.582
1548f6cb-13ea-44a6-91e6-5e398417f28b	invoice	INV-2026-	0	4	t	2026-08-12 09:16:12.586	2026-08-12 09:16:12.586
8e440c52-582f-4ff6-8a56-2cebae88ef0d	Quotation	QT-2026-	100	3	t	2026-08-12 09:16:55.877	2026-08-12 09:16:55.877
46ae527c-e9bc-4476-bcd4-a5ce5bcce7a5	Order	ORD-2026-	50	3	t	2026-08-12 09:16:55.89	2026-08-12 09:16:55.89
0ba06a1c-0ecd-46f1-8c95-23ab1c14d501	Invoice	INV-2026-	10	4	t	2026-08-12 09:16:55.894	2026-08-12 09:16:55.894
335e9b7e-c2ee-4095-bd6d-6c17d537154a	ticket	TKT-2026-	1	4	t	2026-08-12 09:50:27.553	2026-08-12 09:50:27.553
defd9038-b804-4bc4-93cb-1b238986fcfa	rcp	RCP-	2	5	t	2026-08-12 09:54:29.077	2026-08-12 09:57:21.01
2b563def-ce96-46d2-aba2-39ab303d5ff3	bill	BILL-	3	4	t	2026-08-12 09:50:27.308	2026-08-12 09:57:21.672
\.


--
-- Data for Name: orders; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.orders (id, number, "customerId", "customerName", title, "issueDate", "deliveryDate", subtotal, discount, "discountType", "discountValue", "taxAmount", "totalAmount", status, items, notes, terms, "quotationId", "createdAt", "updatedAt") FROM stdin;
6d290c3d-9c62-49a4-9ece-297f343cf015	SO-AUDIT-1786528417209	4e18f00f-3333-4fe1-98a0-be1ee230f05f	Global Trade Corp	\N	2026-08-12 09:53:37.216	\N	2000	0	Fixed	0	200	2200	Pending	[{"id": "1", "total": 2200, "quantity": 2, "unitPrice": 1000, "description": "Audit Order Item"}]	\N	\N	\N	2026-08-12 09:53:37.225	2026-08-12 09:53:37.225
\.


--
-- Data for Name: password_reset_requests; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.password_reset_requests (id, "userId", "userName", "userEmail", status, "approverId", "approvedAt", "createdAt", "updatedAt") FROM stdin;
491ab3f5-f758-4cba-94ec-7b798101515f	7842336d-04af-451f-b1ac-2a23f7f99f7d	UAT RepB	uat_repb@orbit.com	Pending	\N	\N	2026-08-13 10:50:04.849	2026-08-13 10:50:04.849
98ae2d99-6ec0-42e5-a296-fa77326c68d5	bf49feca-e6eb-4783-90a0-9a9b68fefc50	UAT Employee	uat_emp@orbit.com	Pending	\N	\N	2026-08-13 10:50:04.933	2026-08-13 10:50:04.933
5f7cc06b-db3b-4fdf-9b1b-9a97605f616b	408357f8-3a32-45a9-ba52-006644cd21c4	Reset Tester	reset_test_1786618276605@orbit.com	Pending	\N	\N	2026-08-13 10:51:16.781	2026-08-13 10:51:16.781
60981996-b45b-4d75-8c6a-986e5cea6a5c	89a16210-5252-435e-baaf-6755fddc4306	UAT SalesManager	uat_salesmanager@orbit.com	Pending	\N	\N	2026-08-13 10:51:47.162	2026-08-13 10:51:47.162
103ec000-6c91-415b-92e1-c13ff16bc5a2	dfad55ff-04d8-44c9-8af8-f09f2c09435c	ResetTest User	reset_user_1786618336367@orbit.com	Pending	\N	\N	2026-08-13 10:52:16.517	2026-08-13 10:52:16.517
abffac34-768d-41e6-9d7f-0a62a0dae5ec	1205d820-f322-4cd2-8f03-4743835c858a	ResetTest User	reset_user_1786618355443@orbit.com	Pending	\N	\N	2026-08-13 10:52:35.637	2026-08-13 10:52:35.637
1ad765a7-b165-4a8c-9c0b-63f3c49919a1	ae4d8684-41b3-4cc4-9260-e80f69e50877	ResetTest User	reset_user_1786618379908@orbit.com	Pending	\N	\N	2026-08-13 10:53:00.181	2026-08-13 10:53:00.181
5e55470c-be07-4906-b384-f92c04df5629	6b4e4ea2-22a7-4e96-bd7f-0a7cf9e9ef4c	ResetTest User	reset_user_1786618389811@orbit.com	Pending	\N	\N	2026-08-13 10:53:09.999	2026-08-13 10:53:09.999
efd5bfa3-962e-4b5a-9239-aa965ad2e01f	e94ae012-c816-4720-91f8-9efe0293d885	ResetTest User	reset_user_1786618398966@orbit.com	Pending	\N	\N	2026-08-13 10:53:19.155	2026-08-13 10:53:19.155
06142777-cc9e-4813-8b75-c9ed53f08158	2feba58b-2d4a-47a1-8577-aecccbee7e92	ResetTest User	reset_user_1786618424356@orbit.com	Pending	\N	\N	2026-08-13 10:53:44.566	2026-08-13 10:53:44.566
e1d61481-f0a2-4c0a-9f73-6d30dcea01b2	1d9b4b07-6410-439d-a04e-0cd144b5aa52	ResetTest User	reset_user_1786618434457@orbit.com	Pending	\N	\N	2026-08-13 10:53:54.629	2026-08-13 10:53:54.629
f3a8bf15-cc2d-441e-8312-1666e6eb261d	d3191b20-98c0-4697-8602-d4a242e5e509	ResetTest User	reset_user_1786618473316@orbit.com	Approved	7815b46e-0349-4cf2-b724-08a5ed7410e7	2026-08-13 10:54:33.773	2026-08-13 10:54:33.5	2026-08-13 10:54:33.789
bfb6e861-df56-4f81-b92e-5bfe4df17d7e	7815b46e-0349-4cf2-b724-08a5ed7410e7	System Administrator	admin@example.com	Pending	\N	\N	2026-08-14 09:21:35.211	2026-08-14 09:21:35.211
\.


--
-- Data for Name: payments; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.payments (id, "receiptNumber", "invoiceId", "customerId", "customerName", amount, date, method, status, note, reference, "refundAmount", "refundDate", "refundReason", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: permissions; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.permissions (id, name, description, module, "createdAt", "updatedAt") FROM stdin;
398cfb87-2ad0-4324-8545-2b4ee36dcd3f	dashboard.view	View the main dashboard	dashboard	2026-08-13 10:26:35.927	2026-08-13 10:26:35.927
19e0ffad-a379-4fdc-a1e9-5e6e5a5d62a4	crm.dashboard.view	View the CRM dashboard	crm	2026-08-13 10:26:35.949	2026-08-13 10:26:35.949
8a465933-6add-4d9f-92a8-54f7270397ee	user.view	View users	crm	2026-08-13 10:26:35.951	2026-08-13 10:26:35.951
fd55a2c8-8b63-4cf4-aae9-088cb17088bf	user.create	Create users	crm	2026-08-13 10:26:35.953	2026-08-13 10:26:35.953
914031a6-8e6e-4e1a-8d63-26a74d68b92a	user.update	Update users	crm	2026-08-13 10:26:35.955	2026-08-13 10:26:35.955
3e430b84-5a30-4584-9137-0a59d1ebba23	user.delete	Delete users	crm	2026-08-13 10:26:35.959	2026-08-13 10:26:35.959
29aff45c-6625-4a1d-9f15-70c938bac3d4	user.manage	Manage users	crm	2026-08-13 10:26:35.961	2026-08-13 10:26:35.961
1787f532-83cd-4599-a6e1-ac1f710c22da	department.view	View departments	crm	2026-08-13 10:26:35.963	2026-08-13 10:26:35.963
b59a48b9-7142-428d-a90b-d22ba757a48a	department.create	Create departments	crm	2026-08-13 10:26:35.965	2026-08-13 10:26:35.965
fee93a14-7849-4696-a4da-95d0d8bb9565	department.update	Update departments	crm	2026-08-13 10:26:35.967	2026-08-13 10:26:35.967
86238b4f-585e-4f20-8668-0b60cd5ebbfc	department.delete	Delete departments	crm	2026-08-13 10:26:35.969	2026-08-13 10:26:35.969
5c894e51-830b-4f8c-9bf1-37eb89251f2a	department.manage	Manage departments	crm	2026-08-13 10:26:35.971	2026-08-13 10:26:35.971
4ca20a27-86ac-4112-9440-cec22db29868	customer.view	View customers	crm	2026-08-13 10:26:35.974	2026-08-13 10:26:35.974
a07a0d87-c1a0-46c0-93ff-7d727c311c5f	customer.create	Create customers	crm	2026-08-13 10:26:35.976	2026-08-13 10:26:35.976
5c6d6a36-cc01-4026-8b87-f7995862956c	customer.update	Update customers	crm	2026-08-13 10:26:35.978	2026-08-13 10:26:35.978
748e4f29-9698-407e-8db1-50eb661aff5c	customer.delete	Delete customers	crm	2026-08-13 10:26:35.98	2026-08-13 10:26:35.98
ea2a3b9c-ad11-421e-a170-d00cb83b9516	customer.manage	Manage customers	crm	2026-08-13 10:26:35.982	2026-08-13 10:26:35.982
752754a5-5b6c-4ade-94a2-340a931626f0	contact.view	View contacts	crm	2026-08-13 10:26:35.984	2026-08-13 10:26:35.984
4c5a9453-0c71-49a4-98e9-17ec7897abc9	contact.create	Create contacts	crm	2026-08-13 10:26:35.985	2026-08-13 10:26:35.985
168fc918-cc75-432a-887b-ee1c5bcaf349	contact.update	Update contacts	crm	2026-08-13 10:26:35.987	2026-08-13 10:26:35.987
69753b9f-2f90-4b52-a78d-1c64a31dd2db	contact.delete	Delete contacts	crm	2026-08-13 10:26:35.99	2026-08-13 10:26:35.99
3985ce19-d0f5-42ff-8817-44ee924508ad	contact.manage	Manage contacts	crm	2026-08-13 10:26:35.992	2026-08-13 10:26:35.992
ff802a5f-a0e8-4272-89ef-7c7c0645aa33	todo.view	View todos	crm	2026-08-13 10:26:35.993	2026-08-13 10:26:35.993
f4a2077e-79f8-43ac-b90e-fb338f5c9542	todo.create	Create todos	crm	2026-08-13 10:26:35.995	2026-08-13 10:26:35.995
91c63439-a681-4bf6-8f0c-54b4698a821d	todo.update	Update todos	crm	2026-08-13 10:26:35.998	2026-08-13 10:26:35.998
1480f276-be87-4fc4-bb0f-226d116967f4	todo.delete	Delete todos	crm	2026-08-13 10:26:36	2026-08-13 10:26:36
e3c7c72f-68d8-4cda-bb08-f34313e36e2e	todo.manage	Manage todos	crm	2026-08-13 10:26:36.002	2026-08-13 10:26:36.002
901e59eb-4b11-405f-b4d0-7383b967eb8a	todo-group.view	View todo groups	crm	2026-08-13 10:26:36.004	2026-08-13 10:26:36.004
4c32afef-ca21-4a21-90a4-32688993aeec	todo-group.create	Create todo groups	crm	2026-08-13 10:26:36.008	2026-08-13 10:26:36.008
52a64330-3458-47ef-adaf-235a29dfc7b8	todo-group.update	Update todo groups	crm	2026-08-13 10:26:36.01	2026-08-13 10:26:36.01
18501824-c698-423c-94fd-1d4e559af6a8	todo-group.delete	Delete todo groups	crm	2026-08-13 10:26:36.012	2026-08-13 10:26:36.012
988e3b4c-fffd-4135-9560-53adff9d9d58	todo-group.manage	Manage todo groups	crm	2026-08-13 10:26:36.014	2026-08-13 10:26:36.014
4dc7fdec-a1b5-462c-84e2-06977b1322ec	sales.dashboard.view	View the sales dashboard	sales	2026-08-13 10:26:36.015	2026-08-13 10:26:36.015
9bc0088d-3a49-4341-a3b4-ec95ddabc1b1	lead.view	View leads	sales	2026-08-13 10:26:36.017	2026-08-13 10:26:36.017
d8020db3-8333-46f3-85c5-a537c11fb093	lead.create	Create leads	sales	2026-08-13 10:26:36.019	2026-08-13 10:26:36.019
41e0c2cb-3192-4b3b-9a90-9e7688958643	lead.update	Update leads	sales	2026-08-13 10:26:36.021	2026-08-13 10:26:36.021
32ff96b9-7d94-497e-9ac0-2c13968210f2	lead.delete	Delete leads	sales	2026-08-13 10:26:36.024	2026-08-13 10:26:36.024
c0193e14-fcb8-44f4-839f-8e7cc6b86a87	lead.manage	Manage leads	sales	2026-08-13 10:26:36.026	2026-08-13 10:26:36.026
cba6eeca-aa45-48fe-94d6-25a210e76100	lead.assign	Assign leads	sales	2026-08-13 10:26:36.028	2026-08-13 10:26:36.028
39bcd06c-cd8b-4a62-b3e8-f583e1417cf9	lead.convert	Convert a lead into a customer	sales	2026-08-13 10:26:36.029	2026-08-13 10:26:36.029
0ae04438-f1ca-43b9-80bb-094b5065b75e	quotation.view	View quotations	sales	2026-08-13 10:26:36.031	2026-08-13 10:26:36.031
9c4bd848-63da-4595-b9b7-2bf21034fc2e	quotation.create	Create quotations	sales	2026-08-13 10:26:36.033	2026-08-13 10:26:36.033
53730649-1bb4-4dc0-aabc-416cbde61e30	quotation.update	Update quotations	sales	2026-08-13 10:26:36.034	2026-08-13 10:26:36.034
7c878b77-ac08-4375-8ba5-2339d4ab274b	quotation.delete	Delete quotations	sales	2026-08-13 10:26:36.036	2026-08-13 10:26:36.036
a6119c05-1058-46e0-a0c4-e1881d7d889e	quotation.manage	Manage quotations	sales	2026-08-13 10:26:36.038	2026-08-13 10:26:36.038
1d802625-1ccd-4953-b35c-41e6962f7963	order.view	View sales orders	sales	2026-08-13 10:26:36.042	2026-08-13 10:26:36.042
eb768160-b748-4a17-bd4a-1b13cf3df295	order.create	Create sales orders	sales	2026-08-13 10:26:36.044	2026-08-13 10:26:36.044
45409277-0a3c-4e81-a8d4-499dd4ae74e1	order.update	Update sales orders	sales	2026-08-13 10:26:36.046	2026-08-13 10:26:36.046
d69f6d06-9c72-42ca-a59f-55c42595fdfe	order.delete	Delete sales orders	sales	2026-08-13 10:26:36.048	2026-08-13 10:26:36.048
4791ccf4-5773-475d-915d-9cd5461f7070	order.manage	Manage sales orders	sales	2026-08-13 10:26:36.049	2026-08-13 10:26:36.049
aba32ec8-1169-4de0-b27b-8fa34b8ca330	invoice.view	View invoices	sales	2026-08-13 10:26:36.051	2026-08-13 10:26:36.051
2b37ba1d-ec41-40f2-80ca-d49e2b934076	invoice.create	Create invoices	sales	2026-08-13 10:26:36.053	2026-08-13 10:26:36.053
b86e9c32-e24d-46a5-b979-7598885353d0	invoice.update	Update invoices	sales	2026-08-13 10:26:36.055	2026-08-13 10:26:36.055
4734bdb7-a1ad-48a2-ba42-460e421fc4a7	invoice.delete	Delete invoices	sales	2026-08-13 10:26:36.058	2026-08-13 10:26:36.058
76d4dcd3-aa22-4c45-8453-9802ce424a13	invoice.manage	Manage invoices	sales	2026-08-13 10:26:36.06	2026-08-13 10:26:36.06
282b901e-d7c0-404b-a8a9-e666c42260ea	payment.view	View payments	sales	2026-08-13 10:26:36.062	2026-08-13 10:26:36.062
4d49a6ec-3f16-4adf-8d1c-a4ab0055a65c	payment.create	Create payments	sales	2026-08-13 10:26:36.064	2026-08-13 10:26:36.064
43a3adb5-5920-4959-888e-90239022916d	payment.update	Update payments	sales	2026-08-13 10:26:36.065	2026-08-13 10:26:36.065
ee23bc51-b274-4290-8b32-ed2e6e0ccc17	payment.delete	Delete payments	sales	2026-08-13 10:26:36.067	2026-08-13 10:26:36.067
c8f1192a-4b13-4350-8bc7-28116d101995	payment.manage	Manage payments	sales	2026-08-13 10:26:36.069	2026-08-13 10:26:36.069
0a0b0cdd-fd82-4ef6-a1cf-655948ef51bc	purchase.dashboard.view	View the purchase dashboard	purchase	2026-08-13 10:26:36.07	2026-08-13 10:26:36.07
39b55d59-9237-4013-bcca-855cf93bf761	vendor.view	View vendors	purchase	2026-08-13 10:26:36.073	2026-08-13 10:26:36.073
3b36fdb1-9f6f-459b-9f8e-1a8d395f1510	vendor.create	Create vendors	purchase	2026-08-13 10:26:36.075	2026-08-13 10:26:36.075
6de2b06e-f2d1-404d-bd30-db5cbe7fc2d8	vendor.update	Update vendors	purchase	2026-08-13 10:26:36.077	2026-08-13 10:26:36.077
51781f08-1dcc-4b91-8184-acf1b326224f	vendor.delete	Delete vendors	purchase	2026-08-13 10:26:36.079	2026-08-13 10:26:36.079
87634808-2fe0-499f-ac00-753392fae621	vendor.manage	Manage vendors	purchase	2026-08-13 10:26:36.081	2026-08-13 10:26:36.081
ae43b00e-d474-447d-b805-f4249d6beb93	purchase_order.view	View purchase orders	purchase	2026-08-13 10:26:36.083	2026-08-13 10:26:36.083
43fdd5d4-e6cf-42ad-854c-13f2912c8d9c	purchase_order.create	Create purchase orders	purchase	2026-08-13 10:26:36.084	2026-08-13 10:26:36.084
309c5329-e3c2-49a6-a319-295b4cf1fdd2	purchase_order.update	Update purchase orders	purchase	2026-08-13 10:26:36.088	2026-08-13 10:26:36.088
03f04fd9-9d9f-4541-ac2b-6ba47dc81aa6	purchase_order.delete	Delete purchase orders	purchase	2026-08-13 10:26:36.091	2026-08-13 10:26:36.091
98d49040-b7ab-495b-88f6-99aa2b9497c0	purchase_order.manage	Manage purchase orders	purchase	2026-08-13 10:26:36.093	2026-08-13 10:26:36.093
a891e2e0-bbca-4a15-a77b-a6ea06939124	bill.view	View vendor bills	purchase	2026-08-13 10:26:36.095	2026-08-13 10:26:36.095
461cc60d-a00e-425f-83cd-730b10ed5834	bill.create	Create vendor bills	purchase	2026-08-13 10:26:36.096	2026-08-13 10:26:36.096
977f3b88-f650-4a31-b0fd-ab34ba2327f6	bill.update	Update vendor bills	purchase	2026-08-13 10:26:36.098	2026-08-13 10:26:36.098
2c450b68-cb91-4930-972d-3f0e26d0636a	bill.delete	Delete vendor bills	purchase	2026-08-13 10:26:36.1	2026-08-13 10:26:36.1
f5bcbf0d-3c7a-4c16-8391-4efcab32f294	bill.manage	Manage vendor bills	purchase	2026-08-13 10:26:36.102	2026-08-13 10:26:36.102
7956cc79-cd8b-4949-bd06-a0a14675cf40	product.view	View products	inventory	2026-08-13 10:26:36.104	2026-08-13 10:26:36.104
affcae94-353c-4a6c-854b-57ce920316a6	product.create	Create products	inventory	2026-08-13 10:26:36.106	2026-08-13 10:26:36.106
14a3232c-5b2c-492c-85be-fc574b7da396	product.update	Update products	inventory	2026-08-13 10:26:36.108	2026-08-13 10:26:36.108
de209095-fe4e-47f4-bed4-f33520b66d75	product.delete	Delete products	inventory	2026-08-13 10:26:36.11	2026-08-13 10:26:36.11
d8abdc7c-ae2d-45a9-8729-c8a307c1b7a0	product.manage	Manage products	inventory	2026-08-13 10:26:36.112	2026-08-13 10:26:36.112
eb3ebedf-80e9-45b0-a1d8-075c3b314143	stock.view	View stock levels and movements	inventory	2026-08-13 10:26:36.114	2026-08-13 10:26:36.114
6e983bc3-d99a-4f1c-97ae-95a63569ecf7	stock.manage	Adjust stock and manage warehouses	inventory	2026-08-13 10:26:36.115	2026-08-13 10:26:36.115
226cd287-0c90-43e4-bf01-db2874b67dc8	support.dashboard.view	View the support dashboard	support	2026-08-13 10:26:36.117	2026-08-13 10:26:36.117
bfc17182-9433-4e6b-8809-c1ea5c5c1c17	ticket.view	View tickets	support	2026-08-13 10:26:36.119	2026-08-13 10:26:36.119
f3625332-2a4d-40fb-ae58-cd2e175ce0da	ticket.create	Create tickets	support	2026-08-13 10:26:36.12	2026-08-13 10:26:36.12
d224247b-4ead-4547-9fc0-9efb7cf2f17b	ticket.update	Update tickets	support	2026-08-13 10:26:36.122	2026-08-13 10:26:36.122
447ea7f3-e1f0-4b54-95cb-5b7deb6c4c1a	ticket.delete	Delete tickets	support	2026-08-13 10:26:36.125	2026-08-13 10:26:36.125
85fc959d-b38d-4d9f-9e98-16028d2baa62	ticket.manage	Manage tickets	support	2026-08-13 10:26:36.127	2026-08-13 10:26:36.127
db26109d-5ed7-48ba-bb64-07dca97f9eca	ticket.assign	Assign tickets	support	2026-08-13 10:26:36.129	2026-08-13 10:26:36.129
2f4c5f9c-babe-4c97-b14f-e2fdaa674ec5	support_category.view	View support categories	support	2026-08-13 10:26:36.13	2026-08-13 10:26:36.13
5e6a7f9f-c5ee-4d7a-b84a-70f6eac2abad	support_category.manage	Manage support categories	support	2026-08-13 10:26:36.132	2026-08-13 10:26:36.132
5dec1ef1-643b-4ac4-98a0-d6dc35641c16	finance.view	View the finance dashboard	finance	2026-08-13 10:26:36.134	2026-08-13 10:26:36.134
4ef5dbc1-f6bd-413d-b72b-612bb99aba69	finance.manage	Manage finance settings	finance	2026-08-13 10:26:36.135	2026-08-13 10:26:36.135
e9ce5016-4aeb-4f3b-99a0-2ab13214c280	expense.view	View expenses	finance	2026-08-13 10:26:36.137	2026-08-13 10:26:36.137
e20e47c0-801b-491b-9135-d94e3f658f7a	expense.create	Create expenses	finance	2026-08-13 10:26:36.139	2026-08-13 10:26:36.139
dda05169-6f95-4135-8a40-67804caf1ebe	expense.update	Update expenses	finance	2026-08-13 10:26:36.142	2026-08-13 10:26:36.142
a5672841-99a1-4e0c-951c-411251e5595e	expense.delete	Delete expenses	finance	2026-08-13 10:26:36.144	2026-08-13 10:26:36.144
cf1a8bba-0d32-4361-8e13-ea0ec51fb73e	expense.approve	Approve expenses	finance	2026-08-13 10:26:36.146	2026-08-13 10:26:36.146
83384f22-c47e-417b-a10e-2ba3ccbf1868	ledger.view	View the ledger	finance	2026-08-13 10:26:36.148	2026-08-13 10:26:36.148
81255e63-e229-4239-9b01-4a0d797bbb32	ledger.create	Create ledger entries	finance	2026-08-13 10:26:36.149	2026-08-13 10:26:36.149
dd11bc1b-4016-4039-b808-1573e938896d	categories.view	View expense categories	finance	2026-08-13 10:26:36.151	2026-08-13 10:26:36.151
f14ff063-0e75-4e13-9e17-dd99d879e3fc	categories.manage	Manage expense categories	finance	2026-08-13 10:26:36.152	2026-08-13 10:26:36.152
44349ee5-f94a-41dd-bdf7-feb6d3b2370b	reports.sales	View the sales report	reports	2026-08-13 10:26:36.154	2026-08-13 10:26:36.154
7048ca83-11e5-4b33-9f31-42e8db87a506	reports.purchase	View the purchase report	reports	2026-08-13 10:26:36.157	2026-08-13 10:26:36.157
7454c82f-c3d6-4dd4-9999-e5f38c892474	reports.stock	View the stock report	reports	2026-08-13 10:26:36.159	2026-08-13 10:26:36.159
e725a705-ea0d-49b5-954c-4abd88a2ee81	reports.finance	View the finance report	reports	2026-08-13 10:26:36.16	2026-08-13 10:26:36.16
137f97f5-c454-4138-b00b-54fa6f0f03cc	role.view	View roles	system	2026-08-13 10:26:36.162	2026-08-13 10:26:36.162
772d4f18-9cb8-4130-9086-6d10c829f8d6	role.manage	Create, edit and delete roles	system	2026-08-13 10:26:36.164	2026-08-13 10:26:36.164
dd51d936-da16-4828-9205-468f3ba93806	permission.view	View permissions	system	2026-08-13 10:26:36.165	2026-08-13 10:26:36.165
f6a219e8-65f0-4d08-b86f-ef117ed0559b	permission.manage	Create, edit and delete permissions	system	2026-08-13 10:26:36.167	2026-08-13 10:26:36.167
56649c00-88d4-4f81-a534-90ebc886db1b	settings.view	View system settings	system	2026-08-13 10:26:36.168	2026-08-13 10:26:36.168
70fedff1-594a-41a4-b3e7-682bd1ea87f8	settings.manage	Change system settings	system	2026-08-13 10:26:36.17	2026-08-13 10:26:36.17
ae7c8dfd-cc0c-4c9c-894a-f68f04fcbddf	audit.view	View the activity / audit log of all users	system	2026-08-13 10:26:36.171	2026-08-13 10:26:36.171
8fc8fcc4-2fbd-4efa-8d98-e5d08373ef1a	location.view	View locations	system	2026-08-13 10:26:36.175	2026-08-13 10:26:36.175
3a79c704-b3fc-4e8d-84ef-9dd89da212fd	location.manage	Manage locations	system	2026-08-13 10:26:36.176	2026-08-13 10:26:36.176
\.


--
-- Data for Name: purchase_order_items; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.purchase_order_items (id, "purchaseOrderId", "productId", "productName", description, quantity, "receivedQuantity", "unitPrice", "taxPercent", "taxAmount", "discountType", "discountValue", "discountAmount", "totalAmount", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: purchase_orders; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.purchase_orders (id, number, "vendorId", "vendorName", "issueDate", "deliveryDate", "expectedDelivery", currency, subtotal, "taxAmount", "discountType", "discountValue", "discountAmount", "totalAmount", status, notes, terms, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: quotations; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.quotations (id, number, "customerId", "customerName", title, "issueDate", "validUntil", subtotal, discount, "discountType", "discountValue", "taxAmount", "totalAmount", status, items, notes, terms, "createdAt", "updatedAt") FROM stdin;
53be591f-e0e6-441c-bfeb-9be00b475b85	QT-2026-001	35372a46-2c66-4d44-9338-6a796e55350a	TechFlow Solutions	Project Proposal: TechFlow Solutions Expansion	2026-08-12 09:16:55.91	2026-08-26 09:16:55.91	2000	0	Fixed	0	200	2200	Sent	[{"id": "1", "total": 660, "quantity": 1, "unitPrice": 600, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 1540, "quantity": 1, "unitPrice": 1400, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.913	2026-08-12 09:16:55.913
d55008d5-9d1b-46c2-974c-41963407f6b4	QT-2026-002	baf383f2-5799-4f37-befc-e594aec33820	Nexa Logistics	Project Proposal: Nexa Logistics Expansion	2026-08-12 09:16:55.915	2026-08-26 09:16:55.915	4000	0	Fixed	0	400	4400	Accepted	[{"id": "1", "total": 1320, "quantity": 1, "unitPrice": 1200, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 3080, "quantity": 1, "unitPrice": 2800, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.917	2026-08-12 09:16:55.917
2fafa17f-5e6f-488d-b536-cacbe472b759	QT-2026-003	4e18f00f-3333-4fe1-98a0-be1ee230f05f	Global Trade Corp	Project Proposal: Global Trade Corp Expansion	2026-08-12 09:16:55.919	2026-08-26 09:16:55.919	6000	0	Fixed	0	600	6600	Rejected	[{"id": "1", "total": 1980, "quantity": 1, "unitPrice": 1800, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 4620, "quantity": 1, "unitPrice": 4200, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.921	2026-08-12 09:16:55.921
4439e5a4-930f-483c-9817-7dc2929cebdd	QT-2026-004	35372a46-2c66-4d44-9338-6a796e55350a	TechFlow Solutions	Project Proposal: TechFlow Solutions Expansion	2026-08-12 09:16:55.922	2026-08-26 09:16:55.922	8000	0	Fixed	0	800	8800	Expired	[{"id": "1", "total": 2640, "quantity": 1, "unitPrice": 2400, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 6160.000000000001, "quantity": 1, "unitPrice": 5600, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.923	2026-08-12 09:16:55.923
7e595d04-9501-46ab-aa3a-de4bbd9c053b	QT-2026-005	baf383f2-5799-4f37-befc-e594aec33820	Nexa Logistics	Project Proposal: Nexa Logistics Expansion	2026-08-12 09:16:55.924	2026-08-26 09:16:55.924	10000	0	Fixed	0	1000	11000	Draft	[{"id": "1", "total": 3300, "quantity": 1, "unitPrice": 3000, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 7700.000000000001, "quantity": 1, "unitPrice": 7000, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.926	2026-08-12 09:16:55.926
ad985396-e3d4-428e-8852-b350d6c3e759	QT-2026-006	4e18f00f-3333-4fe1-98a0-be1ee230f05f	Global Trade Corp	Project Proposal: Global Trade Corp Expansion	2026-08-12 09:16:55.927	2026-08-26 09:16:55.927	12000	0	Fixed	0	1200	13200	Sent	[{"id": "1", "total": 3960, "quantity": 1, "unitPrice": 3600, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 9240, "quantity": 1, "unitPrice": 8400, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.928	2026-08-12 09:16:55.928
14e4ddd7-26ae-46c5-9b58-473833c2a619	QT-2026-007	35372a46-2c66-4d44-9338-6a796e55350a	TechFlow Solutions	Project Proposal: TechFlow Solutions Expansion	2026-08-12 09:16:55.929	2026-08-26 09:16:55.929	14000	0	Fixed	0	1400	15400	Accepted	[{"id": "1", "total": 4620, "quantity": 1, "unitPrice": 4200, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 10780, "quantity": 1, "unitPrice": 9800, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.93	2026-08-12 09:16:55.93
eddbc517-0196-4a36-b6e4-9319745f2dae	QT-2026-008	baf383f2-5799-4f37-befc-e594aec33820	Nexa Logistics	Project Proposal: Nexa Logistics Expansion	2026-08-12 09:16:55.931	2026-08-26 09:16:55.931	16000	0	Fixed	0	1600	17600	Rejected	[{"id": "1", "total": 5280, "quantity": 1, "unitPrice": 4800, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 12320, "quantity": 1, "unitPrice": 11200, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.933	2026-08-12 09:16:55.933
73b1b378-1979-411e-b78f-e95270369a4c	QT-2026-009	4e18f00f-3333-4fe1-98a0-be1ee230f05f	Global Trade Corp	Project Proposal: Global Trade Corp Expansion	2026-08-12 09:16:55.935	2026-08-26 09:16:55.935	18000	0	Fixed	0	1800	19800	Expired	[{"id": "1", "total": 5940.000000000001, "quantity": 1, "unitPrice": 5400, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 13860, "quantity": 1, "unitPrice": 12600, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.936	2026-08-12 09:16:55.936
2ccb1627-8a40-4f62-b0be-a5ca2221ac09	QT-2026-010	35372a46-2c66-4d44-9338-6a796e55350a	TechFlow Solutions	Project Proposal: TechFlow Solutions Expansion	2026-08-12 09:16:55.937	2026-08-26 09:16:55.937	20000	0	Fixed	0	2000	22000	Draft	[{"id": "1", "total": 6600.000000000001, "quantity": 1, "unitPrice": 6000, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 15400, "quantity": 1, "unitPrice": 14000, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.939	2026-08-12 09:16:55.939
35cdf673-be0b-42e3-a11e-155a2211280f	QT-2026-011	baf383f2-5799-4f37-befc-e594aec33820	Nexa Logistics	Project Proposal: Nexa Logistics Expansion	2026-08-12 09:16:55.94	2026-08-26 09:16:55.94	22000	0	Fixed	0	2200	24200	Sent	[{"id": "1", "total": 7260.000000000001, "quantity": 1, "unitPrice": 6600, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 16940, "quantity": 1, "unitPrice": 15400, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.941	2026-08-12 09:16:55.941
802d3aea-a394-4762-b7f4-9a45e648c108	QT-2026-012	4e18f00f-3333-4fe1-98a0-be1ee230f05f	Global Trade Corp	Project Proposal: Global Trade Corp Expansion	2026-08-12 09:16:55.943	2026-08-26 09:16:55.943	24000	0	Fixed	0	2400	26400	Accepted	[{"id": "1", "total": 7920.000000000001, "quantity": 1, "unitPrice": 7200, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 18480, "quantity": 1, "unitPrice": 16800, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.945	2026-08-12 09:16:55.945
7d0c56fa-5511-4fbf-8fc8-a40911b80eec	QT-2026-013	35372a46-2c66-4d44-9338-6a796e55350a	TechFlow Solutions	Project Proposal: TechFlow Solutions Expansion	2026-08-12 09:16:55.945	2026-08-26 09:16:55.945	26000	0	Fixed	0	2600	28600	Rejected	[{"id": "1", "total": 8580, "quantity": 1, "unitPrice": 7800, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 20020, "quantity": 1, "unitPrice": 18200, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.947	2026-08-12 09:16:55.947
73701cc2-5ddc-415b-b028-0085054b31ea	QT-2026-014	baf383f2-5799-4f37-befc-e594aec33820	Nexa Logistics	Project Proposal: Nexa Logistics Expansion	2026-08-12 09:16:55.948	2026-08-26 09:16:55.948	28000	0	Fixed	0	2800	30800	Expired	[{"id": "1", "total": 9240, "quantity": 1, "unitPrice": 8400, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 21560, "quantity": 1, "unitPrice": 19600, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.949	2026-08-12 09:16:55.949
0ce2b888-5d91-45c0-a9bc-5624ae294f06	QT-2026-015	4e18f00f-3333-4fe1-98a0-be1ee230f05f	Global Trade Corp	Project Proposal: Global Trade Corp Expansion	2026-08-12 09:16:55.952	2026-08-26 09:16:55.952	30000	0	Fixed	0	3000	33000	Draft	[{"id": "1", "total": 9900, "quantity": 1, "unitPrice": 9000, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 23100, "quantity": 1, "unitPrice": 21000, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.953	2026-08-12 09:16:55.953
02c2c04c-9ab8-4921-867e-78c153cf1a92	QT-2026-016	35372a46-2c66-4d44-9338-6a796e55350a	TechFlow Solutions	Project Proposal: TechFlow Solutions Expansion	2026-08-12 09:16:55.955	2026-08-26 09:16:55.955	32000	0	Fixed	0	3200	35200	Sent	[{"id": "1", "total": 10560, "quantity": 1, "unitPrice": 9600, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 24640, "quantity": 1, "unitPrice": 22400, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.956	2026-08-12 09:16:55.956
3370f2e5-8db4-4ba0-8ce4-dc1fd34d4cc5	QT-2026-017	baf383f2-5799-4f37-befc-e594aec33820	Nexa Logistics	Project Proposal: Nexa Logistics Expansion	2026-08-12 09:16:55.958	2026-08-26 09:16:55.958	34000	0	Fixed	0	3400	37400	Accepted	[{"id": "1", "total": 11220, "quantity": 1, "unitPrice": 10200, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 26180, "quantity": 1, "unitPrice": 23800, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.959	2026-08-12 09:16:55.959
19e0327e-7c38-4b3a-895c-ed724026e7fc	QT-2026-018	4e18f00f-3333-4fe1-98a0-be1ee230f05f	Global Trade Corp	Project Proposal: Global Trade Corp Expansion	2026-08-12 09:16:55.96	2026-08-26 09:16:55.96	36000	0	Fixed	0	3600	39600	Rejected	[{"id": "1", "total": 11880, "quantity": 1, "unitPrice": 10800, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 27720, "quantity": 1, "unitPrice": 25200, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.961	2026-08-12 09:16:55.961
c70b16fe-92f7-4b83-95c1-2e133ae70104	QT-2026-019	35372a46-2c66-4d44-9338-6a796e55350a	TechFlow Solutions	Project Proposal: TechFlow Solutions Expansion	2026-08-12 09:16:55.963	2026-08-26 09:16:55.963	38000	0	Fixed	0	3800	41800	Expired	[{"id": "1", "total": 12540, "quantity": 1, "unitPrice": 11400, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 29260, "quantity": 1, "unitPrice": 26600, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.964	2026-08-12 09:16:55.964
8c825bad-83ad-4acb-a07b-76e5a98114ad	QT-2026-020	baf383f2-5799-4f37-befc-e594aec33820	Nexa Logistics	Project Proposal: Nexa Logistics Expansion	2026-08-12 09:16:55.965	2026-08-26 09:16:55.965	40000	0	Fixed	0	4000	44000	Draft	[{"id": "1", "total": 13200, "quantity": 1, "unitPrice": 12000, "taxPercent": 10, "description": "Solution Design & Consulting", "discountPercent": 0}, {"id": "2", "total": 30800, "quantity": 1, "unitPrice": 28000, "taxPercent": 10, "description": "Software Implementation", "discountPercent": 0}]	Thank you for the opportunity to propose our solutions.	1. 50% Advance payment required. 2. Project timeline is 8 weeks.	2026-08-12 09:16:55.966	2026-08-12 09:16:55.966
\.


--
-- Data for Name: role_permissions; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.role_permissions (id, "roleId", "permissionId") FROM stdin;
abbce432-da2e-48e5-ba3a-8cb1961a28ec	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	398cfb87-2ad0-4324-8545-2b4ee36dcd3f
6885acc7-b327-4331-b395-1c65ddd2164b	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	19e0ffad-a379-4fdc-a1e9-5e6e5a5d62a4
20b24d38-0805-4cb4-b07d-c234c1aac50d	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	8a465933-6add-4d9f-92a8-54f7270397ee
198a8bbf-b270-4f97-bf4c-3e1c7dee38ee	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	fd55a2c8-8b63-4cf4-aae9-088cb17088bf
06a2d901-3f01-4eba-9ef0-1d2c4a9d2d20	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	914031a6-8e6e-4e1a-8d63-26a74d68b92a
334404ca-d38c-481a-b4f0-a90831f47d42	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	3e430b84-5a30-4584-9137-0a59d1ebba23
9ee01ff5-5a0a-4f7c-81c9-a149fd61de9a	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	29aff45c-6625-4a1d-9f15-70c938bac3d4
535d6b99-8237-4ca2-a7f1-fcaeb3f41fd0	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	1787f532-83cd-4599-a6e1-ac1f710c22da
8d4cb272-7680-4a47-a0bc-9287ce97d869	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	b59a48b9-7142-428d-a90b-d22ba757a48a
04b33b9c-1cb5-4c09-af50-b33187d668b7	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	fee93a14-7849-4696-a4da-95d0d8bb9565
cd7bd27e-40d2-412f-a491-470dd74bb49d	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	86238b4f-585e-4f20-8668-0b60cd5ebbfc
291eaaf1-0514-460d-ba08-a244fd37930f	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	5c894e51-830b-4f8c-9bf1-37eb89251f2a
fb1cb8de-7c02-4fc3-b6f3-f005a05d8abb	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	4ca20a27-86ac-4112-9440-cec22db29868
b8fa6ab0-eb55-497b-851c-3761bdb2c3a2	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	a07a0d87-c1a0-46c0-93ff-7d727c311c5f
3c33d06d-f92d-4f11-beda-5b4911ea8298	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	5c6d6a36-cc01-4026-8b87-f7995862956c
322d7644-2cdf-4da3-af64-cd9768f492c9	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	748e4f29-9698-407e-8db1-50eb661aff5c
6c34e151-5cb6-4529-8e97-e4000eb60d5a	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	ea2a3b9c-ad11-421e-a170-d00cb83b9516
f5c93455-1232-4891-8f44-9a34797a1814	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	752754a5-5b6c-4ade-94a2-340a931626f0
d24fad08-d1df-4e9c-8b30-30f4e93ebd97	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	4c5a9453-0c71-49a4-98e9-17ec7897abc9
dd3104dd-990c-4d92-9f9e-adbfd3fba5fa	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	168fc918-cc75-432a-887b-ee1c5bcaf349
af295cfc-9964-4469-b820-5702fbbaab93	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	69753b9f-2f90-4b52-a78d-1c64a31dd2db
a6f63963-1ae6-4a71-ac87-ff4dc1e87a83	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	3985ce19-d0f5-42ff-8817-44ee924508ad
0b91169a-b261-4a96-9b48-0953129d46d6	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	ff802a5f-a0e8-4272-89ef-7c7c0645aa33
91207224-0f65-4664-bda2-28f67114e9fd	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	f4a2077e-79f8-43ac-b90e-fb338f5c9542
df1c9588-db1a-4c0a-b4b7-0250f21aae6f	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	91c63439-a681-4bf6-8f0c-54b4698a821d
eb53e73f-4f68-4a8a-976f-595b95d08d70	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	1480f276-be87-4fc4-bb0f-226d116967f4
7bdb299a-ba8c-4d77-9d22-33d29bb0241b	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	e3c7c72f-68d8-4cda-bb08-f34313e36e2e
f6a7d8f4-2642-44bb-b39a-dccbc24d7f9c	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	901e59eb-4b11-405f-b4d0-7383b967eb8a
c94fbcc2-faba-47e7-8427-974edcebf4a7	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	4c32afef-ca21-4a21-90a4-32688993aeec
288b6d74-c628-4dff-bf83-e81cce36496e	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	52a64330-3458-47ef-adaf-235a29dfc7b8
c4e6e9d7-85e2-4a98-afeb-ab6297cf8dbc	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	18501824-c698-423c-94fd-1d4e559af6a8
a5486289-2887-4b0d-a4d4-505ae46ac5a3	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	988e3b4c-fffd-4135-9560-53adff9d9d58
4d5ef752-6cff-4148-aed0-a8eb118f15a2	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	4dc7fdec-a1b5-462c-84e2-06977b1322ec
15222ac5-ce5e-4feb-bdc7-637a44dcd2d3	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	9bc0088d-3a49-4341-a3b4-ec95ddabc1b1
83890c5c-de6b-4ee6-bb2d-fdd5636b2de6	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	d8020db3-8333-46f3-85c5-a537c11fb093
6ea41b75-8b60-4b6e-b0e6-bf5bf91f7364	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	41e0c2cb-3192-4b3b-9a90-9e7688958643
fbfeea32-1fae-4c92-840d-b98dfab157ad	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	32ff96b9-7d94-497e-9ac0-2c13968210f2
0a6d860f-78e6-48a5-bc27-713b76e3da64	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	c0193e14-fcb8-44f4-839f-8e7cc6b86a87
2ff8f36a-dea2-4863-998e-3799802ad228	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	cba6eeca-aa45-48fe-94d6-25a210e76100
a2442ea7-aacd-4a89-a38f-45f18ccc3534	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	39bcd06c-cd8b-4a62-b3e8-f583e1417cf9
9b2eb669-a485-4957-a4be-ac72d3f5e3a7	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	0ae04438-f1ca-43b9-80bb-094b5065b75e
fea80a54-8a97-4fb0-9b1b-4b68a9153565	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	9c4bd848-63da-4595-b9b7-2bf21034fc2e
6ceff93c-b76b-44a2-9514-82fe7b451993	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	53730649-1bb4-4dc0-aabc-416cbde61e30
fc939453-16e6-474a-86ba-f851c31aaea1	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	7c878b77-ac08-4375-8ba5-2339d4ab274b
745d6724-c145-47e5-b54f-1c64af791991	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	a6119c05-1058-46e0-a0c4-e1881d7d889e
a1582a72-7e4a-41e1-b414-78b88af91655	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	1d802625-1ccd-4953-b35c-41e6962f7963
06f1fdbb-3631-47ef-a2de-c0ad2ef3e1ac	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	eb768160-b748-4a17-bd4a-1b13cf3df295
9a785cd1-ab23-43ac-8821-3a97dd3e6dd2	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	45409277-0a3c-4e81-a8d4-499dd4ae74e1
9fc1309a-3e9f-4954-8fa9-6af16cbac936	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	d69f6d06-9c72-42ca-a59f-55c42595fdfe
019ad362-52b0-4ee6-817f-e1367e529bb8	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	4791ccf4-5773-475d-915d-9cd5461f7070
c323fdd6-82c0-4535-91af-6c8d430cb263	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	aba32ec8-1169-4de0-b27b-8fa34b8ca330
5df2b2dd-bfd6-464c-9c5f-2189ec440842	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	2b37ba1d-ec41-40f2-80ca-d49e2b934076
2c127fbf-2225-411c-a625-45f9c3b2f36e	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	b86e9c32-e24d-46a5-b979-7598885353d0
79a74e5f-47a0-490e-85e3-b0847f2b0c0d	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	4734bdb7-a1ad-48a2-ba42-460e421fc4a7
b9bed158-07f8-49dc-89ed-3c5762ac1699	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	76d4dcd3-aa22-4c45-8453-9802ce424a13
1d506993-db0e-48ad-a8c7-c244c299284a	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	282b901e-d7c0-404b-a8a9-e666c42260ea
a5489360-5ec0-48a4-8bb5-066e785ad050	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	4d49a6ec-3f16-4adf-8d1c-a4ab0055a65c
1caca91c-f0b0-4e1c-a581-c904842e01f5	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	43a3adb5-5920-4959-888e-90239022916d
47d36a4f-ddb3-4296-bf86-677cc7fd8fdf	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	ee23bc51-b274-4290-8b32-ed2e6e0ccc17
de472fb0-4174-4bab-a1a0-9d0d29b3bb78	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	c8f1192a-4b13-4350-8bc7-28116d101995
d5748590-a0c6-4e1b-8e80-44879cebf037	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	0a0b0cdd-fd82-4ef6-a1cf-655948ef51bc
e27ea2f2-5d9f-4f9e-ab58-f6b08cf1d170	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	39b55d59-9237-4013-bcca-855cf93bf761
3ebdc903-176e-4e58-8d7c-628939e7c8c6	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	3b36fdb1-9f6f-459b-9f8e-1a8d395f1510
4441d3f6-ea49-43b4-84ab-f2107e2ca51b	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	6de2b06e-f2d1-404d-bd30-db5cbe7fc2d8
663d5846-dea8-4beb-bd6c-922c6c5a545e	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	51781f08-1dcc-4b91-8184-acf1b326224f
1d114291-5166-4a65-963c-81922c73fd24	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	87634808-2fe0-499f-ac00-753392fae621
cad83b20-a2a6-4efa-89c4-ee76896ef449	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	ae43b00e-d474-447d-b805-f4249d6beb93
7e5e6d42-f354-4e2a-95d9-c8679dcb135c	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	43fdd5d4-e6cf-42ad-854c-13f2912c8d9c
38dfc3fe-8b7b-408a-80c5-af8b44352a88	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	309c5329-e3c2-49a6-a319-295b4cf1fdd2
1783549b-e5e4-435f-a79d-8736abf131c6	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	03f04fd9-9d9f-4541-ac2b-6ba47dc81aa6
842fc8fc-f3d3-4ce8-887d-1243a7d01b1f	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	98d49040-b7ab-495b-88f6-99aa2b9497c0
af967b86-c6db-4477-9a71-13af3fd14851	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	a891e2e0-bbca-4a15-a77b-a6ea06939124
4a6d8437-d215-4a3a-890b-293ab736af70	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	461cc60d-a00e-425f-83cd-730b10ed5834
b1ccd0ed-54ab-4338-b2d6-c0c29b8aa5b2	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	977f3b88-f650-4a31-b0fd-ab34ba2327f6
6cbcf9ab-68fd-4cd5-b818-776921babe07	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	2c450b68-cb91-4930-972d-3f0e26d0636a
5b432360-4467-4647-8f61-36694e4ce222	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	f5bcbf0d-3c7a-4c16-8391-4efcab32f294
d0488e69-cf69-4658-b468-9c6c2ab2a9bc	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	7956cc79-cd8b-4949-bd06-a0a14675cf40
80704814-3cee-44b3-8a0c-f1e57285d0b8	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	affcae94-353c-4a6c-854b-57ce920316a6
d1dcead7-20de-4bb8-8d2a-edb7a726dea9	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	14a3232c-5b2c-492c-85be-fc574b7da396
fed3a3fc-916c-45cd-89a4-792d038b66e3	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	de209095-fe4e-47f4-bed4-f33520b66d75
4bd8a1c6-9427-41a6-8595-41fa6f8e4d6b	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	d8abdc7c-ae2d-45a9-8729-c8a307c1b7a0
4115715d-fcab-4d98-afdb-8c41fa37ade2	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	eb3ebedf-80e9-45b0-a1d8-075c3b314143
80d728e0-a592-443e-a447-2c1b05fe5511	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	6e983bc3-d99a-4f1c-97ae-95a63569ecf7
f5e6e07b-ca98-4c6b-a21a-984014911bbf	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	226cd287-0c90-43e4-bf01-db2874b67dc8
552b63c2-36c7-4b9b-a928-94c4cabdc754	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	bfc17182-9433-4e6b-8809-c1ea5c5c1c17
60b46a88-5074-4654-b1d7-9a3388dc5e0f	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	f3625332-2a4d-40fb-ae58-cd2e175ce0da
ef4dca98-6a30-46fa-a6f1-abd980651ea4	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	d224247b-4ead-4547-9fc0-9efb7cf2f17b
aa9a531b-0711-4009-8260-d8c3e9d2f7ee	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	447ea7f3-e1f0-4b54-95cb-5b7deb6c4c1a
53c7aea4-be45-4e38-aae3-ff32ff8caf21	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	85fc959d-b38d-4d9f-9e98-16028d2baa62
b041c6ac-d7a3-47da-8870-160ce79a2e4a	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	db26109d-5ed7-48ba-bb64-07dca97f9eca
49c1fad9-fab9-4a3c-8384-5a7820e56068	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	2f4c5f9c-babe-4c97-b14f-e2fdaa674ec5
c9d6601b-f0b5-429a-855b-07c40229dc5d	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	5e6a7f9f-c5ee-4d7a-b84a-70f6eac2abad
f8960120-d46f-4dc0-8636-602a5aff554c	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	5dec1ef1-643b-4ac4-98a0-d6dc35641c16
3cb70856-09f8-43a5-8c3e-bc01a3c4ca3d	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	4ef5dbc1-f6bd-413d-b72b-612bb99aba69
9c4721e5-d1b5-4509-a875-30f6ab80fa2d	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	e9ce5016-4aeb-4f3b-99a0-2ab13214c280
65b15ed6-d9fe-4c05-833d-d665a8b1c748	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	e20e47c0-801b-491b-9135-d94e3f658f7a
59528ad6-dd90-482b-93ce-df19899abdce	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	dda05169-6f95-4135-8a40-67804caf1ebe
b6c35771-64fb-480f-9c3d-20acb9df754b	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	a5672841-99a1-4e0c-951c-411251e5595e
c374c8a9-94ae-4489-a656-fa48b4ebba61	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	cf1a8bba-0d32-4361-8e13-ea0ec51fb73e
d56386ee-e397-4a01-af63-1c1d0a95f31f	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	83384f22-c47e-417b-a10e-2ba3ccbf1868
e6d8aec1-a868-4228-8693-14fdf0d0ffcd	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	81255e63-e229-4239-9b01-4a0d797bbb32
509aea5b-9bcf-4b3f-9895-90d261e3d7d2	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	dd11bc1b-4016-4039-b808-1573e938896d
6859c8c9-15b8-4b2d-99c7-1f8862a237ba	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	f14ff063-0e75-4e13-9e17-dd99d879e3fc
5ef11350-9d4b-48b1-91fa-b9ec312f2a8b	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	44349ee5-f94a-41dd-bdf7-feb6d3b2370b
5cc581b0-faee-4535-8fd1-f3fecea406e0	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	7048ca83-11e5-4b33-9f31-42e8db87a506
2b8ebd65-c70b-467c-b70a-aaf66c113928	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	7454c82f-c3d6-4dd4-9999-e5f38c892474
7a4357ac-f091-4b07-b8ed-9357325b1fca	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	e725a705-ea0d-49b5-954c-4abd88a2ee81
43d41cc6-70f9-423d-b459-010f1069f778	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	137f97f5-c454-4138-b00b-54fa6f0f03cc
8bec5856-7dc0-4586-9992-942d985665f4	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	772d4f18-9cb8-4130-9086-6d10c829f8d6
b2e3663e-a015-4540-b25b-a4df8024b30f	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	dd51d936-da16-4828-9205-468f3ba93806
2562572a-ac34-4722-91fb-b83f90a82f0e	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	f6a219e8-65f0-4d08-b86f-ef117ed0559b
519768e1-00cf-4503-a19b-1d520a0f0dd9	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	56649c00-88d4-4f81-a534-90ebc886db1b
64a4c26e-d524-4811-8094-432f290b8742	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	70fedff1-594a-41a4-b3e7-682bd1ea87f8
52b3fe36-3426-457f-a4d0-fc94d7bdb244	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	ae7c8dfd-cc0c-4c9c-894a-f68f04fcbddf
93498eef-bcb7-4dc9-8d8c-ae53a9ea4e85	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	8fc8fcc4-2fbd-4efa-8d98-e5d08373ef1a
3b5f4bb6-c117-4e86-b7b8-471cdbc9ace6	16dd264e-aec8-4aa2-89ee-97bde9eb76bb	3a79c704-b3fc-4e8d-84ef-9dd89da212fd
8800c893-d315-46fc-9b2e-ab0d47d5d9c0	df83012f-102d-4ffb-93d5-caeaeadfd14f	398cfb87-2ad0-4324-8545-2b4ee36dcd3f
6e0199cd-97a4-440e-bf71-f999781acfbf	df83012f-102d-4ffb-93d5-caeaeadfd14f	19e0ffad-a379-4fdc-a1e9-5e6e5a5d62a4
11c0486b-5082-4a1a-b105-b6e419d5a4e5	df83012f-102d-4ffb-93d5-caeaeadfd14f	8a465933-6add-4d9f-92a8-54f7270397ee
3f07b048-b850-423c-ab2c-cb97a5dfd618	df83012f-102d-4ffb-93d5-caeaeadfd14f	fd55a2c8-8b63-4cf4-aae9-088cb17088bf
1cb33e9c-3d8c-4e84-b5fd-564b0a5d597d	df83012f-102d-4ffb-93d5-caeaeadfd14f	914031a6-8e6e-4e1a-8d63-26a74d68b92a
1718add8-5e5b-4c1d-8bd4-a5afc2ad072d	df83012f-102d-4ffb-93d5-caeaeadfd14f	3e430b84-5a30-4584-9137-0a59d1ebba23
7166b98d-b916-41a7-b1c1-221651a2f233	df83012f-102d-4ffb-93d5-caeaeadfd14f	29aff45c-6625-4a1d-9f15-70c938bac3d4
8c96bc1c-3071-4cfb-9756-166f3354ee89	df83012f-102d-4ffb-93d5-caeaeadfd14f	1787f532-83cd-4599-a6e1-ac1f710c22da
5e52bd37-90de-49c5-aee2-d8e84077af07	df83012f-102d-4ffb-93d5-caeaeadfd14f	b59a48b9-7142-428d-a90b-d22ba757a48a
71bbc5a5-860f-4916-a837-cab5dda9c27c	df83012f-102d-4ffb-93d5-caeaeadfd14f	fee93a14-7849-4696-a4da-95d0d8bb9565
89137aaa-e6d7-4a8a-a4db-13eb8314e432	df83012f-102d-4ffb-93d5-caeaeadfd14f	86238b4f-585e-4f20-8668-0b60cd5ebbfc
cd7b1560-b70d-4f52-9fef-e452808a9d6f	df83012f-102d-4ffb-93d5-caeaeadfd14f	5c894e51-830b-4f8c-9bf1-37eb89251f2a
6d456beb-f5af-4427-b4ab-3353f27c195b	df83012f-102d-4ffb-93d5-caeaeadfd14f	4ca20a27-86ac-4112-9440-cec22db29868
dc8231f6-a5b3-40a2-ab14-ce2f8ec145f7	df83012f-102d-4ffb-93d5-caeaeadfd14f	a07a0d87-c1a0-46c0-93ff-7d727c311c5f
ff6600e4-7429-4f5e-989b-616f3464c248	df83012f-102d-4ffb-93d5-caeaeadfd14f	5c6d6a36-cc01-4026-8b87-f7995862956c
f334b4c3-c92c-4bfc-8a90-2bf9ef662f07	df83012f-102d-4ffb-93d5-caeaeadfd14f	748e4f29-9698-407e-8db1-50eb661aff5c
f350621e-0f36-4fbe-af3e-c574cd8ae1bc	df83012f-102d-4ffb-93d5-caeaeadfd14f	ea2a3b9c-ad11-421e-a170-d00cb83b9516
cf8a55ca-446d-4990-a50a-f04983e28158	df83012f-102d-4ffb-93d5-caeaeadfd14f	752754a5-5b6c-4ade-94a2-340a931626f0
2d29ed85-f8f1-4d39-b036-7787878b1972	df83012f-102d-4ffb-93d5-caeaeadfd14f	4c5a9453-0c71-49a4-98e9-17ec7897abc9
b37e0914-f171-4a7a-810b-77d370162087	df83012f-102d-4ffb-93d5-caeaeadfd14f	168fc918-cc75-432a-887b-ee1c5bcaf349
dbce49e8-7904-4a48-9d31-b9be6885e3f0	df83012f-102d-4ffb-93d5-caeaeadfd14f	69753b9f-2f90-4b52-a78d-1c64a31dd2db
aa78d99f-c87e-41e1-8802-7d6016ff8dfd	df83012f-102d-4ffb-93d5-caeaeadfd14f	3985ce19-d0f5-42ff-8817-44ee924508ad
880112d5-8f8a-4298-bb37-da93e56e6aac	df83012f-102d-4ffb-93d5-caeaeadfd14f	ff802a5f-a0e8-4272-89ef-7c7c0645aa33
6c6bfeae-e14f-40eb-9102-a5e8145b284a	df83012f-102d-4ffb-93d5-caeaeadfd14f	f4a2077e-79f8-43ac-b90e-fb338f5c9542
65b7c5a3-4626-4c58-88bc-e86abba34ae0	df83012f-102d-4ffb-93d5-caeaeadfd14f	91c63439-a681-4bf6-8f0c-54b4698a821d
9b6a3c38-8053-4727-babb-26bee4867b60	df83012f-102d-4ffb-93d5-caeaeadfd14f	1480f276-be87-4fc4-bb0f-226d116967f4
eefc5f50-3f24-4140-9666-58db97e35d96	df83012f-102d-4ffb-93d5-caeaeadfd14f	e3c7c72f-68d8-4cda-bb08-f34313e36e2e
cc346a00-6c0d-443f-8e69-7b7b2a80c476	df83012f-102d-4ffb-93d5-caeaeadfd14f	901e59eb-4b11-405f-b4d0-7383b967eb8a
2ef8dbfc-eab1-4c9f-9ec8-fd318a3733dd	df83012f-102d-4ffb-93d5-caeaeadfd14f	4c32afef-ca21-4a21-90a4-32688993aeec
72ebcc12-cf62-4890-a17b-eddd0928d0ee	df83012f-102d-4ffb-93d5-caeaeadfd14f	52a64330-3458-47ef-adaf-235a29dfc7b8
f013db2e-54eb-431a-b17a-975744526872	df83012f-102d-4ffb-93d5-caeaeadfd14f	18501824-c698-423c-94fd-1d4e559af6a8
f77bf139-a561-4a9b-8b48-aa4f751569a8	df83012f-102d-4ffb-93d5-caeaeadfd14f	988e3b4c-fffd-4135-9560-53adff9d9d58
af26cd7e-13f6-4c76-a687-0f731ad072ab	df83012f-102d-4ffb-93d5-caeaeadfd14f	4dc7fdec-a1b5-462c-84e2-06977b1322ec
92437895-0bdf-41ae-b785-f0887a6d5df2	df83012f-102d-4ffb-93d5-caeaeadfd14f	9bc0088d-3a49-4341-a3b4-ec95ddabc1b1
253fe7a2-447a-4407-a2e6-73446cf9578c	df83012f-102d-4ffb-93d5-caeaeadfd14f	d8020db3-8333-46f3-85c5-a537c11fb093
b4d0db04-1124-4c7a-9611-a9439e9dad56	df83012f-102d-4ffb-93d5-caeaeadfd14f	41e0c2cb-3192-4b3b-9a90-9e7688958643
f527f998-acde-429b-bb13-4f83338ef3ae	df83012f-102d-4ffb-93d5-caeaeadfd14f	32ff96b9-7d94-497e-9ac0-2c13968210f2
28b9741d-0968-4238-9a79-97f89d226c79	df83012f-102d-4ffb-93d5-caeaeadfd14f	c0193e14-fcb8-44f4-839f-8e7cc6b86a87
762ec301-d1a1-4181-9c7f-37afb2d368c3	df83012f-102d-4ffb-93d5-caeaeadfd14f	cba6eeca-aa45-48fe-94d6-25a210e76100
b733930c-ab80-46f9-b196-95b75e95b685	df83012f-102d-4ffb-93d5-caeaeadfd14f	39bcd06c-cd8b-4a62-b3e8-f583e1417cf9
f12b10c9-ede3-474b-8ebb-70ab6abbc6f8	df83012f-102d-4ffb-93d5-caeaeadfd14f	0ae04438-f1ca-43b9-80bb-094b5065b75e
3df89fa5-3768-4535-ad2a-566958f90076	df83012f-102d-4ffb-93d5-caeaeadfd14f	9c4bd848-63da-4595-b9b7-2bf21034fc2e
5605166c-c355-4ede-85ed-3859ccf5f259	df83012f-102d-4ffb-93d5-caeaeadfd14f	53730649-1bb4-4dc0-aabc-416cbde61e30
fa9f2d4f-7e7d-47e8-88c4-6e3db7cb290a	df83012f-102d-4ffb-93d5-caeaeadfd14f	7c878b77-ac08-4375-8ba5-2339d4ab274b
abc08f3b-ab13-4c33-977a-088130262b98	df83012f-102d-4ffb-93d5-caeaeadfd14f	a6119c05-1058-46e0-a0c4-e1881d7d889e
23077f05-6f5c-4535-9d28-c60837063f8e	df83012f-102d-4ffb-93d5-caeaeadfd14f	1d802625-1ccd-4953-b35c-41e6962f7963
08ab51a9-a7c7-4c8b-b7e3-9ee32fb58caa	df83012f-102d-4ffb-93d5-caeaeadfd14f	eb768160-b748-4a17-bd4a-1b13cf3df295
f930afdd-b07c-4b74-8a44-cfb090cfbb88	df83012f-102d-4ffb-93d5-caeaeadfd14f	45409277-0a3c-4e81-a8d4-499dd4ae74e1
e647b66a-5363-4762-9887-2ea2e51eff77	df83012f-102d-4ffb-93d5-caeaeadfd14f	d69f6d06-9c72-42ca-a59f-55c42595fdfe
8ed7be55-9c17-489f-8229-fa3972a28633	df83012f-102d-4ffb-93d5-caeaeadfd14f	4791ccf4-5773-475d-915d-9cd5461f7070
3be655b9-4322-43f3-b9bd-2dab532807f3	df83012f-102d-4ffb-93d5-caeaeadfd14f	aba32ec8-1169-4de0-b27b-8fa34b8ca330
8d7b34e9-b1e1-491e-a8cc-a623bfd6d388	df83012f-102d-4ffb-93d5-caeaeadfd14f	2b37ba1d-ec41-40f2-80ca-d49e2b934076
0b363f2e-1186-4689-b4ac-3d1c8797b1ec	df83012f-102d-4ffb-93d5-caeaeadfd14f	b86e9c32-e24d-46a5-b979-7598885353d0
5228a17e-83e8-410b-91a0-043f089bad1f	df83012f-102d-4ffb-93d5-caeaeadfd14f	4734bdb7-a1ad-48a2-ba42-460e421fc4a7
26a894a6-21ef-48f4-921e-3cd9a66b61ca	df83012f-102d-4ffb-93d5-caeaeadfd14f	76d4dcd3-aa22-4c45-8453-9802ce424a13
96fc10e9-6c12-4d26-933f-c6ed3730d99c	df83012f-102d-4ffb-93d5-caeaeadfd14f	282b901e-d7c0-404b-a8a9-e666c42260ea
be64056d-7665-4af1-9aaa-f76c2023bc8f	df83012f-102d-4ffb-93d5-caeaeadfd14f	4d49a6ec-3f16-4adf-8d1c-a4ab0055a65c
6a32cc06-d7d5-4a81-9ea4-6a13f0ed4a4c	df83012f-102d-4ffb-93d5-caeaeadfd14f	43a3adb5-5920-4959-888e-90239022916d
6d540e49-dcdb-4358-86e7-560d91add992	df83012f-102d-4ffb-93d5-caeaeadfd14f	ee23bc51-b274-4290-8b32-ed2e6e0ccc17
71254aba-3ce9-4d13-9d5b-60b15554eab3	df83012f-102d-4ffb-93d5-caeaeadfd14f	c8f1192a-4b13-4350-8bc7-28116d101995
a3e7c641-83a7-43b7-ab21-ce7c6704eca7	df83012f-102d-4ffb-93d5-caeaeadfd14f	0a0b0cdd-fd82-4ef6-a1cf-655948ef51bc
890f260c-096d-4b43-a678-fb02df809334	df83012f-102d-4ffb-93d5-caeaeadfd14f	39b55d59-9237-4013-bcca-855cf93bf761
06330672-d0b7-427c-ac79-9770b2b93e4f	df83012f-102d-4ffb-93d5-caeaeadfd14f	3b36fdb1-9f6f-459b-9f8e-1a8d395f1510
09f631af-1c4f-455b-8c94-f3049cccbd4f	df83012f-102d-4ffb-93d5-caeaeadfd14f	6de2b06e-f2d1-404d-bd30-db5cbe7fc2d8
11987549-8cd8-4e1e-bf58-2c201e72653a	df83012f-102d-4ffb-93d5-caeaeadfd14f	51781f08-1dcc-4b91-8184-acf1b326224f
79e1e4e6-b0b8-4135-99a5-4a22a1ecbb98	df83012f-102d-4ffb-93d5-caeaeadfd14f	87634808-2fe0-499f-ac00-753392fae621
69a35e11-ab0f-4859-966b-64abbb190a06	df83012f-102d-4ffb-93d5-caeaeadfd14f	ae43b00e-d474-447d-b805-f4249d6beb93
345b4644-fb50-4992-aedc-9c49edaaf7d4	df83012f-102d-4ffb-93d5-caeaeadfd14f	43fdd5d4-e6cf-42ad-854c-13f2912c8d9c
f2286990-1f21-4525-bb1c-eeb83089719e	df83012f-102d-4ffb-93d5-caeaeadfd14f	309c5329-e3c2-49a6-a319-295b4cf1fdd2
8e15d85e-fd27-4d5b-8719-aab32db357e7	df83012f-102d-4ffb-93d5-caeaeadfd14f	03f04fd9-9d9f-4541-ac2b-6ba47dc81aa6
8f35ae1f-6b64-4e6e-9b75-f4e03b1ae453	df83012f-102d-4ffb-93d5-caeaeadfd14f	98d49040-b7ab-495b-88f6-99aa2b9497c0
050e2905-4fb1-425a-abff-5675bc5dba44	df83012f-102d-4ffb-93d5-caeaeadfd14f	a891e2e0-bbca-4a15-a77b-a6ea06939124
36f004c0-ee6b-4f31-bfa0-c61f1f3a9d2d	df83012f-102d-4ffb-93d5-caeaeadfd14f	461cc60d-a00e-425f-83cd-730b10ed5834
16be320d-e00e-4a41-9d81-4564d4bfa3fb	df83012f-102d-4ffb-93d5-caeaeadfd14f	977f3b88-f650-4a31-b0fd-ab34ba2327f6
6f1d4a76-950d-423d-bb19-ec7b16f45fbd	df83012f-102d-4ffb-93d5-caeaeadfd14f	2c450b68-cb91-4930-972d-3f0e26d0636a
23f1e282-5bdd-4843-b1c0-2ae6e620fe34	df83012f-102d-4ffb-93d5-caeaeadfd14f	f5bcbf0d-3c7a-4c16-8391-4efcab32f294
ea68185f-3045-407a-8392-d2e26fb4de14	df83012f-102d-4ffb-93d5-caeaeadfd14f	7956cc79-cd8b-4949-bd06-a0a14675cf40
870196dd-1c7a-4f93-842b-63fb6a56d581	df83012f-102d-4ffb-93d5-caeaeadfd14f	affcae94-353c-4a6c-854b-57ce920316a6
8408dc49-d994-4091-8bb0-22a9a809c0e8	df83012f-102d-4ffb-93d5-caeaeadfd14f	14a3232c-5b2c-492c-85be-fc574b7da396
250be8cc-1c2e-46e7-a50c-5dfed23fcbd1	df83012f-102d-4ffb-93d5-caeaeadfd14f	de209095-fe4e-47f4-bed4-f33520b66d75
f0ea53b9-cb4a-40ea-b5ee-af2d038e72ce	df83012f-102d-4ffb-93d5-caeaeadfd14f	d8abdc7c-ae2d-45a9-8729-c8a307c1b7a0
efa6fa43-1650-488a-88f8-6fb9267ee8e5	df83012f-102d-4ffb-93d5-caeaeadfd14f	eb3ebedf-80e9-45b0-a1d8-075c3b314143
ccb3322f-bba5-4d80-b09d-f35966f87b91	df83012f-102d-4ffb-93d5-caeaeadfd14f	6e983bc3-d99a-4f1c-97ae-95a63569ecf7
01c1f57f-6b35-4fef-aba7-8461d35274fc	df83012f-102d-4ffb-93d5-caeaeadfd14f	226cd287-0c90-43e4-bf01-db2874b67dc8
e39c9f45-1476-47f1-b79c-4f29c335d5f3	df83012f-102d-4ffb-93d5-caeaeadfd14f	bfc17182-9433-4e6b-8809-c1ea5c5c1c17
49d87586-267b-4a86-ac69-8fda7176b26f	df83012f-102d-4ffb-93d5-caeaeadfd14f	f3625332-2a4d-40fb-ae58-cd2e175ce0da
0688593b-1411-4a89-a1ba-ddeadfeae897	df83012f-102d-4ffb-93d5-caeaeadfd14f	d224247b-4ead-4547-9fc0-9efb7cf2f17b
1141564f-1cbb-467c-b4b0-f0bd36545e6b	df83012f-102d-4ffb-93d5-caeaeadfd14f	447ea7f3-e1f0-4b54-95cb-5b7deb6c4c1a
7a3ce560-58f3-45ac-8f05-de6bfcc8bc43	df83012f-102d-4ffb-93d5-caeaeadfd14f	85fc959d-b38d-4d9f-9e98-16028d2baa62
c9c10d34-b403-4dda-8441-561bd8601969	df83012f-102d-4ffb-93d5-caeaeadfd14f	db26109d-5ed7-48ba-bb64-07dca97f9eca
2aca4de1-e1d5-47b8-a15b-c8a067bc5422	df83012f-102d-4ffb-93d5-caeaeadfd14f	2f4c5f9c-babe-4c97-b14f-e2fdaa674ec5
875b8b83-10c4-4f67-8c0f-0f9bcc4ca99b	df83012f-102d-4ffb-93d5-caeaeadfd14f	5e6a7f9f-c5ee-4d7a-b84a-70f6eac2abad
618a9b0c-694d-4d19-aff3-2888101654dc	df83012f-102d-4ffb-93d5-caeaeadfd14f	5dec1ef1-643b-4ac4-98a0-d6dc35641c16
f70491f6-8965-4735-891d-ca3bdfd740c3	df83012f-102d-4ffb-93d5-caeaeadfd14f	4ef5dbc1-f6bd-413d-b72b-612bb99aba69
bca63e00-2ef1-45a1-90fd-f362fa52eb58	df83012f-102d-4ffb-93d5-caeaeadfd14f	e9ce5016-4aeb-4f3b-99a0-2ab13214c280
e5fd1643-07d4-490c-ae2d-f466c8bbed3a	df83012f-102d-4ffb-93d5-caeaeadfd14f	e20e47c0-801b-491b-9135-d94e3f658f7a
435f01b7-3d92-46c0-9b60-e821b43aef42	df83012f-102d-4ffb-93d5-caeaeadfd14f	dda05169-6f95-4135-8a40-67804caf1ebe
06990270-94d9-4748-8faa-1f4505e35848	df83012f-102d-4ffb-93d5-caeaeadfd14f	a5672841-99a1-4e0c-951c-411251e5595e
d95364e3-eec4-41b9-b128-c586518b7993	df83012f-102d-4ffb-93d5-caeaeadfd14f	cf1a8bba-0d32-4361-8e13-ea0ec51fb73e
502c1b26-a954-45ff-8490-b9de235b01c0	df83012f-102d-4ffb-93d5-caeaeadfd14f	83384f22-c47e-417b-a10e-2ba3ccbf1868
37753930-a656-4799-81ea-09e6dba7e592	df83012f-102d-4ffb-93d5-caeaeadfd14f	81255e63-e229-4239-9b01-4a0d797bbb32
901b35f3-692b-40b5-842c-28710c9428c6	df83012f-102d-4ffb-93d5-caeaeadfd14f	dd11bc1b-4016-4039-b808-1573e938896d
cb6eac59-49b1-4167-bc27-e997ad9284fd	df83012f-102d-4ffb-93d5-caeaeadfd14f	f14ff063-0e75-4e13-9e17-dd99d879e3fc
d24fb994-108a-4dfa-a99c-9115c42fa960	df83012f-102d-4ffb-93d5-caeaeadfd14f	44349ee5-f94a-41dd-bdf7-feb6d3b2370b
1a912426-1cb7-4baa-83e4-43e1b775918d	df83012f-102d-4ffb-93d5-caeaeadfd14f	7048ca83-11e5-4b33-9f31-42e8db87a506
c76915ef-5c74-47db-8bf0-dee777efdd8c	df83012f-102d-4ffb-93d5-caeaeadfd14f	7454c82f-c3d6-4dd4-9999-e5f38c892474
c9c82317-78de-466a-889c-91c4dbc7b5c1	df83012f-102d-4ffb-93d5-caeaeadfd14f	e725a705-ea0d-49b5-954c-4abd88a2ee81
054ec76e-ed27-41f9-88ab-150a679b583e	df83012f-102d-4ffb-93d5-caeaeadfd14f	137f97f5-c454-4138-b00b-54fa6f0f03cc
3cdad2b5-d1b0-43b2-9628-d1078e07eb57	df83012f-102d-4ffb-93d5-caeaeadfd14f	56649c00-88d4-4f81-a534-90ebc886db1b
418ca354-dd98-40b2-b367-318f5a6d7d56	df83012f-102d-4ffb-93d5-caeaeadfd14f	8fc8fcc4-2fbd-4efa-8d98-e5d08373ef1a
e4d835b9-f87a-4ea7-a86d-c419741902d9	df83012f-102d-4ffb-93d5-caeaeadfd14f	3a79c704-b3fc-4e8d-84ef-9dd89da212fd
99203c0d-94d3-4e9c-9615-96c48681a93b	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	398cfb87-2ad0-4324-8545-2b4ee36dcd3f
2790f99b-7832-47c6-ae69-221af96b2309	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	19e0ffad-a379-4fdc-a1e9-5e6e5a5d62a4
75c5e2e6-22ff-48fa-b6c8-8eeb70c8468c	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	1787f532-83cd-4599-a6e1-ac1f710c22da
713b18e0-9701-4882-91d4-0999b4cccf93	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	4ca20a27-86ac-4112-9440-cec22db29868
a4a563b4-629c-409f-876e-9dc8b9fa2d1b	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	752754a5-5b6c-4ade-94a2-340a931626f0
106bb752-14f6-43ef-98b3-1003e573fd56	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	ff802a5f-a0e8-4272-89ef-7c7c0645aa33
aa7431fa-1d58-4a5e-9fcc-e3d5767039bb	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	901e59eb-4b11-405f-b4d0-7383b967eb8a
05f09205-17dd-4f0a-9f42-b9c816c9f50c	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	4dc7fdec-a1b5-462c-84e2-06977b1322ec
6e688d0f-ad63-4f17-af2a-48bc42be930b	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	9bc0088d-3a49-4341-a3b4-ec95ddabc1b1
bec0a313-31b1-4b1c-911b-96271016f08f	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	0ae04438-f1ca-43b9-80bb-094b5065b75e
6ae36f45-2bf6-4b30-ad2c-4603f3bf2ea7	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	1d802625-1ccd-4953-b35c-41e6962f7963
1152cd66-87ea-4ae1-b224-83725ff48e88	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	aba32ec8-1169-4de0-b27b-8fa34b8ca330
2cdf6e17-b7a4-43d6-9cba-de8095c3a3b5	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	282b901e-d7c0-404b-a8a9-e666c42260ea
35d80831-0b34-479c-b4e9-e8d251cd8e66	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	0a0b0cdd-fd82-4ef6-a1cf-655948ef51bc
f44e81d8-07b6-48fe-b834-e5829a8dceaa	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	39b55d59-9237-4013-bcca-855cf93bf761
f79ed299-88f6-4b71-becb-a5367a22253e	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	ae43b00e-d474-447d-b805-f4249d6beb93
38b218fd-86b3-463c-8a56-4dde441d8f5a	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	a891e2e0-bbca-4a15-a77b-a6ea06939124
1b7a35fb-ef80-467d-a785-e24da39d30ca	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	7956cc79-cd8b-4949-bd06-a0a14675cf40
667b972b-c93d-4ba5-a9ab-01f120f400be	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	eb3ebedf-80e9-45b0-a1d8-075c3b314143
48c79e20-e2f0-4019-94f7-e6b1ed8f1568	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	226cd287-0c90-43e4-bf01-db2874b67dc8
b9981776-892f-42d5-a184-5781bf4b4bdc	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	bfc17182-9433-4e6b-8809-c1ea5c5c1c17
c6cf55b2-fd82-4834-b0d3-1f8b669d647d	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	2f4c5f9c-babe-4c97-b14f-e2fdaa674ec5
3551b560-03b8-4b65-8b28-64487d273c2f	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	5dec1ef1-643b-4ac4-98a0-d6dc35641c16
58199c03-a3a9-497e-99de-a50f37e641f6	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	e9ce5016-4aeb-4f3b-99a0-2ab13214c280
23c92e03-f9c1-4960-9c57-ea3795645b6c	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	83384f22-c47e-417b-a10e-2ba3ccbf1868
db2d1039-d6fd-4b53-8793-ef423c4fbefa	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	dd11bc1b-4016-4039-b808-1573e938896d
ec1ee81b-76ba-4fc0-8932-496a18a71b75	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	44349ee5-f94a-41dd-bdf7-feb6d3b2370b
bd4a2b6c-6e74-4228-81f6-b9b0cebd6e30	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	7048ca83-11e5-4b33-9f31-42e8db87a506
6de60a9e-3b89-434a-a276-81afeee7eb3c	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	7454c82f-c3d6-4dd4-9999-e5f38c892474
63666219-36bd-4848-9a58-c8f1203d06ea	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	e725a705-ea0d-49b5-954c-4abd88a2ee81
6d1d35f4-62df-4b0c-aa04-cd106d84215e	04b434a2-5c00-4224-aaf7-bbc1914b9ec2	8fc8fcc4-2fbd-4efa-8d98-e5d08373ef1a
e11c36a7-9d48-447e-8dd7-5ca890b13039	8186ae5f-77b5-42bb-88dc-e56eb0061183	398cfb87-2ad0-4324-8545-2b4ee36dcd3f
3193136c-4c94-4fec-b19f-0d8d5317a339	8186ae5f-77b5-42bb-88dc-e56eb0061183	4dc7fdec-a1b5-462c-84e2-06977b1322ec
7b2c472e-83fe-424a-8580-f555368e120e	8186ae5f-77b5-42bb-88dc-e56eb0061183	9bc0088d-3a49-4341-a3b4-ec95ddabc1b1
8bff3315-39ef-410c-b425-6b6961271fb7	8186ae5f-77b5-42bb-88dc-e56eb0061183	d8020db3-8333-46f3-85c5-a537c11fb093
f4186603-fe00-4d31-aeb5-e030a45b970c	8186ae5f-77b5-42bb-88dc-e56eb0061183	41e0c2cb-3192-4b3b-9a90-9e7688958643
136abe43-9049-46e8-b6fa-62b63598f597	8186ae5f-77b5-42bb-88dc-e56eb0061183	32ff96b9-7d94-497e-9ac0-2c13968210f2
5b46426a-2c88-41ca-822d-6e1ffe79c875	8186ae5f-77b5-42bb-88dc-e56eb0061183	c0193e14-fcb8-44f4-839f-8e7cc6b86a87
dd508776-caf1-4ee2-b5f4-d222b3bbd0f5	8186ae5f-77b5-42bb-88dc-e56eb0061183	cba6eeca-aa45-48fe-94d6-25a210e76100
f055c0d9-bf98-4e59-8f4e-2411d9dbd8d5	8186ae5f-77b5-42bb-88dc-e56eb0061183	39bcd06c-cd8b-4a62-b3e8-f583e1417cf9
cb35d81a-6008-4be8-8c82-b4df53fa7d9e	8186ae5f-77b5-42bb-88dc-e56eb0061183	0ae04438-f1ca-43b9-80bb-094b5065b75e
c7534828-a10d-4d90-8ab2-2f8f0491c781	8186ae5f-77b5-42bb-88dc-e56eb0061183	9c4bd848-63da-4595-b9b7-2bf21034fc2e
62586234-5ec4-49a0-a73e-cb4d0f2ff984	8186ae5f-77b5-42bb-88dc-e56eb0061183	53730649-1bb4-4dc0-aabc-416cbde61e30
da7d1ea4-1aef-44c8-aea9-c2487e2253ca	8186ae5f-77b5-42bb-88dc-e56eb0061183	7c878b77-ac08-4375-8ba5-2339d4ab274b
c6bfdd3e-4ce6-43cb-aefa-55b27b8d3399	8186ae5f-77b5-42bb-88dc-e56eb0061183	a6119c05-1058-46e0-a0c4-e1881d7d889e
780f6452-04a2-4837-8565-eb76d8e49ca3	8186ae5f-77b5-42bb-88dc-e56eb0061183	1d802625-1ccd-4953-b35c-41e6962f7963
225ebf44-462e-4c95-842b-0a32b8e2997f	8186ae5f-77b5-42bb-88dc-e56eb0061183	eb768160-b748-4a17-bd4a-1b13cf3df295
a310c943-f700-4401-b6e5-4c3a16d85042	8186ae5f-77b5-42bb-88dc-e56eb0061183	45409277-0a3c-4e81-a8d4-499dd4ae74e1
9dd04a6e-936b-4314-ad06-ff295ef0fe3c	8186ae5f-77b5-42bb-88dc-e56eb0061183	d69f6d06-9c72-42ca-a59f-55c42595fdfe
9e6aaadf-718b-4e58-a09e-8d31aa866592	8186ae5f-77b5-42bb-88dc-e56eb0061183	4791ccf4-5773-475d-915d-9cd5461f7070
b229fc31-ca88-489b-84cd-21df0642b8b1	8186ae5f-77b5-42bb-88dc-e56eb0061183	aba32ec8-1169-4de0-b27b-8fa34b8ca330
926dd234-a7e7-4e36-b443-d42ef36192e3	8186ae5f-77b5-42bb-88dc-e56eb0061183	2b37ba1d-ec41-40f2-80ca-d49e2b934076
23760839-8b7f-4861-a003-1cdfd8836947	8186ae5f-77b5-42bb-88dc-e56eb0061183	b86e9c32-e24d-46a5-b979-7598885353d0
56612daa-c06e-42e5-b5a6-eeaa2910a481	8186ae5f-77b5-42bb-88dc-e56eb0061183	4734bdb7-a1ad-48a2-ba42-460e421fc4a7
3f3d08d4-fe09-4dfa-9e15-6aaaacc05eea	8186ae5f-77b5-42bb-88dc-e56eb0061183	76d4dcd3-aa22-4c45-8453-9802ce424a13
84aa96aa-65b3-4e04-8475-d7ba44eea6be	8186ae5f-77b5-42bb-88dc-e56eb0061183	282b901e-d7c0-404b-a8a9-e666c42260ea
caeea93f-dd82-47bd-9a18-50dba6f62980	8186ae5f-77b5-42bb-88dc-e56eb0061183	4d49a6ec-3f16-4adf-8d1c-a4ab0055a65c
644e3d22-b775-44a5-9b81-bc670bfc9aa0	8186ae5f-77b5-42bb-88dc-e56eb0061183	43a3adb5-5920-4959-888e-90239022916d
68a5a0e9-12db-4f6b-8476-a8d37b81fca5	8186ae5f-77b5-42bb-88dc-e56eb0061183	ee23bc51-b274-4290-8b32-ed2e6e0ccc17
0f03df26-b3dc-47de-bb4e-66bd0663dd30	8186ae5f-77b5-42bb-88dc-e56eb0061183	c8f1192a-4b13-4350-8bc7-28116d101995
d58e7c85-d5f2-47bc-8b73-64abfd0977b8	8186ae5f-77b5-42bb-88dc-e56eb0061183	4ca20a27-86ac-4112-9440-cec22db29868
3ad4af1b-e2de-4548-9cd1-bc2d799766bb	8186ae5f-77b5-42bb-88dc-e56eb0061183	a07a0d87-c1a0-46c0-93ff-7d727c311c5f
4cc608ee-672c-4acb-a46d-e83f797a626e	8186ae5f-77b5-42bb-88dc-e56eb0061183	5c6d6a36-cc01-4026-8b87-f7995862956c
69947857-98a8-4aaa-8af7-3a1017c045ba	8186ae5f-77b5-42bb-88dc-e56eb0061183	752754a5-5b6c-4ade-94a2-340a931626f0
15f09be7-2b22-4748-94ef-2a9ae4eb0904	8186ae5f-77b5-42bb-88dc-e56eb0061183	4c5a9453-0c71-49a4-98e9-17ec7897abc9
211dba1c-fc19-45c8-a44a-2aec5e2386ef	8186ae5f-77b5-42bb-88dc-e56eb0061183	168fc918-cc75-432a-887b-ee1c5bcaf349
6f8f8cee-f420-4322-a2f9-9f3a7775e92c	8186ae5f-77b5-42bb-88dc-e56eb0061183	7956cc79-cd8b-4949-bd06-a0a14675cf40
89fd9296-874a-4b82-bb2e-030c570fbcbc	8186ae5f-77b5-42bb-88dc-e56eb0061183	eb3ebedf-80e9-45b0-a1d8-075c3b314143
f11d1b82-1c55-4a5b-b99c-d585ebe8a4a4	8186ae5f-77b5-42bb-88dc-e56eb0061183	44349ee5-f94a-41dd-bdf7-feb6d3b2370b
8f8c4d73-ffcf-4762-814f-b7575a6fa0bc	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	398cfb87-2ad0-4324-8545-2b4ee36dcd3f
7ac8f566-1cab-4764-8f2c-4c51dc809c63	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	0a0b0cdd-fd82-4ef6-a1cf-655948ef51bc
72b73632-58b8-4988-b738-26d99441ed96	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	39b55d59-9237-4013-bcca-855cf93bf761
2711c635-75a0-456c-ad81-c693570b9406	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	3b36fdb1-9f6f-459b-9f8e-1a8d395f1510
dde3b8ae-3d36-4c3a-bd8b-e2c6c7f4d7cd	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	6de2b06e-f2d1-404d-bd30-db5cbe7fc2d8
5ae52484-d526-4370-8e70-b7ce14ca71d6	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	51781f08-1dcc-4b91-8184-acf1b326224f
26367e47-e923-4933-913e-1c3d209fb63f	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	87634808-2fe0-499f-ac00-753392fae621
2da72c2a-8256-48a7-bae4-0049b9827bb4	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	ae43b00e-d474-447d-b805-f4249d6beb93
68dce5e5-81db-4858-b3a3-9542af978f7c	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	43fdd5d4-e6cf-42ad-854c-13f2912c8d9c
7aad629c-f7f4-47fa-ba5a-3e04dbcd860f	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	309c5329-e3c2-49a6-a319-295b4cf1fdd2
12a40965-639b-472b-852b-681a1efc5bc4	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	03f04fd9-9d9f-4541-ac2b-6ba47dc81aa6
81b0dc14-85f7-4ecf-b8e3-77a9307095bb	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	98d49040-b7ab-495b-88f6-99aa2b9497c0
06b1b404-0245-488f-bd5c-d51b93e52331	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	a891e2e0-bbca-4a15-a77b-a6ea06939124
d624bfb4-b595-47d8-927f-340474afef5f	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	461cc60d-a00e-425f-83cd-730b10ed5834
dbb59c59-74d2-4b75-af18-d835cbd6a08a	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	977f3b88-f650-4a31-b0fd-ab34ba2327f6
f2d8c923-6c09-4a73-9d86-3785c90f63e6	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	2c450b68-cb91-4930-972d-3f0e26d0636a
46ec170a-e558-470e-8420-4e60bec62306	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	f5bcbf0d-3c7a-4c16-8391-4efcab32f294
40dc8ca8-bc03-47da-b740-4ac224cffd0c	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	7956cc79-cd8b-4949-bd06-a0a14675cf40
9343fc69-ada5-4f2d-8320-1aa28905bd2d	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	eb3ebedf-80e9-45b0-a1d8-075c3b314143
9c9dc2a0-c7dc-4757-9557-021d56936a7b	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	6e983bc3-d99a-4f1c-97ae-95a63569ecf7
54e78523-3f4e-4894-92be-9409c81135ad	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	7048ca83-11e5-4b33-9f31-42e8db87a506
f27c2045-a2e9-4f7c-8949-45d50ea5bbac	83833fa3-f6d7-48d8-a6f6-b77437eaea6a	7454c82f-c3d6-4dd4-9999-e5f38c892474
7d0a886e-0602-42e5-854e-dcb235bc038a	abaf9d8b-6746-44a4-aab8-4980e03c43fd	398cfb87-2ad0-4324-8545-2b4ee36dcd3f
f21271e1-e10a-4556-b036-f9addab36bec	abaf9d8b-6746-44a4-aab8-4980e03c43fd	5dec1ef1-643b-4ac4-98a0-d6dc35641c16
d72510c3-17be-4cc8-99b2-161ca34d71ae	abaf9d8b-6746-44a4-aab8-4980e03c43fd	e9ce5016-4aeb-4f3b-99a0-2ab13214c280
3bee47e4-f34a-4f9b-93b5-9b34a574803a	abaf9d8b-6746-44a4-aab8-4980e03c43fd	e20e47c0-801b-491b-9135-d94e3f658f7a
a6c5f350-8dbe-49b0-ac61-2241b2ab601e	abaf9d8b-6746-44a4-aab8-4980e03c43fd	dda05169-6f95-4135-8a40-67804caf1ebe
a7033d1a-5599-41e3-85dc-91cffc375f89	abaf9d8b-6746-44a4-aab8-4980e03c43fd	a5672841-99a1-4e0c-951c-411251e5595e
e4a85206-638a-43dc-840f-6f2540b6095f	abaf9d8b-6746-44a4-aab8-4980e03c43fd	cf1a8bba-0d32-4361-8e13-ea0ec51fb73e
c7c92cc8-d2dd-407f-b43c-1f813d17c7c7	abaf9d8b-6746-44a4-aab8-4980e03c43fd	83384f22-c47e-417b-a10e-2ba3ccbf1868
edd6f5ad-bf62-46ff-8680-8243a70537ae	abaf9d8b-6746-44a4-aab8-4980e03c43fd	81255e63-e229-4239-9b01-4a0d797bbb32
1575ea19-1785-43de-8a2b-f1632b570523	abaf9d8b-6746-44a4-aab8-4980e03c43fd	dd11bc1b-4016-4039-b808-1573e938896d
ff627b3e-a6f3-4ca2-bf93-53ad59b8a02a	abaf9d8b-6746-44a4-aab8-4980e03c43fd	f14ff063-0e75-4e13-9e17-dd99d879e3fc
0c947c8a-4eaf-4239-816e-c4b13bb85b51	abaf9d8b-6746-44a4-aab8-4980e03c43fd	aba32ec8-1169-4de0-b27b-8fa34b8ca330
66d64d21-baea-4ef0-8117-6546bbb71df5	abaf9d8b-6746-44a4-aab8-4980e03c43fd	282b901e-d7c0-404b-a8a9-e666c42260ea
7ff0e82c-586f-428e-9515-0e91c05038dd	abaf9d8b-6746-44a4-aab8-4980e03c43fd	a891e2e0-bbca-4a15-a77b-a6ea06939124
3595dd63-f148-48b3-a1d6-6e05b594c452	abaf9d8b-6746-44a4-aab8-4980e03c43fd	e725a705-ea0d-49b5-954c-4abd88a2ee81
369c4457-588d-4bdc-9193-38e374ea0f4a	abaf9d8b-6746-44a4-aab8-4980e03c43fd	44349ee5-f94a-41dd-bdf7-feb6d3b2370b
41a6153b-0ab8-4bf3-974c-6eabef4484c6	abaf9d8b-6746-44a4-aab8-4980e03c43fd	7048ca83-11e5-4b33-9f31-42e8db87a506
f3e0098a-5aad-49ab-b915-1e7f4ef25aca	da3cb838-56a9-4d4f-832b-003df684a34f	398cfb87-2ad0-4324-8545-2b4ee36dcd3f
043e92fc-6d07-4288-9310-b7316a0403c3	da3cb838-56a9-4d4f-832b-003df684a34f	226cd287-0c90-43e4-bf01-db2874b67dc8
39295c5b-a2f9-482a-9946-f6795f12e25f	da3cb838-56a9-4d4f-832b-003df684a34f	bfc17182-9433-4e6b-8809-c1ea5c5c1c17
e02f96ea-c4c3-478f-a8ef-af41a46453f0	da3cb838-56a9-4d4f-832b-003df684a34f	f3625332-2a4d-40fb-ae58-cd2e175ce0da
8572a97d-e4ee-4e4c-a6ea-a0b8e813c8f9	da3cb838-56a9-4d4f-832b-003df684a34f	d224247b-4ead-4547-9fc0-9efb7cf2f17b
c50518d3-9bc4-4f08-bcaa-7c3bd0d96b15	da3cb838-56a9-4d4f-832b-003df684a34f	447ea7f3-e1f0-4b54-95cb-5b7deb6c4c1a
40da3d4f-7d98-4132-9e30-049560665579	da3cb838-56a9-4d4f-832b-003df684a34f	85fc959d-b38d-4d9f-9e98-16028d2baa62
52c61e35-ea89-4c84-9047-369b35aab37e	da3cb838-56a9-4d4f-832b-003df684a34f	db26109d-5ed7-48ba-bb64-07dca97f9eca
65e84c1b-b5b9-4e74-a2b1-34b1c9652855	da3cb838-56a9-4d4f-832b-003df684a34f	2f4c5f9c-babe-4c97-b14f-e2fdaa674ec5
a42798f6-e3df-466e-b103-daadad8f4c5c	da3cb838-56a9-4d4f-832b-003df684a34f	5e6a7f9f-c5ee-4d7a-b84a-70f6eac2abad
e108b920-100d-4ba9-b06e-3ac5307bab10	da3cb838-56a9-4d4f-832b-003df684a34f	4ca20a27-86ac-4112-9440-cec22db29868
1b1cf0ce-dd20-417b-8d8d-386667e40bd2	da3cb838-56a9-4d4f-832b-003df684a34f	752754a5-5b6c-4ade-94a2-340a931626f0
f2c748cb-d90b-4172-b2a5-1e4963d0c1b8	56be2b46-1f4d-496c-b541-aa526719ea94	398cfb87-2ad0-4324-8545-2b4ee36dcd3f
989c3696-c5e8-406c-89b4-7c07cf61cb12	56be2b46-1f4d-496c-b541-aa526719ea94	ff802a5f-a0e8-4272-89ef-7c7c0645aa33
c45d11db-28e0-43f1-aa36-2a355679169f	56be2b46-1f4d-496c-b541-aa526719ea94	91c63439-a681-4bf6-8f0c-54b4698a821d
\.


--
-- Data for Name: roles; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.roles (id, name, description, "createdAt", "updatedAt") FROM stdin;
ec62a710-d72a-44db-90a0-67c5965b61ed	Admin	System Administrator with full access	2026-08-12 09:16:12.446	2026-08-12 09:16:12.446
16dd264e-aec8-4aa2-89ee-97bde9eb76bb	super admin	Full control over every module, plus user activity monitoring	2026-08-13 10:26:36.179	2026-08-13 10:26:36.179
df83012f-102d-4ffb-93d5-caeaeadfd14f	admin	Runs the day-to-day business: every module, plus creating users and assigning them roles. Cannot edit the role/permission catalog or read the activity log — that stays with the Super Admin.	2026-08-13 10:26:36.219	2026-08-13 10:26:36.219
04b434a2-5c00-4224-aaf7-bbc1914b9ec2	demo	Read-only walkthrough account — can see, cannot change anything	2026-08-13 10:26:36.243	2026-08-13 10:26:36.243
83833fa3-f6d7-48d8-a6f6-b77437eaea6a	purchase	Vendors, purchase orders, bills and stock intake	2026-08-13 10:26:36.265	2026-08-13 10:26:36.265
abaf9d8b-6746-44a4-aab8-4980e03c43fd	finance	Expenses, ledger and financial reporting	2026-08-13 10:26:36.276	2026-08-13 10:26:36.276
da3cb838-56a9-4d4f-832b-003df684a34f	support	Support tickets and customer queries	2026-08-13 10:26:36.284	2026-08-13 10:26:36.284
56be2b46-1f4d-496c-b541-aa526719ea94	common_user	Baseline access — own dashboard and own todos	2026-08-13 10:26:36.293	2026-08-13 10:26:36.293
e00ee4dd-ff57-4694-b46f-9731a69319ec	Super Admin	Full system access	2026-08-13 10:26:55.567	2026-08-13 10:26:55.567
f4bdd61b-db4f-41b2-929b-cec6b935f6f2	Sales Manager	Manage sales team and leads	2026-08-13 10:26:55.585	2026-08-13 10:26:55.585
5c0acda6-f814-446f-827c-b16868c61dcf	Sales Executive	Handle individual leads	2026-08-13 10:26:55.589	2026-08-13 10:26:55.589
62607d28-ce33-4085-a74b-4cfabc82a0ba	Accounts Manager	Financial management	2026-08-13 10:26:55.593	2026-08-13 10:26:55.593
a402f92d-f9f8-4668-bd78-d444445f651e	Purchase Officer	Procurement and inventory	2026-08-13 10:26:55.596	2026-08-13 10:26:55.596
9d1b320b-027e-420e-86a2-452d8d03c2ad	Support Lead	Manage customer support	2026-08-13 10:26:55.6	2026-08-13 10:26:55.6
8186ae5f-77b5-42bb-88dc-e56eb0061183	sales	Sales Executive role	2026-08-13 10:26:36.252	2026-08-13 10:54:34.1
\.


--
-- Data for Name: settings; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.settings (id, key, value, "group") FROM stdin;
\.


--
-- Data for Name: tax_rates; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.tax_rates (id, name, rate, "isActive", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: ticket_activities; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.ticket_activities (id, "ticketId", "userId", action, "oldValue", "newValue", "createdAt") FROM stdin;
\.


--
-- Data for Name: ticket_messages; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.ticket_messages (id, "ticketId", "userId", "isCustomer", content, "createdAt") FROM stdin;
\.


--
-- Data for Name: ticket_notes; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.ticket_notes (id, "ticketId", "userId", content, "createdAt") FROM stdin;
\.


--
-- Data for Name: tickets; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.tickets (id, "ticketNumber", subject, "customerId", "customerName", department, category, priority, status, source, "slaDueDate", "assignedUserId", description, "attachmentUrl", "resolvedAt", "closedAt", "lastActivityAt", "createdAt", "updatedAt") FROM stdin;
58d4293e-1cb6-492c-ae21-7a96a66f4602	\N	Ticket #1: Connectivity Issue	\N	TechFlow Solutions	Billing	\N	Medium	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Customer reported intermittent connection drops in the Billing module.	\N	\N	\N	2026-08-12 09:16:12.652	2026-08-12 09:16:12.652	2026-08-12 09:16:12.652
07afac70-7e75-470e-af17-b7eabdf05b26	\N	Ticket #2: Connectivity Issue	\N	Nexa Logistics	Sales	\N	Medium	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Customer reported intermittent connection drops in the Sales module.	\N	\N	\N	2026-08-12 09:16:12.656	2026-08-12 09:16:12.656	2026-08-12 09:16:12.656
2e71a0c2-c505-4bfb-bc4b-df8ee0666c14	\N	Ticket #3: Connectivity Issue	\N	Zenith Design	Technical Support	\N	Medium	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Customer reported intermittent connection drops in the Technical Support module.	\N	\N	\N	2026-08-12 09:16:12.658	2026-08-12 09:16:12.658	2026-08-12 09:16:12.658
836ae5cd-6d09-4859-9478-66fdab4788b2	\N	Ticket #4: Connectivity Issue	\N	Alpha Tech	Billing	\N	Urgent	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Customer reported intermittent connection drops in the Billing module.	\N	\N	\N	2026-08-12 09:16:12.662	2026-08-12 09:16:12.662	2026-08-12 09:16:12.662
15c84363-3d4b-4b21-bb23-8e29c68b95c1	\N	Ticket #5: Connectivity Issue	\N	Blue Sky Media	Sales	\N	Medium	Closed	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Customer reported intermittent connection drops in the Sales module.	\N	\N	\N	2026-08-12 09:16:12.664	2026-08-12 09:16:12.664	2026-08-12 09:16:12.664
d2f40c43-ee1e-42a2-ad08-ee83f51d6ae5	\N	Ticket #6: Connectivity Issue	\N	Prime Properties	Technical Support	\N	Medium	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Customer reported intermittent connection drops in the Technical Support module.	\N	\N	\N	2026-08-12 09:16:12.666	2026-08-12 09:16:12.666	2026-08-12 09:16:12.666
ed3354ce-9882-4a6d-8b0d-04b3a00ea742	\N	Ticket #7: Connectivity Issue	\N	Global Trade Corp	Billing	\N	Medium	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Customer reported intermittent connection drops in the Billing module.	\N	\N	\N	2026-08-12 09:16:12.668	2026-08-12 09:16:12.668	2026-08-12 09:16:12.668
3759bea4-8767-4108-a9d1-735b9b064922	\N	Ticket #8: Connectivity Issue	\N	TechFlow Solutions	Sales	\N	Urgent	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Customer reported intermittent connection drops in the Sales module.	\N	\N	\N	2026-08-12 09:16:12.67	2026-08-12 09:16:12.67	2026-08-12 09:16:12.67
4ccfdf61-17fa-4d56-b903-c2504dae3ef0	\N	Ticket #9: Connectivity Issue	\N	Nexa Logistics	Technical Support	\N	Medium	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Customer reported intermittent connection drops in the Technical Support module.	\N	\N	\N	2026-08-12 09:16:12.672	2026-08-12 09:16:12.672	2026-08-12 09:16:12.672
99761a57-c1fb-4a8d-a7c5-ac9e738c7af2	\N	Ticket #10: Connectivity Issue	\N	Zenith Design	Billing	\N	Medium	Closed	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Customer reported intermittent connection drops in the Billing module.	\N	\N	\N	2026-08-12 09:16:12.674	2026-08-12 09:16:12.674	2026-08-12 09:16:12.674
116da938-fd2e-43d7-8938-170afd536039	\N	Ticket #11: Connectivity Issue	\N	Alpha Tech	Sales	\N	Medium	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Customer reported intermittent connection drops in the Sales module.	\N	\N	\N	2026-08-12 09:16:12.676	2026-08-12 09:16:12.676	2026-08-12 09:16:12.676
b96910ee-b29d-40ce-9fa8-a28b9ac4ee28	\N	Ticket #12: Connectivity Issue	\N	Blue Sky Media	Technical Support	\N	Urgent	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Customer reported intermittent connection drops in the Technical Support module.	\N	\N	\N	2026-08-12 09:16:12.679	2026-08-12 09:16:12.679	2026-08-12 09:16:12.679
9e9f4028-2927-49cd-9196-e7a23e92fe67	\N	Ticket #13: Connectivity Issue	\N	Prime Properties	Billing	\N	Medium	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Customer reported intermittent connection drops in the Billing module.	\N	\N	\N	2026-08-12 09:16:12.681	2026-08-12 09:16:12.681	2026-08-12 09:16:12.681
db6ae668-fb5f-462b-945e-280f40467ce2	\N	Ticket #14: Connectivity Issue	\N	Global Trade Corp	Sales	\N	Medium	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Customer reported intermittent connection drops in the Sales module.	\N	\N	\N	2026-08-12 09:16:12.683	2026-08-12 09:16:12.683	2026-08-12 09:16:12.683
f01f0344-a4af-4807-80a2-173fcc6cb3c3	\N	Ticket #15: Connectivity Issue	\N	TechFlow Solutions	Technical Support	\N	Medium	Closed	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Customer reported intermittent connection drops in the Technical Support module.	\N	\N	\N	2026-08-12 09:16:12.685	2026-08-12 09:16:12.685	2026-08-12 09:16:12.685
9413b7f2-5f51-40ae-977b-0e0ce977d637	\N	Support Case #1: Payment Failed	\N	TechFlow Solutions	Billing	\N	Medium	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Detailed description for support ticket 1. The customer reported a recurring issue with the database.	\N	\N	\N	2026-08-12 09:16:18.851	2026-08-11 21:16:18.847	2026-08-12 09:16:18.851
59640000-7d2c-4679-8ec1-e0a44b9006fc	\N	Support Case #2: Feature Request	\N	Nexa Logistics	Sales	\N	High	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Detailed description for support ticket 2. The customer reported a recurring issue with the loading time.	\N	\N	\N	2026-08-12 09:16:18.855	2026-08-11 09:16:18.852	2026-08-12 09:16:18.855
a9241481-2422-4c56-943b-371deb562f11	\N	Support Case #3: Bug Report	\N	Zenith Design	General Inquiry	\N	Urgent	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Detailed description for support ticket 3. The customer reported a recurring issue with the API.	\N	\N	\N	2026-08-12 09:16:18.858	2026-08-10 21:16:18.855	2026-08-12 09:16:18.858
1f95d09c-16fb-4a45-884a-39960c4ea357	\N	Support Case #4: Login Issue	\N	Alpha Tech	Technical Support	\N	Low	Closed	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Detailed description for support ticket 4. The customer reported a recurring issue with the interface.	\N	\N	\N	2026-08-12 09:16:18.86	2026-08-10 09:16:18.857	2026-08-12 09:16:18.86
40ee8c2d-15cf-4f70-8e29-5f49616dd53f	\N	Support Case #5: Payment Failed	\N	Blue Sky Media	Billing	\N	Medium	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Detailed description for support ticket 5. The customer reported a recurring issue with the database.	\N	\N	\N	2026-08-12 09:16:18.862	2026-08-09 21:16:18.859	2026-08-12 09:16:18.862
9c9c8a84-9269-4553-9f8c-10f5a8551dd6	\N	Support Case #6: Feature Request	\N	Prime Properties	Sales	\N	High	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Detailed description for support ticket 6. The customer reported a recurring issue with the loading time.	\N	\N	\N	2026-08-12 09:16:18.864	2026-08-09 09:16:18.861	2026-08-12 09:16:18.864
90608688-5e81-48e0-becb-bde28af7343e	\N	Support Case #7: Bug Report	\N	Global Trade Corp	General Inquiry	\N	Urgent	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Detailed description for support ticket 7. The customer reported a recurring issue with the API.	\N	\N	\N	2026-08-12 09:16:18.867	2026-08-08 21:16:18.863	2026-08-12 09:16:18.867
6fe16d5c-4c06-4212-a947-754d3e4ebb04	\N	Support Case #8: Login Issue	\N	TechFlow Solutions	Technical Support	\N	Low	Closed	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Detailed description for support ticket 8. The customer reported a recurring issue with the interface.	\N	\N	\N	2026-08-12 09:16:18.869	2026-08-08 09:16:18.865	2026-08-12 09:16:18.869
63356a16-b8a6-4da1-bc28-d6724b697747	\N	Support Case #9: Payment Failed	\N	Nexa Logistics	Billing	\N	Medium	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Detailed description for support ticket 9. The customer reported a recurring issue with the database.	\N	\N	\N	2026-08-12 09:16:18.872	2026-08-07 21:16:18.869	2026-08-12 09:16:18.872
4c4d2b30-2ade-46bf-8132-2347ae4758f0	\N	Support Case #10: Feature Request	\N	Zenith Design	Sales	\N	High	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Detailed description for support ticket 10. The customer reported a recurring issue with the loading time.	\N	\N	\N	2026-08-12 09:16:18.875	2026-08-07 09:16:18.871	2026-08-12 09:16:18.875
48030954-507d-46f6-9ada-f112ff096031	\N	Support Case #11: Bug Report	\N	Alpha Tech	General Inquiry	\N	Urgent	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Detailed description for support ticket 11. The customer reported a recurring issue with the API.	\N	\N	\N	2026-08-12 09:16:18.877	2026-08-06 21:16:18.874	2026-08-12 09:16:18.877
039cbb5b-58a7-4c93-96be-2c2056f67709	\N	Support Case #12: Login Issue	\N	Blue Sky Media	Technical Support	\N	Low	Closed	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Detailed description for support ticket 12. The customer reported a recurring issue with the interface.	\N	\N	\N	2026-08-12 09:16:18.879	2026-08-06 09:16:18.876	2026-08-12 09:16:18.879
5fafa147-0e1a-4e3a-a86e-de8b6df09d32	\N	Support Case #13: Payment Failed	\N	Prime Properties	Billing	\N	Medium	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Detailed description for support ticket 13. The customer reported a recurring issue with the database.	\N	\N	\N	2026-08-12 09:16:18.881	2026-08-05 21:16:18.878	2026-08-12 09:16:18.881
3ebcaad9-05fd-4ea3-aa8e-acc05afa8327	\N	Support Case #14: Feature Request	\N	Global Trade Corp	Sales	\N	High	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Detailed description for support ticket 14. The customer reported a recurring issue with the loading time.	\N	\N	\N	2026-08-12 09:16:18.885	2026-08-05 09:16:18.882	2026-08-12 09:16:18.885
6eb1a76c-29cb-4001-a651-39edcbff42ad	\N	Support Case #15: Bug Report	\N	TechFlow Solutions	General Inquiry	\N	Urgent	Open	Web	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	Detailed description for support ticket 15. The customer reported a recurring issue with the API.	\N	\N	\N	2026-08-12 09:16:18.889	2026-08-04 21:16:18.885	2026-08-12 09:16:18.889
\.


--
-- Data for Name: todo_groups; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.todo_groups (id, name, description, color, "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: todos; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.todos (id, title, description, priority, status, "dueDate", "groupId", "createdAt", "updatedAt") FROM stdin;
17d554e0-4337-48e0-9365-b73e74b47bf9	Quarterly Review Meeting	\N	High	Pending	2026-08-13 10:38:54.417	\N	2026-08-13 10:38:54.447	2026-08-13 10:38:54.447
b62273fd-db3b-41d3-9516-62c9a9451871	Client Onboarding Follow-up	\N	High	Pending	\N	\N	2026-08-13 10:50:04.996	2026-08-13 10:50:04.996
d2439000-18ca-4f93-8564-166d0a6cd851	Client Onboarding Follow-up	\N	High	Pending	\N	\N	2026-08-13 10:50:37.33	2026-08-13 10:50:37.33
3a795e51-5559-40f7-83be-6721152438b6	Client Onboarding Follow-up	\N	High	Completed	\N	\N	2026-08-13 10:51:00.399	2026-08-13 10:51:00.436
c55a8029-fd51-4212-a538-3c5fe8d5941a	Client Onboarding Follow-up	\N	High	Completed	\N	\N	2026-08-13 10:51:16.897	2026-08-13 10:51:16.92
3480e2b2-7379-4977-afaf-948c06c3d62d	Client Onboarding Follow-up	\N	High	Completed	\N	\N	2026-08-13 10:51:29.216	2026-08-13 10:51:29.234
117e6f56-74f4-4b16-908c-9860f5113a75	Client Onboarding Follow-up	\N	High	Completed	\N	\N	2026-08-13 10:51:47.213	2026-08-13 10:51:47.232
d144ad60-873f-4880-be08-d318558c1792	Client Onboarding Follow-up	\N	High	Completed	\N	\N	2026-08-13 10:52:02.963	2026-08-13 10:52:02.983
2e99552b-221d-4eba-9154-e44908daf2d5	Client Onboarding Follow-up	\N	High	Completed	\N	\N	2026-08-13 10:52:16.56	2026-08-13 10:52:16.587
b2f50bc2-5a0b-4cbb-8912-be17536c4754	Client Onboarding Follow-up	\N	High	Completed	\N	\N	2026-08-13 10:52:35.677	2026-08-13 10:52:35.694
5ce25b24-d641-47dc-b814-8335f8ca55d0	Client Onboarding Follow-up	\N	High	Completed	\N	\N	2026-08-13 10:53:00.231	2026-08-13 10:53:00.247
369d2299-b692-4499-b1cc-d276e5de9442	Client Onboarding Follow-up	\N	High	Completed	\N	\N	2026-08-13 10:53:10.038	2026-08-13 10:53:10.054
e9390afb-6b60-4182-b15c-e7b9d4b84338	Client Onboarding Follow-up	\N	High	Completed	\N	\N	2026-08-13 10:53:19.205	2026-08-13 10:53:19.227
c67a191a-022d-48d7-9798-52652da9e9cd	Client Onboarding Follow-up	\N	High	Completed	\N	\N	2026-08-13 10:53:54.986	2026-08-13 10:53:55.026
cc165876-53a9-45c9-8107-a1fce1ab0c8e	Client Onboarding Follow-up	\N	High	Completed	\N	\N	2026-08-13 10:54:33.966	2026-08-13 10:54:33.988
\.


--
-- Data for Name: user_invitations; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.user_invitations (id, email, name, "departmentId", "roleId", token, status, "expiresAt", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: users; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.users (id, email, password, "firstName", "lastName", "employeeCode", mobile, designation, "departmentId", "reportingManagerId", "approverId", "locationId", "loginAccess", "lastLogin", "isActive", status, "deletedAt", "createdAt", "updatedAt") FROM stdin;
7842336d-04af-451f-b1ac-2a23f7f99f7d	uat_repb@orbit.com	$2b$10$DcLC1uxO8ULjl/yTENGMCOoPyXwi8ow3w4Jx08lklp23KRt98LOEO	UAT	RepB	\N	\N	\N	\N	\N	\N	\N	t	2026-08-13 10:38:53.932	t	Active	\N	2026-08-13 10:38:23.61	2026-08-13 10:38:53.938
bf49feca-e6eb-4783-90a0-9a9b68fefc50	uat_emp@orbit.com	$2b$10$0SkFHcn/cd9x5Dl5Dat7XuJgY8vYXeLFIU9t7/PSuhTXxAALWm31G	UAT	Employee	\N	\N	\N	\N	\N	\N	\N	t	2026-08-13 10:38:54.172	t	Active	\N	2026-08-13 10:38:23.917	2026-08-13 10:38:54.178
e94ae012-c816-4720-91f8-9efe0293d885	reset_user_1786618398966@orbit.com	$2b$10$iqgyyM0Wn/JCqB24WDb9hO4WGLkW8QZ.lBBXWoLcjqzZrrJ0pJVAG	ResetTest	User	\N	\N	\N	\N	\N	\N	\N	t	\N	t	Active	\N	2026-08-13 10:53:19.129	2026-08-13 10:53:19.129
2cfc328e-bad6-43d5-8603-405802450d8c	tempuser@auditcorp.com	$2b$10$uHrohJTMBzMBaVWzOx05de7VW0jwUTxQpjJCQtMbBGVH/q63HNJ6e	Temp	User	\N	\N	\N	\N	\N	\N	\N	t	\N	t	Inactive	2026-08-12 09:50:27.119	2026-08-12 09:50:26.955	2026-08-12 09:50:27.123
6babeee5-a7ae-4ad0-a379-f5dd766c84e8	temp_user@orbit.com	$2b$10$2jMY0W3sDqBum6Q6Sa7OfemZxFcX7uSSi..ULH1/76M5Wya6DXl4G	TempUpdated	Tester	\N	\N	\N	\N	\N	\N	\N	f	\N	t	Active	\N	2026-08-13 10:38:54.616	2026-08-13 10:38:54.686
7815b46e-0349-4cf2-b724-08a5ed7410e7	admin@example.com	$2b$10$wFfUGvisQlZJsoupDKm2d.RlYub6lhYhVB2IDfpPHVcrOUYGuyZBa	System	Administrator	\N	\N	\N	\N	\N	\N	\N	t	2026-08-14 09:30:22.934	t	Active	\N	2026-08-12 09:16:12.563	2026-08-14 09:30:22.935
d3191b20-98c0-4697-8602-d4a242e5e509	reset_user_1786618473316@orbit.com	$2b$10$9keWzXf/MSVsxXBGOWbC5eB1PQ9gqqD8nFnhHhdsSRbSz9Sv1ZuDm	ResetTest	User	\N	\N	\N	\N	\N	\N	\N	t	2026-08-13 10:54:33.91	t	Active	\N	2026-08-13 10:54:33.481	2026-08-13 10:54:33.926
2feba58b-2d4a-47a1-8577-aecccbee7e92	reset_user_1786618424356@orbit.com	$2b$10$bSVBSCsVM38bAxMJ33jEBOMiad7PWL6iwtuJ6nxB5S5BNmkX097W.	ResetTest	User	\N	\N	\N	\N	\N	\N	\N	t	\N	t	Active	\N	2026-08-13 10:53:44.54	2026-08-13 10:53:44.54
dfad55ff-04d8-44c9-8af8-f09f2c09435c	reset_user_1786618336367@orbit.com	$2b$10$z8g4LfLZplY9eZCpNnq58Ohn8JEPP9vpOHTytfbyPywJ/GeeqTmv2	ResetTest	User	\N	\N	\N	\N	\N	\N	\N	t	\N	t	Active	\N	2026-08-13 10:52:16.502	2026-08-13 10:52:16.502
632e03da-05fc-402b-8dd5-365f144edcd7	uat_superadmin@orbit.com	$2b$10$sYkuW/4Ohs1tWkWxGLgzlOdQf9BvCYca/mwNlw42hSf//AvycQjde	UAT	SuperAdmin	\N	\N	\N	\N	\N	\N	\N	t	2026-08-13 10:38:52.791	t	Active	\N	2026-08-13 10:38:22.322	2026-08-13 10:38:52.797
de138bf7-d40f-4b8b-841e-49089728aa46	demo@example.com	$2b$10$AlRtNQ08nwgmEZYxApXhJOVIf9Tg8G4N0nKgAeFK9qQs82tCvYxcC	demo		dmc-01	test@123456	test	\N	7815b46e-0349-4cf2-b724-08a5ed7410e7	7815b46e-0349-4cf2-b724-08a5ed7410e7	\N	t	2026-08-12 11:03:26.158	t	Active	\N	2026-08-12 11:02:58.207	2026-08-13 10:26:36.529
e6782f18-fe3b-479e-ab2a-4d8980b2d7ac	sarah.jones@erp-pro.com	$2b$10$ysLTTpZLABhBpkviPKJDNOqu1L7/BPXq8jHMQ4llu6g3hZLuuhwpK	Sarah	Jones	EMP002	\N	\N	6d26085e-7d85-45f2-9a49-cd6033c1866c	\N	\N	054a9230-6e0b-41bf-aa9c-608fcf80e211	t	\N	t	Active	\N	2026-08-13 10:26:55.774	2026-08-13 10:26:55.774
c42de54b-8014-4b22-bb0e-6379c7d8a05b	mike.ross@erp-pro.com	$2b$10$ysLTTpZLABhBpkviPKJDNOqu1L7/BPXq8jHMQ4llu6g3hZLuuhwpK	Mike	Ross	EMP003	\N	\N	6d26085e-7d85-45f2-9a49-cd6033c1866c	\N	\N	fd7e9e1b-5965-4fee-8f9a-47dc167ab51d	t	\N	t	Active	\N	2026-08-13 10:26:55.78	2026-08-13 10:26:55.78
e92ccf2a-c4ae-454d-a60b-1bb677919f80	emma.finance@erp-pro.com	$2b$10$ysLTTpZLABhBpkviPKJDNOqu1L7/BPXq8jHMQ4llu6g3hZLuuhwpK	Emma	Watson	EMP004	\N	\N	c313f52b-69c1-407d-afff-66d73790873e	\N	\N	054a9230-6e0b-41bf-aa9c-608fcf80e211	t	\N	t	Active	\N	2026-08-13 10:26:55.787	2026-08-13 10:26:55.787
68ad6db6-e5c9-41fe-821d-0ce10f9c0355	john.ops@erp-pro.com	$2b$10$ysLTTpZLABhBpkviPKJDNOqu1L7/BPXq8jHMQ4llu6g3hZLuuhwpK	John	Doe	EMP005	\N	\N	1fe79653-dff4-4944-8dd9-855b62957bcd	\N	\N	fd7e9e1b-5965-4fee-8f9a-47dc167ab51d	t	\N	t	Active	\N	2026-08-13 10:26:55.794	2026-08-13 10:26:55.794
6dc0ad47-12ef-49ce-97b1-1b61531c9d5e	uat_admin@orbit.com	$2b$10$HMY1tapSnXkzFwouhGddS.5XSa0TJ.jJJ4zSyxPyA6hB5kIN4OIZW	UAT	Admin	\N	\N	\N	\N	\N	\N	\N	t	2026-08-13 10:38:53.14	t	Active	\N	2026-08-13 10:38:22.712	2026-08-13 10:38:53.146
89a16210-5252-435e-baaf-6755fddc4306	uat_salesmanager@orbit.com	$2b$10$72F1j3ERy9lk/dF9kE1LL.FLjWlccD.E0cnGH8/hlvSRIGP0DmSR6	UAT	SalesManager	\N	\N	\N	\N	\N	\N	\N	t	2026-08-13 10:38:53.432	t	Active	\N	2026-08-13 10:38:23.084	2026-08-13 10:38:53.438
1205d820-f322-4cd2-8f03-4743835c858a	reset_user_1786618355443@orbit.com	$2b$10$8kP9WJW55xiEY732h9FKy.9nXj6X9yR4QoRHUKgI0dA8qosn34mHi	ResetTest	User	\N	\N	\N	\N	\N	\N	\N	t	\N	t	Active	\N	2026-08-13 10:52:35.615	2026-08-13 10:52:35.615
1d9b4b07-6410-439d-a04e-0cd144b5aa52	reset_user_1786618434457@orbit.com	$2b$10$9XcG.FSjBaj1eolpQCVxtO4wU98jVg80vZzWqoOW4ax8SGdXiOCUy	ResetTest	User	\N	\N	\N	\N	\N	\N	\N	t	2026-08-13 10:53:54.76	t	Active	\N	2026-08-13 10:53:54.612	2026-08-13 10:53:54.763
ae4d8684-41b3-4cc4-9260-e80f69e50877	reset_user_1786618379908@orbit.com	$2b$10$eJ8Z1eYEWzzdsoUKdBTAweIz0dund9tjQGSKDdijfjFu9a8NZabma	ResetTest	User	\N	\N	\N	\N	\N	\N	\N	t	\N	t	Active	\N	2026-08-13 10:53:00.161	2026-08-13 10:53:00.161
ed2ddb3b-03bb-41b4-a5e2-c451a503739a	uat_repa@orbit.com	$2b$10$2TSHJb9SlxDe6Uznj10xtu43dZeAZoKh4OyFqXvzCzF8gvZhBYUha	UAT	RepA	\N	\N	\N	\N	\N	\N	\N	t	2026-08-13 10:54:33.295	t	Active	\N	2026-08-13 10:38:23.344	2026-08-13 10:54:33.311
408357f8-3a32-45a9-ba52-006644cd21c4	reset_test_1786618276605@orbit.com	$2b$10$zemHu8NDs9jGwJ.Nwo49heXKm61HJLC0o/GCHNEzCHkipOOz/lm3K	Reset	Tester	\N	\N	\N	\N	\N	\N	\N	t	\N	t	Active	\N	2026-08-13 10:51:16.76	2026-08-13 10:51:16.76
ac40fdec-0ea2-4401-95c1-5c36836c936e	reset_test_1786618289007@orbit.com	$2b$10$Qu9XPgXjzsLqFm9pNxDCO.ghZZZqJ0j4q0GbZecZaXnb/VrGhdMvq	Reset	Tester	\N	\N	\N	\N	\N	\N	\N	t	\N	t	Active	\N	2026-08-13 10:51:29.163	2026-08-13 10:51:29.163
6b4e4ea2-22a7-4e96-bd7f-0a7cf9e9ef4c	reset_user_1786618389811@orbit.com	$2b$10$kajONLdGV9MeIk/PAdzR3OZbDmE/AbjENiHEjk3mJ0RdpzXSbzjSG	ResetTest	User	\N	\N	\N	\N	\N	\N	\N	t	\N	t	Active	\N	2026-08-13 10:53:09.982	2026-08-13 10:53:09.982
c4ef4694-142e-4001-bd5b-c0f1b2ca2edf	admin@erp-pro.com	$2b$10$ysLTTpZLABhBpkviPKJDNOqu1L7/BPXq8jHMQ4llu6g3hZLuuhwpK	System	Admin	EMP001	\N	\N	73aaab4e-c416-4a95-afd8-8128e2e141ee	\N	\N	054a9230-6e0b-41bf-aa9c-608fcf80e211	t	2026-08-14 09:28:52.919	t	Active	\N	2026-08-13 10:26:55.758	2026-08-14 09:28:52.933
\.


--
-- Data for Name: vendor_bill_items; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.vendor_bill_items (id, "billId", "productId", "productName", description, quantity, "unitPrice", "taxPercent", "taxAmount", "discountPercent", "discountAmount", "lineTotal", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: vendor_bill_payments; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.vendor_bill_payments (id, "billId", amount, "paymentMethod", "referenceNo", "paymentDate", notes, "createdBy", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: vendor_bills; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.vendor_bills (id, number, "vendorId", "vendorName", "purchaseOrderId", "issueDate", "dueDate", currency, subtotal, "taxAmount", "discountAmount", "totalAmount", "paidAmount", balance, status, notes, terms, "createdBy", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Data for Name: vendors; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.vendors (id, name, "contactPerson", email, phone, website, "taxNumber", currency, "paymentTerms", "billingAddressLine1", "billingAddressLine2", city, state, country, postcode, status, "createdAt", "updatedAt") FROM stdin;
90d11f86-416a-4a01-9177-f62807ec1f64	Audit Vendor Inc	\N	\N	\N	\N	\N	USD	30	\N	\N	\N	\N	\N	\N	Active	2026-08-12 09:53:37.131	2026-08-12 09:53:37.131
\.


--
-- Data for Name: warehouses; Type: TABLE DATA; Schema: public; Owner: orbit_admin
--

COPY public.warehouses (id, name, location, "managerId", "createdAt", "updatedAt") FROM stdin;
\.


--
-- Name: _RoleToUser _RoleToUser_AB_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public."_RoleToUser"
    ADD CONSTRAINT "_RoleToUser_AB_pkey" PRIMARY KEY ("A", "B");


--
-- Name: _TodoAssignees _TodoAssignees_AB_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public."_TodoAssignees"
    ADD CONSTRAINT "_TodoAssignees_AB_pkey" PRIMARY KEY ("A", "B");


--
-- Name: activities activities_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.activities
    ADD CONSTRAINT activities_pkey PRIMARY KEY (id);


--
-- Name: app_modules app_modules_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.app_modules
    ADD CONSTRAINT app_modules_pkey PRIMARY KEY (id);


--
-- Name: audit_logs audit_logs_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT audit_logs_pkey PRIMARY KEY (id);


--
-- Name: categories categories_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.categories
    ADD CONSTRAINT categories_pkey PRIMARY KEY (id);


--
-- Name: contacts contacts_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.contacts
    ADD CONSTRAINT contacts_pkey PRIMARY KEY (id);


--
-- Name: currencies currencies_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.currencies
    ADD CONSTRAINT currencies_pkey PRIMARY KEY (id);


--
-- Name: customers customers_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT customers_pkey PRIMARY KEY (id);


--
-- Name: departments departments_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.departments
    ADD CONSTRAINT departments_pkey PRIMARY KEY (id);


--
-- Name: email_templates email_templates_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.email_templates
    ADD CONSTRAINT email_templates_pkey PRIMARY KEY (id);


--
-- Name: expenses expenses_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT expenses_pkey PRIMARY KEY (id);


--
-- Name: finance_dashboard_cache finance_dashboard_cache_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.finance_dashboard_cache
    ADD CONSTRAINT finance_dashboard_cache_pkey PRIMARY KEY (id);


--
-- Name: goods_receipt_items goods_receipt_items_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.goods_receipt_items
    ADD CONSTRAINT goods_receipt_items_pkey PRIMARY KEY (id);


--
-- Name: goods_receipts goods_receipts_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.goods_receipts
    ADD CONSTRAINT goods_receipts_pkey PRIMARY KEY (id);


--
-- Name: inventory_adjustments inventory_adjustments_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.inventory_adjustments
    ADD CONSTRAINT inventory_adjustments_pkey PRIMARY KEY (id);


--
-- Name: inventory_categories inventory_categories_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.inventory_categories
    ADD CONSTRAINT inventory_categories_pkey PRIMARY KEY (id);


--
-- Name: inventory_movements inventory_movements_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT inventory_movements_pkey PRIMARY KEY (id);


--
-- Name: inventory_products inventory_products_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.inventory_products
    ADD CONSTRAINT inventory_products_pkey PRIMARY KEY (id);


--
-- Name: invoices invoices_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.invoices
    ADD CONSTRAINT invoices_pkey PRIMARY KEY (id);


--
-- Name: leads leads_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT leads_pkey PRIMARY KEY (id);


--
-- Name: ledger_entries ledger_entries_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.ledger_entries
    ADD CONSTRAINT ledger_entries_pkey PRIMARY KEY (id);


--
-- Name: locations locations_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.locations
    ADD CONSTRAINT locations_pkey PRIMARY KEY (id);


--
-- Name: notifications notifications_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT notifications_pkey PRIMARY KEY (id);


--
-- Name: number_series number_series_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.number_series
    ADD CONSTRAINT number_series_pkey PRIMARY KEY (id);


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (id);


--
-- Name: password_reset_requests password_reset_requests_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.password_reset_requests
    ADD CONSTRAINT password_reset_requests_pkey PRIMARY KEY (id);


--
-- Name: payments payments_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT payments_pkey PRIMARY KEY (id);


--
-- Name: permissions permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.permissions
    ADD CONSTRAINT permissions_pkey PRIMARY KEY (id);


--
-- Name: purchase_order_items purchase_order_items_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.purchase_order_items
    ADD CONSTRAINT purchase_order_items_pkey PRIMARY KEY (id);


--
-- Name: purchase_orders purchase_orders_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT purchase_orders_pkey PRIMARY KEY (id);


--
-- Name: quotations quotations_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.quotations
    ADD CONSTRAINT quotations_pkey PRIMARY KEY (id);


--
-- Name: role_permissions role_permissions_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT role_permissions_pkey PRIMARY KEY (id);


--
-- Name: roles roles_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.roles
    ADD CONSTRAINT roles_pkey PRIMARY KEY (id);


--
-- Name: settings settings_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.settings
    ADD CONSTRAINT settings_pkey PRIMARY KEY (id);


--
-- Name: tax_rates tax_rates_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.tax_rates
    ADD CONSTRAINT tax_rates_pkey PRIMARY KEY (id);


--
-- Name: ticket_activities ticket_activities_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.ticket_activities
    ADD CONSTRAINT ticket_activities_pkey PRIMARY KEY (id);


--
-- Name: ticket_messages ticket_messages_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.ticket_messages
    ADD CONSTRAINT ticket_messages_pkey PRIMARY KEY (id);


--
-- Name: ticket_notes ticket_notes_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.ticket_notes
    ADD CONSTRAINT ticket_notes_pkey PRIMARY KEY (id);


--
-- Name: tickets tickets_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT tickets_pkey PRIMARY KEY (id);


--
-- Name: todo_groups todo_groups_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.todo_groups
    ADD CONSTRAINT todo_groups_pkey PRIMARY KEY (id);


--
-- Name: todos todos_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.todos
    ADD CONSTRAINT todos_pkey PRIMARY KEY (id);


--
-- Name: user_invitations user_invitations_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.user_invitations
    ADD CONSTRAINT user_invitations_pkey PRIMARY KEY (id);


--
-- Name: users users_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT users_pkey PRIMARY KEY (id);


--
-- Name: vendor_bill_items vendor_bill_items_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.vendor_bill_items
    ADD CONSTRAINT vendor_bill_items_pkey PRIMARY KEY (id);


--
-- Name: vendor_bill_payments vendor_bill_payments_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.vendor_bill_payments
    ADD CONSTRAINT vendor_bill_payments_pkey PRIMARY KEY (id);


--
-- Name: vendor_bills vendor_bills_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.vendor_bills
    ADD CONSTRAINT vendor_bills_pkey PRIMARY KEY (id);


--
-- Name: vendors vendors_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.vendors
    ADD CONSTRAINT vendors_pkey PRIMARY KEY (id);


--
-- Name: warehouses warehouses_pkey; Type: CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.warehouses
    ADD CONSTRAINT warehouses_pkey PRIMARY KEY (id);


--
-- Name: _RoleToUser_B_index; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE INDEX "_RoleToUser_B_index" ON public."_RoleToUser" USING btree ("B");


--
-- Name: _TodoAssignees_B_index; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE INDEX "_TodoAssignees_B_index" ON public."_TodoAssignees" USING btree ("B");


--
-- Name: app_modules_name_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX app_modules_name_key ON public.app_modules USING btree (name);


--
-- Name: app_modules_slug_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX app_modules_slug_key ON public.app_modules USING btree (slug);


--
-- Name: currencies_code_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX currencies_code_key ON public.currencies USING btree (code);


--
-- Name: departments_name_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX departments_name_key ON public.departments USING btree (name);


--
-- Name: email_templates_name_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX email_templates_name_key ON public.email_templates USING btree (name);


--
-- Name: finance_dashboard_cache_key_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX finance_dashboard_cache_key_key ON public.finance_dashboard_cache USING btree (key);


--
-- Name: goods_receipts_number_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX goods_receipts_number_key ON public.goods_receipts USING btree (number);


--
-- Name: inventory_categories_name_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX inventory_categories_name_key ON public.inventory_categories USING btree (name);


--
-- Name: inventory_categories_slug_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX inventory_categories_slug_key ON public.inventory_categories USING btree (slug);


--
-- Name: inventory_products_sku_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX inventory_products_sku_key ON public.inventory_products USING btree (sku);


--
-- Name: invoices_number_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX invoices_number_key ON public.invoices USING btree (number);


--
-- Name: locations_name_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX locations_name_key ON public.locations USING btree (name);


--
-- Name: number_series_name_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX number_series_name_key ON public.number_series USING btree (name);


--
-- Name: orders_number_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX orders_number_key ON public.orders USING btree (number);


--
-- Name: orders_quotationId_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX "orders_quotationId_key" ON public.orders USING btree ("quotationId");


--
-- Name: payments_receiptNumber_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX "payments_receiptNumber_key" ON public.payments USING btree ("receiptNumber");


--
-- Name: permissions_name_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX permissions_name_key ON public.permissions USING btree (name);


--
-- Name: purchase_orders_number_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX purchase_orders_number_key ON public.purchase_orders USING btree (number);


--
-- Name: quotations_number_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX quotations_number_key ON public.quotations USING btree (number);


--
-- Name: role_permissions_roleId_permissionId_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX "role_permissions_roleId_permissionId_key" ON public.role_permissions USING btree ("roleId", "permissionId");


--
-- Name: roles_name_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX roles_name_key ON public.roles USING btree (name);


--
-- Name: settings_key_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX settings_key_key ON public.settings USING btree (key);


--
-- Name: tickets_ticketNumber_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX "tickets_ticketNumber_key" ON public.tickets USING btree ("ticketNumber");


--
-- Name: todo_groups_name_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX todo_groups_name_key ON public.todo_groups USING btree (name);


--
-- Name: user_invitations_email_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX user_invitations_email_key ON public.user_invitations USING btree (email);


--
-- Name: user_invitations_token_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX user_invitations_token_key ON public.user_invitations USING btree (token);


--
-- Name: users_email_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX users_email_key ON public.users USING btree (email);


--
-- Name: users_employeeCode_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX "users_employeeCode_key" ON public.users USING btree ("employeeCode");


--
-- Name: vendor_bills_number_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX vendor_bills_number_key ON public.vendor_bills USING btree (number);


--
-- Name: vendors_name_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX vendors_name_key ON public.vendors USING btree (name);


--
-- Name: warehouses_name_key; Type: INDEX; Schema: public; Owner: orbit_admin
--

CREATE UNIQUE INDEX warehouses_name_key ON public.warehouses USING btree (name);


--
-- Name: _RoleToUser _RoleToUser_A_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public."_RoleToUser"
    ADD CONSTRAINT "_RoleToUser_A_fkey" FOREIGN KEY ("A") REFERENCES public.roles(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: _RoleToUser _RoleToUser_B_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public."_RoleToUser"
    ADD CONSTRAINT "_RoleToUser_B_fkey" FOREIGN KEY ("B") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: _TodoAssignees _TodoAssignees_A_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public."_TodoAssignees"
    ADD CONSTRAINT "_TodoAssignees_A_fkey" FOREIGN KEY ("A") REFERENCES public.todos(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: _TodoAssignees _TodoAssignees_B_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public."_TodoAssignees"
    ADD CONSTRAINT "_TodoAssignees_B_fkey" FOREIGN KEY ("B") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: activities activities_vendorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.activities
    ADD CONSTRAINT "activities_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES public.vendors(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: audit_logs audit_logs_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.audit_logs
    ADD CONSTRAINT "audit_logs_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: contacts contacts_assignedUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.contacts
    ADD CONSTRAINT "contacts_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: contacts contacts_customerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.contacts
    ADD CONSTRAINT "contacts_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES public.customers(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: customers customers_assignedUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.customers
    ADD CONSTRAINT "customers_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: expenses expenses_categoryId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.expenses
    ADD CONSTRAINT "expenses_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES public.categories(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: goods_receipt_items goods_receipt_items_receiptId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.goods_receipt_items
    ADD CONSTRAINT "goods_receipt_items_receiptId_fkey" FOREIGN KEY ("receiptId") REFERENCES public.goods_receipts(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: goods_receipts goods_receipts_purchaseOrderId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.goods_receipts
    ADD CONSTRAINT "goods_receipts_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES public.purchase_orders(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: inventory_adjustments inventory_adjustments_approvedBy_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.inventory_adjustments
    ADD CONSTRAINT "inventory_adjustments_approvedBy_fkey" FOREIGN KEY ("approvedBy") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: inventory_adjustments inventory_adjustments_productId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.inventory_adjustments
    ADD CONSTRAINT "inventory_adjustments_productId_fkey" FOREIGN KEY ("productId") REFERENCES public.inventory_products(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: inventory_movements inventory_movements_createdBy_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT "inventory_movements_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: inventory_movements inventory_movements_productId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT "inventory_movements_productId_fkey" FOREIGN KEY ("productId") REFERENCES public.inventory_products(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: inventory_movements inventory_movements_warehouseId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.inventory_movements
    ADD CONSTRAINT "inventory_movements_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES public.warehouses(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: inventory_products inventory_products_categoryId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.inventory_products
    ADD CONSTRAINT "inventory_products_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES public.inventory_categories(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: inventory_products inventory_products_vendorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.inventory_products
    ADD CONSTRAINT "inventory_products_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES public.vendors(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: inventory_products inventory_products_warehouseId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.inventory_products
    ADD CONSTRAINT "inventory_products_warehouseId_fkey" FOREIGN KEY ("warehouseId") REFERENCES public.warehouses(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: leads leads_assignedUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.leads
    ADD CONSTRAINT "leads_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: notifications notifications_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.notifications
    ADD CONSTRAINT "notifications_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: password_reset_requests password_reset_requests_approverId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.password_reset_requests
    ADD CONSTRAINT "password_reset_requests_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: password_reset_requests password_reset_requests_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.password_reset_requests
    ADD CONSTRAINT "password_reset_requests_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: payments payments_invoiceId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.payments
    ADD CONSTRAINT "payments_invoiceId_fkey" FOREIGN KEY ("invoiceId") REFERENCES public.invoices(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: purchase_order_items purchase_order_items_purchaseOrderId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.purchase_order_items
    ADD CONSTRAINT "purchase_order_items_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES public.purchase_orders(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: purchase_orders purchase_orders_vendorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.purchase_orders
    ADD CONSTRAINT "purchase_orders_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES public.vendors(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: role_permissions role_permissions_permissionId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT "role_permissions_permissionId_fkey" FOREIGN KEY ("permissionId") REFERENCES public.permissions(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: role_permissions role_permissions_roleId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.role_permissions
    ADD CONSTRAINT "role_permissions_roleId_fkey" FOREIGN KEY ("roleId") REFERENCES public.roles(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: ticket_activities ticket_activities_ticketId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.ticket_activities
    ADD CONSTRAINT "ticket_activities_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES public.tickets(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ticket_messages ticket_messages_ticketId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.ticket_messages
    ADD CONSTRAINT "ticket_messages_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES public.tickets(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ticket_messages ticket_messages_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.ticket_messages
    ADD CONSTRAINT "ticket_messages_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: ticket_notes ticket_notes_ticketId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.ticket_notes
    ADD CONSTRAINT "ticket_notes_ticketId_fkey" FOREIGN KEY ("ticketId") REFERENCES public.tickets(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: ticket_notes ticket_notes_userId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.ticket_notes
    ADD CONSTRAINT "ticket_notes_userId_fkey" FOREIGN KEY ("userId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: tickets tickets_assignedUserId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT "tickets_assignedUserId_fkey" FOREIGN KEY ("assignedUserId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: tickets tickets_customerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.tickets
    ADD CONSTRAINT "tickets_customerId_fkey" FOREIGN KEY ("customerId") REFERENCES public.customers(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: todos todos_groupId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.todos
    ADD CONSTRAINT "todos_groupId_fkey" FOREIGN KEY ("groupId") REFERENCES public.todo_groups(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: users users_approverId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT "users_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: users users_departmentId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT "users_departmentId_fkey" FOREIGN KEY ("departmentId") REFERENCES public.departments(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: users users_locationId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT "users_locationId_fkey" FOREIGN KEY ("locationId") REFERENCES public.locations(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: users users_reportingManagerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.users
    ADD CONSTRAINT "users_reportingManagerId_fkey" FOREIGN KEY ("reportingManagerId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: vendor_bill_items vendor_bill_items_billId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.vendor_bill_items
    ADD CONSTRAINT "vendor_bill_items_billId_fkey" FOREIGN KEY ("billId") REFERENCES public.vendor_bills(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: vendor_bill_payments vendor_bill_payments_billId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.vendor_bill_payments
    ADD CONSTRAINT "vendor_bill_payments_billId_fkey" FOREIGN KEY ("billId") REFERENCES public.vendor_bills(id) ON UPDATE CASCADE ON DELETE CASCADE;


--
-- Name: vendor_bill_payments vendor_bill_payments_createdBy_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.vendor_bill_payments
    ADD CONSTRAINT "vendor_bill_payments_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: vendor_bills vendor_bills_createdBy_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.vendor_bills
    ADD CONSTRAINT "vendor_bills_createdBy_fkey" FOREIGN KEY ("createdBy") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: vendor_bills vendor_bills_purchaseOrderId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.vendor_bills
    ADD CONSTRAINT "vendor_bills_purchaseOrderId_fkey" FOREIGN KEY ("purchaseOrderId") REFERENCES public.purchase_orders(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- Name: vendor_bills vendor_bills_vendorId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.vendor_bills
    ADD CONSTRAINT "vendor_bills_vendorId_fkey" FOREIGN KEY ("vendorId") REFERENCES public.vendors(id) ON UPDATE CASCADE ON DELETE RESTRICT;


--
-- Name: warehouses warehouses_managerId_fkey; Type: FK CONSTRAINT; Schema: public; Owner: orbit_admin
--

ALTER TABLE ONLY public.warehouses
    ADD CONSTRAINT "warehouses_managerId_fkey" FOREIGN KEY ("managerId") REFERENCES public.users(id) ON UPDATE CASCADE ON DELETE SET NULL;


--
-- PostgreSQL database dump complete
--

\unrestrict vBaiFvkfap6QFn1DCbv1DroK5wvv1Bt8ijcsTmk1gyTEf86DXinKVJQv49qvKyW

