import { defineArrayMember, defineField, defineType } from 'sanity'
import { STATS_MAX } from '../validate'

export const more = defineType({
  name: 'more',
  title: 'More',
  type: 'document',
  fields: [
    defineField({ name: 'blurb', type: 'text', rows: 4 }),
    defineField({
      name: 'stats',
      title: 'Fun stats',
      type: 'array',
      description: `Up to ${STATS_MAX}, so the grid stays on one screen.`,
      validation: (rule) => rule.max(STATS_MAX),
      of: [
        defineArrayMember({
          type: 'object',
          fields: [
            defineField({ name: 'value', type: 'string', validation: (rule) => rule.required() }),
            defineField({ name: 'label', type: 'string', validation: (rule) => rule.required() }),
          ],
          preview: { select: { title: 'value', subtitle: 'label' } },
        }),
      ],
    }),
    defineField({
      name: 'stack',
      title: 'Stack groups',
      type: 'array',
      of: [
        defineArrayMember({
          type: 'object',
          fields: [
            defineField({
              name: 'group',
              title: 'Group name',
              type: 'string',
              validation: (rule) => rule.required(),
            }),
            defineField({
              name: 'items',
              type: 'array',
              of: [{ type: 'string' }],
              options: { layout: 'tags' },
            }),
          ],
          preview: { select: { title: 'group' } },
        }),
      ],
    }),
    defineField({
      name: 'showCommits',
      title: 'Show commits',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'showSpotify',
      title: 'Show Spotify',
      type: 'boolean',
      initialValue: false,
    }),
  ],
  preview: { prepare: () => ({ title: 'More' }) },
})
