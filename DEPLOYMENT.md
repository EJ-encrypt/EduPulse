# Deploying EduPulse

| Part | Host | Why |
|---|---|---|
| Web app (`apps/web`, Next.js) | **Vercel** | Built for Next.js; free tier is enough for testing. |
| API (`apps/api`, NestJS) | **Render** (Node web service) | Runs Nest as a normal long-running server: no cold-start limits on database connections. |
| Database | **Supabase** (Postgres only) | Managed Postgres with backups. Only the database is used, not Supabase Auth, so it can be moved to any Postgres later with `pg_dump`. |

The browser only ever talks to the Vercel site. Requests to `/api/*` are forwarded
to the API on Render (see `apps/web/next.config.ts`), so the login cookie stays
first-party and isn't blocked as a third-party cookie.

```
browser ──> https://<site>.vercel.app ──/api/*──> https://edupulse-api.onrender.com ──> Supabase Postgres
```

Moving later (custom domain, AWS, another Postgres) means changing environment
variables, not code.

## 1. Database: Supabase

1. Create a project at supabase.com. Region: **Central EU (Frankfurt)**, next to the API.
   Save the database password.
2. **Project Settings → Data API**: turn the Data API **off**. EduPulse doesn't use it, and
   leaving it on would expose the tables Prisma creates through Supabase's REST API.
3. **Connect** (top bar) → **Session pooler** → copy the URI. It looks like
   `postgresql://postgres.<ref>:<password>@aws-0-eu-central-1.pooler.supabase.com:5432/postgres`.
   Use the session pooler (port **5432**), not the transaction pooler (6543) or the
   direct connection (IPv6-only, which Render can't reach).

## 2. API: Render

1. Push the code to GitHub (`main` branch).
2. render.com → **New → Blueprint** → choose the EduPulse repository. Render reads `render.yaml`.
3. When asked, fill in:
   - `DATABASE_URL`: the Supabase session pooler URI from step 1.
   - `CORS_ORIGINS`: your Vercel URL (fill in after step 3; e.g. `https://edupulse.vercel.app`).
4. Deploy. The start command applies all database migrations automatically.
   Check `https://edupulse-api.onrender.com/` returns a response.

**Plan:** the free plan sleeps after 15 minutes idle and takes about a minute to wake.
Switch to **Starter** (about $7/month) before school testing and the demo, and back to
free afterwards if you like.

## 3. Web app: Vercel

1. vercel.com → **Add New → Project** → import the EduPulse repository.
2. **Root Directory**: `apps/web`. Framework: Next.js (detected).
3. Environment variables:
   - `NEXT_PUBLIC_API_URL` = `/api`
   - `API_PROXY_TARGET` = `https://edupulse-api.onrender.com` (your Render URL)
4. Deploy, then copy the production URL into Render's `CORS_ORIGINS` (step 2.3) and
   redeploy the API.

Only the **production** deployment (from `main`) is public. Vercel preview deployments
of other branches ask visitors to log in to Vercel by default.

## 4. Data

- **Demo school** (for presentations): from `apps/api`, with `DATABASE_URL` set to the
  Supabase URI, run `npm run seed:demo`. It only creates "EduPulse Showcase JHS" and
  prints its logins.
- **Real school**: register it on the site's **Register** page, then create classes,
  teachers and students from the admin dashboard. Student passwords are shown once when
  each student is created, so note them down.

## Environment variables reference

API (`apps/api/.env.example` lists them all): `DATABASE_URL`, `JWT_SECRET` (32+ chars,
required), `JWT_EXPIRATION`, `REFRESH_TOKEN_EXPIRATION`, `BCRYPT_SALT_ROUNDS`,
`CORS_ORIGINS`, `TRUST_PROXY`, `REFRESH_COOKIE_PATH`, `COOKIE_SAME_SITE`, `PORT`,
`SCHOOL_SIGNUP_ENABLED`.

**Adding a new school:** public school sign-up (`/register`) is closed by default. To add a
school, set `SCHOOL_SIGNUP_ENABLED=true` on the API, register the school at `/register`,
then remove the variable (or set it to `false`) again.

Web: `NEXT_PUBLIC_API_URL`, `API_PROXY_TARGET`.
