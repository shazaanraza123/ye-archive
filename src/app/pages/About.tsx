export function About() {
  return (
    <main className="about">
      <h1 className="label label--ink">ABOUT</h1>
      <p className="body">
        Counts are from the local scrape. Named bodies of work are the project and era fields on the
        records, or a title the source itself uses. Relationships are not invented.
      </p>
      <p className="body">
        Views into one archive. Architecture is omitted — it is not a domain in the records. Names are
        stored as written, split only on clear separators. Ye and Kanye West are kept separate. This is
        not a biography index.
      </p>
      <p className="body">
        Years are the years on the records. Empty years are not invented. Statuses are preserved as the
        source wrote them. Unconfirmed, rumored, and conflicting sources are not presented as fact.
        Unused, concept, alternate, and released samplers are not flattened into a single unreleased bin.
      </p>
      <p className="body">
        Documented links are related_records that resolve inside this archive. Some source identifiers do
        not resolve. Shared project, era, or year is not a documented link.
      </p>
    </main>
  );
}
