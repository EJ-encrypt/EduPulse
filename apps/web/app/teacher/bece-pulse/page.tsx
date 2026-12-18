"use client";
import { errorMessage } from "@/lib/errors";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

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

      } catch (err) {

        if (!cancelled) {
          setError(
            errorMessage(err, "Failed to load your classes."),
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
        <div className="ep-stagger mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {classes.map((schoolClass) => (
            <Link
              key={schoolClass.id}
              href={`/teacher/bece-pulse/classes/${schoolClass.id}`}
              className="ep-card group flex items-center justify-between gap-4 p-6"
            >
              <div>
                <p className="text-lg font-semibold">{schoolClass.level}</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  {schoolClass.subjects.map((s) => s.name).join(", ")}
                </p>
                <p className="mt-3 text-sm font-medium text-brand-strong">
                  Enter scores or view mock results
                </p>
              </div>
              <ArrowRight className="h-5 w-5 shrink-0 text-muted-foreground transition-all group-hover:translate-x-1 group-hover:text-primary" />
            </Link>
          ))}
        </div>
      )}

    </div>
  );
}
