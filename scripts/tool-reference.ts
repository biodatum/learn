// Usage: npm run reference
// Rewrites the generated part of every tool page from the pinned builder (catalogue and tool scripts) and tool-facts.json.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const root = join(import.meta.dirname, '..')
// BUILDER_DIR: use a local copy of the builder (for work that is not published yet) instead of the pinned one.
const builder = process.env.BUILDER_DIR ?? join(root, '.cache', 'builder')
const { commandsOf, commandText } = await import(join(builder, 'src/generator/commands.ts'))
const { CONVERTED } = await import(join(builder, 'src/generator/spec/convert.ts'))
const { loadCatalogue } = await import(join(builder, 'src/load.ts'))
const { loadTools } = await import(join(builder, 'src/load-tools.ts'))
const { url, commit } = JSON.parse(readFileSync(join(root, 'builder.json'), 'utf8'))
const facts = JSON.parse(readFileSync(join(root, 'scripts', 'tool-facts.json'), 'utf8'))

const PAGES = ['fastp:nf-core/fastp', 'bwa-mem:nf-core/bwa/mem', 'haplotypecaller:nf-core/gatk4/haplotypecaller', 'yak:biodatum/yak/qv', 'inspector:biodatum/inspector', 'craq:biodatum/craq', 'markduplicates:nf-core/picard/markduplicates', 'mosdepth:nf-core/mosdepth', 'multiqc:nf-core/multiqc'].map((entry) => {
  const [name, module] = entry.split(':')
  return { name, module, pipeline: `pipelines/${name}.json`, page: `src/content/docs/tools/${name}/index.md` }
})

for (const { name, module, pipeline, page } of PAGES) {
  const spec = loadCatalogue()[module]
  const tool = CONVERTED[module].tool
  const step = commandsOf(JSON.parse(readFileSync(join(root, pipeline), 'utf8')), loadTools()).find((c: any) => c.step.tool.spec.id === tool)
  const options: { label: string; flag: string; default: unknown; help: string }[] = spec.options ?? []

  const generated = `| | |
|---|---|
| Version | ${spec.version} |
| Tool licence | ${facts[name].licence} |
| Documentation | ${facts[name].documentation} |
| Publication | ${facts[name].publication} |
| Pipeline step | [${tool}](${url.replace(/\.git$/, '')}/tree/${commit}/spec/tools/${tool}) |

### Settings in the builder
| Setting | Flag | Default | Meaning |
|---|---|---|---|
${options.map((o) => `| ${o.label} | \`${o.flag}\` | ${o.default === false ? 'off' : o.default} | ${o.help} |`).join('\n')}

### Script the pipeline runs (default settings)
The same script for Nextflow and Snakemake; the variables above it are set by the pipeline.
\`\`\`bash
${commandText(step)}
\`\`\``

  const path = join(root, page)
  const text = readFileSync(path, 'utf8')
  const [begin, end] = ['<!-- generated: start -->', '<!-- generated: end -->']
  const [a, z] = [text.indexOf(begin), text.indexOf(end)]
  if (a < 0 || z < a) throw new Error(`${page} has no generated block`)
  writeFileSync(path, `${text.slice(0, a + begin.length)}\n${generated}\n${text.slice(z)}`)
  console.log(`wrote ${page}`)
}
