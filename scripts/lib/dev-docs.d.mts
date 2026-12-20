import type { DevDocsIndex } from '../../vendor/xitekit-spec/types/index'

type DevDocsPage = DevDocsIndex['pages'][number]

export function devDocsPage(page: string, markdown: string, fallbackTitle: string): DevDocsPage
export function buildDocsIndex(dir: string, version: string): Promise<DevDocsIndex>
