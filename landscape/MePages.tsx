import React from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { aggregate, display, paidHistory } from "../src/engine";
import { preview, saveFile } from "../src/backup";
import { api, explain, when } from "../src/cloud";
import { ask } from "../src/decision";
import { GlassButton } from "./glass";
import {
  cacheDirty,
  clearSession,
  currentUser,
  guestBills,
  resolveConflict,
  syncCloud,
  writeSession,
} from "./store";

export function PaymentsPane({ bills, config, t, persist }: any) {
  const history = paidHistory(bills);
  return (
    <section className="appPage">
      <div className="pageTitle">
        <h1>{t("Payment history", "付款历史")}</h1>
      </div>
      <div className="tool">
        {!history.length && (
          <small>{t("No payments yet.", "暂无付款。")}</small>
        )}
        {history.map((p: any) => (
          <div className="record" key={p.billId + p.due}>
            <div className="row">
              {p.name}
              <b>{display(p.price, p.currency)}</b>
            </div>
            <small>
              {t("Due ", "到期 ")}
              {p.due} ·{" "}
              {p.legacy
                ? t("Migrated", "旧版迁入")
                : t("Paid ", "已付 ") + p.paidAt}
            </small>
            {p.fx && (
              <small>
                ≈ {display(aggregate([p], config), config.base)} ·{" "}
                {t("Recorded rate", "付款时汇率")}
              </small>
            )}
            <button
              type="button"
              className="minor"
              onClick={async () => {
                if (
                  await ask(
                    t("Remove this payment record?", "撤销这笔付款记录？"),
                  )
                )
                  persist(
                    bills.map((b: any) =>
                      b.id === p.billId
                        ? {
                            ...b,
                            payments: b.payments.filter(
                              (x: any) => x.due !== p.due,
                            ),
                          }
                        : b,
                    ),
                    bills,
                    t("Payment removed", "已撤销付款"),
                  );
              }}
            >
              {t("Undo payment", "撤销支付")}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}

export function DataPane({ bills, config, t, persist, configure }: any) {
  const [draft, setDraft] = React.useState<any>();
  const [error, setError] = React.useState("");
  async function read(file?: File) {
    if (!file) return;
    setDraft(undefined);
    setError("");
    try {
      if (file.size > 10000000) throw Error();
      const csv = /\.csv$/i.test(file.name);
      const data = preview(await file.text(), csv, bills);
      setDraft({ ...data, csv });
    } catch {
      setError(
        t(
          "Invalid file. Use the exported JSON or CSV format.",
          "文件格式或内容无效，请使用本应用导出的 JSON 或 CSV 格式。",
        ),
      );
    }
  }
  return (
    <section className="appPage">
      <div className="pageTitle">
        <h1>{t("Data & backups", "数据与备份")}</h1>
      </div>
      <div className="tool">
        <small>
          {t(
            "JSON includes payments and rates. CSV contains bill fields only. Keep exports private.",
            "JSON 包含账单、付款记录和汇率。CSV 仅含账单字段。请妥善保管文件。",
          )}
        </small>
        <div className="row">
          {[false, true].map((csv) => (
            <button
              type="button"
              className="minor"
              key={String(csv)}
              onClick={() => saveFile(bills, config, csv)}
            >
              {t("Export ", "导出 ")}
              {csv ? "CSV" : "JSON"}
            </button>
          ))}
        </div>
        <label>
          {t("Preview import", "预览导入")}
          <input
            type="file"
            name="backup"
            accept=".json,.csv"
            onChange={(e) => read(e.target.files?.[0])}
          />
        </label>
        {error && <small role="alert">{error}</small>}
        {draft && (
          <div className="draft">
            <b>
              {draft.rows.length} {t("records", "条记录")} ·{" "}
              {draft.rows.length - draft.unique.length}{" "}
              {t("duplicates", "条重复")}
            </b>
            {draft.rows.slice(0, 4).map((b: any) => (
              <small key={b.id}>
                {b.name} · {display(b.price, b.currency)}
              </small>
            ))}
            <button
              type="button"
              className="minor"
              disabled={!draft.unique.length}
              onClick={() =>
                persist(
                  [...bills, ...draft.unique],
                  bills,
                  t("Imported", "已导入"),
                )
              }
            >
              {t("Merge new bills", "仅合并新账单")} ({draft.unique.length})
            </button>
            {!draft.csv && (
              <button
                type="button"
                className="minor danger"
                onClick={async () => {
                  if (
                    await ask(
                      t(
                        "Replace all bills, history and rates?",
                        "替换所有账单、付款历史和汇率？",
                      ),
                    )
                  ) {
                    persist(draft.rows, bills, t("Restored", "已恢复"));
                    if (draft.config)
                      configure({ ...draft.config, auto: config.auto });
                  }
                }}
              >
                {t("Restore JSON backup", "替换为 JSON 备份")}
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

function Recovery({ t, value }: any) {
  return (
    <div className="stacked warning">
      <b>{t("Save this recovery code now", "请立即保存恢复码")}</b>
      <code>{value}</code>
      <small>
        {t(
          "Shown once. Required to reset a forgotten password.",
          "仅显示一次。用户名账号忘记密码时需要此码，遗失后无法找回。",
        )}
      </small>
    </div>
  );
}

export function AccountPane({
  t,
  bills,
  persist,
  onBills,
  section,
  setSection,
}: any) {
  const user = currentUser();
  const uid = user?.id;
  const [mode, setMode] = React.useState("login");
  const [handle, setHandle] = React.useState(user?.handle || "");
  const [pass, setPass] = React.useState("");
  const [recovery, setRecovery] = React.useState("");
  const [code, setCode] = React.useState("");
  const [info, setInfo] = React.useState<any>();
  const [alias, setAlias] = React.useState(user?.alias || "");
  const [msg, setMsg] = React.useState("");
  const [loading, setLoading] = React.useState(false);
  const [created, setCreated] = React.useState<any>();
  const [caps, setCaps] = React.useState<any>({});
  const [status, setStatus] = React.useState(uid ? "checking" : "guest");
  const [conflict, setConflict] = React.useState<any>();
  const guest = guestBills();
  const call = (path: string, body: any = {}) => api(path, { ...body, uid });
  const merge = (rows: any[]) => [
    ...rows,
    ...preview(JSON.stringify(guest), false, rows).unique,
  ];

  async function run(fn: () => Promise<any>) {
    if (loading) return;
    setMsg("");
    setLoading(true);
    try {
      await fn();
    } catch (e: any) {
      setMsg(explain(t, e.message));
    } finally {
      setLoading(false);
    }
  }

  async function refresh() {
    const result = await syncCloud();
    if (result.status === "conflict") {
      setConflict(result);
      setStatus("conflict");
      return;
    }
    setConflict(undefined);
    setStatus(result.status);
    if (result.status === "synced" && Array.isArray(result.bills))
      onBills(result.bills);
  }

  async function finish(migrate: boolean) {
    const id = created.user.id;
    let current = await api("pull", { uid: id });
    if (migrate) {
      const next = merge(current.bills || []);
      const saved = await api("save", {
        uid: id,
        bills: next,
        revision: current.revision,
      });
      current = { ...saved, bills: next };
    }
    writeSession(created.user, {
      revision: current.revision,
      bills: current.bills,
      dirty: false,
    });
    location.replace("/landscape/#/me");
  }

  React.useEffect(() => {
    api("session")
      .then((res) => {
        setCaps(res.caps || {});
      })
      .catch(() => {});
  }, []);
  React.useEffect(() => {
    if (!uid) return;
    void refresh();
    call("account")
      .then((data) => {
        setInfo(data);
        setAlias(data.user.alias);
      })
      .catch((e: any) => setMsg(explain(t, e.message)));
  }, [uid]);

  const google = user?.handle?.startsWith("google:");
  const title =
    section === "devices"
      ? t("Devices", "登录设备")
      : section === "versions"
        ? t("Version history", "历史版本")
        : section === "security"
          ? t("Account security", "账号安全")
          : t("Account & sync", "账户与同步");

  return (
    <section className="appPage">
      <div className="pageTitle">
        {section !== "account" && (
          <GlassButton
            className="roundGlass"
            aria-label={t("Back", "返回")}
            onClick={() => setSection("account")}
          >
            <ChevronLeft />
          </GlassButton>
        )}
        <h1>{title}</h1>
      </div>
      <div className="tool account">
        <b>{user?.alias || t("Guest · local only", "游客 · 本地私密使用")}</b>
        {(!uid || created) && !created && guest.length > 0 && (
          <small>
            {t(
              "After signing in, choose whether to copy local bills to your account.",
              "登录后可选择是否将本机账单复制到账户。",
            )}{" "}
            ({guest.length})
          </small>
        )}
        {created ? (
          <div className="stacked">
            <b>
              {t("Signed in", "已登录")} · {created.user.alias}
            </b>
            {created.recovery && <Recovery t={t} value={created.recovery} />}
            {guest.length > 0 && (
              <>
                <small>
                  {t(
                    "Local bills stay here unless merged.",
                    "本机游客账单保留在此设备，仅在合并时上传。",
                  )}
                </small>
                <button
                  type="button"
                  className="solid"
                  disabled={loading}
                  onClick={() => run(() => finish(true))}
                >
                  {t("Merge local bills", "合并本机账单")} ({guest.length})
                </button>
              </>
            )}
            <button
              type="button"
              className="minor"
              disabled={loading}
              onClick={() => run(() => finish(false))}
            >
              {guest.length
                ? t("Continue without merging", "继续，不合并")
                : t("Continue", "继续")}
            </button>
          </div>
        ) : !uid ? (
          <form
            className="auth"
            onSubmit={(e) => {
              e.preventDefault();
              run(async () => {
                const r = await api(mode, {
                  handle,
                  password: pass,
                  recovery,
                  code,
                });
                setPass("");
                setRecovery("");
                setCreated(r);
              });
            }}
          >
            <div className="plain">
              {["login", "register", "recover"].map((x, i) => (
                <button
                  key={x}
                  type="button"
                  aria-pressed={mode === x}
                  onClick={() => {
                    setMode(x);
                    setMsg("");
                    setPass("");
                    setRecovery("");
                  }}
                >
                  {
                    [
                      t("Sign in", "登录"),
                      t("Register", "注册"),
                      t("Recover", "找回密码"),
                    ][i]
                  }
                </button>
              ))}
            </div>
            <label>
              {caps.mail
                ? t("Email or username", "邮箱或用户名")
                : t("Username", "用户名")}
              <input
                required
                name="username"
                autoComplete="username"
                maxLength={128}
                minLength={3}
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
              />
            </label>
            <label>
              {mode === "recover"
                ? t("New password", "新密码")
                : t("Password", "密码")}
              <input
                type="password"
                name="password"
                minLength={12}
                maxLength={128}
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                required
                value={pass}
                onChange={(e) => setPass(e.target.value)}
              />
            </label>
            {mode === "recover" && (
              <label>
                {t("Recovery code", "恢复码")}
                <input
                  required={!handle.includes("@")}
                  name="recovery"
                  value={recovery}
                  onChange={(e) => setRecovery(e.target.value.trim())}
                />
              </label>
            )}
            {mode !== "login" && caps.mail && handle.includes("@") && !recovery && (
              <div className="pair">
                <input
                  aria-label={t("Email code", "邮箱验证码")}
                  name="code"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
                <button
                  className="minor"
                  type="button"
                  onClick={() =>
                    run(async () => {
                      await api("email-code", { handle });
                      setMsg(t("Code sent", "已发送验证码"));
                    })
                  }
                >
                  {t("Send code", "发送验证码")}
                </button>
              </div>
            )}
            {mode === "register" && (
              <label className="tick">
                <input type="checkbox" required name="agree" />
                {t(
                  "I agree to the user agreement and privacy policy.",
                  "同意用户协议和隐私政策。",
                )}
              </label>
            )}
            <button className="solid" disabled={loading}>
              {loading
                ? "…"
                : mode === "login"
                  ? t("Sign in", "登录")
                  : mode === "register"
                    ? t("Create account", "创建账号")
                    : t("Reset password", "重置密码")}
            </button>
            <small>
              {t(
                "Cloud bills sync across devices. Sign out on shared devices.",
                "云端账单可多设备同步。使用公用设备后请退出。",
              )}
            </small>
          </form>
        ) : (
          <>
            {section === "account" && (
              <>
                <div className="row">
                  <small>{google ? "Google" : user.handle}</small>
                  <button
                    type="button"
                    className="minor"
                    onClick={() => run(refresh)}
                  >
                    {t("Sync now", "立即同步")}
                  </button>
                </div>
                <small role="status">
                  {status === "synced"
                    ? t("Synced", "已同步")
                    : status === "pending"
                      ? t("Sync pending", "等待同步")
                      : status === "offline"
                        ? t("Offline · saved here", "离线 · 已保存至本机")
                        : status === "conflict"
                          ? t("Review conflict", "请处理同步冲突")
                          : status === "checking"
                            ? t("Connecting…", "连接中…")
                            : ""}
                </small>
                {conflict && (
                  <div className="stacked warning">
                    <b>
                      {t("Both devices made changes", "两台设备都修改了数据")}
                    </b>
                    <button
                      type="button"
                      className="minor"
                      onClick={() => {
                        onBills(resolveConflict(true, conflict));
                        setConflict(undefined);
                        void refresh();
                      }}
                    >
                      {t("Keep this device", "保留本机")} ({bills.length})
                    </button>
                    <button
                      type="button"
                      className="minor"
                      onClick={() => {
                        onBills(resolveConflict(false, conflict));
                        setConflict(undefined);
                      }}
                    >
                      {t("Use cloud version", "使用云端")} (
                      {conflict.bills.length})
                    </button>
                  </div>
                )}
                {guest.length > 0 && (
                  <button
                    type="button"
                    className="minor"
                    onClick={() =>
                      run(async () => {
                        const rows = merge(bills);
                        if (rows.length === bills.length)
                          setMsg(t("No new bills", "没有新账单"));
                        else if (
                          await ask(
                            t("Upload local bills?", "将游客账单合并到云端？"),
                          )
                        )
                          persist(rows, bills, t("Merged", "已合并"));
                      })
                    }
                  >
                    {t("Merge guest bills", "合并游客账单")}
                  </button>
                )}
                <label>
                  {t("Display name", "昵称")}
                  <div className="row">
                    <input
                      name="alias"
                      value={alias}
                      maxLength={48}
                      onChange={(e) => setAlias(e.target.value)}
                    />
                    <button
                      type="button"
                      className="minor"
                      onClick={() =>
                        run(async () => {
                          await call("rename", { alias });
                          writeSession({ ...user, alias }, {
                            ...JSON.parse(
                              localStorage.getItem("3kkk.cloud." + uid) || "{}",
                            ),
                          });
                        })
                      }
                    >
                      {t("Save", "保存")}
                    </button>
                  </div>
                </label>
                <div className="accountLinks">
                  {[
                    ["devices", t("Devices", "登录设备")],
                    ["versions", t("Version history", "历史版本")],
                    ["security", t("Account security", "账号安全")],
                  ].map(([key, label]) => (
                    <button
                      type="button"
                      key={key}
                      className="row"
                      onClick={() => setSection(key)}
                    >
                      {label}
                      <ChevronRight size={16} />
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  className="minor"
                  onClick={() =>
                    run(async () => {
                      if (
                        cacheDirty() &&
                        !(await ask(
                          t(
                            "Discard unsynced changes and sign out?",
                            "本机还有未同步更改，确认舍弃并退出？",
                          ),
                        ))
                      )
                        return;
                      await call("logout");
                      clearSession();
                      location.replace("/landscape/#/me");
                    })
                  }
                >
                  {t("Sign out", "退出登录")}
                </button>
              </>
            )}
            {section === "devices" &&
              info?.devices?.map((d: any) => (
                <div className="row record" key={d.id}>
                  <span>
                    {[
                      /iPhone|iPad|Android|Windows|Macintosh|Linux/.exec(
                        d.device,
                      )?.[0],
                      /Edg|Firefox|Chrome|Safari/.exec(d.device)?.[0],
                    ]
                      .filter(Boolean)
                      .join(" · ") || "Browser"}
                    <small>{when(d.created)}</small>
                  </span>
                  {d.id === user.sid ? (
                    <small>{t("This device", "当前设备")}</small>
                  ) : (
                    <button
                      type="button"
                      className="minor"
                      onClick={() =>
                        run(async () => {
                          await call("revoke", { id: d.id });
                          setInfo(await call("account"));
                        })
                      }
                    >
                      {t("Revoke", "下线")}
                    </button>
                  )}
                </div>
              ))}
            {section === "versions" && (
              <>
                {info && !info.backups.length && (
                  <small>
                    {t("No previous versions yet.", "还没有可恢复的历史版本。")}
                  </small>
                )}
                {info?.backups?.map((v: any) => (
                  <div className="row record" key={v.version}>
                    <small>
                      #{v.version} · {when(v.saved)}
                    </small>
                    <button
                      type="button"
                      className="minor"
                      onClick={() =>
                        run(async () => {
                          const r = await call("snapshot", {
                            version: v.version,
                          });
                          if (
                            await ask(
                              t(
                                "Replace bills with saved version?",
                                "将当前账单替换为历史版本？",
                              ),
                            )
                          )
                            persist(r.bills, bills, t("Restored", "已恢复"));
                        })
                      }
                    >
                      {t("Restore", "恢复")}
                    </button>
                  </div>
                ))}
              </>
            )}
            {section === "security" && (
              <form className="auth" onSubmit={(e) => e.preventDefault()}>
                <input
                  type="password"
                  name="current-password"
                  autoComplete="current-password"
                  placeholder={
                    google ? "DELETE" : t("Current password", "当前密码")
                  }
                  value={pass}
                  onChange={(e) => setPass(e.target.value)}
                />
                {!google && (
                  <>
                    <input
                      type="password"
                      name="new-password"
                      autoComplete="new-password"
                      placeholder={t("New password · 12+", "新密码 · 至少12位")}
                      value={code}
                      onChange={(e) => setCode(e.target.value)}
                    />
                    <button
                      type="button"
                      className="minor"
                      onClick={() =>
                        run(async () => {
                          const r = await call("password", {
                            password: pass,
                            newPassword: code,
                          });
                          setRecovery(r.recovery);
                          setPass("");
                          setCode("");
                          setInfo(await call("account"));
                        })
                      }
                    >
                      {t(
                        "Change password and recovery code",
                        "更新密码与恢复码",
                      )}
                    </button>
                  </>
                )}
                {recovery && <Recovery t={t} value={recovery} />}
                <button
                  type="button"
                  className="minor danger"
                  onClick={() =>
                    run(async () => {
                      if (
                        await ask(
                          t(
                            "Permanently delete cloud bills, history and account?",
                            "永久删除云端账单、历史和账号？",
                          ),
                        )
                      ) {
                        await call("delete", { password: pass });
                        clearSession();
                        location.replace("/landscape/#/me");
                      }
                    })
                  }
                >
                  {t("Delete account", "注销账号")}
                </button>
              </form>
            )}
          </>
        )}
        {msg && <small role="alert">{msg}</small>}
      </div>
    </section>
  );
}
