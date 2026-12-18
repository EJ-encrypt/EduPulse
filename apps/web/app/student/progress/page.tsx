import { PageTabs, pickTab, type PageTab } from "@/components/ui/page-tabs";
import { SubjectsView } from "@/components/student/subjects-view";
import { TopicsView } from "@/components/student/topics-view";
import { WeakAreasView } from "@/components/student/weak-areas-view";

const TABS: PageTab[] = [
  { key: "subjects", label: "Subjects" },
  { key: "topics", label: "Topics" },
  { key: "weak-areas", label: "Weak areas" },
];

/** My progress: subjects, topic by topic, and weak areas in one place. */
export default async function StudentProgressPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const tab = pickTab(TABS, (await searchParams).tab);

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">My progress</h1>
          <p className="mt-1 text-muted-foreground">How you are doing in each subject and topic, and what to work on next.</p>
        </div>
        <PageTabs basePath="/student/progress" tabs={TABS} active={tab} />
      </div>

      <div className="mt-6">
        {tab === "subjects" && <SubjectsView />}
        {tab === "topics" && <TopicsView />}
        {tab === "weak-areas" && <WeakAreasView />}
      </div>
    </div>
  );
}
