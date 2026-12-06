-- Reference SQL seed for Aurelia Grand Hotel & Suites
-- Prefer running `npm run seed` (database/seed/runSeed.js) so bcrypt hashes and relative dates are generated dynamically.

INSERT INTO room_types (code, name, description, base_rate, max_occupancy, bed_configuration, area_sqm, amenities)
VALUES
  ('STD', 'Standard Deluxe', 'Refined city-view room with ergonomic workspace and rain shower.', 4500, 2, '1 Queen Bed', 28, ARRAY['High-Speed Wi-Fi', 'Smart TV 50"', 'Rain Shower', 'Espresso Maker', 'In-Room Safe']),
  ('SUP', 'Superior Twin / King', 'Spacious corner room overlooking the Makati skyline with lounge seating.', 6200, 3, '1 King or 2 Double Beds', 36, ARRAY['High-Speed Wi-Fi', 'Smart TV 55"', 'Soaking Tub', 'Minibar', 'Workstation']),
  ('EXE', 'Executive Suite', 'Separate living salon, dining nook, and Executive Club Lounge privileges.', 9800, 4, '1 King Bed + Sofa Bed', 58, ARRAY['Club Lounge Access', 'Separate Living Room', 'Bathtub', 'Nespresso Bar', 'Complimentary Pressing']),
  ('PRE', 'Presidential Suite', 'Top-floor panoramic sanctuary with private dining room and butler pantry.', 18500, 4, '1 California King Bed', 112, ARRAY['Butler Service', 'Private Dining', 'Jacuzzi Spa', 'Airport Limousine', 'Panoramic Terrace'])
ON CONFLICT (code) DO NOTHING;
