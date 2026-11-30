const { queryOne, runSql } = require('./database');
const { polylineMetrics, snapPointToPolyline } = require('../services/geo');

// Illustrative Kota Electric Bus Stops using real Kota, Rajasthan landmark coordinates
const KOTA_STOPS = [
  { id: 'stp_talwandi', code: 'KT-TAL-01', name_en: 'Talwandi Circle', name_hi: 'तलवंडी सर्कल', aliases: 'talwandi,commerce college,hostel area', area: 'Talwandi', lat: 25.1489, lng: 75.8442, is_major_hub: 1, dwell_sec: 35 },
  { id: 'stp_allen_sangyan', code: 'KT-ALN-02', name_en: 'Allen Sangyan (Landmark)', name_hi: 'एलन संग्यान', aliases: 'allen,sangyan,safalya,coaching,resonance', area: 'Indra Vihar', lat: 25.1536, lng: 75.8475, is_major_hub: 1, dwell_sec: 40 },
  { id: 'stp_indra_vihar', code: 'KT-IND-03', name_en: 'Indra Vihar', name_hi: 'इंदिरा विहार', aliases: 'indra vihar,mahaveer nagar,global public', area: 'Indra Vihar', lat: 25.1585, lng: 75.8512, is_major_hub: 0, dwell_sec: 25 },
  { id: 'stp_city_mall', code: 'KT-CTM-04', name_en: 'City Mall (Jhalawar Rd)', name_hi: 'सिटी मॉल (झालावाड़ रोड)', aliases: 'city mall,jhalawar road,inox,shopping', area: 'Jhalawar Road', lat: 25.1558, lng: 75.8576, is_major_hub: 0, dwell_sec: 30 },
  { id: 'stp_vigyan_nagar', code: 'KT-VGN-05', name_en: 'Vigyan Nagar', name_hi: 'विज्ञान नगर', aliases: 'vigyan nagar,dakaniya,coaching', area: 'Vigyan Nagar', lat: 25.1642, lng: 75.8548, is_major_hub: 0, dwell_sec: 25 },
  { id: 'stp_aerodrome', code: 'KT-AER-06', name_en: 'Aerodrome Circle', name_hi: 'एरोड्रम सर्कल', aliases: 'aerodrome,airport circle,kotri,transfer hub', area: 'Aerodrome', lat: 25.1694, lng: 75.8492, is_major_hub: 1, dwell_sec: 40 },
  { id: 'stp_gumanpura', code: 'KT-GUM-07', name_en: 'Gumanpura', name_hi: 'गुमानपुरा', aliases: 'gumanpura,market,shopping centre', area: 'Gumanpura', lat: 25.1768, lng: 75.8468, is_major_hub: 1, dwell_sec: 35 },
  { id: 'stp_nayapura', code: 'KT-NAY-08', name_en: 'Nayapura Bus Stand', name_hi: 'नयापुरा बस स्टैंड', aliases: 'nayapura,collectorate,civil lines,stadium', area: 'Nayapura', lat: 25.1868, lng: 75.8435, is_major_hub: 1, dwell_sec: 45 },
  { id: 'stp_bhimganj', code: 'KT-BHM-09', name_en: 'Bhimganj Mandi', name_hi: 'भीमगंज मंडी', aliases: 'bhimganj,station road,mala road', area: 'Station Road', lat: 25.2115, lng: 75.8725, is_major_hub: 0, dwell_sec: 25 },
  { id: 'stp_railway_stn', code: 'KT-RLY-10', name_en: 'Kota Junction Railway Station', name_hi: 'कोटा जंक्शन रेलवे स्टेशन', aliases: 'railway station,kota junction,train,station', area: 'Station Area', lat: 25.2232, lng: 75.8806, is_major_hub: 1, dwell_sec: 60 },
  { id: 'stp_chambal_garden', code: 'KT-CHM-11', name_en: 'Chambal Bridge / Civil Lines', name_hi: 'चंबल ब्रिज / सिविल लाइंस', aliases: 'chambal,bridge,riverfront,civil lines', area: 'Nayapura', lat: 25.1922, lng: 75.8395, is_major_hub: 0, dwell_sec: 20 },
  { id: 'stp_kunhadi', code: 'KT-KUN-12', name_en: 'Kunhadi Circle', name_hi: 'कुन्हाड़ी सर्कल', aliases: 'kunhadi,bundi road,petrol pump', area: 'Kunhadi', lat: 25.1986, lng: 75.8358, is_major_hub: 0, dwell_sec: 25 },
  { id: 'stp_landmark_city', code: 'KT-LMK-13', name_en: 'Landmark City (Kunhadi)', name_hi: 'लैंडमार्क सिटी (कुन्हाड़ी)', aliases: 'landmark city,allen sangyan kunhadi,hostels', area: 'Kunhadi', lat: 25.2065, lng: 75.8295, is_major_hub: 1, dwell_sec: 40 },
  { id: 'stp_deoli_arab', code: 'KT-DEO-14', name_en: 'Deoli Arab Road / Borkhera', name_hi: 'देवली अरब रोड / बोरखेड़ा', aliases: 'borkhera,baran road,deoli arab', area: 'Borkhera', lat: 25.1842, lng: 75.8862, is_major_hub: 0, dwell_sec: 25 },
  { id: 'stp_coral_park', code: 'KT-COR-15', name_en: 'Coral Park (Baran Road)', name_hi: 'कोरल पार्क (बारां रोड)', aliases: 'coral park,allen supath,baran road,coaching', area: 'Coral Park', lat: 25.1835, lng: 75.9155, is_major_hub: 1, dwell_sec: 40 },
];

const ROUTE_DEFS = [
  {
    id: 'rt_101_up',
    code: '101-UP',
    bus_number: '101',
    direction: 'UP',
    pair_route_id: 'rt_101_down',
    name_en: 'Talwandi → Kota Railway Station',
    name_hi: 'तलवंडी → कोटा रेलवे स्टेशन',
    color: '#0284c7',
    frequency_min: 12,
    avg_duration_min: 28,
    stops: ['stp_talwandi', 'stp_allen_sangyan', 'stp_indra_vihar', 'stp_aerodrome', 'stp_gumanpura', 'stp_nayapura', 'stp_bhimganj', 'stp_railway_stn'],
    polyline: [
      [25.1489, 75.8442], [25.1512, 75.8458], [25.1536, 75.8475],
      [25.1560, 75.8495], [25.1585, 75.8512], [25.1638, 75.8505],
      [25.1694, 75.8492], [25.1731, 75.8479], [25.1768, 75.8468],
      [25.1818, 75.8452], [25.1868, 75.8435], [25.1938, 75.8518],
      [25.2025, 75.8622], [25.2115, 75.8725], [25.2178, 75.8768],
      [25.2232, 75.8806],
    ],
  },
  {
    id: 'rt_101_down',
    code: '101-DOWN',
    bus_number: '101',
    direction: 'DOWN',
    pair_route_id: 'rt_101_up',
    name_en: 'Kota Railway Station → Talwandi',
    name_hi: 'कोटा रेलवे स्टेशन → तलवंडी',
    color: '#0369a1',
    frequency_min: 12,
    avg_duration_min: 28,
    stops: ['stp_railway_stn', 'stp_bhimganj', 'stp_nayapura', 'stp_gumanpura', 'stp_aerodrome', 'stp_indra_vihar', 'stp_allen_sangyan', 'stp_talwandi'],
    polyline: [
      [25.2232, 75.8806], [25.2178, 75.8768], [25.2115, 75.8725],
      [25.2025, 75.8622], [25.1938, 75.8518], [25.1868, 75.8435],
      [25.1818, 75.8452], [25.1768, 75.8468], [25.1731, 75.8479],
      [25.1694, 75.8492], [25.1638, 75.8505], [25.1585, 75.8512],
      [25.1560, 75.8495], [25.1536, 75.8475], [25.1512, 75.8458],
      [25.1489, 75.8442],
    ],
  },
  {
    id: 'rt_105_up',
    code: '105-UP',
    bus_number: '105',
    direction: 'UP',
    pair_route_id: 'rt_105_down',
    name_en: 'Landmark City (Kunhadi) → Railway Station',
    name_hi: 'लैंडमार्क सिटी (कुन्हाड़ी) → रेलवे स्टेशन',
    color: '#059669',
    frequency_min: 15,
    avg_duration_min: 24,
    stops: ['stp_landmark_city', 'stp_kunhadi', 'stp_chambal_garden', 'stp_nayapura', 'stp_bhimganj', 'stp_railway_stn'],
    polyline: [
      [25.2065, 75.8295], [25.2024, 75.8328], [25.1986, 75.8358],
      [25.1955, 75.8378], [25.1922, 75.8395], [25.1895, 75.8415],
      [25.1868, 75.8435], [25.1938, 75.8518], [25.2025, 75.8622],
      [25.2115, 75.8725], [25.2178, 75.8768], [25.2232, 75.8806],
    ],
  },
  {
    id: 'rt_105_down',
    code: '105-DOWN',
    bus_number: '105',
    direction: 'DOWN',
    pair_route_id: 'rt_105_up',
    name_en: 'Railway Station → Landmark City (Kunhadi)',
    name_hi: 'रेलवे स्टेशन → लैंडमार्क सिटी (कुन्हाड़ी)',
    color: '#047857',
    frequency_min: 15,
    avg_duration_min: 24,
    stops: ['stp_railway_stn', 'stp_bhimganj', 'stp_nayapura', 'stp_chambal_garden', 'stp_kunhadi', 'stp_landmark_city'],
    polyline: [
      [25.2232, 75.8806], [25.2178, 75.8768], [25.2115, 75.8725],
      [25.2025, 75.8622], [25.1938, 75.8518], [25.1868, 75.8435],
      [25.1895, 75.8415], [25.1922, 75.8395], [25.1955, 75.8378],
      [25.1986, 75.8358], [25.2024, 75.8328], [25.2065, 75.8295],
    ],
  },
  {
    id: 'rt_108_up',
    code: '108-UP',
    bus_number: '108',
    direction: 'UP',
    pair_route_id: 'rt_108_down',
    name_en: 'Coral Park → City Mall → Talwandi',
    name_hi: 'कोरल पार्क → सिटी मॉल → तलवंडी',
    color: '#7c3aed',
    frequency_min: 18,
    avg_duration_min: 26,
    stops: ['stp_coral_park', 'stp_deoli_arab', 'stp_nayapura', 'stp_aerodrome', 'stp_vigyan_nagar', 'stp_city_mall', 'stp_talwandi'],
    polyline: [
      [25.1835, 75.9155], [25.1838, 75.9012], [25.1842, 75.8862],
      [25.1854, 75.8648], [25.1868, 75.8435], [25.1782, 75.8465],
      [25.1694, 75.8492], [25.1668, 75.8520], [25.1642, 75.8548],
      [25.1600, 75.8565], [25.1558, 75.8576], [25.1520, 75.8512],
      [25.1489, 75.8442],
    ],
  },
  {
    id: 'rt_108_down',
    code: '108-DOWN',
    bus_number: '108',
    direction: 'DOWN',
    pair_route_id: 'rt_108_up',
    name_en: 'Talwandi → City Mall → Coral Park',
    name_hi: 'तलवंडी → सिटी मॉल → कोरल पार्क',
    color: '#6d28d9',
    frequency_min: 18,
    avg_duration_min: 26,
    stops: ['stp_talwandi', 'stp_city_mall', 'stp_vigyan_nagar', 'stp_aerodrome', 'stp_nayapura', 'stp_deoli_arab', 'stp_coral_park'],
    polyline: [
      [25.1489, 75.8442], [25.1520, 75.8512], [25.1558, 75.8576],
      [25.1600, 75.8565], [25.1642, 75.8548], [25.1668, 75.8520],
      [25.1694, 75.8492], [25.1782, 75.8465], [25.1868, 75.8435],
      [25.1854, 75.8648], [25.1842, 75.8862], [25.1838, 75.9012],
      [25.1835, 75.9155],
    ],
  },
];

const KOTA_BUSES = [
  { id: 'bus_101a', bus_number: '101', reg_no: 'RJ-20-PA-4101', bus_type: 'Electric AC', capacity: 45, status: 'ACTIVE', default_route_id: 'rt_101_up' },
  { id: 'bus_101c', bus_number: '101', reg_no: 'RJ-20-PA-4103', bus_type: 'Electric AC', capacity: 45, status: 'ACTIVE', default_route_id: 'rt_101_up' },
  { id: 'bus_101b', bus_number: '101', reg_no: 'RJ-20-PA-4102', bus_type: 'Electric AC', capacity: 45, status: 'ACTIVE', default_route_id: 'rt_101_down' },
  { id: 'bus_105a', bus_number: '105', reg_no: 'RJ-20-PA-4105', bus_type: 'Electric AC', capacity: 45, status: 'ACTIVE', default_route_id: 'rt_105_up' },
  { id: 'bus_108a', bus_number: '108', reg_no: 'RJ-20-PA-4108', bus_type: 'Electric Non-AC', capacity: 40, status: 'ACTIVE', default_route_id: 'rt_108_up' },
  { id: 'bus_105b', bus_number: '105', reg_no: 'RJ-20-PA-4112', bus_type: 'Electric AC', capacity: 45, status: 'ACTIVE', default_route_id: 'rt_105_down' },
];

const KOTA_DRIVERS = [
  { id: 'drv_01', name: 'Rajesh Sharma', phone: '9829000101', pin: '1234', assigned_bus_id: 'bus_101a' },
  { id: 'drv_02', name: 'Mahesh Meena', phone: '9829000102', pin: '1234', assigned_bus_id: 'bus_101b' },
  { id: 'drv_03', name: 'Suresh Nagar', phone: '9829000105', pin: '1234', assigned_bus_id: 'bus_105a' },
  { id: 'drv_04', name: 'Deepak Verma', phone: '9829000108', pin: '1234', assigned_bus_id: 'bus_108a' },
];

function seedKotaData() {
  const existing = queryOne('SELECT COUNT(*) AS cnt FROM stops');
  if (existing && existing.cnt > 0) {
    return;
  }

  const stopMap = new Map();
  for (const s of KOTA_STOPS) {
    stopMap.set(s.id, s);
    runSql(
      `INSERT INTO stops (id, code, name_en, name_hi, aliases, area, lat, lng, is_major_hub, dwell_sec)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [s.id, s.code, s.name_en, s.name_hi, s.aliases, s.area, s.lat, s.lng, s.is_major_hub, s.dwell_sec]
    );
  }

  for (const r of ROUTE_DEFS) {
    const { totalDistanceM } = polylineMetrics(r.polyline);
    runSql(
      `INSERT INTO routes (id, code, bus_number, direction, pair_route_id, name_en, name_hi, origin_stop_id, dest_stop_id, avg_duration_min, frequency_min, color, polyline_json, total_distance_m)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        r.id, r.code, r.bus_number, r.direction, r.pair_route_id,
        r.name_en, r.name_hi, r.stops[0], r.stops[r.stops.length - 1],
        r.avg_duration_min, r.frequency_min, r.color, JSON.stringify(r.polyline), totalDistanceM,
      ]
    );

    r.stops.forEach((stopId, idx) => {
      const stop = stopMap.get(stopId);
      const snapped = snapPointToPolyline(stop.lat, stop.lng, r.polyline);
      const ratio = totalDistanceM > 0 ? snapped.distanceAlongM / totalDistanceM : idx / Math.max(1, r.stops.length - 1);
      const expectedOffsetMin = Math.round(ratio * r.avg_duration_min);
      runSql(
        `INSERT INTO route_stops (route_id, stop_id, stop_sequence, distance_from_start_m, expected_offset_min)
         VALUES (?, ?, ?, ?, ?)`,
        [r.id, stopId, idx + 1, snapped.distanceAlongM, expectedOffsetMin]
      );
    });
  }

  for (const b of KOTA_BUSES) {
    runSql(
      `INSERT INTO buses (id, bus_number, reg_no, bus_type, capacity, status, default_route_id)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [b.id, b.bus_number, b.reg_no, b.bus_type, b.capacity, b.status, b.default_route_id]
    );
  }

  for (const d of KOTA_DRIVERS) {
    runSql(
      `INSERT INTO drivers (id, name, phone, pin, assigned_bus_id)
       VALUES (?, ?, ?, ?, ?)`,
      [d.id, d.name, d.phone, d.pin, d.assigned_bus_id]
    );
  }

  // Seed 1 realistic Kota Service Alert & 2 sample Complaints
  runSql(
    `INSERT INTO service_alerts (id, scope, route_id, severity, title_en, title_hi, message_en, message_hi, is_active, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, ?)`,
    [
      'alrt_seed_1', 'ROUTE', 'rt_101_up', 'INFO',
      'Coaching Peak Hours — Extra Bus on Route 101',
      'कोचिंग पीक आवर्स — रूट 101 पर अतिरिक्त ई-बस',
      'Expect 3-5 min traffic slowdown near Aerodrome Circle & Gumanpura during student dispersal hours.',
      'एरोड्रम सर्कल और गुमानपुरा के पास हल्का ट्रैफिक संभावित है।',
      new Date().toISOString(),
    ]
  );

  runSql(
    `INSERT INTO complaints (id, ticket_no, bus_id, bus_number, route_id, category, description, passenger_name, bus_lat, bus_lng, status, resolution_note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'cmp_seed_1', 'KBT-2026-1001', 'bus_101a', '101', 'rt_101_up',
      'SEVERE_DELAY', 'Bus waited 8 minutes near Gumanpura traffic jam.', 'Aarav Gupta',
      25.1768, 75.8468, 'IN_REVIEW', 'Checking route traffic telemetry.',
      new Date(Date.now() - 3600 * 1000).toISOString(),
    ]
  );

  runSql(
    `INSERT INTO complaints (id, ticket_no, bus_id, bus_number, route_id, category, description, passenger_name, bus_lat, bus_lng, status, resolution_note, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      'cmp_seed_2', 'KBT-2026-1002', 'bus_105a', '105', 'rt_105_up',
      'CLEANLINESS_AC', 'AC cooling was low during afternoon trip from Kunhadi.', 'Sneha Jain',
      25.1986, 75.8358, 'RESOLVED', 'Maintenance inspected AC unit at depot.',
      new Date(Date.now() - 7200 * 1000).toISOString(),
    ]
  );

  console.log('[Kota Seed] Seeded 15 Kota stops, 6 directional routes, 5 e-buses, 4 drivers.');
}

module.exports = { seedKotaData };
