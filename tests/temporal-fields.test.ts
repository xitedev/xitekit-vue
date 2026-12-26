// @vitest-environment happy-dom
import { router } from '@inertiajs/vue3'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { XitekitPage, createXitekit, type Form, type SharedProps } from '../src/index.ts'
import { fromInput, instantToLocal, isDate, isInstant, isTime, localToInstant, rangeParts, toInput } from '../src/form/temporal.ts'
import { fixture } from './helpers/fixtures.ts'
import { flush, mount, type Mounted } from './helpers/mount.ts'

const guest: SharedProps = { i18n: {}, locale: 'en', user: null }

let mounted: Mounted | undefined

afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
})

describe('temporal codec', () => {
  it('accepts real dates, instants and times only', () => {
    expect(isDate('2026-02-28')).toBe(true)
    expect(isDate('2024-02-29')).toBe(true)
    for (const bad of ['2026-02-29', '1900-02-29', '2026-13-01', '2026-00-10', '2026-1-01', '0000-01-01', '2026-01-01T00:00:00Z', 20260101, null]) {
      expect(isDate(bad), String(bad)).toBe(false)
    }
    expect(isInstant('2026-12-05T09:30:00Z')).toBe(true)
    for (const bad of ['2026-12-05T09:30:00', '2026-12-05T09:30:00.000Z', '2026-12-05T24:00:00Z', '2026-12-05 09:30:00Z', '2026-12-05T09:30:00+02:00', '2026-02-30T00:00:00Z']) {
      expect(isInstant(bad), bad).toBe(false)
    }
    expect(isTime('09:30')).toBe(true)
    expect(isTime('09:30:15')).toBe(false)
    expect(isTime('09:30:15', true)).toBe(true)
    expect(isTime('09:30', true)).toBe(false)
    for (const bad of ['24:00', '9:30', '09:60', '09:30:60', ' 09:30']) {
      expect(isTime(bad), bad).toBe(false)
      expect(isTime(bad, true), bad).toBe(false)
    }
  })

  it('round-trips an instant through the local input value', () => {
    for (const instant of ['2026-12-05T09:30:00Z', '2026-06-01T23:59:59Z', '2000-02-29T00:00:00Z']) {
      expect(localToInstant(instantToLocal(instant))).toBe(instant)
    }
    expect(instantToLocal('2026-12-05T09:30:00+02:00')).toBe('')
    expect(localToInstant('2026-02-30T10:00')).toBeUndefined()
    expect(localToInstant('2026-12-05T10:00Z')).toBeUndefined()
    expect(localToInstant('2026-12-05T10:00')).toMatch(/^2026-12-0[45]T\d{2}:\d{2}:00Z$/)
  })

  it('maps input text to wire values: null for empty, undefined for text that does not parse', () => {
    expect(fromInput('', false)).toBeNull()
    expect(fromInput(undefined, true)).toBeNull()
    expect(fromInput('2026-12-05', false)).toBe('2026-12-05')
    expect(fromInput('2026-12-32', false)).toBeUndefined()
    expect(fromInput('tomorrow', true)).toBeUndefined()
    expect(toInput('2026-12-05', false)).toBe('2026-12-05')
    expect(toInput('<script>', false)).toBe('')
    expect(toInput('2026-12-05', true)).toBe('')
    expect(rangeParts({ from: '2026-01-01' })).toEqual({ from: '2026-01-01', to: undefined })
    expect(rangeParts(['2026-01-01'])).toEqual({ from: undefined, to: undefined })
  })
})

function form(fields: Form['fields'], values: Record<string, unknown>): Form {
  return { $v: 1, kind: 'form', id: 'admin.items.edit', mode: 'page', endpoint: '/_xk/form/admin.items.edit', fields, values } as Form
}

async function render(schema: Form, errors: Record<string, string> = {}): Promise<Mounted> {
  mounted = await mount(XitekitPage, { schema, xk: guest, errors }, createXitekit())
  await flush()
  return mounted
}

function inputs(name: string): HTMLInputElement[] {
  return [...mounted!.root.querySelectorAll<HTMLInputElement>(`[data-xk-field="${name}"] input`)]
}

async function type(input: HTMLInputElement, text: string): Promise<void> {
  input.value = text
  input.dispatchEvent(new Event('input', { bubbles: true }))
  await flush(3)
}

async function saved(visit: ReturnType<typeof vi.spyOn>): Promise<Record<string, unknown>> {
  mounted!.root.querySelector('form')!.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }))
  await flush()
  const call = visit.mock.calls.at(-1) as [string, { data: { values: Record<string, unknown> } }] | undefined
  return call?.[1].data.values ?? {}
}

describe('datetime field', () => {
  it('renders the spec fixture as a datetime-local input showing the instant in local time', async () => {
    const field = fixture<Form['fields'][number]>('field/valid/datetime.json')
    const page = await render(form([field], { published_at: '2026-12-05T09:30:00Z' }))
    expect(page.errors).toEqual([])
    expect(page.root.querySelector('[data-xk="unsupported-field"]')).toBeNull()
    const [input] = inputs('published_at')
    expect(input!.type).toBe('datetime-local')
    expect(input!.value).toBe(instantToLocal('2026-12-05T09:30:00Z'))
  })

  it('sends a UTC instant for what is typed, and null after clearing', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([fixture<Form['fields'][number]>('field/valid/datetime.json')], { published_at: null }))
    await type(inputs('published_at')[0]!, '2026-12-05T11:30')
    expect(await saved(visit)).toEqual({ published_at: localToInstant('2026-12-05T11:30') })
    mounted!.root.querySelector<HTMLButtonElement>('[data-xk="datetime-clear"]')!.click()
    await flush(3)
    expect(await saved(visit)).toEqual({ published_at: null })
  })

  it('a date field sends the date as typed and never sends text that does not parse', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'datetime', name: 'due', label: 'Due', min: '2026-01-01', max: '2026-12-31' }], { due: '2026-03-01' }))
    const [input] = inputs('due')
    expect(input!.type).toBe('date')
    expect(input!.min).toBe('2026-01-01')
    expect(input!.max).toBe('2026-12-31')
    // The native input never reports a date that does not exist; at worst it reports empty.
    await type(input!, '2026-02-30')
    expect((await saved(visit)).due).not.toBe('2026-02-30')
    await type(input!, '2026-04-02')
    expect(await saved(visit)).toEqual({ due: '2026-04-02' })
  })

  it('does not show a value that is not a date', async () => {
    await render(form([{ type: 'datetime', name: 'due', label: 'Due' }], { due: '"><img src=x onerror=alert(1)>' }))
    expect(inputs('due')[0]!.value).toBe('')
    expect(mounted!.root.querySelector('img')).toBeNull()
  })

  it('range: edits {from, to} and drops an empty side', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'datetime', name: 'period', label: 'Period', mode: 'range' }], { period: { from: '2026-01-01', to: '2026-01-31' } }))
    const [from, to] = inputs('period')
    expect([from!.value, to!.value]).toEqual(['2026-01-01', '2026-01-31'])
    await type(to!, '')
    expect(await saved(visit)).toEqual({ period: { from: '2026-01-01' } })
    await type(from!, '')
    expect(await saved(visit)).toEqual({ period: null })
  })

  it('range: shows errors on its sides under the field', async () => {
    const page = await render(form([{ type: 'datetime', name: 'period', label: 'Period', mode: 'range' }], {}), { 'period.to': 'End before start.' })
    expect(page.root.querySelector('[data-xk-field="period"]')?.textContent).toContain('End before start.')
  })

  it('shows its error under the field', async () => {
    const page = await render(form([{ type: 'datetime', name: 'due', label: 'Due' }], {}), { due: 'Pick a date.' })
    expect(page.root.querySelector('[data-xk-field="due"]')?.textContent).toContain('Pick a date.')
  })

  it('binds only allowlisted attrs', async () => {
    await render(form([{ type: 'datetime', name: 'due', label: 'Due', attrs: { onclick: 'alert(1)', title: 'When' } } as Form['fields'][number]], {}))
    const [input] = inputs('due')
    expect(input!.getAttribute('onclick')).toBeNull()
  })

  it('a masked field shows its mask, readonly, and is never sent', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'datetime', name: 'born', label: 'Born', masked: true, readonly: true, mask: { kind: 'phone', keep: 0 } } as Form['fields'][number]], { born: '••••-••-••' }))
    const [input] = inputs('born')
    expect(input!.value).toBe('••••-••-••')
    expect(input!.readOnly).toBe(true)
    expect(await saved(visit)).not.toHaveProperty('born')
  })
})

describe('time field', () => {
  it('renders the spec fixture and sends HH:MM', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    const page = await render(form([fixture<Form['fields'][number]>('field/valid/time.json')], { opens_at: '09:00' }))
    expect(page.root.querySelector('[data-xk="unsupported-field"]')).toBeNull()
    const [input] = inputs('opens_at')
    expect(input!.type).toBe('time')
    expect(input!.value).toBe('09:00')
    await type(input!, '10:15')
    expect(await saved(visit)).toEqual({ opens_at: '10:15' })
  })

  it('with seconds sends HH:MM:SS and refuses text that does not parse', async () => {
    const visit = vi.spyOn(router, 'visit').mockImplementation(() => undefined)
    await render(form([{ type: 'time', name: 'at', label: 'At', seconds: true }], { at: '09:00:00' }))
    const [input] = inputs('at')
    await type(input!, '25:00:00')
    expect((await saved(visit)).at).not.toBe('25:00:00')
    await type(input!, '10:15')
    expect(await saved(visit)).toEqual({ at: '10:15:00' })
  })

  it('shows its error and leaves a hostile value out of the input', async () => {
    const page = await render(form([{ type: 'time', name: 'at', label: 'At' }], { at: 'javascript:alert(1)' }), { at: 'Bad time.' })
    expect(inputs('at')[0]!.value).toBe('')
    expect(page.root.querySelector('[data-xk-field="at"]')?.textContent).toContain('Bad time.')
  })
})

describe('datetime display patterns (format, timeFormat)', () => {
  function patterned(field: Record<string, unknown>, value: unknown): Form {
    return {
      $v: 1,
      kind: 'form',
      id: 'admin.events.edit',
      mode: 'page',
      endpoint: '/_xk/form/admin.events',
      fields: [{ type: 'datetime', name: 'at', label: 'At', ...field }],
      values: { at: value },
    } as unknown as Form
  }

  async function line(field: Record<string, unknown>, value: unknown): Promise<string | undefined> {
    mounted = await mount(XitekitPage, { schema: patterned(field, value), xk: guest, errors: {} }, createXitekit())
    await flush()
    const text = mounted.root.querySelector('[data-xk="datetime-formatted"]')?.textContent?.trim()
    mounted.unmount()
    mounted = undefined
    return text
  }

  it('shows the value by the CLDR patterns under the native input', async () => {
    expect(await line({ format: 'dd.MM.yyyy' }, '2026-12-05')).toBe('05.12.2026')
    expect(await line({ format: "EEEE, d MMMM ''yy" }, '2026-12-05')).toBe("Saturday, 5 December '26")
    expect(await line({ format: 'dd.MM.yyyy', mode: 'range' }, { from: '2026-12-01', to: '2026-12-05' })).toBe('01.12.2026 – 05.12.2026')
    expect(await line({ format: 'dd.MM.yyyy', mode: 'range' }, { to: '2026-12-05' })).toBe('… – 05.12.2026')
    const instant = '2026-12-05T09:30:00Z'
    const local = new Date(instant)
    const expected = `${String(local.getDate()).padStart(2, '0')}.${String(local.getMonth() + 1).padStart(2, '0')}.2026 ${String(local.getHours()).padStart(2, '0')}:${String(local.getMinutes()).padStart(2, '0')}`
    expect(await line({ time: true, format: 'dd.MM.yyyy', timeFormat: 'HH:mm' }, instant)).toBe(expected)
    expect(await line({ time: true, format: 'dd.MM.yyyy HH:mm' }, instant)).toBe(expected)
    expect(await line({ time: true, format: "dd.MM.yyyy 'at' HH:mm" }, instant)).toBe(expected.replace(' ', ' at '))
    expect(await line({ time: true, format: 'dd.MM.yyyy' }, instant)).toMatch(new RegExp(`^${expected.slice(0, 10).replace(/\./g, '\\.')} \\d`))
    expect(await line({ time: true, timeFormat: 'HH:mm', mode: 'range' }, { from: instant })).toMatch(new RegExp(`${expected.slice(11)} – …$`))
  })

  it('shows no line without a pattern, a value or a supported pattern, or for a masked field', async () => {
    expect(await line({}, '2026-12-05')).toBeUndefined()
    expect(await line({ format: 'dd.MM.yyyy' }, null)).toBeUndefined()
    expect(await line({ format: 'QQQ yyyy' }, '2026-12-05')).toBeUndefined()
    expect(await line({ format: 'dd.MM.yyyy HH:mm' }, '2026-12-05')).toBeUndefined()
    expect(await line({ format: 'dd.MM.yyyy', masked: true }, '••••')).toBeUndefined()
    expect(await line({ time: true, format: 'dd.MM.yyyy' }, '2026-12-05')).toBeUndefined()
    expect(await line({ time: true, format: 'dd.MM.yyyy', timeFormat: 'HH:mm zzz' }, '2026-12-05T09:30:00Z')).toBeUndefined()
  })

  it('shows the line in the formatting locale and the numeric style (D252)', async () => {
    const xk: SharedProps = { ...guest, locale: 'en', datetime: { locale: 'uk', dateStyle: 'numeric', hourCycle: 'h23', timeZone: 'Europe/Kyiv' } }
    mounted = await mount(XitekitPage, { schema: patterned({}, '2026-12-05'), xk, errors: {} }, createXitekit())
    await flush()
    expect(mounted.root.querySelector('[data-xk="datetime-formatted"]')?.textContent?.trim()).toBe('05.12.2026')
    mounted.unmount()
    mounted = await mount(XitekitPage, { schema: patterned({ time: true }, '2026-12-05T09:30:00Z'), xk, errors: {} }, createXitekit())
    await flush()
    expect(mounted.root.querySelector('[data-xk="datetime-formatted"]')?.textContent?.trim()).toBe('05.12.2026, 11:30')
  })

  it('follows the display locale and hides the line while typed text does not parse', async () => {
    const uk: SharedProps = { ...guest, locale: 'uk' }
    mounted = await mount(XitekitPage, { schema: patterned({ format: 'd MMMM yyyy' }, '2026-12-05'), xk: uk, errors: {} }, createXitekit())
    await flush()
    expect(mounted.root.querySelector('[data-xk="datetime-formatted"]')?.textContent?.trim()).toBe('5 грудня 2026')
    const input = mounted.root.querySelector<HTMLInputElement>('input[name="at"]')!
    input.value = '2026-02-30'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    await flush()
    expect(mounted.root.querySelector('[data-xk="datetime-formatted"]')).toBeNull()
  })
})
