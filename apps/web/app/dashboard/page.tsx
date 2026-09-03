"use client";

import { useEffect, useState } from "react";
import api from "@/lib/axios";

export default function DashboardPage() {

    const [dashboard, setDashboard] =
        useState<any>(null);

    const [loading, setLoading] =
        useState(true);

    const [error, setError] =
        useState("");


    useEffect(() => {
  async function loadDashboard() {
    try {
      const response =
        await api.get("/schools/dashboard");

      setDashboard(response.data);
    } catch (err: any) {
      setError(
        err.response?.data?.message ||
          "Failed to load dashboard.",
      );
    } finally {
      setLoading(false);
    }
  }

  loadDashboard();
}, []);    

if (loading) {
  return (
    <div className="p-8">
      <p className="text-gray-500">
        Loading dashboard...
      </p>
    </div>
  );
}

if (error) {
  return (
    <div className="p-8">
      <p className="text-red-500">
        {error}
      </p>
    </div>
  );
}

if (!dashboard) {
  return null;
}

  return (
    <div className="p-8">

      {/* Header */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold">
  Welcome back!
</h1>

<p className="mt-1 text-gray-500">
  Here's an overview of{" "}
  <span className="font-medium text-gray-700">
    {dashboard.school.name}
  </span>
  .
</p>
      </div>


      {/* Statistics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">

        <div className="rounded-lg border bg-white p-6">
          <p className="text-sm text-gray-500">
            Students
          </p>

          <p className="mt-2 text-3xl font-bold">
            {dashboard.summary.students}
          </p>
        </div>


        <div className="rounded-lg border bg-white p-6">
          <p className="text-sm text-gray-500">
            Teachers
          </p>

          <p className="mt-2 text-3xl font-bold">
            {dashboard.summary.teachers}
          </p>
        </div>


        <div className="rounded-lg border bg-white p-6">
          <p className="text-sm text-gray-500">
            Classes
          </p>

          <p className="mt-2 text-3xl font-bold">
            {dashboard.summary.classes}
          </p>
        </div>


        <div className="rounded-lg border bg-white p-6">
          <p className="text-sm text-gray-500">
            Subjects
          </p>

          <p className="mt-2 text-3xl font-bold">
            {dashboard.summary.subjects}
          </p>
        </div>

      </div>


      {/* Quick Actions */}
      <div className="mt-8">

        <h2 className="text-xl font-semibold">
          Quick Actions
        </h2>

        <p className="mt-1 text-sm text-gray-500">
          Common tasks for managing your school.
        </p>


        <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-4">

          <button className="rounded-lg border bg-white p-5 text-left hover:bg-gray-50">
            <p className="font-semibold">
              Add Student
            </p>

            <p className="mt-1 text-sm text-gray-500">
              Register a new student.
            </p>
          </button>


          <button className="rounded-lg border bg-white p-5 text-left hover:bg-gray-50">
            <p className="font-semibold">
              Add Teacher
            </p>

            <p className="mt-1 text-sm text-gray-500">
              Create a teacher account.
            </p>
          </button>


          <button className="rounded-lg border bg-white p-5 text-left hover:bg-gray-50">
            <p className="font-semibold">
              Add Class
            </p>

            <p className="mt-1 text-sm text-gray-500">
              Create a new class.
            </p>
          </button>


          <button className="rounded-lg border bg-white p-5 text-left hover:bg-gray-50">
            <p className="font-semibold">
              Add Subject
            </p>

            <p className="mt-1 text-sm text-gray-500">
              Create a new subject.
            </p>
          </button>

        </div>

      </div>

    </div>
  );
}