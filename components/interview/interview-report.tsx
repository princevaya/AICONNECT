import Link from "next/link";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import type { InterviewSession } from "@/lib/interview-types";

export default function InterviewReport({ session }: { session: InterviewSession }) {
  return (
    <div className="w-full max-w-[1680px] mx-auto px-4 sm:px-6 lg:px-10 xl:px-12 py-4 sm:py-6 pb-10 space-y-4 sm:space-y-6 text-foreground">
      <div className="rounded-2xl sm:rounded-3xl border border-border bg-gradient-to-br from-card via-card to-muted/50 p-4 sm:p-8 text-card-foreground shadow-lg">
        <div className="flex flex-col gap-4 sm:gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="space-y-2 sm:space-y-3">
            <p className="text-xs sm:text-sm uppercase tracking-[0.25em] sm:tracking-[0.35em] text-cyan-700 dark:text-cyan-300">AIConnect Report</p>
            <h1 className="text-2xl sm:text-3xl font-semibold">{session.candidateName}</h1>
            <p className="max-w-2xl text-sm text-muted-foreground">
              Resume-based AI interview completed for the {session.jobRole} role. Every question, spoken answer,
              score, and feedback summary is captured below.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 sm:gap-3">
            <Button asChild className="w-full sm:w-auto bg-cyan-500 text-slate-950 hover:bg-cyan-400 dark:bg-cyan-400 dark:hover:bg-cyan-300">
              <a href={`/api/interview/report/${session.id}/pdf`}>Download PDF</a>
            </Button>
            <Button asChild variant="outline" className="w-full sm:w-auto">
              <Link href="/dashboard/interview">Start New Interview</Link>
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
        {[
          { label: "Overall Score", value: `${session.overallScore ?? 0}/10` },
          { label: "Questions", value: `${session.questions.length}` },
          { label: "Resume Source", value: session.resumeStorageProvider || "Stored" },
          { label: "Status", value: session.status.replace(/_/g, " ") },
        ].map((item) => (
          <Card key={item.label} className="border-border bg-card text-card-foreground">
            <CardHeader className="pb-0">
              <CardDescription className="text-muted-foreground">{item.label}</CardDescription>
            </CardHeader>
            <CardContent>
              <p className="text-xl sm:text-2xl font-semibold capitalize truncate">{item.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="space-y-4">
        {session.questions.map((question, index) => (
          <Card key={`${session.id}-${index}`} className="border-border bg-card text-card-foreground">
            <CardHeader>
              <CardTitle className="text-base sm:text-lg">Question {index + 1}</CardTitle>
              <CardDescription className="text-muted-foreground">{question}</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="rounded-2xl border border-border bg-muted/40 p-4">
                <p className="text-xs uppercase tracking-[0.25em] text-cyan-700 dark:text-cyan-300">Candidate Answer</p>
                <p className="mt-2 sm:mt-3 text-sm leading-6 sm:leading-7 text-foreground">
                  {session.answers[index] || "No answer recorded for this question."}
                </p>
              </div>
              <div className="grid gap-3 sm:gap-4 md:grid-cols-[140px_1fr]">
                <div className="rounded-2xl border border-emerald-500/25 bg-emerald-500/10 p-4">
                  <p className="text-xs uppercase tracking-[0.25em] text-emerald-700 dark:text-emerald-200">Score</p>
                  <p className="mt-1 sm:mt-2 text-2xl sm:text-3xl font-semibold">{session.evaluations[index]?.score ?? 0}/10</p>
                </div>
                <div className="rounded-2xl border border-cyan-500/25 bg-cyan-500/10 p-4">
                  <p className="text-xs uppercase tracking-[0.25em] text-cyan-700 dark:text-cyan-200">Feedback</p>
                  <p className="mt-2 sm:mt-3 text-sm leading-6 sm:leading-7 text-foreground">
                    {session.evaluations[index]?.feedback || "No feedback available."}
                  </p>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>
    </div>
  );
}
