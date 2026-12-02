import { Link, useParams } from "react-router";
import type { PersonIndex } from "@/lib/archive";
import { useJson } from "../useArchive";
import { ArchiveBrowser } from "../components/ArchiveBrowser";

export function Person() {
  const { slug = "" } = useParams();
  const data = useJson<{ people: PersonIndex[] }>("/index/people.json");
  const person = data?.people.find((row) => row.slug === slug);

  if (data && !person) {
    return (
      <main>
        <p className="label page-label">NO RESULTS</p>
        <Link to="/people" className="label">
          PEOPLE
        </Link>
      </main>
    );
  }

  if (!person) return <p className="label page-label">LOADING</p>;
  return <ArchiveBrowser label={person.display_name.toUpperCase()} personName={person.display_name} />;
}
