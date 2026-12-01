import { db } from "@/lib/db";
import { PageHead } from "@/components/admin-shell";
import NewCourse from "./new-course";

export const metadata = { title: "Upload ZIP" };

export default async function NewCoursePage() {
  const cats = await db.course.findMany({ distinct: ["category"], select: { category: true } });
  return (
    <>
      <PageHead title="Upload ZIP" sub="Create a course from a ZIP of your learning materials." />
      <NewCourse categories={cats.map((c) => c.category)} />
    </>
  );
}
