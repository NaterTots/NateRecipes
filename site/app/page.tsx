import { env } from "cloudflare:workers";

import { publicPage } from "./mcp/service";
export const dynamic = "force-dynamic";
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ recipe?: string; page?: string }>;
}) {
  const { recipe: id, page } = await searchParams;
  const offset = Math.max(0, Number.parseInt(page || "0") || 0);
  const recipes = await publicPage(env.DB!, id, offset);
  const r = recipes.find((v) => v.id === id);
  return (
    <main>
      <header>
        <a href="/">Nate’s Recipes</a>
        <b>Private preview</b>
      </header>
      <small>TEST COLLECTION · SYNTHETIC DATA</small>
      {!id ? (
        <>
          <h1>Recipe box</h1>
          {!recipes.length && (
            <p>
              Start in ChatGPT with Nate’s Recipes. Create a synthetic recipe,
              then refresh this page to see it here.
            </p>
          )}
          {offset > 0 && <a href={"?page=" + (offset - 1)}>Previous page</a>}
          {recipes.length > 20 && (
            <a href={"?page=" + (offset + 1)}>Next page</a>
          )}
          <div className="grid">
            {recipes.slice(0, 20).map((v) => (
              <a className="card" key={v.id} href={"?recipe=" + v.id}>
                <div className="copy">
                  <small>
                    REV {v.revision} · {v.notes.length}{" "}
                    {v.notes.length === 1 ? "NOTE" : "NOTES"}
                  </small>
                  <h2>{v.title}</h2>
                  {[v.times?.total, v.yield].filter(Boolean).join(" · ")}
                </div>
              </a>
            ))}
          </div>
        </>
      ) : !r ? (
        <h1>Recipe not found</h1>
      ) : (
        <article>
          <h1>{r.title}</h1>
          <p>
            Revision {r.revision} · {r.id}
          </p>
          <p>
            {[
              r.yield,
              ...Object.entries(r.times ?? {}).map(([k, v]) => k + " " + v),
              ...r.tags,
            ]
              .filter(Boolean)
              .join(" · ")}
          </p>
          <div className="detail">
            <section>
              <h2>Ingredients</h2>
              {r.ingredientGroups.map((g) => (
                <div key={g.id}>
                  {g.heading !== "Ingredients" && <h3>{g.heading}</h3>}
                  <ul>
                    {g.ingredients.map((i) => (
                      <li key={i.id}>{i.line}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </section>
            <section>
              <h2>Instructions</h2>
              {r.instructionGroups.map((g) => (
                <div key={g.id}>
                  <h3>{g.heading}</h3>
                  <ol>
                    {g.steps.map((s) => (
                      <li key={s.id}>
                        {"lead" in s && <strong>{s.lead} </strong>}
                        {s.text}
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </section>
          </div>
          <h2>Cooking notes</h2>
          {r.notes.length ? (
            r.notes.map((n) => (
              <p key={n.id}>
                <time>{new Date(n.date).toUTCString()}</time>
                <br />
                {n.text}
              </p>
            ))
          ) : (
            <p>No notes yet.</p>
          )}
          <footer>
            {r.attribution}{" "}
            {r.sourceUrl && (
              <a href={r.sourceUrl} rel="noreferrer">
                {r.sourceUrl}
              </a>
            )}
          </footer>
        </article>
      )}
    </main>
  );
}
