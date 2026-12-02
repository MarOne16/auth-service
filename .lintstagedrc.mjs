import path from "node:path";

const perPackage = (dir) => (files) => {
  const rel = files.map((f) => `"${path.relative(dir, f)}"`).join(" ");
  return [
    `bash -c 'cd ${dir} && npx eslint --fix ${rel}'`,
    `bash -c 'cd ${dir} && npx prettier --write ${rel}'`,
  ];
};

export default {
  "server/**/*.{ts,tsx}": perPackage("server"),
  "web/**/*.{ts,tsx}": perPackage("web"),
  "*.{json,md,yml,yaml}": ["prettier --write"],
  ".github/**/*.{yml,yaml}": ["prettier --write"],
};
