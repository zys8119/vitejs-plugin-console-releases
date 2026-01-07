import { defineConfig } from "vite";
import dts from "vite-plugin-dts";
export default defineConfig({
  build: {
    lib: {
      entry: "src/index.ts",
      name: "vitejs-plugin-console-releases",
      fileName: "index",
      formats: ["es", "cjs"],
    },
    watch: {},
    rollupOptions: {
      external: ["child_process", "crypto"],
    },
    target: "es2015",
  },
  plugins: [
    dts({
      entryRoot: "src",
      outDir: "types",
      insertTypesEntry: true, // 🔥 自动生成 dist/index.d.ts
      copyDtsFiles: true,
    }),
  ],
});
