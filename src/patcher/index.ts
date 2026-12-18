import { getStableBuild } from "./api";
import { processBuild } from "./patcher";

const stableBuild = await getStableBuild();

if (stableBuild.isErr()) {
  console.error(stableBuild.error);
  process.exit(1);
}

const files = stableBuild.value.filter((file) => /\.exe$/i.test(file.path));
const file = files.find((item) => /x64|amd64/i.test(item.path)) ??
  files.find((item) => !/arm64|ia32|x86(?!_64)/i.test(item.path));
if (!file) throw new Error("No Windows x64 build found in latest.yml");
if (!(await processBuild(file))) process.exit(1);
