// @vitest-environment happy-dom
/* eslint-disable vue/one-component-per-file -- small test hosts */
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, reactive } from 'vue'
import RichTextField from '../src/form/fields/RichTextField.vue'
import { XitekitPage, createXitekit, defineRegistry, type Form, type SharedProps } from '../src/index.ts'
import { editorAttributes, editorSizeStyle, previewAttributes, unsupportedMarkdown, markdownToolbar, richTextToolbar, richTextValue, toolbarItems } from '../src/form/editor.ts'
import { keylessRows, keyValueObject, keyValueRows, keyValueValue, repeatedKeyRows, sameKeyValue } from '../src/form/keyValue.ts'
import { allowedEditorLink, guardEditorLinks } from '../src/form/useFieldEditor.ts'
import { initialValues, saveRequest, shownErrorKey } from '../src/form/model.ts'
import { fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }
let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
})

type RichText = Extract<Form['fields'][number], { type: 'rich_text' }>
type Markdown = Extract<Form['fields'][number], { type: 'markdown' }>
type KeyValue = Extract<Form['fields'][number], { type: 'key_value' }>
type ComponentSpec = Extract<Form['fields'][number], { type: 'component' }>

const richText = fixture<RichText>('field/valid/rich-text.json')
const markdown = fixture<Markdown>('field/valid/markdown.json')
const keyValue = fixture<KeyValue>('field/valid/key-value.json')
const colour = fixture<ComponentSpec>('field/valid/component.json')

function form(fields: Form['fields'], values: Record<string, unknown>): Form {
  return { $v: 1, kind: 'form', id: 'admin.items.edit', mode: 'page', endpoint: '/_xk/form/admin.items.edit', fields, values } as Form
}

async function render(schema: Form, errors: Record<string, string> = {}, xitekit = createXitekit()): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema, xk: guest, errors }, xitekit)
  await flush(10)
  return mounted
}

async function saved(visit: ReturnType<typeof vi.spyOn>): Promise<Record<string, unknown>> {
  mounted!.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush()
  const call = visit.mock.calls.at(-1) as [string, { data: { values: Record<string, unknown> } }] | undefined
  return call?.[1].data.values ?? {}
}

function type(input: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  input.value = value
  input.dispatchEvent(new Event('input', { bubbles: true }))
}

describe('editor toolbars', () => {
  it('maps known names, aliases and groups, skipping unknown and repeated names', () => {
    expect(toolbarItems([['bold', 'nope', 'bold', 'ul'], ['image'], ['hr', 'h2']]).map((group) => group.map((item) => item.kind))).toEqual([
      ['mark', 'bulletList'],
      ['horizontalRule', 'heading'],
    ])
    expect(richTextToolbar(richText)[0].map((item) => item['aria-label'])).toEqual(['ui.editor.bold', 'ui.editor.italic', 'ui.editor.link'])
    expect(richTextToolbar(richText, (key) => `[${key}]`)[0][0]).toMatchObject({ 'aria-label': '[ui.editor.bold]', tooltip: { text: '[ui.editor.bold]' } })
    expect(markdownToolbar(markdown).flat().map((item) => item.kind)).toEqual(['heading', 'mark', 'bulletList', 'orderedList'])
    expect(richTextToolbar({ type: 'rich_text', name: 'x' } as RichText).flat().length).toBeGreaterThan(3)
    expect(toolbarItems([['__proto__', 'constructor', 'toString']])).toEqual([])
  })

  it('sends an empty editor as "" and lists only set attributes', () => {
    expect(richTextValue('<p></p>')).toBe('')
    expect(richTextValue('<p></p><p></p>')).toBe('')
    expect(richTextValue('<p>a</p>')).toBe('<p>a</p>')
    expect(richTextValue(null)).toBe('')
    expect(richTextValue('<p><br></p>')).toBe('')
    expect(richTextValue('<h1>H</h1><p></p>')).toBe('<h1>H</h1>')
    expect(richTextValue('<p></p><p>a</p><p> </p>')).toBe('<p></p><p>a</p>')
    expect(editorAttributes({ id: 'a', label: 'L', invalid: false, editable: true })).toEqual({ id: 'a', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'L' })
    expect(editorAttributes({ id: 'a', label: 'L', invalid: true, editable: false, required: true })).toEqual({ id: 'a', role: 'textbox', 'aria-multiline': 'true', 'aria-label': 'L', 'aria-invalid': 'true', 'aria-readonly': 'true', tabindex: '0' })
    expect(editorAttributes({ id: 'a', label: 'L', invalid: false, editable: true, required: true })['aria-required']).toBe('true')
    expect(previewAttributes({ id: 'p', label: 'L' })).toEqual({ id: 'p', role: 'region', 'aria-label': 'L', tabindex: '0' })
    expect(editorSizeStyle({ minHeight: 200, height: -1 })).toEqual({ '--xk-editor-min-height': '200px' })
    expect(editorSizeStyle({ height: '300px; background: red' })).toEqual({})
  })
})

describe('editor links and unsupported Markdown', () => {
  const tiptap = (url: string) => !/^\s*(javascript|data|vbscript):/i.test(url)

  it('keeps only safe display links', () => {
    expect(allowedEditorLink('https://example.test/a', tiptap)).toBe(true)
    expect(allowedEditorLink('/local', tiptap)).toBe(true)
    expect(allowedEditorLink('mailto:a@example.test', tiptap)).toBe(true)
    for (const url of ['JaVaScRiPt:alert(1)', 'data:text/html,x', 'vbscript:x', '//evil.example/x', '/\\evil.example', ' https://example.test', 'https://exa mple.test']) {
      expect(allowedEditorLink(url, tiptap), url).toBe(false)
    }
  })

  it('finds tables, task lists, images and HTML', () => {
    expect(unsupportedMarkdown('# T\n\n- a\n- b\n\n**b** [x](/a)')).toBe(false)
    expect(unsupportedMarkdown('- [ ] todo')).toBe(true)
    expect(unsupportedMarkdown('1. [x] done')).toBe(true)
    expect(unsupportedMarkdown('| a | b |\n| --- | --- |\n| 1 | 2 |')).toBe(true)
    expect(unsupportedMarkdown('a | b\n--- | ---')).toBe(true)
    expect(unsupportedMarkdown('![i](/a.png)')).toBe(true)
    expect(unsupportedMarkdown('x <span>y</span>')).toBe(true)
    expect(unsupportedMarkdown('<!-- c -->')).toBe(true)
  })
})

describe('rich_text field', () => {
  it('renders the fixture through the editor schema, never as raw markup', async () => {
    const page = await render(form([richText], { body: '<p>Hi <b>there</b><img src=x onerror="alert(1)"><a href="javascript:alert(1)">x</a><script>alert(1)</script></p>' }))
    expect(page.errors).toEqual([])
    expect(page.root.querySelector('[data-xk="unsupported-field"]')).toBeNull()
    const editor = page.root.querySelector<HTMLElement>('[data-xk-rich-text="body"]')!
    expect(editor.getAttribute('contenteditable')).toBe('true')
    expect(editor.className).toContain('min-h-[var(--xk-editor-min-height,8rem)]')
    expect(page.root.querySelector<HTMLElement>('[data-xk-field="body"] [style]')?.getAttribute('style')).toContain('--xk-editor-min-height: 200px')
    expect(editor.querySelector('strong')?.textContent).toBe('there')
    expect(editor.querySelector('img, script')).toBeNull()
    expect(editor.querySelector('a[href^="javascript"]')).toBeNull()
    expect(page.root.querySelectorAll('[data-xk="editor-toolbar"] button').length).toBe(3)
  })

  it('sends the value unchanged when untouched, and is not editable when readonly', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([richText, { type: 'rich_text', name: 'notes', label: 'Notes', readonly: true }], { body: '<p>Kept</p>', notes: '<p>x</p>' }))
    expect(mounted!.root.querySelector('[data-xk-rich-text="notes"]')?.getAttribute('contenteditable')).toBe('false')
    expect(mounted!.root.querySelector('[data-xk-field="notes"] [data-xk="editor-toolbar"]')).toBeNull()
    expect(await saved(visit)).toEqual({ body: '<p>Kept</p>' })
  })

  it('sends what the user types, keeping the editor and its focus when the error clears', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([richText], { body: '<p>Hi</p>' }), { body: 'Too short.' })
    const before = mounted!.root.querySelector<HTMLElement>('[data-xk-rich-text="body"]')!
    expect(before.getAttribute('aria-invalid')).toBe('true')
    const editor = (before as unknown as { editor: { commands: { focus(at: string): void; insertContent(text: string): void }; isFocused: boolean } }).editor
    editor.commands.focus('end')
    editor.commands.insertContent(' there')
    await flush()
    const after = mounted!.root.querySelector<HTMLElement>('[data-xk-rich-text="body"]')!
    expect(after).toBe(before)
    expect(after.hasAttribute('aria-invalid')).toBe(false)
    expect(editor.isFocused).toBe(true)
    expect(await saved(visit)).toEqual({ body: '<p>Hi there</p>' })
  })

  it('drops unsafe links from server HTML and keeps safe ones inert', async () => {
    await render(form([{ ...richText, readonly: true }], { body: '<p><a href="JaVaScRiPt:alert(1)">a</a><a href="//evil.example/x">b</a><a href="data:text/html,x">c</a><a href="https://example.test/">d</a></p>' }))
    const editor = mounted!.root.querySelector<HTMLElement>('[data-xk-rich-text="body"]')!
    expect([...editor.querySelectorAll('a')].map((link) => link.getAttribute('href'))).toEqual(['https://example.test/'])
    expect(editor.textContent).toBe('abcd')
  })

  it('does not turn a value replaced from outside into an edit', async () => {
    const values = reactive<Record<string, unknown>>({ body: '<p>One</p>' })
    const updates: unknown[] = []
    const Host = defineComponent({
      setup: () => () => h(RichTextField, { field: richText, values, label: 'Body', errors: {}, form: form([richText], {}), onUpdate: (_name: string, value: unknown) => updates.push(value) }),
    })
    mounted = await mount(Host, {}, createXitekit())
    await flush(10)
    values.body = '<p>Two <b>x</b></p><table><tr><td>c</td></tr></table>'
    await flush(10)
    expect(mounted.root.querySelector('[data-xk-rich-text="body"]')?.textContent).toContain('Two')
    expect(updates).toEqual([])
  })

  it('shows the mask of a masked field in a readonly input', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ ...richText, masked: true }], { body: '••••' }))
    const input = mounted!.root.querySelector<HTMLInputElement>('input[data-xk-masked]')!
    expect([input.value, input.readOnly]).toEqual(['••••', true])
    expect(mounted!.root.querySelector('[contenteditable]')).toBeNull()
    expect(await saved(visit)).toEqual({})
  })

  it('marks the editor invalid with the server error', async () => {
    await render(form([richText], { body: '' }), { body: 'Too short.' })
    expect(mounted!.root.querySelector('[data-xk-rich-text="body"]')?.getAttribute('aria-invalid')).toBe('true')
    expect(mounted!.root.querySelector('[data-xk-field="body"]')?.textContent).toContain('Too short.')
  })
})

describe('markdown field', () => {
  it('edits the source in a textarea, previews it parsed, and sends the source', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render(form([markdown], { readme: '# Title' }))
    expect(page.errors).toEqual([])
    const source = page.root.querySelector<HTMLTextAreaElement>('[data-xk-markdown="readme"] textarea')!
    expect(source.value).toBe('# Title')
    expect(page.root.querySelector('[data-xk-markdown="readme"]')?.getAttribute('style')).toContain('--xk-editor-height: 300px')
    type(source, '**bold** <img src=x onerror="alert(1)">')
    await flush()
    page.root.querySelector<HTMLButtonElement>('[data-xk="markdown-preview"]')!.click()
    await flush(10)
    const preview = page.root.querySelector<HTMLElement>('[data-xk="markdown-rendered"]')!
    expect(preview.getAttribute('contenteditable')).toBe('false')
    expect(preview.querySelector('strong')?.textContent).toBe('bold')
    expect(preview.querySelector('img')).toBeNull()
    expect(await saved(visit)).toEqual({ readme: '**bold** <img src=x onerror="alert(1)">' })
  })

  it('shows source and preview side by side with previewStyle vertical', async () => {
    await render(form([{ ...markdown, previewStyle: 'vertical' }], { readme: '*a*' }))
    expect(mounted!.root.querySelector('[data-xk="markdown-preview"]')).toBeNull()
    expect(mounted!.root.querySelector('[data-xk="markdown-rendered"] em')?.textContent).toBe('a')
    expect(mounted!.root.querySelector('[data-xk-markdown="readme"] textarea')).not.toBeNull()
  })

  it('starts in the visual editor with initialEditType wysiwyg and can switch back', async () => {
    const page = await render(form([{ ...markdown, initialEditType: 'wysiwyg' }], { readme: '**b**' }))
    const root = page.root.querySelector('[data-xk-markdown="readme"]')!
    expect(root.getAttribute('data-xk-mode')).toBe('wysiwyg')
    expect(root.querySelector('[contenteditable="true"] strong')?.textContent).toBe('b')
    expect(root.querySelectorAll('[data-xk="editor-toolbar"] [role="group"]').length).toBe(2)
    root.querySelector<HTMLButtonElement>('[data-xk="markdown-visual"]')!.click()
    await flush(10)
    expect(root.getAttribute('data-xk-mode')).toBe('markdown')
    expect(root.querySelector<HTMLTextAreaElement>('textarea')?.value).toBe('**b**')
  })

  it('keeps a source with tables, task lists, images or HTML out of the visual editor', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const text = '- [ ] todo\n\n| a | b |\n| - | - |\n\n![i](/a.png)'
    await render(form([{ ...markdown, initialEditType: 'wysiwyg' }], { readme: text }))
    const root = mounted!.root.querySelector('[data-xk-markdown="readme"]')!
    expect(root.getAttribute('data-xk-mode')).toBe('markdown')
    expect(root.querySelector<HTMLButtonElement>('[data-xk="markdown-visual"]')?.disabled).toBe(true)
    expect(root.querySelector('[data-xk="markdown-partial"]')?.textContent).toContain('not shown here')
    expect(root.querySelector('[contenteditable="true"]')).toBeNull()
    expect(await saved(visit)).toEqual({ readme: text })
  })

  it('gives the preview a labelled region role without textbox attributes', async () => {
    await render(form([{ ...markdown, previewStyle: 'vertical' }], { readme: '[x](javascript:alert(1)) [y](https://example.test/)' }))
    const preview = mounted!.root.querySelector<HTMLElement>('[data-xk="markdown-rendered"]')!
    expect(preview.getAttribute('role')).toBe('region')
    expect(preview.getAttribute('aria-label')).toBe('Readme (Preview)')
    expect(preview.hasAttribute('aria-multiline') || preview.hasAttribute('aria-readonly')).toBe(false)
    const links = [...preview.querySelectorAll('a')]
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['', 'https://example.test/'])
    const unsafe = new MouseEvent('click', { bubbles: true, cancelable: true })
    links[0].dispatchEvent(unsafe)
    expect(unsafe.defaultPrevented).toBe(true)
    const safe = { target: links[1], preventDefault: vi.fn() } as unknown as MouseEvent
    guardEditorLinks(safe)
    expect(safe.preventDefault).not.toHaveBeenCalled()
  })

  it('is read-only with its preview when readonly, and masked shows the mask', async () => {
    await render(form([{ ...markdown, readonly: true }, { type: 'markdown', name: 'secret', label: 'Secret', masked: true }], { readme: '*a*', secret: '••••' }))
    const root = mounted!.root.querySelector('[data-xk-markdown="readme"]')!
    expect(root.querySelector('textarea')?.readOnly).toBe(true)
    expect(root.querySelector('[data-xk="markdown-visual"]')).toBeNull()
    expect(root.querySelector('[data-xk="markdown-rendered"] em')).not.toBeNull()
    expect(mounted!.root.querySelector<HTMLInputElement>('[data-xk-field="secret"] input[data-xk-masked]')?.value).toBe('••••')
  })
})

describe('key_value values', () => {
  it('reads objects only, in key order, and writes the rows back', () => {
    expect(keyValueRows(null)).toEqual([])
    expect(keyValueRows(['a'])).toEqual([])
    expect(keyValueRows({ a: '1', b: 2, c: true, d: null })).toEqual([
      { key: 'a', value: '1' },
      { key: 'b', value: '2' },
      { key: 'c', value: 'true' },
      { key: 'd', value: '' },
    ])
    expect(keyValueObject([{ key: '', value: 'x' }, { key: 'a', value: '1' }, { key: 'a', value: '2' }])).toEqual({ a: '2' })
    const hostile = keyValueObject([{ key: '__proto__', value: 'x' }])
    expect(Object.getPrototypeOf(hostile)).toBe(Object.prototype)
    expect(Object.keys(hostile)).toEqual(['__proto__'])
    expect(JSON.parse(JSON.stringify(hostile))).toEqual(JSON.parse('{"__proto__":"x"}'))
    expect(sameKeyValue([{ key: 'a', value: '1' }, { key: '', value: '' }], { a: '1' })).toBe(true)
    expect(sameKeyValue([{ key: 'a', value: '1' }], { a: '2' })).toBe(false)
    expect(keyValueValue([])).toEqual({})
    expect(keyValueValue('x')).toEqual({})
    expect(keyValueValue({ n: 1, o: { a: 1 } })).toEqual({ n: '1', o: '{"a":1}' })
    expect([...keylessRows([{ key: '', value: 'x' }, { key: '', value: '' }, { key: 'a', value: 'b' }])]).toEqual([0])
    const schema = form([keyValue, { ...keyValue, name: 'secret', masked: true }], { meta: [], secret: '••••' })
    expect(initialValues(schema)).toMatchObject({ meta: {}, secret: '••••' })
    expect(initialValues(form([keyValue], {}))).toEqual({ meta: {} })
    expect(saveRequest(schema, { meta: null, secret: '••••' }).values).toEqual({ meta: {} })
    expect([...repeatedKeyRows([{ key: 'a', value: '' }, { key: 'b', value: '' }, { key: 'a', value: '' }, { key: '', value: '' }, { key: '', value: '' }])]).toEqual([0, 2])
  })

  it('shows every nested key of the built-in field on it', () => {
    expect(shownErrorKey(keyValue, 'meta.colour', 'builtin')).toBe(true)
    expect(shownErrorKey(keyValue, 'metax', 'builtin')).toBe(false)
    expect(shownErrorKey(colour, 'color.hex', 'builtin')).toBe(true)
  })
})

describe('key_value field', () => {
  function inputs(): HTMLInputElement[] {
    return [...mounted!.root.querySelectorAll<HTMLInputElement>('[data-xk-key-value="meta"] input')]
  }

  it('edits, adds and removes rows and sends the object', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render(form([keyValue], { meta: { colour: 'red', size: 'L' } }))
    expect(page.errors).toEqual([])
    expect(inputs().map((input) => input.value)).toEqual(['colour', 'red', 'size', 'L'])
    expect(page.root.querySelector('[data-xk-key-value="meta"]')?.textContent).toContain('Key')
    type(inputs()[3], 'XL')
    await flush()
    page.root.querySelector<HTMLButtonElement>('[data-xk="key-value-add"]')!.click()
    await flush()
    type(inputs()[4], 'fit')
    await flush()
    type(inputs()[5], 'slim')
    await flush()
    page.root.querySelectorAll<HTMLButtonElement>('[data-xk="key-value-remove"]')[0].click()
    await flush()
    expect(inputs().map((input) => input.value)).toEqual(['size', 'XL', 'fit', 'slim'])
    expect(await saved(visit)).toEqual({ meta: { size: 'XL', fit: 'slim' } })
  })

  it('marks repeated keys invalid and shows row errors under their row', async () => {
    await render(form([keyValue], { meta: { colour: 'red', size: 'L' } }), { 'meta.size': 'Unknown size.', meta: 'Bad.', 'meta.gone': 'Gone.' })
    const rows = mounted!.root.querySelectorAll('[data-xk="key-value-row"]')
    expect(rows[1].textContent).toContain('Unknown size.')
    const field = mounted!.root.querySelector('[data-xk-field="meta"]')!
    expect(field.textContent).toContain('Bad.')
    expect(field.textContent).toContain('gone: Gone.')
    expect(mounted!.root.querySelector('[data-xk="form-alert"]')).toBeNull()
    type(inputs()[2], 'colour')
    await flush()
    expect(mounted!.root.querySelectorAll('[data-xk-repeated]').length).toBe(2)
    type(inputs()[2], '')
    await flush()
    expect(mounted!.root.querySelectorAll('[data-xk-keyless]').length).toBe(1)
    const ids = [...mounted!.root.querySelectorAll('[id]')].map((element) => element.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('is readonly without add or remove buttons when readonly, and masked shows the mask', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ ...keyValue, readonly: true }, { type: 'key_value', name: 'secret', masked: true }], { meta: { a: '1' }, secret: '••••' }))
    expect(inputs().every((input) => input.readOnly)).toBe(true)
    expect(mounted!.root.querySelector('[data-xk="key-value-add"], [data-xk="key-value-remove"]')).toBeNull()
    expect(mounted!.root.querySelector<HTMLInputElement>('[data-xk-field="secret"] input[data-xk-masked]')?.value).toBe('••••')
    expect(await saved(visit)).toEqual({})
  })
})

describe('component field', () => {
  const ColorPicker = defineComponent({
    props: {
      modelValue: { type: null, default: null },
      props: { type: Object, default: () => ({}) },
      readonly: Boolean,
      invalid: Boolean,
      field: { type: Object, required: true },
    },
    emits: ['update:modelValue'],
    setup(props, { emit }) {
      return () =>
        h('button', {
          type: 'button',
          'data-test': 'picker',
          'data-swatches': JSON.stringify(props.props?.swatches),
          'data-readonly': String(props.readonly),
          'data-invalid': String(props.invalid),
          onClick: () => emit('update:modelValue', { hex: '#0000ff' }),
        }, String((props.modelValue as { hex?: string } | null)?.hex ?? 'none'))
    },
  })
  const registry = defineRegistry({ fieldComponents: { ColorPicker } })

  it('renders the named host component with its props and sends what it emits', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render(form([colour], { color: { hex: '#ff0000' } }), { 'color.hex': 'Not a colour.' }, createXitekit({ registry }))
    expect(page.errors).toEqual([])
    const picker = page.root.querySelector<HTMLButtonElement>('[data-test="picker"]')!
    expect(picker.textContent).toBe('#ff0000')
    expect(picker.getAttribute('data-swatches')).toBe('["red","blue"]')
    expect(picker.getAttribute('data-invalid')).toBe('true')
    expect(page.root.querySelector('[data-xk-field="color"]')?.textContent).toContain('hex: Not a colour.')
    picker.click()
    await flush()
    expect(await saved(visit)).toEqual({ color: { hex: '#0000ff' } })
  })

  it('drops the updates of a readonly field', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ ...colour, readonly: true }, { type: 'text', name: 'n', label: 'N' }], { color: { hex: '#ff0000' }, n: 'x' }), {}, createXitekit({ registry }))
    const picker = mounted!.root.querySelector<HTMLButtonElement>('[data-test="picker"]')!
    expect(picker.getAttribute('data-readonly')).toBe('true')
    picker.click()
    await flush()
    expect(picker.textContent).toBe('#ff0000')
    expect(await saved(visit)).toEqual({ n: 'x' })
  })

  it('shows a notice for an unregistered name and sends the value back unchanged', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ ...colour, component: 'Missing' }], { color: { hex: '#ff0000' } }), {}, createXitekit({ registry }))
    const notice = mounted!.root.querySelector('[data-xk-field="color"] [data-xk="unsupported-field"]')!
    expect(notice.getAttribute('data-xk-reason')).toBe('component')
    expect(notice.textContent).toContain('"Missing"')
    expect(await saved(visit)).toEqual({ color: { hex: '#ff0000' } })
  })

  it('shows the mask of a masked field instead of the component', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ ...colour, masked: true }], { color: '••••' }), {}, createXitekit({ registry }))
    expect(mounted!.root.querySelector('[data-test="picker"]')).toBeNull()
    expect(mounted!.root.querySelector<HTMLInputElement>('input[data-xk-masked]')?.value).toBe('••••')
    expect(await saved(visit)).toEqual({})
  })

  it('never resolves a name from the object prototype', async () => {
    await render(form([{ ...colour, component: 'Constructor' }, { ...colour, name: 'c2', component: 'HasOwnProperty' }], {}), {}, createXitekit({ registry }))
    expect(mounted!.root.querySelectorAll('[data-xk="unsupported-field"]').length).toBe(2)
  })
})
