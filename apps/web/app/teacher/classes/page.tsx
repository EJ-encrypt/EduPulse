import { PageTabs, pickTab, type PageTab } from "@/components/ui/page-tabs";
import { ClassOverviewView } from "@/components/teacher/class-overview-view";
import { ClassPerformanceView } from "@/components/teacher/class-performance-view";

const TABS: PageTab[] = [
  { key: "overview", label: "Overview" },
  { key: "results", label: "Quiz results & topics" },
];

/** Classes: everything about the teacher's classes in one place. */
export default async function TeacherClassesPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const tab = pickTab(TABS, (await searchParams).tab);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Classes</h1>
          <p className="mt-1 text-muted-foreground">How your classes are doing, subject by subject.</p>
        </div>
        <PageTabs basePath="/teacher/classes" tabs={TABS} active={tab} />
      </div>

      <div className="mt-6">
        {tab === "overview" && <ClassOverviewView />}
        {tab === "results" && <ClassPerformanceView />}
      </div>
    </div>
  );
}
