import { defineField, defineType } from 'sanity'
import { JOB_SUMMARY_MAX, SHORT_NAME_MAX, toSlug, validateEnd, validateMonth } from '../validate'
import { detailsField, pictureField } from './details'

export const job = defineType({
  name: 'job',
  title: 'Job',
  type: 'document',
  fields: [
    defineField({ name: 'company', type: 'string', validation: (rule) => rule.required() }),
    defineField({
      name: 'shortName',
      title: 'Short name',
      type: 'string',
      description: `${SHORT_NAME_MAX} characters at most. Words over 10 letters may be cut on phones.`,
      validation: (rule) => rule.required().max(SHORT_NAME_MAX),
    }),
    defineField({
      name: 'slug',
      type: 'slug',
      description:
        'Part of the job page address. Change it only if you must: old shared links stop working.',
      options: { source: 'company', slugify: toSlug },
      validation: (rule) => rule.required(),
    }),
    defineField({ name: 'role', type: 'string', validation: (rule) => rule.required() }),
    defineField({
      name: 'start',
      title: 'Start month',
      type: 'string',
      description: 'Write it like 2026-01.',
      validation: (rule) => rule.required().custom(validateMonth),
    }),
    defineField({
      name: 'end',
      title: 'End month',
      type: 'string',
      description:
        'Write it like 2026-01. Leave empty if you still work here: the site shows "now".',
      validation: (rule) =>
        rule.custom((end, context) => {
          const bad = validateMonth(end)
          if (bad !== true) return bad
          return validateEnd(end, (context.document as { start?: unknown } | undefined)?.start)
        }),
    }),
    defineField({
      name: 'summary',
      type: 'text',
      rows: 3,
      description: `${JOB_SUMMARY_MAX} characters at most, so the job card stays short on a phone.`,
      validation: (rule) => rule.required().max(JOB_SUMMARY_MAX),
    }),
    defineField({
      name: 'stack',
      type: 'array',
      of: [{ type: 'string' }],
      description: 'Short names, like Next.js or Postgres.',
      options: { layout: 'tags' },
    }),
    pictureField(
      'picture',
      'Picture',
      'Optional. Drag the hotspot onto what must stay visible when the picture is cropped.',
    ),
    detailsField(),
  ],
  preview: { select: { title: 'company', subtitle: 'role', media: 'picture' } },
  orderings: [
    {
      title: 'Start month, newest first',
      name: 'startDesc',
      by: [{ field: 'start', direction: 'desc' }],
    },
  ],
})
