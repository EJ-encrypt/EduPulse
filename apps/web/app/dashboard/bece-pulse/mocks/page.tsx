"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";

import {
  getMocks,
  createMock,
  type MockListItem,
} from "@/services/bece-pulse.service";
import { useApp } from "@/components/providers/app-providers";

const MAX_NAME_LENGTH = 100;

function formatDate(date: string | null) {
  if (!date) {
    return "—";
  }

  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function BecePulseMocksPage() {
  const { notify } = useApp();
  const router = useRouter();

  const [mocks, setMocks] = useState<MockListItem[]>([]);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [mockNumber, setMockNumber] = useState("");
  const [name, setName] = useState("");
  const [date, setDate] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState("");

  async function loadMocks() {
    setLoading(true);
    setLoadError("");

    try {
      const data = await getMocks();
      setMocks(data);
    } catch (err: any) {
      setLoadError(
        err.response?.data?.message || "Failed to load Mocks.",
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadMocks();
  }, []);

  async function handleCreateMock(e: React.FormEvent) {
    e.preventDefault();

    const parsedNumber = Number(mockNumber);
    const trimmedName = name.trim();

    if (!Number.isInteger(parsedNumber) || parsedNumber < 1) {
      setCreateError(
        "Please enter a valid Mock number (a positive whole number).",
      );
      return;
    }

    if (!trimmedName) {
      setCreateError("Please enter a Mock name.");
      return;
    }

    if (trimmedName.length > MAX_NAME_LENGTH) {
      setCreateError(
        `Mock name must be ${MAX_NAME_LENGTH} characters or fewer.`,
      );
      return;
    }

    setCreating(true);
    setCreateError("");

    try {
      const created = await createMock({
        mockNumber: parsedNumber,
        name: trimmedName,
        date: date || undefined,
      });

      notify(`${trimmedName} created.`);
      router.push(`/dashboard/bece-pulse/mocks/${created.id}`);
    } catch (err: any) {
      setCreateError(
        err.response?.data?.message ||
          "Failed to create Mock. Please try again.",
      );
      setCreating(false);
    }
  }

  return (
    <main className="p-4 sm:p-6 lg:p-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold">
            BECE Pulse
          </h1>

          <p className="mt-1 text-muted-foreground">
            Manage school Mock examinations and their participating classes.
          </p>
        </div>

        <button
          onClick={() => {
            setShowCreateForm(true);
            setCreateError("");
          }}
          className="rounded-md ep-btn px-4 py-2"
        >
          + Create Mock
        </button>
      </div>

      {showCreateForm && (
        <div className="mt-6 ep-card p-6">
          <h2 className="text-xl font-semibold">
            Create Mock
          </h2>

          <form
            onSubmit={handleCreateMock}
            className="mt-4 space-y-4"
          >
            <div className="flex flex-wrap gap-4">
              <div>
                <label className="mb-1 block text-sm font-medium">
                  Mock Number
                </label>

                <input
                  type="number"
                  min="1"
                  step="1"
                  value={mockNumber}
                  onChange={(e) => setMockNumber(e.target.value)}
                  placeholder="e.g. 1"
                  className="w-32 rounded-md border p-2"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Name
                </label>

                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={MAX_NAME_LENGTH}
                  placeholder="e.g. First Terminal Mock"
                  className="w-72 rounded-md border p-2"
                />
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium">
                  Date (optional)
                </label>

                <input
                  type="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="rounded-md border p-2"
                />
              </div>
            </div>

            {createError && (
              <p className="text-sm text-destructive">
                {createError}
              </p>
            )}

            <div className="flex gap-3">
              <button
                type="submit"
                disabled={creating}
                className="rounded-md ep-btn px-4 py-2 disabled:opacity-50"
              >
                {creating ? "Creating..." : "Create Mock"}
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowCreateForm(false);
                  setMockNumber("");
                  setName("");
                  setDate("");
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

      <div className="mt-8 overflow-hidden ep-card">
        {loading ? (
          <div className="p-6 text-muted-foreground">
            Loading Mocks...
          </div>
        ) : loadError ? (
          <div className="p-6 text-sm text-destructive">
            {loadError}
          </div>
        ) : mocks.length === 0 ? (
          <div className="p-6 text-center text-muted-foreground">
            <p>
              No BECE Mocks have been created yet.
            </p>

            <p className="mt-1">
              Create your first Mock to begin entering Mock results.
            </p>

            <button
              onClick={() => {
                setShowCreateForm(true);
                setCreateError("");
              }}
              className="mt-4 rounded-md ep-btn px-4 py-2"
            >
              Create Mock
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="border-b bg-muted/50">
                <tr>
                  <th className="px-6 py-3 text-left text-sm font-medium">
                    Mock Number
                  </th>

                  <th className="px-6 py-3 text-left text-sm font-medium">
                    Name
                  </th>

                  <th className="px-6 py-3 text-left text-sm font-medium">
                    Date
                  </th>

                  <th className="px-6 py-3 text-left text-sm font-medium">
                    Participating Classes
                  </th>

                  <th className="px-6 py-3 text-left text-sm font-medium">
                    Status
                  </th>

                  <th className="px-6 py-3 text-left text-sm font-medium">
                    Actions
                  </th>
                </tr>
              </thead>

              <tbody>
                {mocks.map((mock) => (
                  <tr
                    key={mock.id}
                    className="ep-row border-b last:border-b-0"
                  >
                    <td className="px-6 py-4 text-sm">
                      {mock.mockNumber}
                    </td>

                    <td className="px-6 py-4 text-sm">
                      {mock.name}
                    </td>

                    <td className="px-6 py-4 text-sm text-muted-foreground">
                      {formatDate(mock.date)}
                    </td>

                    <td className="px-6 py-4 text-sm">
                      {mock.participatingClassCount}
                    </td>

                    <td className="px-6 py-4 text-sm">
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                          mock.isActive
                            ? "bg-brand-soft text-brand-strong"
                            : "bg-muted text-muted-foreground"
                        }`}
                      >
                        {mock.isActive ? "Active" : "Inactive"}
                      </span>
                    </td>

                    <td className="px-6 py-4 text-sm">
                      <Link
                        href={`/dashboard/bece-pulse/mocks/${mock.id}`}
                        className="rounded-md border px-3 py-1 text-sm hover:bg-muted"
                      >
                        View
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </main>
  );
}
