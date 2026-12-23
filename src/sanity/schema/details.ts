import { defineArrayMember, defineField, defineType } from 'sanity'
import { validateAsset, validateUrl } from '../validate'

/** An image with a hotspot, a required description for screen readers, and the picture rules. */
export const pictureField = (name: string, title: string, description?: string) =>
  defineField({
    name,
    title,
    type: 'image',
    description,
    options: { hotspot: true },
    validation: (rule) => rule.custom(validateAsset('picture')),
    fields: [
      defineField({
        name: 'alt',
        title: 'Description for screen readers',
        type: 'string',
        description: 'Say what is in the picture. People who cannot see it hear this instead.',
        validation: (rule) => rule.required(),
      }),
    ],
  })

const picture = defineType({
  name: 'picture',
  title: 'Picture',
  type: 'object',
  fields: [
    defineField({
      name: 'image',
      type: 'image',
      options: { hotspot: true },
      validation: (rule) => rule.required().custom(validateAsset('picture')),
    }),
    defineField({
      name: 'alt',
      title: 'Description for screen readers',
      type: 'string',
      description: 'Say what is in the picture. People who cannot see it hear this instead.',
      validation: (rule) => rule.required(),
    }),
    defineField({ name: 'caption', type: 'string' }),
  ],
  preview: { select: { title: 'caption', subtitle: 'alt', media: 'image' } },
})

const picturePair = defineType({
  name: 'picturePair',
  title: 'Two pictures side by side',
  type: 'object',
  fields: [
    pictureField('left', 'Left picture'),
    pictureField('right', 'Right picture'),
    defineField({ name: 'caption', type: 'string' }),
  ],
  preview: { select: { title: 'caption', media: 'left' } },
})

const quote = defineType({
  name: 'quote',
  title: 'Pull quote',
  type: 'object',
  fields: [
    defineField({ name: 'text', type: 'text', rows: 3, validation: (rule) => rule.required() }),
  ],
  preview: { select: { title: 'text' } },
})

const code = defineType({
  name: 'code',
  title: 'Code block',
  type: 'object',
  fields: [
    defineField({ name: 'language', type: 'string', description: 'For example: ts, css, bash.' }),
    defineField({ name: 'code', type: 'text', rows: 8, validation: (rule) => rule.required() }),
  ],
  preview: { select: { title: 'language', subtitle: 'code' } },
})

export const detailsTypes = [picture, picturePair, quote, code]

/** Portable Text with exactly what the design allows, so a page can't drift from it. */
export const detailsField = () =>
  defineField({
    name: 'details',
    title: 'Details',
    type: 'array',
    of: [
      defineArrayMember({
        type: 'block',
        styles: [
          { title: 'Normal', value: 'normal' },
          { title: 'Heading', value: 'h3' },
          { title: 'Subheading', value: 'h4' },
        ],
        lists: [
          { title: 'Bulleted', value: 'bullet' },
          { title: 'Numbered', value: 'number' },
        ],
        marks: {
          decorators: [
            { title: 'Bold', value: 'strong' },
            { title: 'Italic', value: 'em' },
          ],
          annotations: [
            {
              name: 'link',
              title: 'Link',
              type: 'object',
              fields: [
                defineField({
                  name: 'href',
                  title: 'Address',
                  type: 'url',
                  validation: (rule) => rule.required().custom(validateUrl),
                }),
              ],
            },
          ],
        },
      }),
      defineArrayMember({ type: 'picture' }),
      defineArrayMember({ type: 'picturePair' }),
      defineArrayMember({ type: 'quote' }),
      defineArrayMember({ type: 'code' }),
    ],
  })
