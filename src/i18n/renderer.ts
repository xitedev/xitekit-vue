import type { I18NDictionary } from '../../vendor/xitekit-spec/types/index'

/**
 * Messages the renderer needs that the spec dictionaries (0.3.0-alpha.2) do
 * not have yet. Each key is listed in the questions file for the spec; once
 * the spec dictionaries carry a key, the spec text wins over this one in the
 * same locale (`createPageTranslator` puts this layer below the built-in
 * dictionary of each locale). Plain text, rendered escaped.
 *
 * `ka` has no entries yet (a native review is needed); Georgian pages fall
 * back to English for these keys.
 */
export const rendererDictionaries: Readonly<Record<string, I18NDictionary>> = Object.freeze({
  en: {
    'ui.table.move_up': 'Move up',
    'ui.table.move_down': 'Move down',
    'ui.form.markdown_write': 'Write',
    'ui.form.markdown_preview': 'Preview',
    'ui.form.markdown_visual': 'Visual editor',
  },
  uk: {
    'ui.table.move_up': 'Перемістити вище',
    'ui.table.move_down': 'Перемістити нижче',
    'ui.form.markdown_write': 'Редагування',
    'ui.form.markdown_preview': 'Перегляд',
    'ui.form.markdown_visual': 'Візуальний редактор',
  },
  ru: {
    'ui.table.move_up': 'Переместить выше',
    'ui.table.move_down': 'Переместить ниже',
    'ui.form.markdown_write': 'Редактирование',
    'ui.form.markdown_preview': 'Просмотр',
    'ui.form.markdown_visual': 'Визуальный редактор',
  },
})
