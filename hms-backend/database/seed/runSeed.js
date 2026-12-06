const bcrypt = require('bcryptjs');
const db = require('../../src/config/db');
const { withTransaction } = require('../../src/utils/transaction');
const { isoDateOffset } = require('../../src/utils/dateRange');

async function runSeed() {
  const passwordHash = await bcrypt.hash('password123', 10);

  await withTransaction(async (client) => {
    const staff = [
      ['admin', 'Elena Vance', 'elena.vance@aureliagrand.ph', 'Admin', 'Executive Management', 'Day Shift (08:00 - 17:00)', 'EV'],
      ['frontdesk', 'Marco Santos', 'marco.santos@aureliagrand.ph', 'FrontDesk', 'Front Office', 'AM Shift (07:00 - 15:00)', 'MS'],
      ['housekeeping', 'Clara Mendoza', 'clara.mendoza@aureliagrand.ph', 'Housekeeping', 'Housekeeping & Engineering', 'Morning Shift (06:00 - 14:00)', 'CM'],
      ['cashier', 'Rafael Cruz', 'rafael.cruz@aureliagrand.ph', 'POS_Cashier', 'Food & Beverage', 'Day Shift (09:00 - 18:00)', 'RC'],
      ['accountant', 'Beatriz Lim', 'beatriz.lim@aureliagrand.ph', 'Accountant', 'Finance & Audit', 'Office Hours (09:00 - 18:00)', 'BL'],
    ];

    for (const [username, fullName, email, role, department, shift, initials] of staff) {
      await client.query(
        `INSERT INTO users (username, password_hash, full_name, email, role, department, shift, avatar_initials)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (username) DO NOTHING`,
        [username, passwordHash, fullName, email, role, department, shift, initials],
      );
    }

    const roomTypes = [
      ['STD', 'Standard Deluxe', 'Refined city-view room with ergonomic workspace and rain shower.', 4500, 2, '1 Queen Bed', 28, ['High-Speed Wi-Fi', 'Smart TV 50"', 'Rain Shower']],
      ['SUP', 'Superior Twin / King', 'Spacious corner room overlooking the skyline with lounge seating.', 6200, 3, '1 King or 2 Double Beds', 36, ['High-Speed Wi-Fi', 'Smart TV 55"', 'Soaking Tub', 'Minibar']],
      ['EXE', 'Executive Suite', 'Separate living salon, dining nook, and Club Lounge privileges.', 9800, 4, '1 King Bed + Sofa Bed', 58, ['Club Lounge Access', 'Separate Living Room', 'Bathtub']],
      ['PRE', 'Presidential Suite', 'Top-floor panoramic sanctuary with private dining room.', 18500, 4, '1 California King Bed', 112, ['Butler Service', 'Private Dining', 'Jacuzzi Spa']],
    ];

    const typeIdByCode = {};
    for (const [code, name, desc, rate, maxOcc, beds, area, amenities] of roomTypes) {
      const res = await client.query(
        `INSERT INTO room_types (code, name, description, base_rate, max_occupancy, bed_configuration, area_sqm, amenities)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (code) DO UPDATE SET name = EXCLUDED.name
         RETURNING id, code`,
        [code, name, desc, rate, maxOcc, beds, area, amenities],
      );
      typeIdByCode[res.rows[0].code] = res.rows[0].id;
    }

    const rooms = [
      ['201', 2, 'STD', 'Occupied', false, null],
      ['202', 2, 'STD', 'Available', false, null],
      ['203', 2, 'STD', 'Dirty', false, 'Guest checked out early morning'],
      ['204', 2, 'STD', 'Cleaning', true, null],
      ['301', 3, 'SUP', 'Occupied', false, null],
      ['302', 3, 'SUP', 'Available', false, null],
      ['303', 3, 'SUP', 'Inspected', false, null],
      ['304', 3, 'SUP', 'OutOfService', false, 'AC compressor maintenance'],
      ['401', 4, 'EXE', 'Occupied', false, null],
      ['402', 4, 'EXE', 'Available', false, null],
      ['403', 4, 'EXE', 'Dirty', false, null],
      ['501', 5, 'PRE', 'Occupied', false, null],
      ['502', 5, 'PRE', 'Available', false, null],
    ];

    const roomIdByNum = {};
    for (const [num, floor, typeCode, status, isSmoking, notes] of rooms) {
      const res = await client.query(
        `INSERT INTO rooms (room_number, floor, room_type_id, status, is_smoking, notes)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (room_number) DO UPDATE SET floor = EXCLUDED.floor
         RETURNING id, room_number`,
        [num, floor, typeIdByCode[typeCode], status, isSmoking, notes],
      );
      roomIdByNum[res.rows[0].room_number] = res.rows[0].id;
    }

    const menuItems = [
      ['CAF-01', 'Artisanal Flat White', 'Coffee & Pastry', 220, 'Double ristretto with steamed milk', true, 5],
      ['CAF-02', 'Butter Croissant & Jam', 'Coffee & Pastry', 195, 'Warm French butter croissant', true, 4],
      ['BRK-01', 'Filipino Longganisa & Garlic Rice', 'Breakfast', 460, 'Vigan sausage, sunny eggs, atchara', true, 14],
      ['MNS-01', 'Wagyu Beef Tapa Bowl', 'Mains', 780, 'Marinated Wagyu slices with truffle rice', true, 18],
      ['MNS-02', 'Pan-Seared Salmon Fillet', 'Mains', 890, 'Asparagus and lemon beurre blanc', true, 20],
      ['BEV-01', 'Fresh Calamansi & Mint Cooler', 'Beverages', 180, 'Sparkling soda with honey', true, 3],
      ['DES-01', 'Tablea Chocolate Lava Cake', 'Desserts', 360, 'Davao dark chocolate with gelato', true, 12],
    ];

    for (const [sku, name, cat, price, desc, avail, prep] of menuItems) {
      await client.query(
        `INSERT INTO menu_items (sku, name, category, price, description, is_available, prep_time_minutes)
         VALUES ($1, $2, $3, $4, $5, $6, $7)
         ON CONFLICT (sku) DO NOTHING`,
        [sku, name, cat, price, desc, avail, prep],
      );
    }

    const existingGuests = await client.query('SELECT COUNT(*)::int AS cnt FROM guests');
    if (existingGuests.rows[0].cnt === 0) {
      const g1 = await client.query(
        `INSERT INTO guests (first_name, last_name, email, phone, nationality, id_type, id_number, vip_tier, preferences, total_stays)
         VALUES ('Isabella', 'Reyes', 'isabella.reyes@gmail.com', '+63 917 555 0101', 'Filipino', 'Passport', 'P4829103A', 'Gold', 'High floor', 6)
         RETURNING id`,
      );
      const g2 = await client.query(
        `INSERT INTO guests (first_name, last_name, email, phone, nationality, id_type, id_number, vip_tier, preferences, total_stays)
         VALUES ('Mateo', 'Villanueva', 'mateo.v@cebuventures.ph', '+63 917 889 1204', 'Filipino', 'NationalID', 'PHL-8839-2210-4410', 'Standard', 'Twin beds preferred', 2)
         RETURNING id`,
      );

      const yesterday = isoDateOffset(-1);
      const tomorrow = isoDateOffset(1);
      const today = isoDateOffset(0);
      const inTwoDays = isoDateOffset(2);

      const r1 = await client.query(
        `INSERT INTO reservations (confirmation_code, guest_id, room_id, check_in_date, check_out_date, nights, adults, children, nightly_rate, total_room_charge, status, source, checked_in_at)
         VALUES ('AUR-2601', $1, $2, $3, $4, 2, 1, 0, 4500, 9000, 'CheckedIn', 'DirectPhone', NOW())
         RETURNING id`,
        [g1.rows[0].id, roomIdByNum['201'], yesterday, tomorrow],
      );

      const f1 = await client.query(
        `INSERT INTO folios (folio_number, reservation_id, guest_id, room_id, status, subtotal_charges, total_taxes, total_service_charges, total_charges, total_payments, balance_due)
         VALUES ('INV-2026-1001', $1, $2, $3, 'Open', 9000, 1080, 900, 10980, 5000, 5980)
         RETURNING id`,
        [r1.rows[0].id, g1.rows[0].id, roomIdByNum['201']],
      );

      await client.query(
        `INSERT INTO folio_charges (folio_id, category, description, quantity, unit_price, tax_amount, service_charge_amount, total_amount, posted_by)
         VALUES ($1, 'Room', 'Standard Deluxe (Room 201) - 2 Nights', 2, 4500, 1080, 900, 10980, 'Marco Santos')`,
        [f1.rows[0].id],
      );

      await client.query(
        `INSERT INTO folio_payments (folio_id, method, amount, reference_number, received_by, notes)
         VALUES ($1, 'Card', 5000, 'VISA-4491', 'Marco Santos', 'Advance deposit')`,
        [f1.rows[0].id],
      );

      const r2 = await client.query(
        `INSERT INTO reservations (confirmation_code, guest_id, room_id, check_in_date, check_out_date, nights, adults, children, nightly_rate, total_room_charge, status, source)
         VALUES ('AUR-2605', $1, $2, $3, $4, 2, 2, 0, 4500, 9000, 'Confirmed', 'OTA')
         RETURNING id`,
        [g2.rows[0].id, roomIdByNum['202'], today, inTwoDays],
      );

      const f2 = await client.query(
        `INSERT INTO folios (folio_number, reservation_id, guest_id, room_id, status, subtotal_charges, total_taxes, total_service_charges, total_charges, total_payments, balance_due)
         VALUES ('INV-2026-1005', $1, $2, $3, 'Open', 9000, 1080, 900, 10980, 0, 10980)
         RETURNING id`,
        [r2.rows[0].id, g2.rows[0].id, roomIdByNum['202']],
      );

      await client.query(
        `INSERT INTO folio_charges (folio_id, category, description, quantity, unit_price, tax_amount, service_charge_amount, total_amount, posted_by)
         VALUES ($1, 'Room', 'Standard Deluxe (Room 202) - 2 Nights', 2, 4500, 1080, 900, 10980, 'System')`,
        [f2.rows[0].id],
      );

      await client.query(
        `INSERT INTO housekeeping_tasks (room_id, task_type, status, priority, assigned_staff_name, notes)
         VALUES ($1, 'CheckoutClean', 'Pending', 'High', 'Clara Mendoza', 'Prioritize for 14:00 check-in')`,
        [roomIdByNum['203']],
      );

      await client.query(
        `INSERT INTO maintenance_tickets (ticket_number, room_id, title, category, priority, status, reported_by, assigned_technician, mark_out_of_service, description)
         VALUES ('MNT-2041', $1, 'Split-type AC compressor noisy & low cooling', 'HVAC', 'Urgent', 'InProgress', 'Clara Mendoza', 'Engr. Dante Ramos', TRUE, 'Refrigerant pressure check required')`,
        [roomIdByNum['304']],
      );
    }
  });
}

if (require.main === module) {
  runSeed()
    .then(async () => {
      console.log('Seed completed successfully.');
      await db.closePool();
    })
    .catch(async (err) => {
      console.error('Seed failed:', err);
      await db.closePool();
      process.exit(1);
    });
}

module.exports = { runSeed };
