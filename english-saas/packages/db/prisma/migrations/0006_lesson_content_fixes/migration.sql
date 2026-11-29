-- Clarify FILL_GAP prompts and accept both the missing letter and the full word.
UPDATE "Exercise"
SET
  "prompt" = 'Вставьте пропущенную букву и напишите слово целиком',
  "payload" = jsonb_set(
    jsonb_set("payload", '{prompt}', '"Вставьте пропущенную букву и напишите слово целиком"'::jsonb),
    '{answers}',
    '["pen", "e"]'::jsonb
  )
WHERE "id" = 'ex-zero-b-05';

UPDATE "Exercise"
SET
  "prompt" = 'Вставьте пропущенную букву и напишите слово целиком',
  "payload" = jsonb_set(
    jsonb_set("payload", '{prompt}', '"Вставьте пропущенную букву и напишите слово целиком"'::jsonb),
    '{answers}',
    '["cat", "a"]'::jsonb
  )
WHERE "id" = 'ex-zero-b-06';

UPDATE "Exercise"
SET
  "prompt" = 'Вставьте пропущенную букву и напишите слово целиком',
  "payload" = jsonb_set(
    jsonb_set("payload", '{prompt}', '"Вставьте пропущенную букву и напишите слово целиком"'::jsonb),
    '{answers}',
    '["sun", "u"]'::jsonb
  )
WHERE "id" = 'ex-zero-b-07';

-- Use the same beginner-friendly gloss for "like" as elsewhere in lesson C.
UPDATE "Exercise"
SET "payload" = jsonb_set("payload", '{pairs,3,right}', '"Им нравится"'::jsonb)
WHERE "id" = 'ex-zero-c-10';
