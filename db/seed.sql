-- Bharat Sarthi PoC Seed Data

-- ─── PLACES ──────────────────────────────────────────────────────────────────
INSERT INTO places (name, state, district, lat, lng, category, description, unique_fact, emotions, best_months, best_times, group_types, accessibility, eco_zone, asi_protected) VALUES

-- Rajasthan
('Jaisalmer Fort', 'Rajasthan', 'Jaisalmer', 26.9124, 70.9107, 'fort',
 'A living fort city rising from the Thar Desert — merchants, priests and craftsmen still call it home.',
 'One of the only living forts in the world. Quarter of the city population lives inside.',
 ARRAY['wonder','joy','awe'], ARRAY['Oct','Nov','Dec','Jan','Feb'], ARRAY['6-9am','5-7pm'],
 ARRAY['family','couple','solo','bus'], true, false, true),

('Sam Sand Dunes', 'Rajasthan', 'Jaisalmer', 26.8668, 70.5448, 'nature',
 'Vast golden dunes at the edge of the Thar — camel silhouettes at sunset, folk music at dusk.',
 'Migratory birds from Central Asia winter here. Quietest hour is 5am.',
 ARRAY['joy','festive','calm'], ARRAY['Oct','Nov','Dec','Jan','Feb'], ARRAY['4-7pm','5-8am'],
 ARRAY['family','couple','solo'], true, true, false),

('City Palace Udaipur', 'Rajasthan', 'Udaipur', 24.5765, 73.6830, 'palace',
 'Maharana palaces layered over 400 years on the banks of Lake Pichola — mirrored rooms, crystal galleries, lake views.',
 'Built continuously across 22 maharanas. No two wings feel the same century.',
 ARRAY['wonder','awe','calm'], ARRAY['Oct','Nov','Dec','Jan','Feb','Mar'], ARRAY['8-11am','3-6pm'],
 ARRAY['family','couple','solo','bus'], true, false, true),

-- Uttar Pradesh
('Dashashwamedh Ghat Varanasi', 'Uttar Pradesh', 'Varanasi', 25.3060, 83.0107, 'ritual',
 'The oldest continually inhabited city in the world. Each evening the Ganga Aarti turns the river into fire and prayer.',
 'Aarti has been performed without interruption for over 3,000 years.',
 ARRAY['reverence','wonder','festive'], ARRAY['Oct','Nov','Dec','Jan','Feb','Mar'], ARRAY['5-7am','6-8pm'],
 ARRAY['family','couple','solo','bus'], true, false, false),

('Sarnath', 'Uttar Pradesh', 'Varanasi', 25.3800, 83.0243, 'heritage',
 'Where the Buddha gave his first sermon after enlightenment — a deer park turned pilgrimage site for every Buddhist tradition.',
 'Pilgrims from 15 countries visit daily. Japanese, Thai and Sri Lankan monasteries all built here.',
 ARRAY['calm','reverence','wonder'], ARRAY['Oct','Nov','Dec','Jan','Feb','Mar'], ARRAY['6-9am','3-6pm'],
 ARRAY['couple','solo','family'], true, true, true),

('Taj Mahal Agra', 'Uttar Pradesh', 'Agra', 27.1751, 78.0421, 'heritage',
 'Shah Jahan built perfection in white marble over 22 years for his queen Mumtaz.',
 'Changes colour 3 times a day. Pinkish at sunrise, milky white at noon, golden at moonrise.',
 ARRAY['wonder','awe','calm'], ARRAY['Oct','Nov','Dec','Jan','Feb','Mar'], ARRAY['6-8am'],
 ARRAY['family','couple','solo','bus'], true, false, true),

-- Kerala
('Alappuzha Backwaters', 'Kerala', 'Alappuzha', 9.4981, 76.3388, 'nature',
 'A 900km network of canals, lagoons and rivers — rice barges converted to floating homes glide past coconut villages.',
 'One of only a handful of freshwater lake systems in India where people live on water permanently.',
 ARRAY['calm','joy','wonder'], ARRAY['Aug','Sep','Oct','Nov','Dec'], ARRAY['6-10am','4-7pm'],
 ARRAY['family','couple','solo'], true, true, false),

('Kathakali Centre Fort Kochi', 'Kerala', 'Ernakulam', 9.9659, 76.2422, 'art',
 'Classical dance-drama where costumes, makeup and expression are as old as Sanskrit itself — a full Kathakali is 8 hours.',
 'Each facial colour represents a moral character type. Green is heroic, red-and-black is evil.',
 ARRAY['wonder','festive','reverence'], ARRAY['Oct','Nov','Dec','Jan','Feb','Mar'], ARRAY['5-8pm'],
 ARRAY['family','couple','solo','bus'], true, false, false),

('Munnar Tea Estates', 'Kerala', 'Idukki', 10.0889, 77.0595, 'nature',
 'High-altitude rolling hills carpeted in tea — colonial bungalows sit above cloud level at 1600m.',
 'Some estates have been producing the same cultivar continuously since 1880.',
 ARRAY['calm','joy','wonder'], ARRAY['Sep','Oct','Nov','Dec','Jan'], ARRAY['6-9am','3-5pm'],
 ARRAY['couple','family','solo'], true, true, false),

-- Tamil Nadu
('Meenakshi Amman Temple Madurai', 'Tamil Nadu', 'Madurai', 9.9195, 78.1193, 'temple',
 'A city inside a temple — 14 towers, 33,000 sculptures, and a market that has run without pause for 2,000 years.',
 'The temple tank fish are considered sacred. The complex covers 14 acres inside the city.',
 ARRAY['wonder','reverence','festive'], ARRAY['Oct','Nov','Dec','Jan','Feb'], ARRAY['6-9am','5-8pm'],
 ARRAY['family','bus','solo','couple'], true, false, false),

('Shore Temple Mahabalipuram', 'Tamil Nadu', 'Chengalpattu', 12.6172, 80.1927, 'heritage',
 'Pallava kings carved an entire city from a single granite hill — temples that stand on the edge of the Bay of Bengal.',
 'Five more submerged temples lie beneath the sea, visible during low tide after storms.',
 ARRAY['awe','calm','reverence'], ARRAY['Nov','Dec','Jan','Feb','Mar'], ARRAY['6-9am','4-7pm'],
 ARRAY['couple','solo','family'], true, false, true),

-- West Bengal
('Durga Puja Pandals Kolkata', 'West Bengal', 'Kolkata', 22.5726, 88.3639, 'ritual',
 'Five days where 2,500 neighbourhood committees build temporary temples, each a different artistic universe.',
 'UNESCO listed. Largest outdoor art installation in the world, renewed every year.',
 ARRAY['festive','joy','wonder'], ARRAY['Oct'], ARRAY['6pm-2am'],
 ARRAY['family','bus','couple','solo'], true, false, false),

-- Karnataka
('Hampi Virupaksha Temple', 'Karnataka', 'Vijayanagara', 15.3350, 76.4600, 'heritage',
 'Ruins of the Vijayanagara Empire — a city of 500,000 people that was sacked in 1565 and never rebuilt.',
 'Largest pre-colonial city ruins in South Asia. The temple elephant still receives offerings daily.',
 ARRAY['awe','wonder','calm'], ARRAY['Oct','Nov','Dec','Jan','Feb','Mar'], ARRAY['6-9am','4-7pm'],
 ARRAY['solo','couple','family'], true, false, true),

('Pattadakal Temple Complex', 'Karnataka', 'Bagalkot', 15.9480, 75.8180, 'heritage',
 'UNESCO World Heritage site where Chalukya kings built North and South Indian temple styles side by side on one hill.',
 'Nowhere else in India can you see both Nagara and Dravidian styles built simultaneously by the same dynasty.',
 ARRAY['stillness','reverence','wonder'], ARRAY['Oct','Nov','Dec','Jan','Feb'], ARRAY['7-10am','4-6pm'],
 ARRAY['couple','solo','family'], true, false, true),

-- Gujarat
('Rann of Kutch', 'Gujarat', 'Kutch', 23.7337, 69.8597, 'nature',
 'The world largest salt desert — white to the horizon, turns pink at sunset, fills with flamingos in monsoon.',
 'During Rann Utsav (Nov-Feb) it becomes a tent city festival. Full moon nights turn it silver.',
 ARRAY['wonder','calm','joy'], ARRAY['Nov','Dec','Jan','Feb'], ARRAY['4-7pm','5-8am'],
 ARRAY['family','couple','solo','bus'], true, true, false),

-- Odisha
('Konark Sun Temple', 'Odisha', 'Puri', 19.8876, 86.0945, 'heritage',
 'A 13th century temple built as a giant chariot for the sun god — 24 wheels, 7 horses, all in erotic sculptural detail.',
 'Aligned so sunrise enters the sanctum on the equinox. Each wheel tells time like a sundial.',
 ARRAY['awe','wonder','reverence'], ARRAY['Oct','Nov','Dec','Jan','Feb','Mar'], ARRAY['6-9am','4-7pm'],
 ARRAY['family','couple','solo','bus'], true, false, true);

-- ─── PLACE PROFILES (living intelligence) ────────────────────────────────────
INSERT INTO place_profiles (place_id, crowd_now, crowd_forecast, emotion_scores, avg_rating, total_visits, artisan_available, festival_active, festival_days)
SELECT
  p.id,
  CASE p.name
    WHEN 'Jaisalmer Fort' THEN 35
    WHEN 'Sam Sand Dunes' THEN 20
    WHEN 'Dashashwamedh Ghat Varanasi' THEN 65
    WHEN 'Taj Mahal Agra' THEN 80
    WHEN 'Alappuzha Backwaters' THEN 25
    WHEN 'Durga Puja Pandals Kolkata' THEN 95
    ELSE 30
  END,
  '{"6":10,"7":15,"8":25,"9":40,"10":60,"11":70,"12":65,"13":55,"14":50,"15":45,"16":55,"17":70,"18":80,"19":60,"20":30}'::jsonb,
  CASE p.name
    WHEN 'Jaisalmer Fort' THEN '{"wonder":0.87,"joy":0.72,"awe":0.81}'::jsonb
    WHEN 'Dashashwamedh Ghat Varanasi' THEN '{"reverence":0.94,"wonder":0.88,"festive":0.79}'::jsonb
    WHEN 'Alappuzha Backwaters' THEN '{"calm":0.91,"joy":0.76,"wonder":0.68}'::jsonb
    WHEN 'Meenakshi Amman Temple Madurai' THEN '{"wonder":0.89,"reverence":0.92,"festive":0.71}'::jsonb
    WHEN 'Hampi Virupaksha Temple' THEN '{"awe":0.93,"wonder":0.85,"calm":0.77}'::jsonb
    ELSE '{"wonder":0.75,"joy":0.70}'::jsonb
  END,
  4.2 + random() * 0.8,
  floor(random() * 10000 + 500)::int,
  true,
  NULL,
  0
FROM places p;

-- ─── OFFICERS ────────────────────────────────────────────────────────────────
INSERT INTO officers (name, state, languages, specialties, rating, trips_done, phone, available) VALUES
('Ramesh Sharma', 'Rajasthan', ARRAY['Hindi','English','Rajasthani'], ARRAY['forts','folk art','desert culture'], 4.9, 234, '+91-9411-001001', true),
('Priya Menon', 'Kerala', ARRAY['Malayalam','English','Tamil'], ARRAY['backwaters','Kathakali','ayurveda'], 4.8, 189, '+91-9411-002002', true),
('Ajay Mishra', 'Uttar Pradesh', ARRAY['Hindi','English','Sanskrit basics'], ARRAY['temples','Ganga rituals','Buddhist heritage'], 4.7, 312, '+91-9411-003003', true),
('Deepa Krishnaswamy', 'Tamil Nadu', ARRAY['Tamil','English','Telugu'], ARRAY['Dravidian temples','Carnatic music','classical dance'], 4.9, 156, '+91-9411-004004', true),
('Santosh Patil', 'Karnataka', ARRAY['Kannada','English','Hindi'], ARRAY['Vijayanagara history','stone temples','art history'], 4.6, 98, '+91-9411-005005', true),
('Meera Banerjee', 'West Bengal', ARRAY['Bengali','English','Hindi'], ARRAY['Durga Puja','folk art','colonial history'], 4.8, 143, '+91-9411-006006', true),
('Harish Patel', 'Gujarat', ARRAY['Gujarati','Hindi','English'], ARRAY['crafts','Rann festival','Patola weaving'], 4.7, 201, '+91-9411-007007', true),
('Sunita Rao', 'Odisha', ARRAY['Odia','English','Hindi'], ARRAY['tribal art','Puri temples','Konark','Odissi dance'], 4.9, 87, '+91-9411-008008', true),
('Vikram Singh', 'Rajasthan', ARRAY['Hindi','English','Marwari'], ARRAY['royal history','havelis','miniature painting'], 4.8, 267, '+91-9411-009009', false),
('Lakshmi Nair', 'Kerala', ARRAY['Malayalam','English'], ARRAY['spice routes','colonial Kochi','Jewish heritage'], 4.7, 134, '+91-9411-010010', true);

-- ─── SAMPLE CITIZEN PROFILES ─────────────────────────────────────────────────
INSERT INTO citizen_profiles (session_id, group_type, group_size, ages, home_state, languages, interests, emotions_wanted, budget, travel_days, accessibility, destination, raw_profile) VALUES
('session-demo-001', 'family', 6, ARRAY[35,37,7,10,62,65], 'Punjab', ARRAY['Hindi','Punjabi'],
 ARRAY['folk art','food','temples'], ARRAY['joy','wonder','togetherness'], 'mid', 4, true, 'Rajasthan',
 '{"confidence":0.92,"group_dynamics":"multi-generational","elder_mobility":"wheelchair needed for 65yr"}'::jsonb),

('session-demo-002', 'couple', 2, ARRAY[28,26], 'Maharashtra', ARRAY['Hindi','Marathi','English'],
 ARRAY['nature','history','quiet'], ARRAY['calm','romance','wonder'], 'high', 7, false, 'Kerala',
 '{"confidence":0.88,"travel_style":"slow","first_visit":true}'::jsonb),

('session-demo-003', 'solo', 1, ARRAY[32], 'Delhi', ARRAY['Hindi','English'],
 ARRAY['spirituality','heritage','photography'], ARRAY['reverence','wonder','stillness'], 'mid', 10, false, 'Uttar Pradesh',
 '{"confidence":0.95,"photo_focus":true,"early_riser":true}'::jsonb);

-- ─── SAMPLE TRIPS ────────────────────────────────────────────────────────────
INSERT INTO trips (profile_id, officer_id, state, title, narrative, emotion_map, eco_compliant, status, start_date, end_date)
SELECT
  cp.id,
  o.id,
  'Rajasthan',
  'Jaisalmer — Desert Wonder for the Sharma Family',
  'Day 1 dawns at 6:30am at Jaisalmer Fort — Ramesh Ji meets you at the gate. The wheelchair route takes the family through the Jain temples while the children peer into 700-year-old merchants'' windows. By 9am you''re in the Ghoomar workshop — the 7-year-old joins the dancers. Lunch at a haveli rooftop. Sam Sand Dunes at 5pm: the camel mount for your 65-year-old mother is low, assisted, and she watches the sun disappear into desert silence.',
  ARRAY['wonder','joy','togetherness'],
  true,
  'completed',
  '2024-12-15',
  '2024-12-18'
FROM citizen_profiles cp, officers o
WHERE cp.session_id = 'session-demo-001' AND o.name = 'Ramesh Sharma'
LIMIT 1;

INSERT INTO trips (profile_id, officer_id, state, title, narrative, emotion_map, eco_compliant, status, start_date, end_date)
SELECT
  cp.id,
  o.id,
  'Kerala',
  'Kerala Backwaters — Slow Journey for Two',
  'Your houseboat leaves Alappuzha jetty at 7am when the mist still sits on the canals. Priya Ji has arranged a local toddy tapper to show you the coconut harvest at 8am — a ritual unchanged for 200 years. Kathakali at 5pm in Fort Kochi: front row, explanation card in hand. Day 4: Munnar in cloud.',
  ARRAY['calm','wonder','joy'],
  true,
  'completed',
  '2024-11-20',
  '2024-11-26'
FROM citizen_profiles cp, officers o
WHERE cp.session_id = 'session-demo-002' AND o.name = 'Priya Menon'
LIMIT 1;

-- ─── SAMPLE FEEDBACK ─────────────────────────────────────────────────────────
INSERT INTO feedback (trip_id, officer_id, overall_rating, officer_rating, emotions_felt, raw_feedback, sentiment_score, eco_complied)
SELECT
  t.id,
  t.officer_id,
  5,
  5,
  ARRAY['joy','wonder','togetherness'],
  'Ramesh Ji was incredible. My mother cried at the fort gates. The children still talk about the Ghoomar dancer. Best family trip ever.',
  0.97,
  true
FROM trips t WHERE t.title LIKE '%Sharma Family%' LIMIT 1;

INSERT INTO feedback (trip_id, officer_id, overall_rating, officer_rating, emotions_felt, raw_feedback, sentiment_score, eco_complied)
SELECT
  t.id,
  t.officer_id,
  5,
  5,
  ARRAY['calm','wonder','romance'],
  'Kerala felt like we had the whole state to ourselves. Priya arranged things we would never have found alone. The Kathakali was overwhelming in the best way.',
  0.94,
  true
FROM trips t WHERE t.title LIKE '%Kerala%' LIMIT 1;

-- ─── ADDITIONAL COMPLETED TRIPS (for dashboard analytics) ────────────────────
WITH sample_profiles AS (
  SELECT id FROM citizen_profiles WHERE session_id = 'session-demo-001'
), sample_officers AS (
  SELECT id, state FROM officers
)
INSERT INTO trips (profile_id, officer_id, state, title, emotion_map, eco_compliant, status, start_date, end_date)
SELECT
  (SELECT id FROM sample_profiles),
  so.id,
  so.state,
  'Cultural Journey — ' || so.state,
  ARRAY['wonder','joy'],
  (random() > 0.3),
  'completed',
  NOW() - (random() * interval '180 days'),
  NOW() - (random() * interval '170 days')
FROM sample_officers so
LIMIT 5;
