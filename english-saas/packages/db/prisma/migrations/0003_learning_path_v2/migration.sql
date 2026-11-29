-- New three-step learning path: alphabet, first words, Present Simple.
-- SKIPPED is not "passed": it only lets the learner move along the branch.
ALTER TYPE "ProgressStatus" ADD VALUE IF NOT EXISTS 'SKIPPED';

-- Remove the old course and everything tied to it. Other user data is kept.
CREATE TEMP TABLE old_lesson_ids AS
  SELECT l."id"
  FROM "Lesson" l
  JOIN "Module" m ON m."id" = l."moduleId"
  JOIN "Course" c ON c."id" = m."courseId"
  WHERE c."slug" = 'english-basics-a1';

CREATE TEMP TABLE old_exercise_ids AS
  SELECT e."id"
  FROM "Exercise" e
  JOIN old_lesson_ids l ON l."id" = e."lessonId";

DELETE FROM "SpeechAssessment"
WHERE "submissionId" IN (
  SELECT s."id"
  FROM "SpeechSubmission" s
  JOIN old_exercise_ids e ON e."id" = s."exerciseId"
);

DELETE FROM "SpeechSubmission" WHERE "exerciseId" IN (SELECT "id" FROM old_exercise_ids);
DELETE FROM "ExerciseAttempt" WHERE "exerciseId" IN (SELECT "id" FROM old_exercise_ids);
DELETE FROM "LessonProgress" WHERE "lessonId" IN (SELECT "id" FROM old_lesson_ids);
DELETE FROM "Exercise" WHERE "id" IN (SELECT "id" FROM old_exercise_ids);
DELETE FROM "Lesson" WHERE "id" IN (SELECT "id" FROM old_lesson_ids);
DELETE FROM "Module"
WHERE "courseId" IN (SELECT "id" FROM "Course" WHERE "slug" = 'english-basics-a1');
DELETE FROM "Course" WHERE "slug" = 'english-basics-a1';

DROP TABLE old_exercise_ids;
DROP TABLE old_lesson_ids;

INSERT INTO "Course" ("id", "slug", "title", "description", "level", "published", "createdAt", "updatedAt")
VALUES (
  'course-zero-a1',
  'english-zero-a1',
  'Английский с нуля',
  'Три первых шага: алфавит, простые слова и Present Simple.',
  'A1',
  true,
  NOW(),
  NOW()
)
ON CONFLICT ("id") DO UPDATE SET
  "slug" = EXCLUDED."slug",
  "title" = EXCLUDED."title",
  "description" = EXCLUDED."description",
  "level" = EXCLUDED."level",
  "published" = EXCLUDED."published";

-- Keep the new course to exactly one module and the three planned lessons,
-- even when an earlier partial seed left other content behind.
CREATE TEMP TABLE stray_lesson_ids AS
  SELECT l."id"
  FROM "Lesson" l
  JOIN "Module" m ON m."id" = l."moduleId"
  WHERE m."courseId" = 'course-zero-a1'
    AND l."id" NOT IN ('lesson-zero-a', 'lesson-zero-b', 'lesson-zero-c');

CREATE TEMP TABLE stray_exercise_ids AS
  SELECT e."id"
  FROM "Exercise" e
  JOIN stray_lesson_ids l ON l."id" = e."lessonId";

DELETE FROM "SpeechAssessment"
WHERE "submissionId" IN (
  SELECT s."id"
  FROM "SpeechSubmission" s
  JOIN stray_exercise_ids e ON e."id" = s."exerciseId"
);
DELETE FROM "SpeechSubmission" WHERE "exerciseId" IN (SELECT "id" FROM stray_exercise_ids);
DELETE FROM "ExerciseAttempt" WHERE "exerciseId" IN (SELECT "id" FROM stray_exercise_ids);
DELETE FROM "LessonProgress" WHERE "lessonId" IN (SELECT "id" FROM stray_lesson_ids);
DELETE FROM "Exercise" WHERE "id" IN (SELECT "id" FROM stray_exercise_ids);
DELETE FROM "Lesson" WHERE "id" IN (SELECT "id" FROM stray_lesson_ids);
DELETE FROM "Module" WHERE "courseId" = 'course-zero-a1' AND "id" <> 'module-zero-1';

DROP TABLE stray_exercise_ids;
DROP TABLE stray_lesson_ids;

INSERT INTO "Module" ("id", "courseId", "order", "title", "description", "createdAt", "updatedAt")
VALUES (
  'module-zero-1',
  'course-zero-a1',
  1,
  'Первый путь',
  'A — алфавит, B — первые слова, C — Present Simple.',
  NOW(),
  NOW()
)
ON CONFLICT ("id") DO UPDATE SET
  "courseId" = EXCLUDED."courseId",
  "order" = EXCLUDED."order",
  "title" = EXCLUDED."title",
  "description" = EXCLUDED."description";

INSERT INTO "Lesson" ("id", "moduleId", "order", "title", "summary", "content", "estimatedMinutes", "published", "createdAt", "updatedAt")
VALUES
  (
    'lesson-zero-a',
    'module-zero-1',
    1,
    'A. Алфавит',
    'Учим все 26 букв: заглавные, строчные и слова на каждую букву. Без аудио и произношения.',
    '{"blocks":[{"type":"text","text":"Английский алфавит состоит из 26 букв. У каждой буквы есть заглавная и строчная форма: Aa, Bb, Cc. Пока просто узнаём буквы глазами — слушать и произносить не нужно."},{"type":"list","title":"Алфавит по порядку","items":["Aa Bb Cc Dd Ee Ff Gg","Hh Ii Jj Kk Ll Mm Nn","Oo Pp Qq Rr Ss Tt","Uu Vv Ww Xx Yy Zz"]},{"type":"text","text":"В заданиях два пункта на каждую букву: выбрать нужную заглавную букву и найти слово, в котором эта буква есть."}]}'::jsonb,
    15,
    true,
    NOW(),
    NOW()
  ),
  (
    'lesson-zero-b',
    'module-zero-1',
    2,
    'B. Первые слова',
    'Простые слова на уже выученные буквы: pen, cat, dog, sun, book и другие.',
    '{"blocks":[{"type":"text","text":"Теперь соберём первые слова из букв урока A. Все слова короткие и понятные: pen, cat, dog, sun, map, book, apple, fish, see, like, red, hat, key, water."},{"type":"list","title":"Слова, которые пригодятся дальше","items":["pen — ручка","cat — кот","dog — собака","sun — солнце","book — книга","apple — яблоко","fish — рыба","see — видеть","like — нравится","water — вода"]},{"type":"text","text":"Эти слова появятся в примерах в уроке C, поэтому здесь важно просто узнавать их на глаз."}]}'::jsonb,
    15,
    true,
    NOW(),
    NOW()
  ),
  (
    'lesson-zero-c',
    'module-zero-1',
    3,
    'C. Present Simple',
    'Полное объяснение Present Simple и простые примеры на словах из урока B.',
    '{"blocks":[{"type":"text","text":"Present Simple используется для привычных, повторяющихся действий и простых фактов: I see a cat. — Я вижу кота. Это не действие прямо сейчас, а обычное состояние или привычка."},{"type":"table","headers":["Местоимение","Форма глагола","Пример"],"rows":[["I / You / We / They","see / like","I see a cat. / We like water."],["He / She / It","sees / likes","He sees a dog. / She likes an apple."]]},{"type":"text","text":"С he, she и it обычный глагол получает -s: see → sees, like → likes. С I, you, we и they буква -s не нужна."},{"type":"list","title":"Правило шаг за шагом","items":["Найдите подлежащее: I, you, we, they или he, she, it.","Выберите основу глагола из урока B: see или like.","Если подлежащее he, she или it — добавьте -s."]},{"type":"example","text":"I see a cat. / He sees a cat.","translation":"Я вижу кота. / Он видит кота."},{"type":"example","text":"We like water. / She likes an apple.","translation":"Мы любим воду. / Ей нравится яблоко."}]}'::jsonb,
    20,
    true,
    NOW(),
    NOW()
  )
ON CONFLICT ("id") DO UPDATE SET
  "moduleId" = EXCLUDED."moduleId",
  "order" = EXCLUDED."order",
  "title" = EXCLUDED."title",
  "summary" = EXCLUDED."summary",
  "content" = EXCLUDED."content",
  "estimatedMinutes" = EXCLUDED."estimatedMinutes",
  "published" = EXCLUDED."published";

-- Lesson A: two text-only exercises for every letter of the alphabet.
WITH letters(ord, upper, lower, word) AS (
  VALUES
    (1, 'A', 'a', 'apple'), (2, 'B', 'b', 'book'), (3, 'C', 'c', 'cat'),
    (4, 'D', 'd', 'dog'), (5, 'E', 'e', 'egg'), (6, 'F', 'f', 'fish'),
    (7, 'G', 'g', 'gift'), (8, 'H', 'h', 'hat'), (9, 'I', 'i', 'ice'),
    (10, 'J', 'j', 'juice'), (11, 'K', 'k', 'key'), (12, 'L', 'l', 'lamp'),
    (13, 'M', 'm', 'map'), (14, 'N', 'n', 'nose'), (15, 'O', 'o', 'orange'),
    (16, 'P', 'p', 'pen'), (17, 'Q', 'q', 'queen'), (18, 'R', 'r', 'red'),
    (19, 'S', 's', 'sun'), (20, 'T', 't', 'table'), (21, 'U', 'u', 'umbrella'),
    (22, 'V', 'v', 'van'), (23, 'W', 'w', 'water'), (24, 'X', 'x', 'box'),
    (25, 'Y', 'y', 'yellow'), (26, 'Z', 'z', 'zoo')
),
enriched AS (
  SELECT
    l.ord, l.upper, l.lower, l.word,
    w1.upper AS wrong_upper, w2.upper AS wrong_upper_2,
    w1.word AS wrong_word, w2.word AS wrong_word_2
  FROM letters l
  JOIN letters w1 ON w1.ord = (l.ord % 26) + 1
  JOIN letters w2 ON w2.ord = ((l.ord + 1) % 26) + 1
)
INSERT INTO "Exercise" ("id", "lessonId", "order", "type", "prompt", "points", "payload", "createdAt", "updatedAt")
SELECT
  'ex-zero-a-' || lpad((e.ord * 2 - 1)::text, 2, '0'),
  'lesson-zero-a',
  e.ord * 2 - 1,
  'SINGLE_CHOICE',
  'Какая заглавная буква соответствует ' || e.lower || '?',
  1,
  jsonb_build_object(
    'type', 'SINGLE_CHOICE',
    'prompt', 'Какая заглавная буква соответствует ' || e.lower || '?',
    'points', 1,
    'options', jsonb_build_array(
      jsonb_build_object('id', 'a', 'text', e.upper),
      jsonb_build_object('id', 'b', 'text', e.wrong_upper),
      jsonb_build_object('id', 'c', 'text', e.wrong_upper_2)
    ),
    'correctOptionId', 'a'
  ), NOW(), NOW()
FROM enriched e
ON CONFLICT ("id") DO UPDATE SET
  "lessonId" = EXCLUDED."lessonId",
  "order" = EXCLUDED."order",
  "type" = EXCLUDED."type",
  "prompt" = EXCLUDED."prompt",
  "points" = EXCLUDED."points",
  "payload" = EXCLUDED."payload";

-- Distractor words do not contain the target letter, so the answer is unambiguous.
WITH letters(ord, upper, lower, word, wrong_word, wrong_word_2) AS (
  VALUES
    (1, 'A', 'a', 'apple', 'book', 'dog'), (2, 'B', 'b', 'book', 'cat', 'dog'),
    (3, 'C', 'c', 'cat', 'dog', 'egg'), (4, 'D', 'd', 'dog', 'egg', 'fish'),
    (5, 'E', 'e', 'egg', 'fish', 'gift'), (6, 'F', 'f', 'fish', 'hat', 'ice'),
    (7, 'G', 'g', 'gift', 'hat', 'ice'), (8, 'H', 'h', 'hat', 'ice', 'juice'),
    (9, 'I', 'i', 'ice', 'key', 'lamp'), (10, 'J', 'j', 'juice', 'key', 'lamp'),
    (11, 'K', 'k', 'key', 'lamp', 'map'), (12, 'L', 'l', 'lamp', 'map', 'nose'),
    (13, 'M', 'm', 'map', 'nose', 'orange'), (14, 'N', 'n', 'nose', 'apple', 'book'),
    (15, 'O', 'o', 'orange', 'pen', 'queen'), (16, 'P', 'p', 'pen', 'queen', 'red'),
    (17, 'Q', 'q', 'queen', 'red', 'sun'), (18, 'R', 'r', 'red', 'sun', 'table'),
    (19, 'S', 's', 'sun', 'table', 'umbrella'), (20, 'T', 't', 'table', 'umbrella', 'van'),
    (21, 'U', 'u', 'umbrella', 'van', 'water'), (22, 'V', 'v', 'van', 'water', 'box'),
    (23, 'W', 'w', 'water', 'cat', 'dog'), (24, 'X', 'x', 'box', 'yellow', 'zoo'),
    (25, 'Y', 'y', 'yellow', 'zoo', 'apple'), (26, 'Z', 'z', 'zoo', 'apple', 'book')
)
INSERT INTO "Exercise" ("id", "lessonId", "order", "type", "prompt", "points", "payload", "createdAt", "updatedAt")
SELECT
  'ex-zero-a-' || lpad((e.ord * 2)::text, 2, '0'),
  'lesson-zero-a',
  e.ord * 2,
  'SINGLE_CHOICE',
  'В каком слове есть буква ' || e.upper || e.lower || '?',
  1,
  jsonb_build_object(
    'type', 'SINGLE_CHOICE',
    'prompt', 'В каком слове есть буква ' || e.upper || e.lower || '?',
    'points', 1,
    'options', jsonb_build_array(
      jsonb_build_object('id', 'a', 'text', e.word),
      jsonb_build_object('id', 'b', 'text', e.wrong_word),
      jsonb_build_object('id', 'c', 'text', e.wrong_word_2)
    ),
    'correctOptionId', 'a'
  ), NOW(), NOW()
FROM letters e
ON CONFLICT ("id") DO UPDATE SET
  "lessonId" = EXCLUDED."lessonId",
  "order" = EXCLUDED."order",
  "type" = EXCLUDED."type",
  "prompt" = EXCLUDED."prompt",
  "points" = EXCLUDED."points",
  "payload" = EXCLUDED."payload";

-- Lesson B: simple words only, no audio and no speaking.
INSERT INTO "Exercise" ("id", "lessonId", "order", "type", "prompt", "points", "payload", "createdAt", "updatedAt")
VALUES
  (
    'ex-zero-b-01', 'lesson-zero-b', 1, 'MATCHING', 'Сопоставьте слово и перевод', 2,
    '{"type":"MATCHING","prompt":"Сопоставьте слово и перевод","points":2,"pairs":[{"left":"pen","right":"ручка"},{"left":"cat","right":"кот"},{"left":"dog","right":"собака"},{"left":"sun","right":"солнце"},{"left":"book","right":"книга"},{"left":"apple","right":"яблоко"}]}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-b-02', 'lesson-zero-b', 2, 'SINGLE_CHOICE', 'Что значит cat?', 1,
    '{"type":"SINGLE_CHOICE","prompt":"Что значит cat?","points":1,"options":[{"id":"a","text":"кот"},{"id":"b","text":"книга"},{"id":"c","text":"ручка"}],"correctOptionId":"a"}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-b-03', 'lesson-zero-b', 3, 'SINGLE_CHOICE', 'Что значит sun?', 1,
    '{"type":"SINGLE_CHOICE","prompt":"Что значит sun?","points":1,"options":[{"id":"a","text":"рыба"},{"id":"b","text":"солнце"},{"id":"c","text":"собака"}],"correctOptionId":"b"}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-b-04', 'lesson-zero-b', 4, 'SINGLE_CHOICE', 'Какое слово означает книга?', 1,
    '{"type":"SINGLE_CHOICE","prompt":"Какое слово означает книга?","points":1,"options":[{"id":"a","text":"pen"},{"id":"b","text":"book"},{"id":"c","text":"dog"}],"correctOptionId":"b"}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-b-05', 'lesson-zero-b', 5, 'FILL_GAP', 'Вставьте пропущенную букву', 1,
    '{"type":"FILL_GAP","prompt":"Вставьте пропущенную букву","points":1,"text":"p_n","answers":["pen"]}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-b-06', 'lesson-zero-b', 6, 'FILL_GAP', 'Вставьте пропущенную букву', 1,
    '{"type":"FILL_GAP","prompt":"Вставьте пропущенную букву","points":1,"text":"c_t","answers":["cat"]}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-b-07', 'lesson-zero-b', 7, 'FILL_GAP', 'Вставьте пропущенную букву', 1,
    '{"type":"FILL_GAP","prompt":"Вставьте пропущенную букву","points":1,"text":"s_n","answers":["sun"]}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-b-08', 'lesson-zero-b', 8, 'ORDERING', 'Составьте фразу', 2,
    '{"type":"ORDERING","prompt":"Составьте фразу","points":2,"items":["book","see","a","I"],"correctOrder":[3,1,2,0]}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-b-09', 'lesson-zero-b', 9, 'ORDERING', 'Составьте фразу', 2,
    '{"type":"ORDERING","prompt":"Составьте фразу","points":2,"items":["apple","like","I","an"],"correctOrder":[2,1,3,0]}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-b-10', 'lesson-zero-b', 10, 'SINGLE_CHOICE', 'Выберите слово со значением рыба', 1,
    '{"type":"SINGLE_CHOICE","prompt":"Выберите слово со значением рыба","points":1,"options":[{"id":"a","text":"fish"},{"id":"b","text":"dog"},{"id":"c","text":"pen"}],"correctOptionId":"a"}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-b-11', 'lesson-zero-b', 11, 'MATCHING', 'Сопоставьте слова', 2,
    '{"type":"MATCHING","prompt":"Сопоставьте слова","points":2,"pairs":[{"left":"see","right":"видеть"},{"left":"like","right":"нравится"},{"left":"water","right":"вода"},{"left":"key","right":"ключ"}]}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-b-12', 'lesson-zero-b', 12, 'SINGLE_CHOICE', 'Какое слово начинается с буквы Ss?', 1,
    '{"type":"SINGLE_CHOICE","prompt":"Какое слово начинается с буквы Ss?","points":1,"options":[{"id":"a","text":"cat"},{"id":"b","text":"sun"},{"id":"c","text":"pen"}],"correctOptionId":"b"}'::jsonb, NOW(), NOW()
  )
ON CONFLICT ("id") DO UPDATE SET
  "lessonId" = EXCLUDED."lessonId",
  "order" = EXCLUDED."order",
  "type" = EXCLUDED."type",
  "prompt" = EXCLUDED."prompt",
  "points" = EXCLUDED."points",
  "payload" = EXCLUDED."payload";

-- Lesson C: Present Simple, built only from words learned in lessons A and B.
INSERT INTO "Exercise" ("id", "lessonId", "order", "type", "prompt", "points", "payload", "createdAt", "updatedAt")
VALUES
  (
    'ex-zero-c-01', 'lesson-zero-c', 1, 'SINGLE_CHOICE', 'Выберите правильную форму: I ___ a cat.', 1,
    '{"type":"SINGLE_CHOICE","prompt":"Выберите правильную форму: I ___ a cat.","points":1,"options":[{"id":"a","text":"see"},{"id":"b","text":"sees"},{"id":"c","text":"seeing"}],"correctOptionId":"a"}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-c-02', 'lesson-zero-c', 2, 'SINGLE_CHOICE', 'Выберите правильную форму: He ___ a cat.', 1,
    '{"type":"SINGLE_CHOICE","prompt":"Выберите правильную форму: He ___ a cat.","points":1,"options":[{"id":"a","text":"see"},{"id":"b","text":"sees"},{"id":"c","text":"seeing"}],"correctOptionId":"b"}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-c-03', 'lesson-zero-c', 3, 'SINGLE_CHOICE', 'Выберите правильную форму: She ___ an apple.', 1,
    '{"type":"SINGLE_CHOICE","prompt":"Выберите правильную форму: She ___ an apple.","points":1,"options":[{"id":"a","text":"like"},{"id":"b","text":"likes"},{"id":"c","text":"liking"}],"correctOptionId":"b"}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-c-04', 'lesson-zero-c', 4, 'SINGLE_CHOICE', 'Выберите правильную форму: We ___ water.', 1,
    '{"type":"SINGLE_CHOICE","prompt":"Выберите правильную форму: We ___ water.","points":1,"options":[{"id":"a","text":"like"},{"id":"b","text":"likes"},{"id":"c","text":"liked"}],"correctOptionId":"a"}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-c-05', 'lesson-zero-c', 5, 'FILL_GAP', 'Вставьте правильную форму глагола', 1,
    '{"type":"FILL_GAP","prompt":"Вставьте правильную форму глагола","points":1,"text":"They ___ a dog.","answers":["see"]}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-c-06', 'lesson-zero-c', 6, 'FILL_GAP', 'Вставьте правильную форму глагола', 1,
    '{"type":"FILL_GAP","prompt":"Вставьте правильную форму глагола","points":1,"text":"It ___ a cat.","answers":["sees"]}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-c-07', 'lesson-zero-c', 7, 'FILL_GAP', 'Вставьте правильную форму глагола', 1,
    '{"type":"FILL_GAP","prompt":"Вставьте правильную форму глагола","points":1,"text":"He ___ an apple.","answers":["likes"]}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-c-08', 'lesson-zero-c', 8, 'ORDERING', 'Составьте фразу Present Simple', 2,
    '{"type":"ORDERING","prompt":"Составьте фразу Present Simple","points":2,"items":["sees","He","cat","a"],"correctOrder":[1,0,3,2]}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-c-09', 'lesson-zero-c', 9, 'ORDERING', 'Составьте фразу Present Simple', 2,
    '{"type":"ORDERING","prompt":"Составьте фразу Present Simple","points":2,"items":["like","We","water"],"correctOrder":[1,0,2]}'::jsonb, NOW(), NOW()
  ),
  (
    'ex-zero-c-10', 'lesson-zero-c', 10, 'MATCHING', 'Сопоставьте фразу и перевод', 2,
    '{"type":"MATCHING","prompt":"Сопоставьте фразу и перевод","points":2,"pairs":[{"left":"I see","right":"Я вижу"},{"left":"He sees","right":"Он видит"},{"left":"She likes","right":"Ей нравится"},{"left":"They like","right":"Они любят"}]}'::jsonb, NOW(), NOW()
  )
ON CONFLICT ("id") DO UPDATE SET
  "lessonId" = EXCLUDED."lessonId",
  "order" = EXCLUDED."order",
  "type" = EXCLUDED."type",
  "prompt" = EXCLUDED."prompt",
  "points" = EXCLUDED."points",
  "payload" = EXCLUDED."payload";
