# Past BECE questions

Questions students practise with on the **Practice** page. Load them with:

```
npm run seed:past-questions -w api
```

Every `.json` file in this folder is imported. Running it again updates
questions in place (matched by `id`), so it is safe to repeat.

## File format

A JSON array of questions:

```json
{
  "id": "bece-2019-mathematics-12",
  "subject": "Mathematics",
  "topic": "Fractions",
  "year": 2019,
  "number": 12,
  "question": "Simplify 2/3 + 1/4.",
  "optionA": "3/7",
  "optionB": "11/12",
  "optionC": "3/12",
  "optionD": "5/6",
  "correctAnswer": 2,
  "explanation": "Use the LCD 12: 8/12 + 3/12 = 11/12.",
  "isSample": false
}
```

- `id` must be unique and never change once students have used the question.
- `subject` must match the school's subject name, e.g. `Mathematics`,
  `English Language`, `Science`, `Social Studies` (see
  `src/subjects/fixed-subject-catalog.ts`).
- `topic` should match a topic name teachers use for that subject, so
  practice results line up with quiz results.
- `correctAnswer` is 1–4 for options A–D.
- `kind` is `"OBJECTIVE"` (the default) or `"THEORY"`. Theory questions
  leave the options and `correctAnswer` out, and put the marking scheme or
  model answer in `explanation`. Students write their answers in a quiz and
  the teacher marks them; Practice only uses objective questions.
- Use `year` and `number` for official past papers. Leave both `null` and set
  `isSample: true` for BECE-style questions that are not from a real paper.

`sample-bece-style.json` holds 70 BECE-style sample questions (not taken from
official papers) so the feature can be demonstrated. Replace or extend them
with real past questions.
