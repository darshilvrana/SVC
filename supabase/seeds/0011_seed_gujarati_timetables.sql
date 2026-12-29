-- SVC Draft Seed SQL: Original Gujarati Timetables (Standards 1-7 & Standards 8-12)
-- Run ONLY manually in Supabase SQL Editor AFTER migration 0011_timetable_enhancement.sql.
-- Safety:
--   - All rows are inserted with is_published = FALSE so Admin/Owner can review before publishing.
--   - Handwritten corrections, conflicting times, and unusual printed abbreviations are explicitly
--     flagged with needs_verification = TRUE and detailed verification_note values.
--   - Uses ON CONFLICT (id) DO NOTHING so re-running never duplicates or overwrites edits.
--   - Zero invented teacher names, rooms, divisions, or missing Friday times.

BEGIN;

-- ============================================================================
-- A. REFERENCE SESSION WINDOWS (Printed Top-Row Timing Headers from Both Photos)
-- ============================================================================

INSERT INTO public.timetable_session_windows
  (id, course_id, academic_year, session_type, day_scope, start_time, end_time, source_label_gu, needs_verification, verification_note)
VALUES
  -- Standards 1-7 (Photo 2): Morning 08:00-10:00 (Mon-Sun), Afternoon 15:30-17:00 (Mon-Sat ONLY; Sunday has NO afternoon)
  ('win-std1-morn', 'course-std-1', '2026-27', 'MORNING',   'ALL_DAYS', '08:00', '10:00', 'સવારે ૮.૦૦ થી ૧૦.૦૦', FALSE, NULL),
  ('win-std1-aftn', 'course-std-1', '2026-27', 'AFTERNOON', 'MON_SAT',  '15:30', '17:00', 'બપોરે ૩.૩૦ થી ૫.૦૦', TRUE,  'Printed Gujarati photo shows 3:30-5:00 PM (૩.૩૦ થી ૫.૦૦); supplied English text noted 3:30-4:00 PM. Verify.'),
  ('win-std2-morn', 'course-std-2', '2026-27', 'MORNING',   'ALL_DAYS', '08:00', '10:00', 'સવારે ૮.૦૦ થી ૧૦.૦૦', FALSE, NULL),
  ('win-std2-aftn', 'course-std-2', '2026-27', 'AFTERNOON', 'MON_SAT',  '15:30', '17:00', 'બપોરે ૩.૩૦ થી ૫.૦૦', TRUE,  'Printed Gujarati photo shows 3:30-5:00 PM; supplied English text noted 3:30-4:00 PM. Verify.'),
  ('win-std3-morn', 'course-std-3', '2026-27', 'MORNING',   'ALL_DAYS', '08:00', '10:00', 'સવારે ૮.૦૦ થી ૧૦.૦૦', FALSE, NULL),
  ('win-std3-aftn', 'course-std-3', '2026-27', 'AFTERNOON', 'MON_SAT',  '15:30', '17:00', 'બપોરે ૩.૩૦ થી ૫.૦૦', TRUE,  'Printed Gujarati photo shows 3:30-5:00 PM; supplied English text noted 3:30-4:00 PM. Verify.'),
  ('win-std4-morn', 'course-std-4', '2026-27', 'MORNING',   'ALL_DAYS', '08:00', '10:00', 'સવારે ૮.૦૦ થી ૧૦.૦૦', FALSE, NULL),
  ('win-std4-aftn', 'course-std-4', '2026-27', 'AFTERNOON', 'MON_SAT',  '15:30', '17:00', 'બપોરે ૩.૩૦ થી ૫.૦૦', TRUE,  'Printed Gujarati photo shows 3:30-5:00 PM; supplied English text noted 3:30-4:00 PM. Verify.'),
  ('win-std5-morn', 'course-std-5', '2026-27', 'MORNING',   'ALL_DAYS', '08:00', '10:00', 'સવારે ૮.૦૦ થી ૧૦.૦૦', FALSE, NULL),
  ('win-std5-aftn', 'course-std-5', '2026-27', 'AFTERNOON', 'MON_SAT',  '15:30', '17:00', 'બપોરે ૩.૩૦ થી ૫.૦૦', TRUE,  'Printed Gujarati photo shows 3:30-5:00 PM; supplied English text noted 3:30-4:00 PM. Verify.'),
  ('win-std6-morn', 'course-std-6', '2026-27', 'MORNING',   'ALL_DAYS', '08:00', '10:00', 'સવારે ૮.૦૦ થી ૧૦.૦૦', FALSE, NULL),
  ('win-std6-aftn', 'course-std-6', '2026-27', 'AFTERNOON', 'MON_SAT',  '15:30', '17:00', 'બપોરે ૩.૩૦ થી ૫.૦૦', TRUE,  'Printed Gujarati photo shows 3:30-5:00 PM; supplied English text noted 3:30-4:00 PM. Verify.'),
  ('win-std7-morn', 'course-std-7', '2026-27', 'MORNING',   'ALL_DAYS', '08:00', '10:00', 'સવારે ૮.૦૦ થી ૧૦.૦૦', FALSE, NULL),
  ('win-std7-aftn', 'course-std-7', '2026-27', 'AFTERNOON', 'MON_SAT',  '15:30', '17:00', 'બપોરે ૩.૩૦ થી ૫.૦૦', TRUE,  'Printed Gujarati photo shows 3:30-5:00 PM; supplied English text noted 3:30-4:00 PM. Verify.'),

  -- Standards 8-12 (Photo 1): Printed Top-Row Morning & Afternoon Headers + Evening Mon-Thu 18:15-19:30 (૬.૧૫ થી ૭.૩૦)
  ('win-std8-aftn',  'course-std-8',  '2026-27', 'AFTERNOON', 'ALL_DAYS', '15:30', '17:00', 'બપોરનો સમય: ૩.૩૦ થી ૫.૦૦', FALSE, NULL),
  ('win-std8-morn',  'course-std-8',  '2026-27', 'MORNING',   'ALL_DAYS', '08:00', '10:00', 'સવારનો સમય: ૮.૦૦ થી ૧૦.૦૦', FALSE, NULL),
  ('win-std8-eve',   'course-std-8',  '2026-27', 'EVENING',   'MON_THU',  '18:15', '19:30', 'સાંજે ૬.૧૫ થી ૭.૩૦', TRUE, 'Photo clearly prints 6:15-7:30 PM (૬.૧૫ થી ૭.૩૦); supplied text wrote 5:15-7:30 PM. Confirm active evening timing.'),

  ('win-std9-aftn',  'course-std-9',  '2026-27', 'AFTERNOON', 'ALL_DAYS', '16:00', '17:30', 'બપોરનો સમય: ૪.૦૦ થી ૫.૩૦', FALSE, NULL),
  ('win-std9-morn',  'course-std-9',  '2026-27', 'MORNING',   'ALL_DAYS', '07:30', '09:00', 'સવારનો સમય: ૭.૩૦ થી ૯.૦૦', FALSE, NULL),
  ('win-std9-eve',   'course-std-9',  '2026-27', 'EVENING',   'MON_THU',  '18:15', '19:30', 'સાંજે ૬.૧૫ થી ૭.૩૦', TRUE, 'Photo prints 6:15-7:30 PM; supplied text wrote 5:15-7:30 PM. Verify.'),

  ('win-std10-aftn', 'course-std-10', '2026-27', 'AFTERNOON', 'ALL_DAYS', '15:30', '17:00', 'બપોરનો સમય: ૩.૩૦ થી ૫.૦૦', FALSE, NULL),
  ('win-std10-morn', 'course-std-10', '2026-27', 'MORNING',   'ALL_DAYS', '09:00', '11:00', 'સવારનો સમય: ૯.૦૦ થી ૧૧.૦૦', FALSE, NULL),
  ('win-std10-eve',  'course-std-10', '2026-27', 'EVENING',   'MON_THU',  '18:15', '19:30', 'સાંજે ૬.૧૫ થી ૭.૩૦', TRUE, 'Photo prints 6:15-7:30 PM; supplied text wrote 5:15-7:30 PM. Verify.'),

  ('win-std11-aftn', 'course-std-11', '2026-27', 'AFTERNOON', 'ALL_DAYS', '16:00', '17:30', 'બપોરનો સમય: ૪.૦૦ થી ૫.૩૦', FALSE, NULL),
  ('win-std11-morn', 'course-std-11', '2026-27', 'MORNING',   'ALL_DAYS', '07:30', '09:00', 'સવારનો સમય: ૭.૩૦ થી ૯.૦૦', FALSE, NULL),
  ('win-std11-eve',  'course-std-11', '2026-27', 'EVENING',   'MON_THU',  '18:15', '19:30', 'સાંજે ૬.૧૫ થી ૭.૩૦', TRUE, 'Photo prints 6:15-7:30 PM; supplied text wrote 5:15-7:30 PM. Verify.'),

  ('win-std12-aftn', 'course-std-12', '2026-27', 'AFTERNOON', 'ALL_DAYS', '15:30', '17:00', 'બપોરનો સમય: ૩.૩૦ થી ૫.૦૦', FALSE, NULL),
  ('win-std12-morn', 'course-std-12', '2026-27', 'MORNING',   'ALL_DAYS', '09:00', '11:00', 'સવારનો સમય: ૯.૦૦ થી ૧૧.૦૦', FALSE, NULL),
  ('win-std12-eve',  'course-std-12', '2026-27', 'EVENING',   'MON_THU',  '18:15', '19:30', 'સાંજે ૬.૧૫ થી ૭.૩૦', TRUE, 'Photo prints 6:15-7:30 PM; supplied text wrote 5:15-7:30 PM. Verify.')
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- B. STANDARDS 1-7 WEEKLY SUBJECT TIMETABLE (Photo 2 — DRAFT, is_published = FALSE)
-- Note: Individual subject times are NOT invented; reference bands live in timetable_session_windows.
-- ============================================================================
INSERT INTO public.timetable_entries
  (id, course_id, weekday, start_time, end_time, session_type, academic_year, display_label_en, display_label_gu, display_label_hi, original_label_gu, is_published, needs_verification, verification_note, sort_order)
VALUES
  -- Std 1
  ('tt-s1-d1', 'course-std-1', 1, NULL, NULL, 'GENERAL', '2026-27', 'Mathematics', 'ગણિત', 'गणित', 'ગણિત', FALSE, FALSE, NULL, 1),
  ('tt-s1-d2', 'course-std-1', 2, NULL, NULL, 'GENERAL', '2026-27', 'Environmental Studies', 'પર્યાવરણ', 'पर्यावरण', 'પર્યાવરણ', FALSE, FALSE, NULL, 1),
  ('tt-s1-d3', 'course-std-1', 3, NULL, NULL, 'GENERAL', '2026-27', 'English', 'અંગ્રેજી', 'अंग्रेजी', 'અંગ્રેજી', FALSE, FALSE, NULL, 1),
  ('tt-s1-d4', 'course-std-1', 4, NULL, NULL, 'GENERAL', '2026-27', 'Gujarati', 'ગુજરાતી', 'गुजराती', 'ગુજરાતી', FALSE, FALSE, NULL, 1),
  ('tt-s1-d5', 'course-std-1', 5, NULL, NULL, 'GENERAL', '2026-27', 'Hindi', 'હિન્દી', 'हिन्दी', 'હિન્દી', FALSE, FALSE, NULL, 1),
  ('tt-s1-d6', 'course-std-1', 6, NULL, NULL, 'GENERAL', '2026-27', 'Drawing / Art (Verify: Education)', 'ચિત્રકામ', 'चित्रकला', 'ચિત્રકામ', FALSE, TRUE, 'Photo clearly prints ચિત્રકામ (Drawing/Art); supplied English text said Education (શિક્ષણ). Please confirm.', 1),
  ('tt-s1-d7', 'course-std-1', 7, NULL, NULL, 'MORNING', '2026-27', 'English', 'અંગ્રેજી', 'अंग्रेजी', 'અંગ્રેજી', FALSE, FALSE, 'Sunday has Morning session only (08:00-10:00).', 1),

  -- Std 2
  ('tt-s2-d1', 'course-std-2', 1, NULL, NULL, 'GENERAL', '2026-27', 'Mathematics', 'ગણિત', 'गणित', 'ગણિત', FALSE, FALSE, NULL, 1),
  ('tt-s2-d2', 'course-std-2', 2, NULL, NULL, 'GENERAL', '2026-27', 'Environmental Studies', 'પર્યાવરણ', 'पर्यावरण', 'પર્યાવરણ', FALSE, FALSE, NULL, 1),
  ('tt-s2-d3', 'course-std-2', 3, NULL, NULL, 'GENERAL', '2026-27', 'English', 'અંગ્રેજી', 'अंग्रेजी', 'અંગ્રેજી', FALSE, FALSE, NULL, 1),
  ('tt-s2-d4', 'course-std-2', 4, NULL, NULL, 'GENERAL', '2026-27', 'Gujarati', 'ગુજરાતી', 'गुजराती', 'ગુજરાતી', FALSE, FALSE, NULL, 1),
  ('tt-s2-d5', 'course-std-2', 5, NULL, NULL, 'GENERAL', '2026-27', 'Hindi', 'હિન્દી', 'हिन्दी', 'હિન્દી', FALSE, FALSE, NULL, 1),
  ('tt-s2-d6', 'course-std-2', 6, NULL, NULL, 'GENERAL', '2026-27', 'Drawing / Art (Verify: Education)', 'ચિત્રકામ', 'चित्रकला', 'ચિત્રકામ', FALSE, TRUE, 'Photo clearly prints ચિત્રકામ (Drawing/Art); supplied English text said Education (શિક્ષણ). Please confirm.', 1),
  ('tt-s2-d7', 'course-std-2', 7, NULL, NULL, 'MORNING', '2026-27', 'English', 'અંગ્રેજી', 'अंग्रेजी', 'અંગ્રેજી', FALSE, FALSE, 'Sunday has Morning session only (08:00-10:00).', 1),

  -- Std 3
  ('tt-s3-d1', 'course-std-3', 1, NULL, NULL, 'GENERAL', '2026-27', 'Mathematics', 'ગણિત', 'गणित', 'ગણિત', FALSE, FALSE, NULL, 1),
  ('tt-s3-d2', 'course-std-3', 2, NULL, NULL, 'GENERAL', '2026-27', 'Environmental Studies', 'પર્યાવરણ', 'पर्यावरण', 'પર્યાવરણ', FALSE, FALSE, NULL, 1),
  ('tt-s3-d3', 'course-std-3', 3, NULL, NULL, 'GENERAL', '2026-27', 'English', 'અંગ્રેજી', 'अंग्रेजी', 'અંગ્રેજી', FALSE, FALSE, NULL, 1),
  ('tt-s3-d4', 'course-std-3', 4, NULL, NULL, 'GENERAL', '2026-27', 'Gujarati', 'ગુજરાતી', 'गुजराती', 'ગુજરાતી', FALSE, FALSE, NULL, 1),
  ('tt-s3-d5', 'course-std-3', 5, NULL, NULL, 'GENERAL', '2026-27', 'Hindi', 'હિન્દી', 'हिन्दी', 'હિન્દી', FALSE, FALSE, NULL, 1),
  ('tt-s3-d6', 'course-std-3', 6, NULL, NULL, 'GENERAL', '2026-27', 'Mathematics', 'ગણિત', 'गणित', 'ગણિત', FALSE, FALSE, NULL, 1),
  ('tt-s3-d7', 'course-std-3', 7, NULL, NULL, 'MORNING', '2026-27', 'English', 'અંગ્રેજી', 'अंग्रेजी', 'અંગ્રેજી', FALSE, FALSE, 'Sunday has Morning session only (08:00-10:00).', 1),

  -- Std 4
  ('tt-s4-d1', 'course-std-4', 1, NULL, NULL, 'GENERAL', '2026-27', 'Mathematics', 'ગણિત', 'गणित', 'ગણિત', FALSE, FALSE, NULL, 1),
  ('tt-s4-d2', 'course-std-4', 2, NULL, NULL, 'GENERAL', '2026-27', 'Environmental Studies', 'પર્યાવરણ', 'पर्यावरण', 'પર્યાવરણ', FALSE, FALSE, NULL, 1),
  ('tt-s4-d3', 'course-std-4', 3, NULL, NULL, 'GENERAL', '2026-27', 'English', 'અંગ્રેજી', 'अंग्रेजी', 'અંગ્રેજી', FALSE, FALSE, NULL, 1),
  ('tt-s4-d4', 'course-std-4', 4, NULL, NULL, 'GENERAL', '2026-27', 'Gujarati', 'ગુજરાતી', 'गुजराती', 'ગુજરાતી', FALSE, FALSE, NULL, 1),
  ('tt-s4-d5', 'course-std-4', 5, NULL, NULL, 'GENERAL', '2026-27', 'Hindi', 'હિન્દી', 'हिन्दी', 'હિન્દી', FALSE, FALSE, NULL, 1),
  ('tt-s4-d6', 'course-std-4', 6, NULL, NULL, 'GENERAL', '2026-27', 'Mathematics', 'ગણિત', 'गणित', 'ગણિત', FALSE, FALSE, NULL, 1),
  ('tt-s4-d7', 'course-std-4', 7, NULL, NULL, 'MORNING', '2026-27', 'English', 'અંગ્રેજી', 'अंग्रेजी', 'અંગ્રેજી', FALSE, FALSE, 'Sunday has Morning session only (08:00-10:00).', 1),

  -- Std 5
  ('tt-s5-d1', 'course-std-5', 1, NULL, NULL, 'GENERAL', '2026-27', 'Mathematics', 'ગણિત', 'गणित', 'ગણિત', FALSE, FALSE, NULL, 1),
  ('tt-s5-d2', 'course-std-5', 2, NULL, NULL, 'GENERAL', '2026-27', 'Environmental Studies', 'પર્યાવરણ', 'पर्यावरण', 'પર્યાવરણ', FALSE, FALSE, NULL, 1),
  ('tt-s5-d3', 'course-std-5', 3, NULL, NULL, 'GENERAL', '2026-27', 'English', 'અંગ્રેજી', 'अंग्रेजी', 'અંગ્રેજી', FALSE, FALSE, NULL, 1),
  ('tt-s5-d4', 'course-std-5', 4, NULL, NULL, 'GENERAL', '2026-27', 'Gujarati', 'ગુજરાતી', 'गुजराती', 'ગુજરાતી', FALSE, FALSE, NULL, 1),
  ('tt-s5-d5', 'course-std-5', 5, NULL, NULL, 'GENERAL', '2026-27', 'Hindi', 'હિન્દી', 'हिन्दी', 'હિન્દી', FALSE, FALSE, NULL, 1),
  ('tt-s5-d6', 'course-std-5', 6, NULL, NULL, 'GENERAL', '2026-27', 'Mathematics', 'ગણિત', 'गणित', 'ગણિત', FALSE, FALSE, NULL, 1),
  ('tt-s5-d7', 'course-std-5', 7, NULL, NULL, 'MORNING', '2026-27', 'English', 'અંગ્રેજી', 'अंग्रेजी', 'અંગ્રેજી', FALSE, FALSE, 'Sunday has Morning session only (08:00-10:00).', 1),

  -- Std 6
  ('tt-s6-d1', 'course-std-6', 1, NULL, NULL, 'GENERAL', '2026-27', 'Science', 'વિજ્ઞાન', 'विज्ञान', 'વિજ્ઞાન', FALSE, FALSE, NULL, 1),
  ('tt-s6-d2', 'course-std-6', 2, NULL, NULL, 'GENERAL', '2026-27', 'Social Studies', 'સમાજવિદ્યા', 'सामाजिक विज्ञान', 'સમાજવિદ્યા', FALSE, FALSE, NULL, 1),
  ('tt-s6-d3', 'course-std-6', 3, NULL, NULL, 'GENERAL', '2026-27', 'English', 'અંગ્રેજી', 'अंग्रेजी', 'અંગ્રેજી', FALSE, FALSE, NULL, 1),
  ('tt-s6-d4', 'course-std-6', 4, NULL, NULL, 'GENERAL', '2026-27', 'Gujarati', 'ગુજરાતી', 'गुजराती', 'ગુજરાતી', FALSE, FALSE, NULL, 1),
  ('tt-s6-d5', 'course-std-6', 5, NULL, NULL, 'GENERAL', '2026-27', 'Sanskrit', 'સંસ્કૃત', 'संस्कृत', 'સંસ્કૃત', FALSE, FALSE, NULL, 1),
  ('tt-s6-d6', 'course-std-6', 6, NULL, NULL, 'GENERAL', '2026-27', 'Mathematics', 'ગણિત', 'गणित', 'ગણિત', FALSE, FALSE, NULL, 1),
  ('tt-s6-d7', 'course-std-6', 7, NULL, NULL, 'MORNING', '2026-27', 'Hindi', 'હિન્દી', 'हिन्दी', 'હિન્દી', FALSE, FALSE, 'Sunday has Morning session only (08:00-10:00).', 1),

  -- Std 7
  ('tt-s7-d1', 'course-std-7', 1, NULL, NULL, 'GENERAL', '2026-27', 'Gujarati', 'ગુજરાતી', 'गुजराती', 'ગુજરાતી', FALSE, FALSE, NULL, 1),
  ('tt-s7-d2', 'course-std-7', 2, NULL, NULL, 'GENERAL', '2026-27', 'Hindi', 'હિન્દી', 'हिन्दी', 'હિન્દી', FALSE, FALSE, NULL, 1),
  ('tt-s7-d3', 'course-std-7', 3, NULL, NULL, 'GENERAL', '2026-27', 'Mathematics', 'ગણિત', 'गणित', 'ગણિત', FALSE, FALSE, NULL, 1),
  ('tt-s7-d4', 'course-std-7', 4, NULL, NULL, 'GENERAL', '2026-27', 'Science', 'વિજ્ઞાન', 'विज्ञान', 'વિજ્ઞાન', FALSE, FALSE, NULL, 1),
  ('tt-s7-d5', 'course-std-7', 5, NULL, NULL, 'GENERAL', '2026-27', 'Social Studies', 'સમાજવિદ્યા', 'सामाजिक विज्ञान', 'સમાજવિદ્યા', FALSE, FALSE, NULL, 1),
  ('tt-s7-d6', 'course-std-7', 6, NULL, NULL, 'GENERAL', '2026-27', 'English', 'અંગ્રેજી', 'अंग्रेजी', 'અંગ્રેજી', FALSE, FALSE, NULL, 1),
  ('tt-s7-d7', 'course-std-7', 7, NULL, NULL, 'MORNING', '2026-27', 'Sanskrit', 'સંસ્કૃત', 'संस्कृत', 'સંસ્કૃત', FALSE, FALSE, 'Sunday has Morning session only (08:00-10:00).', 1)
ON CONFLICT (id) DO NOTHING;

-- ============================================================================
-- C. STANDARDS 8-12 WEEKLY + SATURDAY + SUNDAY (Photo 1 — DRAFT, is_published = FALSE)
-- Note: Mon-Thu evening printed as ૬.૧૫ થી ૭.૩૦ (18:15-19:30); supplied English said 5:15-7:30 PM.
--       Friday evening timing cell is BLANK in the photo -> start_time/end_time left NULL.
--       Saturday/Sunday handwritten cross-outs are preserved in printed_time_note & flagged!
-- ============================================================================
INSERT INTO public.timetable_entries
  (id, course_id, weekday, start_time, end_time, session_type, academic_year, display_label_en, display_label_gu, display_label_hi, original_label_gu, printed_time_note, is_published, needs_verification, verification_note, sort_order)
VALUES
  -- MONDAY EVENING (18:15-19:30 printed)
  ('tt-s8-d1',  'course-std-8',  1, '18:15', '19:30', 'EVENING', '2026-27', 'Mathematics', 'ગણિત', 'गणित', 'ગણિત', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Photo prints 6:15-7:30 PM; supplied transcription wrote 5:15-7:30 PM.', 1),
  ('tt-s9-d1',  'course-std-9',  1, '18:15', '19:30', 'EVENING', '2026-27', 'Social Science (U) / Sanskrit / Hindi', 'સા.વિ (ઉ) / સંસ્કૃત/હિન્દી', 'सा.वि. (उ) / संस्कृत/हिन्दी', 'સા.વિ (ઉ) / સંસ્કૃત/હિન્દી', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Check printed suffix (ઉ) vs supplied (G) and 6:15 vs 5:15 PM start time.', 1),
  ('tt-s10-d1', 'course-std-10', 1, '18:15', '19:30', 'EVENING', '2026-27', 'Science', 'વિજ્ઞાન', 'विज्ञान', 'વિજ્ઞાન', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Photo prints 6:15-7:30 PM; supplied transcription wrote 5:15-7:30 PM.', 1),
  ('tt-s11-d1', 'course-std-11', 1, '18:15', '19:30', 'EVENING', '2026-27', 'State', 'સ્ટેટ', 'स्टेट', 'સ્ટેટ', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Photo prints 6:15-7:30 PM; confirm exact subject label State.', 1),
  ('tt-s12-d1', 'course-std-12', 1, '18:15', '19:30', 'EVENING', '2026-27', 'Account', 'એકાઉન્ટ', 'अकाउंट', 'એકાઉન્ટ', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Photo prints 6:15-7:30 PM; supplied transcription wrote 5:15-7:30 PM.', 1),

  -- TUESDAY EVENING
  ('tt-s8-d2',  'course-std-8',  2, '18:15', '19:30', 'EVENING', '2026-27', 'Mathematics', 'ગણિત', 'गणित', 'ગણિત', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Photo prints 6:15-7:30 PM; verify.', 1),
  ('tt-s9-d2',  'course-std-9',  2, '18:15', '19:30', 'EVENING', '2026-27', 'Mathematics', 'ગણિત', 'गणित', 'ગણિત', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Photo prints 6:15-7:30 PM; verify.', 1),
  ('tt-s10-d2', 'course-std-10', 2, '18:15', '19:30', 'EVENING', '2026-27', 'Science / Gujarati', 'વિજ્ઞાન / ગુજરાતી', 'विज्ञान / गुजराती', 'વિજ્ઞાન / ગુજરાતી', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Photo prints 6:15-7:30 PM; verify.', 1),
  ('tt-s11-d2', 'course-std-11', 2, '18:15', '19:30', 'EVENING', '2026-27', 'E.Co. (U)', 'ઈ.કો. (ઉ)', 'ई.को. (उ)', 'ઈ.કો. (ઉ)', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Confirm printed abbreviation ઈ.કો. (ઉ) and 6:15-7:30 PM timing.', 1),
  ('tt-s12-d2', 'course-std-12', 2, '18:15', '19:30', 'EVENING', '2026-27', 'Account', 'એકાઉન્ટ', 'अकाउंट', 'એકાઉન્ટ', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Photo prints 6:15-7:30 PM; verify.', 1),

  -- WEDNESDAY EVENING
  ('tt-s8-d3',  'course-std-8',  3, '18:15', '19:30', 'EVENING', '2026-27', 'Social Science', 'સા.વિ.', 'सा.वि.', 'સા.વિ.', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Photo prints 6:15-7:30 PM; verify.', 1),
  ('tt-s9-d3',  'course-std-9',  3, '18:15', '19:30', 'EVENING', '2026-27', 'Mathematics', 'ગણિત', 'गणित', 'ગણિત', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Photo prints 6:15-7:30 PM; verify.', 1),
  ('tt-s10-d3', 'course-std-10', 3, '18:15', '19:30', 'EVENING', '2026-27', 'English / Social Science (U)', 'અંગ્રેજી / સા.વિ. (ઉ)', 'अंग्रेजी / सा.वि. (उ)', 'અંગ્રેજી / સા.વિ. (ઉ)', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Verify printed suffix (ઉ) and 6:15-7:30 PM timing.', 1),
  ('tt-s11-d3', 'course-std-11', 3, '18:15', '19:30', 'EVENING', '2026-27', 'Account / Gujarati', 'એકાઉન્ટ / ગુજરાતી', 'अकाउंट / गुजराती', 'એકાઉન્ટ / ગુજરાતી', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Photo prints 6:15-7:30 PM; verify.', 1),
  ('tt-s12-d3', 'course-std-12', 3, '18:15', '19:30', 'EVENING', '2026-27', 'State', 'સ્ટેટ', 'स्टेट', 'સ્ટેટ', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Photo prints 6:15-7:30 PM; verify.', 1),

  -- THURSDAY EVENING
  ('tt-s8-d4',  'course-std-8',  4, '18:15', '19:30', 'EVENING', '2026-27', 'Sanskrit', 'સંસ્કૃત', 'संस्कृत', 'સંસ્કૃત', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Photo prints 6:15-7:30 PM; verify.', 1),
  ('tt-s9-d4',  'course-std-9',  4, '18:15', '19:30', 'EVENING', '2026-27', 'Science', 'વિજ્ઞાન', 'विज्ञान', 'વિજ્ઞાન', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Photo prints 6:15-7:30 PM; verify.', 1),
  ('tt-s10-d4', 'course-std-10', 4, '18:15', '19:30', 'EVENING', '2026-27', 'Mathematics', 'ગણિત', 'गणित', 'ગણિત', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Photo prints 6:15-7:30 PM; verify.', 1),
  ('tt-s11-d4', 'course-std-11', 4, '18:15', '19:30', 'EVENING', '2026-27', 'B.A. (U)', 'બી.એ. (ઉ)', 'बी.ए. (उ)', 'બી.એ. (ઉ)', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Confirm printed abbreviation બી.એ. (ઉ) and 6:15-7:30 PM timing.', 1),
  ('tt-s12-d4', 'course-std-12', 4, '18:15', '19:30', 'EVENING', '2026-27', 'State / Gujarati', 'સ્ટેટ / ગુજરાતી', 'स्टेट / गुजराती', 'સ્ટેટ / ગુજરાતી', '૬.૧૫ થી ૭.૩૦', FALSE, TRUE, 'Photo prints 6:15-7:30 PM; verify.', 1),

  -- FRIDAY EVENING (Time cell is BLANK in printed photo — left NULL intentionally!)
  ('tt-s8-d5',  'course-std-8',  5, NULL, NULL, 'EVENING', '2026-27', 'Science', 'વિજ્ઞાન', 'विज्ञान', 'વિજ્ઞાન', 'Blank in photo', FALSE, TRUE, 'Friday evening timing cell is blank in the printed photo. Admin must enter confirmed time.', 1),
  ('tt-s9-d5',  'course-std-9',  5, NULL, NULL, 'EVENING', '2026-27', 'Gujarati (U)', 'ગુજરાતી (ઉ)', 'गुजराती (उ)', 'ગુજરાતી (ઉ)', 'Blank in photo', FALSE, TRUE, 'Friday timing blank; verify suffix (ઉ).', 1),
  ('tt-s10-d5', 'course-std-10', 5, NULL, NULL, 'EVENING', '2026-27', 'Mathematics', 'ગણિત', 'गणित', 'ગણિત', 'Blank in photo', FALSE, TRUE, 'Friday evening timing cell is blank in printed photo.', 1),
  ('tt-s11-d5', 'course-std-11', 5, NULL, NULL, 'EVENING', '2026-27', 'Account', 'એકાઉન્ટ', 'अकाउंट', 'એકાઉન્ટ', 'Blank in photo', FALSE, TRUE, 'Friday evening timing cell is blank in printed photo.', 1),
  ('tt-s12-d5', 'course-std-12', 5, NULL, NULL, 'EVENING', '2026-27', 'E.Co. / English', 'ઈ.કો/અંગ્રેજી', 'ई.को./अंग्रेजी', 'ઈ.કો/અંગ્રેજી', 'Blank in photo', FALSE, TRUE, 'Friday evening timing cell is blank in printed photo.', 1),

  -- SATURDAY AFTERNOON (Handwritten cross-outs present — printed times preserved in notes, left NULL until confirmed!)
  ('tt-s8-d6',  'course-std-8',  6, NULL, NULL, 'WEEKEND', '2026-27', 'Hindi / Gujarati', 'હિન્દી/ગુજરાતી', 'हिन्दी/गुजराती', 'હિન્દી/ગુજરાતી', 'Printed: 3:00-4:00 (૩.૦૦ થી ૪.૦૦) | Handwritten edit: ~4:30', FALSE, TRUE, 'Handwritten alteration visible over printed 3:00-4:00 PM. Confirm final Saturday time.', 1),
  ('tt-s9-d6',  'course-std-9',  6, NULL, NULL, 'WEEKEND', '2026-27', 'English', 'અંગ્રેજી', 'अंग्रेजी', 'અંગ્રેજી', 'Printed: 3:00-4:30 (૩.૦૦ થી ૪.૩૦) — crossed out; handwritten above ~5:00-5:30', FALSE, TRUE, 'Printed time crossed out; handwritten replacement illegible/ambiguous. Confirm final time.', 1),
  ('tt-s10-d6', 'course-std-10', 6, NULL, NULL, 'WEEKEND', '2026-27', 'Sanskrit', 'સંસ્કૃત', 'संस्कृत', 'સંસ્કૃત', 'Printed: 3:30-5:00 (૩.૩૦ થી ૫.૦૦) — crossed out; handwritten ~3:30/4:30-5:00/6:00', FALSE, TRUE, 'Multiple handwritten cross-outs visible. Confirm final Saturday time.', 1),
  ('tt-s11-d6', 'course-std-11', 6, NULL, NULL, 'WEEKEND', '2026-27', 'English', 'અંગ્રેજી', 'अंग्रेजी', 'અંગ્રેજી', 'Printed: 4:30-6:00 (૪.૩૦ થી ૬.૦૦) — crossed out; handwritten ~5:00-6:30', FALSE, TRUE, 'Handwritten alteration visible over printed 4:30-6:00 PM. Confirm final time.', 1),
  ('tt-s12-d6', 'course-std-12', 6, '17:00', '18:30', 'WEEKEND', '2026-27', 'English', 'અંગ્રેજી', 'अंग्रेजी', 'અંગ્રેજી', 'Printed: 5:00-6:30 (૫ થી ૬.૩૦)', FALSE, TRUE, '5th column (Std 12) was missed in supplied text; clearly printed 5:00-6:30 PM. Verify AM/PM.', 1),

  -- SUNDAY (Aligned directly to Std 8-12 columns in Photo 1!)
  ('tt-s8-d7',  'course-std-8',  7, '08:00', '09:30', 'WEEKEND', '2026-27', 'English', 'અંગ્રેજી', 'अंग्रेजी', 'અંગ્રેજી', 'Printed: 8:00-9:30 (૮.૦૦ થી ૯.૩૦)', FALSE, FALSE, NULL, 1),
  ('tt-s9-d7',  'course-std-9',  7, NULL, NULL, 'WEEKEND', '2026-27', 'Science', 'વિજ્ઞાન', 'विज्ञान', 'વિજ્ઞાન', 'Printed: 10:30-12:00 (૧૦.૩૦ થી ૧૨) | Handwritten: ~4:00/5:30', FALSE, TRUE, 'Handwritten annotation visible over printed 10:30-12:00. Confirm final Sunday timing.', 1),
  ('tt-s10-d7', 'course-std-10', 7, NULL, NULL, 'EXAM',    '2026-27', 'Social Science / Exam (U)', 'સા.વિ./ પરીક્ષા (ઉ)', 'सा.वि./ परीक्षा (उ)', 'સા.વિ./ પરીક્ષા (ઉ)', 'Printed: 9:00-10:00 & 10:00-11:00 (૯ થી ૧૦, ૧૦ થી ૧૧)', FALSE, TRUE, 'Two printed time slots shown (9-10 and 10-11). Confirm which slot is class vs exam.', 1),
  ('tt-s11-d7', 'course-std-11', 7, '10:30', '12:00', 'WEEKEND', '2026-27', 'State', 'સ્ટેટ', 'स्टेट', 'સ્ટેટ', 'Printed: 10:30-12:00 (૧૦.૩૦ થી ૧૨)', FALSE, FALSE, NULL, 1),
  ('tt-s12-d7', 'course-std-12', 7, NULL, NULL, 'EXAM',    '2026-27', 'Exam / B.A. (U)', 'પરીક્ષા / બી.એ.(ઉ)', 'परीक्षा / बी.ए.(उ)', 'પરીક્ષા / બી.એ.(ઉ)', 'Printed: 9:00-10:00 & 10:00-11:00 (૯ થી ૧૦, ૧૦ થી ૧૧)', FALSE, TRUE, 'Two printed slots (9-10 and 10-11). Confirm exam vs B.A. (U) order.', 1)
ON CONFLICT (id) DO NOTHING;

COMMIT;
