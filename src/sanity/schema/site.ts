import { defineField, defineType } from 'sanity'
import { validateAsset, validateUrl } from '../validate'

export const site = defineType({
  name: 'site',
  title: 'Site',
  type: 'document',
  fields: [
    defineField({ name: 'name', type: 'string', validation: (rule) => rule.required() }),
    defineField({
      name: 'phrases',
      title: 'Role phrases',
      type: 'array',
      of: [{ type: 'string' }],
      description: 'Short lines that take turns under the name.',
    }),
    defineField({ name: 'status', title: 'Status line', type: 'string' }),
    defineField({
      name: 'currently',
      title: 'Currently line',
      type: 'string',
      description: 'Leave empty to use "Currently at" plus your current job.',
    }),
    defineField({ name: 'email', type: 'string' }),
    defineField({
      name: 'github',
      title: 'GitHub',
      type: 'url',
      validation: (rule) => rule.custom(validateUrl),
    }),
    defineField({
      name: 'linkedin',
      title: 'LinkedIn',
      type: 'url',
      validation: (rule) => rule.custom(validateUrl),
    }),
    defineField({ name: 'webring', type: 'url', validation: (rule) => rule.custom(validateUrl) }),
    defineField({
      name: 'resume',
      type: 'file',
      description: 'A PDF up to 10 MB. A new upload replaces /resume.pdf right away.',
      options: { accept: 'application/pdf' },
      validation: (rule) => rule.custom(validateAsset('resume')),
    }),
    defineField({ name: 'searchTitle', title: 'Search title', type: 'string' }),
    defineField({ name: 'searchDescription', title: 'Search description', type: 'text', rows: 3 }),
  ],
  preview: { prepare: () => ({ title: 'Site' }) },
})
