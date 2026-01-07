import { version } from "../package.json";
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
function reverseString(str: string) {
  return str.split("").reverse().join("");
}
/** 推荐如下使用
// 打印版本信息 
console.info(
  `%c<%= name %> v<%= version %>-<%= commit %>-<%= tag %>-<%= build %>`,
  "color: #fff; border-radius: 5px; padding: 10px 25px;background: linear-gradient(315deg, #1fd1f9 0%, #b621fe 74%)"
);
console.debug(
  `%c<%= info %>`,
  "color: #fff; border-radius: 5px; padding: 10px 25px;background: linear-gradient(315deg, #1fd1f9 0%, #b621fe 74%)"
);
 */
/** gitInfo解码测试
(() => {
  const commit = "c84359dc";
  const text = "info";
  console.log(JSON.parse(aesDecrypt(text, reverseString(commit))));
})();
// */
export type Config = {
  tag: string | null;
  title: string | null;
};
export const defaultConfig: Partial<Config> = {
  tag: null,
  title: null,
};
const release = function (config: Partial<Config>) {
  config = merge({}, defaultConfig, config);
  return (async () => {
    const commit = execSync(`git log -n 1 --pretty=format:"%H"`)
      .toString()
      .trim()
      .slice(0, 8);
    const tag = config.tag;
    const gitInfo = aesEncrypt(
      JSON.stringify(getGitInfo()),
      reverseString(commit)
    );
    const buildTime = dayjs().format("YYYY-MM-DD HH:mm:ss");
    return {
      async transform(code: any, id: any) {
        if (/\/src\/global\.ts$/.test(id)) {
          return template(code)({
            version,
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
