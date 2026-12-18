import { PageTabs, pickTab, type PageTab } from "@/components/ui/page-tabs";
import { MockRankingView } from "@/components/student/mock-ranking-view";
import { QuizLeaderboardView } from "@/components/shared/quiz-leaderboard";

const TABS: PageTab[] = [
  { key: "mocks", label: "BECE mocks" },
  { key: "quizzes", label: "Quizzes" },
];

/** Where the student stands in their class: by mock aggregate, and by quiz scores. */
export default async function StudentLeaderboardPage({
  searchParams,
}: {
  searchParams: Promise<{ [key: string]: string | string[] | undefined }>;
}) {
  const tab = pickTab(TABS, (await searchParams).tab);

  return (
    <div className="mx-auto max-w-5xl">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Leaderboard</h1>
          <p className="mt-1 text-muted-foreground">
            {tab === "mocks"
              ? "Your class position from BECE mock results, and your projected aggregate."
              : "Your class ranked by average score on leaderboard quizzes."}
          </p>
        </div>
        <PageTabs basePath="/student/leaderboard" tabs={TABS} active={tab} />
      </div>

      <div className="mt-6">{tab === "mocks" ? <MockRankingView /> : <QuizLeaderboardView />}</div>
    </div>
  );
}
