import { Link, useParams } from "react-router";
import { MEDIUMS } from "@/lib/archive";
import { ArchiveBrowser } from "../components/ArchiveBrowser";

export function MediumSlug() {
  const { slug = "" } = useParams();
  const medium = MEDIUMS.find((item) => item.slug === slug);

  if (!medium) {
    return (
      <main>
        <p className="label page-label">NO RESULTS</p>
        <Link to="/medium" className="label">
          MEDIUM
        </Link>
      </main>
    );
  }

  return <ArchiveBrowser label={medium.domain} domain={medium.domain} />;
}
