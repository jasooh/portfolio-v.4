import { orderRankField } from '@sanity/orderable-document-list'
import { defineArrayMember, defineField, defineType } from 'sanity'
import { LINKS_MAX, PROJECT_SUMMARY_MAX, SHORT_NAME_MAX, toSlug, validateUrl } from '../validate'
import { detailsField, pictureField } from './details'

export const project = defineType({
  name: 'project',
  title: 'Project',
  type: 'document',
  fields: [
    orderRankField({ type: 'project' }),
    defineField({ name: 'name', type: 'string', validation: (rule) => rule.required() }),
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
        'Part of the project page address. Change it only if you must: old shared links stop working.',
      options: { source: 'name', slugify: toSlug },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'year',
      type: 'number',
      validation: (rule) => rule.required().integer().min(1990).max(2100),
    }),
    defineField({
      name: 'summary',
      type: 'text',
      rows: 3,
      description: `${PROJECT_SUMMARY_MAX} characters at most, so the project card stays short on a phone.`,
      validation: (rule) => rule.required().max(PROJECT_SUMMARY_MAX),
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
    defineField({
      name: 'links',
      type: 'array',
      description: `Up to ${LINKS_MAX}, so the buttons fit on one row on a phone.`,
      validation: (rule) => rule.max(LINKS_MAX),
      of: [
        defineArrayMember({
          type: 'object',
          fields: [
            defineField({ name: 'label', type: 'string', validation: (rule) => rule.required() }),
            defineField({
              name: 'url',
              title: 'Address',
              type: 'url',
              validation: (rule) => rule.required().custom(validateUrl),
            }),
          ],
          preview: { select: { title: 'label', subtitle: 'url' } },
        }),
      ],
    }),
    detailsField(),
  ],
  preview: { select: { title: 'name', subtitle: 'year', media: 'picture' } },
})
