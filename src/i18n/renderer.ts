import type { I18NDictionary } from '../../vendor/xitekit-spec/types/index'

/**
 * Messages the renderer needs that the spec dictionaries (0.3.0-alpha.1) do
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
    'ui.table.ignored.title': 'Some parameters in the address were not applied',
    'ui.table.ignored.unknown': '{param}: not a column, filter or search field of this table',
    'ui.table.ignored.masked': '{param}: a masked column cannot be searched, sorted or filtered',
    'ui.table.ignored.not_allowed': '{param}: not allowed for this column',
    'ui.table.ignored.disabled': '{param}: switched off for this table',
    'ui.table.move_up': 'Move up',
    'ui.table.move_down': 'Move down',
  },
  uk: {
    'ui.table.ignored.title': 'Деякі параметри в адресі не застосовано',
    'ui.table.ignored.unknown': '{param}: це не колонка, фільтр чи поле пошуку цієї таблиці',
    'ui.table.ignored.masked': '{param}: за замаскованою колонкою не можна шукати, сортувати чи фільтрувати',
    'ui.table.ignored.not_allowed': '{param}: недозволено для цієї колонки',
    'ui.table.ignored.disabled': '{param}: вимкнено для цієї таблиці',
    'ui.table.move_up': 'Перемістити вище',
    'ui.table.move_down': 'Перемістити нижче',
  },
  ru: {
    'ui.table.ignored.title': 'Некоторые параметры в адресе не применены',
    'ui.table.ignored.unknown': '{param}: это не колонка, фильтр или поле поиска этой таблицы',
    'ui.table.ignored.masked': '{param}: по замаскированной колонке нельзя искать, сортировать или фильтровать',
    'ui.table.ignored.not_allowed': '{param}: не разрешено для этой колонки',
    'ui.table.ignored.disabled': '{param}: отключено для этой таблицы',
    'ui.table.move_up': 'Переместить выше',
    'ui.table.move_down': 'Переместить ниже',
  },
})
