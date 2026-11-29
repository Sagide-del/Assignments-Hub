const ts = require("typescript");
// Jest 29 executes this dependency graph through its CommonJS VM. Production
// uses native Node 22 ESM support; no sanitizer implementation is replaced.
module.exports = {
  process(source, filename) {
    const result = ts.transpileModule(source, {
      fileName: filename,
      compilerOptions: {
        allowJs: true,
        checkJs: false,
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2021,
        esModuleInterop: true,
        sourceMap: true,
        inlineSources: true,
      },
    });
    return { code: result.outputText, map: result.sourceMapText };
  },
};
