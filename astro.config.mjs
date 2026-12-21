import starlight from '@astrojs/starlight'
import { defineConfig } from 'astro/config'

export default defineConfig({
  site: 'https://learn.biodatum.io',
  integrations: [
    starlight({
      title: 'Biodatum Learn',
      favicon: '/favicon.svg',
      customCss: ['./src/styles/brand.css'],
      social: [{ icon: 'github', label: 'Source', href: 'https://github.com/biodatum/learn' }],
      sidebar: [
        { label: 'Start', link: '/' },
        { label: 'fastp', items: [{ label: 'About the tool', link: '/tools/fastp/' }, { label: 'Tutorial', link: '/tools/fastp/tutorial/' }] },
        { label: 'BWA-MEM', items: [{ label: 'About the tool', link: '/tools/bwa-mem/' }, { label: 'Tutorial', link: '/tools/bwa-mem/tutorial/' }] },
        { label: 'HaplotypeCaller', items: [{ label: 'About the tool', link: '/tools/haplotypecaller/' }, { label: 'Tutorial', link: '/tools/haplotypecaller/tutorial/' }] },
        { label: 'yak', items: [{ label: 'About the tool', link: '/tools/yak/' }, { label: 'Tutorial', link: '/tools/yak/tutorial/' }] },
        { label: 'Inspector', items: [{ label: 'About the tool', link: '/tools/inspector/' }, { label: 'Tutorial', link: '/tools/inspector/tutorial/' }] },
        { label: 'CRAQ', items: [{ label: 'About the tool', link: '/tools/craq/' }, { label: 'Tutorial', link: '/tools/craq/tutorial/' }] },
        { label: 'MarkDuplicates', items: [{ label: 'About the tool', link: '/tools/markduplicates/' }, { label: 'Tutorial', link: '/tools/markduplicates/tutorial/' }] },
        { label: 'mosdepth', items: [{ label: 'About the tool', link: '/tools/mosdepth/' }, { label: 'Tutorial', link: '/tools/mosdepth/tutorial/' }] },
        { label: 'MultiQC', items: [{ label: 'About the tool', link: '/tools/multiqc/' }, { label: 'Tutorial', link: '/tools/multiqc/tutorial/' }] },
        {
          label: 'Biodatum',
          items: [
            { label: 'biodatum.io', link: 'https://biodatum.io/' },
            { label: 'Pipeline Builder', link: 'https://builder.biodatum.io/' },
            { label: 'Impressum', link: 'https://biodatum.io/#/impressum' },
            { label: 'Datenschutz', link: 'https://biodatum.io/#/datenschutz' },
          ],
        },
      ],
    }),
  ],
})
