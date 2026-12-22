// Arah impor: src/<fitur> boleh memakai src/api dan src/ui; api dan ui tidak boleh memakai fitur.
// Fitur = folder di src selain api dan ui (calendar, leave, planning, inbox, platform, ...).
module.exports = {
  forbidden: [
    {
      name: "api-hanya-api",
      severity: "error",
      comment: "src/api adalah lapisan paling dasar: tidak mengimpor fitur atau ui",
      from: { path: "^src/api/" },
      to: { path: "^src/", pathNot: "^src/api/" },
    },
    {
      name: "ui-hanya-ui",
      severity: "error",
      comment: "src/ui komponen tampilan murni: tidak mengimpor fitur atau api",
      from: { path: "^src/ui/" },
      to: { path: "^src/", pathNot: "^src/ui/" },
    },
    {
      name: "fitur-tidak-mengimpor-akar",
      severity: "error",
      comment: "berkas perakit di akar src mengimpor fitur, bukan sebaliknya",
      from: { path: "^src/[^/]+/" },
      to: { path: "^src/[^/]+$" },
    },
    {
      name: "tanpa-siklus",
      severity: "error",
      from: {},
      to: { circular: true },
    },
    {
      name: "impor-harus-ada",
      severity: "error",
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    tsConfig: { fileName: "tsconfig.json" },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: { exportsFields: ["exports"], conditionNames: ["import", "types", "default"] },
  },
};
