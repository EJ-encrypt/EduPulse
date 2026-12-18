import { redirect } from "next/navigation";

// Students now live inside their class: Classes → open a class.
export default function StudentsPage() {
  redirect("/dashboard/classes");
}
