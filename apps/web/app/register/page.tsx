"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import api from "@/lib/axios";
import { saveToken } from "@/lib/auth";
import { errorMessage } from "@/lib/errors";

export default function RegisterPage() {
  const router = useRouter();

  const [schoolName, setSchoolName] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [adminEmail, setAdminEmail] = useState("");
  const [password, setPassword] = useState("");

  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleRegister(
    e: React.FormEvent,
  ) {
    e.preventDefault();

    setError("");
    setLoading(true);

    try {
      const response = await api.post(
        "/schools/register",
        {
          schoolName,
          adminEmail,
          password,
          firstName,
          lastName,
        },
      );

      saveToken(response.data.accessToken);

      router.push("/dashboard");
    } catch (error) {
      setError(
        errorMessage(error, "Registration failed. Please try again."),
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <form
        onSubmit={handleRegister}
        className="w-full max-w-md space-y-4 rounded-lg border p-6"
      >
        <div>
          <h1 className="text-2xl font-bold">
            Register Your School
          </h1>

          <p className="text-sm text-muted-foreground">
            Create your EduPulse school administrator account.
          </p>
        </div>

        <input
          className="w-full rounded border p-2"
          placeholder="School Name"
          value={schoolName}
          onChange={(e) =>
            setSchoolName(e.target.value)
          }
          required
        />

        <input
          className="w-full rounded border p-2"
          placeholder="First Name"
          value={firstName}
          onChange={(e) =>
            setFirstName(e.target.value)
          }
          required
        />

        <input
          className="w-full rounded border p-2"
          placeholder="Last Name"
          value={lastName}
          onChange={(e) =>
            setLastName(e.target.value)
          }
          required
        />

        <input
          className="w-full rounded border p-2"
          placeholder="Admin Email"
          type="email"
          value={adminEmail}
          onChange={(e) =>
            setAdminEmail(e.target.value)
          }
          required
        />

        <input
          className="w-full rounded border p-2"
          placeholder="Password"
          type="password"
          value={password}
          onChange={(e) =>
            setPassword(e.target.value)
          }
          minLength={6}
          required
        />

        {error && (
          <p className="text-sm text-destructive">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="w-full rounded ep-btn p-2 disabled:opacity-50"
        >
          {loading
            ? "Creating account..."
            : "Create School Account"}
        </button>
      </form>
    </main>
  );
}