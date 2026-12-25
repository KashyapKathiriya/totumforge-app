import { defineTool } from "../../core/contract";

const only = (option: string, ...is: string[]) => ({ option, is });

export default defineTool({
  slug: "password-hash",
  ref: "SEC-07",
  name: "Password hash",
  description: "Make and check bcrypt, scrypt and Argon2 hashes",
  category: "security",
  aliases: ["bcrypt", "argon2", "argon2id", "scrypt", "verify password"],
  layout: "transform",
  network: "none",
  sensitive: true,
  manual: true,
  inputs: [
    { id: "password", kind: "text", label: "Password", placeholder: "Type the password", sample: "correct horse battery staple", field: "text" },
    {
      id: "hash",
      kind: "text",
      label: "Hash to check",
      placeholder: "$argon2id$v=19$m=19456,t=2,p=1$...",
      sample: "$2a$10$bE7ybUzkZ1HlXQzxWUvyGOLseuW3mr/5pj9kLNBBq1lH/sJxe6grC",
      format: "wrap",
      when: only("mode", "verify"),
    },
  ],
  options: [
    {
      id: "mode",
      type: "choice",
      label: "Do",
      default: "create",
      choices: [
        { value: "create", label: "Make a hash" },
        { value: "verify", label: "Check a hash" },
      ],
    },
    {
      id: "algorithm",
      type: "choice",
      label: "Algorithm",
      default: "argon2id",
      choices: [
        { value: "argon2id", label: "Argon2id" },
        { value: "bcrypt", label: "bcrypt" },
        { value: "scrypt", label: "scrypt" },
      ],
      when: only("mode", "create"),
    },
    { id: "cost", type: "range", label: "bcrypt cost", default: 10, min: 4, max: 15, when: only("algorithm", "bcrypt") },
    { id: "ln", type: "range", label: "scrypt N, as 2 to the", default: 17, min: 10, max: 19, when: only("algorithm", "scrypt") },
    { id: "memory", type: "range", label: "Memory", default: 19, min: 8, max: 256, unit: "MiB", when: only("algorithm", "argon2id") },
    { id: "iterations", type: "range", label: "Passes", default: 2, min: 1, max: 10, advanced: true, when: only("algorithm", "argon2id") },
    { id: "parallelism", type: "range", label: "Lanes", default: 1, min: 1, max: 8, advanced: true, when: only("algorithm", "argon2id") },
  ],
});
