import { orderableDocumentListDeskItem } from '@sanity/orderable-document-list'
import type { StructureResolver } from 'sanity/structure'

/** Settings documents that exist once, each with a fixed id equal to its type name. */
export const SINGLETONS = ['site', 'more'] as const

const isSingleton = (type: string) => (SINGLETONS as readonly string[]).includes(type)

/** Keeps the settings out of the "create new" menu. */
export const withoutSingletons = <T extends { templateId: string }>(templates: T[]): T[] =>
  templates.filter((t) => !isSingleton(t.templateId))

/** Settings can be edited and published, but never duplicated, deleted or unpublished. */
export const singletonActions = <T extends { action?: string }>(actions: T[], type: string): T[] =>
  isSingleton(type)
    ? actions.filter((a) => !['duplicate', 'delete', 'unpublish'].includes(a.action ?? ''))
    : actions

export const structure: StructureResolver = (S, context) =>
  S.list()
    .title('Content')
    .items([
      S.documentTypeListItem('job').title('Jobs'),
      orderableDocumentListDeskItem({ type: 'project', title: 'Projects', S, context }),
      S.divider(),
      S.listItem()
        .title('Site')
        .id('site')
        .child(S.document().schemaType('site').documentId('site')),
      S.listItem()
        .title('More')
        .id('more')
        .child(S.document().schemaType('more').documentId('more')),
    ])
