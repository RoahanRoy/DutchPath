import { redirect } from "next/navigation";

/** The Spanish track moved onto the shared course engine at /learn/es. */
export default function SpanishPage() {
  redirect("/learn/es");
}
