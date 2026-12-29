// Only loaded by build:windows. Some Windows volumes return EISDIR instead
// of EINVAL when Next's dependency tracer probes an ordinary file for links.
if (process.platform === "win32") {
  const fs = require("node:fs");
  const path = require("node:path");
  const root = path.resolve(__dirname, "..");
  function normalize(error, file) {
    if (error?.code !== "EISDIR" || typeof file !== "string") return;
    const relative = path.relative(root, file);
    if (relative.startsWith("..") || path.isAbsolute(relative)) return;
    try {
      const stat = fs.lstatSync(file);
      if (!stat.isSymbolicLink() && (stat.isFile() || stat.isDirectory())) {
        error.code = "EINVAL";
      }
    } catch { /* Preserve the original error when the path cannot be verified. */ }
  }

  const readlink = fs.readlink;
  fs.readlink = function (file, ...args) {
    const callback = args.pop();
    return readlink(file, ...args, (error, result) => {
      normalize(error, file);
      callback(error, result);
    });
  };
  const readlinkAsync = fs.promises.readlink;
  fs.promises.readlink = async function(file, ...args) {
    try { return await readlinkAsync(file, ...args); }
    catch (error) { normalize(error, file); throw error; }
  };
}
