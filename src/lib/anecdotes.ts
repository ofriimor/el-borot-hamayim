export interface Anecdote {
  title: string;
  text: string;
}
interface File {
  stories: Record<string, [string, string]>;
  by: Record<string, string[]>;
}

let file: Promise<File> | null = null;

/** The stories told on a trail or a segment, in the order they should be told. Loaded once, on the first request. */
export async function anecdotesFor(id: string): Promise<Anecdote[]> {
  file ??= fetch("/data/anecdotes.json").then((r) => {
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return r.json() as Promise<File>;
  });
  const f = await file.catch((e) => {
    file = null; // the next tap tries again
    throw e;
  });
  return (f.by[id] ?? []).flatMap((k) => (f.stories[k] ? [{ title: f.stories[k][0], text: f.stories[k][1] }] : []));
}
