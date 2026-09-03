"use client";

import { useEffect, useState } from "react";

import {
  getSubjects,
  createSubject,
} from "@/services/subjects.service";

interface Subject {
  id: string;
  name: string;
}

export default function SubjectsPage() {
  const [subjects, setSubjects] =
    useState<Subject[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [loadError, setLoadError] =
    useState("");

  const [showForm, setShowForm] =
    useState(false);

  const [name, setName] =
    useState("");

  const [creating, setCreating] =
    useState(false);

  const [createError, setCreateError] =
    useState("");

  const [successMessage, setSuccessMessage] =
    useState("");

  async function loadSubjects() {
    try {
      const data = await getSubjects();

      setSubjects(data);
    } catch (err: any) {
      setLoadError(
        err.response?.data?.message ||
          "Failed to load subjects.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadSubjects();
  }, []);

  async function handleCreateSubject(
    e: React.FormEvent,
  ) {
    e.preventDefault();

    if (!name.trim()) {
      setCreateError(
        "Please enter a subject name.",
      );
      return;
    }

    setCreating(true);
    setCreateError("");
    setSuccessMessage("");

    try {
      await createSubject({
        name: name.trim(),
      });

      setName("");
      setShowForm(false);
      setSuccessMessage(
        "Subject created successfully.",
      );

      await loadSubjects();
    } catch (err: any) {
      setCreateError(
        err.response?.data?.message ||
          "Failed to create subject. Please try again.",
      );
    } finally {
      setCreating(false);
    }
  }

  return (
    <main className="p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            Subjects
          </h1>

          <p className="mt-1 text-gray-500">
            Manage subjects offered by your school.
          </p>
        </div>

        <button
          onClick={() => {
            setShowForm(true);
            setCreateError("");
            setSuccessMessage("");
          }}
          className="rounded-md bg-black px-4 py-2 text-white"
        >
          Add Subject
        </button>
      </div>

      {showForm && (
        <div className="mt-6 rounded-lg border bg-white p-6">
          <h2 className="text-xl font-semibold">
            Add Subject
          </h2>

          <form
            onSubmit={handleCreateSubject}
            className="mt-4 space-y-4"
          >
            <div>
              <label className="mb-1 block text-sm font-medium">
                Subject Name
              </label>

              <input
                type="text"
                value={name}
                onChange={(e) =>
                  setName(e.target.value)
                }
                placeholder="e.g. Mathematics"
                className="w-full rounded-md border p-2"
              />
            </div>

            {createError && (
              <p className="text-sm text-red-500">
                {createError}
              </p>
            )}

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={creating}
                className="rounded-md bg-black px-4 py-2 text-white disabled:opacity-50"
              >
                {creating
                  ? "Creating..."
                  : "Create Subject"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowForm(false);
                  setName("");
                  setCreateError("");
                }}
                className="rounded-md border px-4 py-2"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      {successMessage && (
        <p className="mt-6 text-sm text-green-600">
          {successMessage}
        </p>
      )}

      <div className="mt-8 overflow-hidden rounded-lg border bg-white">
        {loading ? (
          <div className="p-6 text-gray-500">
            Loading subjects...
          </div>
        ) : loadError ? (
          <div className="p-6 text-red-500">
            {loadError}
          </div>
        ) : subjects.length === 0 ? (
          <div className="p-6 text-gray-500">
            No subjects have been added yet.
          </div>
        ) : (
          <table className="w-full">
            <thead className="border-b bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left">
                  Subject
                </th>
              </tr>
            </thead>

            <tbody>
              {subjects.map((subject) => (
                <tr
                  key={subject.id}
                  className="border-b last:border-b-0"
                >
                  <td className="px-6 py-4">
                    {subject.name}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </main>
  );
}
