/** pnpm content:validate – checks every YAML file under content/ against the zod schemas. */
import { validateContentTree } from './lib/content-files';
import { contentDir } from './lib/paths';

const { files, issues } = validateContentTree(contentDir);
if (issues.length > 0) {
  for (const issue of issues) console.error(`✗ ${issue.file}: ${issue.message}`);
  console.error(`\n${issues.length} problem(s) in content/.`);
  process.exit(1);
}
console.log(`✓ ${files.length} content file(s) valid.`);
