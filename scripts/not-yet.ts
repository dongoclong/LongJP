// Placeholder for root scripts whose implementation belongs to a later milestone.
// Usage: tsx scripts/not-yet.ts <script-name> <milestone>
const [name = 'script', milestone = 'a later milestone'] = process.argv.slice(2);
console.error(
  `"${name}" is not implemented yet – it arrives in ${milestone} (see docs/roadmap.md).`,
);
process.exit(1);
