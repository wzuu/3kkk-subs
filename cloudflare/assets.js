// D1 limits individual rows to 2 MB. Keep surrogate pairs intact even at chunk boundaries.
export async function readAssets(q, uid, known = -1) {
  const { results } = await q(
    `SELECT b.version,b.bytes,p.body FROM asset_books b
 LEFT JOIN asset_parts p ON p.uid=b.uid AND b.version<>?
 WHERE b.uid=? ORDER BY p.part`,
    known,
    uid,
  ).all();
  const head = results[0];
  if (!head) return { version: 0 };
  return {
    version: head.version,
    ...(head.version === known
      ? {}
      : { payload: head.bytes ? results.map((p) => p.body).join("") : "null" }),
  };
}
export async function writeAssets(db, q, check, uid, version, payload) {
  check(Number.isSafeInteger(version) && version >= 0);
  const clearing = payload === null;
  const bytes = clearing ? 0 : new TextEncoder().encode(payload).length;
  let summary = "{}";
  if (!clearing) {
    check(typeof payload === "string" && bytes > 0);
    check(bytes <= 10 * 1024 * 1024, "tooLarge", 413);
    let book;
    try {
      book = JSON.parse(payload);
    } catch {
      check(false);
    }
    check(
      book?.version === 1 &&
        Array.isArray(book.assets) &&
        Array.isArray(book.categories) &&
        Array.isArray(book.inbox),
    );
    const live = book.assets.filter(
      (item) => item && !item.deleted && !item.end,
    );
    const dates = live
      .map((item) => item.until)
      .filter(
        (date) => typeof date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(date),
      );
    summary = JSON.stringify({ count: live.length, dates });
  }
  const tag = crypto.randomUUID();
  const statements = [
    version === 0
      ? q(
          "INSERT OR IGNORE INTO asset_books(uid,version,bytes,generation,summary) VALUES(?,1,?,?,?)",
          uid,
          bytes,
          tag,
          summary,
        )
      : q(
          "UPDATE asset_books SET version=version+1,bytes=?,generation=?,summary=? WHERE uid=? AND version=?",
          bytes,
          tag,
          summary,
          uid,
          version,
        ),
    q(
      "DELETE FROM asset_parts WHERE uid=? AND EXISTS(SELECT 1 FROM asset_books WHERE uid=? AND generation=?)",
      uid,
      uid,
      tag,
    ),
  ];
  for (let start = 0, i = 0; start < (payload?.length || 0); i++) {
    let end = start + 450000;
    if (/[\uD800-\uDBFF]/.test(payload.charAt(end - 1))) end--;
    statements.push(
      q(
        "INSERT INTO asset_parts(uid,part,body) SELECT uid,?,? FROM asset_books WHERE uid=? AND generation=?",
        i,
        payload.slice(start, end),
        uid,
        tag,
      ),
    );
    start = end;
  }
  const [result] = await db.batch(statements);
  check((result.meta ?? result).changes === 1, "conflict", 409);
  return { version: version + 1 };
}
