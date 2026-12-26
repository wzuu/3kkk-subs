// Only known entry points may receive completed sign-ins.
export function destination(app) {
  switch (app) {
    case "asset":
      return "https://asset.3kkk.cn/";
    case "account-asset":
      return "https://id.3kkk.cn/account?app=asset";
    case "copy":
      return "https://copy.3kkk.cn/";
    case "account-copy":
      return "https://id.3kkk.cn/account?app=copy";
    case "subs":
      return "https://subs.3kkk.cn/";
    case "account-subs":
      return "https://id.3kkk.cn/account?app=subs";
    case "account":
      return "https://id.3kkk.cn/account";
    case "security":
      return "https://id.3kkk.cn/account#security";
    default:
      return "https://3kkk.cn/";
  }
}
