-- Daily Moscow-calendar counters for lessons and AI Neurons.
CREATE TABLE "DailyUsage" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "day" DATE NOT NULL,
    "feature" TEXT NOT NULL,
    "amount" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "DailyUsage_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "DailyUsage_userId_day_feature_key" ON "DailyUsage"("userId", "day", "feature");
CREATE INDEX "DailyUsage_feature_day_idx" ON "DailyUsage"("feature", "day");

ALTER TABLE "DailyUsage" ADD CONSTRAINT "DailyUsage_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Tariffs: RUB prices, daily lesson limits and daily Neuron limits.
UPDATE "Plan" SET
  "name" = 'Бесплатный',
  "description" = '1 урок в день, без AI-чата',
  "priceMinor" = 0,
  "isActive" = true,
  "features" = '["1 урок в день","Ветка A → B → C","AI-чат недоступен"]'::jsonb,
  "limits" = '{"lessonsPerDay":1,"neuronsPerDay":0}'::jsonb,
  "updatedAt" = NOW()
WHERE "code" = 'FREE';

UPDATE "Plan" SET
  "name" = 'Старт',
  "description" = '3 урока в день и 500 нейронов AI',
  "priceMinor" = 24900,
  "isActive" = true,
  "features" = '["3 урока в день","500 нейронов в день","AI-репетитор","192 ⭐/мес"]'::jsonb,
  "limits" = '{"lessonsPerDay":3,"neuronsPerDay":500}'::jsonb,
  "updatedAt" = NOW()
WHERE "code" = 'START';

UPDATE "Plan" SET
  "name" = 'Про',
  "description" = 'Безлимитные уроки и 1500 нейронов AI',
  "priceMinor" = 99900,
  "isActive" = true,
  "features" = '["Безлимитные уроки","1500 нейронов в день","AI-репетитор","769 ⭐/мес"]'::jsonb,
  "limits" = '{"lessonsPerDay":null,"neuronsPerDay":1500}'::jsonb,
  "updatedAt" = NOW()
WHERE "code" = 'PRO';

-- Lesson C now teaches pronoun translations explicitly.
UPDATE "Lesson"
SET "content" = '{"blocks":[{"type":"text","text":"Present Simple используется для привычных, повторяющихся действий и простых фактов: I see a cat. — Я вижу кота. Это не действие прямо сейчас, а обычное состояние или привычка."},{"type":"table","headers":["Местоимение","Перевод","Форма глагола","Пример"],"rows":[["I","я","see","I see a cat."],["You","ты / вы","see","You see a cat."],["We","мы","see","We like water."],["They","они","see","They like water."],["He","он","sees","He sees a dog."],["She","она","likes","She likes an apple."],["It","оно (предмет)","sees","It sees a cat."]]},{"type":"text","text":"С he, she и it обычный глагол получает -s: see → sees, like → likes. С I, you, we и they буква -s не нужна."},{"type":"list","title":"Правило шаг за шагом","items":["Найдите подлежащее: I, you, we, they или he, she, it.","Выберите основу глагола из урока B: see или like.","Если подлежащее he, she или it — добавьте -s."]},{"type":"example","text":"I see a cat. / He sees a cat.","translation":"Я вижу кота. / Он видит кота."},{"type":"example","text":"We like water. / She likes an apple.","translation":"Мы любим воду. / Ей нравится яблоко."}]}'::jsonb,
    "updatedAt" = NOW()
WHERE "id" = 'lesson-zero-c';

-- Rotate single-choice options: order 1 -> b, order 2 -> c, order 3 -> a, repeat.
WITH sc AS (
  SELECT
    e."id",
    e."payload",
    (
      SELECT t.o->>'text'
      FROM jsonb_array_elements(e."payload"->'options') WITH ORDINALITY AS t(o, ord)
      WHERE t.o->>'id' = e."payload"->>'correctOptionId'
    ) AS correct_text,
    ARRAY(
      SELECT t.o->>'text'
      FROM jsonb_array_elements(e."payload"->'options') WITH ORDINALITY AS t(o, ord)
      WHERE t.o->>'id' <> e."payload"->>'correctOptionId'
      ORDER BY t.ord
    ) AS wrong_texts
  FROM "Exercise" e
  WHERE e."payload"->>'type' = 'SINGLE_CHOICE'
)
UPDATE "Exercise" e
SET "payload" = jsonb_set(
  jsonb_set(
    sc."payload",
    '{options}',
    CASE (e."order" % 3)
      WHEN 1 THEN jsonb_build_array(
        jsonb_build_object('id', 'a', 'text', sc.wrong_texts[1]),
        jsonb_build_object('id', 'b', 'text', sc.correct_text),
        jsonb_build_object('id', 'c', 'text', sc.wrong_texts[2])
      )
      WHEN 2 THEN jsonb_build_array(
        jsonb_build_object('id', 'a', 'text', sc.wrong_texts[1]),
        jsonb_build_object('id', 'b', 'text', sc.wrong_texts[2]),
        jsonb_build_object('id', 'c', 'text', sc.correct_text)
      )
      ELSE jsonb_build_array(
        jsonb_build_object('id', 'a', 'text', sc.correct_text),
        jsonb_build_object('id', 'b', 'text', sc.wrong_texts[1]),
        jsonb_build_object('id', 'c', 'text', sc.wrong_texts[2])
      )
    END
  ),
  '{correctOptionId}',
  to_jsonb(CASE (e."order" % 3) WHEN 1 THEN 'b' WHEN 2 THEN 'c' ELSE 'a' END)
)
FROM sc
WHERE e."id" = sc."id";

-- Extra exercise: pronoun translations.
INSERT INTO "Exercise" ("id", "lessonId", "order", "type", "prompt", "points", "payload", "createdAt", "updatedAt")
VALUES (
  'ex-zero-c-11', 'lesson-zero-c', 11, 'MATCHING', 'Сопоставьте местоимение и перевод', 2,
  '{"type":"MATCHING","prompt":"Сопоставьте местоимение и перевод","points":2,"pairs":[{"left":"I","right":"я"},{"left":"you","right":"ты / вы"},{"left":"we","right":"мы"},{"left":"they","right":"они"},{"left":"he","right":"он"},{"left":"she","right":"она"},{"left":"it","right":"оно (предмет)"}]}'::jsonb,
  NOW(), NOW()
)
ON CONFLICT ("id") DO UPDATE SET
  "lessonId" = EXCLUDED."lessonId",
  "order" = EXCLUDED."order",
  "type" = EXCLUDED."type",
  "prompt" = EXCLUDED."prompt",
  "points" = EXCLUDED."points",
  "payload" = EXCLUDED."payload",
  "updatedAt" = NOW();
