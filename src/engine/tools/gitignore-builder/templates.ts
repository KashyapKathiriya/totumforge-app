export interface Template {
  title: string;
  also: string[];
  rules: string;
}

/** Short, common rules for each kind of project, one rule on each line. */
export const TEMPLATES: Record<string, Template> = {
  node: {
    title: "Node",
    also: ["nodejs", "node.js", "javascript", "typescript", "npm", "pnpm", "yarn"],
    rules:
      "node_modules/\nnpm-debug.log*\nyarn-debug.log*\nyarn-error.log*\npnpm-debug.log*\ncoverage/\n*.tsbuildinfo\n.npm\n.eslintcache\n.yarn-integrity\n*.tgz",
  },
  python: {
    title: "Python",
    also: ["py"],
    rules:
      "__pycache__/\n*.py[cod]\n*$py.class\n*.so\n.venv/\nvenv/\nbuild/\ndist/\n*.egg-info/\n*.egg\n.pytest_cache/\n.mypy_cache/\n.ruff_cache/\n.tox/\n.coverage\nhtmlcov/\n.ipynb_checkpoints/",
  },
  java: { title: "Java", also: [], rules: "*.class\n*.jar\n*.war\n*.ear\n*.nar\nhs_err_pid*\nreplay_pid*" },
  maven: {
    title: "Maven",
    also: ["mvn"],
    rules: "target/\npom.xml.tag\npom.xml.releaseBackup\npom.xml.versionsBackup\nrelease.properties\n.mvn/timing.properties",
  },
  gradle: {
    title: "Gradle",
    also: [],
    rules: ".gradle/\nbuild/\n!gradle/wrapper/gradle-wrapper.jar\n!**/src/main/**/build/\n!**/src/test/**/build/",
  },
  kotlin: { title: "Kotlin", also: [], rules: "*.class\n*.jar\n.kotlin/" },
  android: {
    title: "Android",
    also: [],
    rules: "*.apk\n*.aab\n*.ap_\n*.dex\nlocal.properties\n.gradle/\nbuild/\ncaptures/\n.externalNativeBuild/\n.cxx/\n*.jks\n*.keystore",
  },
  swift: { title: "Swift", also: [], rules: ".build/\nPackages/\n*.xcuserstate\nxcuserdata/\nDerivedData/\n*.ipa\n*.dSYM.zip\n*.dSYM" },
  xcode: { title: "Xcode", also: ["ios"], rules: "xcuserdata/\nDerivedData/\n*.xcuserstate\n*.xcscmblueprint\n*.xccheckout" },
  flutter: {
    title: "Flutter and Dart",
    also: ["dart"],
    rules: ".dart_tool/\n.flutter-plugins\n.flutter-plugins-dependencies\n.pub-cache/\n.pub/\nbuild/",
  },
  go: { title: "Go", also: ["golang"], rules: "*.exe\n*.exe~\n*.dll\n*.so\n*.dylib\n*.test\n*.out\ngo.work\ngo.work.sum" },
  rust: { title: "Rust", also: ["cargo"], rules: "target/\n**/*.rs.bk\n*.pdb" },
  c: { title: "C", also: [], rules: "*.o\n*.ko\n*.obj\n*.elf\n*.lib\n*.a\n*.so\n*.so.*\n*.dylib\n*.dll\n*.exe\n*.out\n*.gch\n*.pch\n*.d" },
  "c++": { title: "C++", also: ["cpp"], rules: "*.o\n*.obj\n*.slo\n*.lo\n*.gch\n*.pch\n*.so\n*.dylib\n*.dll\n*.a\n*.lib\n*.exe\n*.out" },
  cmake: {
    title: "CMake",
    also: [],
    rules: "CMakeCache.txt\nCMakeFiles/\ncmake_install.cmake\ninstall_manifest.txt\ncompile_commands.json\nCTestTestfile.cmake\n_deps/",
  },
  dotnet: {
    title: ".NET",
    also: ["csharp", "c#", ".net", "visualstudio", "visual studio"],
    rules: "[Bb]in/\n[Oo]bj/\n.vs/\n*.user\n*.suo\n[Tt]est[Rr]esults/\n*.nupkg",
  },
  ruby: { title: "Ruby", also: [], rules: "*.gem\n.bundle/\nvendor/bundle/\ncoverage/\ntmp/\n.byebug_history" },
  rails: {
    title: "Rails",
    also: ["ruby on rails"],
    rules: "/log/*\n/tmp/*\n!/log/.keep\n!/tmp/.keep\n/storage/*\n!/storage/.keep\n/public/assets\n/config/master.key\n*.sqlite3",
  },
  php: { title: "PHP and Composer", also: ["composer"], rules: "/vendor/\n.phpunit.result.cache\n.phpunit.cache/\n.php-cs-fixer.cache" },
  laravel: {
    title: "Laravel",
    also: [],
    rules:
      "/vendor/\n/node_modules/\n/public/build\n/public/hot\n/public/storage\n/storage/*.key\n.env\n.env.backup\nHomestead.json\nHomestead.yaml\nauth.json",
  },
  nextjs: { title: "Next.js", also: ["next", "next.js"], rules: ".next/\nout/\nbuild/\nnext-env.d.ts\n.vercel/\n.env*.local" },
  react: { title: "React", also: ["vite"], rules: "build/\ndist/\ndist-ssr/\n*.local" },
  vue: { title: "Vue", also: ["vuejs", "vue.js"], rules: "dist/\ndist-ssr/\n*.local\n.vite/" },
  nuxt: { title: "Nuxt", also: ["nuxtjs"], rules: ".nuxt/\n.output/\n.nitro/\n.cache/\ndist/" },
  svelte: { title: "SvelteKit", also: ["sveltekit"], rules: ".svelte-kit/\nbuild/\n.vercel/\n.netlify/" },
  angular: { title: "Angular", also: [], rules: "/dist/\n/tmp/\n/out-tsc/\n/.angular/cache" },
  unity: {
    title: "Unity",
    also: [],
    rules:
      "/[Ll]ibrary/\n/[Tt]emp/\n/[Oo]bj/\n/[Bb]uild/\n/[Bb]uilds/\n/[Ll]ogs/\n/[Uu]ser[Ss]ettings/\n*.csproj\n*.sln\n*.apk\n*.aab\n*.unitypackage",
  },
  terraform: {
    title: "Terraform",
    also: ["tf"],
    rules:
      ".terraform/\n*.tfstate\n*.tfstate.*\ncrash.log\ncrash.*.log\n*.tfvars\n*.tfvars.json\noverride.tf\noverride.tf.json\n*_override.tf\n*_override.tf.json\n.terraformrc\nterraform.rc",
  },
  env: { title: "Secrets and settings", also: ["dotenv", ".env"], rules: ".env\n.env.*\n!.env.example\n*.pem" },
  logs: { title: "Logs", also: ["log"], rules: "logs/\n*.log" },
  macos: { title: "macOS", also: ["mac", "osx"], rules: ".DS_Store\n.AppleDouble\n.LSOverride\n._*\n.Spotlight-V100\n.Trashes" },
  windows: {
    title: "Windows",
    also: ["win"],
    rules: "Thumbs.db\nThumbs.db:encryptable\nehthumbs.db\nDesktop.ini\n$RECYCLE.BIN/\n*.lnk\n*.stackdump",
  },
  linux: { title: "Linux", also: [], rules: "*~\n.fuse_hidden*\n.directory\n.Trash-*\n.nfs*" },
  vscode: {
    title: "Visual Studio Code",
    also: ["vs code", "code"],
    rules: ".vscode/*\n!.vscode/settings.json\n!.vscode/tasks.json\n!.vscode/launch.json\n!.vscode/extensions.json\n*.vsix",
  },
  jetbrains: { title: "JetBrains", also: ["intellij", "idea", "pycharm", "webstorm"], rules: ".idea/\n*.iml\n*.iws\nout/" },
  vim: { title: "Vim", also: [], rules: "[._]*.s[a-v][a-z]\n[._]*.sw[a-p]\nSession.vim\n*~\ntags" },
  emacs: { title: "Emacs", also: [], rules: "*~\n\\#*\\#\n.\\#*\n*.elc\nauto-save-list/" },
};
