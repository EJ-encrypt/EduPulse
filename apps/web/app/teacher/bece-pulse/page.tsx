"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { getMyClasses } from "@/services/teacher-dashboard.service";
import { PageLoader } from "@/components/ui/page-loader";

interface ClassGroup {
  id: string;
  level: string;
  subjects: { id: string; name: string }[];
}

export default function TeacherBecePulsePage() {
  const [classes, setClasses] = useState<ClassGroup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {

    let cancelled = false;

    async function load() {

      try {

        const data = await getMyClasses();

        if (!cancelled) {
          setClasses(data.classes);
        }

      } catch (err: any) {

        if (!cancelled) {
          setError(
            err.response?.data?.message ||
              "Failed to load your classes.",
          );
        }

      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }

    }

    load();

    return () => {
      cancelled = true;
    };

  }, []);

  if (loading) {
    return (
      <PageLoader label="Loading classes…" />
    );
  }

  if (error) {
    return (
      <p className="text-destructive">
        {error}
      </p>
    );
  }

  return (
    <div>

      <h1 className="text-3xl font-bold">
        BECE Pulse
      </h1>

      <p className="mt-1 text-muted-foreground">
        Enter and manage Mock examination scores for your classes.
      </p>

      {classes.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">
          You have no assigned classes yet. Contact your school administrator.
        </p>
      ) : (
        <div className="mt-6 overflow-hidden ep-card">
          <ul className="divide-y">
            {classes.map((schoolClass) => (
              <li
                key={schoolClass.id}
                className="flex items-center justify-between gap-4 px-6 py-4"
              >
                <div>
                  <p className="text-sm font-medium">
                    {schoolClass.level}
                  </p>

                  <p className="mt-0.5 text-sm text-muted-foreground">
                    {schoolClass.subjects.length} subject
                    {schoolClass.subjects.length === 1 ? "" : "s"} assigned
                  </p>
                </div>

                <Link
                  href={`/teacher/bece-pulse/classes/${schoolClass.id}`}
                  className="rounded-md border px-3 py-1 text-sm hover:bg-muted"
                >
                  Select
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

    </div>
  );
}
