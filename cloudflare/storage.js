import { writeAssets } from "./assets.js";
// Report payload bytes, including historical copies. No document content leaves D1.
export async function usage(one, uid) {
  const parts = await Promise.all(
    ["desktop_sync", "desktop_configs", "copy_libraries"].map((table) =>
      one(
        "SELECT version, CASE WHEN payload='null' THEN 0 ELSE length(CAST(payload AS BLOB)) END AS bytes FROM " +
          table +
          " WHERE uid=?",
        uid,
      ),
    ),
  );
  const [desktop, backup, copy] = parts.map(
    (row) => row || { version: 0, bytes: 0 },
  );
  const subs = await one(
    `SELECT revision AS version, changed,
    CASE WHEN payload='[]' THEN 0 ELSE length(CAST(payload AS BLOB)) END AS bytes,
    (SELECT coalesce(sum(length(CAST(payload AS BLOB))),0) FROM revisions WHERE uid=users.id) AS history
    FROM users WHERE id=?`,
    uid,
  );
  const asset = (await one(
    "SELECT version,bytes FROM asset_books WHERE uid=?",
    uid,
  )) || { version: 0, bytes: 0 };
  return { desktop, backup, subs, copy, asset };
}

// Keep monotonic versions after erasure so a stale tab cannot restore cleared data.
export async function clearStore({ key, version }, uid, time, q, db, check) {
  check(Number.isSafeInteger(version) && version >= 0);
  if (key === "asset") return writeAssets(db, q, check, uid, version, null);
  if (key === "subs") {
    // Replace content before the revision trigger can snapshot it. Every
    // statement is scoped to this user and the version shown at confirmation.
    const marker = crypto.randomUUID();
    const results = await db.batch([
      q(
        "UPDATE users SET payload=? WHERE id=? AND revision=?",
        marker,
        uid,
        version,
      ),
      q(
        "DELETE FROM revisions WHERE uid=? AND EXISTS(SELECT 1 FROM users WHERE id=? AND revision=?)",
        uid,
        uid,
        version,
      ),
      q(
        "UPDATE users SET payload='[]',revision=revision+1,changed=? WHERE id=? AND revision=? AND payload=?",
        time,
        uid,
        version,
        marker,
      ),
      q(
        "DELETE FROM revisions WHERE uid=? AND version=? AND payload=?",
        uid,
        version,
        marker,
      ),
    ]);
    check((results[0].meta ?? results[0]).changes === 1, "conflict", 409);
    return;
  }
  const tables = {
    desktop: "desktop_sync",
    backup: "desktop_configs",
    copy: "copy_libraries",
  };
  check(typeof key === "string" && Object.hasOwn(tables, key));
  const result = await q(
    "UPDATE " +
      tables[key] +
      " SET version=version+1,payload='null' WHERE uid=? AND version=?",
    uid,
    version,
  ).run();
  check((result.meta ?? result).changes === 1, "conflict", 409);
}
