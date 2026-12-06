CREATE EXTENSION IF NOT EXISTS "pgcrypto";

CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  username VARCHAR(60) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) UNIQUE NOT NULL,
  role VARCHAR(30) NOT NULL CHECK (role IN ('Admin', 'FrontDesk', 'Housekeeping', 'POS_Cashier', 'Accountant')),
  department VARCHAR(100) NOT NULL,
  shift VARCHAR(80),
  avatar_initials VARCHAR(4) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS room_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  code VARCHAR(10) UNIQUE NOT NULL,
  name VARCHAR(100) NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  base_rate NUMERIC(12, 2) NOT NULL CHECK (base_rate >= 0),
  max_occupancy INT NOT NULL CHECK (max_occupancy >= 1),
  bed_configuration VARCHAR(100) NOT NULL,
  area_sqm INT NOT NULL CHECK (area_sqm > 0),
  amenities TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS rooms (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_number VARCHAR(20) UNIQUE NOT NULL,
  floor INT NOT NULL CHECK (floor >= 1),
  room_type_id UUID NOT NULL REFERENCES room_types(id) ON DELETE RESTRICT,
  status VARCHAR(25) NOT NULL DEFAULT 'Available' CHECK (status IN ('Available', 'Occupied', 'Dirty', 'Cleaning', 'Inspected', 'OutOfService')),
  is_smoking BOOLEAN NOT NULL DEFAULT FALSE,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS guests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name VARCHAR(80) NOT NULL,
  last_name VARCHAR(80) NOT NULL,
  email VARCHAR(160) NOT NULL,
  phone VARCHAR(40) NOT NULL,
  nationality VARCHAR(80) NOT NULL DEFAULT 'Filipino',
  id_type VARCHAR(30) NOT NULL CHECK (id_type IN ('Passport', 'DriversLicense', 'NationalID', 'CompanyID')),
  id_number VARCHAR(80) NOT NULL,
  address TEXT,
  date_of_birth DATE,
  vip_tier VARCHAR(20) NOT NULL DEFAULT 'Standard' CHECK (vip_tier IN ('Standard', 'Silver', 'Gold', 'Platinum')),
  preferences TEXT,
  notes TEXT,
  total_stays INT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  confirmation_code VARCHAR(30) UNIQUE NOT NULL,
  guest_id UUID NOT NULL REFERENCES guests(id) ON DELETE RESTRICT,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  check_in_date DATE NOT NULL,
  check_out_date DATE NOT NULL,
  nights INT NOT NULL CHECK (nights >= 1),
  adults INT NOT NULL DEFAULT 1 CHECK (adults >= 1),
  children INT NOT NULL DEFAULT 0 CHECK (children >= 0),
  nightly_rate NUMERIC(12, 2) NOT NULL CHECK (nightly_rate >= 0),
  total_room_charge NUMERIC(12, 2) NOT NULL CHECK (total_room_charge >= 0),
  status VARCHAR(25) NOT NULL DEFAULT 'Confirmed' CHECK (status IN ('Pending', 'Confirmed', 'CheckedIn', 'CheckedOut', 'Cancelled', 'NoShow')),
  source VARCHAR(30) NOT NULL DEFAULT 'DirectPhone' CHECK (source IN ('WalkIn', 'DirectPhone', 'Website', 'OTA', 'Corporate')),
  special_requests TEXT,
  checked_in_at TIMESTAMPTZ,
  checked_out_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_dates CHECK (check_out_date > check_in_date)
);

CREATE TABLE IF NOT EXISTS folios (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  folio_number VARCHAR(30) UNIQUE NOT NULL,
  reservation_id UUID UNIQUE NOT NULL REFERENCES reservations(id) ON DELETE CASCADE,
  guest_id UUID NOT NULL REFERENCES guests(id) ON DELETE RESTRICT,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE RESTRICT,
  status VARCHAR(20) NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'Settled', 'Voided')),
  subtotal_charges NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_taxes NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_service_charges NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_charges NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_payments NUMERIC(12, 2) NOT NULL DEFAULT 0,
  balance_due NUMERIC(12, 2) NOT NULL DEFAULT 0,
  settled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS folio_charges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  folio_id UUID NOT NULL REFERENCES folios(id) ON DELETE CASCADE,
  charge_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  category VARCHAR(30) NOT NULL CHECK (category IN ('Room', 'POS', 'Spa', 'Laundry', 'Minibar', 'Transport', 'Adjustment')),
  description TEXT NOT NULL,
  quantity INT NOT NULL DEFAULT 1 CHECK (quantity >= 1),
  unit_price NUMERIC(12, 2) NOT NULL,
  tax_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  service_charge_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12, 2) NOT NULL,
  reference_id VARCHAR(80),
  posted_by VARCHAR(120) NOT NULL,
  is_voided BOOLEAN NOT NULL DEFAULT FALSE,
  void_reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS folio_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  folio_id UUID NOT NULL REFERENCES folios(id) ON DELETE CASCADE,
  payment_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  method VARCHAR(30) NOT NULL CHECK (method IN ('Cash', 'Card', 'EWallet', 'BankTransfer')),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount > 0),
  reference_number VARCHAR(100),
  received_by VARCHAR(120) NOT NULL,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS housekeeping_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  task_type VARCHAR(30) NOT NULL CHECK (task_type IN ('CheckoutClean', 'StayoverClean', 'DeepClean', 'Turndown')),
  status VARCHAR(25) NOT NULL DEFAULT 'Pending' CHECK (status IN ('Pending', 'InProgress', 'Completed', 'Inspected')),
  priority VARCHAR(20) NOT NULL DEFAULT 'Normal' CHECK (priority IN ('Low', 'Normal', 'High', 'Urgent')),
  assigned_staff_name VARCHAR(120) NOT NULL DEFAULT 'Unassigned',
  notes TEXT,
  scheduled_date DATE NOT NULL DEFAULT CURRENT_DATE,
  started_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  inspected_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS maintenance_tickets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number VARCHAR(30) UNIQUE NOT NULL,
  room_id UUID NOT NULL REFERENCES rooms(id) ON DELETE CASCADE,
  title VARCHAR(180) NOT NULL,
  category VARCHAR(40) NOT NULL CHECK (category IN ('Plumbing', 'Electrical', 'HVAC', 'Furniture', 'Appliance', 'Other')),
  priority VARCHAR(20) NOT NULL DEFAULT 'Normal' CHECK (priority IN ('Low', 'Normal', 'High', 'Urgent')),
  status VARCHAR(25) NOT NULL DEFAULT 'Open' CHECK (status IN ('Open', 'InProgress', 'Resolved')),
  reported_by VARCHAR(120) NOT NULL,
  assigned_technician VARCHAR(120) NOT NULL DEFAULT 'Unassigned',
  mark_out_of_service BOOLEAN NOT NULL DEFAULT FALSE,
  description TEXT NOT NULL,
  resolution_notes TEXT,
  resolved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS menu_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sku VARCHAR(30) UNIQUE NOT NULL,
  name VARCHAR(140) NOT NULL,
  category VARCHAR(40) NOT NULL CHECK (category IN ('Breakfast', 'Mains', 'Beverages', 'Coffee & Pastry', 'Desserts', 'Minibar')),
  price NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
  description TEXT,
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  prep_time_minutes INT NOT NULL DEFAULT 10,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pos_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number VARCHAR(30) UNIQUE NOT NULL,
  outlet VARCHAR(60) NOT NULL,
  table_number VARCHAR(20),
  subtotal NUMERIC(12, 2) NOT NULL DEFAULT 0,
  service_charge NUMERIC(12, 2) NOT NULL DEFAULT 0,
  tax NUMERIC(12, 2) NOT NULL DEFAULT 0,
  total_amount NUMERIC(12, 2) NOT NULL DEFAULT 0,
  status VARCHAR(30) NOT NULL CHECK (status IN ('Open', 'Preparing', 'Served', 'ChargedToRoom', 'Paid', 'Voided')),
  payment_method VARCHAR(30) CHECK (payment_method IN ('Cash', 'Card', 'EWallet', 'BankTransfer')),
  charged_folio_id UUID REFERENCES folios(id) ON DELETE SET NULL,
  cashier_name VARCHAR(120) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS pos_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES pos_orders(id) ON DELETE CASCADE,
  menu_item_id UUID REFERENCES menu_items(id) ON DELETE SET NULL,
  item_name VARCHAR(140) NOT NULL,
  unit_price NUMERIC(12, 2) NOT NULL,
  quantity INT NOT NULL CHECK (quantity >= 1),
  line_total NUMERIC(12, 2) NOT NULL,
  notes TEXT
);

CREATE INDEX IF NOT EXISTS idx_reservations_dates ON reservations (check_in_date, check_out_date, status);
CREATE INDEX IF NOT EXISTS idx_reservations_room ON reservations (room_id);
CREATE INDEX IF NOT EXISTS idx_rooms_status ON rooms (status, floor);
CREATE INDEX IF NOT EXISTS idx_folios_status ON folios (status);
CREATE INDEX IF NOT EXISTS idx_hk_tasks_status ON housekeeping_tasks (status, scheduled_date);
CREATE INDEX IF NOT EXISTS idx_pos_orders_created ON pos_orders (created_at DESC);
