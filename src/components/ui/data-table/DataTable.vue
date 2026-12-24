<script setup lang="ts" generic="TData, TValue">
import type { ColumnDef, ColumnSizingState, Header, VisibilityState } from '@tanstack/vue-table'
import { FlexRender, getCoreRowModel, useVueTable } from '@tanstack/vue-table'
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import type { CSSProperties, HTMLAttributes } from 'vue'

import ListLoading from '@/components/ListLoading.vue'
import { valueUpdater } from '@/components/ui/table/utils'
import { cn } from '@/lib/utils'
import {
  mergeColumnSizes,
  MIN_COLUMN_SIZE,
  readColumnSizes,
  storedColumnSizes,
  writeColumnSizes,
  type ColumnSizeMap,
} from './columnSizingStorage'
import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'

import './types'

const MAX_CONTENT_COLUMN_SIZE = 480
const RESIZE_HANDLE_SIZE = 12

const props = withDefaults(
  defineProps<{
    columns: ColumnDef<TData, TValue>[]
    data: TData[]
    pending?: boolean
    emptyText?: string
    tableClass?: string
    containerClass?: HTMLAttributes['class']
    class?: HTMLAttributes['class']
    fill?: boolean
    getRowId?: (row: TData, index: number) => string
    columnVisibility?: VisibilityState
    resizable?: boolean
    columnLayoutKey?: string
  }>(),
  {
    emptyText: 'No results.',
  },
)

const columnSizing = ref<ColumnSizingState>({})
const initialSizing = ref<ColumnSizingState | null>(null)
const resizingColumnId = ref<string | null>(null)
const tableRoot = ref<HTMLElement | null>(null)
const releasedColumns = new Set<string>()
let removeDragCursor: (() => void) | null = null
let sizesAtGestureStart: ColumnSizeMap | null = null
let activeColumnId: string | null = null

const table = useVueTable({
  get data() {
    return props.data
  },
  get columns() {
    return props.columns
  },
  get enableColumnResizing() {
    return Boolean(props.resizable)
  },
  columnResizeMode: 'onChange',
  defaultColumn: {
    minSize: MIN_COLUMN_SIZE,
    size: 150,
  },
  getCoreRowModel: getCoreRowModel(),
  getRowId: (row, index) => (props.getRowId ? props.getRowId(row, index) : String(index)),
  state: {
    get columnVisibility() {
      return props.columnVisibility ?? {}
    },
    get columnSizing() {
      return columnSizing.value
    },
  },
  onColumnSizingChange: (updater) => valueUpdater(updater, columnSizing),
})

const sized = computed(
  () => Boolean(props.resizable) && Object.keys(columnSizing.value).length > 0,
)

function columnSizeVar(columnId: string): `--${string}` {
  return `--col-${columnId.replace(/[^a-zA-Z0-9_-]/g, '-')}-size`
}

const tableStyle = computed((): CSSProperties | undefined => {
  void props.columns
  void props.columnVisibility
  const sizing = columnSizing.value
  if (!props.resizable || Object.keys(sizing).length === 0) return undefined
  const vars: CSSProperties = {}
  let total = 0
  for (const column of table.getVisibleLeafColumns()) {
    const size = column.getSize()
    vars[columnSizeVar(column.id)] = `${size}px`
    total += size
  }
  return {
    ...vars,
    width: `${total}px`,
    minWidth: `${total}px`,
    maxWidth: `${total}px`,
    tableLayout: 'fixed',
  }
})

function columnSizeStyle(columnId: string): CSSProperties | undefined {
  if (!sized.value) return undefined
  const width = `var(${columnSizeVar(columnId)})`
  return { width, minWidth: width, maxWidth: width }
}

function visibleColumnIds() {
  return table.getVisibleLeafColumns().map((column) => column.id)
}

function headerAlignClass(headerClass?: string) {
  if (headerClass?.includes('text-right')) return 'justify-end text-right'
  if (headerClass?.includes('text-center')) return 'justify-center text-center'
  return undefined
}

function measureCloneWidth(cell: HTMLElement) {
  const clone = cell.cloneNode(true) as HTMLElement
  clone.style.position = 'absolute'
  clone.style.visibility = 'hidden'
  clone.style.pointerEvents = 'none'
  clone.style.left = '-99999px'
  clone.style.top = '0'
  clone.style.width = 'max-content'
  clone.style.minWidth = 'max-content'
  clone.style.maxWidth = 'none'
  clone.style.overflow = 'visible'
  clone.style.whiteSpace = 'nowrap'
  for (const node of clone.querySelectorAll<HTMLElement>('*')) {
    node.style.overflow = 'visible'
    node.style.maxWidth = 'none'
    node.style.minWidth = 'max-content'
    node.style.textOverflow = 'clip'
    node.style.whiteSpace = 'nowrap'
    node.style.width = 'max-content'
  }
  document.body.appendChild(clone)
  const width = Math.ceil(clone.getBoundingClientRect().width)
  clone.remove()
  return Math.max(MIN_COLUMN_SIZE, width)
}

function columnCells(columnId: string) {
  const root = tableRoot.value
  if (!root) return []
  return [...root.querySelectorAll<HTMLElement>(`[data-col-id="${CSS.escape(columnId)}"]`)]
}

function measureHeaderMinWidth(columnId: string) {
  const header = columnCells(columnId).find((cell) => cell.tagName === 'TH')
  if (!header) return MIN_COLUMN_SIZE
  const extra = props.resizable ? RESIZE_HANDLE_SIZE : 0
  return Math.max(MIN_COLUMN_SIZE, measureCloneWidth(header) + extra)
}

function measureHeaderWidths(): ColumnSizeMap {
  const measured: ColumnSizeMap = {}
  for (const id of visibleColumnIds()) {
    measured[id] = measureHeaderMinWidth(id)
  }
  return measured
}

function measureContentWidth(columnId: string) {
  const headerMin = measureHeaderMinWidth(columnId)
  let max = headerMin
  for (const cell of columnCells(columnId)) {
    if (cell.tagName === 'TH') continue
    max = Math.max(max, Math.min(MAX_CONTENT_COLUMN_SIZE, measureCloneWidth(cell)))
  }
  return Math.max(headerMin, max)
}

function atLeastHeaderWidths(sizes: ColumnSizeMap): ColumnSizeMap {
  const next: ColumnSizeMap = {}
  for (const id of visibleColumnIds()) {
    const size = sizes[id]
    next[id] = Math.max(measureHeaderMinWidth(id), size ?? MIN_COLUMN_SIZE)
  }
  return next
}

function applySavedSizes() {
  const key = props.columnLayoutKey
  if (!props.resizable || !key) return
  const ids = visibleColumnIds()
  const saved = readColumnSizes(key)
  const automatic = Object.keys(columnSizing.value).length === 0
  const measured = automatic ? measureHeaderWidths() : {}
  for (const id of ids) {
    if (saved[id] == null || releasedColumns.has(id)) {
      measured[id] = automatic ? (measured[id] ?? MIN_COLUMN_SIZE) : measureContentWidth(id)
    }
  }
  const merged = mergeColumnSizes(ids, saved, measured, releasedColumns)
  if (!merged) return
  columnSizing.value = atLeastHeaderWidths(merged)
}

function persistSizes() {
  const key = props.columnLayoutKey
  if (!key) return
  const next = storedColumnSizes(
    readColumnSizes(key),
    visibleColumnIds(),
    columnSizing.value,
    releasedColumns,
  )
  writeColumnSizes(key, next)
}

function seedColumnSizes(event: Event) {
  if (Object.keys(columnSizing.value).length > 0) return
  const handle = event.currentTarget
  if (!(handle instanceof HTMLElement)) return
  const row = handle.parentElement?.parentElement
  if (!(row instanceof HTMLElement)) return
  const headers = table.getHeaderGroups()[0]?.headers ?? []
  const next: ColumnSizingState = {}
  headers.forEach((header, index) => {
    const cell = row.children.item(index)
    const measured = cell instanceof HTMLElement ? cell.getBoundingClientRect().width : 0
    next[header.column.id] = Math.max(
      measureHeaderMinWidth(header.column.id),
      Math.round(measured) || header.getSize(),
    )
  })
  columnSizing.value = next
  initialSizing.value = { ...next }
}

function engageDragCursor() {
  removeDragCursor?.()
  const { cursor, userSelect } = document.body.style
  document.body.style.cursor = 'col-resize'
  document.body.style.userSelect = 'none'
  const stop = () => {
    document.body.style.cursor = cursor
    document.body.style.userSelect = userSelect
    window.removeEventListener('mouseup', stop)
    window.removeEventListener('touchend', stop)
    if (removeDragCursor === stop) removeDragCursor = null
    resizingColumnId.value = null
    const start = sizesAtGestureStart
    const columnId = activeColumnId
    sizesAtGestureStart = null
    activeColumnId = null
    if (columnId && start && columnSizing.value[columnId] !== start[columnId]) persistSizes()
  }
  removeDragCursor = stop
  window.addEventListener('mouseup', stop)
  window.addEventListener('touchend', stop)
}

function startResize(header: Header<TData, unknown>, event: MouseEvent | TouchEvent) {
  if (!header.column.getCanResize()) return
  if (event instanceof MouseEvent && event.button !== 0) return
  event.preventDefault()
  seedColumnSizes(event)
  releasedColumns.delete(header.column.id)
  sizesAtGestureStart = { ...columnSizing.value }
  activeColumnId = header.column.id
  resizingColumnId.value = header.column.id
  header.getResizeHandler()(event)
  engageDragCursor()
}

function resetColumnSize(columnId: string) {
  if (!props.columnLayoutKey) {
    const initial = initialSizing.value?.[columnId]
    if (initial == null) return
    columnSizing.value = { ...columnSizing.value, [columnId]: initial }
    return
  }
  const saved = readColumnSizes(props.columnLayoutKey)
  if (saved[columnId] == null && columnSizing.value[columnId] == null) return
  releasedColumns.add(columnId)
  const content = measureContentWidth(columnId)
  if (Object.keys(columnSizing.value).length === 0) {
    persistSizes()
    return
  }
  columnSizing.value = { ...columnSizing.value, [columnId]: content }
  persistSizes()
  const stored = readColumnSizes(props.columnLayoutKey)
  const stillSaved = visibleColumnIds().some((id) => stored[id] != null)
  if (!stillSaved) {
    columnSizing.value = {}
    releasedColumns.clear()
  }
}

onMounted(() => {
  void nextTick(() => applySavedSizes())
})

watch(
  () => visibleColumnIds().join('\0'),
  () => {
    void nextTick(() => applySavedSizes())
  },
  { flush: 'post' },
)

onUnmounted(() => removeDragCursor?.())

const headerGroups = computed(() => {
  void props.data
  void props.columns
  void props.columnVisibility
  return table.getHeaderGroups()
})

const rows = computed(() => {
  void props.data
  void props.columns
  void props.columnVisibility
  return table.getRowModel().rows
})

const footerGroups = computed(() => {
  void props.data
  void props.columns
  void props.columnVisibility
  return table.getFooterGroups()
})

const hasColumnFooter = computed(() =>
  footerGroups.value.some((group) =>
    group.headers.some((header) => header.column.columnDef.footer != null),
  ),
)

const colCount = computed(() => {
  void props.columns
  void props.columnVisibility
  return table.getVisibleLeafColumns().length
})
</script>

<template>
  <div
    ref="tableRoot"
    :class="
      cn(
        'w-full min-w-0 rounded-md border bg-card',
        fill ? 'flex min-h-0 flex-1 flex-col overflow-hidden' : 'overflow-x-auto',
        props.class,
      )
    "
  >
    <Table
      :class="tableClass"
      :style="tableStyle"
      :container-class="cn(fill && 'min-h-0 flex-1', containerClass)"
    >
      <TableHeader>
        <TableRow v-for="headerGroup in headerGroups" :key="headerGroup.id">
          <TableHead
            v-for="header in headerGroup.headers"
            :key="header.id"
            :data-col-id="header.column.id"
            :style="columnSizeStyle(header.column.id)"
            :class="
              cn(
                header.column.columnDef.meta?.headerClass,
                resizable && 'relative',
                sized && 'overflow-hidden',
              )
            "
          >
            <div
              data-col-content
              :class="
                sized
                  ? cn(
                      'flex w-full min-w-0 items-center overflow-hidden [&_button]:max-w-full [&_button]:min-w-0 [&_button]:shrink [&_button]:overflow-hidden [&_button>span]:min-w-0 [&_button>span]:truncate',
                      headerAlignClass(header.column.columnDef.meta?.headerClass),
                    )
                  : 'contents'
              "
            >
              <FlexRender
                v-if="!header.isPlaceholder"
                :render="header.column.columnDef.header"
                :props="header.getContext()"
              />
            </div>
            <div
              v-if="resizable && header.column.getCanResize()"
              role="separator"
              aria-orientation="vertical"
              aria-label="Resize column"
              class="group/resize absolute top-0 right-0 z-20 flex h-full w-2 cursor-col-resize touch-none select-none justify-center"
              :data-resizing="resizingColumnId === header.column.id ? '' : undefined"
              @mousedown="startResize(header, $event)"
              @touchstart="startResize(header, $event)"
              @dblclick.stop.prevent="resetColumnSize(header.column.id)"
            >
              <span
                class="pointer-events-none h-full w-px bg-transparent group-hover/resize:bg-foreground group-data-[resizing]/resize:bg-primary group-data-[resizing]/resize:group-hover/resize:bg-primary"
              />
            </div>
          </TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        <template v-if="pending && !rows.length">
          <TableRow>
            <TableCell :colspan="colCount" class="p-0">
              <ListLoading class="sticky left-0 w-[100cqi]" />
            </TableCell>
          </TableRow>
        </template>
        <template v-else-if="rows.length">
          <TableRow
            v-for="row in rows"
            :key="row.id"
            :data-state="row.getIsSelected() && 'selected'"
          >
            <TableCell
              v-for="cell in row.getVisibleCells()"
              :key="cell.id"
              :data-col-id="cell.column.id"
              :style="columnSizeStyle(cell.column.id)"
              :class="
                cn(
                  cell.column.columnDef.meta?.cellClass,
                  sized && 'overflow-hidden text-ellipsis',
                )
              "
            >
              <div data-col-content :class="sized ? 'truncate' : 'contents'">
              <FlexRender
                :render="cell.column.columnDef.cell"
                :props="cell.getContext()"
              />
              </div>
            </TableCell>
          </TableRow>
        </template>
        <TableRow v-else>
          <TableCell :colspan="colCount" class="p-0">
            <div
              class="sticky left-0 flex h-24 w-[100cqi] items-center justify-center text-center text-muted-foreground"
            >
              <slot name="empty">{{ emptyText }}</slot>
            </div>
          </TableCell>
        </TableRow>
      </TableBody>
      <TableFooter v-if="rows.length && ($slots.footer || hasColumnFooter)">
        <slot v-if="$slots.footer" name="footer" />
        <template v-else>
          <TableRow v-for="footerGroup in footerGroups" :key="footerGroup.id">
            <TableCell
              v-for="header in footerGroup.headers"
              :key="header.id"
              :colspan="header.colSpan > 1 ? header.colSpan : undefined"
              :data-col-id="header.column.id"
              :style="columnSizeStyle(header.column.id)"
              :class="
                cn(
                  header.column.columnDef.meta?.cellClass,
                  sized && 'overflow-hidden text-ellipsis',
                )
              "
            >
              <div data-col-content :class="sized ? 'truncate' : 'contents'">
                <FlexRender
                  v-if="!header.isPlaceholder && header.column.columnDef.footer != null"
                  :render="header.column.columnDef.footer"
                  :props="header.getContext()"
                />
              </div>
            </TableCell>
          </TableRow>
        </template>
      </TableFooter>
    </Table>
  </div>
</template>
