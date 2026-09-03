"use client";

import {
  useEffect,
  useState,
} from "react";

import { useRouter } from "next/navigation";

import {
  login,
} from "@/services/auth.service";

import {
  getSchools,
} from "@/services/schools.service";

import {
  saveToken,
} from "@/lib/auth";

type LoginMode = "staff" | "student";

interface School {
  id: string;
  name: string;
}

const ROLE_DASHBOARDS: Record<string, string> = {
  SUPER_ADMIN: "/dashboard",
  SCHOOL_ADMIN: "/dashboard",
  TEACHER: "/dashboard/teacher",
  STUDENT: "/student",
  PARENT: "/dashboard/parent",
};

export default function LoginPage() {

  const router = useRouter();

  const [mounted, setMounted] = useState(false);

  const [mode, setMode] =
    useState<LoginMode>("staff");

  const [email, setEmail] =
    useState("");

  const [studentId, setStudentId] =
    useState("");

  const [schoolId, setSchoolId] =
    useState("");

  const [schools, setSchools] =
    useState<School[]>([]);

  const [password, setPassword] =
    useState("");

  const [error, setError] =
    useState("");

    useEffect(() => {

  setMounted(true);

}, []);

  useEffect(() => {

    async function loadSchools() {
      try {
        const data = await getSchools();

        setSchools(data);
      } catch (error) {
        console.error(
          "Failed to load schools:",
          error,
        );
      }
    }

    loadSchools();

  }, []);

  async function handleLogin(
    e: React.FormEvent,
  ) {

    e.preventDefault();

    setError("");

    if (mode === "student") {

      if (!schoolId) {
        setError(
          "Please select a school.",
        );
        return;
      }

      if (!studentId.trim()) {
        setError(
          "Please enter your Student ID.",
        );
        return;
      }

    }

    const payload =
      mode === "student"
        ? {
            identifier: studentId,
            password,
            schoolId,
          }
        : {
            identifier: email,
            password,
          };

    try {

      const response =
        await login(payload);

      saveToken(
        response.accessToken,
      );

      router.push(
        ROLE_DASHBOARDS[response.user.role] ??
          "/dashboard",
      );

    } catch (error) {

      setError(
        "Invalid credentials",
      );

    }

  }

    if (!mounted) {

  return null;

}

  return (

    <main className="flex min-h-screen items-center justify-center">

      <form
        onSubmit={handleLogin}
        className="w-full max-w-md space-y-4 rounded-lg border p-6"
      >

        <h1 className="text-2xl font-bold">
          EduPulse Login
        </h1>

        <div className="flex gap-2 rounded-md border p-1">

          <button
            type="button"
            onClick={() => {
              setMode("staff");
              setError("");
            }}
            className={
              mode === "staff"
                ? "w-full rounded bg-black p-2 text-white"
                : "w-full rounded p-2"
            }
          >
            Staff / Admin
          </button>

          <button
            type="button"
            onClick={() => {
              setMode("student");
              setError("");
            }}
            className={
              mode === "student"
                ? "w-full rounded bg-black p-2 text-white"
                : "w-full rounded p-2"
            }
          >
            Student
          </button>

        </div>

        {mode === "staff" ? (

          <div>
            <label className="mb-1 block text-sm font-medium">
              Email
            </label>

            <input
              className="w-full rounded border p-2"
              placeholder="Enter your email"
              value={email}
              onChange={
                (e) =>
                  setEmail(e.target.value)
              }
            />
          </div>

        ) : (

          <>

            <div>
              <label className="mb-1 block text-sm font-medium">
                School
              </label>

              <select
                className="w-full rounded border p-2"
                value={schoolId}
                onChange={
                  (e) =>
                    setSchoolId(e.target.value)
                }
              >
                <option value="">
                  Select your school
                </option>

                {schools.map((school) => (
                  <option
                    key={school.id}
                    value={school.id}
                  >
                    {school.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium">
                Student ID
              </label>

              <input
                className="w-full rounded border p-2"
                placeholder="Enter your Student ID"
                value={studentId}
                onChange={
                  (e) =>
                    setStudentId(e.target.value)
                }
              />
            </div>

          </>

        )}

        <input
          className="w-full rounded border p-2"
          placeholder="Password"
          type="password"
          value={password}
          onChange={
            (e) =>
              setPassword(e.target.value)
          }
        />

        {error && (
          <p className="text-red-500">
            {error}
          </p>
        )}

        <button
          className="w-full rounded bg-black p-2 text-white"
        >
          Login
        </button>

      </form>

    </main>

  );

}
