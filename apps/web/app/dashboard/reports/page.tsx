import { PageTabs, pickTab, type PageTab } from "@/components/ui/page-tabs";
import { ReportsOverviewView } from "@/components/admin/reports-overview-view";
import { SchoolPerformanceView } from "@/components/admin/school-performance-view";

const TABS: PageTab[] = [
  { key: "overview", label: "Overview" },
  { key: "topics", label: "Topic performance" },
];

/** Reports: the school's results in one place. */
export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const tab = pickTab(TABS, (await searchParams).tab);

  return (
    <div className="p-4 sm:p-6 lg:p-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Reports</h1>
          <p className="mt-1 text-muted-foreground">Quizzes, practice, BECE mocks and topic strengths across the school.</p>
        </div>
        <PageTabs basePath="/dashboard/reports" tabs={TABS} active={tab} />
      </div>

      <div className="mt-6">
        {tab === "overview" && <ReportsOverviewView />}
        {tab === "topics" && <SchoolPerformanceView />}
      </div>
    </div>
  );
}
