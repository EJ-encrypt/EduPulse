-- Student IDs become the school's initials plus a number (SSA001) instead
-- of STU-001, so IDs are unique to each school.

-- AlterTable
ALTER TABLE "School" ADD COLUMN "studentIdPrefix" TEXT;

-- CreateIndex
CREATE UNIQUE INDEX "School_studentIdPrefix_key" ON "School"("studentIdPrefix");

-- Give each existing school a prefix from its initials. Schools that share
-- initials get a letter added (SSA, SSAA, SSAB, ...), oldest school first.
WITH words AS (
  SELECT s.id, s."createdAt", w.word, w.ord
  FROM "School" s,
       LATERAL regexp_split_to_table(regexp_replace(s.name, '[''’]', '', 'g'), '[^A-Za-z]+') WITH ORDINALITY AS w(word, ord)
  WHERE w.word <> '' AND lower(w.word) NOT IN ('of', 'and', 'the')
),
initials AS (
  SELECT id, "createdAt",
         CASE WHEN count(*) = 1 THEN upper(left(min(word), 3))
              ELSE upper(left(string_agg(left(word, 1), '' ORDER BY ord), 5))
         END AS base
  FROM words
  GROUP BY id, "createdAt"
),
ranked AS (
  SELECT id, base,
         row_number() OVER (PARTITION BY base ORDER BY "createdAt", id) AS rn
  FROM initials
)
UPDATE "School" s
SET "studentIdPrefix" = r.base || CASE WHEN r.rn = 1 THEN '' ELSE chr(63 + r.rn::int) END
FROM ranked r
WHERE s.id = r.id AND r.rn <= 27;

-- Rename existing students: STU-001 becomes SSA001.
UPDATE "User" u
SET "studentId" = s."studentIdPrefix" || substring(u."studentId" FROM 5)
FROM "School" s
WHERE u."schoolId" = s.id
  AND u.role = 'STUDENT'
  AND s."studentIdPrefix" IS NOT NULL
  AND u."studentId" ~ '^STU-[0-9]+$';
