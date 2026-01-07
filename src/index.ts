import { execSync } from "child_process";
import { template, merge } from "lodash";
import crypto from "crypto";
import dayjs from "dayjs";

/**
 * AES-256-GCM 加密
 */
export function aesEncrypt(text: string, secret: string) {
  const iv = crypto.randomBytes(12); // GCM 推荐 12 字节
  const key = crypto.createHash("sha256").update(secret).digest(); // 32 bytes

  const cipher = crypto.createCipheriv("aes-256-gcm", key, iv);

  const encrypted = Buffer.concat([
    cipher.update(text, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  // iv + authTag + encrypted 合并（方便存储/传输）
  return Buffer.concat([iv, authTag, encrypted]).toString("hex");
}
export function aesDecrypt(encryptedHex: string, secret: string) {
  const data = Buffer.from(encryptedHex, "hex");

  const iv = data.subarray(0, 12);
  const authTag = data.subarray(12, 28);
  const encrypted = data.subarray(28);

  const key = crypto.createHash("sha256").update(secret).digest();

  const decipher = crypto.createDecipheriv("aes-256-gcm", key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}
function git(cmd: string) {
  return execSync(cmd, { encoding: "utf-8" }).trim();
}
export function getGitInfo() {
  try {
    return {
      branch: git("git rev-parse --abbrev-ref HEAD"),
      commitHash: git("git rev-parse HEAD"),
      commitShortHash: git("git rev-parse --short HEAD"),
      commitMessage: git("git log -1 --pretty=%B"),
      authorName: git("git log -1 --pretty=%an"),
      authorEmail: git("git log -1 --pretty=%ae"),
      commitDate: git("git log -1 --pretty=%cd"),
      repoUrl: git("git config --get remote.origin.url"),
    };
  } catch (e) {
    return null; // 非 git 环境（如 CI 或打包后）
  }
}
export function reverseString(str: string) {
  return str.split("").reverse().join("");
}

export type Config = {
  tag: string | null;
  title: string | null;
  version: string | null;
  reg: RegExp;
  secret: string | null | ((commit: string) => Promise<string> | string);
};
export const defaultConfig: Partial<Config> = {
  tag: null,
  title: null,
  version: null,
  reg: /global\.ts$/,
};
const release = function (config: Partial<Config>) {
  config = merge({}, defaultConfig, config);
  return (async () => {
    const commit = execSync(`git log -n 1 --pretty=format:"%H"`)
      .toString()
      .trim()
      .slice(0, 8);
    const tag = config.tag;
    const secret = await (async () => {
      if (typeof config.secret === "string") {
        return config.secret;
      } else if (typeof config.secret === "function") {
        return await config.secret(commit);
      } else {
        return reverseString(commit);
      }
    })();
    const gitInfo = aesEncrypt(JSON.stringify(getGitInfo()), secret);
    const buildTime = dayjs().format("YYYY-MM-DD HH:mm:ss");
    return {
      async transform(code: any, id: any) {
        if (config.reg.test(id)) {
          return template(code)({
            version: config.version,
            commit,
            name: config.title,
            tag,
            info: gitInfo,
            build: buildTime,
          });
        }
      },
    };
  })();
};
export default release;
