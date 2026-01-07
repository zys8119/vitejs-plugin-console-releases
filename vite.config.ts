import { defineConfig } from "vite";
export default defineConfig({
  build: {
    lib: {
      entry: "src/index.ts",
      name: "vitejs-plugin-console-releases",
      fileName: "index",
    },
  },
});
