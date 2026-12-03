/** CI's image tags: main-<run>-<sha> (.github/workflows/ci.yml). */
const BUILD = /^main-(\d+)-([0-9a-f]{7})$/;

/**
 * The newest build among a registry's tags: the highest CI run number, with the commit it was
 * built from. Other tags are ignored. Null when there is none.
 * @param {string[]} tags
 * @returns {{ tag: string, run: number, sha: string } | null}
 */
export function newestBuild(tags) {
  let newest = null;
  for (const tag of tags) {
    const m = BUILD.exec(tag);
    if (m && (!newest || Number(m[1]) > newest.run)) {
      newest = { tag, run: Number(m[1]), sha: m[2] };
    }
  }
  return newest;
}
