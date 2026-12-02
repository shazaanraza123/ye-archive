import { Link } from "react-router";
import type { PersonIndex } from "@/lib/archive";
import { useJson } from "../useArchive";

export function People() {
  const data = useJson<{ people: PersonIndex[] }>("/index/people.json");
  const people = data?.people ?? [];

  return (
    <main>
      <p className="label page-label">PEOPLE · {data ? people.length.toLocaleString("en-US") : ""}</p>
      <div className="name-list">
        {people.map((person) => (
          <Link key={person.slug} to={`/archive?person=${encodeURIComponent(person.display_name)}`} className="label">
            <span>{person.display_name}</span>
            <span>{person.record_count.toLocaleString("en-US")}</span>
          </Link>
        ))}
      </div>
    </main>
  );
}
