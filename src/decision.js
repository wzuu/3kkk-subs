export function ask(message, notice = false) {
  if (document.querySelector("dialog.decision")) return Promise.resolve(false);
  const zh = document.documentElement.lang.startsWith("zh");
  const discard = /放弃|Discard (edits|unsaved)/i.test(message);
  const danger =
    discard ||
    /清空|清除|永久|撤销|恢复演示|替换|舍弃|clear|reset|delete|remove|replace|discard/i.test(
      message,
    );
  const d = document.createElement("dialog");
  d.className = "decision";
  d.setAttribute("role", "alertdialog");
  d.setAttribute("aria-labelledby", "decision-title");
  d.setAttribute("aria-describedby", "decision-copy");
  const title = document.createElement("h2"),
    copy = document.createElement("p"),
    actions = document.createElement("div");
  title.id = "decision-title";
  copy.id = "decision-copy";
  title.textContent = discard
    ? zh
      ? "放弃修改？"
      : "Discard changes?"
    : notice
      ? zh
        ? "提示"
        : "Notice"
      : zh
        ? "确认操作"
        : "Confirm action";
  copy.textContent = discard
    ? zh
      ? "尚未保存的内容将丢失。"
      : "Your unsaved changes will be lost."
    : message;
  d.append(title, copy, actions);
  return new Promise((resolve) => {
    let done = false;
    function finish(value) {
      if (done) return;
      done = true;
      window.removeEventListener("popstate", back, true);
      d.close();
      d.remove();
      resolve(value);
    }
    function back(e) {
      if (document.querySelector("dialog.panel[open]")) {
        e.stopImmediatePropagation();
        history.pushState({ ...history.state, sheet: true }, "");
      }
      finish(false);
    }
    function button(label, accept) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.textContent = label;
      btn.className = accept
        ? "accept" + (danger ? " destructive" : "")
        : "cancel";
      btn.onclick = () => finish(accept);
      actions.append(btn);
    }
    if (!notice)
      button(
        discard ? (zh ? "继续编辑" : "Keep editing") : zh ? "取消" : "Cancel",
        false,
      );
    button(
      discard
        ? zh
          ? "放弃修改"
          : "Discard"
        : notice
          ? zh
            ? "知道了"
            : "OK"
          : zh
            ? "确认"
            : "Confirm",
      true,
    );
    d.oncancel = (e) => {
      e.preventDefault();
      finish(false);
    };
    d.onclick = (e) => {
      if (e.target === d) {
        const r = d.getBoundingClientRect();
        if (
          e.clientX < r.left ||
          e.clientX > r.right ||
          e.clientY < r.top ||
          e.clientY > r.bottom
        )
          finish(false);
      }
    };
    window.addEventListener("popstate", back, true);
    document.body.append(d);
    d.showModal();
  });
}
export const inform = (message) => ask(message, true);
